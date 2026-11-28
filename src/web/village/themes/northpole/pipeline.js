/* The North Pole's pipeline art (#613): the environment row's stops are
 * rooftops, where the sleigh lands (#596). The theme's `env` slot
 * (themes/registry.js); envart.js draws the shape every theme shares
 * (the outline, the bay where the cargo stands, the keep's flag, the
 * sign's board and lettering) and asks for these. Everything stays in the
 * scene pixels the village's barn, keep and sign cover, so the failed flag,
 * the incident's flames and the smoke of a failed stop (envrow.js) land on
 * the roof as they do on the barn: the smoke rises from its chimneys.
 *   the warehouse  a rooftop: its upper slope under deep snow with two
 *                  brick chimneys standing in it, a ridge of snow hung
 *                  with icicles, and the lower slope of red tiles where
 *                  the presents wait (the bay, where the cargo stands);
 *   the keep       the capital's great chimney stack: brick, its top
 *                  heaped with snow, a hearth at its foot with stockings;
 *   the sign       a board with snow on its top on a candy-cane post,
 *                  a sprig of holly in its corner. */
import { P, SHADE } from '../../palette.js';
import { bricks, px } from '../../art2x.js';
import { icicles } from './buildings.js';
import { NPC } from './colours.js';

/* A brick chimney w across at (X, Y), h tall, standing in the roof: its
 * flue dark, snow heaped on its top. */
function roofChimney(g, X, Y, w, h) {
  px(g, X, Y, w, h, P.o);
  px(g, X + 1, Y + 1, w - 2, h - 1, P.barn);
  bricks(g, X + 1, Y + 3, w - 2, h - 3, 4, 2, P.barnD);
  px(g, X + w - 2, Y + 3, 1, h - 3, SHADE);
  px(g, X + 2, Y + 2, w - 4, 1, P.dark);
  px(g, X - 1, Y, w + 2, 2, P.o); px(g, X, Y, w, 1, P.white); px(g, X, Y + 1, w, 1, NPC.snowL);
}

export const NORTHPOLE_ENV = {
  roof: NPC.red, roofD: NPC.redD, roofL: NPC.snowL, wall: NPC.snow, wallD: NPC.snowS, bay: NPC.red,
  keep: P.barn, keepD: P.barnD, pole: NPC.red, poleL: P.white, knob: NPC.gold,
  roofArt(g, W, k) {
    // Red tiles in courses, showing under the snow only along the foot.
    bricks(g, 2, 3, W - 4, 12, 6, 3, k.roofD);
    // The snow: deep across the top, drifting down in lumps.
    px(g, 2, 2, W - 4, 6, NPC.snowL); px(g, 2, 2, W - 4, 1, P.white);
    for (let x = 2; x < W - 2; x += 5) px(g, x, 8, Math.min(4, W - 2 - x), 1 + ((x * 7) % 3), NPC.snowL);
    for (let x = 4; x < W - 2; x += 9) px(g, x, 7, 3, 1, NPC.snowS);
    // Two chimneys standing in it, under the two puffs of a failed stop's
    // smoke (envrow.js: scene x+10 and x+16).
    roofChimney(g, 17, 1, 8, 13);
    roofChimney(g, 29, 3, 6, 11);
  },
  eave(g, W) { px(g, 2, 14, W - 4, 1, NPC.snowL); },
  // The ridge between the two slopes: a bank of snow.
  wallArt(g, W) { px(g, 2, 16, W - 4, 1, P.white); px(g, 2, 17, W - 4, 1, NPC.snowS); },
  bayArt(g, W, H, k) {
    // The lower slope, where the presents wait: tiles in courses, snow
    // lying in patches on them, lit along its top edge.
    bricks(g, 4, 20, W - 8, H - 22, 6, 3, k.roofD);
    px(g, 4, 18, W - 8, 1, NPC.redD);
    for (let y = 22, n = 0; y < H - 4; y += 5, n++) {
      for (let x = 6 + (n % 2) * 7; x < W - 10; x += 14) px(g, x, y, 5 + (x + y) % 4, 2, NPC.snowL);
    }
    px(g, 4, H - 4, W - 8, 2, NPC.snowL); px(g, 4, H - 4, W - 8, 1, P.white);
    // Icicles from the ridge, drawn last so the slope doesn't cover them.
    icicles(g, 2, 18, W - 4);
  },
  // Snow heaped on the stack's top, where the village's keep has merlons.
  merlon: [NPC.snowL, P.white],
  keepArt(g, H, k) {
    // Brick courses, a band of corbelling under the snow, soot by the top.
    bricks(g, 2, 2, 20, H - 4, 6, 3, k.keepD);
    px(g, 2, 2, 20, 3, NPC.snowL); px(g, 2, 2, 20, 1, P.white);
    px(g, 2, 6, 20, 2, k.keepD); px(g, 2, 8, 20, 1, P.o);
    px(g, 4, 9, 6, 1, 'rgba(20,20,30,.3)'); px(g, 14, 9, 5, 1, 'rgba(20,20,30,.3)');
    px(g, 2, 2, 1, H - 4, P.red); px(g, 19, 9, 3, H - 11, SHADE);
    // The hearth at its foot, lit, and two stockings on the mantel.
    px(g, 5, H - 14, 14, 2, P.o); px(g, 6, H - 14, 12, 1, P.woodL);
    px(g, 6, H - 12, 12, 10, P.o); px(g, 7, H - 11, 10, 9, P.dark);
    px(g, 9, H - 6, 6, 3, '#f07020'); px(g, 10, H - 8, 4, 3, P.gold); px(g, 11, H - 9, 2, 1, P.lamp);
    [[7, NPC.red], [14, NPC.green]].forEach(([sx, col]) => {
      px(g, sx, H - 12, 3, 5, P.o); px(g, sx + 1, H - 12, 1, 4, col); px(g, sx + 1, H - 12, 1, 1, P.white);
    });
  },
  // The post a candy cane: white, striped red.
  post(g) {
    px(g, 13, 16, 2, 24, P.white);
    for (let y = 18; y < 40; y += 4) px(g, 13, y, 2, 2, NPC.red);
  },
  boardLight: 'rgba(255,255,240,.35)',
  // Snow along the board's top, dripping over its edge.
  boardTrim(g) {
    px(g, 1, 0, 28, 2, NPC.snowL); px(g, 2, 0, 26, 1, P.white);
    [4, 11, 19, 25].forEach(x => px(g, x, 2, 2, 1, NPC.snowL));
  },
  // A sprig of holly in its bottom corner.
  boardGlow(g) {
    px(g, 23, 13, 2, 2, NPC.green); px(g, 26, 13, 2, 2, NPC.greenD);
    px(g, 25, 14, 1, 1, NPC.red); px(g, 25, 15, 1, 1, NPC.red);
  },
};
