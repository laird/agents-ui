// Agent and helper groups, in words and colours (src/web/village/groupwords.js, #625):
//   node --test tools/village-tests/groupwords.test.mjs
// Also run by `cargo test village_node_tests`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crewCloth, groupCloth, groupHex, groupRows, subCloth } from '../../src/web/village/groupwords.js';

const house = {
  id: 'acme',
  crew: ['w1', 'w2', 'w3'],
  crew_groups: ['build', null, 'review'],
  groups: [
    { id: 'build', label: 'Build', color: '#3878E0', running: 2, waiting: 1 },
    { id: 'review', label: 'Review', color: '#fa0', running: 0, waiting: 0 },
    { id: 'odd', label: '', color: 'red', running: 1, waiting: 0 },
  ],
};

test('a colour is a #rgb or #rrggbb, or none', () => {
  assert.equal(groupHex('#3878E0'), '#3878e0');
  assert.equal(groupHex('#fa0'), '#ffaa00');
  assert.equal(groupHex('red'), null);
  assert.equal(groupHex(undefined), null);
});

test('the cloth is the colour and a darker fold of it', () => {
  assert.deepEqual(groupCloth('#ffffff'), ['#ffffff', '#b3b3b3']);
  assert.deepEqual(groupCloth('#000'), ['#000000', '#000000']);
  assert.equal(groupCloth('nonsense'), null);
});

test('each of the crew wears its group, the rest dress as usual', () => {
  assert.deepEqual(crewCloth(house, 0), groupCloth('#3878e0'));
  assert.equal(crewCloth(house, 1), null, 'not in a group');
  assert.deepEqual(crewCloth(house, 2), groupCloth('#fa0'));
  assert.equal(crewCloth(house, 5), null, 'past the list');
  assert.equal(crewCloth({ crew: ['w1'] }, 0), null, 'a house without groups');
  assert.equal(crewCloth(null, 0), null);
});

test('a helper wears its group too', () => {
  assert.deepEqual(subCloth(house, { group: 'review' }), groupCloth('#fa0'));
  assert.equal(subCloth(house, { group: 'missing' }), null);
  assert.equal(subCloth(house, {}), null);
  assert.equal(subCloth(house, { group: 'odd' }), null, 'a group with no usable colour dresses as usual');
});

test('the dialog lists each group with its running and waiting counts', () => {
  assert.deepEqual(groupRows(house), [
    { id: 'build', color: '#3878e0', words: 'Build: 2 running, 1 waiting' },
    { id: 'review', color: '#ffaa00', words: 'Review: none running' },
    { id: 'odd', color: null, words: 'odd: 1 running' },
  ]);
  assert.deepEqual(groupRows({}), []);
  assert.deepEqual(groupRows({ groups: [null, { label: 'no id' }] }), []);
});
