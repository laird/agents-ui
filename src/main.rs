//! Entry point: argument parsing, logging, the terminal UI or `--headless` server, and the `service`/`open`/`handler` subcommands.

mod adapter;
mod app;
mod config;
mod event;
mod github;
mod handler;
mod handoff;
mod model;
mod project_management;
mod runtime;
mod scripts;
// `agents-tui service` (#426, #427). Each OS builds only its own backend's
// path; the other is still compiled and tested, so it would read as dead code.
#[allow(dead_code)]
mod service;
#[cfg(test)]
mod testutil;
mod tmux;
mod transport;
mod tui;
mod ui;
mod web;

use anyhow::Result;
use model::swarm::AgentType;
use std::path::Path;
use transport::ServerTransport;

#[derive(Debug, Clone, PartialEq)]
struct CliOptions {
    agent_type: Option<AgentType>,
    server: Option<String>,
    web_port: Option<u16>,
    /// Serve the web UI without taking over the terminal, so the dashboard can
    /// run as a background service. The discovery poller reads tmux directly,
    /// so no TUI is needed to keep the swarm view live.
    headless: bool,
    /// Temporal namespaces to show as villages (`--temporal <namespace>`).
    temporal: Vec<String>,
    /// Temporal frontend HTTP API (`--temporal-url`).
    temporal_url: Option<String>,
    /// Temporal's web UI, for links from the village (`--temporal-ui`).
    temporal_ui: Option<String>,
    /// Kubernetes namespaces drawn as runtime villages (`--runtime k8s:[<context>/]<namespace>`).
    kubernetes: Vec<String>,
    /// Address the web UI listens on (`--web-bind`); loopback by default.
    /// Addresses the web UI listens on (`--web-bind a,b`); empty means loopback.
    web_bind: Vec<std::net::IpAddr>,
    /// Refuse every request that would change something (`--read-only`).
    read_only: bool,
    /// Dev villages paired with the platform they build (`--world shop=temporal:agents`).
    worlds: Vec<String>,
    /// Labels marking issues the platform raised (`--incident-label`, repeatable
    /// or comma-separated; one ending in `:` is a prefix). Empty: `incident`.
    incident_labels: Vec<String>,
    /// Which source runs at each layer (`--source <layer>=<name>`).
    sources: web::source::SourceConfig,
    /// Outside adapters printing agents-village reports (`--framework exec:<cmd>|<url>|<file>`).
    frameworks: Vec<String>,
    /// The path prefix and frame policy the web UI is served with (`--base-path`, `--frame-ancestors`).
    mount: web::mount::Mount,
    /// The tailnet or SSH name of the machine whose herdr/tmux hosts this
    /// swarm, for a village's "Open in herdr" link (`--public-host`, #549).
    /// `None` means use the local hostname.
    public_host: Option<String>,
    /// Themes from outside the repo (`--themes-dir`, #606); `None` is `~/.agents-ui/themes/`.
    themes_dir: Option<std::path::PathBuf>,
}

