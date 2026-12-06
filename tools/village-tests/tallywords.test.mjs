// A report's tallies, in words and geometry (src/web/village/tallywords.js, #626):
//   node --test tools/village-tests/tallywords.test.mjs
// Also run by `cargo test village_node_tests`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ROWS_CAP, TALLY_SIGN, countText, tallyRowCount, emptyWords, lineRects, lineText, tallyRowWords, tallyUrl, tallyLines, tallyRows, tallySignFit,
} from '../../src/web/village/tallywords.js';

const tallies = [
  { id: 'open', label: 'Open runs', count: 12, list_url: '/x/open' },
  { id: 'failed', label: 'Failed', count: 3, list_url: 'https://agentex.local/failed' },
  { id: '', label: 'no id', count: 9 },
  { id: 'evil', label: 'Evil', count: 1, list_url: 'javascript:alert(1)' },
];

test('a line per tally with an id, its label in capitals and its count', () => {
  const lines = tallyLines(tallies);
  assert.deepEqual(lines.map(l => [l.id, l.label, l.count, l.listUrl]), [
    ['open', 'OPEN RUNS', '12', '/x/open'],
    ['failed', 'FAILED', '3', 'https://agentex.local/failed'],
    ['evil', 'EVIL', '1', null],
  ]);
  assert.deepEqual(tallyLines(undefined), []);
  assert.deepEqual(tallyLines([null, {}]), []);
});

test('past the sign\'s lines, the last one counts the rest and opens nothing', () => {
  const many = Array.from({ length: 8 }, (_, i) => ({ id: `t${i}`, label: `T${i}`, count: i }));
  const lines = tallyLines(many);
  assert.equal(lines.length, TALLY_SIGN.max);
  assert.deepEqual([lines.at(-1).label, lines.at(-1).more, lines.at(-1).listUrl], ['+4', true, null]);
});

test('a count stays short on the sign', () => {
  assert.equal(countText(7), '7');
  assert.equal(countText(-2), '0');
  assert.equal(countText('x'), '0');
  assert.equal(countText(123456), '9999+');
});

test('a line cuts its label to fit and right-aligns its count', () => {
  assert.equal(lineText({ label: 'OPEN RUNS', count: '12' }, 12), 'OPEN RUNS 12');
  assert.equal(lineText({ label: 'OPEN RUNS', count: '12' }, 8), 'OPEN  12');
  assert.equal(lineText({ label: 'QA', count: '3' }, 6), 'QA   3');
  assert.equal(lineText({ label: '+4', more: true }, 6), '+4');
});

test('the sign fits its room, or is left off when there is none', () => {
  const fit = tallySignFit(tallies, 100, 140, 57);
  assert.equal(fit.x, 100);
  assert.equal(fit.y, 57);
  assert.equal(fit.lines.length, 3);
  assert.ok(fit.x + fit.w <= 140, 'no wider than its room');
  assert.ok(fit.lines.every(l => l.text.length === fit.chars));
  assert.equal(fit.h, fit.board + TALLY_SIGN.post);
  assert.equal(tallySignFit([], 100, 140, 57), null);
  assert.equal(tallySignFit(tallies, 100, 104, 57), null, 'too narrow for three characters');
});

test('each line is its own click target, inside the board, none overlapping', () => {
  const fit = tallySignFit(tallies, 100, 140, 57), rects = lineRects(fit);
  assert.equal(rects.length, 3);
  rects.forEach((r, i) => {
    assert.ok(r.y >= fit.y && r.y + r.h <= fit.y + fit.board + 0.5, `line ${i} inside the board`);
    if (i) assert.ok(rects[i - 1].y + rects[i - 1].h <= r.y, `line ${i} below the one before`);
  });
  assert.deepEqual(lineRects(null), []);
});

test('only http(s) links and paths on this server are opened', () => {
  assert.equal(tallyUrl('https://x/y'), 'https://x/y');
  assert.equal(tallyUrl('/api/list'), '/api/list');
  assert.equal(tallyUrl('//evil.example/x'), null);
  assert.equal(tallyUrl('/\\evil.example/x'), null, 'a backslash reads as a slash');
  assert.equal(tallyUrl('javascript:alert(1)'), null);
  assert.equal(tallyUrl('data:text/html,hi'), null);
  assert.equal(tallyUrl(undefined), null);
});

test('rows come as a list, or under rows or items; links only when safe', () => {
  const rows = tallyRows([{ id: 42, name: 'checkout', state: 'running', phase: 'review', last_activity: '5m ago', url: 'https://x/42' }, { id: 'a', url: 'javascript:x' }, null]);
  assert.deepEqual(rows, [
    { id: '42', name: 'checkout', state: 'running', phase: 'review', last: '5m ago', url: 'https://x/42' },
    { id: 'a', name: '', state: '', phase: '', last: '', url: null },
  ]);
  assert.equal(tallyRows({ rows: [{ id: 1 }] }).length, 1);
  assert.equal(tallyRows({ items: [{ id: 1 }, { id: 2 }] }).length, 2);
  assert.equal(tallyRows({ nope: [] }), null);
  assert.equal(tallyRows('text'), null);
  assert.equal(tallyRows(Array.from({ length: 80 }, (_, i) => ({ id: i }))).length, ROWS_CAP);
  // The total counts real rows only, from the field the rows came from.
  assert.equal(tallyRowCount([{ id: 1 }, null, 'x', { id: 2 }]), 2);
  assert.equal(tallyRowCount({ rows: 'x', items: [{ id: 1 }] }), 1);
  assert.equal(tallyRowCount('text'), 0);
});

test('a row reads as its fields, an issue number with its hash', () => {
  assert.equal(tallyRowWords({ id: '42', name: 'checkout', state: 'running', phase: 'review', last: '5m ago' }), '#42 · checkout · running · review · 5m ago');
  assert.equal(tallyRowWords({ id: 'wf-1', name: 'deploy' }), 'wf-1 · deploy');
  assert.equal(tallyRowWords({}), '(no details)');
});

test('the dialog says why there is nothing to list', () => {
  assert.match(emptyWords('error'), /CORS/);
  assert.match(emptyWords('bad'), /JSON list/);
  assert.equal(emptyWords('empty', 0), 'The list is empty.');
  assert.equal(emptyWords('more', 80), `Showing ${ROWS_CAP} of 80.`);
});

test("the band under the sign clears a waiting house's alarm", () => {
  // alarms.js: ALARM.h 19, drawn 2 above the house; the sign stands 3 above the band (layout.js).
  const alarmReach = 19 + 2, signAboveBand = 3;
  assert.ok(TALLY_SIGN.below + signAboveBand >= alarmReach);
});
