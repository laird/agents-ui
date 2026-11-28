/* The Medieval village's pipeline art (#609): a feature's flag, the crate
 * the gate handed back, the environment row's barn, keep and carved sign,
 * the barge on the canal and where an epic's flag
 * hangs on the castle. Each is a theme slot (themes/registry.js); the
 * feature modules (bannerart.js, bounceart.js, envart.js, featureart.js,
 * shipped.js) draw the shape every theme shares and ask for these. */
import { P, R, ROPE, SHADE, blink } from '../../palette.js';
import { state } from '../../state.js';
import { bricks, dither, planks, px } from '../../art2x.js';
import { CRATE_W, CRATE_H } from '../../crates.js';

/* A feature's flag (bannerart.js): a stone foot, a wooden pole, a
 * swallowtail cloth, and the spec at its foot a scroll. */
export const MEDIEVAL_BANNER = {
  foot(d) { px(d, -3, 46, 8, 1, P.o); px(d, -4, 47, 10, 3, P.o); px(d, -2, 47, 6, 2, P.stone); px(d, -2, 47, 3, 1, P.stoneL); },
  pole: P.woodL, cap: P.stoneL, tail: true, hem: SHADE,
  spec(d) {
    px(d, 6, 38, 16, 10, P.o); px(d, 8, 39, 12, 8, P.parch);
    px(d, 7, 39, 2, 8, P.mill); px(d, 19, 39, 2, 8, P.mill); px(d, 8, 39, 1, 8, P.millD); px(d, 20, 39, 1, 8, P.millD);
    px(d, 10, 41, 8, 1, P.pathS); px(d, 10, 43, 5, 1, P.pathS); px(d, 15, 44, 3, 3, P.red); px(d, 15, 44, 1, 1, '#e07060');
  },
};

/* The crate dressed for rework (bounceart.js): back on its cart, two spoked
 * wheels on an axle, a red rag on a pole. */
export function medievalRework(d) {
  R(d, -2, CRATE_H, CRATE_W + 4, 1, P.woodD);
  [0, 7].forEach(wx => {
    R(d, wx + 1, CRATE_H, 2, 4, P.o); R(d, wx, CRATE_H + 1, 4, 2, P.o);
    R(d, wx + 1, CRATE_H + 1, 2, 2, P.woodL); R(d, wx + 1, CRATE_H + 1, 1, 1, P.woodD);
  });
  R(d, 9, -4, 1, 4, P.woodD);
  R(d, 10, -4, 4, 2, P.p0); R(d, 10, -2, 3, 1, P.p0); R(d, 10, -4, 4, 1, '#f06050'); R(d, 12, -2, 1, 1, P.redD);
}
/* Broken boards by a house whose crate bounced: [light, mid, dark] planks. */
export const MEDIEVAL_DEBRIS = [P.plank, P.woodL, P.woodD];

/* The environment row (envart.js): a barn of red shingles and planks, a
 * stone keep, a carved board on a wooden post. */
export const MEDIEVAL_ENV = {
  roof: P.barn, roofD: P.barnD, roofL: P.red, wall: P.wood, wallD: P.woodD, bay: P.woodD,
  keep: P.stone, keepD: P.stoneD, pole: P.woodD, poleL: P.woodL, knob: P.gold,
  roofArt(g, W, k) {
    bricks(g, 2, 3, W - 4, 12, 6, 3, k.roofD);
    px(g, 2, 2, W - 4, 1, k.roofL);
    // A little moss on the shingles.
    dither(g, 3, 4, W - 6, 9, 7, (xx, yy) => ((xx * 3 + yy) % 5 === 0 ? P.leafL : null));
  },
  eave() {},
  wallArt(g, W, k) { planks(g, 2, 16, W - 4, 2, 1, k.wallD); },
  bayArt(g, W, H, k) {
    for (let xx = 9; xx < W - 5; xx += 8) px(g, xx, 20, 1, H - 22, 'rgba(12,20,36,.18)');
    px(g, 4, 18, 1, H - 20, k.wallD); px(g, W - 5, 18, 1, H - 20, k.wallD);
    // A lantern hanging in the doorway.
    px(g, (W >> 1) - 1, 18, 1, 2, P.o); px(g, (W >> 1) - 2, 20, 3, 2, P.o); px(g, (W >> 1) - 1, 20, 1, 1, P.lamp);
  },
  merlon: [P.stone, P.stoneL],
  keepArt(g, H, k) {
    // Ashlar courses, arrow slits with rounded heads, a door and some ivy.
    bricks(g, 2, 2, 20, H - 4, 6, 4, k.keepD);
    px(g, 2, 2, 1, H - 4, P.stoneL); px(g, 19, 2, 3, H - 4, SHADE);
    for (let yy = 10; yy < H - 12; yy += 14) {
      px(g, 10, yy, 4, 7, P.o); px(g, 11, yy - 1, 2, 1, P.o); px(g, 11, yy + 1, 2, 5, P.dark);
      px(g, 9, yy + 7, 6, 1, P.stoneL);
    }
    px(g, 7, H - 12, 10, 10, P.o); px(g, 8, H - 13, 8, 1, P.o);
    px(g, 8, H - 11, 8, 9, P.woodD); planks(g, 8, H - 11, 8, 9, 3, P.wood); px(g, 14, H - 7, 1, 1, P.gold);
    [[2, H - 6], [3, H - 9], [2, H - 12], [4, H - 14], [3, H - 17], [5, H - 4]].forEach(([lx, ly]) => {
      px(g, lx, ly, 2, 2, P.leaf); px(g, lx, ly, 1, 1, P.leafL);
    });
  },
  post(g) { px(g, 13, 16, 2, 24, P.wood); px(g, 13, 16, 1, 24, P.woodL); },
  boardLight: 'rgba(255,255,240,.35)',
  boardTrim(g, frame) { px(g, 2, 2, 26, 1, frame); px(g, 3, 3, 1, 1, P.o); px(g, 26, 3, 1, 1, P.o); },
  boardGlow() {},
};

