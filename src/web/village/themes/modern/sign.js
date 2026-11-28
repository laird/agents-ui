/* ---------- The Modern village sign (#602) ----------
 * This theme's `villageSign(c, x, y, fit)` slot, which namesign.js draws the
 * project's name with: the sign `fit.w` by `fit.h` scene pixels at scene
 * (x, y), its board `fit.board` tall on two posts, lettered by signboard.js.
 * Drawn at 2×, inside detail(). A theme that extends another inherits its
 * sign until it draws its own. */
import { P } from '../../palette.js';
import { detail } from '../../detail.js';
import { px } from '../../art2x.js';
import { letterSign, signPosts } from '../../signboard.js';
import { MODERN, M } from './index.js';

/* Modern: a town's welcome billboard on steel legs, a blue band along its
 * top and dark lettering on white. */
MODERN.villageSign = (c, x, y, fit) => detail(c, x, y, g => {
  const W = 2 * fit.w, B = 2 * fit.board, H = 2 * fit.h;
  signPosts(g, W, B - 2, H, [M.steel, M.concreteL]);
  px(g, 0, 0, W, B, P.o);
  px(g, 1, 1, W - 2, B - 2, '#f4f4f0');
  px(g, 1, 1, W - 2, 2, '#2858a8');
  px(g, 1, B - 3, W - 2, 2, M.concrete);
  letterSign(g, fit, W, 4, '#1c2848');
  // A lamp at each top corner, lighting the face.
  [2, W - 5].forEach(lx => px(g, lx, 3, 3, 1, P.lamp));
});
