/* ---------- A feature's barge, and the fog over a stop, at 2× ----------
 * No DOM, so node tests it (tools/village-tests/featureart.test.mjs).
 * features.js draws them on the canal (#475): each is drawn inside detail()
 * (detail.js), in detail pixels, on the scene pixels its 1× art covered. */
import { state } from './state.js';
import { detail } from './detail.js';
import { px } from './art2x.js';

/* The barge (a truck downtown) for feature colour `col`, at scene (x, y),
 * which already carries its bob. The crates it carries are drawn over it.
 * The theme's `barge` slot (#609) draws it, barge(g, col, t) in detail
 * pixels: a wooden barge, a flatbed truck, a hover-barge. */
export function bargeArt(c, x, y, col, t) {
  detail(c, x, y, g => state.T.barge(g, col, t));
}

/* The fog over a stop nothing reports (#569): translucent, so the ship, the
 * river and the lighthouse show through it, and soft at its edges. The wash
 * is FOG_EDGE boxes, each inset a detail pixel inside the last and each
 * FOG_STEP opaque: one at the very edge, all of them over the middle. */
export const FOG_EDGE = 8, FOG_STEP = 0.06;
/* How opaque the wash is `d` detail pixels in from its edge. */
export const fogAlpha = d => 1 - (1 - FOG_STEP) ** Math.min(FOG_EDGE, Math.max(0, Math.floor(d) + 1));
/* The fog's colours, the theme's `fog` slot (#597): `wash` the r,g,b of its
 * boxes, `wisp` its light and dark wisps. One of the wash's boxes, in theme
 * `th`: */
export const fogWash = th => `rgba(${th.fog.wash},${FOG_STEP})`;

/* Fog over a w×h scene box at (x, y): the soft-edged wash, and layers of
 * faint wisps drifting slowly across it, each its own way, kept clear of
 * the box's edge so it stays soft. In theme `th` (the key draws it for the
 * theme it shows). */
export function fogArt(c, x, y, w, h, t, th = state.T) {
  const W = 2 * w, H = 2 * h, [light, dark] = th.fog.wisp, wash = fogWash(th);
  const m = Math.min(FOG_EDGE >> 1, W >> 2, H >> 2);
  const run = (g, a, b, j, col) => { a = Math.max(m, a); b = Math.min(W - m, b); if (b > a && j >= m && j < H - m) px(g, a, j, b - a, 1, col); };
  detail(c, x, y, g => {
    for (let k = 0; k < FOG_EDGE && 2 * k < W && 2 * k < H; k++) px(g, k, k, W - 2 * k, H - 2 * k, wash);
    for (let i = 0, Y = 6; Y + 4 <= H; i++, Y += 14) for (let n = 0; n < 2; n++) {
      const L = 16 + ((i * 7 + n * 11) % 3) * 6, span = W + L;
      const drift = state.reduce ? 0 : (i % 2 ? -1 : 1) * t / (170 + i * 50);
      const X = ((((n * W) >> 1) + i * 13 + drift) % span + span) % span - L, col = (i + n) % 2 ? dark : light;
      run(g, X + 3, X + L - 3, Y, col); run(g, X, X + L, Y + 1, col); run(g, X, X + L, Y + 2, col); run(g, X + 3, X + L - 3, Y + 3, col);
    }
  });
}
