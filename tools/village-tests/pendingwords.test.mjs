// A house's open requests, in words (src/web/village/pendingwords.js, #620):
//   node --test tools/village-tests/pendingwords.test.mjs
// Also run by `cargo test village_node_tests`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flagText, pendingCount, pendingLink, pendingWords } from '../../src/web/village/pendingwords.js';

const h = pending => ({ id: 'acme', pending });

test('no requests, no flag', () => {
  assert.equal(pendingCount({}), 0);
  assert.equal(pendingCount(h({ count: 0 })), 0);
  assert.equal(pendingCount(h({ count: -2 })), 0);
  assert.equal(pendingCount(null), 0);
  assert.equal(pendingWords(h({ count: 0, label: 'guidance' })), null);
  assert.equal(pendingLink(h({ count: 0, url: 'https://x' })), null);
});

test('the dialog counts them and says what they are', () => {
  assert.equal(pendingCount(h({ count: 3 })), 3);
  assert.equal(pendingWords(h({ count: 3, label: 'guidance' })), '3 open requests: guidance');
  assert.equal(pendingWords(h({ count: 1 })), '1 open request');
  assert.equal(pendingWords(h({ count: 2, label: '  ' })), '2 open requests');
});

test('the link goes where the adapter lists them', () => {
  assert.deepEqual(pendingLink(h({ count: 3, url: 'https://x/waiting?unit=acme' })), { label: 'Open requests', url: 'https://x/waiting?unit=acme' });
  assert.equal(pendingLink(h({ count: 3 })), null);
});

test('the flag keeps a big count on its cloth', () => {
  assert.equal(flagText(7), '7');
  assert.equal(flagText(99), '99');
  assert.equal(flagText(120), '99+');
});
