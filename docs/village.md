# Village view

`/village` draws each swarm as a 16-bit village. Run agents-tui with `--web`
(alongside the TUI) or `--headless` (as a service) and open
http://127.0.0.1:7878/village.

Pick a style in the title bar: **Medieval village**, **Modern business
district**, **Future** or **North Pole**. The choice is remembered per
browser; `?theme=modern`, `?theme=northpole` and the like in a link override
it. From December 1 to January 6 (local date) the village opens at the North
Pole unless you picked a style during that time. Styles change the art, never the
meaning: lit windows and chimney smoke mean working, "zzz" means idle,
dust means stalled, fog means unknown.

Trouble is the loudest thing on the map, loudest first:

- **Waiting on you** (a question or a permission prompt): a big red pulsing
  `!` over the house or the hall, a ring on the ground at its door, and the
  agent waving at you (arm up, hand swinging). With reduced motion the `!`
  stays still but stays large.
- **Failed or stalled**: a red bubble with a white ✗.
- **The notice board** gets a red frame and its count while it holds notes
  (blocked, needs-…, failed). An empty board stays plain.
- **The gatehouse** shows a red lamp while any merge has failed or conflicted.

Together these are the strip's "waiting on you": count the `!`s, the board's
number and the lamp.

The server listens on 127.0.0.1 only. To watch a swarm on another machine,
tunnel to it: `ssh -L 7878:localhost:7878 swarm-host`.

## Try it without agents

Watch a recording first. `python3 tools/mock/replay-build.py <recording> replay.html`
builds a self-contained page that replays it through the real renderer:

- `tools/mock/recordings/demo.json.gz`: six minutes of the demo, with Temporal or Kubernetes as the runtime.
- `tools/mock/recordings/story.json.gz`: one bug from start to finish, with captions. A crash
  loop in the prod cluster files an incident; a worker in the dev village fixes it (stopping
  once to ask permission); the fix lands, goes green, then staging, then prod; the cluster rolls
  out the new image and the crash stops. Record a new one with `STORY=1 RUNTIME=k8s tools/mock/demo.sh`
  and `tools/mock/record.py`.

```bash
tools/mock/demo.sh          # then open http://127.0.0.1:7878/village
```

runs agents-tui against simulated swarms: an autocoder swarm and a modernize
swarm under herdr (with real git worktrees, issues, tip refs and
environments) and a Temporal namespace of agentic workstreams, linked as a
world (`#world:shop`): failed workstreams file incident issues in the dev
swarm, and its prod releases roll out to the platform's workers. With
`RUNTIME=k8s` the platform is a simulated Kubernetes namespace instead
(`tools/mock/k8s_sim.py` behind a `kubectl` shim): releases roll out pod by
pod as new image tags, pods crash-loop and file incidents, a scale-up goes
unschedulable, a node goes NotReady. See the header of `tools/mock/demo.sh`;
`tools/mock/record.py` records running demos for the replay page.

## Drilling in

The village is for watching; when something needs a response, select it and
jump to the tool that handles it, in a new tab:

| Select | Opens |
|---|---|
| A house or the castle | the agent's live session in the dashboard; its issue on GitHub (or the tracker its adapter names) |
| A Temporal house | the workflow in Temporal's web UI (`--temporal-ui`) |
| The notice board | the blocked issues and proposals, each linked |
| The docks | the backlog, highest priority first, each linked |
| A feature's banner, then Details | the feature's spec (the document its issue links to, else the issue) and its issue; each subtask is linked too |

Outside adapters add their own links per house (`links` in the report,
see [village-protocol.md](village-protocol.md)).

### Quick answers

The one thing you can do without leaving the village: when a waiting agent
asked a structured question, its dialog shows the question with one button
per option.

