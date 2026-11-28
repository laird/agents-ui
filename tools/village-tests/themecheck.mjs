// The theme conformance checks (#606), for any theme folder: what
// theme-check.mjs runs on a folder you name, and themecheck.test.mjs on
// every built-in theme and tools/theme-template/. Not a test file.
//
// A folder outside src/web/village/themes/ is loaded as agents-tui serves
// it, at themes/ext/<id>/ (src/web/themes_dir.rs): its `../../registry.js`
// is the village's themes/registry.js, and `./x.js` is its own file.
import fs from 'node:fs';
import path from 'node:path';
import * as nodeModule from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { VILLAGE, loadPage } from './modules.mjs';

const stub = () => new Proxy(function () {}, {
  get(t, k) {
    if (k === Symbol.toPrimitive) return () => '';
    if (k === Symbol.iterator) return function* () {};
    if (k === 'length') return 0;
    if (k === 'then') return undefined;
    return stub();
  },
  apply: () => stub(), construct: () => stub(), set: () => true,
});
globalThis.document ??= stub();
globalThis.window ??= stub();
globalThis.localStorage ??= stub();
globalThis.location ??= { hash: '', search: '' };
globalThis.requestAnimationFrame ??= () => 0;
// Two drawings a few milliseconds apart can land on different frames (#450).
performance.now = () => 0;

await loadPage(); // every module main.js loads, the built-in themes first
const { THEMES } = await import(new URL('themes/registry.js', VILLAGE));
const { state } = await import(new URL('state.js', VILLAGE));
const { DETAIL, prepare } = await import(new URL('detail.js', VILLAGE));
const { CUES } = await import(new URL('soundcues.js', VILLAGE));
const { paintAll } = await import('./paintscene.mjs');
export const BUILT_IN = new Set(Object.keys(THEMES));

/* Resolve imports from a folder outside the village as if it were served
 * at themes/ext/<id>/: a hook on node's loader, for that folder only.
 * registerHooks where node has it (22.15, 23.5), else register. */
const servedAs = (real, served) => (spec, parent) => {
  if (!parent || !parent.startsWith(real) || !(spec.startsWith('./') || spec.startsWith('../'))) return null;
  const u = new URL(spec, served + parent.slice(real.length)).href;
  return u.startsWith(served) ? real + u.slice(served.length) : u;
};
const HOOKS = `
let real, served;
export function initialize(d) { ({ real, served } = d); }
export async function resolve(spec, ctx, next) {
  const url = (${servedAs.toString()})(real, served)(spec, ctx.parentURL);
  return url ? { url, shortCircuit: true } : next(spec, ctx);
}`;
function serveAt(real, served) {
  if (nodeModule.registerHooks) {
    const map = servedAs(real, served);
    nodeModule.registerHooks({ resolve: (spec, ctx, next) => { const url = map(spec, ctx.parentURL); return url ? { url, shortCircuit: true } : next(spec, ctx); } });
  } else nodeModule.register('data:text/javascript,' + encodeURIComponent(HOOKS), { data: { real, served } });
}

/* Load the theme in folder `dir`; its id is the folder's name. Returns the
 * id, or throws when its index.js does not load. */
export async function loadThemeFolder(dir) {
  const abs = fs.realpathSync(path.resolve(dir));
  const id = path.basename(abs), index = path.join(abs, 'index.js');
  if (!fs.existsSync(index)) throw new Error(`${dir}: no index.js`);
  const inTree = abs.startsWith(path.join(fileURLToPath(VILLAGE), 'themes') + path.sep);
  if (!inTree) {
    serveAt(pathToFileURL(abs + path.sep).href, new URL(`themes/ext/${id}/`, VILLAGE).href);
  }
  await import(pathToFileURL(index).href);
  return id;
}

