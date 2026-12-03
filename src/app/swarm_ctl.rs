//! The TUI's swarm launch, add-worker and stop through `autocoder-ctl.sh`
//! (#544, `crate::adapter::ctl`). A swarm is started only with
//! `autocoder-ctl start` (#546 removed agents-tui's own launcher), on a
//! remote host over ssh with that host's own script (#585); a host without
//! it (an older autocoder, or none) is told to update it. Add-worker and stop keep
//! the TUI's own code as the fallback: when this autocoder lacks the verb (no
//! script, exit 3), on a remote host, and for a swarm autocoder has no
//! manifest for (one the TUI launched itself). Resume goes through
//! `autocoder-ctl resume` the same way (#586, `crate::adapter::resume`).

use std::path::{Path, PathBuf};

use anyhow::{anyhow, Result};

use super::App;
use crate::adapter::claude::ClaudeAdapter;
use crate::adapter::ctl::{self, CtlResult, CtlRun};
use crate::adapter::resume::{self, Resumed};
use crate::adapter::traits::{AgentRuntime, SwarmConfig};
use crate::event::Event;
use crate::model::swarm::Swarm;
use crate::transport::ServerTransport;

/// Start the swarm with `script start` (`ctl::script()`; `None` when this
/// host has none), reporting into the launch dialog. A session that is
/// already up is the swarm, found again by discovery.
/// `plugin_installed`: the TUI already installed the plugin for the chosen
/// scope, so `start` must not install it again.
pub(super) async fn launch(
    config: &SwarmConfig,
    plugin_installed: bool,
    transport: &ServerTransport,
    script: Option<&Path>,
    progress: &impl Fn(&str),
    discovered: impl FnOnce(),
) {
    let project = config.repo_path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    let session = format!("{}-{project}", config.agent_type.session_prefix());
    if crate::tmux::session::has_session(transport, &session).await {
        progress(&format!("♻️  {session} is already running; reconnecting...\n"));
        discovered();
        return;
    }
    progress("⏳ Starting the swarm with autocoder-ctl start...\n");
    let args = ctl::start_args(&config.repo_path, config.num_workers, &config.agent_type, !plugin_installed);
    match ctl::run_on(transport, script, &args, &config.repo_path).await {
        CtlRun::Unsupported => progress(&format!("{}\n\nPress Esc to go back.\n", ctl::no_start(transport.server()))),
        CtlRun::Done(result) => {
            progress(&ctl::report(&result));
            if result.ok {
                // A stop mark from an earlier stop would keep it from healing.
                crate::config::persistence::clear_swarm_stopped(&project);
                progress("✅ Triggering swarm discovery...\n");
                discovered();
            } else {
                progress("\nPress Esc to go back.\n");
            }
        }
    }
}

impl App {
    /// The script to drive this swarm with, or `None` for the TUI's own path.
    fn ctl_script(&self, swarm: &Swarm) -> Option<PathBuf> {
        if self.transport.is_remote() || !ctl::has_manifest(&swarm.repo_path, &swarm.tmux_session) {
            return None;
        }
        ctl::script()
    }

    /// Stop a swarm: `autocoder-ctl stop-swarm`, else the TUI's teardown.
    pub(super) async fn stop_swarm(&self, swarm: &Swarm) -> Result<()> {
        // Before anything closes, so heal_workers does not respawn it.
        crate::config::persistence::mark_swarm_stopped(&swarm.project_name);
        if let Some(script) = self.ctl_script(swarm) {
            match ctl::run(Some(&script), &ctl::stop_swarm_args(&swarm.repo_path), &swarm.repo_path).await {
                CtlRun::Done(result) if result.ok => return Ok(()),
                CtlRun::Done(result) => return Err(anyhow!(ctl::status_line(&result, ""))),
                CtlRun::Unsupported => {}
            }
        }
        self.adapter.teardown(swarm).await
    }

    /// Add one worker to the swarm at `swarm_idx`. The status line to show
    /// now, or `None` when it runs in the background: `add-worker` waits a
    /// few seconds to read the new pane for prompts, and the TUI must not
    /// freeze meanwhile. Its outcome arrives as an [`Event::Status`].
    pub(super) async fn add_worker_to(&mut self, swarm_idx: usize) -> Option<String> {
        let swarm = self.swarms.get(swarm_idx).cloned()?;
        if let Some(script) = self.ctl_script(&swarm) {
            let (tx, transport) = (self.events.tx(), self.transport.clone());
            tokio::spawn(async move {
                let args = ctl::add_worker_args(&swarm.repo_path, &swarm.tmux_session);
                let line = match ctl::run(Some(&script), &args, &swarm.repo_path).await {
                    CtlRun::Done(result) => ctl::status_line(&result, &added_line(&result)),
                    // This autocoder lacks the verb: the TUI adds it itself.
                    CtlRun::Unsupported => match ClaudeAdapter::new(swarm.agent_type.clone(), transport).add_worker(&swarm).await {
                        Ok(worker) => format!("Added {} (starting worker loop)", worker.role),
                        Err(e) => format!("Failed to add worker: {e}"),
                    },
                };
                // Discovery picks up the new pane either way.
                let _ = tx.send(Event::SwarmDiscovered);
                let _ = tx.send(Event::Status(line));
            });
            return None;
        }
        Some(match self.adapter.add_worker(&swarm).await {
            Ok(worker) => {
                let id = worker.role.clone();
                if let Some(swarm) = self.swarms.get_mut(swarm_idx) {
                    swarm.workers.push(worker);
                }
                self.start_all_pane_watchers();
                format!("Added {id} (starting worker loop)")
            }
            Err(e) => format!("Failed to add worker: {e}"),
        })
    }
}