- A numbered menu (Claude Code's "Do you want to proceed? ❯ 1. Yes / 2. … /
  3. No") becomes buttons 1, 2, 3; a `(y/n)` prompt becomes Yes and No.
- On a click, agents-tui reads the pane again and sends the keys only if the
  same question is still on screen: arrow keys to the option and Enter for a
  menu, `y` or `n` and Enter for a prompt. A changed question sends nothing.
- Anything open-ended is answered in the agent's session (its link).
- Not available with `--read-only`, or for herdr and Temporal agents, which
  agents-tui can't type into yet.

## What people are doing

Every agent's current action is acted out:

| Action | Prop | From Claude Code | From a Temporal activity named like |
|---|---|---|---|
| Thinking | thought cloud | model's turn, or reading a tool result | `call_llm`, `plan`, `summarize`, `classify` |
| Reading | open book | `Read`, `Grep`, `Glob` | `read`, `load`, `get`, `extract` |
| Writing | swinging hammer | `Edit`, `Write` | `write`, `commit`, `update`, `draft` |
| Running | terminal | `Bash` (and any other tool) | `run`, `test`, `build`, or anything else |
| Searching | magnifying glass, walking | `WebFetch`, `WebSearch`, MCP tools | `search`, `fetch`, `http`, `query` |
| Messaging | letter, walking | `Task`, `Agent`, `SendMessage` | `send`, `email`, `notify`, `slack` |

People out front act out their own action; a busy house shows its own
agent's action on a small sign over the door. Claude Code actions come from
the last step in each transcript; Temporal actions from each workflow's
first pending activity.

### Flags on a house

A framework with more to say per house than one status (a workstream's CI
build, its review, its deploy) can send them as `flags` in its report
([the protocol](village-protocol.md#flags)). They fly on a pole up the
house's left side, one flag each in the flag's colour, lettered with four
characters of the label. A running flag flutters, a waiting one droops
under an orange mark, a still one hangs flat. Eight fit one column and
sixteen two; more show a "+N" badge. The example report
(`tools/adapters/example-report.json`) flies three on its first house.

### Groups of workers

A framework that runs its agents in groups (a review crew, a build crew)
can put each agent and helper in a `group` in its report
([the protocol](village-protocol.md#groups)). Each figure wears its group's
colour, and the house's dialog lists the groups beside a swatch of each
colour, with how many are running and waiting. The example report
(`tools/adapters/example-report.json`) puts a worker and a helper in groups.

### Tallies by the road

A framework can count things the village has no picture for (open runs,
failed jobs, items awaiting review) by sending `tallies` in its report
([the protocol](village-protocol.md#tallies)). They stand on one sign by the
road, across from the village's name sign, with a line per tally. Click a
line to see the list behind it. Your browser fetches it from the adapter's
`list_url`, so the adapter must serve it on the village's own origin or with
CORS headers. The example report (`tools/adapters/example-report.json`)
puts two tallies on the sign.

## Coding swarms (autocoder, modernize)

Found automatically from tmux and herdr. Under herdr (`herdr agent list`) an
agent in a `<repo>-wt-<N>` worktree is worker N and the agent in `<repo>` is
the manager, as in autocoder's `/monitor-workers`; a worker's issue comes
from its branch (`feature/issue-412`). The manager lives in the castle (medieval) or headquarters (modern); every worker
session is a house, and agents sharing a worktree are one house.

| What you see | Where it comes from |
|---|---|
| House shape | Labels on the worker's issue (`bug`, `enhancement`, `test-failure`, `security`, ...) |
| Flag on a house | `P0`–`P3` label |
| People out front | Running Claude Code sub-agents (`~/.claude/projects/<worktree>/<session>/subagents/`) |
| A ✓ over the door | The worker just finished its issue: it shows for 5 minutes after the house turned `done` |
| Sitting on the doorstep, "zzz" rising | The worker is idle: nothing claimed, waiting for the next tick (or it finished more than 5 minutes ago). A robot sits with its lights dimmed |
| A barrel beside a house or the castle | How much of its context window the agent has used, from the `ctx NN% of 1M` status line under its input box: green below 70%, amber to 90%, red from 90%, flashing from 95% (about to wedge). A fuel gauge downtown, a battery in the future. No barrel without a status line. Also in `/api/swarms` as each agent's `context_pct` |
| Coins against a house's front left corner | How many tokens its agent has used today, read from Claude Code's transcripts: one coin up to 2 million, then one more each time the day's use doubles, up to 8 (128 million or more). A parking meter downtown, credit chips in the future. The house's dialog gives today's count and its issue's, by kind (output, input, cache write, cache read). No coins in a remote village or when nothing was used today. A house with a tall stack and no commits is worth a look |
| Crates at the docks | Open, unclaimed, unblocked issues, highest priority first. A crate that waits on another stands after it, and crates waiting on the same issue stand together, so a chain (#395 → #396 → #397) reads as one run (`docks.js`; a dependency cycle keeps backlog order). Each crate's number is under it |
| A crate's mark | Its priority: P0 red, P1 orange, P2 yellow, P3 grey, none when unprioritised. A band along the foot (medieval), a tag (modern), a light (future) |
| A crate edged in colour | A subtask of a feature (its epic): the colour of that feature's flag |
| A glinting crate | Ready: nothing in its way, any worker may pick it up |
| A roped crate | An issue waiting on another one: its body says "Depends on #N" or "Blocked by #N" and #N is still open. autocoder won't pick it up yet. A dotted rope ties it to the crate it waits on when both are at the docks; its dialog says what it waits on and where that is ("Waits on #395 (being worked on at wt-2)") |
| Hovering over a crate | Opens its dialog (number, title, priority, epic, ready or what it waits on) until the pointer leaves; a click keeps it open. Issues blocked by a label (`needs-design`, ...) are notes on the board, not crates |
| Notes on the board | Issues with a blocking label (`needs-design`, `proposal`, ...) |
| Crates at the quay | `refs/autocoder/tips/<integration>/<sha>-<issue>` not yet green |
| Locks, then the harbour or launch pad | `<integration>-green`, then each environment in `.autocoder.json` (see [Environments](#environments)) |
| Crates on the ship (a rocket downtown) | Issues at the stop before the last, waiting for the next release (see [The ship](#the-ship)) |
| Banners east of the houses | Features: parent issues split into subtasks (see [Following a feature](#following-a-feature)) |

### Environments

The canal's first lock is the sentinel's `<integration>-green` ref. After it
comes one lock per environment listed in `.autocoder.json`, in order; the
last is the harbour (medieval) or launch pad (modern).

```json
{
  "environments": [
    { "name": "dev" },
    { "name": "uat", "ref": "release/uat" },
    { "name": "prod" }
  ],
  "promotion": "subtask"
}
```

For each environment the village works out what it runs from a chain of
sources, tried in order. The first that names a commit wins:

| Source | What it reads |
|---|---|
| `deployment` | The newest GitHub Deployment to an environment with that `name` whose latest status is `success`, checking up to 10. A deployment later marked `inactive`, failed or still pending doesn't count. autocoder's `deploy.sh`, Actions `environment:` jobs, Vercel, Netlify and Heroku all record these. |
| `release` | The latest published GitHub Release (drafts and prereleases are skipped), at its tag's commit. A Release made on GitHub's website counts. |
| `tag:<glob>` | The newest tag matching the glob (`v*`, `prod-*`), in version order, so `v1.10.0` beats `v1.9.2`. |
| `branch` | `origin/<ref>`, where `ref` defaults to `env/<name>`. |
| `url:<endpoint>` | An `http(s)` endpoint whose response names the running commit: a bare sha, or JSON with a `sha`, `commit`, `git_sha`, `gitSha`, `revision` or `version` field (top level or one object down). This is the most truthful answer to "what is actually running". |

Set an environment's `source` to one of these or an ordered list:

```json
{
  "environments": [
    { "name": "staging", "source": "branch" },
    { "name": "prod", "source": ["deployment", "tag:v*", "url:https://app.example.com/version"] }
  ]
}
```

Without `source`, the chain is `deployment`, then `release` (for the last
environment only, so a repo that publishes Releases gets a real harbour with no
config), then `branch`. Entries the village can't read are dropped. All the
GitHub sources need `gh` signed in. A source that can't answer (no `gh`, no
Releases, an unreachable endpoint) falls through to the next one, never to an
error. A commit the clone hasn't fetched yet falls through too, since it can't
place anything.

With no source answering, the environment is **unknown**: the village can't
tell what it runs. It fogs the lock with a "?" rather than call it empty.

Work only reaches a lock after reaching every lock before it, so crates never
pass an unknown environment. A feature's Details dialog says where each
answer came from: `GitHub Deployment · 9b1e440`, `v1.2.0 (GitHub Release) ·
a1b2c3d`, `tag v1.10.0`, `its version endpoint`, `its branch ref`, or
`nothing says what runs here`.

`promotion` says how your project moves landed work through the environments.
It is `subtask` (the default) or `feature`; see below.

### The merge gate

Between the houses and the quay, the road passes through a gatehouse: a QA
checkpoint downtown, a scanner arch in Future. It draws where each task is in
the merge gate, as the report says (`gate` on tasks, `merge` on the pipeline;
for autocoder, read from the merge jobs' files on this host):

| State | What you see |
|---|---|
| queued | In line in front of the gatehouse, in order, each crate numbered |
| merging | Under the arch, roped to the gold master crate; the rope tangles when a re-sync merges it again |
| gating | On an inspection table, one per gate slot, checked with a glass while a meter fills as tests run (against the last full run's count) |
| passed | A green stamp, then carried out to the quay |
| landed-unproven | At the quay with a yellow tag |
| failed | A red REJECTED stamp, carried back up to the board dented; its house gets a strike per attempt |
| conflict | A knot stamp, carried back the same way |
| red-base | A storm cloud over the quay: the integration branch is red, not this crate's fault |

A merge train rides one cart, its crates chained. Busy tables are lit and
idle ones dark. Click the gatehouse for the queue, each table and recent
outcomes; click a crate for its state, attempt and the failure comment. Its
label reads "N queued · M gating", plus "· K failed today" once any have. There is no
gatehouse for runtime villages, or when nothing says what the gate is doing.
`GATE=1 tools/mock/demo.sh` runs a simulated gate that passes, fails,
conflicts and trains in turn.

**Bounces and the inefficiency view.** Work the gate hands back sits at its
house dressed for rework (a cart with a red rag, a REJECTED parcel, a red
force field), under a red tag saying why and how often ("↺2 conflict"), with
broken boards beside it from the second bounce. A new bounce plays once: the
crate jams at the gate and is carried home. East of the gatehouse a slate
shows today's tally, merged in green and bounced in red ("merged 14 · bounced
6 today": the gate's own landings, which the screensaver's "landed today",
issues GitHub closed as completed, need not match), and a sign with a red flame stands beside it once anything has
conflicted: click it for the files that conflict most, most first
(`src/web/village/main.js ×4`). The Key shows each of these marks.
`CONFLICTS=1 tools/mock/demo.sh` scripts bounces to watch them.

### An issue's life

Changes seen between two polls play out as trips across the map:

- **Arrives.** A supply boat (a truck downtown, a cargo shuttle in Future)
  comes down the river to the docks, and its crew unloads one crate per new
  issue into its slot.
- **Claimed.** The worker walks from its house to the docks, picks up that
  crate and carries it home.
- **Worked on.** The crate sits at the door, and the worker hammers at it,
  with sparks unless the action is reading, thinking, searching or messaging.
- **Landed.** The worker carries the sealed crate to the quay and walks home.
- **Board.** A blocked issue is carried to the notice board, and carried back
  to the docks when it is unblocked.
- **Closed without landing.** The crate is carried off the map's west edge.

Trips play in order, one starting 0.7 s after the last, and at most 12 wait
at once; past that, crates simply appear where they now are. Nothing replays
when the page loads, and a tab left in the background does not catch up on
what it missed. With reduced motion no one walks: a notice says what changed.
Click a crate in transit for the same dialog as at rest, plus where it is
going. `LIFECYCLE=1 tools/mock/demo.sh` plays every transition on a 90 s loop.

#### Its travel log

**Travel log** in a crate's or a house's dialog, or **log** beside any issue
a dialog lists (the quay, the stops, the ship and the castle list landed
work), shows where that issue's time went:

opened → approved → claimed → first commit → landed → each environment

Each stage says how long it took since the one before it and that stage's
median over the last 14 days, and the slowest is marked. An open issue ends
with the wait it is in now. Any time the merge gate handed the work back is
listed, and the footer names where the swarm's time goes across all issues:
waiting for approval, waiting for a worker, coding, or at the gate.

The stages are inferred from what the server already reads:

- **approved** is the first "Approved by …" comment, so an issue nobody had
  to approve has no such stage;
- **claimed** is the last claim comment before the issue landed;
- **first commit** is the earliest commit on the integration branch whose
  subject names the issue (`#N` or `issue-N`);
- **each environment** is reached at the first Deployment to it created after
  the landing (of the newest 100), whether or not that deploy succeeded.

A median counts a stage only when the one before it was reached too: with no
commit naming the issue, its landing is measured from the claim and covers
coding as well, so it stays out of the "coding and the gate" median.

The log is read when you ask for it (`GET
/api/swarms/<project>/issues/<n>/travel`, kept for a minute), and the
medians come with the GitHub summary.

### The ship

A ship is moored in the harbour (a rocket stands on the launch pad). Work
waiting for the next release is loaded onto it: the issues at the stop just
before the last one, or at the quay when there is only one stop. Porters
carry each one along the canal as it arrives; past six crates a badge counts
the rest ("+7"). Intermediate locks open their gates as crates float through
and keep their own crates docked.

When the last stop's deployment changes (its `sha`, so a release of the same
issues still counts), the ship sails off east with what shipped, the
fireworks go up, and an empty ship comes in; the rocket lifts off and a new
one rolls out. This plays once per release, and a page opened afterwards just
shows the new ship. With reduced motion the ship is swapped without a voyage
and a "shipped vX.Y.Z" notice shows. In a world whose dev village has no
environments, the release cart sets off up the road as the ship leaves the
map; with environments, the release reaches the platform as the row's voyage
into its slot.

Click the ship for its cargo and "next release: N issues since vX.Y.Z"; click
the harbour (or a departing ship's wake) for the last release and its GitHub
Release. The tag and link come from the deployment autocoder's `release.sh` records
(description `Release vX.Y.Z`, status `log_url`). In the demo,
`touch "$AGENTS_UI_DEMO_DIR/state/release-now"` cuts a release at once.

### The environment row

Under the dev village, along a river of its own across the bottom of the
map, stands one village per environment, in `.autocoder.json` order, left
to right with production right-most (design:
[environment-row.md](environment-row.md)). The map is laid out to about a
screen's shape (#445), so Fit fills the window: a growing swarm adds rows of
houses rather than widening the map. The sentinel's green ref stays a
lock in the dev village. Each environment village has:

- a **sign** with the version it runs (its tag, else a short sha) and when it
  was deployed. Click it, or anywhere in the village, for the version, who
  deployed it, links to the Release, the environment's Deployments and the
  commit, and the full list of issues it runs;
- a **warehouse** holding that cargo, crates grouped behind the banner colour
  of the feature each belongs to (grey for fixes), with "+N" past the bay;
- a **health mark**: smoke and a red flag when its newest deployment failed,
  a fire for an open incident, a "?" when nothing says what it runs;
- its **rank**: a town, and production a capital with a keep, in the current
  theme.

Between villages, a ship (a rocket downtown, a shuttle in the future) for
each deployment in `pipeline.voyages`:

| Voyage | On the map |
|---|---|
| `loading` | at the source's east dock, crates carried aboard |
| `sailing` | under sail on the river (a rocket in flight), leaving a wake |
| `docked` | at the target's west dock, crates carried into its warehouse |
| `failed` | turned back to the source, sail torn and a red flag, cargo still aboard |

Click a ship for what it carries and its Deployment. A voyage is timed from
when the page first saw it, so a page opened later never replays one. When
what an environment runs changes and no Deployment says so (a Release, tag,
version URL or branch), the page plays a voyage of its own from the village
before.

When the row is wider than the panel (zoomed in, or on a phone), a mini-map
over the map has a box per village, coloured by health, with a dot per ship
under sail. The boxes in view are framed, and clicking one scrolls to it.
`/village#shop@release` opens with `release` in view.

## Following a feature

A **feature** is a parent issue split into subtasks. The village answers "is
feature X live in production yet, and if not, where is it?" without asking
anyone.

**Which issues are features.** Every open issue that has GitHub sub-issues is
a feature, and so is every open issue labelled `decomposed`. A parent with
sub-issues uses them as its subtasks. A `decomposed` parent's subtasks are the
issues whose body says `Sub-task of #N`: autocoder writes that line and the
label when it splits an issue, but it doesn't create sub-issues. Outside
adapters get features by setting `parent` on their tasks
([village-protocol.md](village-protocol.md)).

**Banners.** Each feature has a banner in the strip cleared east of the
houses, in its own colour. Its spec lies at its foot: a scroll in the
village, a clipboard downtown. The spec is the first document in the same
repository that the parent's body links to (a `…/blob/…/*.md` URL, or a
relative `docs/…` link). Without one, the parent issue's body is the spec. The
label under each banner is a button that names the feature and how far it has
got:

| Label | Means |
|---|---|
| `Build 1/4` | 1 of the 4 counted subtasks has landed (at the quay or any lock) |
| `UAT 2/4` | all have landed; 2 have reached UAT, the first stage not everyone has reached |
| `UAT: unknown` | all have reached the stage before, and nothing says what UAT runs |
| `Stuck · #463 needs design` | a counted subtask is blocked (see below) |
| `Live in prod` | every counted subtask has reached the last stop |

**Following.** Select a banner or its label (Tab to it, then Enter or Space).
A marching trail runs from the banner to each counted subtask, wherever it
is: a crate at the docks, a note on the board, a house, the quay, a lock, the
harbour, or a barge. A strip appears under the map:

`Spec ✓ › Build 4/4 › Master-green 4/4 › Dev 4/4 › UAT 2/4 › Prod 0/4`

The strip has one chip per pipeline stop, starting with the green ref. A chip
is green when every counted subtask has reached that stop, gold when some
have, and plain when none have. **Details** opens the feature's dialog, and
**Stop following** clears the trail. Selecting the banner again also stops.

**Counting.** A feature's total is its open subtasks plus those closed as
completed. A subtask closed as **not planned** leaves the total, so 4 becomes
3. The dialog lists it struck through, marked "closed as not planned · not
counted". A subtask closed as completed counts as landed only once the
village finds its landed commit.

**Promotion.** Set by `promotion` in `.autocoder.json`:

- `subtask` (the default): each subtask's crate moves through the locks on
  its own, so a feature can read `UAT 2/4`.
- `feature`: landed subtasks wait at the quay and move together. When every
  counted subtask is at the same stop, the village draws them as one barge (a
  flatbed truck downtown) flying the feature's colour, instead of loose
  crates.

**Stuck.** A counted subtask is stuck when it has a blocking label (it is a
note on the board) or when its worker is waiting on a person. The banner flies
a red pennant, and the strip's Build chip turns red: `Build 3/4: #463 needs
design`. A waiting worker reads `#463 waiting`, and the trail leads to the
house where the worker waves at you.

**Can't tell.** When nothing says what an environment runs (see
[Environments](#environments)), its lock is in fog with a "?" and its chip
reads `UAT: unknown` with a dashed border. The village never says "not live"
when it can't tell. A feature whose last stop is unknown is never shown as
live.

**Live.** A feature is live when every counted subtask's landed commit is in
what the last stop runs. The banner turns gold and sparkles, and the strip
adds `★ Live in prod`. This means the code runs in production. Feature flags
are out of scope, so it doesn't mean users can see it.

**When a banner flies.** A feature has a banner only while it has work in
flight: at least one counted subtask is in the backlog or on the board, in a
house, at the quay, or at a stop short of the last one (a last stop that is
unknown counts as short of it). Once every counted subtask has reached the
last stop, the banner goes on the next poll, with no afterglow. A feature
with no counted subtasks has no banner, and nor does one whose subtasks were
all closed without landing: there is nothing left to deploy.

**Details.** The dialog lists each subtask and where it is: being built by a
worker, waiting at the docks, on the board, landed and waiting at the quay,
in a stage, or closed. It also says where the feature's subtasks came from
(GitHub sub-issues, or `"Sub-task of #N"` in each body), where each
environment's answer came from, and the promotion mode. Its buttons open the
spec and the parent issue. Escape closes it.

Villages without features look exactly as they did.

## Kubernetes

```bash
agents-tui --headless --runtime k8s:prod/shop-prod      # context prod, namespace shop-prod
agents-tui --headless --runtime k8s:shop-prod           # the current context
```

A runtime village can be drawn from Kubernetes instead of Temporal: one
source per village (`--runtime temporal:<namespace>` is the same as
`--temporal`). agents-tui reads it with `kubectl ... -o json` (read-only: get
and list on pods, workloads, jobs and nodes is enough).

| What you see | Where it comes from |
|---|---|
| House | A workload: Deployment, StatefulSet, DaemonSet, CronJob, or a Job of its own; CronJobs and Jobs are barns, other names shape the house as issue labels do (`security-scanner` is a watchtower) |
| Scaffolding | A rollout in progress: fewer updated replicas than wanted |
| People out front | Its pods; a pod that needs you waves |
| Waving, orange `!` | CrashLoopBackOff, ImagePullBackOff, unschedulable, a rollout past its deadline; the pod's line says why ("CrashLoopBackOff · 7 restarts, last OOMKilled") |
| The hall's people | The nodes; a NotReady node waves, a cordoned one idles |
| Notice board | Failed Jobs and failed pods |
| Harbour | Completed Jobs |
| Builds (for worlds) | The image tags running pods use: a world's release lands when a pod runs an image tagged with it |

`--world shop=k8s:shop-prod` pairs a dev village with it like any other platform.

## Temporal

```bash
agents-tui --headless --temporal agents --temporal-url http://temporal:7243
```

`--temporal <namespace>` (repeatable) adds a village per namespace, read from
the frontend's HTTP API (`--temporal-url`, default `http://localhost:7243`)
with `curl`. It turns on the web view by itself. Add `--temporal-ui
http://temporal:8233` and each workflow links to its page in Temporal's web UI.

| What you see | Where it comes from |
|---|---|
| House | A running top-level workflow (a workstream) |
| People out front | Running child workflows beneath it, at any depth |
| House shape | Words in the workflow type: `SecurityReviewWorkstream` is the security building |
| Busy | Pending activities or children |
| Stalled | An activity retrying after a failure |
| Dark | Its task queue has no workers polling it |
| People in the hall's plaza | Workers polling the namespace's task queues |
| Notes on the board | Top-level workflows that failed, timed out or were terminated in the last 24h |
| Crates at the harbour or launch pad | Top-level workflows completed in the last 24h |

### Telling the village an agent is waiting on you

Temporal can't tell "waiting for a person" from "waiting for a timer", so
agents say so. Register a keyword search attribute named `AgentStatus`:

```bash
temporal operator search-attribute create --namespace agents --name AgentStatus --type Keyword
```

and set it while waiting for the human's signal (Python SDK shown):

```python
workflow.upsert_search_attributes([AGENT_STATUS.value_set("waiting_for_human")])
await workflow.wait_condition(lambda: self.approved is not None)
workflow.upsert_search_attributes([AGENT_STATUS.value_set("working")])
```

A workstream with any workflow set to `waiting_for_human` (or `blocked`)
shows an open door and a waving agent.

## Worlds: the dev village and the platform it builds

```bash
agents-tui --headless --temporal agents --world shop=temporal:agents
```

`--world <dev>=<platform>` (repeatable) pairs a dev village (the coding swarm
that writes the system) with the platform village (the Temporal namespace
that runs it). Pick `shop ⇄ temporal:agents` in the title bar, or open
`/village#world:shop`.

The platform is the village of the environment it runs: production, the
right-most village of the [environment row](environment-row.md), unless the
world names another (`--world shop=temporal:agents@deploy`). It stands in that
slot, widened to fit, in the other style: its live workloads (Temporal
workstreams, Kubernetes pods) are the village's houses, over the
environment's version sign, warehouse and docks. A dev village with no
environments keeps the platform stacked above it, with a road up on the
right. Work moves between the two in a loop:

| What you see | Where it comes from |
|---|---|
| A burning platform building | An open issue with an incident label (`--incident-label`, default `incident`) whose task's `raised_by` names that workstream, or whose title names that workflow's id or type |
| A crate floating down the river | A new incident issue, on its way from the building that raised it, down beside the platform and right to left along the row's river, to the dev village's docks. With a channel, the crate is tied in the channel's colour and wears a tag with its initials |
| Sparkles over one platform building | The platform verified the fix for an incident that building raised (the task's `verified_at`, within the last 24 hours); its crate no longer floats |
| A ship sailing into the platform's slot | A deployment to that environment (see [Environments](#environments)); with no environments, a cart climbing the road carries the issues at the last stop that no platform worker runs yet |
| Sparkles and fireworks over the platform | A platform worker reporting a build ID that matches the release |

The release is the commit at the dev village's last stop. It has landed when
a worker on one of the platform's task queues reports a build ID (Temporal
worker versioning: `deploymentOptions.buildId`, or the older
`workerVersionCapabilities.buildId`) that is a prefix of it, or it of the
build ID, at least 7 characters long, so build workers with the git sha.
Without build IDs the village can't tell, and says so in the bar, next to the
world's name: `· release abc1234 running on the platform` (or `rolling out`,
or `platform reports no build IDs`), then the build IDs its workers report.

### Incident labels and channels

`--incident-label` is repeatable and takes a comma-separated list. A value
ending in `:` is a prefix: `--incident-label channel:` marks every issue with
a label such as `channel:log-analyzer`. The world reads incidents from the
dev village's issues and from the platform report's tasks (so an application
can report the issues it raised about itself), merged by number.

The matched label's part after its last `:` (all of it, with no colon) is the
incident's **channel**: the part of the platform asking for the work. Each
channel has its own colour, a stable hash of its name into the feature
colours, and a tag with its initials (`log-analyzer` is `LA`). With a single
label that is not a prefix (`incident`, the default), every incident is the
same channel, so crates carry no tag, as before.

The bar then counts the loop for the last 24 hours:
`· raised 5 · landed 4 · deployed 2 · verified 1`. Raised is every incident
still open plus those verified in the window; landed, those on the quay or at
any stop; deployed, those at an environment stop; verified, those whose task
carries a `verified_at` in the window. A verified incident counts as landed
and deployed too. `/api/village` serves the same numbers in each world's
`counts`, each open incident's `channel` and `raised_by`, and the verified
ones in `verified`.

`CHANNELS=1 tools/mock/demo.sh` shows it: `world:relay`, whose runtime raises
an issue from each channel in turn and verifies its fix.


## A valley of related repos

Repos that depend on each other (a library and the apps built on it, a
service and its clients) can be drawn as one valley at
`/village?valley=<group>`. The repos the others build on sit upstream, to
the west, and their consumers downstream, to the east. A river runs along
each package dependency and a road along each API one.

### Declaring a group

Declare the groups in `~/.agents-ui/group.json`, or in the file that
`--group <path>` names. The file is a list of groups:

```json
[
  { "name": "shop", "repos": [
    { "repo": "lib-core" },
    { "repo": "~/src/billing", "depends_on": [{ "repo": "lib-core", "via": "package" }] },
    { "repo": "web", "depends_on": [
      { "repo": "lib-core", "via": "package" },
      { "repo": "billing", "via": "api", "expects": ">=2.3", "contract": "openapi.json" } ] } ] }
]
```

| Field | Where | Meaning |
|---|---|---|
| `name` | group | The group's name: `/village?valley=<name>`. |
| `repos` | group | Its repos, in any order. |
| `repo` | repo | The repo's project name (the village's name) or its path (`~/` allowed). A repo named by path is that directory on this machine. One named by project is found through its running village. |
| `depends_on` | repo | What it depends on (optional): a list of `{ repo, via, ... }`. Each `repo` names another repo of the same group by its name or its path; the two are matched by name (a path's last part). |
| `via` | dependency | `package`: it builds against the other's published package (a river, and the other sits upstream). `api`: it calls the other's API (a road, and the environment grid). |
| `expects` | `api` dependency | The provider's version range this repo expects, such as `>=2.3`, `>=1.2, <2`, `^2.3`, `~2.3`, `2.x` or `*`. A bare version is a caret, and `\|\|` joins alternatives. It marks the grid's mismatches. |
| `contract` | `api` dependency | A file in the provider's repo (an OpenAPI spec, say) whose `info.version` is compared with `expects`, instead of the provider's release. |

A repo's name in the valley is its project name, or the last part of its
path. What is wrong with the file is said in the bar and in `/api/valley`,
and the server carries on. JSON that doesn't parse, or a field not in the
table, makes the whole file unreadable: no group is drawn until it is
fixed. Within a readable file, each problem is reported and the rest is
drawn: a dependency on a repo not in the group or on itself, a repo listed
twice, a group name used twice (only the first is used), and a cycle of
package dependencies (its repos are put last). `api` dependencies are drawn
but don't decide what is upstream.

### What the page shows

**Each repo is a small village.** Its shore is red when something waits on
you (or its build or a deploy is broken), amber when a house is blocked or
stalled, and green otherwise. Three houses count its working, idle and
blocked agents. Its label gives its backlog and the release its last stop
runs. A repo with no running swarm is still there, grey and faded: dormant.
Clicking a repo, or Enter on its keyboard target, opens its own village.

**Ships carry versions down the rivers.** For each `package` dependency,
the valley reads which version of the library the consumer pins, and the
library's latest release. The pin comes from the lockfile first, then the
manifest: `Cargo.lock`/`Cargo.toml`, `package-lock.json`/`package.json`, or
`go.mod`. The latest release is the library's last stop's tag, else its
newest version tag. A consumer behind the latest release has a ship waiting
at its dock, labelled with the version it hasn't taken: its lockfile pins
an older version, or (with no lockfile) its manifest's range doesn't take
the latest. A release made in the
last 24 hours sails down the river to each consumer that has taken it. A
click on a ship says which versions, and since when.

**The environment grid shows API dependencies.** Below the valley, the
repos joined by `api` dependencies form a grid: a row per repo, a column per
environment (each repo's `.autocoder.json` environments), and the prod
column drawn as a city. Each cell is the version that repo runs there. A
cell is marked red when its version is outside what a neighbour in the same
environment `expects` of it (compared against its `contract`'s
`info.version` when one is named). A version that can't be read is not
marked: it is unknown, not wrong. A click on a cell says which neighbour,
which versions and which environment.

**GitHub's links between the repos are drawn over the valley.** Each repo's
issues are read in the background every 90 s, so the first poll shows none
and the next one does. The read covers the newest 300 issues from
`gh issue list`, plus GitHub's own sub-issue and blocked-by links for the 100
most recently updated.

- **A rope** between two repos means an open issue in one waits on an open
  issue in the other. That comes from a `Depends on:` or `Blocked by:` line
  naming `owner/repo#N` or its URL, or from GitHub's own blocked-by. A closed
  blocker blocks nothing, and a repo outside the group isn't drawn.
  Neighbours are tied straight. A rope between repos with another between
  them goes round through the strip above the map. Its dialog names both
  issues and links them.
- **A caravan** below the valley is a parent issue whose subtasks live in
  more than one repo. A subtask can say `Sub-task of <ref>` or
  `Parent: <ref>`, the parent can list it in a task list (`- [ ] <ref>`), or
  GitHub's own sub-issues can link them. It has a crate per repo, full once
  every subtask there has landed (closed as completed). It travels its row as
  crates load, and flies a flag once it has arrived. Its dialog lists each
  repo's part, with links.
- **A barge** going back up a river means a consumer's build is red and its
  failure names a library upstream. Either a failing job's log names a
  package the library publishes, or one of the consumer's issues names the
  library's repo. It sails from the consumer toward the library. Its dialog
  says why, and links the failing run.

Ships, grid cells, ropes, caravans and barges each have a keyboard target
too.

### The answer: `GET /api/valley`

`GET /api/valley` gives all of this as JSON: `manifest` (the file read),
`found`, `errors` (about the file as a whole; optional), and `groups`. A field that
is optional is left out when there is nothing to say, not sent empty or
null. Each group has:

- `name`;
- `repos`, upstream to downstream, each with:
  - `name`, `repo`;
  - `project` (its village, when one runs; optional) and `dormant`;
  - `depth` (0 for a repo that builds on no other);
  - `summary`: `working`, `idle`, `blocked`, `backlog`, `release`
    (optional), and `health` (`red`, `amber`, `green` or `dormant`);
- `edges`, each `{ from, to, via }` from the repo depended on to the one
  depending on it:
  - a `package` edge adds `pinned`, `latest`, `latest_at` and `behind`;
  - an `api` edge adds `expects` and `contract`;
  - each is absent when it can't be read;
- `grid` (optional: only when repos are joined by `api` dependencies):
  `envs`, `repos`, and `cells` of `{ repo, env, version, mismatches }`
  (`version` and `mismatches` optional). Each mismatch is
  `{ neighbour, env, expects, version, contract }` (`contract` optional);
- `ropes`: `{ from, to }`, each end an issue `{ repo, number, title, state, url }`;
- `caravans`: `{ parent, crates, arrived }`, each crate
  `{ repo, slug, issues, loaded }`;
- `barges`: `{ from, to, why, run }` (`run` optional);
- `errors` (optional): what is wrong with this group's part of the file.

It only reads, so a `--read-only` server has it too.

### In the demo

`tools/mock/demo.sh` declares a `demo` group: lib-core, the two consumers
built on it (shop and larkspur), and billing, a service shop calls. Open
`/village?valley=demo`:

- **Ships:** lib-core has released v1.4.0, and larkspur still pins 1.3.0, so
  a ship waits at its dock.
- **Grid:** billing runs v2.2.0 in staging and v2.4.0 in prod, and shop
  expects `>=2.3`, so billing's staging cell is marked.
- **Ropes, caravan, barge:** `VALLEY=1 tools/mock/demo.sh` adds one of each.
  The demo's GitHub is a fixture served by `tools/mock/bin/gh`. shop#7 waits
  on lib-core#12, a rope. lib-core#1 has subtasks in lib-core, shop and
  larkspur, two of three landed, a caravan. shop's CI is red with a log
  naming lib-core, a barge, which also puts a storm over shop.

## Sources

Every village is drawn from one neutral report. Any framework can provide one through an adapter (`--framework`); see [village-protocol.md](village-protocol.md).
Each server serves its villages as reports on `GET /api/report` too, beside `/api/village`, so a village drawn on one host can be read by another with `--framework https://<host>/api/report` ([Exporting reports](village-protocol.md#exporting-reports)).

The village reads its data in layers, and each layer's source can be swapped
without touching the others (`src/web/source.rs`):

| Layer | Answers | Sources | Trait |
|---|---|---|---|
| villages | what is drawn | swarm villages (from the layers below), `--temporal` namespaces | `VillageSource` |
| swarms | who is working | `tmux`, `herdr`, `saved` (stopped swarms) | `SwarmSource` |
| issues | the backlog | `github`, `none` | `IssueTracker` |
| pipeline | where pushed work is | `autocoder`, `none` | `PipelineSource` |
| activity | what each agent is doing | `claude` (transcripts), `none` | `ActivitySource` |

Below them all, commands run through the transport: locally, or over ssh
with `--server`. Above them, worlds only see villages and their issues, so
any village source can be a platform and any swarm village a dev village.

`--source <layer>=<name>[,<name>]` picks what runs; by default everything
does. Swarm sources are tried in order and the first to show a project owns
it.

```bash
agents-tui --headless --source swarms=herdr                  # herdr only
agents-tui --headless --source swarms=none --temporal agents # a pod watching only Temporal
agents-tui --headless --source issues=none --source pipeline=none
```

The `github` issues source also gives each swarm village a summary of recent
work, served on `/api/village` as `github` (`src/web/github.rs`): `as_of`,
and for each of the last 14 days (the server's local dates) how many issues
landed and were opened, how often the merge gate bounced work (its comments
and its push retries), how many reverts the integration branch took, and how
many commits were deployed (a deploy and its release count once), plus
`median_claim_to_land_secs` (from the last claim before each landing). It is
one `gh issue list`, one deployments listing and a local `git log` per repo,
read together and cached for 90 s (`AGENTS_UI_GITHUB_REFRESH_SECS`, held
between 60 and 120), so a wall display polling every few seconds costs
GitHub one set of calls a minute and a half. It only reads, so
a `--read-only` server has it too. With no `gh`, or `gh` signed out, there is
no `github` field and the village is drawn as before.

To add a source (an AgentEx platform, a Jira backlog, a different CI),
implement the layer's trait and give it a name in the registry at the bottom
of `source.rs`. The startup log lists the sources that are running.

### Behind a reverse proxy

The pages ask for every URL relative to their own address (`api/village`,
`village/main.js`, `./#/swarm/...`), so a reverse proxy can serve the
village at a path prefix without rewriting HTML or scripts. Pass the prefix
the proxy forwards with `--base-path` (or `AGENTS_UI_BASE_PATH`). A proxy that
strips the prefix before forwarding needs no flag. To let another
application frame the village, name its origin with `--frame-ancestors`:

```bash
agents-tui --headless --read-only --web-bind 127.0.0.1 \
  --base-path /ops/village --frame-ancestors "'self' https://example.test"
```

A proxy that forwards `https://example.test/ops/village/` to
`http://127.0.0.1:7878/ops/village/` then serves the dashboard there, and
the village at `/ops/village/village#<project>`. `/ops/village` redirects to
`/ops/village/`, and `/healthz` answers at the root as well as under the
prefix. `--frame-ancestors` takes CSP sources (`'self'`, an origin, a
scheme) separated by spaces, and sends `Content-Security-Policy:
frame-ancestors <sources>` on every response. Without it no policy is sent.
`agents-tui service install` takes both flags and writes them into the unit.
