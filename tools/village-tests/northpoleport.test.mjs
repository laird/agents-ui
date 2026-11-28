// The North Pole theme, part 3 (src/web/village/themes/northpole/port.js,
// #599): presents for crates, the postal sled, the Sleigh Barn and Santa's
// sleigh, which takes off on a release.
//   node --test tools/village-tests/northpoleport.test.mjs
// Also run by `cargo test village_node_tests`. Drawing at 2× is
// scenepixels.test.mjs's, and reading the number back is crates.test.mjs's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VILLAGE } from './modules.mjs';

globalThis.window ??= {};
performance.now = () => 0;

const { DETAIL, prepare } = await import(new URL('detail.js', VILLAGE));
const { state } = await import(new URL('state.js', VILLAGE));
const { KINDCOL, P, PRIOCOL } = await import(new URL('palette.js', VILLAGE));
const { inkOn, prioCells } = await import(new URL('cvdmarks.js', VILLAGE));
const { THEMES } = await import(new URL('themes/registry.js', VILLAGE));
for (const id of ['medieval', 'northpole']) await import(new URL(`themes/${id}/index.js`, VILLAGE));
const port = await import(new URL('themes/northpole/port.js', VILLAGE));
const NP = THEMES.northpole;

/* A canvas of detail pixels: fillRect lands on a grid through the transform
 * (scale and translate only, as the village uses). */
function grid() {
  let m = [1, 0, 0, 1, 0, 0];
  const stack = [], px = new Map();
  const c = {
    fillStyle: '#000', imageSmoothingEnabled: true,
    setTransform(a, b, cc, d, e, f) { m = [a, b, cc, d, e, f]; },
    save() { stack.push([...m]); }, restore() { m = stack.pop(); },
    translate(x, y) { m = [m[0], m[1], m[2], m[3], m[4] + m[0] * x, m[5] + m[3] * y]; },
    scale(sx, sy) { m = [m[0] * sx, m[1], m[2], m[3] * sy, m[4], m[5]]; },
    fillRect(x, y, rw, rh) {
      const x0 = m[0] * x + m[4], y0 = m[3] * y + m[5];
      for (let yy = Math.round(y0); yy < Math.round(y0 + m[3] * rh); yy++)
        for (let xx = Math.round(x0); xx < Math.round(x0 + m[0] * rw); xx++) px.set(`${xx},${yy}`, c.fillStyle);
    },
    at: (x, y) => px.get(`${x},${y}`),
    colours: () => new Set(px.values()),
    /* The scene-pixel box everything drawn covers. */
    box() {
      const xy = [...px.keys()].map(k => k.split(',').map(Number));
      return { x0: Math.min(...xy.map(([x]) => x)) / DETAIL, y0: Math.min(...xy.map(([, y]) => y)) / DETAIL,
        x1: (Math.max(...xy.map(([x]) => x)) + 1) / DETAIL, y1: (Math.max(...xy.map(([, y]) => y)) + 1) / DETAIL };
    },
    px,
  };
  prepare(c, DETAIL);
  return c;
}
const paint = (fn, reduce = false) => { state.T = NP; state.reduce = reduce; const c = grid(); fn(c); state.reduce = false; return c; };
const within = (b, x0, y0, x1, y1, why) =>
  assert.ok(b.x0 >= x0 && b.y0 >= y0 && b.x1 <= x1 && b.y1 <= y1, `${why}: ${JSON.stringify(b)}`);

test('the port is the North Pole\'s own: presents, the postal sled, the Sleigh Barn, a sleigh that flies', () => {
  assert.equal(NP.crate, port.npCrate);
  assert.equal(NP.supply, port.npPostSled);
  assert.equal(NP.quay, port.npBarn);
  assert.equal(NP.vessel, port.npSleigh);
  assert.equal(NP.flies, true);
  assert.equal(NP.labels.sails, 'takes off');
  assert.equal(NP.labels.quay, 'Sleigh Barn');
  // The Medieval theme has no quay of its own: ship.js draws its dock there.
  assert.equal(THEMES.medieval.quay, undefined);
  assert.equal(NP.hold.length, THEMES.medieval.hold.length, 'as many seats for cargo as the ship has');
});

test('a present\'s paper is its kind, and its number is inked to read on it', () => {
  // Crate at scene (5, 5): detail (10, 10). Paper shows at the face's corner (1, 7)'s neighbour.
  for (const [kind, col] of Object.entries(KINDCOL)) {
    const c = paint(c => NP.crate(c, 5, 5, kind, null, false, 7));
    assert.equal(c.at(11, 12), col, `${kind}: paper`);
    const ink = c.at(10 + 4, 12) === col ? c.at(10 + 5, 12) : c.at(10 + 4, 12);
    assert.equal(ink, inkOn(col), `${kind}: ink that reads on its paper`);
  }
});

