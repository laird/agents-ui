/* ---------- The North Pole's Wrapping Station and Great Tree at 2× (#598) ----------
 * No DOM, so node tests it (tools/village-tests/northpolebuildings.test.mjs).
 *   npGatehouse  the merge gate: a wrapping station of snow bricks under a
 *                striped awning, its arch of candy canes over the road,
 *                a wrapping table per gate slot, its lantern lit and the
 *                paper unrolling while busy. Medieval's gatehouse's box.
 *   npHarbour    where finished work ships out: a quay of ice blocks
 *                under the snow, and the Great Tree where the lighthouse
 *                stands, its star lit as the lighthouse's lamp is (the
 *                harbour's beacon, and a flare as a release goes out). */
import { state } from '../../state.js';
import { P, SHADE, blink } from '../../palette.js';
import { detail } from '../../detail.js';
import { bricks, px } from '../../art2x.js';
import { wfFireworks } from '../../fireworks.js';
import { NPC } from './colours.js';

/* A candy cane post 4 across at (X, Y), H tall: white, striped red. */
function canePost(g, X, Y, H) {
  px(g, X, Y, 4, H, P.o); px(g, X + 1, Y + 1, 2, H - 1, P.white);
  for (let j = Y + 2; j < Y + H; j += 5) px(g, X + 1, j, 2, 2, NPC.red);
}

export function npGatehouse(c, g, t, busy) {
  const { x0, y, w, rx, rw } = g;
  detail(c, 0, 0, d => {
    const X = 2 * x0, Y = 2 * y, W = 2 * w, RX = 2 * rx, RW = 2 * rw;
    // The arch: two candy canes under a garland, a red bow at its middle.
    [RX - 6, RX + RW + 2].forEach(k => canePost(d, k, Y + 4, 40));
    px(d, RX - 8, Y, RW + 16, 8, P.o); px(d, RX - 7, Y + 1, RW + 14, 6, NPC.pine);
    for (let k = RX - 6; k < RX + RW + 6; k += 3) px(d, k, Y + 2 + (k % 2), 1, 1, NPC.pineL);
    for (let k = RX - 4; k < RX + RW + 6; k += 6) px(d, k, Y + 4, 1, 1, NPC.bulbs[(k >> 1) % 4]);
    const m = RX + (RW >> 1);
    px(d, m - 4, Y + 1, 3, 3, NPC.red); px(d, m + 1, Y + 1, 3, 3, NPC.red); px(d, m - 1, Y + 2, 2, 2, NPC.redD);
    px(d, m - 2, Y + 4, 1, 3, NPC.red); px(d, m + 1, Y + 4, 1, 3, NPC.red);
    // The station: snow bricks under an awning striped red and white, snow on top.
    px(d, X, Y + 8, W, 38, P.o); px(d, X + 1, Y + 9, W - 2, 36, NPC.snow);
    bricks(d, X + 1, Y + 11, W - 2, 34, 10, 5, NPC.snowS);
    px(d, X + W - 5, Y + 9, 4, 36, SHADE);
    px(d, X - 2, Y, W + 4, 10, P.o);
    for (let k = X - 1, n = 0; k < X + W + 1; k += 4, n++) px(d, k, Y + 1, Math.min(4, X + W + 1 - k), 8, n % 2 ? P.white : NPC.red);
    px(d, X - 1, Y + 1, W + 2, 2, NPC.snowL); px(d, X - 1, Y + 1, W + 2, 1, P.white);
    for (let k = X; k < X + W; k += 4) px(d, k, Y + 9, 2, 1, (k >> 2) % 2 ? P.white : NPC.red);
    g.tables.forEach(([tx, ty], k) => {
      const on = busy.has(k + 1), TX = 2 * tx, TY = 2 * ty;
      // A lantern over each table, lit while it wraps; the table and a roll of paper.
      px(d, TX + 8, TY - 18, 12, 12, P.o); px(d, TX + 10, TY - 16, 8, 8, on ? P.lamp : P.dark);
      px(d, TX + 13, TY - 16, 2, 8, P.o); px(d, TX + 10, TY - 13, 8, 1, P.o);
      if (on) { px(d, TX + 11, TY - 15, 1, 2, P.white); px(d, TX + 10, TY - 9, 8, 1, P.gold); }
      px(d, TX, TY + 10, 18, 4, P.o); px(d, TX + 1, TY + 10, 16, 2, P.wood); px(d, TX + 1, TY + 10, 16, 1, P.woodL);
      [TX + 2, TX + 14].forEach(lx => px(d, lx, TY + 14, 2, 4, P.woodD));
      const roll = k % 2 ? NPC.green : NPC.red;
      px(d, TX + 1, TY + 6, 6, 4, P.o); px(d, TX + 2, TY + 7, 4, 2, roll); px(d, TX + 2, TY + 7, 4, 1, NPC.gold);
      if (on) {
        const n = state.reduce ? 4 : 2 + Math.floor(t / 160) % 6;
        px(d, TX + 7, TY + 9, n * 2, 1, roll); px(d, TX + 7, TY + 9, 1, 1, NPC.gold);
      }
    });
  });
}