fn parse_cli_options<I, S>(args: I) -> Result<CliOptions>
where
    I: IntoIterator<Item = S>,
    S: AsRef<str>,
{
    let mut has_claude = false;
    let mut has_codex = false;
    let mut has_droid = false;
    let mut has_gemini = false;
    let mut has_pi = false;
    let mut server = None;
    let mut web_port: Option<u16> = None;
    let mut headless = false;
    let mut temporal = Vec::new();
    let mut temporal_url = None;
    let mut temporal_ui = None;
    let mut kubernetes = Vec::new();
    let mut web_bind = Vec::new();
    let mut read_only = false;
    let mut worlds = Vec::new();
    let mut incident_labels: Vec<String> = Vec::new();
    let mut add_labels = |value: &str| incident_labels.extend(value.split(',').map(str::trim).filter(|l| !l.is_empty()).map(String::from));
    let mut sources = web::source::SourceConfig::default();
    let mut frameworks = Vec::new();
    let mut mount = web::mount::Mount::default();
    let mut public_host = None;
    let mut themes_dir = None;

    let mut iter = args.into_iter().skip(1);
    while let Some(arg) = iter.next() {
        match arg.as_ref() {
            "--claude" => has_claude = true,
            "--codex" => has_codex = true,
            "--droid" => has_droid = true,
            "--gemini" => has_gemini = true,
            "--pi" => has_pi = true,
            "--web" => {
                if web_port.is_none() {
                    web_port = Some(web::server::DEFAULT_PORT);
                }
            }
            "--headless" => {
                headless = true;
                if web_port.is_none() {
                    web_port = Some(web::server::DEFAULT_PORT);
                }
            }
            "--server" => {
                let Some(value) = iter.next() else {
                    anyhow::bail!("--server requires a hostname");
                };
                server = Some(value.as_ref().to_string());
            }
            value if value.starts_with("--server=") => {
                let host = value.trim_start_matches("--server=");
                if host.is_empty() {
                    anyhow::bail!("--server requires a hostname");
                }
                server = Some(host.to_string());
            }
            "--web-port" => {
                let Some(value) = iter.next() else {
                    anyhow::bail!("--web-port requires a port number");
                };
                let raw = value.as_ref();
                let port: u16 = raw.parse().map_err(|_| {
                    anyhow::anyhow!("--web-port value '{raw}' is not a valid port number")
                })?;
                web_port = Some(port);
            }
            value if value.starts_with("--web-port=") => {
                let raw = value.trim_start_matches("--web-port=");
                let port: u16 = raw.parse().map_err(|_| {
                    anyhow::anyhow!("--web-port value '{raw}' is not a valid port number")
                })?;
                web_port = Some(port);
            }
            "--temporal" => {
                let Some(value) = iter.next() else {
                    anyhow::bail!("--temporal requires a namespace");
                };
                temporal.push(value.as_ref().to_string());
            }
            value if value.starts_with("--temporal=") => {
                temporal.push(value.trim_start_matches("--temporal=").to_string());
            }
            "--read-only" => read_only = true,
            "--group" => {
                let Some(value) = iter.next() else {
                    anyhow::bail!("--group requires the path of a group manifest (group.json)");
                };
                web::valley::set_manifest_path(std::path::PathBuf::from(value.as_ref()));
            }
            value if value.starts_with("--group=") => {
                web::valley::set_manifest_path(std::path::PathBuf::from(value.trim_start_matches("--group=")));
            }
            "--world" => {
                let Some(value) = iter.next() else {
                    anyhow::bail!("--world requires <dev>=<platform>, e.g. shop=temporal:agents");
                };
                worlds.push(value.as_ref().to_string());
            }
            value if value.starts_with("--world=") => worlds.push(value.trim_start_matches("--world=").to_string()),
            "--incident-label" => {
                let Some(value) = iter.next() else {
                    anyhow::bail!("--incident-label requires a label");
                };
                add_labels(value.as_ref());
            }
            value if value.starts_with("--incident-label=") => {
                add_labels(value.trim_start_matches("--incident-label="));
            }
            "--framework" => {
                let Some(value) = iter.next() else {
                    anyhow::bail!("--framework requires exec:<command>, a URL, or a .json file");
                };
                frameworks.push(value.as_ref().to_string());
            }
            value if value.starts_with("--framework=") => frameworks.push(value.trim_start_matches("--framework=").to_string()),
            "--source" => {
                let Some(value) = iter.next() else {
                    anyhow::bail!("--source requires <layer>=<name>, e.g. issues=none");
                };
                sources.set(value.as_ref()).map_err(anyhow::Error::msg)?;
            }
            value if value.starts_with("--source=") => {
                sources.set(value.trim_start_matches("--source=")).map_err(anyhow::Error::msg)?;
            }
            "--web-bind" => {
                let Some(value) = iter.next() else {
                    anyhow::bail!("--web-bind requires an address, e.g. 0.0.0.0");
                };
                web_bind = parse_web_bind(value.as_ref(), tailscale_ips)?;
            }
            value if value.starts_with("--web-bind=") => {
                web_bind = parse_web_bind(value.trim_start_matches("--web-bind="), tailscale_ips)?;
            }
            "--runtime" => {
                let Some(value) = iter.next() else {
                    anyhow::bail!("--runtime requires temporal:<namespace> or k8s:[<context>/]<namespace>");
                };
                runtime_spec(value.as_ref(), &mut temporal, &mut kubernetes)?;
            }
            value if value.starts_with("--runtime=") => runtime_spec(value.trim_start_matches("--runtime="), &mut temporal, &mut kubernetes)?,
            "--temporal-ui" => {
                let Some(value) = iter.next() else {
                    anyhow::bail!("--temporal-ui requires a URL, e.g. http://localhost:8233");
                };
                temporal_ui = Some(value.as_ref().to_string());
            }
            value if value.starts_with("--temporal-ui=") => temporal_ui = Some(value.trim_start_matches("--temporal-ui=").to_string()),
            "--temporal-url" => {
                let Some(value) = iter.next() else {
                    anyhow::bail!("--temporal-url requires a URL, e.g. http://localhost:7243");
                };
                temporal_url = Some(value.as_ref().to_string());
            }
            value if value.starts_with("--temporal-url=") => {
                temporal_url = Some(value.trim_start_matches("--temporal-url=").to_string());
            }
            "--base-path" => {
                let Some(value) = iter.next() else {
                    anyhow::bail!("--base-path requires a path prefix, e.g. /ops/village");
                };
                mount.base_path = web::mount::base_path(value.as_ref()).map_err(anyhow::Error::msg)?;
            }
            value if value.starts_with("--base-path=") => {
                mount.base_path = web::mount::base_path(value.trim_start_matches("--base-path=")).map_err(anyhow::Error::msg)?;
            }
            "--frame-ancestors" => {
                let Some(value) = iter.next() else {
                    anyhow::bail!("--frame-ancestors requires CSP sources, e.g. \"'self' https://example.test\"");
                };
                mount.frame_ancestors = Some(web::mount::frame_ancestors(value.as_ref()).map_err(anyhow::Error::msg)?);
            }
            value if value.starts_with("--frame-ancestors=") => {
                mount.frame_ancestors = Some(web::mount::frame_ancestors(value.trim_start_matches("--frame-ancestors=")).map_err(anyhow::Error::msg)?);
            }
            "--public-host" => {
                let Some(value) = iter.next() else {
                    anyhow::bail!("--public-host requires a name, e.g. nuc-1");
                };
                public_host = Some(value.as_ref().to_string());
            }
            value if value.starts_with("--public-host=") => {
                public_host = Some(value.trim_start_matches("--public-host=").to_string());
            }
            "--themes-dir" => {
                let Some(value) = iter.next() else {
                    anyhow::bail!("--themes-dir requires a directory, e.g. ~/.agents-ui/themes");
                };
                themes_dir = Some(std::path::PathBuf::from(value.as_ref()));
            }
            value if value.starts_with("--themes-dir=") => {
                themes_dir = Some(std::path::PathBuf::from(value.trim_start_matches("--themes-dir=")));
            }
            _ => {}
        }
    }

    let selected = [has_claude, has_codex, has_droid, has_gemini, has_pi]
        .into_iter()
        .filter(|flag| *flag)
        .count();
    if selected > 1 {
        anyhow::bail!(
            "Use only one runtime flag: --claude, --codex, --droid, --gemini, or --pi"
        );
    }

    let agent_type = if has_pi {
        Some(AgentType::Pi)
    } else if has_gemini {
        Some(AgentType::Gemini)
    } else if has_droid {
        Some(AgentType::Droid)
    } else if has_codex {
        Some(AgentType::Codex)
    } else if has_claude {
        Some(AgentType::Claude)
    } else {
        None
    };

    for spec in &worlds {
        if web::world::WorldConfig::parse(spec, &[]).is_none() {
            anyhow::bail!("--world value '{spec}' is not <dev>=<platform>, e.g. shop=temporal:agents");
        }
    }

    for spec in &frameworks {
        if web::framework::ReportSpec::parse(spec).is_none() {
            anyhow::bail!("--framework value '{spec}' is not exec:<command>, an http(s) URL, file:<path>, or a .json file");
        }
    }

    // Runtime villages, outside frameworks and worlds only exist in the web view, so asking for one serves it.
    if (!temporal.is_empty() || !kubernetes.is_empty() || !worlds.is_empty() || !frameworks.is_empty()) && web_port.is_none() {
        web_port = Some(web::server::DEFAULT_PORT);
    }

    Ok(CliOptions { agent_type, server, web_port, headless, temporal, temporal_url, temporal_ui, kubernetes, web_bind, read_only, worlds, incident_labels, sources, frameworks, mount, public_host, themes_dir })
}

