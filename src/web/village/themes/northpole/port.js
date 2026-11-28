/* ---------- The North Pole's presents, postal sled, Sleigh Barn and Santa's sleigh (#599) ----------
 * Each draws in detail pixels (detail.js). themes/northpole/index.js puts
 * them in its crate, supply, quay and vessel slots; northpole.test.mjs
 * holds them to their footprints and their release states. */
import { state } from '../../state.js';
import { KINDCOL, P, PRIOCOL, R, blink } from '../../palette.js';
import { inkOn, prioRun } from '../../cvdmarks.js';
import { detail } from '../../detail.js';
import { pixmap, planks, px } from '../../art2x.js';
import { CRATE_W, CRATE_H, stencil } from '../../crates.js';
import { NPC } from './colours.js';

/* An unprioritised present's ribbon: plain silver, so no colour says a priority. */
export const SILVER = '#e0e4ee';
const SHADE_PAPER = 'rgba(0,0,0,.22)', SHADE_BAND = 'rgba(0,0,0,.38)';

/* A wrapped present (crates.js's rows): paper in the kind's colour with a
 * pattern of darker dots, a bow on top and a ribbon round its foot in the
 * priority's colour (the foot patterned by level, cvdmarks.js), the number
 * inked in what reads on that paper. Sealed, it carries a green gift tag. */
export function npCrate(c, x, y, kind, pr, sealed, n) {
  const paper = KINDCOL[kind] || NPC.red, rib = PRIOCOL[pr] || SILVER;
  detail(c, x, y, d => {
    R(d, 0, 0, CRATE_W, CRATE_H, P.o); R(d, 1, 1, 9, 8, paper);
    for (let k = 2; k < 10; k += 3) R(d, k, 7, 1, 1, SHADE_PAPER);
    // The bow: two loops either side of a knot, on a dark band so it shows on paper of its own hue.
    R(d, 1, 1, 9, 1, SHADE_BAND); R(d, 2, 1, 3, 1, rib); R(d, 6, 1, 3, 1, rib); R(d, 5, 1, 1, 1, P.o);
    // The ribbon round the foot, on a dark band so it shows on any paper.
    R(d, 1, 8, 9, 1, SHADE_BAND);
    if (PRIOCOL[pr]) prioRun(d, 1, 8, 9, pr, PRIOCOL[pr]);
    // Dark ink on light paper, white on dark (cvdmarks.js); the middle of three reversed out.
    if (inkOn(paper) === P.o) stencil(d, n, P.o, P.o, NPC.snowL); else stencil(d, n, P.white, P.white, P.o);
    if (sealed) giftTag(d);
  });
}
/* The gift tag of a present that's done: a green tag tied to the lid's
 * corner, where other themes put the green seal. */
export function giftTag(d) {
  R(d, 6, -2, 5, 3, P.o); R(d, 7, -1, 3, 1, P.seal); R(d, 7, -1, 1, 1, NPC.snowL);
}

/* A reindeer, facing right, 17×16 detail pixels: antlers, a collar with a
 * gold bell, and its legs standing or stretched out at a gallop. */
const DEER = [
  '...........a..a..', '..........aa.aa..', '...........aaa...', '...........oooo..',
  '..........obbbboo', '..........obebbbN', '..........obbbboo', '.oooooooooobbbo..',
  'tbbbbbbbbbbbbbo..', 'obbbbbbbbbbbbo...', 'olllllllllllbo...', '.ooooooooooooo...',
];
const STAND = ['.ob.ob....ob.ob..', '.ob.ob....ob.ob..', '.ob.ob....ob.ob..', '.oo.oo....oo.oo..'];
const GALLOP = ['.obb.......obb...', 'obb.........obb..', 'oo...........oo..', '.................'];
const DEER_COL = { o: P.o, a: '#c8a070', b: '#8a5a34', l: '#d8b890', e: P.o, t: NPC.snowL };
export const NOSE_LIT = '#ff5050';
export function reindeer(g, x, y, lead, galloping, lit, halo = lit) {
  pixmap(g, x, y, DEER, { ...DEER_COL, N: lead ? (lit ? NOSE_LIT : NPC.red) : P.o });
  pixmap(g, x, y + 12, galloping ? GALLOP : STAND, DEER_COL);
  if (lead && halo) { px(g, x + 17, y + 4, 2, 3, 'rgba(255,80,80,.45)'); px(g, x + 16, y + 4, 1, 1, 'rgba(255,80,80,.45)'); }
  px(g, x + 9, y + 7, 2, 3, NPC.red); px(g, x + 10, y + 10, 2, 2, NPC.gold);
}

/* Santa's sleigh and its team, at harbour x, moved by (ox, oy): a red
 * sleigh with gold scrollwork on curled runners, its cargo on the seat, two
 * reindeer in harness, the lead with a red nose. Off the ground (oy < 0,
 * taking off on a release or flying over the rooftops between stops) the
 * team gallops, the nose glows and stardust trails behind. */
