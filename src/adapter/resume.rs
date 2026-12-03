//! Resuming a stopped swarm (#586), for the TUI and the web server alike.
//!
//! A swarm autocoder has a manifest for (`.autocoder/swarm/<session>.json`)
//! resumes through `autocoder-ctl resume` (laird/agents#457): it restarts
//! the workers on their own worktrees, branches and claims, on the swarm's
//! own multiplexer, and starts the manager.
//!
//! The TUI's own rebuild (`ClaudeAdapter::resume`) stays as the fallback for
//! this compatibility release: on a remote host, for a swarm with no
//! manifest, and when this autocoder lacks the verb (no `autocoder-ctl.sh`,
//! exit 3, or an older one that answers "unknown verb", exit 2). It goes,
//! with the `~/.agents-ui` stop marks, once a release has had both paths.

use std::path::{Path, PathBuf};

use anyhow::Result;

use super::claude::ClaudeAdapter;
use super::ctl::{self, CtlResult, CtlRun};
use super::traits::AgentRuntime;
use crate::model::swarm::{AgentType, Swarm};

/// How a swarm was resumed.
#[derive(Debug)]
pub enum Resumed {
    /// `autocoder-ctl resume` answered; discovery finds the swarm again.
    Ctl(CtlResult),
    /// The TUI rebuilt it itself, with the notes on each agent's resume seed.
    Rebuilt(Swarm, Vec<String>),
}

/// The tmux session a swarm of `agent_type` in `repo` runs in.
pub fn session_for(repo: &Path, agent_type: &AgentType) -> String {
    let project = repo.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    format!("{}-{project}", agent_type.session_prefix())
}

/// The script to resume with, or `None` for the TUI's own rebuild: on a
/// remote host, or for a swarm autocoder has no manifest for.
pub fn ctl_script(transport: &crate::transport::ServerTransport, repo: &Path, session: &str) -> Option<PathBuf> {
    if transport.is_remote() || !ctl::has_manifest(repo, session) {
        return None;
    }
    ctl::script()
}

/// Resume the stopped swarm `session` in `repo`: `script resume` when there
/// is a script, else (or when it lacks the verb) the adapter's rebuild.
pub async fn resume(adapter: &ClaudeAdapter, script: Option<&Path>, repo: &Path, session: &str, agent_type: &AgentType) -> Result<Resumed> {
    if script.is_some() {
        match ctl::run(script, &ctl::resume_args(repo, session), repo).await {
            CtlRun::Done(result) => {
                clear_stop_marks(repo, &result);
                return Ok(Resumed::Ctl(result));
            }
            CtlRun::Unsupported => {}
        }
    }
    let (swarm, notes) = adapter.resume(repo, agent_type).await?;
    Ok(Resumed::Rebuilt(swarm, notes))
}

/// Clear the TUI's own stop marks for what autocoder now runs, so heal and
/// revive do not leave it alone: the swarm's, once any worker runs, and each
/// started or already running worker's (`<worktree>/.codex/stopped`). A
/// resume that started nothing (another resume holds the lock, no manifest)
/// clears nothing, and a worker autocoder kept paused keeps its mark.
pub fn clear_stop_marks(repo: &Path, result: &CtlResult) {
    let running: Vec<&str> = result.detail["workers"]
        .as_array()
        .into_iter()
        .flatten()
        .filter(|w| matches!(w["status"].as_str(), Some("started" | "already_running")))
        .filter_map(|w| w["worktree"].as_str())
        .collect();
    if running.is_empty() {
        return;
    }
    let project = repo.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    crate::config::persistence::clear_swarm_stopped(&project);
    for worktree in running {
        super::claude::clear_agent_stopped(Path::new(worktree));
    }
}

