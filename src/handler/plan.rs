//! Deciding which command `open` runs, for a validated link and host (#576).
//! Pure: no process is started here, so the decision is testable on its own.
//!
//! A herdr link opens herdr itself, connected to the swarm's machine (#617):
//! `herdr` on this machine, `herdr --remote <target>` for another one. The
//! village shows the whole swarm, so the herdr it opens shows the whole
//! swarm too, the same session `omarchy-launch-terminal-herdr` opens. The
//! earlier `herdr agent attach <pane>` showed one bare pane with none of
//! herdr's own UI.
//!
//! Never `herdr agent focus`/`agent.focus`: confirmed live against a running
//! herdr 0.9.5 server (laird/agents-ui#576) that it moves a single pointer
//! shared by every attached client, not one scoped to the caller, so a click
//! here could move a client someone else is looking at.

use super::host::HostKind;
use super::url::{AttachUrl, Mux};

/// The command to run in a freshly opened terminal.
#[derive(Debug, Clone, PartialEq)]
pub struct Plan {
    pub program: String,
    pub args: Vec<String>,
}

/// herdr reaches another machine itself (`--remote <ssh-target>`, to the
/// known host's target, not its label: #593). tmux has no such client, so a
/// remote tmux pane is an interactive SSH exec, with the target after `--`.
pub fn plan(url: &AttachUrl, host: HostKind) -> Plan {
    match (host, url.mux) {
        (HostKind::Local, Mux::Herdr) => Plan { program: "herdr".into(), args: vec![] },
        (HostKind::Local, Mux::Tmux) => Plan { program: "tmux".into(), args: vec!["attach".into(), "-t".into(), url.pane.clone()] },
        (HostKind::Known(target), Mux::Herdr) => Plan { program: "herdr".into(), args: vec!["--remote".into(), target] },
        (HostKind::Known(target), Mux::Tmux) => Plan {
            program: "ssh".into(),
            args: vec!["-t".into(), "--".into(), target, "tmux".into(), "attach".into(), "-t".into(), url.pane.clone()],
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn url(mux: Mux, pane: &str) -> AttachUrl {
        AttachUrl { host: "nuc-1".to_string(), mux, pane: pane.to_string(), project: None, role: None }
    }

    #[test]
    fn local_herdr_opens_herdr_itself() {
        assert_eq!(plan(&url(Mux::Herdr, "w1F:p1"), HostKind::Local), Plan { program: "herdr".into(), args: vec![] });
    }

    #[test]
    fn local_tmux_attaches_directly() {
        assert_eq!(
            plan(&url(Mux::Tmux, "claude-shop:1.0"), HostKind::Local),
            Plan { program: "tmux".into(), args: vec!["attach".into(), "-t".into(), "claude-shop:1.0".into()] }
        );
    }

    #[test]
    fn remote_herdr_connects_with_herdrs_own_remote_client() {
        let p = plan(&url(Mux::Herdr, "w1F:p1"), HostKind::Known("nuc-1".into()));
        assert_eq!(p.program, "herdr");
        assert_eq!(p.args, vec!["--remote", "nuc-1"]);
        assert!(!p.args.iter().any(|a| a == "focus"), "must never call the shared agent.focus");
    }

    #[test]
    fn remote_tmux_runs_over_ssh() {
        let p = plan(&url(Mux::Tmux, "claude-shop:1.0"), HostKind::Known("nuc-1".into()));
        assert_eq!(p.program, "ssh");
        assert_eq!(p.args, vec!["-t", "--", "nuc-1", "tmux", "attach", "-t", "claude-shop:1.0"]);
    }

    #[test]
    fn a_herdr_label_link_sshes_to_the_machines_target() {
        let mut link = url(Mux::Herdr, "w1F:p1");
        link.host = "Build machine".into();
        let p = plan(&link, HostKind::Known("workbox".into()));
        assert_eq!(p.args, vec!["--remote", "workbox"]);
    }
}
