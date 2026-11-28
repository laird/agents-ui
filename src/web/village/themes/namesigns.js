/* ---------- Each theme's village sign (#602) ----------
 * The `villageSign(c, x, y, fit)` slot namesign.js draws the project's name
 * with: the sign `fit.w` by `fit.h` scene pixels at scene (x, y), its board
 * `fit.board` tall on posts, lettered by signboard.js. Drawn at 2×, inside
 * detail(). A theme registered elsewhere sets its own `villageSign`
 * (tools/village-tests/signboard.test.mjs checks every theme has one). */
import { F, P } from '../palette.js';
import { detail } from '../detail.js';
import { px } from '../art2x.js';
import { rounded } from '../glyphs2x.js';
import { letterSign } from '../signboard.js';
import { MEDIEVAL } from './medieval.js';
import { MODERN, M } from './modern.js';
import { FUTURE } from './future.js';

/* Two posts under the board, `w` detail pixels apart from each edge. */
function posts(g, W, top, H, cols) {
  [6, W - 10].forEach(x => {
    px(g, x, top, 4, H - top, P.o);
    px(g, x + 1, top, 2, H - top, cols[0]);
    px(g, x + 1, top, 1, H - top, cols[1]);
  });
}

/* Medieval: a carved wooden board on two posts, its letters painted in gold. */
MEDIEVAL.villageSign = (c, x, y, fit) => detail(c, x, y, g => {
  const W = 2 * fit.w, B = 2 * fit.board, H = 2 * fit.h;
  posts(g, W, B - 2, H, [P.wood, P.woodL]);
  rounded(g, 0, 0, W, B, { outline: P.o, fill: P.wood, light: P.woodL, dark: P.woodD });
  // The grain, a line across every few pixels, and a nail in each corner.
  for (let yy = 5; yy < B - 3; yy += 6) px(g, 3, yy, W - 6, 1, 'rgba(104,56,24,.45)');
  [[3, 3], [W - 4, 3], [3, B - 4], [W - 4, B - 4]].forEach(([a, b]) => px(g, a, b, 1, 1, P.o));
  letterSign(g, fit, W, 4, P.gold, P.woodD);
});

/* Modern: a town's welcome billboard on steel legs, a blue band along its
 * top and dark lettering on white. */
MODERN.villageSign = (c, x, y, fit) => detail(c, x, y, g => {
  const W = 2 * fit.w, B = 2 * fit.board, H = 2 * fit.h;
  posts(g, W, B - 2, H, [M.steel, M.concreteL]);
  px(g, 0, 0, W, B, P.o);
  px(g, 1, 1, W - 2, B - 2, '#f4f4f0');
  px(g, 1, 1, W - 2, 2, '#2858a8');
  px(g, 1, B - 3, W - 2, 2, M.concrete);
  letterSign(g, fit, W, 4, '#1c2848');
  // A lamp at each top corner, lighting the face.
  [2, W - 5].forEach(lx => px(g, lx, 3, 3, 1, P.lamp));
});

/* Future: a holographic marquee between two emitter pylons, cyan letters
 * with a magenta ghost, scan lines across. */
FUTURE.villageSign = (c, x, y, fit) => detail(c, x, y, g => {
  const W = 2 * fit.w, B = 2 * fit.board, H = 2 * fit.h;
  posts(g, W, B - 2, H, [F.hullD, F.hullL]);
  [6, W - 10].forEach(x0 => px(g, x0 + 1, H - 3, 2, 1, F.cyan));
  rounded(g, 0, 0, W, B, { outline: F.cyan, fill: 'rgba(18,14,42,.82)', dark: F.cyanD });
  letterSign(g, fit, W, 4, F.cyanL, F.magenta);
  for (let yy = 2; yy < B - 2; yy += 2) px(g, 2, yy, W - 4, 1, 'rgba(64,224,240,.12)');
});
