/* ---------- The North Pole's ground, roads, ice and pines (#597) ----------
 * Each theme slot here draws wholly at 2×, in detail() (detail.js), in the
 * box the Medieval theme's slot fills, so the map lays out as before:
 *   ground   snow with drifts and sparkles;
 *   road     packed snow with sled-runner tracks, a candy-cane post where
 *            a road begins and ends (where roads meet);
 *   yard     snow-dusted flagstones;
 *   channel  water the caller calls the sea (`kind` 'sea': the environment
 *            row's, the overview's) is the Arctic sea, with floes and small
 *            icebergs drifting; a river or canal is frozen, with cracks and
 *            a skater now and then;
 *   tree     a snowy pine with twinkling fairy lights;
 *   decor    a snowman, a candy cane, holly, a lantern, a sled, a snowy log;
 *   border   a snowbank round the village.
 * With motion reduced nothing moves: the skater, the floes and the lights
 * hold still. */
import { state, now } from '../../state.js';
import { P, SHADE, blink, hash } from '../../palette.js';
import { detail } from '../../detail.js';
import { bricks, disc, dither, lobes, px } from '../../art2x.js';
import { NPC } from './colours.js';

export function npGround(c, x0, y0, w, h) {
  detail(c, x0, y0, g => {
    const W = 2 * w, H = 2 * h;
    px(g, 0, 0, W, H, NPC.snow);
    // Drifts: broad, soft patches of blue shade and bright snow, dithered.
    for (let y = 0; y < h; y += 2) for (let x = (y >> 1) % 2; x < w; x += 2) {
      const sx = x0 + x, sy = y0 + y, v = hash(sx >> 3, sy >> 3) * 0.6 + hash(sx >> 2, sy >> 2) * 0.4;
      if (v < 0.22 || v > 0.84) px(g, 2 * x + ((sx + sy) & 1), 2 * y + ((sx >> 1) & 1), 1, 1, v < 0.22 ? NPC.snowS : NPC.snowL);
    }
    // A drift's crest over its shadow, and sparkles: a glint, or a little star.
    for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) {
      const v = hash(x0 + x, y0 + y), X = 2 * x, Y = 2 * y;
      if (v < 0.04 && X + 6 <= W && Y + 2 <= H) { px(g, X, Y + 1, 6, 1, NPC.snowS); px(g, X + 1, Y, 4, 1, NPC.snowL); }
      else if (v > 0.99 && X + 3 <= W && Y + 3 <= H) { px(g, X, Y + 1, 3, 1, NPC.iceL); px(g, X + 1, Y, 1, 3, NPC.iceL); px(g, X + 1, Y + 1, 1, 1, P.white); }
      else if (v > 0.975) px(g, X + 1, Y + 1, 1, 1, P.white);
    }
  });
}

/* A candy-cane post, `h` detail pixels tall from (x, y): red and white bands. */
const cane = (g, x, y, h) => {
  px(g, x - 1, y, 4, h, P.o);
  for (let j = 1; j < h - 1; j++) px(g, x, y + j, 2, 1, ((j >> 1) % 2) ? NPC.red : P.white);
};

export function npRoad(c, x0, y0, w, h) {
  detail(c, x0, y0, g => {
    const W = 2 * w, H = 2 * h;
    px(g, 0, 0, W, H, NPC.packed);
    dither(g, 1, 1, W - 2, H - 2, 3, (x, y) => (hash(x0 * 2 + x, y0 * 2 + y + 5) < 0.3 ? NPC.packedD : null));
    if (w > h && h >= 4) {
      // Snow banked along both edges, and two runners' tracks down the middle.
      px(g, 0, 0, W, 1, P.white); px(g, 0, 1, W, 1, NPC.snowL); px(g, 0, H - 1, W, 1, NPC.snowS);
      px(g, 0, Math.round(H * 0.38), W, 1, NPC.track); px(g, 0, Math.round(H * 0.62), W, 1, NPC.track);
      if (w >= 16) { cane(g, 2, 0, Math.min(H, 8)); cane(g, W - 4, 0, Math.min(H, 8)); }
    }
    if (h > w && w >= 4) {
      px(g, 0, 0, 1, H, P.white); px(g, 1, 0, 1, H, NPC.snowL); px(g, W - 1, 0, 1, H, NPC.snowS);
      px(g, Math.round(W * 0.38), 0, 1, H, NPC.track); px(g, Math.round(W * 0.62), 0, 1, H, NPC.track);
      if (h >= 16) { cane(g, 1, 1, 8); cane(g, 1, H - 9, 8); }
    }
  });
}

