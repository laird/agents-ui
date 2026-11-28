// The theme slots (#603, #607): people and the houses' life ask the theme
// for its `people` and `ghost` slots, and never compare theme identities.
// A theme that leaves a slot out gets its parent's (`extends`, #604).
//   node --test tools/village-tests/themeslots.test.mjs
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
const { person } = await import(new URL('people.js', VILLAGE));
const { ghost } = await import(new URL('ghosts.js', VILLAGE));
const { THEMES, registerTheme } = await import(new URL('themes/registry.js', VILLAGE));
for (const id of ['medieval', 'modern', 'future']) await import(new URL(`themes/${id}/index.js`, VILLAGE));

/* Every fillRect, with its colour and transform: two drawings are the same
 * when these are. */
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
const drawn = (theme, draw) => { state.T = theme; state.reduce = true; const c = record(); draw(c); return c.out; };

test('every theme fills the people and ghost slots', () => {
  for (const [id, T] of Object.entries(THEMES)) {
    assert.equal(typeof T.people.style, 'string', `${id}: people.style`);
    assert.ok(typeof T.people.draw === 'function' || (T.people.body.length === 4 && T.people.dress.mayor), `${id}: people draws or has bodies and dress`);
    assert.equal(typeof T.ghost, 'function', `${id}: ghost`);
    const out = drawn(T, c => ghost(c, 10, 10, 1, 0));
    assert.ok(out.length > 20, `${id}: a ghost is drawn`);
  }
});

test('a theme that leaves out people and ghost draws its parent\'s', () => {
  try {
    const kid = registerTheme({ id: 'slotless', order: 90, name: 'Slotless', extends: 'medieval' });
    for (const kind of ['stand', 'work', 'wave', 'carry', 'sit']) {
      assert.deepEqual(drawn(kid, c => person(c, 20, 20, 'agent-7', kind, { status: 'working' })),
        drawn(THEMES.medieval, c => person(c, 20, 20, 'agent-7', kind, { status: 'working' })), kind);
    }
    assert.deepEqual(drawn(kid, c => ghost(c, 10, 10, 1, 0, kid)), drawn(THEMES.medieval, c => ghost(c, 10, 10, 1, 0, THEMES.medieval)));
    // Extending Future instead gets its robots, and their slump.
    const bot = registerTheme({ id: 'botless', order: 91, name: 'Botless', extends: 'future' });
    assert.equal(bot.people, THEMES.future.people);
    assert.ok(bot.people.everyStatus);
  } finally {
    delete THEMES.slotless; delete THEMES.botless;
  }
});

test('people.js, lifecycle.js and ghosts.js name no theme', () => {
  for (const f of ['people.js', 'lifecycle.js', 'ghosts.js']) {
    // The code, not its comments, which may well say which theme does what.
    const src = fs.readFileSync(new URL(f, VILLAGE), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(src, /\b(MEDIEVAL|MODERN|FUTURE)\b/, `${f} compares or imports a theme`);
    assert.doesNotMatch(src, /state\.T\.robots|themes\/(medieval|modern|future)\//, `${f} names a theme`);
    assert.doesNotMatch(src, /=== '(medieval|modern|future)'/, `${f} compares a theme's name`);
  }
});