/// `AGENTS_UI_BASE_PATH` and `AGENTS_UI_FRAME_ANCESTORS` as flags placed
/// before the command line's own, so a flag given there wins. An empty
/// variable counts as unset.
fn with_env_flags(mut args: Vec<String>, env: impl Fn(&str) -> Option<String>) -> Vec<String> {
    let at = args.len().min(1);
    for (var, flag) in [("AGENTS_UI_FRAME_ANCESTORS", "--frame-ancestors"), ("AGENTS_UI_BASE_PATH", "--base-path")] {
        if let Some(value) = env(var).filter(|v| !v.is_empty()) {
            args.insert(at, format!("{flag}={value}"));
        }
    }
    args
}

/// `--runtime temporal:<namespace>` or `--runtime k8s:[<context>/]<namespace>`:
/// a runtime village drawn from one source.
fn runtime_spec(spec: &str, temporal: &mut Vec<String>, kubernetes: &mut Vec<String>) -> Result<()> {
    match spec.split_once(':') {
        Some(("temporal", ns)) if !ns.is_empty() => temporal.push(ns.to_string()),
        Some(("k8s" | "kubernetes", rest)) if web::kubernetes::KubeSource::parse(rest).is_some() => kubernetes.push(rest.to_string()),
        _ => anyhow::bail!("--runtime value '{spec}' is not temporal:<namespace> or k8s:[<context>/]<namespace>"),
    }
    Ok(())
}

/// `--web-bind` as a comma-separated list: IPv4 and IPv6 literals (`::1`,
/// `[fd7a::1]`), and `tailscale` for this machine's tailnet addresses. Any
/// entry that isn't one fails the whole flag, naming it, so a typo can't
/// silently drop an address.
fn parse_web_bind(
    raw: &str,
    tailscale: impl Fn() -> anyhow::Result<Vec<std::net::IpAddr>>,
) -> anyhow::Result<Vec<std::net::IpAddr>> {
    let mut ips = Vec::new();
    for entry in raw.split(',').map(str::trim) {
        if entry.is_empty() {
            anyhow::bail!("--web-bind '{raw}' has an empty entry");
        }
        if entry.eq_ignore_ascii_case("tailscale") {
            ips.extend(tailscale()?);
            continue;
        }
        let literal = entry.strip_prefix('[').and_then(|e| e.strip_suffix(']')).unwrap_or(entry);
        ips.push(literal.parse().map_err(|_| anyhow::anyhow!("--web-bind value '{entry}' is not an IP address (or `tailscale`)"))?);
    }
    ips.dedup();
    Ok(ips)
}

