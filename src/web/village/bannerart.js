/* ---------- A feature's flag (banner) ----------
 * No DOM, so node tests it (tools/village-tests/envart.test.mjs). Drawn by
 * features.js in the banner strip and by the Key. Redrawn at 2× (#475), it
 * keeps its 1× footprint (art2x.js). */
import { state } from './state.js';
import { P, blink } from './palette.js';
import { digits } from './scenery.js';
import { detail } from './detail.js';
import { disc, px } from './art2x.js';

/* A flag on a pole, drawn in detail pixels (detail.js) on the scene pixels
 * its 1× art covered (#475): swallowtail cloth in the feature's own colour,
 * always (#406), rippling gently with folds in shadow; a red pennant when a
 * subtask is stuck; and once live a gold finial and sparkles, never a gold
 * cloth. The spec lies at its foot: a scroll in the village, a clipboard
 * downtown, a data pad in the future. Its issue number is on the cloth in
 * the 2× font (#441, #456). The foot, pole, cap, hem, swallowtail and spec
 * are the theme's `banner` slot (#609). */
export function drawBanner(c, g, on, t) {
  const { x, y, f } = g, col = g.col, still = state.reduce, look = state.T.banner;
  const stuck = (f.stuck || []).length > 0, top = stuck ? y - 7 : y - 1, T = (top - y) * 2;
  detail(c, x, y, d => {
    // The foot of the pole, and the pole.
    look.foot(d);
    px(d, 0, T, 2, 46 - T, P.o); px(d, 1, T + 1, 1, 45 - T, look.pole);
    if (f.live) { disc(d, -2, T - 6, 6, { outline: P.o, fill: P.gold, light: '#fff4b0', dark: '#c09020' }); px(d, 0, T - 5, 1, 1, P.white); }
    else px(d, 0, T - 2, 2, 2, look.cap);
    // The cloth, a column at a time: in a trough of the ripple a column's top
    // dips a detail pixel and it is in shadow; its foot stays on the 1× hem.
    // The swallowtail is cut out.
    const phase = still ? 0 : Math.floor(t / 180) % 12;
    for (let cx = 2; cx < 30; cx++) {
      const s = cx > 6 && (cx + 12 - phase) % 12 < 6 ? 1 : 0, cut = look.tail ? Math.max(0, cx - 26) : 0;
      const runs = cut ? [[s, 10 + s - cut], [10 + s + cut, 20]] : [[s, 20]];
      for (const [a, b] of runs) {
        px(d, cx, a, 1, b - a, P.o);
        if (cx === 29 || b - a < 3) continue;
        px(d, cx, a + 1, 1, b - a - 2, col);
        if (a === s) px(d, cx, a + 1, 1, 1, P.white);
        if (b === 20) px(d, cx, b - 3, 1, 1, look.hem);
        if (s) px(d, cx, a + 2, 1, b - a - 5, 'rgba(12,20,36,.16)');
      }
    }
    if (String(f.number).length > 3 || f.number < 0) { px(d, 8, 8, 12, 2, P.white); px(d, 8, 12, 8, 2, P.white); }
    if (stuck) {
      const L = 14 + (!still && blink(t, 260) ? 2 : 0);
      for (let j = 0; j < 8; j++) {
        const len = L - Math.max(0, Math.abs(j - 3.5) - 0.5) * 3;
        px(d, 2, -14 + j, len, 1, P.o);
        if (j > 0 && j < 7) px(d, 2, -14 + j, len - 2, 1, j === 1 ? '#ff7060' : P.p0);
      }
    }
    // The spec at its foot.
    look.spec(d);
    if (f.live && !still) for (let k = 0; k < 3; k++) if (blink(t + k * 170, 220)) { const X = 6 + k * 10, Y = -6 - (k % 2) * 4; px(d, X, Y, 2, 2, P.gold); px(d, X, Y, 1, 1, P.white); }
    if (on) {
      const o = !still && blink(t, 400) ? col : P.white;
      px(d, -6, -18, 40, 2, o); px(d, -6, 52, 40, 2, o); px(d, -6, -18, 2, 72, o); px(d, 32, -18, 2, 72, o);
    }
  });
  if (String(f.number).length <= 3 && f.number >= 0) digits(c, x + 2, y + 2, f.number, P.white);
}
