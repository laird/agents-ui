// The village sign (src/web/village/signboard.js, namesign.js, #602), under node:
//   node --test tools/village-tests/signboard.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPage } from './modules.mjs';

const V = new URL('../../src/web/village/', import.meta.url);
const { NAME_SIGN, nameSignBand, nameSignFit, signLetters, textW, wrapName, letterSign } = await import(new URL('signboard.js', V));

/* The letters a fit shows, separators and all, in reading order. */
const shown = fit => fit.lines.join('').replace(/ /g, '');

test('a short name is lettered big on one line', () => {
  const fit = nameSignFit('agents-ui', 96);
  assert.equal(fit.k, 2);
  assert.deepEqual(fit.lines, ['AGENTS-UI']);
  assert.ok(fit.w <= 96, `${fit.w} wide`);
  assert.equal(fit.w, textW(fit.lines, 2) + 2 * NAME_SIGN.padX);
  assert.equal(fit.h, fit.board + NAME_SIGN.post);
});

test('a longer name wraps onto two lines, still big', () => {
  const fit = nameSignFit('modelrouter-176', 96);
  assert.equal(fit.k, 2);
  assert.deepEqual(fit.lines, ['MODELROUTER', '-176']); // 11 cells fit in 96
  assert.ok(fit.w <= 96);
});

test('a 40-character name shrinks and wraps, and nothing is cut', () => {
  const name = 'modelrouter-176-experimental-platform-xy';
  assert.equal(name.length, 40);
  for (const maxW of [96, 80, 61, 40]) {
    const fit = nameSignFit(name, maxW);
    assert.equal(fit.k, 1, `at ${maxW}`);
    assert.ok(fit.w <= maxW, `${fit.w} wide in ${maxW}`);
    assert.equal(shown(fit), name.toUpperCase(), `at ${maxW}: ${fit.lines.join('|')}`);
  }
});

test('a word longer than a line breaks mid-word, keeping every letter', () => {
  assert.deepEqual(wrapName('ABCDEFGHIJ', 4), ['ABCD', 'EFGH', 'IJ']);
  assert.deepEqual(wrapName('AB-CD-EF', 6), ['AB-CD-', 'EF']);
});

test('the sign letters capitals, and blanks what the font cannot draw', () => {
  assert.equal(signLetters('my_repo.js/v2'), 'MY_REPO.JS/V2');
  assert.equal(signLetters('a+b ä'), 'A+B  ');
  assert.equal(nameSignFit('', 96), null);
  assert.equal(nameSignFit(undefined, 96), null);
});

test('a village with no name takes no band; one with a name moves the houses down', () => {
  assert.deepEqual(nameSignBand('', 105), { fit: null, band: 0 });
  const { fit, band } = nameSignBand('agents-ui', 105);
  assert.equal(band, fit.h + NAME_SIGN.below);
});

test('letterSign centres each line on the board', () => {
  const runs = [];
  const g = { set fillStyle(v) {}, fillRect: (x, y, w, h) => runs.push([x, y, w, h]) };
  const fit = { k: 1, lines: ['I'] };
  letterSign(g, fit, 20, 0, 'ink');
  const xs = runs.map(r => r[0]), right = Math.max(...runs.map(r => r[0] + r[2]));
  assert.equal(Math.min(...xs), (20 - 6) >> 1);
  assert.equal(right, ((20 - 6) >> 1) + 6);
});

// The page: every theme has a sign, and it draws within its box.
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
await loadPage();
const { THEMES } = await import(new URL('themes/registry.js', V));
const { HITS } = await import(new URL('registry.js', V));
const { layout } = await import(new URL('layout.js', V));

test('every theme draws its own village sign', () => {
  const names = Object.keys(THEMES);
  assert.ok(names.length >= 3, names.join());
  const fit = nameSignFit('modelrouter-176', 96);
  for (const name of names) {
    assert.equal(typeof THEMES[name].villageSign, 'function', `${name} has no villageSign`);
    let m = [1, 0, 0, 1, 0, 0];
    const stack = [], cells = [];
    const c = {
      set fillStyle(v) {}, save() { stack.push([...m]); }, restore() { m = stack.pop(); },
      translate(x, y) { m = [m[0], 0, 0, m[3], m[4] + m[0] * x, m[5] + m[3] * y]; },
      scale(sx, sy) { m = [m[0] * sx, 0, 0, m[3] * sy, m[4], m[5]]; },
      fillRect(x, y, w, h) { cells.push([m[4] + m[0] * x, m[5] + m[3] * y, m[4] + m[0] * (x + w), m[5] + m[3] * (y + h)]); },
    };
    THEMES[name].villageSign(c, 10, 20, fit);
    assert.ok(cells.length > 50, `${name} draws (${cells.length} runs)`);
    for (const [x0, y0, x1, y1] of cells) {
      assert.ok(x0 >= 10 && y0 >= 20 && x1 <= 10 + fit.w + 1e-9 && y1 <= 20 + fit.h + 1e-9, `${name}: [${x0}, ${y0}, ${x1}, ${y1}] outside the sign`);
    }
  }
});

test('a click on the sign opens the village dialog: repo, swarm and stops', () => {
  const v = {
    project: 'agents-ui', houses: [{ status: 'working' }, { status: 'working' }, { status: 'idle' }],
    backlog: [{ number: 1, url: 'https://github.com/laird/agents-ui/issues/1' }], board: [], manager: { links: [] },
    pipeline: { integration: 'master', stops: [{ name: 'master-green' }, { name: 'deploy' }] },
  };
  const d = HITS.namesign.dialog({ kind: 'namesign' }, { v }, THEMES.medieval);
  assert.equal(d.title, 'agents-ui');
  assert.equal(d.line, 'github.com/laird/agents-ui');
  assert.ok(d.meta.includes('Swarm: 3 workers · 2 working, 1 idle'), d.meta.join(' / '));
  assert.ok(d.meta.includes('Stops: master-green → deploy'));
  assert.deepEqual(d.links, [{ label: 'Repository on GitHub', url: 'https://github.com/laird/agents-ui' }]);
});

test('the layout puts the sign under the road, clear of the houses and the road down', () => {
  const house = { id: 'wt-1', status: 'idle', crew: [] };
  for (const n of [1, 2, 6]) {
    const v = { project: 'modelrouter-176-experimental-platform-xy', houses: Array.from({ length: n }, () => house),
      backlog: [], board: [], features: [], pipeline: { stops: [], gates: [] }, manager: house };
    const L = layout(v), s = L.sign;
    assert.ok(s, 'a sign');
    assert.ok(NAME_SIGN.x + s.w <= L.roadX - 3, `${n} houses: sign ends at ${NAME_SIGN.x + s.w}, road at ${L.roadX}`);
    assert.ok(NAME_SIGN.y + s.h <= L.top - 8, `${n} houses: sign ends at y ${NAME_SIGN.y + s.h}, houses' roofs at ${L.top - 8}`);
    const bare = layout({ ...v, project: '' });
    assert.equal(bare.sign, null);
    assert.equal(bare.top, 60);
  }
});