export const SLEIGH_HOLD = [[5, -3], [10, -3], [15, -3], [5, -8], [10, -8], [15, -8]];
export const SLEIGH_HULL = [0, -7, 45, 21];
export function npSleigh(c, x, cy, t, ox, oy) {
  const sx = Math.round(x + ox), sy = Math.round(cy + oy), up = oy < 0;
  const halo = up && (state.reduce || !blink(t, 300));
  detail(c, sx, sy, g => {
    // Stardust behind it while it flies.
    if (up && !state.reduce) for (let k = 0; k < 5; k++) {
      const X = -4 - k * 5 - (Math.floor(t / 90) + k) % 3, Y = 10 + ((k * 7 + Math.floor(t / 120)) % 9);
      px(g, X, Y, 1, 1, k % 2 ? NPC.gold : NPC.snowL);
    }
    // The runners: curled up at the front, on struts under the body.
    px(g, 2, 24, 44, 2, P.o); px(g, 3, 24, 42, 1, NPC.gold);
    px(g, 44, 18, 2, 7, P.o); px(g, 46, 16, 2, 3, P.o); px(g, 44, 18, 1, 6, NPC.gold);
    [10, 32].forEach(X => { px(g, X, 20, 2, 4, P.o); px(g, X, 20, 1, 4, '#806838'); });
    // The seat's back, high and curled, then the body, rounded at the front.
    px(g, 2, -10, 8, 15, P.o); px(g, 3, -9, 6, 14, NPC.red); px(g, 3, -9, 6, 1, NPC.gold); px(g, 3, -8, 1, 12, '#f05050');
    px(g, 1, -12, 6, 3, P.o); px(g, 2, -11, 4, 1, NPC.gold);
    for (let j = 0; j < 17; j++) {
      const r = 42 - (j > 10 ? (j - 10) : 0), Y = 4 + j;
      px(g, 2, Y, r - 2, 1, P.o);
      if (j && j < 16) px(g, 3, Y, r - 4, 1, j < 3 ? '#f05050' : j > 12 ? NPC.redD : NPC.red);
    }
    px(g, 38, 0, 6, 5, P.o); px(g, 39, 1, 4, 3, NPC.red); px(g, 42, -2, 3, 3, P.o); px(g, 43, -1, 1, 1, NPC.gold);
    // Gold scrollwork along the side: a trim line and three curls.
    px(g, 4, 8, 34, 1, NPC.gold); px(g, 4, 17, 32, 1, NPC.gold);
    [10, 20, 30].forEach(X => { px(g, X, 11, 3, 1, NPC.gold); px(g, X + 2, 12, 1, 2, NPC.gold); px(g, X, 14, 3, 1, NPC.gold); });
    // The reins, then the team: the lead in front, with the red nose.
    const rein = up ? 6 : 8;
    px(g, 44, rein, 8, 1, '#5a3a24'); px(g, 62, rein + 1, 10, 1, '#5a3a24');
    reindeer(g, 50, 9 - (up ? 2 : 0), false, up, up);
    reindeer(g, 70, 9 - (up && !state.reduce && blink(t, 200) ? 3 : up ? 2 : 0), true, up, up, halo);
  });
}

/* The postal sled that brings new issues along the frozen river to the
 * Mailroom: a red sled with an envelope on its side, its presents on board,
 * pulled by one reindeer. `load` presents still on it. */
export function npPostSled(c, x, t, load) {
  x = Math.round(x);
  const y = !state.reduce && blink(t, 600) ? 1 : 0, Y = 2 * y;
  detail(c, x, 0, g => {
    px(g, 0, 19, 46, 2, P.o); px(g, 1, 19, 44, 1, NPC.gold); px(g, 44, 15, 2, 5, P.o); px(g, 46, 14, 2, 2, P.o);
    px(g, 0, Y + 10, 44, 8 - Y, P.o); px(g, 1, Y + 11, 42, 6 - Y, NPC.red); px(g, 1, Y + 11, 42, 1, '#f05050');
    planks(g, 1, Y + 11, 42, 6 - Y, 14, NPC.redD);
    // The envelope: the mail it carries.
    px(g, 18, Y + 12, 8, 5, P.o); px(g, 19, Y + 12, 6, 4, NPC.snowL); px(g, 20, Y + 13, 2, 1, NPC.snowS); px(g, 22, Y + 13, 2, 1, NPC.snowS);
    px(g, 44, 8, 6, 1, '#5a3a24');
    reindeer(g, 46, 2, false, !state.reduce && blink(t, 300), false);
  });
  for (let k = 0; k < Math.min(load, 3); k++) npCrate(c, x + 2 + k * 5, y, 'workshop', null);
}

/* The Sleigh Barn: where landed work waits for the sleigh. Its floor of red
 * boards with snow along the sill, the joints staggered, a white trim. */
export function npBarn(c, x, y, w) {
  detail(c, x, y, g => {
    const W = 2 * w;
    px(g, 0, 0, W, 14, P.o); px(g, 1, 1, W - 2, 12, NPC.red);
    [5, 9].forEach(j => px(g, 1, j, W - 2, 1, NPC.redD));
    for (let n = 0; n < 2; n++) for (let k = 4 + n * 6; k < W - 2; k += 12) px(g, k, 5 + n * 4, 1, 4, NPC.redD);
    px(g, 1, 0, W - 2, 2, NPC.snowL); for (let k = 3; k < W - 2; k += 5) px(g, k, 2, 2, 1, NPC.snowS);
    px(g, 1, 12, W - 2, 1, NPC.snowL);
  });
}
