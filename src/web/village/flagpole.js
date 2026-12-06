/* ---------- A workstream's flags on a pole up the house's left side (#624) ----------
 * One cloth per entry in the adapter's `flags`, stacked down the pole and
 * sticking right, lettered in its colour with four characters of its label.
 * A running flag flutters, a waiting one droops under a mark, a still one
 * hangs flat. The words and geometry are in flagwords.js. */
import { registerLabels, registerLayer, tap } from './registry.js';
import { P, STATE } from './palette.js';
import { detail } from './detail.js';
import { px } from './art2x.js';
import { FLAG, FONT3, flagBlock, flagSlots, flagWave, houseFlags } from './flagwords.js';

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

/* Over the house's request flag and anything else at z 74 to 74.5, so every
 * label on a flag stays readable; the coins and barrel stand clear of the
 * block (houseSeats, coins.js, #628). */
registerLayer({ z: 75.2, draw(c, { v, lay }, t) {
  v.houses.forEach((h, i) => {
    const flags = houseFlags(h), b = flagBlock(lay.lots[i], flags.length);
    if (!b) return;
    const { slots, badge, more } = flagSlots(flags.length);
    detail(c, b.x, b.y, g => {
      px(g, 0, 0, FLAG.pole, b.len, P.o);
      px(g, 0, 0, 1, b.len, P.stone);
      slots.forEach((s, k) => cloth(g, s.x, s.y + 2, flags[k], t));
      if (badge) {
        px(g, badge.x, badge.y + 2, FLAG.w, FLAG.h, P.o);
        px(g, badge.x + 1, badge.y + 3, FLAG.w - 2, FLAG.h - 2, P.gold);
        letters(g, badge.x + 1, badge.y + 3, `+${Math.min(more, 999)}`, P.o);
      }
    });
    tap(b.x, b.y, b.w, b.h, { kind: 'house', i });
  });
} });

/* Names on the map keep clear of a house's flags. */
registerLabels(sc => sc.v.houses.map((h, i) => flagBlock(sc.L.lots[i], houseFlags(h).length))
  .filter(Boolean).map(b => ({ avoid: { x: b.x, y: b.y, w: b.w, h: b.h } })), 36);
