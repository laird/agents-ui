// The North Pole theme, part 4 (src/web/village/themes/northpole/people.js,
// #600): elves for the workers and sub-agents, Santa for the manager, in
// every pose people.js acts out.
//   node --test tools/village-tests/northpolepeople.test.mjs
// Also run by `cargo test village_node_tests`. The 2× rules every theme's
// people keep are people.test.mjs's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VILLAGE } from './modules.mjs';

globalThis.window ??= {};
performance.now = () => 0;

const { DETAIL, prepare } = await import(new URL('detail.js', VILLAGE));
const { state } = await import(new URL('state.js', VILLAGE));
const { P } = await import(new URL('palette.js', VILLAGE));
const { person } = await import(new URL('people.js', VILLAGE));
const { SUB_PROPS } = await import(new URL('subprops.js', VILLAGE));
const { THEMES } = await import(new URL('themes/registry.js', VILLAGE));
for (const id of ['medieval', 'northpole']) await import(new URL(`themes/${id}/index.js`, VILLAGE));
const { NPC } = await import(new URL('themes/northpole/colours.js', VILLAGE));
const NP = THEMES.northpole;

function grid() {
  let m = [1, 0, 0, 1, 0, 0];
  const stack = [], px = new Map();
  const c = {
    fillStyle: '#000', globalAlpha: 1, imageSmoothingEnabled: true,
    setTransform(a, b, cc, d, e, f) { m = [a, b, cc, d, e, f]; },
    save() { stack.push([...m]); }, restore() { m = stack.pop(); },
    translate(x, y) { m = [m[0], m[1], m[2], m[3], m[4] + m[0] * x, m[5] + m[3] * y]; },
    scale(sx, sy) { m = [m[0] * sx, m[1], m[2], m[3] * sy, m[4], m[5]]; },
    beginPath() {}, ellipse() {}, fill() {}, arc() {}, closePath() {}, moveTo() {}, lineTo() {},
    fillRect(x, y, rw, rh) {
      const x0 = m[0] * x + m[4], y0 = m[3] * y + m[5];
      for (let yy = Math.round(y0); yy < Math.round(y0 + m[3] * rh); yy++)
        for (let xx = Math.round(x0); xx < Math.round(x0 + m[0] * rw); xx++) px.set(`${xx},${yy}`, c.fillStyle);
    },
    at: (x, y) => px.get(`${x},${y}`),
    colours: () => new Set(px.values()),
    px,
  };
  prepare(c, DETAIL);
  return c;
}
const draw = (seed, kind, opts = {}, T = NP) => { state.T = T; state.reduce = true; const c = grid(); person(c, 20, 20, seed, kind, opts); state.reduce = false; return c; };
const POSES = ['stand', 'work', 'work2', 'wave', 'wave2', 'carry', 'carrystep', 'sit'];
const SEEDS = ['agent-1', 'agent-2', 'agent-3', 'agent-4', 'agent-5', 'agent-6', 'agent-7', 'agent-8'];

test('the North Pole\'s people are its own: elves, and Santa for the manager', () => {
  assert.notEqual(NP.people, THEMES.medieval.people);
  assert.equal(NP.people.style, 'northpole');
  assert.equal(NP.people.body.length, 4);
  for (const rows of [...NP.people.body, NP.people.mayorBody]) {
    assert.equal(rows.length, 12);
    rows.forEach(r => assert.equal(r.length, 8, r));
  }
  // The Medieval theme has no manager's body of its own: its mayor is one of the villagers.
  assert.equal(THEMES.medieval.people.mayorBody, undefined);
});

test('elves are dressed in red and green, with a white-trimmed hat over a face', () => {
  const cloth = new Set();
  for (const seed of SEEDS) {
    const c = draw(seed, 'stand');
    for (const [r, g] of NP.people.dress.cloth) if (c.colours().has(r)) cloth.add(r);
    // The hat's fur trim: white across the brim row (scene row 3, detail rows 46–47).
    assert.equal(c.at(2 * 20 + 6, 2 * 23), P.white, `${seed}: the trim`);
    // Something above the brim: the hat itself.
    assert.ok([...c.px.keys()].some(k => +k.split(',')[1] < 2 * 23 && c.px.get(k) !== P.white && c.px.get(k) !== P.o), `${seed}: a hat`);
  }
  assert.ok(cloth.has(NPC.green) || cloth.has('#3aa860'), 'some elves in green');
  assert.ok(cloth.has(NPC.red) || cloth.has('#e04848'), 'some elves in red');
});

test('Santa: a red suit, a white beard below the eyes, a black belt', () => {
  const santa = draw('agent-7', 'stand', { mayor: true });
  assert.ok(santa.colours().has(NPC.red), 'red suit');
  // The beard: white at the chin (scene row 6), where an elf has its collar.
  assert.equal(santa.at(2 * 20 + 6, 2 * 26), P.white, 'beard');
  assert.equal(santa.at(2 * 20 + 6, 2 * 28 + 1), '#202030', 'belt');
  // Whichever agent is the manager, Santa looks the same.
  const a = draw('agent-2', 'stand', { mayor: true }), b = draw('agent-5', 'stand', { mayor: true });
  const body = c => [...c.px].filter(([, v]) => v !== NPC.red && v !== NPC.redD).map(([k]) => k).sort();
  assert.deepEqual(body(a), body(b), 'the same figure');
});

test('every pose draws, for elves and Santa, and differs from standing', () => {
  for (const opts of [{}, { mayor: true }]) {
    const stand = JSON.stringify([...draw('agent-3', 'stand', opts).px].sort());
    for (const kind of POSES) {
      const c = draw('agent-3', kind, opts);
      assert.ok(c.px.size > 100, `${kind} ${JSON.stringify(opts)}: drawn`);
      if (kind !== 'stand') assert.notEqual(JSON.stringify([...c.px].sort()), stand, `${kind} ${JSON.stringify(opts)}: a pose of its own`);
    }
  }
});

test('the status language is kept: waving raises a hand above the hat, at work a hammer', () => {
  const stand = draw('agent-3', 'stand'), wave = draw('agent-3', 'wave'), work = draw('agent-3', 'work');
  const top = c => Math.min(...[...c.px.keys()].map(k => +k.split(',')[1]));
  // The raised hand: new pixels beside the hat, above the brim.
  assert.ok([...wave.px.keys()].some(k => !stand.px.has(k) && +k.split(',')[1] < 2 * 23), 'a hand up high');
  assert.ok(work.colours().has(P.stone), 'the hammer\'s head');
});

test('a sub-agent elf holds its specialty\'s prop, drawn for the North Pole', () => {
  for (const name of Object.keys(SUB_PROPS)) {
    assert.ok(SUB_PROPS[name].northpole, `${name}: a North Pole prop`);
    const plain = draw('agent-3', 'stand', { sub: true, accent: '#3878c8' });
    const held = draw('agent-3', 'stand', { sub: true, accent: '#3878c8', prop: name });
    assert.ok([...held.px.keys()].some(k => +k.split(',')[0] < 2 * 20 && !plain.px.has(k)), `${name}: held at its left`);
  }
});