export function npYard(c, x0, y0, w, h) {
  detail(c, x0, y0, g => {
    const W = 2 * w, H = 2 * h;
    px(g, 0, 0, W, H, NPC.flag);
    bricks(g, 0, 0, W, H, 10, 6, NPC.flagD);
    // Snow lying on the stones, thickest at their tops, and a frosted edge.
    for (let y = 0; y < H; y += 6) for (let x = (y / 6) % 2 ? 5 : 0; x < W; x += 10) {
      const v = hash(x0 * 2 + x, y0 * 2 + y);
      if (v < 0.7) px(g, x + 1, y, Math.min(v < 0.35 ? 8 : 4, W - x - 1), 1, NPC.snowL);
      if (v < 0.3 && y + 1 < H) px(g, x + 2, y + 1, Math.min(5, W - x - 2), 1, NPC.snow);
    }
    px(g, 0, 0, W, 1, P.white); px(g, 0, H - 1, W, 1, NPC.snowS);
  });
}

/* A small iceberg, 12 by 10 detail pixels from (x, y): a peak lit on the
 * left, shaded down its right, a dark line where it meets the water. */
const iceberg = (g, x, y) => {
  [[4, 3], [3, 5], [2, 7], [1, 9], [0, 11], [0, 12]].forEach(([dx, w], j) => {
    px(g, x + dx, y + j, w, 1, P.o);
    if (w > 2) { px(g, x + dx + 1, y + j, (w >> 1) - 1, 1, P.white); px(g, x + dx + (w >> 1), y + j, (w >> 1) - 1 + (w & 1), 1, NPC.iceL); }
  });
  px(g, x + 6, y + 2, 1, 3, NPC.ice);
  px(g, x - 1, y + 6, 14, 1, NPC.seaD);
};
/* A floe, 8 by 3: a flat plate of ice on the swell. */
const floe = (g, x, y) => { px(g, x, y, 8, 3, P.o); px(g, x + 1, y, 6, 1, P.white); px(g, x + 1, y + 1, 6, 1, NPC.iceL); };
/* A skater, 4 by 9, mid-glide: a red hat and scarf, dark coat, a blade. */
const skater = (g, x, y, lean) => {
  px(g, x + 1, y, 2, 2, NPC.red); px(g, x + 1, y + 2, 2, 2, P.skin);
  px(g, x, y + 4, 4, 3, P.o); px(g, x + 1, y + 4, 2, 1, NPC.scarf);
  px(g, x + lean, y + 7, 1, 1, P.o); px(g, x + 3 - lean, y + 7, 1, 1, P.o);
  px(g, x - 1, y + 8, 6, 1, P.stoneL);
};

export function npChannel(c, x0, y0, w, h, t, flow, kind) {
  t = state.reduce ? 0 : t;
  detail(c, x0, y0, g => {
    const W = 2 * w, H = 2 * h;
    if (kind === 'sea') {
      // The Arctic sea: dark water, a swell, and ice drifting along it.
      px(g, 0, 0, W, H, NPC.sea); px(g, 0, 0, W, 2, NPC.seaD); px(g, 0, H - 2, W, 2, NPC.seaD);
      const off = Math.floor(t / 90 * flow) % 12;
      for (let y = 4; y < H - 3; y += 5) for (let x = ((y * 7) % 12) - 12 + off; x < W; x += 12) if (x >= 0) px(g, x, y, Math.min(4, W - x), 1, NPC.seaL);
      const span = W + 24, drift = Math.floor(t / 400 * flow);
      for (let i = 0; i * 40 < W; i++) {
        const v = hash(x0 + i * 13, y0 + 7), X = ((Math.floor(v * span) + drift + i * 40) % span) - 12;
        const Y = 3 + Math.floor(hash(i, y0) * Math.max(1, H - 14));
        if (X < 1 || X + 14 > W) continue;
        if (v < 0.4) iceberg(g, X, Y); else floe(g, X, Y + 4);
      }
      return;
    }
    // Frozen: ice, pale down the middle, banked with snow, cracked here and there.
    px(g, 0, 0, W, H, NPC.ice);
    const along = w >= h;
    if (along) { if (H >= 8) px(g, 0, 3, W, H - 6, NPC.iceL); px(g, 0, 0, W, 2, NPC.snowL); px(g, 0, H - 2, W, 2, NPC.snowS); }
    else { if (W >= 8) px(g, 3, 0, W - 6, H, NPC.iceL); px(g, 0, 0, 2, H, NPC.snowL); px(g, W - 2, 0, 2, H, NPC.snowS); }
    const L = along ? W : H, A = along ? H : W;
    for (let k = 6; k + 8 < L; k += 14) {
      const v = hash(x0 + k, y0 + k);
      if (v > 0.55) continue;
      // A crack: a few steps of a jagged line across the ice; and a sheen.
      let a = 3 + Math.floor(v * Math.max(1, A - 8));
      for (let s = 0; s < 6; s++, a += (hash(k, s) < 0.5 ? 1 : -1)) {
        a = Math.max(2, Math.min(A - 3, a));
        along ? px(g, k + s, a, 1, 1, NPC.crack) : px(g, a, k + s, 1, 1, NPC.crack);
      }
      along ? px(g, k + 8, 4, 3, 1, P.white) : px(g, 4, k + 8, 1, 3, P.white);
    }
    // Now and then a skater gliding back and forth along a long stretch.
    if (along && W >= 60 && H >= 14 && hash(x0, y0) < 0.6) {
      const run = W - 12, p = Math.floor(t / 40) % (2 * run), X = 4 + (p < run ? p : 2 * run - p);
      skater(g, X, (H >> 1) - 5, p < run ? 0 : 1);
    }
  });
}

