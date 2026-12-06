/* ---------- A workstream's flags on a pole up the house's left side (#624) ----------
 * One cloth per entry in the adapter's `flags`, stacked down the pole and
 * sticking right, lettered in its colour with four characters of its label.
 * A running flag flutters, a waiting one droops under a mark, a still one
 * hangs flat. The words and geometry are in flagwords.js. */
import { registerLayer, tap } from './registry.js';
import { P, STATE } from './palette.js';
import { detail } from './detail.js';
import { px } from './art2x.js';
import { FLAG, FONT3, flagSlots, flagWave, houseFlags, poleLength } from './flagwords.js';

/* Where the pole stands, from the house's lot, in scene pixels: its foot on
 * the ground at the house's left corner. */
export const FLAGPOLE = { dx: -1, foot: 18 };

/* Letters in the 3x5 font from (x, y), a 4-pixel cell each. */
function letters(g, x, y, text, col) {
  [...text].forEach((ch, j) => (FONT3[ch] || []).forEach((row, r) => {
    for (let i = 0; i < 3; i++) if (row[i] === '#') px(g, x + j * 4 + i, y + r, 1, 1, col);
  }));
}

/* One cloth at (x, y): the outline, the colour, the letters, then its state. */
function cloth(g, x, y, f, t) {
  const wave = flagWave(f.state, t), droop = f.state === 'waiting' ? 1 : 0;
  const half = FLAG.w >> 1;
  px(g, x, y, half, FLAG.h, P.o);
  px(g, x + half, y + wave + droop, FLAG.w - half, FLAG.h, P.o);
  px(g, x, y + 1, half, FLAG.h - 2, f.color);
  px(g, x + half, y + 1 + wave + droop, FLAG.w - half - 1, FLAG.h - 2, f.color);
  // The mark a waiting flag droops under, along its top edge.
  if (f.state === 'waiting') px(g, x, y, FLAG.w, 1, STATE.blocked);
  letters(g, x + 1, y + 1, f.text, f.ink);
}

registerLayer({ z: 74.4, draw(c, { v, lay }, t) {
  v.houses.forEach((h, i) => {
    const lot = lay.lots[i], flags = houseFlags(h);
    if (!lot || !flags.length) return;
    const { slots, badge, more } = flagSlots(flags.length);
    const len = poleLength(flags.length);
    // In scene pixels: the pole's foot on the ground, its top `len` above.
    const x = lot.x + FLAGPOLE.dx, top = lot.y + FLAGPOLE.foot - (len >> 1);
    detail(c, x, top, g => {
      px(g, 0, 0, FLAG.pole, len, P.o);
      px(g, 0, 0, 1, len, P.stone);
      slots.forEach((s, k) => cloth(g, s.x, s.y + 2, flags[k], t));
      if (badge) {
        px(g, badge.x, badge.y + 2, FLAG.w, FLAG.h, P.o);
        px(g, badge.x + 1, badge.y + 3, FLAG.w - 2, FLAG.h - 2, P.gold);
        letters(g, badge.x + 1, badge.y + 3, `+${Math.min(more, 999)}`, P.o);
      }
    });
    const cols = more || flags.length > FLAG.perCol ? 2 : 1;
    tap(x, top, (FLAG.pole + cols * FLAG.colPitch) >> 1, len >> 1, { kind: 'house', i });
  });
} });
