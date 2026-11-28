/* Seasonal themes (#604), DOM-free: which theme the page opens in on a day.
 *
 * A theme with `season: { from: 'MM-DD', to: 'MM-DD' }` is the default from
 * `from` to `to`, both days included; a window whose `to` comes before its
 * `from` (12-01 to 01-06) runs over New Year. The viewer's own pick wins,
 * and is remembered with the day it was made: a pick made during this run
 * of a window keeps the page in the viewer's theme for the rest of it, and a
 * pick from before the window opened gives way to the seasonal theme.
 *
 * `today` is always passed in, as 'YYYY-MM-DD' or a Date read in local time,
 * and never read from the clock here (CLAUDE.md), so the tests pin it.
 * tools/village-tests/season.test.mjs. */
import { THEMES, themeList } from './registry.js';

const twoDigits = n => String(n).padStart(2, '0');

/* 'YYYY-MM-DD' for a Date (local time) or such a string. */
export const dayOf = today =>
  today instanceof Date ? `${today.getFullYear()}-${twoDigits(today.getMonth() + 1)}-${twoDigits(today.getDate())}` : String(today);

/* The run of `season` that contains `today`, as { start, end } days, or null. */
export function seasonRun(season, today) {
  if (!season || !/^\d\d-\d\d$/.test(season.from || '') || !/^\d\d-\d\d$/.test(season.to || '')) return null;
  const day = dayOf(today), year = Number(day.slice(0, 4)), md = day.slice(5);
  const { from, to } = season;
  let start, end;
  if (from <= to) {
    if (md < from || md > to) return null;
    start = `${year}-${from}`; end = `${year}-${to}`;
  } else if (md >= from) {
    start = `${year}-${from}`; end = `${year + 1}-${to}`;
  } else if (md <= to) {
    start = `${year - 1}-${from}`; end = `${year}-${to}`;
  } else return null;
  return { start, end };
}

export const inSeason = (season, today) => seasonRun(season, today) !== null;

/* The id of the theme whose season contains `today` (the first in picker
 * order, if windows overlap), or null. */
export function seasonalTheme(themes, today) {
  return themeList(themes).find(t => inSeason(t.season, today))?.id ?? null;
}

/* The theme the page opens in: the URL's ?theme=, else the season's theme
 * unless the viewer picked one during this run of it, else the viewer's
 * remembered pick, else `fallback`. Unknown ids are ignored. */
export function chooseTheme({ themes = THEMES, url, picked, pickedOn, today, fallback = 'medieval' } = {}) {
  // Own keys only: ?theme=constructor names no theme.
  const known = id => typeof id === 'string' && Object.hasOwn(themes, id);
  if (known(url)) return url;
  const seasonal = seasonalTheme(themes, today);
  if (seasonal) {
    const run = seasonRun(themes[seasonal].season, today);
    const pickedNow = known(picked) && pickedOn && pickedOn >= run.start && pickedOn <= dayOf(today);
    return pickedNow ? picked : seasonal;
  }
  if (known(picked)) return picked;
  return known(fallback) ? fallback : (themeList(themes)[0]?.id ?? fallback);
}
