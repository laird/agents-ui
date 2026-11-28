/* ---------- Bounce art at 2× (#457) ----------
 * No DOM, so node tests it (tools/village-tests/bounceart.test.mjs).
 *
 * How a crate the gate handed back is dressed for rework, and the broken
 * boards beside its house, drawn in detail pixels (detail.js) around the
 * crate's own 11×10 (crates.js). bounces.js puts them on the map. */
import { state } from './state.js';
import { R } from './palette.js';
import { detail } from './detail.js';

/* The crate dressed for rework, over the crate at scene (x, y):
 *   future    a red force field round it, pulsing, sparking at its corners;
 *   modern    a red REJECTED stamp boxed round its number, a cross on its lid;
 *   medieval  back on its cart: two spoked wheels on an axle, a red rag on a pole.
 * Each is the theme's `rework` slot (#609), rework(d, t) in detail pixels
 * from the crate's corner. Everything stays inside the bounce's tap (scene
 * x-1..x+7, y-2..y+7). */
export function reworked(c, x, y, t, theme = state.T) {
  detail(c, x, y, d => theme.rework(d, t));
}

/* How many broken boards lie by a house whose crate bounced `count` times:
 * one more for each bounce past the first, up to four. */
export const boards = count => Math.max(0, Math.min(4, count - 1));
/* Where each board lies, in detail pixels from the pile's corner: [x, y, length]. */
export const BOARDS = [[0, 0, 6], [2, 4, 4], [0, 6, 6], [4, 2, 4]];

/* Broken boards beside the house at `lot` (scene x+16, y+18): each a plank
 * two detail pixels deep, lit along the top, splintered at one end. Future
 * houses leave scrap plating instead: the theme's `debris` slot (#609),
 * [light, mid, dark]. */
export function debris(c, lot, count, theme = state.T) {
  const [light, mid, dark] = theme.debris;
  detail(c, lot.x + 16, lot.y + 18, d => BOARDS.slice(0, boards(count)).forEach(([bx, by, w]) => {
    R(d, bx, by, w, 1, light); R(d, bx, by + 1, w - 1, 1, mid);
    // The splintered end: a jag up, a dark break under it.
    R(d, bx + w - 1, by - 1, 1, 1, light); R(d, bx + w - 1, by + 1, 1, 2, dark); R(d, bx + 1, by + 2, w - 2, 1, 'rgba(32,32,48,.3)');
  }));
}
