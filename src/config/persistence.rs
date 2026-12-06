//! Swarm state saved under `~/.agents-ui/` (TOML): save, load, list, stopped swarms.

#![allow(dead_code)]

use anyhow::Result;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

use crate::model::swarm::AgentType;

#[allow(dead_code)] // Persistence layer planned for swarm state save/restore
/// Root configuration directory.
pub fn config_dir() -> PathBuf {
    // Tests get one directory per test process, fixed at first use. It follows
    // neither HOME nor the user's real data dir: tests that point HOME at a
    // temporary directory and then delete it used to pull config_dir() out from
    // under tests running alongside them (#358), and every run wrote into the
    // user's real ~/.local/share/agents-ui.
    #[cfg(test)]
    {
        static TEST_DIR: std::sync::OnceLock<PathBuf> = std::sync::OnceLock::new();
        return TEST_DIR
            .get_or_init(|| std::env::temp_dir().join(format!("agents-ui-test-config-{}", std::process::id())))
            .clone();
    }
    #[cfg(not(test))]
    dirs::data_local_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("agents-ui")
}

/// Persisted swarm configuration.
#[allow(dead_code)]
#[derive(Debug, Serialize, Deserialize)]
pub struct SwarmState {
    pub repo_path: String,
    pub agent_type: String,
    pub tmux_session: String,
    pub workflow: Option<String>,
    pub num_workers: u32,
}

#[allow(dead_code)]
/// Save swarm state to disk.
pub fn save_swarm_state(project_name: &str, state: &SwarmState) -> Result<()> {
    let dir = config_dir().join("swarms").join(project_name);
    std::fs::create_dir_all(&dir)?;
    let content = toml::to_string_pretty(state)?;
    std::fs::write(dir.join("swarm.toml"), content)?;
    Ok(())
}

#[allow(dead_code)]
/// Load swarm state from disk.
pub fn load_swarm_state(project_name: &str) -> Result<Option<SwarmState>> {
    let path = config_dir()
        .join("swarms")
        .join(project_name)
        .join("swarm.toml");
    if !path.exists() {
        return Ok(None);
    }
    let content = std::fs::read_to_string(&path)?;
    let state: SwarmState = toml::from_str(&content)?;
    Ok(Some(state))
}

