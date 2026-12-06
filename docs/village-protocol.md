# Village protocol: drawing any agent framework

The village draws two kinds of system:

- **Development:** a swarm of agents that writes the code. Examples are autocoder, modernize, claude-squad and herdr.
- **Runtime:** a platform where agents run in production. Examples are Temporal, AgentEx, and LangGraph or CrewAI deployments.

Each framework names the same few things differently. The village reads them in one neutral shape, an **agents-village report**. Every village is drawn from a report, including the built-in tmux, herdr and Temporal ones (`src/web/framework.rs`).

To add a framework, write an adapter that prints a report. No Rust is needed.

```bash
agents-tui --headless --framework exec:./my-adapter.py           # a command that prints reports
agents-tui --headless --framework https://agentex.local/village  # a URL that returns them
agents-tui --headless --framework ./reports.json                 # a file (file:<path> works too)
```

`--framework` can be repeated. agents-tui reads each adapter every 5 seconds or less often, through `--server` when one is set. An adapter that fails, or that prints something other than a report, is shown as its own village with an "unreachable" note on the board. A broken adapter is therefore visible rather than silently missing.

## How a report maps to the village

| Report | Development village | Runtime village |
|---|---|---|
| `coordinator` | the manager's hall or castle | the worker fleet |
| `workstreams[]` | one house per worktree or session | one house per top-level workflow or task |
| `workstreams[].agents[]` | the house's crew: the sessions on that worktree | the workflow itself |
| `workstreams[].helpers[]` | sub-agents (the Task tool, modernize specialists) | child workflows: the agents working for it |
| `tasks[]` | issues: crates at the docks, notes on the board | failed runs pinned to the board |
| `pipeline` | the canal: landed, then each stage to production | completed runs at the castle |
| `tasks[].parent` | features: a banner per parent, a trail to its subtasks; a subtask's crate edged in its flag's colour | features, the same way |
| `tasks[].depends_on` | a roped crate that "waits on #N" | the same |
| `builds[]` | none | versions the workers run; a world matches releases against these |
| `build` | the integration branch's health: a red build is a storm over the village | the same, for the platform's own build |
| `plane` | `development` | `runtime` |

A world (`--world dev=platform`) pairs a development village with a runtime village. Any two villages can be paired, whatever framework drew them.

## The report

```json
{
  "schema": "agents-village/v1",
  "project": "larkspur",
  "plane": "development",
  "framework": "claude-squad",
  "location": "/src/larkspur",
  "coordinator": { "id": "manager", "name": "manager", "agents": [{ "name": "manager", "state": "working" }] },
  "workstreams": [
    {
      "id": "/src/larkspur-wt-2",
      "task": "#43",
      "agents": [{ "name": "worker-2", "state": "blocked", "detail": "Allow `npm publish`?" }],
      "helpers": [{ "name": "a7", "kind": "Explore", "state": "running", "action": "searching" }]
    }
  ],
  "tasks": [
    { "id": "43", "title": "Checkout 500 on empty basket", "labels": ["bug"], "priority": "P0" },
    { "id": "45", "title": "Which payment provider?", "labels": ["needs-design"], "state": "blocked" }
  ],
  "pipeline": {
    "integration": "main", "gate": "green", "landed": ["40"],
    "stages": [{ "name": "main-green", "tasks": ["39"] }, { "name": "prod", "tasks": ["37"] }],
    "release": "1f2e3d4c5b6a7980"
  },
  "builds": []
}
```

[`tools/adapters/example-report.json`](../tools/adapters/example-report.json) is a complete example with one development and one runtime village. [`tools/adapters/adapter-template.py`](../tools/adapters/adapter-template.py) is an adapter skeleton to copy.

An adapter may print one report, a list of reports, or `{"reports": [...]}`. Only `project` is required; everything else has a default.

### Fields

**Report**