/// This machine's tailnet addresses, from `tailscale ip`.
fn tailscale_ips() -> anyhow::Result<Vec<std::net::IpAddr>> {
    let out = std::process::Command::new("tailscale")
        .arg("ip")
        .output()
        .map_err(|e| anyhow::anyhow!("--web-bind tailscale: couldn't run `tailscale ip`: {e}"))?;
    let ips: Vec<std::net::IpAddr> =
        String::from_utf8_lossy(&out.stdout).lines().filter_map(|l| l.trim().parse().ok()).collect();
    if !out.status.success() || ips.is_empty() {
        anyhow::bail!("--web-bind tailscale: `tailscale ip` reported no addresses (is tailscale up?)");
    }
    Ok(ips)
}

/// Where the web UI listens: loopback unless `--web-bind` says otherwise.
fn web_addrs(cli: &CliOptions, port: u16) -> Vec<std::net::SocketAddr> {
    let ips = if cli.web_bind.is_empty() { vec![std::net::IpAddr::from([127, 0, 0, 1])] } else { cli.web_bind.clone() };
    ips.into_iter().map(|ip| std::net::SocketAddr::new(ip, port)).collect()
}

/// The village sources: swarm villages from `--source`, a village per
/// `--temporal` namespace, and a world per `--world`.
fn village_cache(cli: &CliOptions) -> web::source::Villages {
    let url = cli
        .temporal_url
        .clone()
        .unwrap_or_else(|| web::temporal::DEFAULT_HTTP_URL.to_string());
    let labels = if cli.incident_labels.is_empty() { vec![web::world::DEFAULT_INCIDENT_LABEL.to_string()] } else { cli.incident_labels.clone() };
    let villages = web::source::Villages::from_config(
        &cli.sources,
        cli.temporal
            .iter()
            .map(|namespace| web::temporal::TemporalSource { namespace: namespace.clone(), http_url: url.clone(), ui_url: cli.temporal_ui.clone() })
            .collect(),
        cli.kubernetes.iter().filter_map(|spec| web::kubernetes::KubeSource::parse(spec)).collect(),
        cli.frameworks.iter().filter_map(|spec| web::framework::ReportSpec::parse(spec)).collect(),
        cli.worlds.iter().filter_map(|spec| web::world::WorldConfig::parse(spec, &labels)).collect(),
    );
    tracing::info!("Village sources: {}", villages.source_names().join("; "));
    villages
}

fn select_initial_agent_type(
    cli_agent_type: Option<AgentType>,
    repo_root: Option<&Path>,
) -> Result<Option<AgentType>> {
    if let Some(agent_type) = cli_agent_type {
        Ok(Some(agent_type))
    } else if let Some(root) = repo_root {
        crate::config::persistence::load_repo_agent_type(root)
    } else {
        Ok(None)
    }
}