/// The status line for a resume through autocoder. A partial failure's
/// `detail` is the result object, so it says which workers failed and why.
pub fn ctl_line(project: &str, result: &CtlResult) -> String {
    let d = &result.detail;
    let nums = |k: &str| -> Vec<String> {
        d.get(k).and_then(|v| v.as_array()).into_iter().flatten().filter_map(|n| n.as_u64()).map(|n| n.to_string()).collect()
    };
    if result.ok || !d.is_object() {
        let done = format!(
            "Resumed {project} (autocoder-ctl): {} started, {} already running",
            nums("started").len(),
            nums("already_running").len()
        );
        return ctl::status_line(result, &done);
    }
    let mut why = Vec::new();
    let failed = nums("failed");
    if !failed.is_empty() {
        let first = d["workers"].as_array().into_iter().flatten().find(|w| w["status"] == "failed");
        let reason = first.and_then(|w| w["reason"].as_str()).map(|r| format!(" ({r})")).unwrap_or_default();
        why.push(format!("worker {} failed{reason}", failed.join(", ")));
    }
    if d["manager"]["status"] == "failed" {
        why.push(format!("manager failed ({})", d["manager"]["reason"].as_str().unwrap_or("no reason given")));
    }
    if why.is_empty() {
        why.push(format!("exit {:?}", result.exit));
    }
    let started = nums("started");
    let line = format!("Resume of {project} incomplete: {}; {} started (autocoder-ctl)", why.join("; "), started.len());
    match ctl::prompt_lines(&result.prompts).first() {
        Some(p) => format!("{line} — {p}"),
        None => line,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(crate::testutil::artifact_name(name));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn adapter() -> ClaudeAdapter {
        ClaudeAdapter::new(AgentType::Claude, crate::transport::ServerTransport::default())
    }

    #[test]
    fn the_session_is_the_agents_and_the_projects() {
        assert_eq!(session_for(Path::new("/src/demo"), &AgentType::Codex), "codex-demo");
    }

    #[test]
    fn only_a_swarm_with_a_manifest_resumes_through_autocoder() {
        let repo = temp_dir("resume-no-manifest");
        assert_eq!(ctl_script(&crate::transport::ServerTransport::default(), &repo, "claude-x"), None);
    }

    #[tokio::test]
    async fn resumes_through_autocoder_ctl_and_clears_the_stop_marks() {
        let root = temp_dir("resume-ctl");
        let repo = root.join("demo");
        let wt = root.join("demo-wt-1");
        let paused = root.join("demo-wt-2");
        for d in [&repo, &wt, &paused] {
            std::fs::create_dir_all(d).unwrap();
        }
        crate::adapter::claude::mark_agent_stopped(&wt);
        crate::adapter::claude::mark_agent_stopped(&paused);
        let args = root.join("args");
        let script = root.join("autocoder-ctl.sh");
        std::fs::write(
            &script,
            format!(
                "echo \"$@\" > '{}'\necho '{{\"ok\":true,\"action\":\"resume\",\"detail\":{{\"started\":[1],\"already_running\":[],\"skipped\":[2],\"workers\":[{{\"number\":1,\"worktree\":\"{}\",\"status\":\"started\"}},{{\"number\":2,\"worktree\":\"{}\",\"status\":\"skipped\"}}],\"prompts\":[]}}}}'",
                args.display(),
                wt.display(),
                paused.display()
            ),
        )
        .unwrap();
        let Resumed::Ctl(result) = resume(&adapter(), Some(&script), &repo, "claude-demo", &AgentType::Claude).await.unwrap() else {
            panic!("rebuilt instead of resuming through autocoder");
        };
        assert!(result.ok);
        assert_eq!(std::fs::read_to_string(&args).unwrap().trim(), format!("resume --repo {} --session claude-demo", repo.display()));
        assert!(!wt.join(".codex/stopped").exists(), "a started worker's stop mark is cleared");
        assert!(paused.join(".codex/stopped").exists(), "a worker autocoder kept paused keeps its mark");
        assert_eq!(ctl_line("demo", &result), "Resumed demo (autocoder-ctl): 1 started, 0 already running");
    }

    #[tokio::test]
    async fn an_autocoder_without_resume_falls_back_to_the_rebuild() {
        // Both answers an older autocoder gives: exit 3, and 4.74's "unknown verb".
        for answer in [
            r#"echo '{"ok":false,"detail":"not implemented"}'; exit 3"#,
            r#"echo '{"ok":false,"action":"resume","target":null,"detail":"unknown verb '\''resume'\''; verbs: start"}'; exit 2"#,
        ] {
            let root = temp_dir("resume-fallback");
            let repo = root.join("not-a-repo");
            std::fs::create_dir_all(&repo).unwrap();
            let script = root.join("autocoder-ctl.sh");
            std::fs::write(&script, answer).unwrap();
            // The rebuild runs: here it fails listing worktrees, as `repo` is no git repo.
            let err = resume(&adapter(), Some(&script), &repo, "claude-demo", &AgentType::Claude).await.unwrap_err();
            assert!(format!("{err:#}").contains("worktree"), "{err:#}");
        }
    }

    #[tokio::test]
    async fn a_failed_resume_is_reported_not_rebuilt() {
        let root = temp_dir("resume-failed");
        let repo = root.join("demo");
        std::fs::create_dir_all(&repo).unwrap();
        let script = root.join("autocoder-ctl.sh");
        std::fs::write(&script, r#"echo '{"ok":false,"action":"resume","detail":"no manifest for claude-demo"}'; exit 1"#).unwrap();
        let wt = root.join("demo-wt-1");
        std::fs::create_dir_all(&wt).unwrap();
        crate::adapter::claude::mark_agent_stopped(&wt);
        let Resumed::Ctl(result) = resume(&adapter(), Some(&script), &repo, "claude-demo", &AgentType::Claude).await.unwrap() else {
            panic!("a failure must not fall back to the rebuild");
        };
        assert!(wt.join(".codex/stopped").exists(), "a resume that started nothing clears no stop mark");
        assert!(!result.ok);
        assert!(ctl_line("demo", &result).contains("no manifest"), "{}", ctl_line("demo", &result));
    }

    #[test]
    fn a_partial_resume_says_which_worker_failed() {
        let out = r#"{"ok":false,"action":"resume","detail":{"started":[1],"already_running":[],"failed":[2],
          "workers":[{"number":1,"status":"started"},{"number":2,"status":"failed","reason":"the worktree /x is gone"}],
          "manager":{"status":"started","reason":null},"prompts":[]}}"#;
        let CtlRun::Done(result) = ctl::parse_result("resume", out.as_bytes(), b"", Some(1)) else { panic!() };
        assert_eq!(ctl_line("demo", &result), "Resume of demo incomplete: worker 2 failed (the worktree /x is gone); 1 started (autocoder-ctl)");
    }
}