#[allow(dead_code)]
/// List all saved swarm states.
pub fn list_saved_swarms() -> Result<Vec<String>> {
    let dir = config_dir().join("swarms");
    if !dir.exists() {
        return Ok(vec![]);
    }
    let mut names = Vec::new();
    for entry in std::fs::read_dir(&dir)? {
        let entry = entry?;
        if entry.file_type()?.is_dir() {
            if let Some(name) = entry.file_name().to_str() {
                names.push(name.to_string());
            }
        }
    }
    Ok(names)
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct RepoConfig {
    default_agent_type: String,
    #[serde(default)]
    pub codex_manager_launch_cmd: Option<String>,
    #[serde(default)]
    pub codex_worker_launch_cmd: Option<String>,
}

fn repo_config_path(repo_root: &Path) -> PathBuf {
    repo_root.join(".agents-ui.toml")
}

pub fn load_repo_config(repo_root: &Path) -> Result<Option<RepoConfig>> {
    let path = repo_config_path(repo_root);
    if !path.exists() {
        return Ok(None);
    }

    let content = std::fs::read_to_string(path)?;
    let cfg: RepoConfig = toml::from_str(&content)?;
    Ok(Some(cfg))
}

pub fn find_repo_root(start: &Path) -> Option<PathBuf> {
    let mut current = if start.is_dir() {
        start.to_path_buf()
    } else {
        start.parent()?.to_path_buf()
    };

    loop {
        if current.join(".git").exists() {
            return Some(current);
        }
        current = current.parent()?.to_path_buf();
    }
}

pub fn load_repo_agent_type(repo_root: &Path) -> Result<Option<AgentType>> {
    Ok(load_repo_config(repo_root)?.and_then(|cfg| AgentType::from_name(&cfg.default_agent_type)))
}

/// Path to the stopped tombstone for a project.
fn stopped_tombstone_path(project_name: &str) -> PathBuf {
    config_dir()
        .join("swarms")
        .join(project_name)
        .join("stopped")
}

/// Mark a swarm as intentionally stopped so it won't be auto-revived on TUI restart.
pub fn mark_swarm_stopped(project_name: &str) {
    let path = stopped_tombstone_path(project_name);
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let _ = std::fs::write(&path, "");
    tracing::info!("Marked swarm {project_name} as stopped");
}

/// Return true if the swarm was intentionally stopped.
pub fn is_swarm_stopped(project_name: &str) -> bool {
    stopped_tombstone_path(project_name).exists()
}

/// Clear the stopped tombstone so the swarm can be revived.
pub fn clear_swarm_stopped(project_name: &str) {
    let path = stopped_tombstone_path(project_name);
    if path.exists() {
        let _ = std::fs::remove_file(&path);
        tracing::info!("Cleared stopped tombstone for swarm {project_name}");
    }
}

pub fn save_repo_agent_type(repo_root: &Path, agent_type: &AgentType) -> Result<()> {
    let path = repo_config_path(repo_root);
    let cfg = RepoConfig {
        default_agent_type: agent_type.script_flag().to_string(),
        codex_manager_launch_cmd: None,
        codex_worker_launch_cmd: None,
    };
    let content = toml::to_string_pretty(&cfg)?;
    std::fs::write(path, content)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{find_repo_root, load_repo_agent_type, load_swarm_state, list_saved_swarms, save_repo_agent_type, save_swarm_state, SwarmState};
    use crate::model::swarm::AgentType;
    use std::path::PathBuf;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_path(name: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        std::env::temp_dir().join(format!("agents-ui-{name}-{}-{nanos}", std::process::id()))
    }

    #[test]
    fn finds_repo_root_from_nested_path() {
        let root = temp_path("repo-root");
        let nested = root.join("a/b/c");
        std::fs::create_dir_all(&nested).unwrap();
        std::fs::create_dir_all(root.join(".git")).unwrap();

        let found = find_repo_root(&nested);
        assert_eq!(found, Some(root.clone()));

        std::fs::remove_dir_all(root).ok();
    }

    #[test]
    fn saves_and_loads_repo_agent_type() {
        let root = temp_path("repo-config");
        std::fs::create_dir_all(&root).unwrap();
        std::fs::create_dir_all(root.join(".git")).unwrap();

        save_repo_agent_type(&root, &AgentType::Droid).unwrap();
        let loaded = load_repo_agent_type(&root).unwrap();
        assert_eq!(loaded, Some(AgentType::Droid));

        std::fs::remove_dir_all(root).ok();
    }

    #[test]
    fn tests_never_use_the_real_or_home_relative_config_dir() {
        // #358: config_dir() followed HOME, which other tests point at temporary
        // directories and delete, so it moved and vanished under these tests.
        let dir = super::config_dir();
        assert!(dir.starts_with(std::env::temp_dir()), "{dir:?} is not under the temp dir");
        if let Some(real) = dirs::data_local_dir() {
            assert!(!dir.starts_with(real), "{dir:?} is the user's real data dir");
        }
        assert_eq!(super::config_dir(), dir, "stable for the whole test process");
    }

    #[test]
    fn stopped_tombstone_round_trip() {
        use super::{clear_swarm_stopped, config_dir, is_swarm_stopped, mark_swarm_stopped};

        // Use a unique project name to avoid collisions between parallel test runs
        let project = format!("test-project-{}", std::process::id());

        assert!(
            !is_swarm_stopped(&project),
            "should not be stopped initially"
        );

        mark_swarm_stopped(&project);
        assert!(is_swarm_stopped(&project), "should be stopped after mark");

        clear_swarm_stopped(&project);
        assert!(
            !is_swarm_stopped(&project),
            "should not be stopped after clear"
        );

        // clear is idempotent
        clear_swarm_stopped(&project);
        assert!(!is_swarm_stopped(&project));

        // Cleanup
        let dir = config_dir().join("swarms").join(&project);
        std::fs::remove_dir_all(dir).ok();
    }

    #[test]
    fn save_and_load_swarm_state_round_trips() {
        let tmp = temp_path("swarm-roundtrip");
        std::fs::create_dir_all(&tmp).unwrap();

        let state = SwarmState {
            repo_path: "/home/user/myrepo".to_string(),
            agent_type: "claude".to_string(),
            tmux_session: "claude-myrepo".to_string(),
            workflow: Some("fix-loop".to_string()),
            num_workers: 3,
        };

        save_swarm_state("test-roundtrip-project", &state).unwrap();
        let loaded = load_swarm_state("test-roundtrip-project").unwrap();

        assert!(loaded.is_some(), "should load saved swarm state");
        let loaded = loaded.unwrap();
        assert_eq!(loaded.repo_path, "/home/user/myrepo");
        assert_eq!(loaded.agent_type, "claude");
        assert_eq!(loaded.tmux_session, "claude-myrepo");
        assert_eq!(loaded.workflow, Some("fix-loop".to_string()));
        assert_eq!(loaded.num_workers, 3);

        std::fs::remove_dir_all(tmp).ok();
    }

    #[test]
    fn load_swarm_state_returns_none_for_missing_project() {
        let result = load_swarm_state("__nonexistent_project_xyz__").unwrap();
        assert!(result.is_none(), "missing project should return None");
    }

    #[test]
    fn list_saved_swarms_empty_when_dir_missing() {
        let result = list_saved_swarms();
        assert!(result.is_ok(), "list_saved_swarms should not error even if dir is missing");
    }

    #[test]
    fn list_saved_swarms_returns_saved_names() {
        // Use unique names per run to avoid parallel test interference, and clean up afterward.
        let suffix = temp_path("list").file_name().unwrap().to_string_lossy().into_owned();
        let alpha = format!("list-test-alpha-{suffix}");
        let beta  = format!("list-test-beta-{suffix}");

        let state = SwarmState {
            repo_path: "/tmp/r".to_string(),
            agent_type: "claude".to_string(),
            tmux_session: "s".to_string(),
            workflow: None,
            num_workers: 1,
        };
        save_swarm_state(&alpha, &state).unwrap();
        save_swarm_state(&beta, &state).unwrap();

        let names = list_saved_swarms().unwrap();
        assert!(names.contains(&alpha), "should contain {alpha}");
        assert!(names.contains(&beta),  "should contain {beta}");

        // Cleanup to avoid polluting the shared config dir across runs.
        let dir = super::config_dir().join("swarms");
        std::fs::remove_dir_all(dir.join(&alpha)).ok();
        std::fs::remove_dir_all(dir.join(&beta)).ok();
    }

    #[test]
    fn find_repo_root_finds_nothing_below_a_dir_without_git() {
        let tmp = temp_path("no-git");
        std::fs::create_dir_all(&tmp).unwrap();

        // An ancestor of temp_dir() may hold a .git of its own (#627: a
        // sandbox left an empty /tmp/.git), so don't expect None outright:
        // expect the nearest ancestor that really has one, or None.
        let expected = tmp.ancestors().skip(1).find(|p| p.join(".git").exists()).map(std::path::Path::to_path_buf);
        let result = find_repo_root(&tmp);
        assert!(
            result.as_ref().map_or(true, |root| !root.starts_with(&tmp)),
            "no .git at or below {tmp:?}, got {result:?}"
        );
        assert_eq!(result, expected, "should stop at the nearest ancestor with .git");

        std::fs::remove_dir_all(tmp).ok();
    }

    #[test]
    fn find_repo_root_from_file_path() {
        let root = temp_path("repo-file-path");
        std::fs::create_dir_all(&root).unwrap();
        std::fs::create_dir_all(root.join(".git")).unwrap();
        let file = root.join("somefile.txt");
        std::fs::write(&file, "hello").unwrap();

        let found = find_repo_root(&file);
        assert_eq!(found, Some(root.clone()), "should find repo root from a file path");

        std::fs::remove_dir_all(root).ok();
    }
}