#[tokio::main]
async fn main() -> Result<()> {
    let args: Vec<String> = std::env::args().collect();
    match args.get(1).map(String::as_str) {
        // `agents-tui service install|uninstall|status|restart`: the served
        // agents-tui as a user service (src/service/).
        Some("service") => std::process::exit(service::run(&args[2..], &mut std::io::stdout())),
        // `agents-tui open <agents-ui://attach?...>`: the village's link
        // handler (src/handler/).
        Some("open") => std::process::exit(handler::run_open(&args[2..], &mut std::io::stdout())),
        // `agents-tui handler install [--dry-run]`: register `open` as this
        // desktop's `agents-ui://` handler (src/handler/).
        Some("handler") => std::process::exit(handler::run_install(&args[2..], &mut std::io::stdout())),
        // `service status` reports the version of the binary a unit runs.
        Some("--version" | "-V") => {
            println!("agents-tui {}", env!("CARGO_PKG_VERSION"));
            return Ok(());
        }
        _ => {}
    }
    let cli = parse_cli_options(with_env_flags(args, |var| std::env::var(var).ok()))?;
    let transport = ServerTransport::new(cli.server.clone());

    if cli.headless {
        return run_headless(&cli).await;
    }

    let cwd = std::env::current_dir().ok();
    let repo_root = cwd
        .as_deref()
        .and_then(crate::config::persistence::find_repo_root);

    let requested_agent_type =
        select_initial_agent_type(cli.agent_type.clone(), repo_root.as_deref())?;
    let outcome = crate::runtime::validate_environment(
        &transport,
        requested_agent_type.as_ref(),
        repo_root.as_deref(),
    )
    .await?;

    // Offer what is installed rather than refusing to start. A repo's saved
    // default runtime outlives the machine it was chosen on: cloning that repo
    // somewhere without that CLI used to abort at startup ("droid is not
    // installed on this machine") instead of falling back to a runtime that
    // is present.
    let installed = crate::runtime::installed_runtimes(&transport).await;
    let (initial_agent_type, fallback_note) = match (&requested_agent_type, &outcome.runtime_warning)
    {
        (Some(requested), Some(warning)) => match installed.first() {
            Some(replacement) => (
                Some(replacement.clone()),
                Some(format!("{warning} Using {replacement} instead.")),
            ),
            // Nothing installed at all: keep the request so the UI still names
            // the runtime the repo expects, and say what is missing.
            None => (Some(requested.clone()), Some(warning.clone())),
        },
        _ => (requested_agent_type, outcome.runtime_warning.clone()),
    };

    let startup_warning = match (fallback_note, outcome.gh_warning) {
        (Some(runtime), Some(gh)) => Some(format!("{runtime}  {gh}")),
        (Some(runtime), None) => Some(runtime),
        (None, gh) => gh,
    };

    // Initialize logging to file (not stdout, since we own the terminal)
    tracing_subscriber::fmt()
        .with_writer(|| {
            let log_dir = dirs::data_local_dir()
                .unwrap_or_else(|| std::path::PathBuf::from("."))
                .join("agents-ui");
            if let Err(e) = std::fs::create_dir_all(&log_dir) {
                eprintln!(
                    "agents-tui: failed to create log directory {}: {}",
                    log_dir.display(),
                    e
                );
                return Box::new(std::io::sink()) as Box<dyn std::io::Write + Send>;
            }

            match std::fs::OpenOptions::new()
                .create(true)
                .append(true)
                .open(log_dir.join("agents-ui.log"))
            {
                Ok(file) => Box::new(file) as Box<dyn std::io::Write + Send>,
                Err(e) => {
                    eprintln!(
                        "agents-tui: failed to open log file in {}: {}",
                        log_dir.display(),
                        e
                    );
                    Box::new(std::io::sink()) as Box<dyn std::io::Write + Send>
                }
            }
        })
        .with_ansi(false)
        .init();
    if let Some(note) = handler::repair_registration() {
        tracing::info!("{note}");
    }

    let mut terminal = tui::init()?;

    // Start web server if requested
    let web_state = cli.web_port.map(|port| {
        let shared = web::new_shared_state();

        // Discovery poller: populates web state from tmux independently of the TUI
        let (discovery_state, swarm_sources) = (shared.clone(), cli.sources.swarm_sources());
        tokio::spawn(async move {
            web::discovery::run(discovery_state, swarm_sources).await;
        });

        // HTTP server
        let transport = crate::transport::ServerTransport::new(cli.server.clone());
        let web_server_state = web::server::WebServerState {
            swarms: shared.clone(),
            transport,
            village: village_cache(&cli),
            swarm_sources: std::sync::Arc::new(cli.sources.swarm_sources()),
            since: Default::default(),
            public_host: cli.public_host.clone().unwrap_or_else(web::server::local_hostname),
        };
        web::themes_dir::set(cli.themes_dir.clone());
        let (addrs, read_only, mount) = (web_addrs(&cli, port), cli.read_only, cli.mount.clone());
        tokio::spawn(async move {
            if let Err(e) = web::server::run(&addrs, read_only, &mount, web_server_state).await {
                tracing::error!("Web server exited with error: {e:#}");
            }
        });

        shared
    });

    let mut app = app::App::new(
        initial_agent_type,
        cli.agent_type.is_some(),
        repo_root,
        cli.server,
        startup_warning,
        web_state,
        installed,
    )
    .await?;
    let result = app.run(&mut terminal).await;
    if let Err(e) = &result {
        tracing::error!("TUI runtime failed: {e:#}");
    }
    if let Err(e) = tui::restore() {
        tracing::error!("Failed to restore terminal state: {e:#}");
        return Err(e);
    }
    result
}

/// Run the web dashboard with no TUI, blocking until the server stops.
///
/// This is the mode a service manager wants. `--web` on its own still builds a
/// terminal and runs the interactive event loop, which means it dies with the
/// terminal that launched it; under systemd it has no tty to initialize at all.
/// Discovery already reads tmux directly (`web::discovery`), so the swarm view
/// stays live with nothing attached.
///
/// Logs go to stderr here rather than to the log file, so `journalctl --user`
/// shows them. Nothing owns the terminal in this mode, so stderr is free.
async fn run_headless(cli: &CliOptions) -> Result<()> {
    tracing_subscriber::fmt()
        .with_writer(std::io::stderr)
        .with_ansi(false)
        .init();
    if let Some(note) = handler::repair_registration() {
        tracing::info!("{note}");
    }

    let port = cli.web_port.unwrap_or(web::server::DEFAULT_PORT);
    let shared = web::new_shared_state();

    let (discovery_state, swarm_sources) = (shared.clone(), cli.sources.swarm_sources());
    tokio::spawn(async move {
        web::discovery::run(discovery_state, swarm_sources).await;
    });

    let state = web::server::WebServerState {
        swarms: shared,
        transport: ServerTransport::new(cli.server.clone()),
        village: village_cache(&cli),
        swarm_sources: std::sync::Arc::new(cli.sources.swarm_sources()),
        since: Default::default(),
        public_host: cli.public_host.clone().unwrap_or_else(web::server::local_hostname),
    };
    web::themes_dir::set(cli.themes_dir.clone());

    // Unlike the TUI path, this awaits the server instead of detaching it --
    // the process has nothing else to keep it alive.
    web::server::run(&web_addrs(cli, port), cli.read_only, &cli.mount, state).await
}

