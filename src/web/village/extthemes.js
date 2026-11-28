/* ---------- Themes from outside the repo (#606) ----------
 * `agents-tui --themes-dir DIR` (default ~/.agents-ui/themes/) serves each
 * DIR/<id>/ under themes/ext/<id>/, and themes/ext/list.js names them
 * (src/web/themes_dir.rs). main.js awaits loadExtThemes() after the
 * built-in themes and before start(), so an outside theme is in the Style
 * picker and ?theme= like any other, with the same contract and `extends`.
 *
 * One that fails is skipped, never a broken page: its index.js doesn't
 * load, throws, registers no theme under its folder's id, has no name,
 * extends a theme that isn't there, or would replace another theme. Each is a console warning and a note in the picker
 * (EXT_NOTES). This is the one module that loads a theme's folder from
 * outside themes/ (themecontract.test.mjs). */
import { THEMES, snapshotThemes } from './themes/registry.js';

/* Each outside theme that was skipped: { id, why }. */
export const EXT_NOTES = [];

/* Load the outside themes listed at `base` (a URL ending in /). `load`
 * imports a module; tests pass their own. Never throws. */
export async function loadExtThemes(base = new URL('./themes/ext/', import.meta.url).href, load = u => import(u)) {
  let ids;
  try { ids = (await load(base + 'list.js')).default; } catch { return EXT_NOTES; }
  if (!Array.isArray(ids)) return EXT_NOTES;
  for (const id of ids.filter(x => typeof x === 'string' && /^[a-z0-9_-]+$/.test(x))) {
    const before = snapshotThemes();
    const skip = why => {
      // Put back what it touched: a theme it replaced, and any it added.
      before.restore();
      EXT_NOTES.push({ id, why });
      console.warn(`village: skipped the theme in themes/ext/${id}/: ${why}`);
    };
    try { await load(`${base}${id}/index.js`); } catch (e) { skip(`its index.js did not load (${e && e.message || e})`); continue; }
    const taken = before.replaced();
    if (taken.length) skip(`it replaces the theme ${taken.join(', ')}`);
    else if (!THEMES[id]) skip(`it registers no theme with id '${id}'`);
    else if (typeof THEMES[id].name !== 'string' || !THEMES[id].name) skip('its theme has no `name`');
    else if (THEMES[id].extends !== undefined && !THEMES[THEMES[id].extends]) skip(`it extends '${THEMES[id].extends}', which is not a theme`);
  }
  return EXT_NOTES;
}
