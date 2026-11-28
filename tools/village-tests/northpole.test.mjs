// The North Pole theme, part 1 (src/web/village/themes/northpole/, #597):
// it registers, keeps every slot, draws its snow, ice and pines, and its
// weather (snowfall, an aurora when green, a blizzard when red).
//   node --test tools/village-tests/northpole.test.mjs
// Also run by `cargo test village_node_tests`. Drawing at 2× is
// scenepixels.test.mjs's, which paints every theme.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VILLAGE } from './modules.mjs';

globalThis.window ??= {};
performance.now = () => 0;

const { DETAIL, prepare } = await import(new URL('detail.js', VILLAGE));
const { state } = await import(new URL('state.js', VILLAGE));
const { THEMES, themeList } = await import(new URL('themes/registry.js', VILLAGE));
for (const id of ['medieval', 'modern', 'future', 'northpole']) await import(new URL(`themes/${id}/index.js`, VILLAGE));
const { snow } = await import(new URL('weatherart.js', VILLAGE));
const { fogWash } = await import(new URL('featureart.js', VILLAGE));
const NP = THEMES.northpole;

/* Every fillRect, with its colour and the transform it was drawn under. */
function record() {
  let m = [1, 0, 0, 1, 0, 0];
  const stack = [], out = [];
  const c = {
    fillStyle: '#000', globalAlpha: 1, imageSmoothingEnabled: true,
    setTransform(a, b, cc, d, e, f) { m = [a, b, cc, d, e, f]; },
    save() { stack.push([...m]); }, restore() { m = stack.pop(); },
    translate(x, y) { m = [m[0], m[1], m[2], m[3], m[4] + m[0] * x, m[5] + m[3] * y]; },
    scale(sx, sy) { m = [m[0] * sx, m[1], m[2], m[3] * sy, m[4], m[5]]; },
    fillRect(x, y, w, h) { out.push([c.fillStyle, x, y, w, h, ...m]); },
    out,
  };
  prepare(c, DETAIL);
  return c;
}
const draw = (fn, reduce = false) => { state.T = NP; state.reduce = reduce; const c = record(); fn(c); state.reduce = false; return c.out; };
/* The scene-pixel box a drawing covers: every rect mapped back through its transform. */
const box = out => out.reduce((b, [, x, y, w, h, a, , , d, e, f]) => ({
  x0: Math.min(b.x0, (e + a * x) / DETAIL), y0: Math.min(b.y0, (f + d * y) / DETAIL),
  x1: Math.max(b.x1, (e + a * (x + w)) / DETAIL), y1: Math.max(b.y1, (f + d * (y + h)) / DETAIL),
}), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });

test('North Pole registers after Future, extends Medieval, and keeps every slot', () => {
  assert.equal(NP.name, 'North Pole');
  assert.equal(NP.extends, 'medieval');
  assert.deepEqual(themeList().map(t => t.id).slice(0, 4), ['medieval', 'modern', 'future', 'northpole']);
  for (const slot of Object.keys(THEMES.medieval)) assert.ok(slot in NP, `no ${slot}`);
  assert.deepEqual(Object.keys(NP.labels).sort(), Object.keys(THEMES.medieval.labels).sort());
  assert.equal(NP.labels.hall, "Santa's Workshop");
  assert.equal(NP.labels.board, "Santa's List");
  // Until #600 draws its own, the people are the village's (the port is #599's: northpoleport.test.mjs).
  for (const slot of ['people']) assert.equal(NP[slot], THEMES.medieval[slot], slot);
  for (const slot of ['ground', 'road', 'yard', 'channel', 'tree', 'decor', 'border', 'hall', 'B', 'board', 'dock', 'gatehouse', 'destination']) assert.notEqual(NP[slot], THEMES.medieval[slot], slot);
});

test('its scenery stays in the box Medieval\'s fills', () => {
  const inside = (out, x0, y0, w, h, why) => {
    assert.ok(out.length > 5, `${why}: nothing drawn`);
    const b = box(out);
    assert.ok(b.x0 >= x0 && b.y0 >= y0 && b.x1 <= x0 + w && b.y1 <= y0 + h, `${why}: ${JSON.stringify(b)}`);
  };
  inside(draw(c => NP.ground(c, 10, 20, 40, 30)), 10, 20, 40, 30, 'ground');
  inside(draw(c => NP.road(c, 10, 20, 40, 6)), 10, 20, 40, 6, 'road across');
  inside(draw(c => NP.road(c, 10, 20, 6, 40)), 10, 20, 6, 40, 'road down');
  inside(draw(c => NP.yard(c, 10, 20, 48, 9)), 10, 20, 48, 9, 'yard');
  for (const t of [0, 5000, 33333]) {
    inside(draw(c => NP.channel(c, 0, 0, 320, 14, t, 0.6, 'sea')), 0, 0, 320, 14, `sea at ${t}`);
    inside(draw(c => NP.channel(c, 0, 0, 320, 11, t, 1)), 0, 0, 320, 11, `top river at ${t}`);
    inside(draw(c => NP.channel(c, 40, 60, 200, 14, t, 0.6)), 40, 60, 200, 14, `canal at ${t}`);
    inside(draw(c => NP.channel(c, 40, 60, 8, 50, t, 1)), 40, 60, 8, 50, `river at ${t}`);
  }
  for (let k = 0; k < 7; k++) inside(draw(c => NP.decor(c, 30, 30, k, 0)), 30, 30, 8, 7.5, `decor ${k}`);
  inside(draw(c => NP.tree(c, 30, 30)), 30, 30, 12, 13, 'tree');
});

