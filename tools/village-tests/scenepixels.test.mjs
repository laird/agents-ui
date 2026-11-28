// Nothing in the village draws in scene pixels (#466, then #470), under node:
//   node --test tools/village-tests/
// The whole village is painted, every layer main.js loads, in every theme,
// from recorded /api/village frames (tools/mock/recordings/ and the Omarchy
// widget's fixtures). A fake context follows the transform: a fillRect under
// the bare ×DETAIL transform (prepare(), detail.js) is drawn in scene pixels,
// and each one is traced to the function that drew it. There are none: the
// sprites #455 redrew, and the scenery #470 redrew (the ground, roads, water,
// trees and decoration, the lock, harbour, ship and supply boat, the
// environment row, banners, barges, fog and shadows), all draw inside
// detail(). Anything new must too: draw it at 2× with art2x.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPage } from './modules.mjs';

// A DOM where every lookup answers with something that answers again: enough
// for the modules to load. Nothing here reads it back.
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
globalThis.document = stub();
globalThis.window = stub();
globalThis.localStorage = stub();
globalThis.location = { hash: '', search: '' };
globalThis.requestAnimationFrame = () => 0;

const V = new URL('../../src/web/village/', import.meta.url);
await loadPage(); // every module main.js loads (modules.mjs)
const { THEMES } = await import(new URL('themes/registry.js', V));
// The painting and the context that notes scene pixels (paintscene.mjs).
const { paintAll, villages } = await import('./paintscene.mjs');

test('the recordings give the scene something to draw', () => {
  assert.ok(villages.length > 20, `${villages.length} villages`);
});

for (const [name, T] of Object.entries(THEMES)) {
  test(`${name}: nothing draws in scene pixels`, () => {
    const found = [...paintAll(T)].map(([who, n]) => `${who} ×${n}`);
    assert.deepEqual(found, [], 'drawn in scene pixels, not in detail(): draw it at 2×');
  });
}
