// Themes from outside the repo (#606): the conformance checker
// (themecheck.mjs, run on a folder by theme-check.mjs) and the page's
// loader for --themes-dir (extthemes.js).
//   node --test tools/village-tests/themecheck.test.mjs
// Also run by `cargo test village_node_tests`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BUILT_IN, checkTheme, loadThemeFolder } from './themecheck.mjs';
import { VILLAGE, themeFolders } from './modules.mjs';

const { THEMES } = await import(new URL('themes/registry.js', VILLAGE));
const { EXT_NOTES, loadExtThemes } = await import(new URL('extthemes.js', VILLAGE));
const TEMPLATE = new URL('../theme-template/dusk/', import.meta.url);

test('every built-in theme conforms', () => {
  for (const { id } of themeFolders()) assert.deepEqual(checkTheme(id), [], id);
});

test('the template loads from outside the village, as served, and conforms', async () => {
  const id = await loadThemeFolder(TEMPLATE.pathname);
  assert.equal(id, 'dusk');
  assert.ok(!BUILT_IN.has('dusk') && THEMES.dusk.extends === 'medieval');
  assert.notEqual(THEMES.dusk.ground, THEMES.medieval.ground, 'its own ground');
  assert.equal(THEMES.dusk.hall, THEMES.medieval.hall, "the village's hall, through extends");
  assert.deepEqual(checkTheme('dusk'), []);
});

test('a theme that breaks the contract is told each way it does', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'theme-check-'));
  const bad = path.join(dir, 'broken');
  fs.mkdirSync(bad);
  fs.writeFileSync(path.join(bad, 'index.js'), `
    import { registerTheme } from '../../registry.js';
    import { B } from './houses.js';
    registerTheme({
      id: 'broken', order: 'last', extends: 'northpole', pair: 'nowhere',
      season: { from: '12-40', to: '01-02' },
      labels: { docks: 'Docks' },
      towers: 'tall',
      sounds: { bell: [{ at: 0, dur: 1, freq: 440, wave: 'sine', gain: 0.9 }] },
      ground(c, x, y, w, h) { c.fillRect(x, y, w, h); },
      B,
    });`);
  // Its own file, imported as './houses.js', resolves inside its folder.
  fs.writeFileSync(path.join(bad, 'houses.js'), 'export const B = { cottage() {} };\n');
  assert.equal(await loadThemeFolder(bad), 'broken');
  const found = checkTheme('broken').join('\n');
  for (const want of [
    'metadata: `name`', 'metadata: `order`', "`extends: 'northpole'` extends a theme itself", "`pair: 'nowhere'` names no theme",
    'season: {"from":"12-40"', 'slot `towers` is a string; it should be a array', 'labels.board is missing', 'slot `B.workshop` is missing',
    'sounds.thunder is missing', 'sounds.bell: every note needs', 'at most 0.2 (quiet)',
  ]) assert.ok(found.includes(want), `says: ${want}\n${found}`);
  // Fixed so its slots resolve, the drawing checks run: scene pixels, and a cottage with no status marks.
  Object.assign(THEMES.broken, { name: 'Broken', order: 99, extends: 'medieval', pair: undefined, season: undefined, towers: [], labels: THEMES.medieval.labels, B: { ...THEMES.medieval.B, cottage() {} } });
  delete THEMES.broken.sounds; // Medieval's, through extends
  const drawn = checkTheme('broken').join('\n');
  assert.match(drawn, /2× art: .* draws \d+ rects in scene pixels/);
  assert.match(drawn, /status: B\.cottage looks the same working as idle/);
  delete THEMES.broken;
});

/* The loader, with each theme's index.js a function that registers or throws. */
async function loadWith(files) {
  EXT_NOTES.length = 0;
  const load = async url => {
    const rel = url.slice('ext/'.length);
    if (!(rel in files)) throw new Error(`404 ${rel}`);
    const f = files[rel];
    return typeof f === 'function' ? f() : { default: f };
  };
  await loadExtThemes('ext/', load);
  return EXT_NOTES.map(n => `${n.id}: ${n.why}`);
}

test('the loader registers each outside theme, and skips one that fails with a note', async () => {
  const medieval = THEMES.medieval, warn = console.warn, warned = [];
  console.warn = m => warned.push(m);
  try {
    const notes = await loadWith({
      'list.js': ['good', 'throws', 'none', 'steal', 'noname', 'orphan', 'missing', '../x', 7],
      'good/index.js': () => { THEMES.good = { id: 'good', name: 'Good' }; },
      'throws/index.js': () => { throw new Error('boom'); },
      'none/index.js': () => { THEMES.other = { id: 'other', name: 'Other' }; },
      'steal/index.js': () => { THEMES.medieval = { id: 'medieval', name: 'Mine' }; THEMES.steal = { id: 'steal', name: 'Steal' }; },
      'noname/index.js': () => { THEMES.noname = { id: 'noname' }; },
      'orphan/index.js': () => { THEMES.orphan = { id: 'orphan', name: 'Orphan', extends: 'nope' }; },
    });
    assert.equal(THEMES.good.name, 'Good');
    assert.equal(THEMES.medieval, medieval, 'a built-in theme is never replaced');
    for (const id of ['other', 'steal', 'noname', 'orphan', 'throws', 'missing']) assert.ok(!(id in THEMES), `${id} is not left registered`);
    assert.deepEqual(notes.map(n => n.split(':')[0]), ['throws', 'none', 'steal', 'noname', 'orphan', 'missing']);
    assert.match(notes[0], /did not load \(boom\)/);
    assert.match(notes[2], /replaces the theme medieval/);
    assert.match(notes[4], /extends 'nope', which is not a theme/);
    assert.equal(warned.length, 6);
  } finally {
    console.warn = warn;
    delete THEMES.good;
  }
});

test('no list (an older server, a replay page) loads nothing and breaks nothing', async () => {
  const before = Object.keys(THEMES);
  assert.deepEqual(await loadWith({}), []);
  assert.deepEqual(await loadWith({ 'list.js': { villages: [] } }), []);
  assert.deepEqual(Object.keys(THEMES), before);
});
