/* The Modern business district's pipeline art (#609): a feature's flag, the
 * crate the gate handed back, the environment row's depot, glass tower and
 * LED panel, the flatbed truck on the road and where
 * an epic's flag hangs on headquarters. Each is a theme slot
 * (themes/registry.js); the feature modules draw the shape every theme
 * shares and ask for these. */
import { P, R, SHADE, SHINE, blink } from '../../palette.js';
import { state } from '../../state.js';
import { disc, px } from '../../art2x.js';
import { CRATE_W } from '../../crates.js';
import { MC, MLIT, MSHADE } from './houses.js';

/* A feature's flag (bannerart.js): a concrete foot, a steel pole, a plain
 * cloth, and the spec at its foot a clipboard. */
export const MODERN_BANNER = {
  foot(d) { px(d, -4, 46, 10, 4, P.o); px(d, -3, 47, 8, 2, MC.concrete); px(d, -3, 47, 8, 1, MC.concreteL); },
  pole: MC.steel, cap: MC.steel, tail: false, hem: SHADE,
  spec(d) {
    px(d, 8, 36, 14, 14, P.o); px(d, 9, 37, 12, 12, MC.boxD); px(d, 10, 39, 10, 10, P.white);
    px(d, 12, 36, 6, 3, MC.steel); px(d, 13, 36, 4, 1, MC.concreteL);
    px(d, 11, 41, 7, 1, MC.concreteD); px(d, 11, 43, 8, 1, MC.concreteD); px(d, 11, 45, 4, 1, MC.concreteD); px(d, 16, 46, 2, 1, P.seal);
  },
};

/* The crate dressed for rework (bounceart.js): a red REJECTED stamp boxed
 * round its number, inked a touch unevenly, and a cross on its lid. */
export function modernRework(d) {
  R(d, 0, 1, CRATE_W, 1, P.p0); R(d, 0, 7, CRATE_W, 1, P.p0);
  R(d, 0, 1, 1, 7, P.p0); R(d, CRATE_W - 1, 1, 1, 7, P.p0);
  R(d, 3, 7, 2, 1, '#f06060'); R(d, 8, 1, 2, 1, '#f06060');
  [[CRATE_W, -3], [CRATE_W + 1, -2], [CRATE_W + 2, -1], [CRATE_W + 2, -3], [CRATE_W, -1]].forEach(([sx, sy]) => R(d, sx, sy, 1, 1, P.p0));
}
/* Broken boards by a house whose crate bounced: the same planks as the village's. */
export const MODERN_DEBRIS = [P.plank, P.woodL, P.woodD];

/* The environment row (envart.js): a depot with a corrugated roof and a
 * half-raised shutter, a glass tower, an LED panel on a steel post. */
export const MODERN_ENV = {
  roof: MC.steel, roofD: MC.steelD, roofL: MC.concrete, wall: MC.concrete, wallD: MC.concreteD, bay: MC.asphaltD,
  keep: MC.glass, keepD: MC.glassD, pole: MC.steelD, poleL: MC.steel, knob: P.gold,
  roofArt(g, W, k) {
    for (let xx = 3; xx < W - 3; xx += 3) { px(g, xx, 3, 1, 11, k.roofD); px(g, xx + 1, 3, 1, 11, SHINE); }
    px(g, 2, 2, W - 4, 1, MC.concreteL);
  },
  eave() {},
  wallArt(g, W, k) { for (let xx = 4; xx < W - 3; xx += 3) px(g, xx, 16, 1, 2, k.wallD); },
  bayArt(g, W, H) {
    // The roller shutter, rolled half up, and hazard stripes on the rails.
    px(g, 4, 18, W - 8, 4, MC.steel); px(g, 4, 19, W - 8, 1, MC.steelD); px(g, 4, 21, W - 8, 1, MC.steelD);
    for (let yy = 22; yy < H - 2; yy += 4) { px(g, 4, yy, 1, 2, MC.crane); px(g, W - 5, yy, 1, 2, MC.crane); }
  },
  merlon: [MC.concrete, MC.concreteL],
  keepArt(g, H) {
    // A glass curtain wall: steel mullions and floors, a streak of sky in it.
    for (let xx = 7; xx < 22; xx += 5) px(g, xx, 2, 1, H - 4, MC.steelD);
    for (let yy = 7; yy < H - 2; yy += 6) px(g, 2, yy, 20, 1, MC.steelD);
    for (let j = 0; j < H - 12; j++) px(g, 3 + ((j * 2) % 18), 3 + j, 2, 1, j % 18 < 6 ? MC.glassL : 'rgba(168,208,240,.35)');
    [[3, 8], [13, 20], [8, 32], [18, 44]].forEach(([wx, wy]) => { if (wy < H - 12) px(g, wx, wy, 4, 5, P.lamp); });
    px(g, 19, 2, 3, H - 4, SHADE);
    px(g, 7, H - 10, 10, 8, P.o); px(g, 8, H - 9, 8, 7, MC.glassD); px(g, 12, H - 9, 1, 7, MC.steel);
  },
  post(g) { px(g, 13, 16, 2, 24, MC.steel); px(g, 13, 16, 1, 24, MC.concreteL); },
  boardLight: null,
  boardTrim() {},
  boardGlow(g) { px(g, 24, 2, 3, 1, 'rgba(255,255,255,.5)'); },
};

/* A flatbed truck downtown (featureart.js): a steel bed with the feature's
 * stripe, a green tarp strapped over the load, a white cab with a glinting
 * windscreen and a headlamp, and three wheels whose hubs turn. */
export function modernBarge(g, col, t) {
  px(g, 0, 12, 40, 8, P.o); px(g, 1, 13, 38, 6, MC.steel); px(g, 1, 13, 38, 1, MLIT);
  px(g, 1, 15, 38, 2, col); px(g, 1, 17, 38, 1, MC.steelD);
  px(g, 3, 11, 34, 4, P.o); px(g, 4, 11, 32, 3, MC.tarp); px(g, 4, 13, 32, 1, MC.tarpD);
  [10, 22, 33].forEach(sx => px(g, sx, 11, 1, 4, MC.crane));
  // The cab, its top corner rounded.
  px(g, 38, 2, 10, 1, P.o); px(g, 38, 3, 12, 17, P.o); px(g, 39, 4, 10, 14, P.white);
  px(g, 41, 4, 8, 6, P.o); px(g, 42, 5, 6, 4, MC.glassL); px(g, 43, 5, 2, 1, P.white); px(g, 45, 6, 1, 1, P.white);
  px(g, 40, 11, 1, 7, MSHADE); px(g, 42, 12, 2, 1, MC.steelD); px(g, 39, 16, 10, 1, MSHADE);
  px(g, 48, 13, 1, 2, P.lamp); px(g, 38, 18, 12, 2, MC.steelD);
  const turn = !state.reduce && blink(t, 300);
  [6, 28, 42].forEach(wx => {
    disc(g, wx, 18, 6, { outline: P.o, fill: MC.asphaltD, light: MC.steelD, dark: P.o });
    px(g, wx + 2, 20, 2, 2, MC.concrete); px(g, wx + (turn ? 3 : 2), turn ? 21 : 20, 1, 1, MC.concreteL);
  });
}


/* Where an epic's flag hangs (shipped.js): beside the tower's spire. */
export const MODERN_HALL_POLE = [42, -34];
