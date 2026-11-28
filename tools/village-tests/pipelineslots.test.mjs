// The pipeline's and a world's theme slots (#603, #609): a feature's flag,
// the bounced crate, the environment row, the barge, the fog, the hall's
// shipped flag, a world's channel and cart, and the build's weather ask the
// theme for its slot and never compare theme identities. A theme that
// leaves a slot out gets its parent's (`extends`, #604).
//   node --test tools/village-tests/pipelineslots.test.mjs
// Also run by `cargo test village_node_tests`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { VILLAGE } from './modules.mjs';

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
performance.now = () => 0;

const { DETAIL, prepare } = await import(new URL('detail.js', VILLAGE));
const { state } = await import(new URL('state.js', VILLAGE));
const { drawBanner } = await import(new URL('bannerart.js', VILLAGE));
const { debris, reworked } = await import(new URL('bounceart.js', VILLAGE));
const { envKeep, envShed, envSign } = await import(new URL('envart.js', VILLAGE));
const { bargeArt, fogArt } = await import(new URL('featureart.js', VILLAGE));
const { THEMES, registerTheme } = await import(new URL('themes/registry.js', VILLAGE));
for (const id of ['medieval', 'modern', 'future']) await import(new URL(`themes/${id}/index.js`, VILLAGE));

/* Every fillRect, with its colour, alpha and transform. */
function record() {
  let m = [1, 0, 0, 1, 0, 0];
  const stack = [], out = [];
  const c = {
    fillStyle: '#000', globalAlpha: 1, imageSmoothingEnabled: true,
    setTransform(a, b, cc, d, e, f) { m = [a, b, cc, d, e, f]; },
    save() { stack.push([...m]); }, restore() { m = stack.pop(); },
    translate(x, y) { m = [m[0], m[1], m[2], m[3], m[4] + m[0] * x + m[2] * y, m[5] + m[1] * x + m[3] * y]; },
    scale(sx, sy) { m = [m[0] * sx, m[1] * sx, m[2] * sy, m[3] * sy, m[4], m[5]]; },
    beginPath() {}, ellipse() {}, fill() {}, arc() {}, closePath() {}, moveTo() {}, lineTo() {},
    fillRect(...a) { out.push([c.fillStyle, c.globalAlpha, ...a, ...m]); },
    out,
  };
  prepare(c, DETAIL);
  return c;
}
const drawn = (theme, draw, reduce = true) => {
  const was = [state.T, state.reduce];
  state.T = theme; state.reduce = reduce;
  try { const c = record(); draw(c); return c.out; } finally { [state.T, state.reduce] = was; }
};
const isColour = v => typeof v === 'string' && v.length > 3;

/* What each slot paints, for a theme. */
const PAINT = {
  banner: c => drawBanner(c, { x: 20, y: 20, col: '#40b8e8', f: { number: 417, stuck: [] } }, false, 0),
  rework: c => reworked(c, 10, 10, 0),
  debris: c => debris(c, { x: 5, y: 5 }, 5),
  env: c => { envShed(c, 10, 40, 60, 32); envKeep(c, 100, 30, 32, '#38c848', 0); envSign(c, 5, 30, null, 'prod'); },
  barge: c => bargeArt(c, 20, 20, '#40b8e8', 0),
  fog: c => fogArt(c, 5, 5, 30, 40, 0),
};

