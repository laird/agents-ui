// The North Pole theme, part 5 (#601): the default theme from Dec 1 to Jan 6
// (its `season`, decided by season.js's seasonalTheme), selectable by
// ?theme=northpole at any time, and sleigh bells for its release cue.
//   node --test tools/village-tests/northpoleseason.test.mjs
// Also run by `cargo test village_node_tests`. Every day is passed in
// (CLAUDE.md): nothing here reads the clock.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VILLAGE } from './modules.mjs';

globalThis.window ??= {};
performance.now = () => 0;

const { THEMES } = await import(new URL('themes/registry.js', VILLAGE));
for (const id of ['medieval', 'modern', 'future', 'northpole']) await import(new URL(`themes/${id}/index.js`, VILLAGE));
const { chooseTheme, seasonalTheme } = await import(new URL('themes/season.js', VILLAGE));
const { CUES, CUE_SOUNDS, cueSounds } = await import(new URL('soundcues.js', VILLAGE));

test('its season is declared as metadata: Dec 1 to Jan 6', () => {
  assert.deepEqual(THEMES.northpole.season, { from: '12-01', to: '01-06' });
});

test('the North Pole is the default from Dec 1 to Jan 6, at both edges, and not outside', () => {
  const at = today => seasonalTheme(THEMES, today);
  assert.equal(at('2026-11-30'), null);
  assert.equal(at('2026-12-01'), 'northpole');
  assert.equal(at('2026-12-25'), 'northpole');
  assert.equal(at('2026-12-31'), 'northpole');
  assert.equal(at('2027-01-01'), 'northpole');
  assert.equal(at('2027-01-06'), 'northpole');
  assert.equal(at('2027-01-07'), null);
  // A local Date, late on its last day.
  assert.equal(at(new Date(2027, 0, 6, 23, 59)), 'northpole');
  // Across the year: every day of it, the window and nothing else.
  for (let d = new Date(2026, 0, 1); d.getFullYear() === 2026; d.setDate(d.getDate() + 1)) {
    const m = d.getMonth() + 1, day = d.getDate();
    const inWindow = m === 12 || (m === 1 && day <= 6);
    assert.equal(at(d), inWindow ? 'northpole' : null, d.toDateString());
  }
});

test('the page opens in it in season unless the viewer picked a theme then; ?theme=northpole picks it any day', () => {
  assert.equal(chooseTheme({ themes: THEMES, today: '2026-12-10' }), 'northpole');
  assert.equal(chooseTheme({ themes: THEMES, picked: 'modern', pickedOn: '2026-11-20', today: '2026-12-10' }), 'northpole');
  assert.equal(chooseTheme({ themes: THEMES, picked: 'modern', pickedOn: '2026-12-02', today: '2026-12-10' }), 'modern');
  assert.equal(chooseTheme({ themes: THEMES, today: '2027-01-07' }), 'medieval');
  for (const today of ['2026-03-15', '2026-07-04', '2026-12-10'])
    assert.equal(chooseTheme({ themes: THEMES, url: 'northpole', picked: 'future', pickedOn: today, today }), 'northpole', today);
  // In season, ?theme= still picks another.
  assert.equal(chooseTheme({ themes: THEMES, url: 'future', today: '2026-12-24' }), 'future');
});

test('its release cue is sleigh bells: short bright jingles, not the ship\'s horn; the rest is Medieval\'s', () => {
  const np = cueSounds('northpole'), med = CUE_SOUNDS.medieval;
  for (const cue of CUES) if (cue !== 'horn') assert.equal(np[cue], med[cue], cue);
  assert.notDeepEqual(np.horn, med.horn);
  assert.ok(np.horn.length >= 8, 'many small bells');
  for (const x of np.horn) {
    assert.ok(x.freq >= 2000, `bright: ${x.freq} Hz`);
    assert.ok(x.dur <= 0.5, `short: ${x.dur} s`);
    assert.ok(x.gain <= 0.1, `quiet: ${x.gain}`);
  }
  // Two shakes, not one long tone.
  const starts = [...new Set(np.horn.map(x => x.at))].sort((a, b) => a - b);
  assert.ok(starts.some((a, i) => i && a - starts[i - 1] > 0.2), 'a pause between shakes');
});
