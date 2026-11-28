// The economy buildings' theme slots (#603, #608): the almanac, the counting
// house, the coins, the context barrels and the dry well ask the theme for
// `almanac`, `counting`, `coins`, `barrel` and `well`, and never compare
// theme identities. A theme that leaves a slot out gets its parent's
// (`extends`, #604).
//   node --test tools/village-tests/economyslots.test.mjs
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
const { almanacArt, almanacLook } = await import(new URL('almanac.js', VILLAGE));
const { countingArt, countingLook } = await import(new URL('countinghouse.js', VILLAGE));
const { coins, COIN_MAX } = await import(new URL('coins.js', VILLAGE));
const { barrel } = await import(new URL('barrels.js', VILLAGE));
const { well } = await import(new URL('well.js', VILLAGE));
const { THEMES, registerTheme } = await import(new URL('themes/registry.js', VILLAGE));
for (const id of ['medieval', 'modern', 'future']) await import(new URL(`themes/${id}/index.js`, VILLAGE));

/* Every fillRect, with its colour and transform: two drawings are the same when these are. */
function record() {
  let m = [1, 0, 0, 1, 0, 0];
  const stack = [], out = [];
  const c = {
    fillStyle: '#000', globalAlpha: 1, imageSmoothingEnabled: true,
    setTransform(a, b, cc, d, e, f) { m = [a, b, cc, d, e, f]; },
    save() { stack.push([...m]); }, restore() { m = stack.pop(); },
    translate(x, y) { m = [m[0], m[1], m[2], m[3], m[4] + m[0] * x + m[2] * y, m[5] + m[1] * x + m[3] * y]; },
    scale(sx, sy) { m = [m[0] * sx, m[1] * sx, m[2] * sy, m[3] * sy, m[4], m[5]]; },
    fillRect(...a) { out.push([c.fillStyle, c.globalAlpha, ...a, ...m]); },
    out,
  };
  prepare(c, DETAIL);
  return c;
}
const ROWS = [{ bar: 9, pips: 2, revert: true }, { bar: 4, pips: 0, today: true }];
const WEEK = [0.3, 0.6, 1].map(share => ({ share }));
/* Each of the five sprites, drawn in `theme`. */
const SPRITES = {
  almanac: T => c => almanacArt(c, 0, 0, ROWS, T, 0),
  counting: T => c => countingArt(c, 0, 0, WEEK, T),
  coins: T => c => { coins(c, 0, 0, 1, T); coins(c, 10, 0, COIN_MAX, T); },
  barrel: T => c => { barrel(c, 0, 0, 40, 0, T); barrel(c, 10, 0, 97, 0, T); },
  well: T => c => well(c, 0, 0, T),
};
const drawn = (theme, draw) => { state.T = theme; state.reduce = true; const c = record(); draw(c); return c.out; };

test('every theme fills the five economy slots, and each draws', () => {
  for (const [id, T] of Object.entries(THEMES)) {
    assert.equal(typeof T.almanac.look.name, 'string', `${id}: almanac.look`);
    assert.equal(typeof T.almanac.bar, 'function', `${id}: almanac.bar`);
    assert.equal(typeof T.almanac.head, 'function', `${id}: almanac.head`);
    assert.equal(typeof T.counting.look.door, 'string', `${id}: counting.look.door`);
    for (const f of ['roof', 'trim']) assert.equal(typeof T.counting[f], 'function', `${id}: counting.${f}`);
    for (const f of ['coins', 'barrel', 'well']) assert.equal(typeof T[f], 'function', `${id}: ${f}`);
    for (const [name, sprite] of Object.entries(SPRITES)) assert.ok(drawn(T, sprite(T)).length > 5, `${id}: ${name} is drawn`);
    assert.equal(almanacLook(T), T.almanac.look);
    assert.equal(countingLook(T), T.counting.look);
  }
});

test('each theme draws its own: no two themes draw a slot the same', () => {
  const ids = ['medieval', 'modern', 'future'];
  for (const [name, sprite] of Object.entries(SPRITES)) {
    const prints = ids.map(id => JSON.stringify(drawn(THEMES[id], sprite(THEMES[id]))));
    assert.equal(new Set(prints).size, ids.length, `${name}: the three themes differ`);
  }
});

test('a theme that leaves the economy slots out draws its parent\'s', () => {
  try {
    for (const parent of ['medieval', 'modern', 'future']) {
      const kid = registerTheme({ id: `bare-${parent}`, order: 90, name: 'Bare', extends: parent });
      for (const [name, sprite] of Object.entries(SPRITES)) {
        assert.deepEqual(drawn(kid, sprite(kid)), drawn(THEMES[parent], sprite(THEMES[parent])), `${parent} child: ${name}`);
      }
      assert.equal(almanacLook(kid).name, almanacLook(THEMES[parent]).name);
      delete THEMES[`bare-${parent}`];
    }
  } finally {
    for (const parent of ['medieval', 'modern', 'future']) delete THEMES[`bare-${parent}`];
  }
});

test('the five modules name no theme', () => {
  for (const f of ['almanac.js', 'countinghouse.js', 'coins.js', 'barrels.js', 'well.js']) {
    const src = fs.readFileSync(new URL(f, VILLAGE), 'utf8');
    assert.doesNotMatch(src, /\b(MEDIEVAL|MODERN|FUTURE)\b/, `${f} names a theme`);
    assert.doesNotMatch(src, /from '\.\/themes\//, `${f} imports a theme`);
  }
});
