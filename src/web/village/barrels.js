/* ---------- Context barrels ----------
 * How much of its context window each house's agent has used (`context_pct`,
 * from the status line under its input box): a barrel beside the house, and
 * beside the hall for the manager, filling as the context does. Green below
 * 70%, amber to 90%, red from 90%, flashing from 95%: an agent there is about
 * to wedge (Claude Code stops at about 97%). Downtown it is a fuel gauge, in
 * the future a battery. No barrel when the context is unknown. Drawn at 2×
 * (#457): tools/village-tests/barrels.test.mjs paints it under node. */
import { state } from './state.js';
import { P, R, blink } from './palette.js';
import { detail } from './detail.js';
import { registerKey, registerLayer, tap } from './registry.js';
import { fxContext, fxOn } from './controlfx.js';
import { houseSeats } from './coins.js';
import { houseFlags } from './flagwords.js';

export const CTX_WARN = 70, CTX_FULL = 90, CTX_WEDGE = 95;
/* The fill's colour at `pct`, and whether it flashes. */
export function contextColour(pct) {
  return pct >= CTX_FULL ? P.p0 : pct >= CTX_WARN ? '#f0a020' : '#38c848';
}
/* "context 82% of 1M", with what it means near the top. */
export function contextWords(h) {
  if (h.context_pct == null) return null;
  const of = h.context_window ? ` of ${h.context_window}` : '';
  const note = h.context_pct >= CTX_WEDGE ? ': about to run out and wedge' : h.context_pct >= CTX_FULL ? ': nearly full' : '';
  return `Context ${h.context_pct}%${of}${note}`;
}
/* A barrel's footprint, in detail pixels (detail.js): 4×8 scene pixels, as
 * it has always stood, redrawn at 2× (#457). Its level fills a window of
 * BARREL_ROWS detail rows, from the bottom. */
export const BARREL_W = 8, BARREL_H = 16, BARREL_ROWS = 12;
/* How many of the window's rows are filled at `pct`. */
export const barrelFill = pct => Math.round(BARREL_ROWS * Math.max(0, Math.min(100, pct)) / 100);
/* The level, in the window x 2–5 and rows 2–13, with a lighter surface on top. */
function barrelLevel(d, fill, col) {
  if (!fill) return;
  R(d, 2, 14 - fill, 4, fill, col);
  R(d, 2, 14 - fill, 4, 1, 'rgba(255,255,255,.35)');
}
/* A barrel 4 wide and 8 tall at scene (x, y), filled to `pct` from the bottom. */
export function barrel(c, x, y, pct, t, theme = state.T) {
  const fill = barrelFill(pct);
  const flash = pct >= CTX_WEDGE && !state.reduce && blink(t, 300);
  const col = flash ? P.white : contextColour(pct);
  detail(c, x, y, d => {
    // Each theme's barrel (its `barrel` slot, themes/<id>/economy.js), with
    // the level drawn in its window.
    theme.barrel(d, () => barrelLevel(d, fill, col), { w: BARREL_W, h: BARREL_H });
  });
}

registerLayer({ z: 74, draw(c, { v, lay }, t) {
  v.houses.forEach((h, i) => {
    const lot = lay.lots[i];
    if (!lot || h.context_pct == null) return;
    // At the lot's right edge, or clear of the house's flags (#628, coins.js).
    const { x, y } = houseSeats(lot, houseFlags(h).length).barrel;
    // A restart just sent empties it at once (#507, controlfx.js).
    barrel(c, x, y, fxContext(fxOn(v.project, h, t), h.context_pct), t + i * 97);
    tap(x, y - 1, 4, 9, { kind: 'house', i });
  });
  const m = v.manager;
  if (m && m.context_pct != null && m.status !== 'stopped') {
    barrel(c, lay.hallX + 34, 30, m.context_pct, t);
    tap(lay.hallX + 34, 29, 4, 9, { kind: 'hall' });
  }
} });

/* The Key: what a barrel's level and colour mean (registerKey, so key.js needs no edit). */
registerKey({ group: "Beside a house: its agent's context", order: 10, rows: theme => [
  [c => barrel(c, 5, 3, 40, 0, theme), `Under ${CTX_WARN}% used: plenty left, a third full and green`],
  [c => barrel(c, 5, 3, 80, 0, theme), `${CTX_WARN}% to ${CTX_FULL}%: getting full, amber`],
  [c => barrel(c, 5, 3, 97, 0, theme), `${CTX_FULL}% or more, red; flashing from ${CTX_WEDGE}%: about to wedge`],
  [c => theme.B.cottage(c, 3, 5, 'idle', 0), 'No barrel: no status line to read the context from', 22]
] });