const STATUSES = ['working', 'idle', 'blocked'];
/* Slots a theme may leave out even at the root: callers draw without them. */
const OPTIONAL = new Set(['decor', 'border', 'quay', 'flies']);
const MMDD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/* Every fillRect `draw(c)` makes, with its colour and transform. */
function record(draw) {
  let m = [1, 0, 0, 1, 0, 0];
  const stack = [], out = [];
  const c = new Proxy({
    fillStyle: '#000', globalAlpha: 1,
    setTransform(a, b, cc, d, e, f) { m = [a, b, cc, d, e, f]; },
    save() { stack.push([...m]); }, restore() { m = stack.pop() || m; },
    translate(x, y) { m = [m[0], m[1], m[2], m[3], m[4] + m[0] * x + m[2] * y, m[5] + m[1] * x + m[3] * y]; },
    scale(sx, sy) { m = [m[0] * sx, m[1] * sx, m[2] * sy, m[3] * sy, m[4], m[5]]; },
    measureText: () => ({ width: 4 }),
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect(...a) { out.push([c.fillStyle, c.globalAlpha, ...a, ...m].join()); },
  }, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  prepare(c, DETAIL);
  draw(c);
  return out.join(';');
}

/* What is wrong with the registered theme `id`, as one line each; [] when
 * it conforms. Each check says what it holds the theme to. */
export function checkTheme(id) {
  const T = THEMES[id], root = THEMES.medieval, bad = [];
  if (!T) return [`no theme registered with id '${id}': its index.js must call registerTheme({ id: '${id}', ... })`];
  // The metadata the picker, ?theme= and themes.js need.
  if (typeof T.name !== 'string' || !T.name) bad.push('metadata: `name` (the Style picker\'s label) is missing');
  if (!Number.isFinite(T.order)) bad.push('metadata: `order` (its place in the Style picker) is not a number');
  if (T.extends !== undefined) {
    if (!THEMES[T.extends]) bad.push(`metadata: \`extends: '${T.extends}'\` names no theme`);
    else if (THEMES[T.extends].extends) bad.push(`metadata: \`extends: '${T.extends}'\` extends a theme itself; extend a root theme (one level)`);
  }
  if (T.pair !== undefined && !THEMES[T.pair]) bad.push(`metadata: \`pair: '${T.pair}'\` names no theme`);
  // season: { from, to }, each 'MM-DD'.
  if (T.season !== undefined) {
    const s = T.season;
    if (!s || !MMDD.test(s.from) || !MMDD.test(s.to)) bad.push(`season: ${JSON.stringify(s)} is not { from: 'MM-DD', to: 'MM-DD' }`);
  }
  // Every slot the root theme has, directly or through `extends`, of the same kind.
  const kind = v => (Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v);
  for (const k of Object.keys(root)) {
    if (['id', 'name', 'order', 'pair', 'season', 'extends'].includes(k)) continue;
    if (T[k] === undefined) { if (!OPTIONAL.has(k)) bad.push(`slot \`${k}\` is missing: define it, or extend a theme that has it`); continue; }
    if (kind(T[k]) !== kind(root[k])) bad.push(`slot \`${k}\` is a ${kind(T[k])}; it should be a ${kind(root[k])}`);
  }
  // A house for every kind the root theme has.
  for (const k of Object.keys(root.B)) {
    if (T.B && typeof T.B[k] !== 'function') bad.push(`slot \`B.${k}\` is missing: draw that kind of house, or spread the parent's B ({ ...B, ... })`);
  }
  // A label for every place on the map.
  for (const k of Object.keys(root.labels)) {
    if (typeof T.labels?.[k] !== 'string' || !T.labels[k]) bad.push(`labels.${k} is missing: every place needs its name`);
  }
  // A quiet sound for every cue (sounds.js), its own or its parent's.
  const WAVES = ['sine', 'square', 'sawtooth', 'triangle', 'noise'];
  if (T.sounds && typeof T.sounds === 'object') for (const cue of CUES) {
    const notes = T.sounds[cue];
    if (!Array.isArray(notes) || !notes.length) { bad.push(`sounds.${cue} is missing: give every cue some notes (soundcues.js's tone()), or spread the parent's ({ ...parent.sounds, ... })`); continue; }
    if (!notes.every(x => x && WAVES.includes(x.wave) && x.at >= 0 && x.dur > 0 && x.freq > 0 && x.gain > 0 && x.gain <= 0.2))
      bad.push(`sounds.${cue}: every note needs at >= 0, dur > 0, freq > 0, a wave (${WAVES.join(', ')}) and a gain above 0 and at most 0.2 (quiet)`);
  }
  if (bad.some(b => b.startsWith('slot'))) return bad; // drawing with a missing slot only repeats it
  const was = state.T;
  try {
    // 2× art: the whole village, painted, draws nothing in whole scene pixels.
    let found;
    try { found = paintAll(T); } catch (e) { bad.push(`painting the village throws: ${e.message}`); found = new Map(); }
    for (const [who, n] of found) bad.push(`2× art: ${who} draws ${n} rects in scene pixels; draw it at 2× inside detail() (art2x.js)`);
    // The status language: each house and the hall look different working
    // and blocked than idle. Unknown is fog and stalled is dust, drawn over
    // the house for every theme, so a house need not draw them.
    state.T = T; state.reduce = true;
    const sprites = [...Object.keys(T.B || {}).map(k => [`B.${k}`, (c, st) => T.B[k](c, 20, 20, st, 0)]), ['hall', (c, st) => T.hall(c, 20, 40, st)]];
    for (const [name, draw] of sprites) {
      try {
        const at = Object.fromEntries(STATUSES.map(st => [st, record(c => draw(c, st))]));
        for (const st of ['working', 'blocked']) {
          if (at[st] === at.idle) bad.push(`status: ${name} looks the same ${st} as idle (lit windows while working, the door open or dark while blocked)`);
        }
      } catch (e) { bad.push(`status: drawing ${name} throws: ${e.message}`); }
    }
  } finally { state.T = was; state.reduce = false; }
  return bad;
}
