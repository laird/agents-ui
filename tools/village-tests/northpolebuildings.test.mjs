// The North Pole's buildings (src/web/village/themes/northpole/, #598): the
// elf workshops, Santa's Workshop, Santa's List, the Mailroom, the Wrapping
// Station, the Great Tree, the paddock and kitchen, the torn paper of a
// bounce, the village sign, and the environment stops' rooftops (#613). Each draws at 2× in the scene box Medieval's
// covers, and keeps the status marks.
//   node --test tools/village-tests/northpolebuildings.test.mjs
// Also run by `cargo test village_node_tests`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VILLAGE } from './modules.mjs';

globalThis.window ??= {};
performance.now = () => 0;
const { state } = await import(new URL('state.js', VILLAGE));
const { P } = await import(new URL('palette.js', VILLAGE));
const { THEMES } = await import(new URL('themes/registry.js', VILLAGE));
for (const id of ['medieval', 'modern', 'future', 'northpole']) await import(new URL(`themes/${id}/index.js`, VILLAGE));
await import(new URL('themes/northpole/sign.js', VILLAGE));
await import(new URL('themes/medieval/sign.js', VILLAGE));
const { reworked } = await import(new URL('bounceart.js', VILLAGE));
const { envKeep, envShed, envSign } = await import(new URL('envart.js', VILLAGE));
const { NPC } = await import(new URL('themes/northpole/colours.js', VILLAGE));
const NP = THEMES.northpole;

/* Run fn against a context that tracks, in scene pixels, the box everything
 * drawn covers, the colours it drew, how many rects it drew (n) and how
 * many of them coarser than a detail pixel. */
function measure(fn, times = [0, 90, 150, 300, 500, 700, 1300, 2600]) {
  let m = { s: 1, x: 0, y: 0 }; const st = [], cols = new Set();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, coarse = 0, n = 0;
  const c = {
    fillStyle: '', globalAlpha: 1,
    setTransform(a, b, cc, d, e, f) { m = { s: a, x: e, y: f }; },
    save() { st.push({ ...m }); }, restore() { m = st.pop(); },
    translate(x, y) { m = { s: m.s, x: m.x + m.s * x, y: m.y + m.s * y }; },
    scale(s) { m = { s: m.s * s, x: m.x, y: m.y }; },
    beginPath() {}, ellipse() {}, fill() {}, arc() {},
    fillRect(x, y, w, h) {
      if (m.s >= 1) coarse++;
      n++;
      cols.add(c.fillStyle);
      const X = m.x + m.s * x, Y = m.y + m.s * y;
      x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X + m.s * w); y1 = Math.max(y1, Y + m.s * h);
    },
  };
  for (const t of times) fn(c, t);
  return { box: [Math.floor(x0), Math.floor(y0), Math.ceil(x1), Math.ceil(y1)], cols, coarse, n };
}
const STATUSES = ['working', 'idle', 'blocked', 'unknown'];
const G = { y: 20, x0: 40, w: 32, rx: 24, rw: 12, tables: [[44, 30], [56, 30]] };
/* Each sprite, its box [x0, y0, x1, y1], and whether smoke may rise above it. */
const SPRITES = {
  ...Object.fromEntries(Object.keys(THEMES.medieval.B).flatMap(k => STATUSES.map(st =>
    [`B.${k}.${st}`, [(c, t) => NP.B[k](c, 20, 20, st, t), [20, 16, 36, 36], st === 'working']]))),
  ...Object.fromEntries(['working', 'idle', 'blocked'].map(st => [`hall.${st}`, [c => NP.hall(c, 20, 40, st), [16, 29, 56, 62], st === 'working']])),
  board: [c => NP.board(c, 20, 20, [{ label: 'needs-design' }, { label: 'proposal' }, { label: 'conflict' }]), [20, 20, 38, 35]],
  dock: [c => NP.dock(c, 20, 20, 26), [20, 20, 46, 27]],
  gatehouse: [(c, t) => { NP.gatehouse(c, G, t, new Set()); NP.gatehouse(c, G, t, new Set([1, 2])); }, [20, 20, 73, 43]],
  harbour: [(c, t) => NP.destination(c, 20, 100, t, -1e9), [20, 41, 58, 100]],
};

test('every house kind Medieval has, the North Pole draws its own', () => {
  for (const k of Object.keys(THEMES.medieval.B)) assert.notEqual(NP.B[k], THEMES.medieval.B[k], k);
});

for (const [name, [paint, [a, b, c, d], smoky]] of Object.entries(SPRITES)) {
  test(`north pole ${name}: drawn at 2× inside Medieval's box`, () => {
    state.T = NP; state.reduce = false;
    const { box, coarse } = measure(paint);
    // Chimney smoke (sprites/houses.js's puffs) rises above the roof; the sides and foot stay in.
    const top = smoky ? -Infinity : b;
    assert.ok(box[0] >= a && box[1] >= top && box[2] <= c && box[3] <= d, `${JSON.stringify(box)} inside ${JSON.stringify([a, b, c, d])}`);
    assert.equal(coarse, 0, 'nothing in whole scene pixels');
  });
}