/* The Great Tree: a tall pine in tiers, snow on each, baubles and a string
 * of lights, the star on top lit gold with a white core and rays, or dim. */
function greatTree(g, lit, t) {
  px(g, 60, -44, 6, 8, P.o); px(g, 61, -44, 4, 8, NPC.bark); px(g, 61, -44, 1, 8, P.woodL);
  // Four tiers, each starting narrower than the one above ends: a cone.
  [[-106, 18, 1], [-92, 20, 4], [-76, 22, 6], [-58, 20, 8]].forEach(([top, h, half0], n) => {
    for (let j = 0; j < h; j++) {
      const hw = Math.min(13, half0 + Math.floor(j * 0.4)), Y = top + j;
      px(g, 63 - hw, Y, 2 * hw, 1, P.o);
      if (j === 0) continue;
      px(g, 64 - hw, Y, 2 * hw - 2, 1, j < 3 ? NPC.snowL : j === h - 1 ? NPC.pineD : NPC.pine);
      px(g, 64 - hw, Y, 2, 1, j < 3 ? P.white : NPC.pineL);
      px(g, 60 + hw, Y, 3, 1, j < 3 ? NPC.snowS : NPC.pineD);
    }
    for (let k = 0; k < 4; k++) {
      const by = top + 5 + ((k * 3 + n) % (h - 7)), span = Math.min(13, half0 + Math.floor((by - top) * 0.4)) - 2;
      const bx = 63 - span + ((k * 5 + n * 3) % (2 * span - 1));
      const on = state.reduce || lit || blink(t + k * 230 + n * 90, 900);
      px(g, bx, by, 2, 2, on ? NPC.bulbs[(k + n) % 4] : NPC.pineD);
    }
    if (n) { px(g, 58, top + h - 5, 3, 3, P.o); px(g, 59, top + h - 4, 1, 1, NPC.red); px(g, 66, top + h - 7, 3, 3, P.o); px(g, 67, top + h - 6, 1, 1, NPC.gold); }
  });
  // The star.
  const star = lit ? NPC.gold : '#a08838';
  px(g, 61, -118, 4, 12, P.o); px(g, 57, -114, 12, 4, P.o); px(g, 59, -116, 8, 8, P.o);
  px(g, 62, -117, 2, 10, star); px(g, 58, -113, 10, 2, star); px(g, 60, -115, 6, 6, star);
  if (lit) { px(g, 62, -113, 2, 2, P.white); px(g, 55, -112, 2, 1, NPC.gold); px(g, 69, -112, 2, 1, NPC.gold); px(g, 62, -120 + 2, 2, 1, P.white); }
}

export function npHarbour(c, x, cy, t, fw) {
  const lit = blink(t, 700) || t - fw < 1600;
  detail(c, x, cy, g => {
    // The quay: blocks of ice in courses under a coping of snow, three
    // snow-capped bollards, the sea's ice at its foot.
    px(g, 0, -40, 76, 40, P.o); px(g, 1, -39, 74, 38, NPC.ice);
    bricks(g, 2, -36, 72, 32, 8, 4, NPC.iceD);
    for (let k = 4; k < 72; k += 8) px(g, k, -33 + (k % 16 ? 0 : 4), 2, 1, NPC.iceL);
    px(g, 1, -39, 74, 3, NPC.snowL); px(g, 1, -39, 74, 1, P.white);
    for (let k = 2; k < 74; k += 5) px(g, k, -36, 2, 1 + (k % 3 ? 0 : 1), NPC.snow);
    px(g, 1, -3, 74, 2, NPC.iceD);
    [6, 24, 42].forEach(bx => {
      px(g, bx + 1, -9, 4, 1, P.o); px(g, bx, -8, 6, 6, P.o);
      px(g, bx + 1, -8, 4, 5, P.dark); px(g, bx + 1, -9, 4, 2, NPC.snowL);
    });
    greatTree(g, lit, state.reduce ? 0 : t);
  });
  wfFireworks(c, x, cy, t, fw, [[8, NPC.gold], [20, NPC.red], [31, NPC.green]], 62);
}

/* A present the gate handed back for rework, on the 2× grid `d` over the
 * crate's own 11×10 (crates.js): its paper torn open down one side, a
 * flap peeled back with a jagged edge, and a red tag on a string: the
 * theme's `rework` slot (bounceart.js). It stays inside the bounce's tap
 * (detail x -2..15, y -4..15); nothing on it moves, so it takes no `t`. */
export function npRework(d) {
  px(d, 6, 0, 1, 9, P.o); px(d, 7, 1, 1, 7, P.white); px(d, 8, 2, 1, 5, P.o);
  [[7, 0], [9, 3], [7, 5], [9, 7]].forEach(([x, y]) => px(d, x, y, 2, 1, P.o));
  px(d, 11, -3, 3, 6, P.o); px(d, 12, -2, 2, 4, NPC.red); px(d, 12, -2, 1, 1, P.white);
  px(d, 10, -1, 1, 3, NPC.gold); px(d, 13, 2, 1, 1, NPC.redD);
  px(d, 11, 4, 1, 1, P.o); px(d, 12, 5, 2, 1, P.o);
}
