/* ---------- The Modern theme's economy buildings (#608) ----------
 * The slots the almanac, the counting house, the coins, the context barrels
 * and the dry well draw with (themes/registry.js documents each): a
 * throughput chart, a bank, a parking meter, a fuel gauge and a dry pump.
 * Moved here, unchanged, from almanac.js, countinghouse.js, coins.js,
 * barrels.js and well.js. The Future draws its credit vault and pump with
 * the same shapes (cornice, columns, pump). */
import { P, R } from '../../palette.js';
import { px } from '../../art2x.js';
import { ALMANAC_BAR_X } from '../../almanactally.js';
import { MC } from './houses.js';

/* A flat cornice over the counting house's walls. */
export function cornice(d, k) {
  px(d, 2, 8, 44, 10, P.o); px(d, 3, 9, 42, 7, k.roof); px(d, 3, 15, 42, 2, k.roofD);
  px(d, 14, 2, 20, 7, P.o); px(d, 15, 3, 18, 6, k.roof);
}
/* Columns up the counting house's walls. */
export const columns = (d, k) => [6, 16, 30, 40].forEach(cx => { px(d, cx, 20, 3, 22, k.trim); px(d, cx + 2, 20, 1, 22, k.wallD); });
/* A dry pump: a body, a spout with no drip, the hose hung on its side. */
export function pump(d, body, lit) {
  px(d, 2, 1, 8, 15, P.o); px(d, 3, 2, 6, 13, body);
  px(d, 4, 3, 4, 3, P.o); px(d, 5, 4, 2, 1, lit);
  px(d, 9, 5, 3, 2, P.o); px(d, 10, 7, 1, 5, P.o);
  px(d, 1, 15, 10, 1, P.o);
}

export const MODERN_ECONOMY = {
  almanac: {
    look: { name: 'Throughput chart', rim: '#c8ccd8', rimL: '#e8eaf0', head: '#384050', row: '#f4f4f8', alt: '#eaecf2', now: '#d8e6fa', grid: '#d4d8e4', bar: '#3878d0', barL: '#68a0e8' },
    // The chart's title, three ticks across its head.
    head(d) { [6, 14, 22].forEach(tx => px(d, tx, 3, 6, 1, P.white)); },
    // A bar on the chart, lit along its top, darker at its end.
    bar(d, look, ry, bar) {
      const x0 = ALMANAC_BAR_X;
      px(d, x0, ry + 1, bar, 4, look.bar); px(d, x0, ry + 1, bar, 1, look.barL); px(d, x0 + bar - 1, ry + 1, 1, 4, '#2858a0');
    },
  },
  counting: {
    look: { name: 'Bank', wall: '#d8d4c8', wallD: '#a8a498', roof: '#808890', roofD: '#585e68', trim: '#f0ece0', glass: P.glass, coin: P.gold, board: '#1c2430', bar: '#60e080', door: P.woodD },
    roof: cornice,
    trim: columns,
  },
  // A parking meter: a post, a head whose window fills with the count.
  coins(d, n, s) {
    R(d, 2, s.base - 6, 2, 6, MC.steelD);
    R(d, 0, s.base - 6 - s.max * s.rows / 2 - 3, s.w, s.max * s.rows / 2 + 3, P.o);
    const top = s.base - 6 - s.max * s.rows / 2 - 2;
    R(d, 1, top, 4, s.max, MC.steel);
    R(d, 1, top + s.max - n, 4, n, '#f0c020');
    R(d, 1, top + s.max - n, 4, 1, 'rgba(255,255,255,.45)');
  },
  // A fuel gauge on a post: a steel frame, the level in its window, ticks up the side.
  barrel(d, level, s) {
    R(d, 0, 0, s.w, s.h, P.o); R(d, 1, 1, 6, 14, MC.steel); R(d, 2, 2, 4, 12, MC.steelD);
    R(d, 1, 1, 6, 1, P.stoneL);
    level();
    [5, 8, 11].forEach(k => R(d, 6, k, 1, 1, P.white));
  },
  well(d) { pump(d, '#a8a8b0', P.white); },
};