#[cfg(test)]
mod tests {
    use super::{CliOptions, parse_cli_options, select_initial_agent_type, parse_web_bind, web_addrs, with_env_flags};
    use crate::model::swarm::AgentType;
    use std::path::PathBuf;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_path(name: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        std::env::temp_dir().join(format!(
            "agents-ui-main-{name}-{}-{nanos}",
            std::process::id()
        ))
    }

    #[test]
    fn defaults_to_none() {
        let args = vec!["agents-tui"];
        assert_eq!(
            parse_cli_options(args).unwrap(),
            CliOptions {
                agent_type: None,
                server: None,
                web_port: None,
                headless: false,
                temporal: Vec::new(),
                temporal_url: None,
                temporal_ui: None,
                kubernetes: Vec::new(),
                web_bind: Vec::new(),
                read_only: false,
                worlds: Vec::new(),
                incident_labels: Vec::new(),
                sources: Default::default(),
                frameworks: Vec::new(),
                mount: Default::default(),
                public_host: None,
                themes_dir: None,
            }
        );
    }

    #[test]
    fn base_path_and_frame_ancestors_from_flags_or_the_environment() {
        let cli = parse_cli_options(["agents-tui", "--headless", "--base-path", "ops/village/", "--frame-ancestors='self' https://example.test"]).unwrap();
        assert_eq!(cli.mount.base_path, "/ops/village");
        assert_eq!(cli.mount.frame_ancestors.unwrap(), "frame-ancestors 'self' https://example.test");
        assert!(parse_cli_options(["agents-tui", "--base-path", "/x/{y}"]).is_err());
        assert!(parse_cli_options(["agents-tui", "--frame-ancestors", "'self'; script-src *"]).is_err());
        assert!(parse_cli_options(["agents-tui", "--base-path"]).is_err());

        let env = |var: &str| match var {
            "AGENTS_UI_BASE_PATH" => Some("/from/env".to_string()),
            "AGENTS_UI_FRAME_ANCESTORS" => Some("https://example.test".to_string()),
            _ => None,
        };
        let args = |extra: &[&str]| ["agents-tui", "--headless"].iter().chain(extra).map(|s| s.to_string()).collect::<Vec<_>>();
        let from_env = parse_cli_options(with_env_flags(args(&[]), env)).unwrap();
        assert_eq!(from_env.mount.base_path, "/from/env");
        assert_eq!(from_env.mount.frame_ancestors.unwrap(), "frame-ancestors https://example.test");
        let flag_wins = parse_cli_options(with_env_flags(args(&["--base-path=/from/flag"]), env)).unwrap();
        assert_eq!(flag_wins.mount.base_path, "/from/flag");
        assert_eq!(parse_cli_options(with_env_flags(args(&[]), |_| None)).unwrap().mount, Default::default());
        assert_eq!(parse_cli_options(with_env_flags(args(&[]), |_| Some(String::new()))).unwrap().mount, Default::default());
    }

    #[test]
    fn themes_dir_flag_names_the_outside_themes() {
        assert_eq!(parse_cli_options(["agents-tui"]).unwrap().themes_dir, None);
        assert_eq!(parse_cli_options(["agents-tui", "--themes-dir", "/t"]).unwrap().themes_dir, Some("/t".into()));
        assert_eq!(parse_cli_options(["agents-tui", "--themes-dir=/u"]).unwrap().themes_dir, Some("/u".into()));
        assert!(parse_cli_options(["agents-tui", "--themes-dir"]).is_err());
    }

    #[test]
    fn public_host_flag_overrides_the_local_hostname() {
        assert_eq!(parse_cli_options(["agents-tui"]).unwrap().public_host, None);
        let cli = parse_cli_options(["agents-tui", "--public-host", "nuc-1"]).unwrap();
        assert_eq!(cli.public_host, Some("nuc-1".to_string()));
        let cli = parse_cli_options(["agents-tui", "--public-host=nuc-1.tailnet"]).unwrap();
        assert_eq!(cli.public_host, Some("nuc-1.tailnet".to_string()));
        assert!(parse_cli_options(["agents-tui", "--public-host"]).is_err());
    }

    #[test]
    fn temporal_namespaces_turn_on_the_web_view() {
        let cli = parse_cli_options(["agents-tui", "--temporal", "agents", "--temporal=ops", "--temporal-url", "http://t:7243"]).unwrap();
        assert_eq!(cli.temporal, vec!["agents", "ops"]);
        assert_eq!(cli.temporal_url.as_deref(), Some("http://t:7243"));
        assert_eq!(cli.web_port, Some(crate::web::server::DEFAULT_PORT));
        assert!(parse_cli_options(["agents-tui", "--temporal"]).is_err());
    }

