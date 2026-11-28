/* ---------- Dusk: a theme to start yours from (#606) ----------
 * Copy this folder, rename it and its `id` to yours, and try it:
 *   cp -r tools/theme-template/dusk ~/.agents-ui/themes/mytheme
 *   node tools/village-tests/theme-check.mjs ~/.agents-ui/themes/mytheme
 *   agents-tui --headless --web-port 7890   # then /village?theme=mytheme
 * docs/village-themes.md has the whole slot list.
 *
 * It extends the Medieval theme, so every slot it doesn't define is the
 * village's: here only the ground and the cottages' roofs are its own.
 * agents-tui serves it at /village/themes/ext/<id>/, so the village's own
 * modules are three folders up ('../../../palette.js') and the theme
 * registry two ('../../registry.js'). Moved into src/web/village/themes/,
 * drop one '../' from each. Draw at 2×, inside detail(): the checker fails
 * a theme that paints in whole scene pixels. */
import { registerTheme } from '../../registry.js';
import { B } from '../../../sprites/houses.js';
import { detail } from '../../../detail.js';
import { px } from '../../../art2x.js';
import { hash } from '../../../palette.js';

const GROUND = '#3c5a48', GROUND_L = '#4e705a', GROUND_D = '#2c4436';
const ROOF = '#5a4a8a', ROOF_D = '#3c3064';

/* The ground: evening grass, speckled lighter and darker. ground(c, x, y,
 * w, h) fills a w × h box of scene pixels; detail() gives 2w × 2h to draw in. */
function ground(c, x0, y0, w, h) {
  detail(c, x0, y0, g => {
    px(g, 0, 0, 2 * w, 2 * h, GROUND);
    for (let y = 0; y < h; y += 2) for (let x = (y >> 1) % 2; x < w; x += 2) {
      const v = hash((x0 + x) >> 2, (y0 + y) >> 2);
      if (v < 0.2 || v > 0.85) px(g, 2 * x, 2 * y, 1, 1, v < 0.2 ? GROUND_D : GROUND_L);
    }
  });
}

export const DUSK = {
  id: 'dusk',
  name: 'Dusk',
  // Its place in the Style picker, after the built-in themes.
  order: 100,
  extends: 'medieval',
  ground,
  // The houses: the village's, with the cottage under a slate-violet roof.
  B: { ...B, cottage: (c, x, y, st, t) => B.cottage(c, x, y, st, t, ROOF, ROOF_D) },
};

registerTheme(DUSK);
