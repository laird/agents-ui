#!/usr/bin/env node
// Check a theme folder against the village's theme contract (#606):
//   node tools/village-tests/theme-check.mjs <dir> [<dir>...]
// <dir> is a theme folder (it holds index.js), e.g. ~/.agents-ui/themes/dusk
// or tools/theme-template/dusk. It checks the metadata, that every slot
// resolves (directly or through `extends`), that the village draws at 2×,
// the status marks, a label for every place and `season`. Exits 1 on any
// problem, listing each. docs/village-themes.md says what each one means.
import { checkTheme, loadThemeFolder } from './themecheck.mjs';

const dirs = process.argv.slice(2);
if (!dirs.length) {
  console.error('usage: node tools/village-tests/theme-check.mjs <theme folder> [...]');
  process.exit(2);
}
let failed = false;
for (const dir of dirs) {
  let problems;
  try { problems = checkTheme(await loadThemeFolder(dir)); } catch (e) { problems = [`its index.js does not load: ${e.message}`]; }
  failed ||= problems.length > 0;
  console.log(problems.length ? `✗ ${dir}\n${problems.map(p => `  - ${p}`).join('\n')}` : `✓ ${dir}: conforms`);
}
process.exit(failed ? 1 : 0);