test('every theme fills the pipeline and world slots', () => {
  for (const [id, T] of Object.entries(THEMES)) {
    const b = T.banner;
    assert.ok(typeof b.foot === 'function' && typeof b.spec === 'function' && isColour(b.pole) && isColour(b.cap) && isColour(b.hem) && typeof b.tail === 'boolean', `${id}: banner`);
    assert.equal(typeof T.rework, 'function', `${id}: rework`);
    assert.ok(T.debris.length === 3 && T.debris.every(isColour), `${id}: debris`);
    for (const k of ['roof', 'roofD', 'roofL', 'wall', 'wallD', 'bay', 'keep', 'keepD', 'pole', 'poleL', 'knob']) assert.ok(isColour(T.env[k]), `${id}: env.${k}`);
    for (const k of ['roofArt', 'eave', 'wallArt', 'bayArt', 'keepArt', 'post', 'boardTrim', 'boardGlow']) assert.equal(typeof T.env[k], 'function', `${id}: env.${k}`);
    assert.ok(T.env.merlon.length === 2 && T.env.merlon.every(isColour), `${id}: env.merlon`);
    assert.equal(typeof T.barge, 'function', `${id}: barge`);
    assert.match(T.fog.wash, /^\d+,\d+,\d+$/, `${id}: fog.wash`);
    assert.ok(T.fog.wisp.length === 2 && T.fog.wisp.every(isColour), `${id}: fog.wisp`);
    assert.ok(T.hallPole.length === 2 && T.hallPole.every(Number.isInteger), `${id}: hallPole`);
    const w = T.world;
    assert.ok(isColour(w.stream.bed) && isColour(w.stream.edge) && typeof w.stream.marks === 'function', `${id}: world.stream`);
    assert.ok(typeof w.cart === 'function' && w.loads >= 1 && isColour(w.sluice), `${id}: world`);
    const wx = T.weather;
    for (const k of ['style', 'cloud', 'cloudD', 'rain', 'tint', 'alarm', 'words', 'drizzle']) assert.equal(typeof wx[k], 'string', `${id}: weather.${k}`);
    assert.ok(typeof wx.squall === 'function' && typeof wx.storm === 'function' && typeof wx.fall === 'function', `${id}: weather draws its squall, storm and what falls`);
    for (const [slot, paint] of Object.entries(PAINT)) assert.ok(drawn(T, paint).length > 10, `${id}: ${slot} draws`);
  }
});

test('each theme that extends none draws its own pipeline art', () => {
  for (const slot of ['banner', 'rework', 'env', 'barge', 'fog']) {
    const looks = Object.values(THEMES).filter(T => !T.extends).map(T => JSON.stringify(drawn(T, PAINT[slot])));
    assert.equal(new Set(looks).size, looks.length, `${slot}: two themes draw the same`);
  }
});

test('a storm with motion reduced never flashes', () => {
  // The lightning's flash comes 150 ms in every 5 s: at 5040 ms it would.
  const lay = { lots: [{ x: 10, y: 30 }, { x: 40, y: 30 }], hallX: 60 };
  for (const [id, T] of Object.entries(THEMES)) {
    const at = t => drawn(T, c => T.weather.storm(c, lay, 120, 80, t)).filter(r => r[0] === T.weather.flash);
    assert.deepEqual(at(5040), [], `${id}: a flash with motion reduced`);
  }
});

test('a theme that recolours its weather storms in its own colours', () => {
  const lay = { lots: [{ x: 10, y: 30 }], hallX: 60 };
  for (const T of Object.values(THEMES)) {
    const amber = { ...T.weather, alarm: '#ffa000', tint: 'rgba(255,160,0,0.2)', rain: '#ffd080' };
    const cols = drawn(T, c => { amber.storm(c, lay, 120, 80, 0); amber.squall(c, 10, 10, 40, 0); }, false).map(r => r[0]);
    for (const old of [T.weather.alarm, T.weather.tint, T.weather.rain]) assert.ok(!cols.includes(old), `${T.id}: ${old} survives the recolour`);
  }
});

test('a theme that leaves the slots out draws its parent\'s', () => {
  try {
    for (const parent of ['medieval', 'future']) {
      const kid = registerTheme({ id: `bare-${parent}`, order: 90, name: 'Bare', extends: parent });
      for (const [slot, paint] of Object.entries(PAINT)) for (const reduce of [true, false]) {
        assert.deepEqual(drawn(kid, paint, reduce), drawn(THEMES[parent], paint, reduce), `${parent}: ${slot}, reduce ${reduce}`);
      }
      for (const slot of ['hallPole', 'world', 'weather']) assert.equal(kid[slot], THEMES[parent][slot], `${parent}: ${slot}`);
      delete THEMES[kid.id];
    }
  } finally {
    delete THEMES['bare-medieval']; delete THEMES['bare-future'];
  }
});

test('the pipeline, world and weather modules name no theme', () => {
  for (const f of ['bannerart.js', 'bounceart.js', 'envart.js', 'featureart.js', 'shipped.js', 'worlds.js', 'weather.js', 'weatherart.js']) {
    // The code, not its comments, which may well say which theme does what.
    const src = fs.readFileSync(new URL(f, VILLAGE), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(src, /\b(MEDIEVAL|MODERN|FUTURE)\b/, `${f} compares or imports a theme`);
    assert.doesNotMatch(src, /themes\/(medieval|modern|future)\//, `${f} names a theme`);
    assert.doesNotMatch(src, /=== '(medieval|modern|future|storm|smog|alert)'/, `${f} compares a theme's name or weather`);
  }
});
