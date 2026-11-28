/* ---------- The Medieval theme's economy buildings (#608) ----------
 * The slots the almanac, the counting house, the coins, the context barrels
 * and the dry well draw with (themes/registry.js documents each): an almanac
 * field of crops, a stone counting house, a stack of gold coins, a wooden
 * barrel and a dry well. Moved here, unchanged, from almanac.js,
 * countinghouse.js, coins.js, barrels.js and well.js. As the root theme it
 * has every slot. */
import { P, R } from '../../palette.js';
import { px } from '../../art2x.js';
import { ALMANAC_BAR_X, ALMANAC_UNIT } from '../../almanactally.js';

/* A stack of `n` coins edge-on, each a `rim` under a lit `face`, leaning a
 * little as a hand-made stack does (the Future's chips are stacked the same way). */
export function coinStack(d, n, s, rim, face) {
  for (let k = 0; k < n; k++) {
    const y0 = s.base - (k + 1) * s.rows, wob = k % 2;
    R(d, wob, y0, s.w - 1, s.rows, rim);
    R(d, wob + 1, y0, s.w - 3, 1, face);
  }
}

const WELL_ROOF = '#c04830', WELL_ROOF_D = '#802818';

export const MEDIEVAL_ECONOMY = {
  almanac: {
    look: { name: 'Almanac field', rim: P.wood, rimL: P.woodL, head: P.woodD, row: '#704c28', alt: '#62421f', now: '#8c6234', grid: null, bar: P.gold, barL: P.leafL },
    head() {},
    // A crop per landed issue: a golden head on a green stalk.
    bar(d, look, ry, bar) {
      const x0 = ALMANAC_BAR_X;
      for (let x = 0; x < bar; x += ALMANAC_UNIT) {
        const w = Math.min(2, bar - x);
        px(d, x0 + x + 1, ry + 3, 1, 2, P.leaf); px(d, x0 + x + 2, ry + 3, 1, 1, look.barL);
        px(d, x0 + x, ry + 1, w, 2, look.bar);
      }
    },
  },
  counting: {
    look: { name: 'Counting house', wall: P.stoneL, wallD: P.stone, roof: P.slate, roofD: P.slateD, trim: P.woodD, glass: P.lamp, coin: P.gold, board: '#2c3a30', bar: P.parch, door: P.woodD },
    // A gable, outlined.
    roof(d, k) {
      for (let r = 0; r < 8; r++) { px(d, 22 - 3 * r, r * 2, 4 + 6 * r, 2, P.o); px(d, 23 - 3 * r, r * 2, 2 + 6 * r, 2, r < 6 ? k.roof : k.roofD); }
      px(d, 0, 16, 48, 2, P.o);
    },
    // Beams across the walls.
    trim(d, k) { px(d, 3, 24, 42, 1, k.trim); px(d, 3, 30, 42, 1, k.trim); },
  },
  // A gold coin, edge-on: a dark rim under a bright face.
  coins(d, n, s) { coinStack(d, n, s, '#8a5a10', '#f0c020'); },
  // A wooden barrel, bellied: the level showing through its staves, two iron hoops.
  barrel(d, level, s) {
    R(d, 1, 0, 6, s.h, P.o); R(d, 0, 2, s.w, 12, P.o);
    R(d, 2, 1, 4, 14, P.wood); R(d, 1, 2, 6, 12, P.wood);
    R(d, 1, 2, 1, 12, P.woodD); R(d, 6, 2, 1, 12, P.woodD); R(d, 4, 2, 1, 12, P.woodD);
    level();
    [3, 11].forEach(hy => { R(d, 0, hy, 2, 2, P.stoneD); R(d, 6, hy, 2, 2, P.stoneD); R(d, 0, hy, 2, 1, P.stone); R(d, 6, hy, 2, 1, P.stone); });
    R(d, 2, 1, 4, 1, P.woodL);
  },
  well(d) {
    // A red gabled roof.
    px(d, 4, 0, 4, 1, P.o); px(d, 2, 1, 8, 1, P.o); px(d, 0, 2, 12, 2, P.o);
    px(d, 4, 1, 4, 1, WELL_ROOF); px(d, 1, 2, 10, 1, WELL_ROOF); px(d, 1, 3, 10, 1, WELL_ROOF_D);
    // Its posts, the rope, and the bucket hauled up empty.
    px(d, 1, 4, 2, 6, P.o); px(d, 9, 4, 2, 6, P.o); px(d, 1, 4, 1, 6, P.wood); px(d, 9, 4, 1, 6, P.wood);
    px(d, 6, 4, 1, 2, P.woodL); px(d, 4, 6, 4, 3, P.o); px(d, 5, 6, 2, 2, P.wood);
    // The stone ring, its mouth dark and dry.
    px(d, 0, 9, 12, 7, P.o); px(d, 1, 10, 10, 5, P.stone); px(d, 1, 10, 10, 1, P.stoneL);
    px(d, 2, 10, 8, 2, '#1a1410');
    [[3, 13], [7, 13], [5, 14], [9, 14]].forEach(([bx, by]) => px(d, bx, by, 1, 1, P.stoneD));
  },
};
