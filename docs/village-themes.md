# Village themes: add a theme in one folder

A theme decides how the village looks, never what it means. Every theme draws
the same slots in the same places and keeps the shared status language: lit
windows for working, an open door and an orange "!" for blocked, dust for
stalled, fog for unknown. Switching themes never means relearning the map.

A theme is one folder whose `index.js` calls `registerTheme`. You can keep it
outside the repo and load it with `--themes-dir`, so you don't need to fork or
rebuild agents-tui. Or you can contribute it under
`src/web/village/themes/`.

## Start from the template

`tools/theme-template/dusk/` is a minimal theme. It extends Medieval and
recolours the ground and the cottages' roofs. Copy it, then rename both the
folder and its `id`:

```bash
mkdir -p ~/.agents-ui/themes
cp -r tools/theme-template/dusk ~/.agents-ui/themes/mytheme
sed -i "s/'dusk'/'mytheme'/; s/name: 'Dusk'/name: 'My theme'/" ~/.agents-ui/themes/mytheme/index.js
```

## Try it with `--themes-dir`

`agents-tui --themes-dir DIR` loads every `DIR/<id>/index.js` when the page
loads. The default is `~/.agents-ui/themes/`, and a missing directory just
means no outside themes. Each theme folder is served at
`/village/themes/ext/<id>/`, and the page imports it after the built-in
themes. It then shows in the Style picker and works with `?theme=<id>`.

```bash
agents-tui --headless --web-port 7890 --themes-dir ~/.agents-ui/themes
# open http://127.0.0.1:7890/village?theme=mytheme
```

Edit the theme and reload the page: the files are read from disk on each
request, so you don't need to restart. To keep it in the served instance,
pass the same flag to `agents-tui service install --themes-dir DIR`.

- **Folder names.** The folder name is the theme's `id`: lower-case letters,
  digits, `-` and `_`. A folder may be a symlink to a theme you work on
  elsewhere.
- **What is served.** Only `.js`, `.mjs`, `.css`, `.json`, `.png` and `.svg`
  files inside a theme's folder. Paths with `..`, dotfiles, and symlinks that
  lead out of the folder are refused.
- **A theme that fails is skipped, never a broken page.** The theme is
  skipped with a console warning and a "not loaded" note at the end of the
  Style picker if any of these happens:
  - its `index.js` fails to load or throws;
  - it registers no theme under its folder's id;
  - it has no `name`;
  - its `extends` names no theme;
  - it would replace another theme.

### Imports

An outside theme is served at `themes/ext/<id>/`. Its imports are therefore
one folder deeper than a built-in theme's:

| What | From an outside theme | From `src/web/village/themes/<id>/` |
|---|---|---|
| The registry | `'../../registry.js'` | `'../registry.js'` |
| The village's modules | `'../../../palette.js'`, `'../../../detail.js'`, ... | `'../../palette.js'`, ... |
| A built-in theme's parts | `'../../medieval/buildings.js'` | `'../medieval/buildings.js'` |
| Its own files | `'./houses.js'` | `'./houses.js'` |

## What a theme registers

```js
registerTheme({
  id: 'mytheme',        // its key: the ?theme= value; the folder's name
  name: 'My theme',     // the Style picker's label
  order: 100,           // its place in the picker; the built-ins use 10-40
  extends: 'medieval',  // optional: every slot it doesn't define is this theme's
  pair: 'modern',       // optional: the theme a world draws its other half in
  season: { from: '12-01', to: '12-26' }, // optional: the default theme in that window
  // ...and the slots it draws itself
});
```

- **`extends`** goes one level deep. The parent must be a root theme (one
  that extends nothing, like `medieval`), and it has every slot. A slot is
  looked up in the parent when it is read, so the two may register in either
  order. `id`, `name`, `order` and `season` are never inherited: a child with
  no `season` of its own is no seasonal default.
- **`season`** makes the theme the default between `from` and `to`, each
  `'MM-DD'`. It applies only when the URL names no theme and the viewer
  hasn't picked one within the window (`themes/season.js`). The window may
  wrap the year's end.

## The slots

`src/web/village/themes/registry.js` documents each slot: what it draws, its
arguments, and the status marks it must keep. Medieval
(`themes/medieval/index.js`) defines all of them. In short:

| Group | Slots |
|---|---|
| Ground and scenery | `ground`, `road`, `yard`, `channel`, `tree`, `decor`*, `border`* |
| Buildings | `B` (a house per kind: `B.cottage`, `B.workshop`, ...), `scaffold`, `hall`, `board`, `dock`, `quay`*, `gatehouse`, `gate`, `destination`, `towers`, `villageSign`, `sign` |
| The port | `crate`, `supply`, `vessel`, `hold`, `holdBadge`, `hull`, `steam`, `flies`* |
| People | `people`, `ghost` |
| The economy | `almanac`, `counting`, `coins`, `barrel`, `well` |
| The pipeline | `banner`, `rework`, `debris`, `env`, `barge`, `fog`, `hallPole`, `world` |
| Words and weather | `labels` (a name for every place), `weather`, `focus` |
| Sound | `sounds` (the screensaver's cues: `bell`, `thunder`, `birdsong`, `horn`) |

\* Optional, even at the root: the village draws without it.

A house is drawn as `B[kind](c, x, y, status, t)`. To recolour one, wrap the
parent's drawing, as the template does with the cottage. Spread the parent's
`B` so that every other kind is still there.

**Sounds.** With `sound=1`, the screensaver plays a quiet cue on a
transition: `bell` when more work waits on you, `thunder` when the build
breaks, `birdsong` when it's green again, and `horn` when a deploy reaches
production. Which cue plays, and when, is the same in every theme
(`soundcues.js`). The theme picks only how each cue sounds. Each cue is a
list of notes made with `tone()`, `hiss()` and `chirps()` from
`soundcues.js`, all quiet (gain at most 0.2). A theme that `extends`
another inherits the parent's `sounds`. To change one cue, spread the
parent's, as the North Pole does for its sleigh bells
(`themes/northpole/sounds.js`). From an outside theme (see the import
table above):

```js
import { tone } from '../../../soundcues.js';
import { MEDIEVAL_SOUNDS } from '../../medieval/sounds.js';
// ...
sounds: { ...MEDIEVAL_SOUNDS, bell: [tone(0, 1.2, 440, 'triangle', 0.1)] },
```

**Draw at 2×.** Every sprite is drawn on the detail grid, inside `detail(c, x,
y, g => ...)` from `detail.js`, with `px()` from `art2x.js`. A whole scene
pixel is two detail pixels. A theme that paints in whole scene pixels fails
the checker.

## Check it

```bash
node tools/village-tests/theme-check.mjs ~/.agents-ui/themes/mytheme
```

The checker loads the folder as agents-tui serves it, with every built-in
theme, and runs the same conformance checks the built-in themes are held to.
It prints `✓ ... conforms` or one line per problem, and exits 1 if there is
any. It checks:

- **Metadata:**
  - `name` is set and `order` is a number;
  - `extends` and `pair` name registered themes;
  - `extends` is one level deep.
- **Slots:** every slot resolves, directly or through `extends`, and is the
  same kind (function, object, array) as the root's. The theme has a house
  for every kind in `B`.
- **2× art:** the whole village, painted from the recorded demo villages,
  draws nothing in whole scene pixels.
- **Status marks:** every house and the hall look different while working
  and while blocked than while idle. Fog (unknown) and dust (stalled) are
  drawn over every theme's houses.
- **Labels:** every place on the map has a name.
- **Sounds:** every cue has notes, each with a wave, a start, a length, a
  pitch and a gain of at most 0.2.
- **`season`:** if set, it is `{ from: 'MM-DD', to: 'MM-DD' }`.

It needs Node 22 or later, like the rest of `tools/village-tests/`.

## Contribute it

Built-in themes live in `src/web/village/themes/<id>/`:

1. Move the folder there and drop one `../` from each import (see the table
   above).
2. Give it an `order` no other theme uses. `build.rs` lists every theme
   folder in `themes.js` in `order`, so you edit no shared file.
3. Run `node tools/village-tests/theme-check.mjs
   src/web/village/themes/<id>` and `cargo test`.
   `tools/village-tests/themecheck.test.mjs` holds every built-in theme to
   the checker.

Outside `themes/`, no module compares theme identities or imports a theme's
folder (`tools/village-tests/themecontract.test.mjs`). If a feature needs a
theme to look different, it should ask the theme for a slot.