    #[test]
    fn web_bind_and_read_only() {
        let cli = parse_cli_options(["agents-tui", "--headless", "--web-bind", "0.0.0.0", "--read-only"]).unwrap();
        assert_eq!(web_addrs(&cli, 7878), ["0.0.0.0:7878".parse().unwrap()]);
        assert!(cli.read_only);
        let local = parse_cli_options(["agents-tui", "--web"]).unwrap();
        assert_eq!(web_addrs(&local, 7878), ["127.0.0.1:7878".parse().unwrap()]);
        assert!(parse_cli_options(["agents-tui", "--web-bind", "nope"]).is_err());
    }

    #[test]
    fn web_bind_takes_a_list_of_addresses() {
        let cli = parse_cli_options(["agents-tui", "--headless", "--web-bind", "127.0.0.1,100.64.0.1"]).unwrap();
        let want: Vec<std::net::SocketAddr> = vec!["127.0.0.1:7890".parse().unwrap(), "100.64.0.1:7890".parse().unwrap()];
        assert_eq!(web_addrs(&cli, 7890), want);
        let eq = parse_cli_options(["agents-tui", "--web-bind=127.0.0.1, ::1"]).unwrap();
        assert_eq!(web_addrs(&eq, 1), ["127.0.0.1:1".parse().unwrap(), "[::1]:1".parse().unwrap()] as [std::net::SocketAddr; 2]);
    }

    #[test]
    fn web_bind_parses_ipv6_and_names_bad_entries() {
        let none = || -> anyhow::Result<Vec<std::net::IpAddr>> { anyhow::bail!("no tailscale here") };
        assert_eq!(parse_web_bind("[fd7a:115c::1]", none).unwrap(), ["fd7a:115c::1".parse::<std::net::IpAddr>().unwrap()]);
        assert_eq!(parse_web_bind("::1", none).unwrap(), ["::1".parse::<std::net::IpAddr>().unwrap()]);
        let err = parse_web_bind("127.0.0.1,127.0.0.l", none).unwrap_err().to_string();
        assert!(err.contains("'127.0.0.l'"), "{err}");
        assert!(parse_web_bind("127.0.0.1,", none).is_err(), "a trailing comma is a typo, not nothing");
        assert!(parse_web_bind("tailscale", none).is_err());
    }

    #[test]
    fn web_bind_tailscale_expands_to_the_tailnet_addresses() {
        let ts = || Ok(vec!["100.64.0.1".parse().unwrap(), "fd7a::5".parse().unwrap()]);
        let ips = parse_web_bind("127.0.0.1,tailscale", ts).unwrap();
        assert_eq!(ips, ["127.0.0.1", "100.64.0.1", "fd7a::5"].map(|s| s.parse::<std::net::IpAddr>().unwrap()));
    }

    #[test]
    fn worlds_pair_a_dev_village_with_its_platform() {
        let cli = parse_cli_options(["agents-tui", "--world", "shop=temporal:agents", "--incident-label", "sre"]).unwrap();
        assert_eq!(cli.worlds, vec!["shop=temporal:agents"]);
        assert_eq!(cli.incident_labels, vec!["sre"]);
        assert_eq!(cli.web_port, Some(crate::web::server::DEFAULT_PORT));
        assert!(parse_cli_options(["agents-tui", "--world", "shop"]).is_err());
        // Repeatable, comma-separated, and a value ending in `:` is kept as the prefix it is.
        let cli = parse_cli_options(["agents-tui", "--world", "a=b", "--incident-label", "channel:", "--incident-label=sre, ops"]).unwrap();
        assert_eq!(cli.incident_labels, vec!["channel:", "sre", "ops"]);
    }

    #[test]
    fn sources_swap_layers() {
        let cli = parse_cli_options(["agents-tui", "--source", "swarms=herdr", "--source=issues=none"]).unwrap();
        assert_eq!(cli.sources.swarms, vec!["herdr"]);
        assert_eq!(cli.sources.issues, "none");
        assert_eq!(cli.sources.pipeline, "autocoder");
        assert!(parse_cli_options(["agents-tui", "--source", "issues=jira"]).is_err());
        assert!(parse_cli_options(["agents-tui", "--source"]).is_err());
    }

    #[test]
    fn runtimes_pick_a_source() {
        let cli = parse_cli_options(["agents-tui", "--runtime", "k8s:prod/shop", "--runtime=temporal:agents"]).unwrap();
        assert_eq!(cli.kubernetes, vec!["prod/shop"]);
        assert_eq!(cli.temporal, vec!["agents"]);
        assert_eq!(cli.web_port, Some(crate::web::server::DEFAULT_PORT));
        assert!(parse_cli_options(["agents-tui", "--runtime", "nomad:x"]).is_err());
        assert!(parse_cli_options(["agents-tui", "--runtime", "k8s:"]).is_err());
    }

    #[test]
    fn frameworks_read_outside_reports() {
        let cli = parse_cli_options(["agents-tui", "--framework", "exec:./adapter.py", "--framework=https://agentex.local/village"]).unwrap();
        assert_eq!(cli.frameworks.len(), 2);
        assert_eq!(cli.web_port, Some(crate::web::server::DEFAULT_PORT));
        assert!(parse_cli_options(["agents-tui", "--framework", "shop"]).is_err());
    }

