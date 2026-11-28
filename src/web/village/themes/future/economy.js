/* ---------- The Future theme's economy buildings (#608) ----------
 * The slots the almanac, the counting house, the coins, the context barrels
 * and the dry well draw with (themes/registry.js documents each): a
 * holo-graph, a credit vault, a stack of credit chips, a battery and a dry
 * pump. Moved here, unchanged, from almanac.js, countinghouse.js, coins.js,
 * barrels.js and well.js. */
import { F, P, R } from '../../palette.js';
import { px } from '../../art2x.js';
import { ALMANAC_BAR_X, ALMANAC_HEAD, ALMANAC_UNIT } from '../../almanactally.js';
import { coinStack } from '../medieval/economy.js';
import { columns, cornice, pump } from '../modern/economy.js';

export const FUTURE_ECONOMY = {
  almanac: {
    look: { name: 'Holo-graph', rim: '#1a2a50', rimL: '#40e0f0', head: '#101830', row: '#0c1428', alt: '#101a34', now: '#14284a', grid: 'rgba(64,224,240,.18)', bar: '#40e0f0', barL: 'rgba(64,224,240,.35)' },
    // A lit line under the head.
    head(d, W, look) { px(d, 2, ALMANAC_HEAD - 2, W - 4, 1, look.rimL); },
    // A holo bar in segments, with a glow over it.
    bar(d, look, ry, bar) {
      const x0 = ALMANAC_BAR_X;
      px(d, x0, ry, bar, 1, look.barL);
      for (let x = 0; x < bar; x += ALMANAC_UNIT) px(d, x0 + x, ry + 1, Math.min(3, bar - x), 4, look.bar);
    },
  },
  counting: {
    look: { name: 'Credit vault', wall: '#262b4c', wallD: '#161a34', roof: '#3a4070', roofD: '#20244a', trim: F.cyan, glass: F.magenta, coin: F.cyan, board: '#10122a', bar: F.cyan, door: '#0a0c1e' },
    roof: cornice,
    trim: columns,
  },
  // A credit chip: dark rim, a cyan core lit along its top.
  coins(d, n, s) { coinStack(d, n, s, P.o, '#40e0f0'); },
  // A battery: a cap on top, cells lit from the bottom, a glint down its side.
  barrel(d, level, s) {
    R(d, 2, -2, 4, 2, P.o); R(d, 3, -1, 2, 1, '#40e0f0');
    R(d, 0, 0, s.w, s.h, P.o); R(d, 1, 1, 6, 14, '#262b4c'); R(d, 1, 1, 1, 14, '#3a4070');
    level();
    // A dim line between cells, as on a battery's charge meter.
    for (let k = 5; k < 14; k += 3) R(d, 2, k, 4, 1, 'rgba(18,14,42,.35)');
  },
  well(d) { pump(d, '#262b4c', '#40e0f0'); },
};
