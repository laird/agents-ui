# agents-tui

`agents-tui` launches, reconnects to and supervises multi-agent coding swarms that run inside `tmux` or `herdr`. It has two faces:

- a **terminal UI** for watching manager and worker sessions, inspecting blocked work and typing straight into any agent's pane;
- a **web UI**: a dashboard of every swarm, and the **village** (`/village`), which draws each swarm as a 16-bit village you can leave on a wall display, in a browser tab or as your screensaver.

## What It Does

- starts new swarms for a repo with autocoder's `autocoder-ctl start`, resumes stopped ones with `autocoder-ctl resume`, and reconnects to running ones by session name
- supports several agent runtimes: Claude, Codex, Droid, Gemini and Pi
- shows manager and worker panes live, and forwards your keystrokes to them
- works locally, or on another host over SSH with `--server`
- serves the dashboard and the village over HTTP (`--web` beside the TUI, `--headless` without it), optionally read-only, and as a systemd or launchd user service
- draws more than coding swarms in the village: Temporal namespaces and Kubernetes namespaces as runtime villages, any other agent framework through a small adapter (the village protocol), dev villages paired with the platform they build (worlds), and groups of related repos as one valley
- offers worker controls from the village (nudge, release, stop, restart), filing issues, and an **Open in herdr** link that opens an agent's pane in a terminal on your computer
- plugs into Omarchy: a bar widget, desktop notifications and the village as the screensaver
- remembers the default runtime per repo in `.agents-ui.toml`

## Requirements

### Required

