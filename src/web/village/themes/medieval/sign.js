/* ---------- The Medieval village sign (#602) ----------
 * This theme's `villageSign(c, x, y, fit)` slot, which namesign.js draws the
 * project's name with: the sign `fit.w` by `fit.h` scene pixels at scene
 * (x, y), its board `fit.board` tall on two posts, lettered by signboard.js.
 * Drawn at 2×, inside detail(). A theme that extends another inherits its
 * sign until it draws its own. */
import { P } from '../../palette.js';
import { detail } from '../../detail.js';
import { px } from '../../art2x.js';
import { rounded } from '../../glyphs2x.js';
import { letterSign, signPosts } from '../../signboard.js';
import { MEDIEVAL } from './index.js';

/* Medieval: a carved wooden board on two posts, its letters painted in gold. */
MEDIEVAL.villageSign = (c, x, y, fit) => detail(c, x, y, g => {
  const W = 2 * fit.w, B = 2 * fit.board, H = 2 * fit.h;
  signPosts(g, W, B - 2, H, [P.wood, P.woodL]);
  rounded(g, 0, 0, W, B, { outline: P.o, fill: P.wood, light: P.woodL, dark: P.woodD });
  // The grain, a line across every few pixels, and a nail in each corner.
  for (let yy = 5; yy < B - 3; yy += 6) px(g, 3, yy, W - 6, 1, 'rgba(104,56,24,.45)');
  [[3, 3], [W - 4, 3], [3, B - 4], [W - 4, B - 4]].forEach(([a, b]) => px(g, a, b, 1, 1, P.o));
  letterSign(g, fit, W, 4, P.gold, P.woodD);
});
