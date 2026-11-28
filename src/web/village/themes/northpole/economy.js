/* ---------- The North Pole's economy buildings (#598) ----------
 * The almanac and counting-house slots (themes/registry.js documents each),
 * and the coins: the reindeer paddock, a row of carrots for each day's
 * landed work; Mrs. Claus's kitchen, a gingerbread cottage under a snowy
 * gable, its cookie ledger; and a house's token use as a stack of cookies.
 * The context barrels and the dry well are Medieval's. */
import { P } from '../../palette.js';
import { px } from '../../art2x.js';
import { ALMANAC_BAR_X, ALMANAC_UNIT } from '../../almanactally.js';
import { coinStack } from '../medieval/economy.js';
import { NPC } from './colours.js';

export const NORTHPOLE_ECONOMY = {
  almanac: {
    look: { name: 'Reindeer paddock', rim: P.wood, rimL: P.woodL, head: P.woodD, row: NPC.snowS, alt: NPC.packed, now: NPC.snowL, grid: null, bar: NPC.carrot, barL: NPC.green },
    // Snow along the paddock's top rail.
    head(d, W) { px(d, 2, 1, W - 4, 1, NPC.snowL); },
    // A carrot per landed issue: an orange root under a green top.
    bar(d, look, ry, bar) {
      const x0 = ALMANAC_BAR_X;
      for (let x = 0; x < bar; x += ALMANAC_UNIT) {
        px(d, x0 + x, ry + 1, 1, 1, look.barL); px(d, x0 + x + 1, ry, 1, 2, look.barL);
        px(d, x0 + x, ry + 2, Math.min(2, bar - x), 2, look.bar); px(d, x0 + x, ry + 4, 1, 1, look.bar);
      }
    },
  },
  counting: {
    look: { name: "Mrs. Claus's kitchen", wall: '#c88048', wallD: '#8a5028', roof: NPC.red, roofD: NPC.redD, trim: P.white, glass: P.lamp, coin: '#e0b070', board: '#3a2418', bar: NPC.snowL, door: NPC.greenD },
    // A gable, outlined, its top rows under snow.
    roof(d, k) {
      for (let r = 0; r < 8; r++) { px(d, 22 - 3 * r, r * 2, 4 + 6 * r, 2, P.o); px(d, 23 - 3 * r, r * 2, 2 + 6 * r, 2, r < 3 ? NPC.snowL : r < 6 ? k.roof : k.roofD); }
      px(d, 0, 16, 48, 2, P.o);
    },
    // Icing piped along the walls in scallops.
    trim(d, k) { for (const y of [24, 30]) for (let x = 3; x < 45; x += 4) { px(d, x, y, 3, 1, k.trim); px(d, x + 1, y + 1, 1, 1, k.trim); } },
  },
  // A cookie, edge-on: a baked rim under a golden face.
  coins(d, n, s) { coinStack(d, n, s, '#8a5028', '#e0b070'); },
};