test('the status marks: windows lit while working and dark when unknown, the door dark while blocked', () => {
  state.T = NP;
  for (const k of Object.keys(NP.B)) {
    const at = st => measure((c, t) => NP.B[k](c, 20, 20, st, t), [0]);
    assert.ok(at('working').cols.has(P.lamp), `${k}: lit windows`);
    assert.ok(at('unknown').cols.has(P.dark) && !at('unknown').cols.has(P.lamp), `${k}: dark windows`);
    assert.ok(at('idle').cols.has(P.glass), `${k}: glass when idle`);
    // The door shut and dark: its planks, hinges and knob aren't drawn.
    assert.ok(at('blocked').n < at('idle').n, `${k}: the door is dark while blocked`);
  }
  // Icicles hang from every roof's eaves, over the wall.
  for (const k of Object.keys(NP.B)) assert.ok(measure((c, t) => NP.B[k](c, 20, 20, 'idle', t), [0]).cols.has(NPC.iceL), `${k}: icicles`);
  const hall = st => measure(c => NP.hall(c, 20, 40, st), [0]).cols;
  assert.ok(hall('working').has(P.lamp) && !hall('idle').has(P.lamp), "Santa's Workshop lights up while working");
  assert.ok(hall('idle').has(NPC.greenD) && !hall('blocked').has(NPC.greenD), 'its great door stands dark while Santa waits on you');
});

test("Santa's List carries a note per issue waiting on a person; the Wrapping Station lights a lantern per busy slot", () => {
  state.T = NP;
  const list = n => measure(c => NP.board(c, 20, 20, [{ label: 'needs-design' }, { label: 'proposal' }].slice(0, n)), [0]).cols;
  assert.ok(list(2).size > list(0).size, 'notes pinned on the list');
  const gate = busy => measure((c, t) => NP.gatehouse(c, G, t, new Set(busy)), [0]).cols;
  assert.ok(gate([1]).has(P.lamp) && !gate([]).has(P.lamp));
});

test("the Great Tree's star is lit as the lighthouse's lamp is, and flares as a release goes out", () => {
  state.T = NP;
  const DIM = '#a08838';
  // A moment the beacon is off, and long after the last release: the star is dim.
  const off = [0, 350, 700, 1050, 1400].map(t => measure(c => NP.destination(c, 20, 100, t, -1e9), [t]).cols).find(s => s.has(DIM));
  assert.ok(off, 'dim between flashes');
  const fw = 5000;
  for (const t of [fw, fw + 350, fw + 700, fw + 1050]) assert.ok(!measure(c => NP.destination(c, 20, 100, t, fw), [t]).cols.has(DIM), `lit at release +${t - fw}`);
});

test('a bounced present has its paper torn, inside the bounce\'s tap', () => {
  state.T = NP;
  const np = measure(c => reworked(c, 30, 30, 0, NP), [0]);
  const med = measure(c => reworked(c, 30, 30, 0, THEMES.medieval), [0]);
  assert.notDeepEqual([...np.cols].sort(), [...med.cols].sort(), 'its own, not the cart');
  assert.ok(np.cols.has(NPC.red), 'a red tag');
  const [a, b, c, d] = np.box;
  assert.ok(a >= 29 && b >= 28 && c <= 38 && d <= 38, JSON.stringify(np.box));
});

test('the village sign: snow on a board on candy canes, NORTH POLE under it where it fits', () => {
  state.T = NP;
  const wide = { k: 2, lines: ['AGENTS UI'], w: 76, board: 15, h: 19 }, narrow = { k: 1, lines: ['NAME'], w: 21, board: 9, h: 13 };
  for (const fit of [wide, narrow]) {
    const { box, cols, coarse } = measure(c => NP.villageSign(c, 6, 57, fit), [0]);
    assert.ok(box[0] >= 6 && box[1] >= 57 && box[2] <= 6 + fit.w && box[3] <= 57 + fit.h, JSON.stringify(box));
    assert.equal(coarse, 0);
    assert.ok(cols.has(NPC.snowL) && cols.has(NPC.red), 'snow and red letters');
  }
  assert.ok(measure(c => NP.villageSign(c, 6, 57, wide), [0]).cols.has(NPC.greenD), 'the sub-line on a wide sign');
  assert.ok(!measure(c => NP.villageSign(c, 6, 57, narrow), [0]).cols.has(NPC.greenD), 'none on one too narrow for it');
  assert.notEqual(NP.villageSign, THEMES.medieval.villageSign);
});

test("the paddock and Mrs. Claus's kitchen are the North Pole's", () => {
  assert.equal(NP.almanac.look.name, 'Reindeer paddock');
  assert.equal(NP.counting.look.name, "Mrs. Claus's kitchen");
  assert.equal(NP.barrel, THEMES.medieval.barrel);
});

test('the environment stops are rooftops: snow and chimneys, icicles that show, a candy-cane sign', () => {
  state.T = NP;
  assert.notEqual(NP.env, THEMES.medieval.env);
  const shed = measure(c => envShed(c, 10, 40, 60, 32), [0]).cols;
  assert.ok(shed.has(NPC.snowL) && shed.has(P.barn) && shed.has(P.dark), 'snow on the roof, brick chimneys with dark flues');
  // The icicles are drawn last, so the wall and the loft don't cover them.
  const last = [];
  const c = { fillStyle: '', globalAlpha: 1, setTransform() {}, save() {}, restore() {}, translate() {}, scale() {}, fillRect() { last.push(c.fillStyle); } };
  envShed(c, 10, 40, 60, 32);
  assert.equal(last.at(-1), NPC.iceL, 'icicles from the ridge, over the slope');
  const keep = measure(c => envKeep(c, 100, 30, 32, '#38c848', 0), [0]).cols;
  assert.ok(keep.has(P.barnD) && keep.has('#f07020') && keep.has(P.lamp), "the capital's chimney stack: brick courses, a lit hearth");
  const sign = measure(c => envSign(c, 5, 30, null, 'deploy'), [0]).cols;
  assert.ok(sign.has(NPC.red) && sign.has(NPC.snowL) && sign.has(NPC.green), 'a candy-cane post, snow on the board, holly');
});
