/* ---------- The flagpole on a house (village protocol `flags`) ----------
 * A pole up the house's left side, a flag per entry stacked down it and
 * sticking right, each lettered with its label in its colour: one column
 * where the pole holds them all, else two, and a "+N" badge for the rest
 * (flagwords.js decides the places). A running flag flies, its tip lifting
 * and falling; a waiting one droops at the tip under a dark mark; a still
 * one hangs flat. A house with no flags draws as it always did. Clicking a
 * flag opens its own dialog; the house's lists them. */
import { state } from './state.js';
import { P, STATE, blink } from './palette.js';
import { detail } from './detail.js';
import { px } from './art2x.js';
import { badge, badgeSize } from './scenery.js';
import { registerHit, registerKey, registerLayer, tap } from './registry.js';
import { houseName } from './dialogs.js';
import { FLAG, FLAG_FONT, flagLayout, flagLine, flagLetters, flagTitle, flagsOf } from './flagwords.js';

/* Where the pole stands, from the house's lot, and how tall: the lot's
 * height, from just over the roof to the doorstep (detail pixels). */
export const FLAGPOLE = { dx: 2, dy: -9, h: 52 };

/* One flag's cloth at detail (x, y) with its letters: the tip moves with
 * `state` and `t` (nothing moves with motion reduced). */
export function flagArt(g, f, t) {
  const lift = f.state === 'running' && !state.reduce ? (blink(t, 240) ? -1 : 0) : 0;
  for (let i = 0; i < f.w; i++) {
    // The cloth's outer third is the tip: it lifts when flying, sags when waiting.
    const tip = i >= f.w - 6, dy = tip ? (f.state === 'waiting' ? 1 : lift) : 0;
    px(g, f.x + i, f.y + dy, 1, f.h, f.colour);
  }
  [...f.text].forEach((ch, j) => {
    const rows = FLAG_FONT[ch];
    if (!rows) return;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (rows[r * 3 + c] === '1') px(g, f.x + 1 + j * FLAG.cell + c, f.y + r, 1, 1, f.ink);
  });
  if (f.state === 'waiting') px(g, f.x + f.w - 1, f.y - 1, 1, 1, STATE.blocked);
}

/* The pole and its flags at scene (x, y), `poleH` detail pixels tall. */
export function flagpoleArt(c, x, y, flags, poleH, t) {
  const lay = flagLayout(flags, poleH);
  detail(c, x, y, g => {
    px(g, 0, 0, FLAG.pole, poleH, P.o); px(g, 0, 0, 1, poleH, P.stone);
    lay.flags.forEach(f => flagArt(g, f, t + f.k * 97));
  });
  return lay;
}

registerLayer({ z: 74.1, draw(c, { v, lay }, t) {
  v.houses.forEach((h, i) => {
    const lot = lay.lots[i], flags = flagsOf(h);
    if (!lot || !flags.length) return;
    const x = lot.x + FLAGPOLE.dx, y = lot.y + FLAGPOLE.dy;
    const placed = flagpoleArt(c, x, y, flags, FLAGPOLE.h, t + i * 311);
    placed.flags.forEach(f => tap(x + f.x / 2, y + f.y / 2, f.w / 2, f.h / 2, { kind: 'flag', i, k: f.k }));
    if (placed.more) {
      const bx = x + placed.w / 2 + 1, by = y + FLAGPOLE.h / 2 - 7, { w, h } = badgeSize(placed.more);
      badge(c, bx, by, placed.more);
      tap(bx - 1, by - 2, w, h, { kind: 'house', i });
    }
  });
} });

registerHit({ kind: 'flag', dialog(o, sc) {
  const v = sc.v, h = v.houses[o.i], f = h && flagsOf(h)[o.k];
  if (!f) return null;
  return { title: flagTitle(f), line: flagLine(f),
    meta: [f.id != null ? `Flag: ${f.id}` : null, `On ${houseName(v, h)}`, `Letters: ${flagLetters(f) || '—'}`] };
} });

registerKey({ group: 'On a house: its flags', order: 73, rows: () => [
  [c => flagpoleArt(c, 2, 1, [{ id: 'a', label: 'RUN', color: '#40b8e8', state: 'running' }], 10, 0), 'A flag flying, its tip lifting: what it stands for is running', 12],
  [c => flagpoleArt(c, 2, 1, [{ id: 'b', label: 'WAIT', color: '#f8d040', state: 'waiting' }], 10, 0), 'Drooping under a dark mark: waiting on a person', 12],
  [c => flagpoleArt(c, 2, 1, [{ id: 'c', label: 'IDLE', color: '#9898a8', state: 'still' }], 10, 0), 'Hanging flat: nothing running (click a flag for its words)', 12],
] });