const BARGE_RIPPLE = 'rgba(248,250,255,.62)';

/* A wooden barge (featureart.js), in detail pixels from (x, y): a hull of
 * planks rounded at bow and stern, a canvas tarp tied down over the hold
 * (the crates ride on it), a mast with a swallowtail pennant in the
 * feature's colour, and a small wake lapping at each end. */
export function medievalBarge(g, col, t) {
  const still = state.reduce, flap = !still && blink(t, 360);
  // The hull: the gunwale on top, three strakes of planking, a dark keel line.
  for (let j = 12; j < 22; j++) {
    const a = j < 17 ? 0 : j - 16, b = 48 - a;
    px(g, a, j, b - a, 1, P.o);
    if (j > 12 && j < 21) px(g, a + 1, j, b - a - 2, 1, j === 13 ? P.woodL : j === 16 || j === 18 || j === 20 ? P.woodD : P.wood);
  }
  [[13, 14], [31, 14], [21, 17], [37, 19]].forEach(([jx, jy]) => px(g, jx, jy, 1, 2, P.woodD));
  [[6, 14], [26, 17], [42, 14]].forEach(([nx, ny]) => px(g, nx, ny, 1, 1, P.plank));
  // Stem and sternpost, raised a little.
  px(g, 0, 9, 4, 3, P.o); px(g, 1, 10, 2, 2, P.woodL);
  px(g, 46, 9, 2, 3, P.o);
  // The tarp, draped over the gunwale with a scalloped hem, roped down.
  px(g, 3, 11, 40, 4, P.o); px(g, 4, 11, 38, 3, P.sail); px(g, 4, 13, 38, 1, P.millD);
  for (let k = 0; k < 6; k++) { px(g, 5 + k * 6, 15, 4, 1, P.o); px(g, 6 + k * 6, 14, 2, 1, P.sail); }
  [10, 22, 34].forEach(rx => { px(g, rx, 11, 1, 6, ROPE); px(g, rx, 17, 1, 1, P.o); });
  // The mast, and its pennant fluttering.
  px(g, 44, -12, 2, 24, P.o); px(g, 45, -11, 1, 22, P.woodL);
  for (let j = 0; j < 8; j++) {
    const notch = j === 3 || j === 4, len = notch ? 7 : 10 - (flap && (j === 0 || j === 7) ? 1 : 0);
    px(g, 46, -12 + j, len, 1, P.o);
    if (j > 0 && j < 7) px(g, 46, -12 + j, len - 1, 1, col);
  }
  px(g, 46, -11, 8, 1, 'rgba(255,255,255,.4)');
  // A small wake at each end.
  const k = still ? 0 : Math.floor(t / 320) % 2;
  px(g, k, 19, 2, 1, BARGE_RIPPLE); px(g, 3 - 2 * k, 21, 2, 1, BARGE_RIPPLE);
  px(g, 46 - k, 19, 2, 1, BARGE_RIPPLE); px(g, 43 + 2 * k, 21, 2, 1, BARGE_RIPPLE);
}


/* Where an epic's flag hangs (shipped.js), in detail pixels from the hall's
 * origin: the castle keep's own flag. */
export const MEDIEVAL_HALL_POLE = [42, -22];