impl App {
    /// Resume the stopped swarm at `idx`. The status line to show now, or
    /// `None` when `autocoder-ctl resume` runs in the background (it waits to
    /// read the started panes for prompts); its outcome arrives as an
    /// [`Event::Status`], and discovery finds the swarm again.
    pub(super) async fn resume_swarm(&mut self, idx: usize) -> Option<String> {
        let swarm = self.swarms.get(idx).cloned()?;
        let (repo, agent_type, project) = (swarm.repo_path.clone(), swarm.agent_type.clone(), swarm.project_name.clone());
        // The swarm's own session: tmux rewrites `.` and `:` in a name, so
        // one built from the folder may not be the manifest's (#586 review).
        let session = swarm.tmux_session.clone();
        if let Some(script) = resume::ctl_script(&self.transport, &repo, &session) {
            self.set_status(format!("Resuming {project} with autocoder-ctl resume..."));
            let (tx, transport) = (self.events.tx(), self.transport.clone());
            tokio::spawn(async move {
                let adapter = ClaudeAdapter::new(agent_type.clone(), transport);
                let line = match resume::resume(&adapter, Some(&script), &repo, &session, &agent_type).await {
                    Ok(Resumed::Ctl(result)) => resume::ctl_line(&project, &result),
                    Ok(Resumed::Rebuilt(_, notes)) => rebuilt_line(&project, &notes),
                    Err(e) => format!("Resume failed: {e:#}"),
                };
                let _ = tx.send(Event::SwarmDiscovered);
                let _ = tx.send(Event::Status(line));
            });
            return None;
        }
        self.set_status(format!("Resuming {project}..."));
        Some(match self.adapter.resume(&repo, &agent_type).await {
            Ok((swarm, notes)) => {
                self.swarms[idx] = swarm;
                self.start_all_pane_watchers();
                rebuilt_line(&project, &notes)
            }
            Err(e) => format!("Resume failed: {e:#}"),
        })
    }
}

/// The status line after the TUI rebuilt a swarm itself.
fn rebuilt_line(project: &str, notes: &[String]) -> String {
    format!("Resumed {project}: {}", if notes.is_empty() { "no agents to seed".to_string() } else { notes.join("; ") })
}

/// "Added worker 4" from `detail.added` (and `started`, a paused one resumed).
fn added_line(result: &CtlResult) -> String {
    let nums = |k: &str| -> Vec<String> {
        result.detail.get(k).and_then(|v| v.as_array()).into_iter().flatten().filter_map(|n| n.as_u64()).map(|n| n.to_string()).collect()
    };
    let (added, started) = (nums("added"), nums("started"));
    let mut parts = Vec::new();
    if !added.is_empty() {
        parts.push(format!("added worker {}", added.join(", ")));
    }
    if !started.is_empty() {
        parts.push(format!("resumed paused worker {}", started.join(", ")));
    }
    if parts.is_empty() {
        "autocoder-ctl add-worker: done".to_string()
    } else {
        let line = parts.join("; ");
        format!("{}{} (autocoder-ctl)", line[..1].to_uppercase(), &line[1..])
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn done(stdout: &str) -> CtlResult {
        match ctl::parse_result("add-worker", stdout.as_bytes(), b"", Some(0)) {
            CtlRun::Done(r) => r,
            CtlRun::Unsupported => panic!("unsupported"),
        }
    }

    #[test]
    fn says_which_workers_were_added_or_resumed() {
        let r = done(r#"{"ok":true,"detail":{"added":[4],"started":[2],"prompts":[]}}"#);
        assert_eq!(added_line(&r), "Added worker 4; resumed paused worker 2 (autocoder-ctl)");
        let r = done(r#"{"ok":true,"detail":{"added":[],"started":[]}}"#);
        assert_eq!(added_line(&r), "autocoder-ctl add-worker: done");
    }

    fn config() -> SwarmConfig {
        SwarmConfig {
            repo_path: std::env::temp_dir().join(crate::testutil::artifact_name("swarm-ctl-launch")),
            agent_type: crate::model::swarm::AgentType::Claude,
            num_workers: 1,
            agents_dir: std::env::temp_dir(),
            resume_seeds: None,
        }
    }

    #[tokio::test]
    async fn an_autocoder_without_start_is_told_to_update() {
        let said = std::cell::RefCell::new(String::new());
        launch(&config(), false, &ServerTransport::default(), None, &|m: &str| said.borrow_mut().push_str(m), || panic!("no discovery")).await;
        assert!(said.borrow().contains(ctl::NO_START), "{}", said.borrow());
    }
}
