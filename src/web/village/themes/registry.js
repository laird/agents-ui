/* ---------- Themes ----------
 * A theme decides how things look, never what they mean: every theme draws
 * the same slots (ground, roads, buildings per kind, stations) in the same
 * places, and keeps the shared status language -- lit windows for working,
 * an open door and an orange "!" for blocked, dust for stalled, fog for
 * unknown -- so switching themes never means relearning the map.
 *
 * A theme is one folder, themes/<id>/, whose index.js registers it (#604).
 * build.rs finds every themes/<id>/index.js and writes themes.js, which
 * imports them in their `order`; main.js imports themes.js and names no
 * theme, so adding a theme edits no shared file.
 *
 * What a theme registers:
 *   id       its key: the ?theme= value, what the picker remembers
 *   name     the Style picker's label
 *   order    its place in the picker (and in themes.js), distinct per theme
 *   pair     the theme a world draws its other half in
 *   extends  the theme it inherits from: a slot it doesn't define is that
 *            theme's. One level; the Medieval theme is the root and has
 *            every slot.
 *   season   { from: 'MM-DD', to: 'MM-DD' }: the default theme in that
 *            window (season.js), unless the viewer picked one
 *   labels, focus, weather, people, ... and every drawing slot. */
export const THEMES = {};

/* A theme that extends another: its own slots, and the parent's for the
 * rest. The parent is looked up when a slot is read, so the two may
 * register in either order. What says which theme it is (its id, name,
 * order and season) is never inherited: a child with no season of its own
 * is no seasonal default. */
const OWN = new Set(['id', 'name', 'order', 'season', 'extends']);
const inherit = theme => new Proxy(theme, {
  get: (t, k) => (k in t || OWN.has(k) ? t[k] : THEMES[t.extends]?.[k]),
  has: (t, k) => k in t || (!OWN.has(k) && THEMES[t.extends] ? k in THEMES[t.extends] : false),
});

/* Every theme draws its own sprites at 2×, in detail() (detail.js): its
 * buildings since #463-#465, which retired the Scale2x upscaling (#466).
 * tools/village-tests/scenepixels.test.mjs holds every theme to it. */
export function registerTheme(theme) {
  if (!theme || typeof theme.id !== 'string' || !theme.id) throw new Error('registerTheme: a theme needs an `id`');
  if (theme.extends === theme.id) throw new Error(`registerTheme: ${theme.id} extends itself`);
  THEMES[theme.id] = theme.extends ? inherit(theme) : theme;
  return THEMES[theme.id];
}

/* The registered themes in picker order: by `order`, then by id. */
export const themeList = (themes = THEMES) =>
  Object.values(themes).sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