    #[test]
    fn picks_droid_when_flag_present() {
        let args = vec!["agents-tui", "--droid"];
        assert_eq!(
            parse_cli_options(args).unwrap().agent_type,
            Some(AgentType::Droid)
        );
    }

    #[test]
    fn picks_codex_when_flag_present() {
        let args = vec!["agents-tui", "--codex"];
        assert_eq!(
            parse_cli_options(args).unwrap().agent_type,
            Some(AgentType::Codex)
        );
    }

    #[test]
    fn picks_claude_when_flag_present() {
        let args = vec!["agents-tui", "--claude"];
        assert_eq!(
            parse_cli_options(args).unwrap().agent_type,
            Some(AgentType::Claude)
        );
    }

    #[test]
    fn picks_gemini_when_flag_present() {
        let args = vec!["agents-tui", "--gemini"];
        assert_eq!(
            parse_cli_options(args).unwrap().agent_type,
            Some(AgentType::Gemini)
        );
    }

    #[test]
    fn rejects_conflicting_runtime_flags() {
        let args = vec!["agents-tui", "--claude", "--gemini"];
        assert!(parse_cli_options(args).is_err());
    }

    #[test]
    fn parses_server_flag_variants() {
        let args = vec!["agents-tui", "--codex", "--server", "builder"];
        assert_eq!(
            parse_cli_options(args).unwrap(),
            CliOptions {
                agent_type: Some(AgentType::Codex),
                server: Some("builder".to_string()),
                web_port: None,
                headless: false,
                temporal: Vec::new(),
                temporal_url: None,
                temporal_ui: None,
                kubernetes: Vec::new(),
                web_bind: Vec::new(),
                read_only: false,
                worlds: Vec::new(),
                incident_labels: Vec::new(),
                sources: Default::default(),
                frameworks: Vec::new(),
                mount: Default::default(),
                public_host: None,
                themes_dir: None,
            }
        );

        let args = vec!["agents-tui", "--server=builder"];
        assert_eq!(
            parse_cli_options(args).unwrap(),
            CliOptions {
                agent_type: None,
                server: Some("builder".to_string()),
                web_port: None,
                headless: false,
                temporal: Vec::new(),
                temporal_url: None,
                temporal_ui: None,
                kubernetes: Vec::new(),
                web_bind: Vec::new(),
                read_only: false,
                worlds: Vec::new(),
                incident_labels: Vec::new(),
                sources: Default::default(),
                frameworks: Vec::new(),
                mount: Default::default(),
                public_host: None,
                themes_dir: None,
            }
        );
    }

    #[test]
    fn cli_runtime_overrides_saved_repo_runtime() {
        let root = temp_path("runtime-override");
        std::fs::create_dir_all(root.join(".git")).unwrap();
        crate::config::persistence::save_repo_agent_type(&root, &AgentType::Claude).unwrap();

        let selected = select_initial_agent_type(Some(AgentType::Droid), Some(&root)).unwrap();
        assert_eq!(selected, Some(AgentType::Droid));

        std::fs::remove_dir_all(root).ok();
    }

    #[test]
    fn web_flag_sets_default_port() {
        let args = vec!["agents-tui", "--web"];
        let opts = parse_cli_options(args).unwrap();
        assert_eq!(
            opts.web_port,
            Some(crate::web::server::DEFAULT_PORT)
        );
    }

    #[test]
    fn headless_flag_implies_web_on_default_port() {
        let opts = parse_cli_options(vec!["agents-tui", "--headless"]).unwrap();
        assert!(opts.headless);
        assert_eq!(opts.web_port, Some(crate::web::server::DEFAULT_PORT));
    }

    #[test]
    fn headless_flag_respects_explicit_port() {
        let opts =
            parse_cli_options(vec!["agents-tui", "--headless", "--web-port=9100"]).unwrap();
        assert!(opts.headless);
        assert_eq!(opts.web_port, Some(9100u16));
    }

    #[test]
    fn web_flag_alone_is_not_headless() {
        let opts = parse_cli_options(vec!["agents-tui", "--web"]).unwrap();
        assert!(!opts.headless);
    }

    #[test]
    fn web_port_flag_space_separated() {
        let args = vec!["agents-tui", "--web-port", "9000"];
        let opts = parse_cli_options(args).unwrap();
        assert_eq!(opts.web_port, Some(9000u16));
    }

    #[test]
    fn web_port_flag_equals_separated() {
        let args = vec!["agents-tui", "--web-port=8080"];
        let opts = parse_cli_options(args).unwrap();
        assert_eq!(opts.web_port, Some(8080u16));
    }

    #[test]
    fn web_port_flag_rejects_invalid_port() {
        let args = vec!["agents-tui", "--web-port", "notaport"];
        assert!(parse_cli_options(args).is_err());
    }

    #[test]
    fn no_web_flags_gives_none_port() {
        let args = vec!["agents-tui", "--claude"];
        let opts = parse_cli_options(args).unwrap();
        assert_eq!(opts.web_port, None);
    }
}
