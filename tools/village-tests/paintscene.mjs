// The whole village painted in one theme, from recorded /api/village frames
// (tools/mock/recordings/ and the Omarchy widget's fixtures), with a context
// that keeps only who painted in whole scene pixels (#466, #470): what
// scenepixels.test.mjs holds every theme to, and theme-check.mjs a theme
// folder (#606). The page's modules must be loaded first (modules.mjs's
// loadPage()). Not a test file.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { VILLAGE as V } from './modules.mjs';

const { state } = await import(new URL('state.js', V));
const { layout } = await import(new URL('layout.js', V));
const { drawVillage } = await import(new URL('registry.js', V));
const { DETAIL, prepare } = await import(new URL('detail.js', V));
const { arrangeDocks } = await import(new URL('docks.js', V));

/* One stack frame: [function name, file under src/web/village/]. */
function frames(stack) {
  return stack.split('\n').slice(1).map(l => {
    const m = /at (?:(\S+(?: \[as \w+\])?) \()?.*\/web\/village\/([^:]+):\d+:\d+\)?$/.exec(l.trim());
    return m ? [m[1] || '', m[2]] : null;
  }).filter(Boolean);
}
/* Who drew a scene-pixel rect: the first frame past palette.js's R(). */
function blame(stack) {
  const fs_ = frames(stack);
  let i = fs_.findIndex(([fn, file]) => !(file === 'palette.js' && fn === 'R'));
  // An anonymous callback (a forEach) draws for the named function around it, in its file.
  while (fs_[i] && !fs_[i][0] && fs_[i + 1] && fs_[i + 1][1] === fs_[i][1]) i++;
  const [fn, file] = fs_[i] || ['?', '?'];
  return `${fn || '<anonymous>'} (${file})`;
}

/* A 2D context that keeps nothing but who painted in scene pixels. */
function context() {
  let m = [1, 0, 0, 1, 0, 0];
  const stack = [], found = new Map();
  const c = new Proxy({
    fillStyle: '', globalAlpha: 1, found,
    setTransform(a, b, cc, d, e, f) { m = [a, b, cc, d, e, f]; },
    save() { stack.push([...m]); }, restore() { m = stack.pop() || m; },
    translate(x, y) { m = [m[0], m[1], m[2], m[3], m[4] + m[0] * x, m[5] + m[3] * y]; },
    scale(sx, sy) { m = [m[0] * sx, m[1], m[2], m[3] * sy, m[4], m[5]]; },
    measureText: () => ({ width: 4 }),
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {
      if (m[0] !== DETAIL) return;
      const who = blame(new Error().stack);
      found.set(who, (found.get(who) || 0) + 1);
    },
  }, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  prepare(c, DETAIL);
  return c;
}

/* Recorded villages: every 8th frame of each mock recording, and the widget's fixtures. */
const REC = new URL('../mock/recordings/', import.meta.url), FIX = new URL('../omarchy-plugin/agents-village/tests/fixtures/', import.meta.url);
export const villages = [];
for (const f of fs.readdirSync(REC).filter(f => f.endsWith('.json.gz'))) {
  const runs = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL(f, REC))));
  for (const frames of Object.values(runs)) frames.filter((_, i) => i % 8 === 0).forEach(fr => villages.push(...fr.villages));
}
for (const f of ['village.json', 'village-build-running.json']) villages.push(...JSON.parse(fs.readFileSync(new URL(f, FIX))).villages);

export function paintAll(T) {
  state.T = T; state.reduce = false;
  const c = context();
  for (const v0 of villages) {
    const v = structuredClone(v0);
    v.backlog = arrangeDocks(v.backlog || []);
    const sc = { v, L: layout(v), porters: [], floats: [], gates: {}, voyage: null, supplies: [], nextAt: 0, fireworks: -1e9, liveSince: {}, fade: {} };
    for (const t of [0, 650]) drawVillage(c, sc, t);
  }
  return c.found;
}