- `project` (required): the village's name. Use a prefix for runtimes, such as `agentex:support`, so names don't clash.
- `plane`: `development` (the default) or `runtime`.
- `framework`: the framework's name, shown in the title bar.
- `workflow`: optional, a finer name such as `Modernize`.
- `location`: a repository path or server URL.
- `coordinator`: a workstream. Without one, the hall stands empty.
- `workstreams`, `tasks`, `pipeline`, `builds`, `build`.
- `tallies`: counts with a list behind each, `[{id, label, count, list_url}]`. See [Tallies](#tallies) below.

#### Tallies

A report's `tallies` stand on one sign by the road where it comes into the village, across the road from the village's name sign: a line per tally with its `label` (in capitals, cut to fit) and its `count`, right-aligned. A tally without an `id` is left off. The sign shows five lines at most; past that, the last line counts the rest ("+3"). A report without `tallies` has no sign and draws exactly as before.

A click on a line opens a dialog and fetches the tally's `list_url` **in the browser**. The server never fetches it, so a report can't make the server call an address of its choosing. The answer must be JSON: a list of rows, or `{"rows": [...]}` (`{"items": [...]}` works too). Each row is `{id, name, state, phase, last_activity, url}`, and every field is optional. The dialog lists up to 50 rows, each as "#42 · checkout · running · review · 5m ago" and linking its `url`. Only `http(s)` URLs and paths on the serving origin are linked; anything else is shown as plain text. Because the browser fetches the list, `list_url` must be on the origin that serves the village, or its server must answer with CORS headers (`Access-Control-Allow-Origin`). A list that can't be fetched, or isn't JSON rows, shows a message saying so instead of rows. When a served village is exported as a report, a path `list_url` is made absolute at the server that served it.

**Workstream**

- `id` (required): a stable key, such as a worktree path or workflow id. A house keeps its spot on the map while its `id` stays the same.
- `name`: shown as the house's role. Defaults to the first agent's name.
- `task`: the id of the task it is working on. The task's labels decide the building.
- `title`: shown instead of the task's title.
- `branch`: the branch the workstream works on. The house's dialog is titled by worktree and branch, and links a compare against the integration branch.
- `kind`: the building to draw when no task labels decide it. One of `cottage`, `security`, `tests`, `bug`, `perf`, `feature`, `refactor`, `docs`, `chores`, `research`, `workshop`.
- `state`: the house's state. Set it when the framework knows better than its agents do (a Temporal workflow that is retrying, for example). By default the crew decides: anyone waiting wins, then any work at all, and a running helper makes an idle house busy. A workstream with no `agents` and no `helpers` is a **quiet house**: a unit that outlives its agents (an engagement, a project, a tenant) is still drawn, with nobody at its door, no smoke and no "!". Its state is `idle` unless the workstream sets one, or `waiting` when it has `pending` requests. When agents appear it comes to life as any other house.
- `action`: what the house is doing now (see below).
- `agents`, `helpers`: lists of agents.
- `question`, `answer_url`: a structured question the house's agent is waiting on (`{prompt, kind: menu | yes_no, options: [{key, label}], selected}`) and where to POST `{prompt, option}` to answer it. The dialog shows one button per option. Built-in tmux swarms fill these in; an outside adapter may too, if it serves the answer endpoint itself.
- `pending`: requests open for a person, `{count, label, url}`, e.g. `{"count": 3, "label": "guidance", "url": "https://.../waiting?unit=acme"}`. The house flies a flag with the count, whatever its state: workers can keep going while requests wait. Its dialog says "3 open requests: guidance" and links `url`. A `count` of 0, or no `pending`, is no flag. `question` stays the one prompt the village can answer; `pending` is the tally.
- `flags`: labelled flags for a workstream with more to say than one status, each `{id, label, color, state}`, e.g. `{"id": "ci", "label": "build", "color": "#3878e0", "state": "running"}`. See [Flags](#flags) below.
- `links`: where to drill in, each `{label, url}`: the agent's session, the run in its platform's UI, a CI job. Shown as buttons when the house is selected, before the task's own link.

#### Flags

A workstream's `flags` fly on one pole up its house's left side, a flag per entry stacked down the pole and sticking right. Each flag is lettered with the first four characters of its `label` that the font can write (digits and capitals, in a 3×5 font on the 2× grid, readable at default zoom), or of its `id` when the label has none, on a cloth of its `color`. A `#rgb` or `#rrggbb` colour is used as given; anything else is parchment. The letters are dark on a light flag and light on a dark one, so the label stays readable whatever the colour.

- `state`: `running` (raised, the free end moving), `waiting` (drooping under a mark along its top) or `still` (nothing running, hanging flat; the default). The agent-state words are accepted too: `working`, `starting` and their kin run, `blocked` and its kin wait, and the rest are still.
- Eight flags fit one column; nine to sixteen stand in two. Past sixteen the last place is a "+N" badge counting the flags not shown. No two flags overlap.
- The flags hang over the front of the house; its token coins and context barrel step aside so both they and every flag stay readable (#628): the coins move right of one column of flags, and with two columns both stand under the second column, or just right of it from fifteen flags. The names on the map move clear of the flags. A waiting house's "!" sign stays on top: it is the house's alert, and may cover its top flags until the wait is answered. The pole stands on the house's front edge, so the house's own name stays below it.
- A click on the pole opens the house, as a click on the house does.
- A workstream without `flags` has no pole, and draws exactly as before.

**Agent**

- `name` (required).
- `kind`: the agent or workflow type, when it differs from the name. For helpers, the part after the last colon, in any case, picks a specialist: its building, when no task labels decide it, and its accent colour. Any other kind is a plain villager.
  - `*:security`, `*:tester`, `*:architect`, `*:documentation`, `*:coder`: an accent in their building's colour.
  - `*:researcher` (research building): holds a map.
  - `*:analyst` (perf building): holds a ledger, a bar chart or hologram bars, by theme.
  - `*:auditor` (security building): holds a wax seal, a clipboard or a scanner pad, by theme.
- `state`: see below.
- `action`: see below.
- `detail`: a few words on what it is doing, shown when you click the house.
- `context_pct`: how much of its context window it has used, 0 to 100. The house shows its fullest agent's as a barrel beside it (a fuel gauge downtown, a battery in the future), green below 70, amber to 90, red from 90 and flashing from 95, when an agent is about to wedge. Leave it out when unknown. Built-in swarms read it from the `ctx NN%` status line under Claude Code's input box.
- `context_window`: that window's size as text (`1M`, `200k`), for the dialog's "Context 82% of 1M".
- `limit`: a usage or rate limit the agent stopped on: `{}`, or `{"resets": "3pm (Europe/London)"}` when the runtime says when it lifts, in its own words (`"in 2 hours"` works too). A house whose agent has one, and is idle or done, has its worker stand at a dry well (a dry pump downtown and in the future) under an hourglass instead of sleeping, and its label says when it resets. When more than half the village is limited, a sign at the hall says when it resumes, and the screensaver strip and the Omarchy bar widget count limited houses apart from blocked ones. Leave it out when there is none, and drop it once the agent works again. Built-in swarms read it from the last lines of the pane, where Claude Code and Codex print their limit messages.
- `group`: the group the agent or helper is in, `{id, label, color}`, e.g. `{"id": "review", "label": "Review", "color": "#f8d040"}`. See [Groups](#groups) below.

#### Groups

Agents and helpers that share a `group` `id` are one group. Its figures wear the group's `color` in place of their own dress (a `#rgb` or `#rrggbb`; anything else leaves them dressed as usual). The house's dialog lists each group on a line beside a swatch of its colour, with how many of its agents and helpers are running (`working`, `starting` and their kin) and how many are waiting on a person: "Review: 2 running, 1 waiting". The first agent naming a group gives its `label` and `color` for the whole house: the group's other members wear that colour too. `stalled` agents count as neither running nor waiting. Agents and helpers without a `group`, and reports without any, draw exactly as before.

**State.** Frameworks' own words are accepted:

| State | Also accepted |
|---|---|
| `waiting` (needs a person) | `blocked`, `waiting_for_human`, `needs_input`, `awaiting`, `approval`, `paused` |
| `working` | `running`, `busy`, `active`, `executing`, `in_progress`, `Working #412` |
| `idle` | `ready`, `available`, `sleeping` |
| `starting` | `pending`, `scheduled`, `launching`, `restarting` |
| `stalled` | `stuck`, `retrying`, `backoff` |
| `done` | `completed`, `finished`, `succeeded` |
| `stopped` | `dead`, `exited`, `terminated`, `cancelled`, `failed`, `timed_out` |

Matching ignores case. Anything else counts as `unknown`.

**Action.** Each action has its own animation: `thinking` (a thought cloud), `reading` (a book), `writing` (a hammer or keyboard), `running` (a terminal), `searching` (a magnifying glass), `messaging` (a letter).

**Task**

- `id` (required): `412`, `#412`, `PROJ-12`, or a workflow id. Numeric ids keep their number; other ids are hashed to a stable one.
- `title`, `labels`, `priority` (`P0` to `P3`), `url`: the task in its tracker. Its house, crate or note links to it.
- `parent`: the id of the task this one is a subtask of. Tasks that share a parent make a **feature**: a banner the village follows from spec to production (see [Following a feature](village.md#following-a-feature)). Setting `parent` is all an adapter does; the village works out where each subtask is and how far the feature has got. The parent's title and url come from its own task when the report lists it. A subtask in state `done` counts as closed; a report has no "not planned", so every subtask counts. A feature is shown only while one of its subtasks is not yet at the last stop (see [When a banner flies](village.md#following-a-feature)); once all are, it is left out of `/api/village`.
- `depends_on`: ids of tasks this one waits on. While any of them is in the report and not `done`, the task's crate is drawn roped at the docks, stands after the crates it waits on, and says "waits on #N". A dependency the report doesn't list counts as met. Swarms fill it from "Depends on" / "Blocked by" lines in the issue body, the rule autocoder uses before claiming.
- `state`:
  - `open` (the default): a crate at the docks;
  - `claimed`: taken, so not in the backlog;
  - `blocked`: a note on the board;
  - `failed`: a note on the board;
  - `done`: not drawn.

  A blocked task is pinned under its blocking label (`needs-design`, `needs-approval` and so on) when it has one.
- `raised_by`: the `id` of the workstream that raised the task, in a runtime report: the part of the application asking for the work. In a [world](village.md#worlds-the-dev-village-and-the-platform-it-builds), the task's crate floats down the river from that workstream's house. Leave it out when the task was not raised by the application.
- `verified_at`: when the application confirmed the fix, RFC 3339 (`2026-11-26T09:00:00Z`). Within the last 24 hours, a world counts the task as verified: its crate stops floating and the house that raised it sparkles once. A task in state `done` that carries `verified_at` still reaches the world.
- `gate`: where the task is in the **merge gate**, once its work has left the worker. Leave it out when the framework has no gate, or can't tell. Fields:
  - `state`:

    | `state` | Meaning |
    |---|---|
    | `queued` | handed to a merge job, waiting for a gate slot |
    | `merging` | merging onto the integration branch, re-syncing, or publishing |
    | `gating` | the regression suite is running on the integrated tree |
    | `passed` | landed, tested and closed |
    | `landed-unproven` | landed on another basis, waiting for the sentinel to prove a green tip |
    | `failed` | the gate failed on the integrated tree |
    | `conflict` | the merge conflicted |
    | `red-base` | the integration branch is red without this change |

  - `landed`: whether the work is on the integration branch. A `red-base` landing is, a refused one isn't.
  - `slot`: the gate slot it holds while gating, numbered from 1.
  - `started_at` (RFC 3339) and `elapsed_secs`: when the merge job started, and for how long it has run.
  - `tests_run`, `progress`: how far the gate has got, e.g. `412 tests run (3 suites)`.
  - `attempt`: gate runs in this job. It is 2 once a re-sync made it gate again.
  - `failure_url`: where the gate said what went wrong, for `failed`, `conflict` and `red-base`.
  - `train`: the id of the merge train the task rides in.

  A task that is `queued`, `merging` or `gating` is not at the quay, even if `landed` lists it: the quay is for landed work. A `failed` or `conflict` task should be `state: failed`, and is pinned to the board as `failed` or `conflict`.

**Pipeline**

- `integration`: the branch or queue where finished work lands.
- `gate`: `green`, `pending` or `unknown`.
- `landed`: task ids that have landed but not yet reached the first stage. These wait at the quay.
- `stages`: in order, each `{name, tasks}`. A task appears in the furthest stage it has reached. A stage may also give:
  - `source`: what says what the stage runs: `deployment` (a deployment record), `release` (a published release), `tag` (a version tag), `url` (a version endpoint of the running service), `branch` (a branch or ref, the default), or `unknown` (nothing does, so the village can't tell, which is not the same as "nothing has reached it");
  - `sha`: the commit the stage runs, when a deployment, release, tag or endpoint names it;
  - `tag`: the release the stage runs, such as `v0.5.0` (the harbour's ship says "next release: N issues since v0.5.0");
  - `url`: a page about that release, such as its GitHub Release;
  - `kind`: `environment` (the default: a village of its own in the environment row) or `gate` (a check such as a green ref, drawn as a lock);
  - `deployed_at` and `deployed_by`: when the running version was deployed (RFC 3339) and by whom;
  - `deployment_url`: the page listing the stage's deployments;
  - `cargo`: every task the stage runs, newest first, and `cargo_more`, how many more were left out. When no stage gives `cargo`, the village works it out from `tasks`: a stage runs its own tasks and every later stage's;
  - `health`: `{state, reason, url}`, where `state` is `ok`, `failed` (its newest deployment failed), `incident` or `unknown`.
- `voyages`: deployments between stages, newest first, each `{from, to, state, sha, tag, started_at, finished_at, url, tasks, tasks_more}`. `from` is a stage's name, or `dev` for the village that builds the work. `state` is `loading` (queued or pending), `sailing` (in progress), `docked` (succeeded) or `failed`. `tasks` are what the deployment adds to what `to` ran before; `tasks_more` says there is more than the adapter could list. See [the environment row](environment-row.md).
- `release`: the version at the last stage. A world compares it with the platform's `builds`, and either may be a prefix of the other (at least 7 characters).
- `promotion`: `subtask` (the default: each task moves through the stages on its own) or `feature` (a feature's landed tasks wait at the quay and move together).
- `merge`: the merge gate on the host that lands the work:
  - `slots`: how many gates may run at once;
  - `busy`: the slots in use, by number;
  - `trains`: merge trains, the branches gated together as one tree. Each is `{id, task, members, state}`, where `task` is the task the train's merge job runs under, `members` the tasks it carries, and `state` a gate state as above.

`/api/village` reports the same per village: `pipeline.gates` (one `{issue, state, ...}` per task in the gate) and `pipeline.merge`.
Each stage is a `pipeline.stops` entry with the fields above (`cargo` as issue numbers), and `pipeline.voyages` lists the voyages with `issues` and `issues_more` in place of `tasks` and `tasks_more`.

**Build**

`build` is the integration branch's build health. A swarm village works it out itself (`src/web/build.rs`). It reads GitHub check runs at the branch tip first, then the sentinel's state file, then a merge job that failed on the branch alone. An outside adapter sets it from its own CI.

- `state`: `green`, `red`, `running` or `unknown`. Red wins over running: one failed job is a red build, whatever is still running.
- `sha`: the commit it describes.
- `since`: when it turned red (RFC 3339), and `blame`, the commit that turned it red.
- `url`: the run to open.
- `jobs`: the jobs that aren't green, each `{name, os, state, url, tests}`. `os` (`Linux`, `macOS`, `Windows`) tells "macOS only" from "everything".
- `tests`: every failing test, once each, where they are cheap to get.
- `partial`: red, but some jobs passed: one OS or one job, not everything.
- `source`: who said so (`ci`, `sentinel`, `gate`, or the adapter's own word).

`/api/village` reports it per village as `build`.

## Exporting reports

Every agents-tui server also serves the villages it draws as reports: `GET /api/report` returns `{"reports": [...]}`, one `agents-village/v1` report per village, development and runtime alike. `?project=<name>` returns only that village, and a name the server doesn't draw is a 404. A `--read-only` server serves it too.

This lets one village feed another. A swarm village must run on the host that runs the swarm, because it reads tmux, herdr, the gate's files and the transcripts there. A village anywhere else can draw it from that host's reports:

```bash
# On the swarm's host
agents-tui --headless --read-only --web-port 7890 --web-bind 127.0.0.1,tailscale
# Anywhere else
agents-tui --headless --framework https://swarm-host/api/report
```

The export is built from the same model as `/api/village`, so the second village draws the same houses, crates, notes, merge gate and canal:

- each house becomes a workstream with its state, building (`kind`) and action, its crew as `agents` and its sub-agents as `helpers`;
- the open issues become `tasks` with their labels, priority, url, dependencies, feature (`parent`) and `gate`;
- the pipeline keeps its stages, voyages and merge gate, and the report keeps `builds` and `build`.

Relative links, such as a house's agent session and its answer endpoint, are made absolute at the exporting server. What a report has no field for (token use, flaky tests, bounces, the GitHub summary) is left out, and so is any field the village can't fill.

## Replaying history

`tools/adapters/history-replay.py` plays a repository's past back in the live village. It reads recordings made by `tools/mock/history.py`. The village is fully interactive: houses, crates and notes open their GitHub issues, and features follow their subtasks down the canal.

```bash
python3 tools/mock/history.py --repo ~/src/agents-ui --since 2026-03-20T00:00Z --until 2026-11-08T17:00Z \
    --step 1800 --idle-gap 3600 --run agents-ui hist-agents-ui.json.gz
agents-tui --headless --read-only --source swarms=none \
    --framework "exec:python3 tools/adapters/history-replay.py hist-agents-ui.json.gz --every 6"
```

- Each recording becomes one village named `replay:<project>` (change the prefix with `--prefix`), so it never clashes with a live village of the same repository. Give several recordings to get several villages.
- The title bar reads `history replay i/N`.
- The replay clock starts the first time a recording is played. It advances one recorded frame every `--every` seconds (default 6, since agents-tui polls every 5 seconds at most) and loops at the end.
- The clock and an index of each recording's frames live in `--state` (default `$XDG_STATE_HOME/agents-tui/history-replay`). The index lets a poll read one frame instead of decompressing the whole recording.
- To start a replay over, run the adapter once by hand with `--restart`. Don't put `--restart` in the `--framework` command: agents-tui reruns that command on every poll, so the replay would never leave the first frame.
- Subtasks closed as not planned are left out, because a report has no "not planned" state and every subtask counts toward its feature.

## Built-in adapters

| Framework | Plane | Reads |
|---|---|---|
| autocoder, modernize (tmux) | development | tmux panes, status files, `autocoder-ctl.sh status`, the issue tracker, autocoder's git refs, Claude Code transcripts |
| herdr | development | `herdr agent list`; the issue comes from the branch name |
| Kubernetes | runtime | `kubectl get <workloads>,pods -o json` and `get nodes` (`--runtime k8s:[<context>/]<namespace>`): workloads are houses, pods the people, nodes the hall; stuck pods need you; image tags are the builds |
| Temporal | runtime | the frontend HTTP API: running and closed workflows, pending activities, task-queue pollers and their build IDs; with `--temporal-ui <url>`, each workflow links to its page in Temporal's web UI |

The `--source` layers (see `village.md`) choose which of these run. AgentEx runs its agents as Temporal workflows, so `--temporal <namespace>` already shows them. Use an adapter for anything AgentEx keeps outside Temporal, such as task messages.

### What autocoder tells the village

autocoder's manager and workers do not message each other. They coordinate through the issue tracker, git and the terminal multiplexer. The village reads the same signals:

| autocoder | Village |
|---|---|
| label `working`, the `feature/issue-N` branch | the worker's house is on that issue |
| `autocoder-ctl.sh status --json` (laird/agents#192), and the `claimed`, `released`, `escalated`, `decomposed`, `gate-queued` and `landed` lines of `issue-events.jsonl` in `${XDG_STATE_HOME:-~/.local/state}/autocoder/` (laird/agents#190), only this repo's id | in the TUI, each worker's issue and whether it is busy or idle, asked every 15 s in the background: the issue its branch names while the log says it still holds it (not once it went to the gate), else the one the log says it claimed. autocoder no longer writes `/tmp/agents-ui/*.json` (laird/agents#193), and the TUI no longer reads it. Without an answer (no `autocoder-ctl.sh`, exit 3 from an older autocoder, or a remote host), the TUI infers each worker's state from its pane. |
| labels `needs-design`, `needs-clarification`, `needs-feedback`, `needs-approval`, `too-complex`, `future`, `proposal`, `blocked` | a note on the board |
| label `decomposed` | taken: its sub-issues are what gets worked |
| labels `merging`, `awaiting-integration` | the fix has left the worker and waits at the quay |
| `merge-events.jsonl` in `${XDG_STATE_HOME:-~/.local/state}/autocoder/` (laird/agents#184), only its lines for this repo's id | how each finished merge job ended (passed, landed-unproven, failed or conflict), the bounces (each conflict with its files, failed gate and rejected push) and what landed today. Without it (an older autocoder, or no merge in this repo yet), the job files below, the job's comments on the issue and the `Re-sync … (push retry N)` commits say the same. |
| `flaky` lines in the same `merge-events.jsonl` (laird/agents#191), this repo's id only: a test that failed on a tree and then passed on the same tree | a ghost at the merge gate for each test seen flaky in the last week, with its failures (the start of each) and its open `Flaky: <test>` issue. Without this repo's lines in the file (an older autocoder, or no merge here yet), the village finds them itself in the gate's logs below and keeps a week of them in `~/.agents-ui/flaky-<repo-id>.json`, which it deletes once the events file is in use. |
| `issue-events.jsonl` in the same directory (laird/agents#190), only its lines for this repo's id | an issue's travel log (#539): when its last claim began, its first commit, each gate attempt that handed it back, its landing, and each deploy. Without them (an older autocoder, an issue from before them, or a village not on the swarm's host), each stage is worked out from the issue's comments, the integration branch's commits and GitHub Deployments, as before. |
| the running merge job's `autocoder-merge-<repo-id>-<issue>.{pid,log,exit,run.sh}` and the gate slot locks `autocoder-gate-slot-<k>.lock`, in `${AUTOCODER_TMP}`, else `~/.local/state/autocoder/merge/` (laird/agents#272), else `/tmp` | the task's `gate` while it runs: queued, merging or gating, its slot, timing, attempt and test progress; and a red-base, which only the log tells. Work still in the gate, or handed back by it, is not at the quay. A `train/<UTC>` branch is a merge train. These files and the events are local, so only a village served on the host that runs the merges shows them. |
| `autocoder-ctl.sh nudge\|release\|stop\|restart` (laird/agents#192; `docs/autocoder-ctl.md`), run in the swarm's repo with `AUTOCODER_CTL_ACTOR=agents-ui village` | what a house's worker controls do: the dialog confirms the call and shows its JSON answer (`ok`, and what `detail` says was done, or why it refused). Without the script on the host that serves the village, or when it answers exit 3 (a verb this autocoder lacks), the village does it itself: types the loop command, posts the release comment and drops `working`, closes or relaunches the pane (#504, #505). Either way the village keeps its own `.codex/stopped` mark, so its heal and revive leave a stopped worker alone. |
| `refs/autocoder/tips/<integration>/<sha>-<issue>` | where a landed fix is on the canal |
| `<integration>-green` | the sentinel's lock |
| `env/<name>` from `.autocoder.json` `environments`, or the newest successful GitHub Deployment to `<name>` | one lock per environment, the last being the castle |
| `autocoder-ctl.sh approve`, `reject`, `request-changes` and `file` (laird/agents#192, `docs/autocoder-ctl.md`), found with autocoder's other scripts and run in the swarm's repo | how the board decides a proposal and files a new issue, in whichever issue backend autocoder uses; autocoder's comment names who decided, as `$USER (village board)`. Without it, or when it answers exit 3 (an older autocoder), the village runs `gh` itself, as before (#483, #490). |
| GitHub sub-issues, or `Sub-task of #N` in a body under a `decomposed` parent | a feature's banner and its subtasks |
| a pane waiting on a prompt, herdr `blocked` | a house with an open door and an orange "!" |
| Task-tool sub-agents, modernize specialists | villagers working for the house |
