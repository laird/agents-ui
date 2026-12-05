// Worker groups, in words and colours (src/web/village/groupwords.js):
//   node --test tools/village-tests/groupwords.test.mjs
// Also run by `cargo test village_node_tests`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crewDress, groupShade, dressOf, groupColour, groupLegend, groupOf, groupWords, helperDress } from '../../src/web/village/groupwords.js';

const alpha = { id: 'alpha', label: 'Alpha', color: '#40b8e8' }, beta = { id: 'beta', label: 'Beta', color: '#E070D0' }, gamma = { id: 'gamma' };

test('a group keeps its id, label and colour; a colour the canvas cannot take is picked by id', () => {
  assert.deepEqual(groupOf(alpha), { id: 'alpha', label: 'Alpha', color: '#40b8e8' });
  assert.equal(groupOf(beta).color, '#e070d0');
  assert.equal(groupOf(gamma).label, 'gamma');
  assert.equal(groupColour(gamma), groupColour({ id: 'gamma', color: 'teal' }));
  assert.match(groupColour(gamma), /^#[0-9a-f]{6}$/);
  assert.equal(groupOf(null), null);
  assert.equal(groupOf({ color: '#fff' }), null);
});

test('a figure is dressed in its group colour and a darker shade', () => {
  assert.deepEqual(dressOf(alpha), { cloth: ['#40b8e8', groupShade('#40b8e8')] });
  assert.deepEqual(dressOf(null), {});
  assert.equal(groupShade('#ffffff', 0.5), '#808080');
  assert.equal(groupShade('#abc', 0), '#aabbcc');
  assert.equal(groupShade('blue'), 'blue');
  const h = { groups: [alpha, null] };
  assert.deepEqual(crewDress(h, 0), dressOf(alpha));
  assert.deepEqual(crewDress(h, 1), {});
  assert.deepEqual(crewDress({}, 0), {});
  assert.deepEqual(helperDress({ group: beta }), dressOf(beta));
  assert.deepEqual(helperDress({}), {});
});

test('the legend counts each group, running and waiting, crew under the house and helpers under their own', () => {
  const h = { status: 'working', groups: [alpha, alpha, beta],
    subagents: [{ group: alpha, status: 'blocked' }, { group: gamma, status: 'working' }, { group: beta, status: 'idle' }, { status: 'working' }] };
  assert.deepEqual(groupLegend(h).map(r => [r.id, r.running, r.waiting, r.total]), [['alpha', 2, 1, 3], ['beta', 1, 0, 2], ['gamma', 1, 0, 1]]);
  assert.deepEqual(groupWords(h), ['Group Alpha: 2 running · 1 waiting (3)', 'Group Beta: 1 running · 0 waiting (2)', 'Group gamma: 1 running · 0 waiting (1)']);
  assert.deepEqual(groupLegend({ status: 'blocked', groups: [alpha] }).map(r => [r.running, r.waiting]), [[0, 1]]);
  assert.deepEqual(groupLegend({ status: 'idle', crew: ['a'] }), []);
  assert.deepEqual(groupLegend(null), []);
});
