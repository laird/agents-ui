// A house's flags, in words and in their places (src/web/village/flagwords.js):
//   node --test tools/village-tests/flagwords.test.mjs
// Also run by `cargo test village_node_tests`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLAG, FLAG_FONT, flagColumns, flagColour, flagLayout, flagLine, flagState, flagLetters, flagWords, flagsOf, flagInk } from '../../src/web/village/flagwords.js';

const flags = n => Array.from({ length: n }, (_, k) => ({ id: `f${k}`, label: `F${k}`, color: '#40b8e8', state: k % 3 === 0 ? 'running' : k % 3 === 1 ? 'waiting' : 'still' }));
const POLE = 52; // a house's lot, in detail pixels

test('sixteen flags fit a house in two columns of eight, every one inside its bounds and labelled', () => {
  const lay = flagLayout(flags(16), POLE, 10, 20);
  assert.deepEqual([lay.cols, lay.rows, lay.more, lay.flags.length], [2, 8, 0, 16]);
  // Inside the pole's box: 38 wide (a pole, two cloths and a gap), the lot tall.
  assert.equal(lay.w, FLAG.pole + 2 * FLAG.w + FLAG.gap);
  lay.flags.forEach(f => {
    assert.ok(f.x >= 10 + FLAG.pole && f.x + f.w <= 10 + lay.w, `flag ${f.k} inside across`);
    assert.ok(f.y >= 20 && f.y + f.h <= 20 + POLE, `flag ${f.k} inside down`);
    assert.ok(f.text.length > 0 && f.text.length <= FLAG.chars, `flag ${f.k} labelled`);
  });
  // No two overlap.
  lay.flags.forEach(a => lay.flags.forEach(b => {
    if (a.k === b.k) return;
    assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `flags ${a.k} and ${b.k} apart`);
  }));
  // The first column fills first, top down.
  assert.deepEqual(lay.flags.slice(0, 8).map(f => f.col), Array(8).fill(0));
  assert.deepEqual(lay.flags.slice(8).map(f => f.row), [0, 1, 2, 3, 4, 5, 6, 7]);
});

test('one column where the pole is tall enough, a badge for what two cannot hold', () => {
  assert.deepEqual(flagColumns(16, 100), { per: 16, cols: 1, rows: 16, shown: 16, more: 0 });
  assert.deepEqual(flagColumns(3, POLE), { per: 8, cols: 1, rows: 3, shown: 3, more: 0 });
  assert.deepEqual(flagColumns(9, POLE), { per: 8, cols: 2, rows: 5, shown: 9, more: 0 });
  assert.deepEqual(flagColumns(20, POLE), { per: 8, cols: 2, rows: 8, shown: 16, more: 4 });
  assert.equal(flagLayout(flags(20), POLE).more, 4);
  assert.equal(flagLayout([], POLE).flags.length, 0);
});

test('a label is four capitals the font has, from the label or the id', () => {
  assert.equal(flagLetters({ id: 'market', label: 'Market' }), 'MARK');
  assert.equal(flagLetters({ id: 'ops-2' }), 'OPS-');
  assert.equal(flagLetters({ id: 'x', label: ' qa ' }), 'QA');
  assert.equal(flagLetters({ id: 'é!' }), '');
  Object.values(FLAG_FONT).forEach(rows => assert.match(rows, /^[01]{15}$/));
  assert.equal(Object.keys(FLAG_FONT).length, 26 + 10 + 5);
});

test('states, colours and ink', () => {
  assert.equal(flagState({ state: 'running' }), 'running');
  assert.equal(flagState({ state: 'WAITING' }), 'waiting');
  assert.equal(flagState({ state: 'blocked' }), 'waiting');
  assert.equal(flagState({ state: 'still' }), 'still');
  assert.equal(flagState({}), 'still');
  assert.equal(flagColour({ color: '#ABC' }), '#abc');
  assert.equal(flagColour({ color: 'red' }, 1), flagColour({}, 1));
  assert.notEqual(flagColour({}, 0), flagColour({}, 1));
  assert.equal(flagInk('#f8f8f8'), '#202030');
  assert.equal(flagInk('#202030'), '#f8f8f8');
  assert.equal(flagLine({ state: 'waiting' }), 'Waiting on a person');
});

test('the house dialog counts them', () => {
  assert.equal(flagWords({}), null);
  assert.equal(flagWords({ flags: [] }), null);
  assert.equal(flagWords({ flags: flags(5) }), 'Flags: 5 · 2 running · 2 waiting');
  assert.equal(flagWords({ flags: [{ id: 'a' }] }), 'Flags: 1');
  assert.deepEqual(flagsOf({ flags: [null, { id: 'a' }, {}] }).length, 1);
});