/* A snowy pine, in the box the Medieval tree fills: three tiers, snow
 * along each one's lower edge, a star on top and fairy lights that twinkle
 * in turn (all lit, and still, with motion reduced). */
const TIERS = [[0, 7, 4], [5, 8, 6], [11, 9, 8]];
export function npTree(c, x, y) {
  const t = now();
  detail(c, x, y, g => {
    px(g, 6, 22, 14, 1, SHADE); px(g, 4, 23, 18, 2, SHADE);
    px(g, 10, 19, 4, 5, P.o); px(g, 11, 19, 2, 4, NPC.bark);
    for (const [ty, th, hw] of TIERS) for (let j = 0; j < th; j++) {
      const half = Math.max(1, Math.round(1 + (hw - 1) * j / (th - 1))), x0 = 12 - half, w = 2 * half;
      px(g, x0, 2 + ty + j, w, 1, P.o);
      if (w <= 2) continue;
      px(g, x0 + 1, 2 + ty + j, half - 1, 1, j === th - 1 ? NPC.snowL : NPC.pineL);
      px(g, 12, 2 + ty + j, half - 1, 1, j === th - 1 ? NPC.snowS : NPC.pine);
      if (j === th - 2) for (let k = x0 + 1; k < x0 + w - 1; k += 3) px(g, k, 2 + ty + j, 2, 1, P.white);
    }
    px(g, 11, 0, 2, 3, NPC.gold); px(g, 10, 1, 4, 1, NPC.gold);
    [[9, 7], [14, 10], [8, 14], [15, 16], [11, 18], [13, 6]].forEach(([dx, dy], i) => {
      const on = state.reduce || blink(t + x * 19 + i * 260, 900);
      px(g, dx, dy, 1, 1, on ? NPC.bulbs[(i + x) % 4] : NPC.pineD);
    });
  });
}