- **Rust** 1.85+
- **tmux**
- **git**
- at least one supported runtime CLI:
  - **Claude Code**: [Anthropic docs](https://docs.anthropic.com/en/docs/claude-code)
  - **Codex**: `npm install -g @openai/codex`
  - **Droid**: [droid.dev](https://droid.dev)
  - **Gemini CLI**: [ai.google.dev](https://ai.google.dev)
  - **Pi**: `curl -fsSL https://pi.dev/install.sh | sh`

### Repo Integration

Swarms are started and resumed by the **autocoder** plugin from [`laird/agents`](https://github.com/laird/agents): `autocoder-ctl start` installs the plugin when it is missing. agents-tui has no launcher of its own, so an autocoder without `start` is told to update. Some runtimes need more:

- **Claude**: the `laird/agents` Claude marketplace and autocoder plugin
- **Codex**: Codex repo or user assets installed
- **Droid**: the Droid plugin and assets from `laird/agents`
- **Gemini**: a sibling `../agents` checkout (its skills, `.agent` scripts and agents content)

### Recommended

- **GitHub CLI (`gh`)** for issue refresh, dispatch flows, and GitHub integration:

```bash
# macOS
brew install gh

# Debian/Ubuntu
sudo apt install gh

gh auth login
```

If `gh` is missing or unauthenticated, the TUI still starts, but GitHub-backed features are limited.

Optional, for the matching features:

- **herdr**, to run swarms in herdr instead of tmux (`--source swarms=herdr`)
- **curl**, for Temporal villages; **kubectl**, for Kubernetes ones
- **Node 22+**, to run the village's node tests
- **Omarchy**, for the bar widget, notifications and screensaver

## Quick Start

```bash
# Build
cargo build

# Run with the repo's saved/default runtime
cargo run

# Pin a runtime from the CLI
cargo run -- --claude
cargo run -- --codex
cargo run -- --droid
cargo run -- --pi

# Serve the web UI beside the TUI: http://127.0.0.1:7878/ (dashboard) and /village
cargo run -- --web

# Connect to a remote host over SSH
cargo run -- --codex --server buildbox
```

After install:

```bash
cargo install --path .
agents-tui
```

Without a clone, install from GitHub and serve the village headless:

```bash
cargo install --git https://github.com/laird/agents-ui agents-tui
agents-tui --headless      # then open http://127.0.0.1:7878/village
```

`cargo build` writes the binary to `target/debug/agents-tui` (`target/release/agents-tui` with `--release`).

### The web UI: dashboard and village

`--web` serves the web UI alongside the TUI; `--headless` serves it without
a terminal. Both listen on `127.0.0.1:7878` by default (`--web-port`,
`--web-bind`).

- `/` is the dashboard: every swarm, its agents and their state.
- `/village` draws each swarm as a village. Houses are workers, the hall is
  the manager, the notice board holds blocked issues, the gatehouse is the
  merge gate, and landed work sails from the quay as it is deployed and
  released. Anything waiting on you (a question, a permission prompt) is the
  loudest thing on the map. Pick a style in the title bar (Medieval village,
  Modern business district, Future, North Pole) or add your own theme.
- Click a house, a person or a crate to see what it is doing, open its
  issue, open its pane, or (unless `--read-only`) nudge, release, stop or
  restart a worker.
- `/api/village`, `/api/report` and `/api/swarms` serve the same data as
  JSON.

To try it without agents, `tools/mock/demo.sh` runs agents-tui against
simulated herdr and Temporal swarms (`RUNTIME=k8s` for Kubernetes instead of Temporal), and
`python3 tools/mock/replay-build.py <recording> replay.html` builds a
self-contained page that replays a recording.

The full guide is [docs/village.md](docs/village.md): Temporal and
Kubernetes villages, worlds, valleys of related repos, the environment row
and the ship, sources, and serving behind a reverse proxy.
[docs/village-protocol.md](docs/village-protocol.md) explains how to draw
another agent framework, and [docs/village-themes.md](docs/village-themes.md)
how to write a theme.

### Put your agents in the village

**An autocoder or modernize swarm needs nothing more.** Swarms under tmux or
herdr are found automatically. The village takes the agent in `<repo>` as the
manager (unless the swarm manifest or a `review` pane names another) and the
one in `<repo>-wt-<N>` as worker N (the layout autocoder's `start-parallel`
makes), and reads each worker's issue from the
`feature/issue-<N>` branch `/fix` checks out.

**Any other agents or application: write an adapter.** An adapter is any
program that prints a JSON report of what is running, in the neutral
`agents-village/v1` shape. Only `project` is required:

```json
{
  "schema": "agents-village/v1",
  "project": "my-app",
  "coordinator": { "id": "lead", "agents": [{ "name": "planner", "state": "working" }] },
  "workstreams": [
    { "id": "job-17", "task": "42", "agents": [{ "name": "researcher", "state": "running" }] },
    { "id": "job-18", "agents": [{ "name": "reviewer", "state": "awaiting", "detail": "Approve the refund?" }] }
  ],
  "tasks": [{ "id": "42", "title": "Summarise Q3 tickets", "priority": "P1" }]
}
```

`coordinator` is the castle, each `workstreams[]` entry is a house and its
`agents` are the crew, and `tasks[]` are the backlog: crates at the docks, or a
house's job when its `task` names one. States may use your framework's own
words: `running`, `busy` and `in_progress` all mean working, and `blocked`,
`awaiting` and `needs_input` raise the red `!`. Point the village at the
adapter:

```bash
agents-tui --headless --framework exec:./my-adapter.py         # a command that prints the report
agents-tui --headless --framework https://my-app.local/village # or a URL that returns it
agents-tui --headless --framework ./village.json               # or a file your app rewrites
```

It is re-read every few seconds, so keep the adapter quick and read-only. A
failing adapter shows on the board as "unreachable" rather than disappearing.
Start from [`tools/adapters/adapter-template.py`](tools/adapters/adapter-template.py);
[`docs/village-protocol.md`](docs/village-protocol.md) lists every field
(sub-agents, pipelines, builds, runtime villages).

**Or have your agent do it.** Give it this prompt:

> Read https://github.com/laird/agents-ui/blob/master/docs/village-protocol.md and copy `tools/adapters/adapter-template.py` from that repo. Write an adapter that reports what this project's agents are doing right now, read-only, from the state they already keep (logs, a database, an API or a status file). Map the supervisor to `coordinator`, each running job or session to a `workstream`, and queued work to `tasks`. Run `agents-tui --headless --framework exec:<adapter>` and check that the village at http://127.0.0.1:7878/village shows them.

### Run the village and dashboard as a service

To keep the web UI serving (started at login, restarted on failure), install
it as a user service:

```bash
cargo install --path . && agents-tui service install
```

On Linux this writes the systemd user unit
`~/.config/systemd/user/agents-tui.service` (with the installed binary's
path, and a `PATH` that finds `gh`, `git`, `herdr` and `claude`), enables and
starts it, and waits until `/village` answers. On macOS it writes the launchd
agent `~/Library/LaunchAgents/com.agents-ui.agents-tui.plist` and bootstraps
it into your login session. Options mirror the server's flags:

- `--web-port N` (default 7890) and `--web-bind ADDR[,ADDR]` (default
  `127.0.0.1`). When tailscale is up it suggests `127.0.0.1,tailscale`, which
  also serves your tailnet devices.
- `--source LAYER=NAME`, repeatable (default `swarms=herdr` when herdr is on
  `PATH`), and `--read-only`.
- `--base-path PREFIX` and `--frame-ancestors SOURCES`, for serving behind a
  reverse proxy (see CLI Options). With a base path, `install`, `status` and
  `restart` check the village at `<prefix>/api/village`.
- `--themes-dir DIR`: village themes from outside the repo (see below).
- `--dry-run` prints the unit and the commands and changes nothing.

**Linger (Linux):** systemd stops user services when you log out. Pass `--linger` (it
runs `loginctl enable-linger $USER`) to keep the village serving while you're
logged out. Without it, `install` tells you, but never turns it on by itself.

**No LAN by default:** the UI has no authentication, so `install` refuses
`0.0.0.0` or `::` unless you pass `--allow-lan`. Prefer `127.0.0.1,tailscale`.

Re-run `install` to change options (it shows what changed and restarts).
Each run writes only the options it is given, so name every one you want to
keep.
`agents-tui service status` shows its state, URL and binary;
`agents-tui service restart` restarts it; `agents-tui service uninstall`
stops and removes it. autocoder's `deploy.sh --env deploy` (see CLAUDE.md)
restarts this unit. That environment's name is the first entry in
`.autocoder.json`; rename it to match the host you install on.

### Open an agent's pane from the village

An agent's dialog in the village has **Open in herdr** (or tmux): an
`agents-ui://attach?...` link that opens that agent's pane in a terminal on
your computer. Register this binary as the link's handler once:

```bash
agents-tui handler install            # --dry-run shows what it would do
```

- **Linux:** writes `~/.local/share/applications/agents-tui-open.desktop` and
  registers it with `xdg-mime`. The pane opens in `omarchy-launch-terminal`,
  `xdg-terminal-exec`, `$TERMINAL`, or a common emulator.
- **macOS:** builds `~/Applications/AgentsUILinkHandler.app` (an AppleScript
  applet, with its source kept in
  `~/Library/Application Support/agents-tui/link-handler.applescript`),
  declares the scheme, signs it ad hoc and registers it with LaunchServices.
  The pane opens in Ghostty when it is installed, else Terminal.

The handler runs `agents-tui open <url>`, which refuses a host that is not
this machine, a tailnet peer or a saved herdr machine, and opens herdr on
the swarm: `herdr` for this machine, `herdr --remote <host>` for another
(#617). A tmux pane attaches with `tmux attach` (over `ssh -t` for another
host). Without a handler, the page opens the web terminal instead.

If the registration is left pointing at a deleted `.desktop` file, the
browser reports an app it can't find. agents-tui puts the file back the
next time it starts (the TUI or `--headless`), or run `agents-tui handler
install` again.

**iOS** has no handler: the link opens the web terminal until you choose an
SSH app under it. **Blink** runs `ssh -t <host> herdr agent attach <pane>`
itself (give the page the key from Blink's Settings > x-callback-url);
**Termius** only opens `ssh://<host>`, so the page shows the command to paste.
The page remembers the choice, and **Change SSH app** clears it.

## CLI Options

Runtime and host:

- `--claude`, `--codex`, `--droid`, `--gemini`, `--pi`
- `--server <host>` (or `--server=<host>`)

Subcommands:

- `agents-tui service install|status|restart|uninstall`: the web UI as a user service (above)
- `agents-tui handler install`: register the `agents-ui://` link handler (above)
- `agents-tui open <url>`: what the handler runs
- `agents-tui --version`

What the village draws (each explained in `docs/village.md`):

- `--source <layer>=<name>[,<name>]` picks the source for a layer: `swarms` (`tmux`, `herdr`, `saved`), `issues` (`github`, `none`), `pipeline` (`autocoder`, `none`), `activity` (`claude`, `none`)
- `--temporal <namespace>` (repeatable), with `--temporal-url <url>` and `--temporal-ui <url>`: a village per Temporal namespace
- `--runtime temporal:<namespace>` or `--runtime k8s:[<context>/]<namespace>`: a runtime village from Temporal or Kubernetes
- `--framework exec:<cmd>|<url>|<file>` (repeatable): a village from any framework's adapter (`docs/village-protocol.md`)
- `--public-host <name>`: the tailnet or SSH name the "Open in herdr" link uses for this machine (the local hostname by default)

Web UI flags: `--web` (alongside the TUI), `--headless` (web UI only), `--web-port <port>`, `--read-only`, `--group <path>` (the group manifest the valley of related repos reads, `~/.agents-ui/group.json` by default; see `docs/village.md`), and `--web-bind <addr>[,<addr>...]`. `--web-bind` sets where the UI listens and defaults to `127.0.0.1`. It takes IPv4 or IPv6 literals, or `tailscale` for this machine's tailnet addresses, and listens on each one. To reach the village from other tailnet devices and from this machine together:

```bash
agents-tui --headless --web-port 7890 --web-bind 127.0.0.1,tailscale --read-only
```

An address that can't be bound fails startup and names the address.

`--themes-dir <dir>` loads village themes from outside the repo: each `<dir>/<id>/index.js` is a theme in the Style picker, with no rebuild. The default is `~/.agents-ui/themes/`. `docs/village-themes.md` explains how to write one, starting from `tools/theme-template/`, and how to check it with `node tools/village-tests/theme-check.mjs <dir>`.

To serve the UI behind a reverse proxy at a path prefix, or inside another application's page:

- `--base-path <prefix>` (or `AGENTS_UI_BASE_PATH`) mounts every route under the prefix: the dashboard at `<prefix>/`, the village at `<prefix>/village`, the API at `<prefix>/api/...`. `<prefix>` redirects to `<prefix>/`, and `/healthz` also answers at the root for probes. Nothing else is served at the root.
- `--frame-ancestors <sources>` (or `AGENTS_UI_FRAME_ANCESTORS`) sends `Content-Security-Policy: frame-ancestors <sources>` on every response, so the named origins may frame the pages. Without it no policy is sent.

```bash
agents-tui --headless --read-only --base-path /ops/village --frame-ancestors "'self' https://example.test"
```

See "Behind a reverse proxy" in `docs/village.md`.

World flags: `--world <dev>=<platform>[@<environment>]` (repeatable) pairs a dev village with the platform it builds, and `--incident-label <label>[,<label>...]` (repeatable; `incident` by default) names the labels that mark an issue the platform raised. A label ending in `:` is a prefix: `--incident-label channel:` matches every label starting with `channel:`, and each crate shows the part after the colon as its channel. See "Worlds" in `docs/village.md`.

Only one runtime flag may be passed at a time. If no runtime flag is provided, `agents-tui` uses the repo's saved default from `.agents-ui.toml` when available, otherwise it starts with `Claude`.

## Omarchy

`tools/omarchy-plugin/install.sh` puts the village into
[Omarchy](https://omarchy.org), on this machine or another one on the
tailnet (`--host`):

- the bar widget (default; `--enable` adds it to the bar)
- `--notify`: desktop notifications when an agent needs you
- `--screensaver`: the village as the screensaver

They read the village at `http://127.0.0.1:7890` (the service's port) unless
you pass `--server <url>`; a `--web` or `--headless` run listens on 7878. Run
it with `--dry-run` to see what it would change.

## Startup Checks

On startup, `agents-tui` validates:

1. `tmux`
2. the selected runtime binary and basic runtime readiness
3. `gh auth status` as a non-fatal warning

When running with `--server`, these checks happen on the remote host. Locally you only need the `agents-tui` binary and SSH access.

## Usage

The TUI has three main views:

1. **Repos List**: all discovered swarms
2. **Repo View**: one repo's manager, workers, and work queue
3. **Agent View**: a live view into one agent's `tmux` pane

Key bindings are shown in the status bar. Common navigation:

- `q` quits
- arrow keys or `j` / `k` move selection
- `Enter` drills in
- `Esc` goes back

## Remote Mode

Use `--server <host>` to manage swarms on another machine over SSH.

- session discovery, pane capture, key injection, worktree operations, and runtime launch all happen on the remote host
- existing swarms reconnect by `tmux` session name on that same host
- local repo scanning is disabled in remote mode, so you enter remote repo paths explicitly when launching new swarms

## Logging And Config

- logs are written to `~/Library/Application Support/agents-ui/agents-ui.log` on macOS
- logs are written to `~/.local/share/agents-ui/agents-ui.log` on Linux
- repo-level runtime preference is stored in `.agents-ui.toml`

## Testing

```bash
cargo test
```

Snapshot tests use [`insta`](https://insta.rs/):

```bash
cargo install cargo-insta
cargo test <test_name>
cargo insta review
```

The village's DOM-free modules have node tests (Node 22+), also run by
`cargo test village_node_tests`:

```bash
node --test tools/village-tests/*.test.mjs
```

Each tool's own tests (the mock demos, the Omarchy plugins, the replay
tools) are described in `docs/testing/`, one file per tool.

## Project Structure

```text
src/
├── main.rs, app.rs, event.rs, tui.rs   entry point, TUI state, event loop
├── model/      swarms, agent status, issues
├── ui/         the terminal UI's screens
├── tmux/       sessions, pane capture, send-keys
├── adapter/    agent runtimes; autocoder-ctl start/resume
├── config/     saved swarm state, keybindings
├── service/    `agents-tui service` (systemd, launchd)
├── handler/    the agents-ui:// link handler
└── web/        HTTP server and API, sources, the village model
    └── village/    the village page, one module per feature
tools/
├── mock/            simulated swarms, recordings, replay pages
├── omarchy-plugin/  bar widget, notifications, screensaver
├── adapters/        adapter template and example report
├── theme-template/  a starting point for village themes
└── village-tests/   node tests for the village
```

See [SPEC.md](SPEC.md) for the longer product and architecture spec, and
[CLAUDE.md](CLAUDE.md) for how to add to the village.