test('the sea the caller names is open water with ice drifting; the river and canal are frozen', () => {
  const sea = draw(c => NP.channel(c, 0, 0, 320, 14, 0, 0.6, 'sea'));
  assert.ok(sea.some(([col]) => col === '#1c4a78'), 'the sea is open water');
  assert.ok(sea.some(([col]) => col === '#f8f8f8'), 'with ice on it');
  assert.notDeepEqual(sea, draw(c => NP.channel(c, 0, 0, 320, 14, 9000, 0.6, 'sea')), 'the ice drifts');
  // The village's top river (W×11), its canal ((W-roadX+16)×14) and the valley's legs: ice.
  for (const [w, h] of [[320, 11], [200, 14], [8, 50]]) {
    const ice = draw(c => NP.channel(c, 0, 0, w, h, 0, 1));
    assert.ok(!ice.some(([col]) => col === '#1c4a78') && ice.some(([col]) => col === '#a8d4ee'), `${w}×${h} is frozen`);
  }
});

test('a skater glides along the canal, and holds still with motion reduced', () => {
  // The skater's red hat, on a canal whose spot hashes to one.
  const hat = out => out.filter(([col, , , w, h]) => col === '#d02c2c' && w === 2 && h === 2);
  const spots = [...Array(40).keys()].map(k => [k * 13, 60 + k]);
  const skated = spots.filter(([x, y]) => hat(draw(c => NP.channel(c, x, y, 200, 14, 0, 0.6))).length);
  assert.ok(skated.length > 5 && skated.length < spots.length, `${skated.length} of ${spots.length} canals have a skater`);
  const [x, y] = skated[0], at = (t, reduce) => hat(draw(c => NP.channel(c, x, y, 200, 14, t, 0.6), reduce));
  assert.notDeepEqual(at(0), at(2000), 'gliding');
  assert.deepEqual(at(0, true), at(2000, true), 'still');
});

test('reduced motion: the sea, the skaters, the lights and the snow hold still', () => {
  const still = (fn, why) => assert.deepEqual(draw(c => fn(c, 0), true), draw(c => fn(c, 7777), true), why);
  still((c, t) => NP.channel(c, 0, 0, 320, 14, t, 0.6, 'sea'), 'sea');
  still((c, t) => NP.channel(c, 0, 0, 200, 14, t, 0.6), 'skating');
  still((c, t) => { performance.now = () => t; NP.tree(c, 30, 30); }, 'fairy lights');
  still((c, t) => snow(c, 0, 0, 100, 60, 30, '#fff', t, 3), 'snow');
  still((c, t) => NP.weather.sky(c, 320, 180, t, 'clear', { state: 'green' }), 'aurora');
  performance.now = () => 0;
});

test('the weather: snowfall always, an aurora when green, a blizzard when red', () => {
  const wx = NP.weather;
  assert.equal(wx.style, 'blizzard');
  const green = draw(c => wx.sky(c, 320, 180, 0, 'clear', { state: 'green' }));
  const none = draw(c => wx.sky(c, 320, 180, 0, 'clear', null));
  assert.ok(none.length > 20, 'gentle snowfall over the map whatever the build');
  assert.ok(green.length > none.length + 100 && green.some(([col]) => String(col).startsWith('rgba(80,240,160')), 'an aurora when green');
  assert.equal(draw(c => wx.sky(c, 320, 180, 0, 'storm', { state: 'red' })).length, 0, 'the blizzard brings its own snow');
});

test('snow falls, blown by the wind, and stays in its box', () => {
  const at = t => draw(c => snow(c, 20, 30, 100, 60, 40, '#fff', t, 3));
  assert.notDeepEqual(at(0), at(500));
  for (const t of [0, 500, 12345]) {
    const b = box(at(t));
    // A star's arms reach half a scene pixel past its centre.
    assert.ok(b.x0 >= 19.5 && b.x1 <= 120.5 && b.y0 >= 29.5 && b.y1 <= 90.5, JSON.stringify(b));
  }
});

test('fog is each theme\'s own slot, a freezing mist at the North Pole', () => {
  assert.equal(fogWash(NP), 'rgba(214,232,248,0.06)');
  assert.equal(fogWash(THEMES.medieval), 'rgba(206,210,230,0.06)');
  assert.equal(fogWash(THEMES.modern), 'rgba(170,176,196,0.06)');
  assert.equal(fogWash(THEMES.future), 'rgba(60,52,110,0.06)');
});