/* The decorations, each 16 by 14 detail pixels from (x, y). */
const DECOR = [
  g => { // snowman: two snowballs, coal eyes and buttons, a carrot nose, a scarf, a hat
    px(g, 3, 13, 10, 1, SHADE);
    disc(g, 4, 7, 7, { outline: P.o, fill: NPC.snow, light: P.white, dark: NPC.snowS });
    disc(g, 5, 2, 6, { outline: P.o, fill: NPC.snow, light: P.white, dark: NPC.snowS });
    px(g, 7, 4, 1, 1, NPC.coal); px(g, 9, 4, 1, 1, NPC.coal); px(g, 10, 5, 2, 1, NPC.carrot);
    px(g, 5, 7, 6, 1, NPC.scarf); px(g, 9, 8, 1, 2, NPC.scarf);
    px(g, 8, 9, 1, 1, NPC.coal); px(g, 8, 11, 1, 1, NPC.coal);
    px(g, 6, 0, 5, 2, P.o); px(g, 5, 2, 7, 1, P.o);
  },
  g => { // candy cane: a striped staff with its hook, in a drift
    px(g, 4, 12, 9, 1, SHADE);
    cane(g, 7, 2, 11);
    px(g, 7, 0, 6, 3, P.o); px(g, 8, 1, 2, 1, P.white); px(g, 10, 1, 2, 1, NPC.red); px(g, 11, 2, 1, 2, P.o);
    px(g, 4, 12, 8, 2, NPC.snowL); px(g, 5, 11, 6, 1, P.white);
  },
  g => { // holly: dark leaves under a cap of snow, red berries with a glint
    px(g, 2, 12, 13, 1, SHADE);
    lobes(g, [[0, 3, 9], [6, 3, 9], [3, 1, 9]], { outline: P.o, fill: NPC.greenD, light: NPC.green, dark: NPC.pineD });
    px(g, 4, 1, 6, 1, P.white); px(g, 2, 3, 4, 1, NPC.snowL); px(g, 9, 3, 5, 1, NPC.snowL);
    [[6, 6], [8, 7], [7, 5]].forEach(([bx, by]) => { px(g, bx, by, 2, 2, NPC.red); px(g, bx, by, 1, 1, '#f8a0a0'); });
  },
  g => { // lantern on a post, lit, snow on its cap
    px(g, 5, 13, 7, 1, SHADE);
    px(g, 7, 7, 2, 7, P.o); px(g, 7, 7, 1, 6, P.woodD);
    px(g, 5, 2, 6, 6, P.o); px(g, 6, 3, 4, 4, P.lamp); px(g, 7, 4, 1, 2, P.white);
    px(g, 4, 1, 8, 1, NPC.snowL); px(g, 5, 0, 6, 1, P.white);
  },
  g => { // sled: a red deck on curled runners, its rope trailing
    px(g, 1, 12, 14, 1, SHADE);
    px(g, 2, 5, 12, 4, P.o); px(g, 3, 6, 10, 2, NPC.red); px(g, 3, 6, 10, 1, '#f05050');
    px(g, 3, 9, 1, 2, P.o); px(g, 12, 9, 1, 2, P.o); px(g, 1, 11, 14, 1, P.stoneD); px(g, 0, 10, 1, 1, P.stoneD);
    px(g, 13, 7, 1, 1, P.o); px(g, 14, 8, 2, 1, '#d8b070');
  },
  g => { // a log under snow
    px(g, 1, 12, 12, 1, SHADE);
    px(g, 0, 5, 12, 7, P.o); px(g, 1, 6, 10, 5, P.wood); px(g, 1, 9, 10, 1, P.woodD); px(g, 3, 7, 4, 1, P.woodD);
    px(g, 10, 6, 3, 5, P.o); px(g, 11, 7, 1, 3, P.plank);
    px(g, 0, 4, 12, 2, P.white); px(g, 2, 3, 7, 1, NPC.snowL);
  },
];
export const npDecor = (c, x, y, k) => detail(c, x, y, DECOR[Math.min(k, DECOR.length - 1)]);

/* A snowbank where the Medieval theme grows its hedge: drifts lit on top,
 * shaded below, the odd sparkle, and the outline along its inner edge. */
const bank = (g, x0, y0, w, h) => {
  px(g, x0, y0, w, h, NPC.snowS);
  for (let y = 0; y < h; y += 2) for (let x = (y % 4) ? 2 : 0; x < w; x += 4) {
    const X = x0 + x, Y = y0 + y, v = hash(X, Y);
    px(g, X, Y, Math.min(3, w - x), 1, v < 0.5 ? NPC.snowL : NPC.snow);
    if (v > 0.96) px(g, X + 1, Y, 1, 1, P.white);
    else if (v < 0.12 && y + 1 < h) px(g, X, Y + 1, 1, 1, NPC.snowD);
  }
};
export const npBorder = (c, W, H) => {
  detail(c, 0, 0, g => {
    const X = 2 * W, Y = 2 * H;
    bank(g, 0, Y - 4, X, 4); bank(g, 0, 22, 6, Y - 26); bank(g, X - 6, 22, 6, Y - 26);
    px(g, 0, Y - 6, X, 2, NPC.snowD); px(g, 6, Y - 6, X - 12, 2, P.o); px(g, 6, 22, 2, Y - 28, P.o); px(g, X - 8, 22, 2, Y - 28, P.o);
  });
};
