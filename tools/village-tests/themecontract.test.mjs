// The theme slot contract (#603, #605): outside themes/, no village module
// compares theme identities, reads `state.T.robots`, or imports a theme's
// folder. A feature asks the theme for a slot (`state.T.<slot>`,
// themes/registry.js) and the theme decides how it looks.
//   node --test tools/village-tests/themecontract.test.mjs
// Also run by `cargo test village_node_tests`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { VILLAGE, villageScripts, themeFolders } from './modules.mjs';

const ids = themeFolders().map(t => t.id);
/* What each theme folder's index.js exports (MEDIEVAL, MODERN, FUTURE, ...). */
const names = ids.flatMap(id => {
  const src = fs.readFileSync(new URL(`themes/${id}/index.js`, VILLAGE), 'utf8');
  return [...src.matchAll(/^export const ([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
});
const alt = xs => xs.map(x => x.replace(/[$]/g, '\\$')).join('|');
const CMP = '[!=]==?';

/* The rules, each a pattern and what it means. Every theme folder counts,
 * so a theme added under themes/ is covered with no edit here. */
export const RULES = [
  { why: 'compares a theme object', re: new RegExp(`${CMP}\\s*(?:${alt(names)})\\b|\\b(?:${alt(names)})\\s*${CMP}`) },
  { why: "compares a theme's id or style", re: new RegExp(`\\b(?:id|style|themeName)\\s*${CMP}\\s*['"\`]|['"\`](?:${alt(ids)})['"\`]\\s*${CMP}\\s*[\\w$.]*\\b(?:id|style|themeName)\\b`) },
  { why: 'reads state.T.robots (the people slot replaced it, #607)', re: /\bT\.robots\b/ },
  { why: "imports a theme's folder (only themes/registry.js and themes/season.js are shared)", re: /\bfrom\s+['"](?:\.\.?\/)+themes\/(?!(?:registry|season)\.js['"])|\bimport\s*\(\s*['"](?:\.\.?\/)+themes\/(?!(?:registry|season)\.js['"])/ },
];

/* Each line of `src` that breaks a rule, as "file:line: why". */
export function breaches(file, src) {
  return src.split('\n').flatMap((line, i) => RULES.filter(r => r.re.test(line)).map(r => `${file}:${i + 1}: ${r.why}: ${line.trim()}`));
}

test('the checker sees every theme folder', () => {
  for (const id of ['medieval', 'modern', 'future']) assert.ok(ids.includes(id), id);
  for (const n of ['MEDIEVAL', 'MODERN', 'FUTURE']) assert.ok(names.includes(n), n);
});

test('the checker catches each way of naming a theme', () => {
  const bad = [
    'if (state.T === MEDIEVAL) draw();',
    'const lit = MODERN !== theme;',
    'return theme == FUTURE ? a : b;',
    "if (state.T.id === 'future') robots();",
    "const m = 'modern' === state.T.id;",
    "if (T.style !== 'medieval') return;",
    'if (state.T.robots) robot(c, x, y);',
    "import { MEDIEVAL } from './themes/medieval/index.js';",
    "import { cornice } from '../themes/modern/economy.js';",
    "const t = await import('./themes/future/index.js');",
  ];
  for (const line of bad) assert.equal(breaches('x.js', line).length, 1, line);
  const fine = [
    "import { THEMES } from './themes/registry.js';",
    "import { chooseTheme, dayOf } from './themes/season.js';",
    'export const otherTheme = () => THEMES[state.T.pair] || THEMES.medieval;',
    "let themeName = 'medieval';",
    "if (label === 'future') park();",
    'state.T.people.draw(c, x, y);',
    "const MEDIEVAL_ROW = 3;",
  ];
  for (const line of fine) assert.deepEqual(breaches('x.js', line), [], line);
});

test('no module outside themes/ compares theme identities, reads state.T.robots or imports a theme', () => {
  const found = villageScripts()
    .filter(f => !f.startsWith('themes/'))
    .flatMap(f => breaches(f, fs.readFileSync(new URL(f, VILLAGE), 'utf8')));
  assert.deepEqual(found, [], `ask the theme for a slot instead (themes/registry.js):\n${found.join('\n')}`);
});
