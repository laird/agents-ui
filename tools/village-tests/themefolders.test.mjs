// Theme folders (#604): a theme is themes/<id>/index.js, found by the same
// rule build.rs writes themes.js by, offered in the Style picker in its
// `order`, and able to inherit what it doesn't draw (`extends`).
//   node --test tools/village-tests/themefolders.test.mjs
// Also run by `cargo test village_node_tests`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { VILLAGE, generatedThemes, pageModules, themeFolders } from './modules.mjs';

globalThis.window ??= {}; // state.js reads window.matchMedia, when there is one

const { THEMES, registerTheme, themeList } = await import(new URL('themes/registry.js', VILLAGE));
for (const f of generatedThemes()) await import(new URL(f, VILLAGE));
const builtIn = ['medieval', 'modern', 'future', 'northpole'];

test('the built-in themes are folders, listed in picker order, and main.js names none', () => {
  assert.deepEqual(generatedThemes(), builtIn.map(id => `themes/${id}/index.js`));
  assert.deepEqual(themeList().map(t => t.id).filter(id => builtIn.includes(id)), builtIn);
  const main = fs.readFileSync(new URL('main.js', VILLAGE), 'utf8');
  assert.match(main, /^import '\.\/themes\.js';$/m);
  assert.doesNotMatch(main, /medieval|modern|future|northpole/);
  assert.deepEqual(pageModules().slice(0, builtIn.length), generatedThemes());
});

test('a theme folder added under themes/ is found and offered with no other edit', async () => {
  // A copy of the village's themes/ with one more folder in it.
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `village-themes-${process.pid}-`));
  try {
    for (const id of builtIn) {
      fs.mkdirSync(path.join(root, 'themes', id), { recursive: true });
      fs.copyFileSync(new URL(`themes/${id}/index.js`, VILLAGE), path.join(root, 'themes', id, 'index.js'));
    }
    const registry = new URL('themes/registry.js', VILLAGE).href;
    fs.mkdirSync(path.join(root, 'themes', 'fixture'));
    fs.writeFileSync(path.join(root, 'themes', 'fixture', 'index.js'),
      `import { registerTheme } from '${registry}';\n` +
      `export const FIXTURE = { id: 'fixture', order: 25, name: 'Fixture', extends: 'medieval' };\n` +
      `registerTheme(FIXTURE);\n`);
    // build.rs's rule puts it between Modern (20) and Future (30)...
    assert.deepEqual(themeFolders(root).map(t => t.id), ['medieval', 'modern', 'fixture', 'future', 'northpole']);
    // ...and once loaded, the picker (data.js iterates themeList) offers it there.
    await import(pathToFileURL(path.join(root, 'themes', 'fixture', 'index.js')).href);
    assert.deepEqual(themeList().map(t => t.id), ['medieval', 'modern', 'fixture', 'future', 'northpole']);
    assert.equal(THEMES.fixture.name, 'Fixture');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    delete THEMES.fixture;
  }
});

test('a folder whose index.js gives no order is an error, not a guess', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `village-themes-${process.pid}-`));
  try {
    fs.mkdirSync(path.join(root, 'themes', 'loose'), { recursive: true });
    fs.writeFileSync(path.join(root, 'themes', 'loose', 'index.js'), "registerTheme({ id: 'loose', name: 'Loose' });\n");
    assert.throws(() => themeFolders(root), /no `order:`/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("extends: a slot the theme doesn't define is the parent's, its own wins", () => {
  try {
    const child = registerTheme({ id: 'child', order: 99, name: 'Child', extends: 'medieval', ground: 'own ground' });
    assert.equal(child, THEMES.child);
    assert.equal(child.ground, 'own ground');
    assert.equal(child.hall, THEMES.medieval.hall, 'a missing slot falls back to the parent');
    assert.deepEqual(child.labels, THEMES.medieval.labels);
    assert.ok('vessel' in child && 'ground' in child);
    assert.equal(child.name, 'Child');
    assert.equal(child.id, 'child');
    // Every slot the root has, the child has.
    for (const k of Object.keys(THEMES.medieval)) assert.notEqual(child[k], undefined, k);
  } finally {
    delete THEMES.child;
  }
});

test('extends resolves whichever theme registers first', () => {
  try {
    const kid = registerTheme({ id: 'kid', order: 98, extends: 'later' });
    assert.equal(kid.colour, undefined);
    registerTheme({ id: 'later', order: 97, colour: 'teal' });
    assert.equal(kid.colour, 'teal');
  } finally {
    delete THEMES.kid; delete THEMES.later;
  }
});

test('registerTheme refuses a theme with no id, or one that extends itself', () => {
  assert.throws(() => registerTheme({ name: 'Nameless' }), /needs an `id`/);
  assert.throws(() => registerTheme({ id: 'loop', extends: 'loop' }), /extends itself/);
  assert.equal(THEMES.loop, undefined);
});

test("a child inherits drawing slots, not which theme it is: no parent's season or name", () => {
  try {
    registerTheme({ id: 'winterish', order: 96, name: 'Winterish', season: { from: '12-01', to: '01-06' } });
    const night = registerTheme({ id: 'night', order: 95, extends: 'winterish' });
    assert.equal(night.season, undefined);
    assert.equal(night.name, undefined);
    assert.equal('season' in night, false);
  } finally {
    delete THEMES.winterish; delete THEMES.night;
  }
});

test('`order:` is read as its own key, not the tail of `border:`', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `village-themes-${process.pid}-`));
  try {
    fs.mkdirSync(path.join(root, 'themes', 'edge'), { recursive: true });
    fs.writeFileSync(path.join(root, 'themes', 'edge', 'index.js'), "registerTheme({ id: 'edge', border: 2, order: 40 });\n");
    assert.deepEqual(themeFolders(root), [{ order: 40, id: 'edge' }]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
