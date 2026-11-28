/* ---------- The Future village sign (#602) ----------
 * This theme's `villageSign(c, x, y, fit)` slot, which namesign.js draws the
 * project's name with: the sign `fit.w` by `fit.h` scene pixels at scene
 * (x, y), its board `fit.board` tall on two posts, lettered by signboard.js.
 * Drawn at 2×, inside detail(). A theme that extends another inherits its
 * sign until it draws its own. */
import { F } from '../../palette.js';
import { detail } from '../../detail.js';
import { px } from '../../art2x.js';
import { rounded } from '../../glyphs2x.js';
import { letterSign, signPosts } from '../../signboard.js';
import { FUTURE } from './index.js';

/* Future: a holographic marquee between two emitter pylons, cyan letters
 * with a magenta ghost, scan lines across. */
FUTURE.villageSign = (c, x, y, fit) => detail(c, x, y, g => {
  const W = 2 * fit.w, B = 2 * fit.board, H = 2 * fit.h;
  signPosts(g, W, B - 2, H, [F.hullD, F.hullL]);
  [6, W - 10].forEach(x0 => px(g, x0 + 1, H - 3, 2, 1, F.cyan));
  rounded(g, 0, 0, W, B, { outline: F.cyan, fill: 'rgba(18,14,42,.82)', dark: F.cyanD });
  letterSign(g, fit, W, 4, F.cyanL, F.magenta);
  for (let yy = 2; yy < B - 2; yy += 2) px(g, 2, yy, W - 4, 1, 'rgba(64,224,240,.12)');
});
