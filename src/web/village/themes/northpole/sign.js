/* ---------- The North Pole village sign (#598, the slot is #602's) ----------
 * This theme's `villageSign(c, x, y, fit)` slot (namesign.js): a wooden
 * board under a cap of snow on two candy-cane posts, the project's name in
 * red, and a little plank under it reading NORTH POLE where the sign is
 * wide enough. Drawn at 2×, inside detail(). */
import { P } from '../../palette.js';
import { detail } from '../../detail.js';
import { bitmap, rounded } from '../../glyphs2x.js';
import { px } from '../../art2x.js';
import { letterSign } from '../../signboard.js';
import { NPC } from './colours.js';
import { NORTHPOLE } from './index.js';

/* A 3×5 letter for each one in NORTH POLE, a detail pixel to a stroke. */
const MINI = {
  N: ['#.#', '###', '###', '#.#', '#.#'], O: ['###', '#.#', '#.#', '#.#', '###'], R: ['##.', '#.#', '##.', '#.#', '#.#'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'], H: ['#.#', '#.#', '###', '#.#', '#.#'], P: ['##.', '#.#', '##.', '#..', '#..'],
  L: ['#..', '#..', '#..', '#..', '###'], E: ['###', '#..', '##.', '#..', '###'], ' ': ['...', '...', '...', '...', '...'],
};
export const SUBLINE = 'NORTH POLE', SUBLINE_W = SUBLINE.length * 4 - 1;

NORTHPOLE.villageSign = (c, x, y, fit) => detail(c, x, y, g => {
  const W = 2 * fit.w, B = 2 * fit.board, H = 2 * fit.h;
  [6, W - 10].forEach(X => {
    px(g, X, B - 2, 4, H - B + 2, P.o); px(g, X + 1, B - 2, 2, H - B + 2, P.white);
    for (let j = B; j < H; j += 4) px(g, X + 1, j, 2, 2, NPC.red);
  });
  rounded(g, 0, 0, W, B, { outline: P.o, fill: P.wood, light: P.woodL, dark: P.woodD });
  px(g, 2, 1, W - 4, 2, NPC.snowL); px(g, 3, 1, W - 6, 1, P.white);
  for (let k = 4; k < W - 4; k += 6) px(g, k, 3, 3, 1, NPC.snowL);
  letterSign(g, fit, W, 4, NPC.red, P.woodD);
  // The sub-line on a plank between the posts, if it fits there.
  const pw = SUBLINE_W + 4, px0 = (W - pw) >> 1;
  if (px0 >= 10 && H - B >= 8) {
    px(g, px0, B + 1, pw, 7, P.o); px(g, px0 + 1, B + 1, pw - 2, 6, P.plank);
    [...SUBLINE].forEach((ch, i) => bitmap(g, px0 + 2 + i * 4, B + 2, MINI[ch], NPC.greenD));
  }
});
