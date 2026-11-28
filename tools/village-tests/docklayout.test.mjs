// Where the chat and detail panels go (src/web/village/docklayout.js, #595):
//   node --test tools/village-tests/docklayout.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dockLayout, isPhone, keyboardUp, KEYBOARD_MIN, MAP_MIN, STRIP_H } from '../../src/web/village/docklayout.js';

const ASPECT = 180 / 320; // a 320×180 scene

test('a desktop keeps the floating window, no taller than half the window', () => {
  assert.deepEqual(dockLayout({ width: 1440, height: 900, open: true }), { mode: 'float', panelMax: 450 });
  assert.equal(isPhone(1440, 900), false);
  assert.equal(isPhone(768, 1024), false, 'a tablet held upright floats too');
});

test('a phone with nothing open is the page as it was', () => {
  assert.deepEqual(dockLayout({ width: 390, height: 844, open: false }), { mode: 'page' });
});

test('390×844, a panel open: the map takes what it can fill, the panel the rest', () => {
  const L = dockLayout({ width: 390, height: 844, vvHeight: 844, open: true, chrome: 110, aspect: ASPECT, pad: 28 });
  assert.equal(L.mode, 'dock');
  assert.equal(L.keyboard, false);
  assert.equal(L.top, 0);
  assert.equal(L.height, 844);
  assert.equal(L.map, Math.ceil(390 * ASPECT) + 28); // 248: the whole map at the screen's width
  assert.equal(L.dock, 844 - 110 - L.map);
  assert.ok(L.dock > L.map, 'the panel gets most of a tall phone');
});

test('390×844 with a 336px keyboard: the map is a strip, the panel sits above the keyboard', () => {
  const vvHeight = 844 - 336;
  assert.equal(keyboardUp(844, vvHeight, true), true);
  // iOS scrolls the visual viewport down the page as the input is focused.
  const L = dockLayout({ width: 390, height: 844, vvHeight, vvTop: 120, open: true, keyboard: true, chrome: 110, aspect: ASPECT });
  assert.deepEqual(L, { mode: 'dock', top: 120, height: 508, map: STRIP_H, dock: 508 - STRIP_H, keyboard: true, chrome: 0 });
  assert.equal(L.top + L.height, 120 + vvHeight, 'the bottom edge is the keyboard\'s top');
});

test('844×390 landscape: a phone on its side docks too, the map at most half the room', () => {
  assert.equal(isPhone(844, 390), true);
  const L = dockLayout({ width: 844, height: 390, open: true, chrome: 60, aspect: ASPECT, pad: 28 });
  assert.equal(L.mode, 'dock');
  assert.equal(L.map, Math.floor((390 - 60) / 2));
  assert.equal(L.dock, 390 - 60 - L.map);
  // The keyboard leaves little: the strip shrinks to keep the panel usable.
  const K = dockLayout({ width: 844, height: 390, vvHeight: 190, open: true, keyboard: true });
  assert.equal(K.map, Math.floor(190 * 0.3));
  assert.equal(K.dock, 190 - K.map);
});

test('the map never shrinks below MAP_MIN while the room allows it', () => {
  const L = dockLayout({ width: 390, height: 844, vvHeight: 300, open: true, chrome: 110, aspect: 0.05 });
  assert.equal(L.map, MAP_MIN);
  assert.equal(L.dock, 300 - 110 - MAP_MIN);
});

test('the keyboard is up only while typing and the viewport is well short', () => {
  assert.equal(keyboardUp(844, 508, false), false, 'not typing: the browser\'s own bars, not a keyboard');
  assert.equal(keyboardUp(844, 844 - KEYBOARD_MIN + 1, true), false, 'a toolbar appearing is not a keyboard');
  assert.equal(keyboardUp(844, 844 - KEYBOARD_MIN, true), true);
});
