// The board's blocked issues: which buttons each gets (src/web/village/blockedwords.js, #616):
//   node --test tools/village-tests/blockedwords.test.mjs
// Also run by `cargo test village_node_tests`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLOCKED_BUTTONS, blockedActions, discussTitle, reviewBlockedPrompt } from '../../src/web/village/blockedwords.js';

const note = label => ({ number: 7, title: 'x', label });

test('an issue waiting on approval gets Approve and Discuss', () => {
  assert.deepEqual(blockedActions(note('needs-approval'), true), ['approve', 'discuss']);
  assert.deepEqual(blockedActions(note('too-complex'), true), ['approve', 'discuss']);
  assert.deepEqual(blockedActions(note('future'), true), ['approve', 'discuss']);
});

test('one needing a decision or a design gets Discuss only', () => {
  assert.deepEqual(blockedActions(note('needs-design'), true), ['discuss']);
  assert.deepEqual(blockedActions(note('needs-clarification'), true), ['discuss']);
  assert.deepEqual(blockedActions(note('needs-feedback'), true), ['discuss']);
});

test('no manager, no Discuss', () => {
  assert.deepEqual(blockedActions(note('needs-approval'), false), ['approve']);
  assert.deepEqual(blockedActions(note('needs-design'), false), []);
});

test('a proposal keeps its own buttons, and an unknown label or note gets none', () => {
  assert.deepEqual(blockedActions(note('proposal'), true), []);
  assert.deepEqual(blockedActions(note('bug'), true), []);
  assert.deepEqual(blockedActions({ number: 0, label: 'needs-design' }, true), []);
  assert.deepEqual(blockedActions(null, true), []);
});

test('Discuss feeds the manager a review of that one issue', () => {
  assert.equal(reviewBlockedPrompt(616), '/autocoder:review-blocked 616');
  assert.equal(discussTitle(note('needs-design')), 'Chat · manager · review #7');
  assert.equal(BLOCKED_BUTTONS.approve, 'Approve');
  assert.equal(BLOCKED_BUTTONS.discuss, 'Discuss');
});
