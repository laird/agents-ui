// The tally sign's figures and the list behind them (src/web/village/tallywords.js):
//   node --test tools/village-tests/tallywords.test.mjs
// Also run by `cargo test village_node_tests`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TALLY_SIGN, countText, labelText, lastWords, listRows, rowFacts, talliesOf, tallyLine, tallySignFit, tallyWords } from '../../src/web/village/tallywords.js';

const v = { tallies: [{ id: 'runs', label: 'runs', count: 12, list_url: '/api/runs' }, { id: 'waiting', label: 'waiting', count: 3 }] };

test('the sign reads two figures, each a line sized for its letters', () => {
  const fit = tallySignFit(v);
  assert.deepEqual(fit.lines, ['RUNS 12', 'WAITIN 3']);
  // 8 characters at 4 each, less the last gap, plus the padding; two lines at 6 each, less the last gap, plus padding and posts.
  assert.deepEqual([fit.w, fit.board, fit.h], [8 * 4 - 1 + 2 * TALLY_SIGN.padX, 2 * 6 - 1 + 2 * TALLY_SIGN.padY, 2 * 6 - 1 + 2 * TALLY_SIGN.padY + TALLY_SIGN.post]);
  assert.equal(fit.tallies[0].list_url, '/api/runs');
  assert.equal(fit.tallies[1].list_url, null);
  assert.equal(tallySignFit({}), null);
  assert.equal(tallySignFit({ tallies: [] }), null);
});

test('figures are whole and never negative; big ones are thousands; labels are capitals the font has', () => {
  assert.deepEqual(talliesOf({ tallies: [{ id: 'a', count: -2 }, { id: 'b', count: '7.9' }, { label: 'c' }, null] }).map(t => [t.id, t.label, t.count]), [['a', 'a', 0], ['b', 'b', 7], ['c', 'c', 0]]);
  assert.equal(talliesOf({ tallies: Array.from({ length: 12 }, (_, k) => ({ id: String(k) })) }).length, TALLY_SIGN.lines);
  assert.equal(countText(9999), '9999');
  assert.equal(countText(12345), '12K');
  assert.equal(labelText('engines!'), 'ENGINE');
  assert.equal(labelText(' ok '), 'OK');
  assert.equal(tallyLine({ label: 'open', count: 0 }), 'OPEN 0');
  assert.equal(tallyWords({ label: 'runs', count: 12 }), '12 runs');
});

test('a fetched list becomes rows with id, name, state, phase, last activity and url', () => {
  const rows = listRows({ rows: [
    { id: 7, name: 'Seven', state: 'running', phase: 'build', last_activity: '2026-01-01T00:00:00Z', url: 'https://x/7' },
    { number: 8, title: 'Eight', status: 'waiting', stage: 'review', updated_at: 'yesterday' },
    'junk', null] });
  assert.deepEqual(rows, [
    { id: '7', name: 'Seven', state: 'running', phase: 'build', last: '2026-01-01T00:00:00Z', url: 'https://x/7' },
    { id: '8', name: 'Eight', state: 'waiting', phase: 'review', last: 'yesterday', url: null }]);
  assert.equal(listRows([{ id: 'a' }]).length, 1);
  assert.deepEqual(listRows({ nope: 1 }), []);
  assert.deepEqual(listRows('no'), []);
  const now = Date.parse('2026-01-01T00:05:00Z');
  assert.equal(lastWords('2026-01-01T00:00:00Z', now), '5 min ago');
  assert.equal(lastWords('2026-01-01T00:05:00Z', now), 'just now');
  assert.equal(lastWords('yesterday', now), 'yesterday');
  assert.equal(lastWords('', now), '');
  assert.deepEqual(rowFacts(rows[0], now), ['running', 'build', '5 min ago']);
  assert.deepEqual(rowFacts({ state: '', phase: 'x', last: '' }, now), ['x']);
});
