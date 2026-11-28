// Seasonal themes (src/web/village/themes/season.js, #604): which theme the
// page opens in on a given day. `today` is always passed in (CLAUDE.md), so
// nothing here reads the clock.
//   node --test tools/village-tests/season.test.mjs
// Also run by `cargo test village_node_tests`.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const V = '../../src/web/village/';
const { chooseTheme, dayOf, inSeason, seasonRun, seasonalTheme } = await import(V + 'themes/season.js');

const WINTER = { from: '12-01', to: '01-06' }; // runs over New Year
const SUMMER = { from: '06-21', to: '08-31' };
const themes = {
  medieval: { id: 'medieval', order: 10 },
  modern: { id: 'modern', order: 20 },
  winter: { id: 'winter', order: 40, season: WINTER },
  summer: { id: 'summer', order: 50, season: SUMMER },
};

test('a window is inclusive at both ends', () => {
  assert.equal(inSeason(SUMMER, '2026-06-20'), false);
  assert.equal(inSeason(SUMMER, '2026-06-21'), true);
  assert.equal(inSeason(SUMMER, '2026-08-31'), true);
  assert.equal(inSeason(SUMMER, '2026-09-01'), false);
});

test('a window that runs over New Year wraps the year', () => {
  assert.equal(inSeason(WINTER, '2026-11-30'), false);
  assert.equal(inSeason(WINTER, '2026-12-01'), true);
  assert.equal(inSeason(WINTER, '2026-12-31'), true);
  assert.equal(inSeason(WINTER, '2027-01-01'), true);
  assert.equal(inSeason(WINTER, '2027-01-06'), true);
  assert.equal(inSeason(WINTER, '2027-01-07'), false);
  assert.equal(inSeason(WINTER, '2026-07-01'), false);
  // The run a day belongs to: December's runs into next year, January's began last year.
  assert.deepEqual(seasonRun(WINTER, '2026-12-15'), { start: '2026-12-01', end: '2027-01-06' });
  assert.deepEqual(seasonRun(WINTER, '2027-01-03'), { start: '2026-12-01', end: '2027-01-06' });
});

test('a malformed or missing season is never in season', () => {
  assert.equal(inSeason(undefined, '2026-12-15'), false);
  assert.equal(inSeason({ from: '12-1', to: '01-06' }, '2026-12-15'), false);
  assert.equal(inSeason({ from: '12-01' }, '2026-12-15'), false);
});

test('a Date is read in local time', () => {
  assert.equal(dayOf(new Date(2026, 11, 1)), '2026-12-01');
  assert.equal(dayOf(new Date(2027, 0, 6, 23, 59)), '2027-01-06');
  assert.equal(inSeason(WINTER, new Date(2026, 11, 1, 0, 0)), true);
});

test('the seasonal theme is the one whose window holds the day', () => {
  assert.equal(seasonalTheme(themes, '2026-12-24'), 'winter');
  assert.equal(seasonalTheme(themes, '2026-07-04'), 'summer');
  assert.equal(seasonalTheme(themes, '2026-03-01'), null);
  // Overlapping windows: the first in picker order.
  const both = { ...themes, early: { id: 'early', order: 30, season: { from: '12-20', to: '12-26' } } };
  assert.equal(seasonalTheme(both, '2026-12-24'), 'early');
});

test("chooseTheme: the URL, then the season unless the viewer picked in it, then the viewer's pick", () => {
  const today = '2026-12-10';
  // ?theme= always wins; an unknown one is ignored.
  assert.equal(chooseTheme({ themes, url: 'modern', today }), 'modern');
  assert.equal(chooseTheme({ themes, url: 'nope', today }), 'winter');
  // No pick: the season's theme.
  assert.equal(chooseTheme({ themes, today }), 'winter');
  // A pick from before the window opened gives way to the season.
  assert.equal(chooseTheme({ themes, picked: 'modern', pickedOn: '2026-11-30', today }), 'winter');
  // A pick made in this run of the window (its first day included) stands for the rest of it.
  assert.equal(chooseTheme({ themes, picked: 'modern', pickedOn: '2026-12-01', today }), 'modern');
  assert.equal(chooseTheme({ themes, picked: 'medieval', pickedOn: '2026-12-31', today: '2027-01-06' }), 'medieval');
  // ...but not into next year's run.
  assert.equal(chooseTheme({ themes, picked: 'modern', pickedOn: '2026-12-15', today: '2027-12-02' }), 'winter');
  // A pick with no day (remembered before #604) does not hold off the season.
  assert.equal(chooseTheme({ themes, picked: 'modern', today }), 'winter');
  // Out of season: the pick, else Medieval.
  assert.equal(chooseTheme({ themes, picked: 'modern', pickedOn: '2025-01-01', today: '2026-03-01' }), 'modern');
  assert.equal(chooseTheme({ themes, picked: 'gone', today: '2026-03-01' }), 'medieval');
  assert.equal(chooseTheme({ themes, today: '2026-03-01' }), 'medieval');
});

test("an inherited property name is no theme: ?theme=constructor falls through", () => {
  assert.equal(chooseTheme({ themes, url: 'constructor', today: '2026-03-01' }), 'medieval');
  assert.equal(chooseTheme({ themes, picked: 'toString', today: '2026-03-01' }), 'medieval');
});