test('its bow and the ribbon round its foot are the priority, patterned by level; silver when it has none', () => {
  for (const pr of Object.keys(PRIOCOL)) {
    const c = paint(c => NP.crate(c, 5, 5, 'feature', pr, false, 42));
    assert.equal(c.at(12, 11), PRIOCOL[pr], `${pr}: bow`);
    // The foot (row 8) carries cvdmarks.js's pattern for that level.
    prioCells(pr, 9).forEach((on, k) => assert.equal(c.at(11 + k, 18) === PRIOCOL[pr], !!on, `${pr}: foot cell ${k}`));
  }
  const plain = paint(c => NP.crate(c, 5, 5, 'feature', null, false, 42));
  assert.equal(plain.at(12, 11), port.SILVER);
  for (const col of Object.values(PRIOCOL)) assert.ok(!plain.colours().has(col), `no ${col} on an unprioritised present`);
});

test('finished work carries a green gift tag on the lid\'s corner', () => {
  const open = paint(c => NP.crate(c, 5, 5, 'bug', 'P1', false, 9));
  const done = paint(c => NP.crate(c, 5, 5, 'bug', 'P1', true, 9));
  assert.ok(!open.colours().has(P.seal));
  assert.ok(done.colours().has(P.seal));
  assert.equal(done.at(18, 9), P.seal, 'on the tag, above the lid');
});

test('the sleigh: on the ground its team stands, nose dark; taking off it gallops, nose lit, stardust behind', () => {
  const ground = paint(c => NP.vessel(c, 100, 60, 0, 0, 0));
  const off = paint(c => NP.vessel(c, 100, 60, 0, 0, -30));
  assert.ok(ground.colours().has('#d02c2c') && !ground.colours().has(port.NOSE_LIT), 'the red nose, unlit');
  assert.ok(off.colours().has(port.NOSE_LIT), 'lit as it takes off');
  // The lead's hooves: standing, its front pair is straight down; galloping, stretched forward.
  const hoof = (c, oy) => [...c.px].some(([k, col]) => { const [x, y] = k.split(',').map(Number); return col === P.o && y === 2 * (60 + oy) + 9 + 15 && x === 2 * 100 + 70 + 11; });
  assert.ok(hoof(ground, 0), 'standing');
  assert.ok(!hoof(off, -30), 'galloping');
  // Stardust trails behind it, left of the sleigh.
  assert.ok(off.box().x0 < 100 && ground.box().x0 >= 100, 'stardust behind');
  // The team is on the ice beside it: everything in the hull the labels keep off.
  const [hx, hy, hw, hh] = NP.hull;
  within(ground.box(), 100 + hx, 60 + hy, 100 + hx + hw, 60 + hy + hh, 'moored');
});

test('with motion reduced the sleigh holds still, even flying', () => {
  for (const oy of [0, -30]) {
    const a = paint(c => NP.vessel(c, 100, 60, 0, 0, oy), true), b = paint(c => NP.vessel(c, 100, 60, 4321, 0, oy), true);
    assert.deepEqual([...a.px], [...b.px], `oy ${oy}`);
  }
  assert.ok(paint(c => NP.vessel(c, 100, 60, 0, 0, -30), true).box().x0 >= 100, 'no stardust');
});

test('its cargo rides on the seat, clear of the team', () => {
  const [hx, , hw] = NP.hull;
  for (const [x, y] of NP.hold) {
    assert.ok(x >= hx && x + 5 <= 22, `seat ${x}: on the sleigh, not the reindeer`);
    assert.ok(y + 5 <= 3, `seat ${y}: on top of the body`);
  }
  assert.ok(NP.holdBadge[0] < hx + hw);
});

test('the postal sled stays on the top river, its presents aboard', () => {
  for (const t of [0, 600, 900]) {
    const c = paint(c => NP.supply(c, 40, t, 3));
    within(c.box(), 40, 0, 40 + 32, 11, `at ${t}`);
    assert.ok(c.colours().has(KINDCOL.workshop), 'presents on it');
  }
});

test('the Sleigh Barn\'s floor fills the quay\'s landing and no more', () => {
  const c = paint(c => NP.quay(c, 30, 40, 22));
  within(c.box(), 30, 40, 52, 47, 'barn');
  assert.ok(c.colours().has('#d02c2c'), 'red boards');
});
