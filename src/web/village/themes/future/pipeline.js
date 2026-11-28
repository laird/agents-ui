/* The Future's pipeline art (#609): a feature's flag, the crate the gate
 * handed back, the environment row's hangar, spire and holo-sign, the
 * hover-barge on the plasma canal and where an epic's
 * flag hangs on the command dome. Each is a theme slot (themes/registry.js);
 * the feature modules draw the shape every theme shares and ask for these. */
import { F, P, R, SHADE, blink } from '../../palette.js';
import { state } from '../../state.js';
import { disc, px } from '../../art2x.js';
import { CRATE_W, CRATE_H } from '../../crates.js';

/* A feature's flag (bannerart.js): a lit deck foot, a hull-plate pole, a
 * plain cloth with a cyan hem, and the spec at its foot a data pad. */
export const FUTURE_BANNER = {
  foot(d) { px(d, -4, 46, 10, 4, P.o); px(d, -3, 47, 8, 2, F.deck); px(d, -3, 47, 8, 1, F.cyan); },
  pole: F.hullD, cap: F.cyan, tail: false, hem: F.cyanL,
  spec(d) {
    px(d, 8, 36, 14, 14, P.o); px(d, 9, 37, 12, 12, F.navy); px(d, 10, 38, 10, 8, F.panel);
    px(d, 11, 40, 7, 1, F.cyan); px(d, 11, 42, 5, 1, F.cyan); px(d, 11, 44, 6, 1, F.cyanD); px(d, 14, 47, 2, 1, F.cyanL);
  },
};

/* The crate dressed for rework (bounceart.js): a red force field round it,
 * pulsing, sparking at its corners. */
export function futureRework(d, t) {
  const on = state.reduce || blink(t, 400);
  const a = on ? 'rgba(255,60,60,.85)' : 'rgba(255,60,60,.45)', b = on ? 'rgba(255,150,150,.9)' : 'rgba(255,90,90,.55)';
  const w = CRATE_W + 4, h = CRATE_H + 4;
  R(d, -2, -2, w, 1, a); R(d, -2, h - 3, w, 1, a); R(d, -2, -1, 1, h - 2, a); R(d, w - 3, -1, 1, h - 2, a);
  // A faint inner shimmer a pixel in, and the field's corners sparking brighter.
  for (let k = 0; k < CRATE_W; k += 2) { R(d, k, -1, 1, 1, 'rgba(255,60,60,.3)'); R(d, k, CRATE_H, 1, 1, 'rgba(255,60,60,.3)'); }
  [[-2, -2], [w - 3, -2], [-2, h - 3], [w - 3, h - 3]].forEach(([cx, cy]) => R(d, cx, cy, 1, 1, b));
}
/* By a house whose crate bounced, scrap plating instead of boards. */
export const FUTURE_DEBRIS = [P.stone, P.stoneD, P.dark];

/* The environment row (envart.js): a hangar of hull plates with a lit eave,
 * a spire, a holo-sign on a pylon. */
export const FUTURE_ENV = {
  roof: F.purple, roofD: F.purpleD, roofL: F.plasmaL, wall: F.hullD, wallD: F.deckD, bay: F.navy,
  keep: F.hull, keepD: F.hullD, pole: F.hullD, poleL: F.hullL, knob: F.cyan,
  roofArt(g, W, k) {
    for (let xx = 2 + 10; xx < W - 4; xx += 10) px(g, xx, 3, 1, 11, k.roofD);
    for (let xx = 6; xx < W - 4; xx += 10) { px(g, xx, 5, 1, 1, F.rivet); px(g, xx, 11, 1, 1, F.rivet); }
    px(g, 2, 2, W - 4, 1, k.roofL);
  },
  eave(g, W) { px(g, 2, 15, W - 4, 1, F.cyan); },
  wallArt(g, W, k) { for (let xx = 10; xx < W - 4; xx += 12) px(g, xx, 16, 1, 2, k.wallD); },
  bayArt(g, W, H) {
    // A faint force field across the opening.
    for (let yy = 24; yy < H - 2; yy += 8) px(g, 5, yy, W - 10, 1, 'rgba(64,224,240,.14)');
    px(g, 4, 18, 1, H - 20, F.cyanD); px(g, W - 5, 18, 1, H - 20, F.cyanD);
  },
  merlon: [F.hullD, F.cyan],
  keepArt(g, H, k) {
    // Hull plates, a light seam down the middle, round ports up the spire.
    for (let yy = 6; yy < H - 2; yy += 10) px(g, 2, yy, 20, 1, k.keepD);
    px(g, 2, 2, 2, H - 4, F.hullL); px(g, 19, 2, 3, H - 4, SHADE);
    px(g, 11, 2, 2, H - 4, F.cyanD);
    for (let yy = 9; yy < H - 14; yy += 14) disc(g, 8, yy, 8, { outline: P.o, fill: F.glass, light: F.cyanL, dark: F.glassD });
    px(g, 8, H - 10, 8, 8, P.o); px(g, 9, H - 9, 6, 7, F.navy); px(g, 9, H - 9, 6, 1, F.cyan);
  },
  post(g) { px(g, 13, 16, 2, 24, F.hullD); px(g, 13, 16, 1, 24, F.hullL); px(g, 13, 30, 2, 2, F.cyan); },
  boardLight: null,
  boardTrim(g, frame, ink) { px(g, 3, 2, 24, 1, ink); },
  boardGlow(g) { for (let yy = 4; yy < 16; yy += 2) px(g, 2, yy, 26, 1, 'rgba(64,224,240,.12)'); },
};

/* A hover-barge (featureart.js): a rounded hull with a stripe of the
 * feature's colour, a glass cockpit dome, a glowing cargo field under the
 * crates, and thrusters that pulse, trailing a shimmer. */
export function futureBarge(g, col, t) {
  const still = state.reduce, pulse = !still && blink(t, 200);
  disc(g, 36, 2, 12, { outline: P.o, fill: F.glass, light: F.cyanL, dark: F.glassD });
  px(g, 39, 5, 2, 1, P.white);
  px(g, 4, 10, 32, 1, 'rgba(64,224,240,.35)'); px(g, 4, 11, 32, 1, F.cyanD);
  [4, 35].forEach(cx => px(g, cx, 9, 1, 3, F.cyanL));
  for (let j = 12; j < 20; j++) {
    const a = j === 12 || j === 19 ? 3 : j === 13 || j === 18 ? 1 : 0, b = 48 - a;
    px(g, a, j, b - a, 1, P.o);
    if (j > 12 && j < 19) px(g, a + 1, j, b - a - 2, 1, j === 13 ? F.hullL : j === 15 ? col : j > 16 ? F.hullD : F.hull);
  }
  [14, 28].forEach(sx => px(g, sx, 13, 1, 5, 'rgba(0,0,0,.18)'));
  [[4, 14], [43, 14], [20, 17]].forEach(([rx, ry]) => px(g, rx, ry, 1, 1, F.rivet));
  [6, 20, 34].forEach(tx => px(g, tx, 20, 8, 1, pulse ? F.cyanL : F.cyan));
  px(g, 4, 21, 40, 1, 'rgba(64,224,240,.35)');
  if (!still) for (let k = 0; k < 3; k++) px(g, Math.floor(t / 90 + k * 2) % 6, 20 + (k % 2), 1, 1, F.cyanL);
}


/* Where an epic's flag hangs (shipped.js): on the dome's mast. */
export const FUTURE_HALL_POLE = [42, -31];
