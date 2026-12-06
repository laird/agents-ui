// A workstream's flags, in words and geometry (src/web/village/flagwords.js, #624):
//   node --test tools/village-tests/flagwords.test.mjs
// Also run by `cargo test village_node_tests`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FLAG, FLAG_DEFAULT, FLAG_MAX, FONT3, flagColor, flagSlots, flagState, flagLetters, flagWave, houseFlags, inkFor, poleLength,
} from '../../src/web/village/flagwords.js';

test('the font writes every digit and capital in 3x5', () => {
  for (const ch of '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ+') {
    assert.ok(FONT3[ch], ch);
    assert.equal(FONT3[ch].length, 5, ch);
    FONT3[ch].forEach(row => assert.match(row, /^[#.]{3}$/, ch));
  }
});

test('a flag says four characters of its label, in capitals', () => {
  assert.equal(flagLetters({ label: 'build' }), 'BUIL');
  assert.equal(flagLetters({ label: 'qa' }), 'QA');
  assert.equal(flagLetters({ label: 'e2e-tests' }), 'E2ET', 'characters the font has no glyph for are skipped');
  assert.equal(flagLetters({ id: 'ci', label: '' }), 'CI', 'no label: its id');
  assert.equal(flagLetters({ label: '!!' }), '');
  assert.equal(flagLetters(null), '');
});

test('states take their own words and the agent-state words', () => {
  assert.equal(flagState('running'), 'running');
  assert.equal(flagState('Working'), 'running');
  assert.equal(flagState('waiting'), 'waiting');
  assert.equal(flagState('blocked'), 'waiting');
  assert.equal(flagState('still'), 'still');
  assert.equal(flagState('idle'), 'still');
  assert.equal(flagState(undefined), 'still', 'still is the default');
});

test('a colour is a hex the adapter gave, or parchment; the ink contrasts with it', () => {
  assert.equal(flagColor('#3878E0'), '#3878e0');
  assert.equal(flagColor('#fa0'), '#fa0');
  assert.equal(flagColor('red'), FLAG_DEFAULT);
  assert.equal(flagColor('#12345'), FLAG_DEFAULT);
  assert.equal(flagColor(undefined), FLAG_DEFAULT);
  assert.equal(inkFor('#ffffff'), '#202030');
  assert.equal(inkFor('#000'), '#f8f8f0');
  assert.equal(inkFor('#202080'), '#f8f8f0');
  assert.equal(inkFor('nonsense'), '#202030', 'parchment takes dark ink');
});

test('a house flies its flags cleaned, leaving off one with nothing to write', () => {
  const flags = houseFlags({ flags: [
    { id: 'ci', label: 'build', color: '#3878e0', state: 'running' },
    { id: '', label: '??' },
    { id: 'rv', label: 'review', state: 'blocked' },
  ] });
  assert.deepEqual(flags.map(f => [f.id, f.text, f.state]), [['ci', 'BUIL', 'running'], ['rv', 'REVI', 'waiting']]);
  assert.deepEqual(houseFlags({}), []);
  assert.deepEqual(houseFlags(null), []);
});

const overlaps = (a, b) => a.x < b.x + FLAG.w && b.x < a.x + FLAG.w && a.y < b.y + FLAG.h && b.y < a.y + FLAG.h;
const noneOverlap = boxes => boxes.forEach((a, i) => boxes.slice(i + 1).forEach(b => assert.ok(!overlaps(a, b), JSON.stringify([a, b]))));

test('eight fit a column, sixteen stand in two, and none overlap', () => {
  const eight = flagSlots(8);
  assert.equal(eight.cols, 1);
  assert.equal(eight.slots.length, 8);
  assert.ok(eight.slots.every(s => s.col === 0));
  noneOverlap(eight.slots);
  const sixteen = flagSlots(16);
  assert.equal(sixteen.cols, 2);
  assert.equal(sixteen.slots.length, 16);
  assert.equal(sixteen.more, 0);
  assert.equal(sixteen.badge, null);
  noneOverlap(sixteen.slots);
  assert.equal(flagSlots(9).cols, 2);
  assert.equal(flagSlots(0).cols, 0);
});

test('past sixteen the last slot is a "+N" badge counting the rest', () => {
  const many = flagSlots(40);
  assert.equal(many.slots.length, FLAG_MAX - 1);
  assert.equal(many.more, 40 - (FLAG_MAX - 1));
  assert.deepEqual([many.badge.col, many.badge.row], [1, FLAG.perCol - 1]);
  noneOverlap([...many.slots, many.badge]);
  assert.equal(flagSlots(17).more, 2);
});

test('every flag stays on its pole and inside its lot', () => {
  for (const n of [1, 8, 16, 40]) {
    const { slots, badge } = flagSlots(n), len = poleLength(n);
    for (const s of [...slots, ...(badge ? [badge] : [])]) {
      assert.ok(s.y + 2 + FLAG.h + 1 <= len, `flag ${s.row} of ${n} hangs past the pole's foot`);
      // A lot is 18 scene pixels wide: 36 detail pixels, one to the pole's left.
      assert.ok(s.x + FLAG.w <= 38, `flag ${s.col} of ${n} sticks out of its lot`);
    }
  }
  assert.equal(poleLength(0), 0);
});

test('a running flag flutters; waiting and still ones do not', () => {
  assert.equal(flagWave('running', 0), 0);
  assert.equal(flagWave('running', 300), 1);
  assert.equal(flagWave('running', 600), 0);
  assert.equal(flagWave('waiting', 300), 0);
  assert.equal(flagWave('still', 300), 0);
});
