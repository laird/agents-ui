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
 * so a theme added under themes/ is covered with no edit here. Each is
 * matched against the whole file, so an expression split over lines counts. */
const THEME = `(?:${alt(names)})\\b|THEMES\\s*(?:\\.\\s*(?:${alt(ids)})\\b|\\[)`;
const WHO = '\\b(?:T|theme)\\s*\\.\\s*(?:id|style|name)\\b|\\bthemeName\\b';
export const RULES = [
  { why: 'compares a theme object', re: new RegExp(`${CMP}\\s*(?:${THEME})|(?:\\b(?:${alt(names)})\\b|THEMES\\s*(?:\\.\\s*(?:${alt(ids)})\\b|\\[[^\\]]*\\]))\\s*${CMP}`) },
  { why: "compares a theme's id, style or name", re: new RegExp(`(?:${WHO})\\s*${CMP}|${CMP}\\s*[\\w$.]*(?:${WHO})|switch\\s*\\(\\s*[\\w$.]*(?:${WHO})`) },
  { why: 'reads state.T.robots (the people slot replaced it, #607)', re: /\bT\s*(?:\.\s*robots\b|\[\s*['"`]robots['"`])|\{[^}]*\brobots\b[^}]*\}\s*=\s*[\w$.]*\bT\b/ },
  { why: "imports a theme's folder (only themes/registry.js and themes/season.js are shared)", re: /\b(?:from|import)\s*\(?\s*['"](?:\.\.?\/)+themes\/(?!(?:registry|season)\.js['"])/ },
];

/* Each place in `src` that breaks a rule, as "file:line: why: text". */
export function breaches(file, src) {
  return RULES.flatMap(r => [...src.matchAll(new RegExp(r.re.source, 'g'))].map(m => {
    const line = src.slice(0, m.index).split('\n').length;
    return `${file}:${line}: ${r.why}: ${src.split('\n')[line - 1].trim()}`;
  }));
}

test('the checker sees every theme folder', () => {
  assert.ok(ids.length >= 3, `themes: ${ids}`);
  // Each folder's theme is an exported name the checker looks for.
  for (const id of ids) assert.ok(names.includes(id.toUpperCase()), `themes/${id}/index.js exports ${id.toUpperCase()}`);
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
    "import './themes/northpole/index.js';",
    "export { FUTURE } from './themes/future/index.js';",
    'const lit = state.T === THEMES.future;',
    "if (THEMES['modern'] !== T) return;",
    "if (state.T.id\n    === 'future') robots();",
    "if (state.T.name === 'Modern') return;",
    'switch (state.T.id) { default: }',
    "if (state.T['robots']) robot();",
    'const { robots } = state.T;',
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
    "if (row.id === 'x') pick(row);",
    'state.T = THEMES[themeName];',
    "const T = THEMES[state.T.pair] || THEMES.medieval;",
  ];
  for (const line of fine) assert.deepEqual(breaches('x.js', line), [], line);
});

test('no module outside themes/ compares theme identities, reads state.T.robots or imports a theme', () => {
  const found = villageScripts()
    .filter(f => !f.startsWith('themes/'))
    .flatMap(f => breaches(f, fs.readFileSync(new URL(f, VILLAGE), 'utf8')));
  assert.deepEqual(found, [], `ask the theme for a slot instead (themes/registry.js):\n${found.join('\n')}`);
});
