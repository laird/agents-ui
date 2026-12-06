/* ---------- Coins by the door: each house's token use (#515, for #496) ----------
 * How many tokens each house's agent has used today (`tokens.today` on the
 * house, read from Claude Code's transcripts, usage.rs, #514): a stack of
 * coins at the house's front corner, one more coin each time the day's use
 * doubles past a million, up to COIN_MAX. Downtown it is a parking meter whose
 * window fills, in the future a stack of glowing credit chips. No stack when
 * the field is absent (a remote village, a non-Claude runtime) or nothing was
 * used today. The house's dialog says today's use and its current issue's,
 * with the breakdown (tokenWords). A house spending fast with no commits is
 * worth a look; it pairs with the context barrel (barrels.js). Drawn at 2×:
 * tools/village-tests/coins.test.mjs paints it under node. */
import { state } from './state.js';
import { detail } from './detail.js';
import { registerKey, registerLayer, tap } from './registry.js';
import { FLAG, flagBlock, flagSlots, houseFlags } from './flagwords.js';

/* The tallest stack, and the use that earns the first coin. */
export const COIN_MAX = 8, COIN_FIRST = 1e6;
/* Coins for `total` tokens: none for nothing, one up to two million, then one
 * more per doubling, capped at COIN_MAX. Token use runs from thousands to
 * hundreds of millions a day, so a straight scale would hide all but the top. */
export function coinCount(total) {
  if (!Number.isFinite(total) || total <= 0) return 0;
  return Math.max(1, Math.min(COIN_MAX, 1 + Math.floor(Math.log2(total / COIN_FIRST))));
}

/* 262, 262k, 90.4M, 1.2B. */
export function tokenCount(n) {
  if (!Number.isFinite(n)) return '?';
  if (n < 1e3) return String(n);
  const UNITS = ['k', 'M', 'B'];
  let k = Math.min(UNITS.length - 1, Math.floor(Math.log10(n) / 3) - 1);
  const round = x => (x >= 100 ? Math.round(x) : Math.round(x * 10) / 10);
  let x = round(n / 10 ** (3 * (k + 1)));
  // 999,960 rounds to 1000k: say it in the next unit up, 1M.
  if (x >= 1000 && k < UNITS.length - 1) { k += 1; x = round(n / 10 ** (3 * (k + 1))); }
  return `${x}${UNITS[k]}`;
}

const breakdown = t => `${tokenCount(t.output)} out, ${tokenCount(t.input)} in, ${tokenCount(t.cache_write)} cache write, ${tokenCount(t.cache_read)} cache read`;

/* The dialog's lines: today's use, then the current issue's (all of it), each
 * with its breakdown. Nothing when the house has no token count. */
export function tokenWords(h) {
  const tk = h && h.tokens;
  if (!tk || !tk.today) return [];
  const out = [`Tokens today: ${tokenCount(tk.today.total)} (${breakdown(tk.today)})`];
  if (h.issue && tk.issue) out.push(`Tokens on #${h.issue}: ${tokenCount(tk.issue.total)} (${breakdown(tk.issue)})`);
  return out;
}

/* A stack's footprint, in detail pixels: 6 wide, 2 rows per coin, standing
 * on scene (x, y + COIN_MAX) so a taller stack grows up, not down. */
export const COIN_W = 6, COIN_ROWS = 2;

/* `n` coins at scene (x, y): the stack's base is COIN_MAX scene pixels down. */
export function coins(c, x, y, n, theme = state.T) {
  if (!n) return;
  detail(c, x, y, d => {
    // Each theme's stack (its `coins` slot, themes/<id>/economy.js), on the
    // ground COIN_MAX * 2 detail rows down.
    theme.coins(d, n, { base: COIN_MAX * 2, w: COIN_W, rows: COIN_ROWS, max: COIN_MAX });
  });
}

/* Where a house's coins and context barrel stand (#628), each {x, y} in
 * scene pixels, the top left of its column: the coins 3×COIN_MAX, the barrel
 * 4×8 (barrels.js). Both stand on the house's front edge (lot.y + 16): the
 * coins against its front left corner, the barrel at the lot's right edge;
 * the house's name label starts just below (lot.y + 17), and the house to
 * the left's barrel ends at the lot's edge.
 *
 * A house flying `nFlags` flags (flagpole.js, #624) has its flag block over
 * that corner, and the flags draw on top so every label stays readable. So
 * the coins step right of a one-column block. A two-column block covers the
 * house's whole front: both stand under the second column while its cloths
 * end above them, and past that (fifteen flags or more) just right of the
 * block, the barrel on top of the coins. */
const BARREL = { w: 4, h: 8 };
export function houseSeats(lot, nFlags = 0) {
  const front = lot.y + 16;
  const coinsAt = { x: lot.x, y: front - COIN_MAX }, barrelAt = { x: lot.x + 16, y: front - BARREL.h };
  const b = flagBlock(lot, nFlags);
  if (!b) return { coins: coinsAt, barrel: barrelAt };
  const right = b.x + b.w;
  if (nFlags <= FLAG.perCol) return { coins: { ...coinsAt, x: right + 1 }, barrel: barrelAt };
  // The second column's lowest cloth: slots (and the "+N" badge) past the first column.
  const { slots, badge } = flagSlots(nFlags);
  const rows2 = slots.length + (badge ? 1 : 0) - FLAG.perCol;
  // Cloths are drawn 2 detail rows down the pole (flagpole.js); a detail pixel is half a scene pixel.
  const clothsEnd = b.y + ((rows2 - 1) * FLAG.pitch + 2 + FLAG.h) / 2;
  const col2 = b.x + Math.ceil((FLAG.pole + FLAG.colPitch) / 2);
  // The barrel's click starts a pixel above it (barrels.js), so leave that clear too.
  if (clothsEnd <= Math.min(coinsAt.y, barrelAt.y - 1)) {
    return { coins: { ...coinsAt, x: col2 + 1 }, barrel: { ...barrelAt, x: right - BARREL.w } };
  }
  return { coins: { ...coinsAt, x: right }, barrel: { x: right, y: coinsAt.y - BARREL.h - 1 } };
}

registerLayer({ z: 74.5, draw(c, { v, lay }) {
  v.houses.forEach((h, i) => {
    const lot = lay.lots[i], n = coinCount(h.tokens && h.tokens.today && h.tokens.today.total);
    if (!lot || !n) return;
    const { x, y } = houseSeats(lot, houseFlags(h).length).coins;
    coins(c, x, y, n);
    // The whole column, so the meter downtown (always full height) is clickable too.
    tap(x, y, 3, COIN_MAX, { kind: 'house', i });
  });
} });

/* The Key: what a stack's height means (registerKey, so key.js needs no edit). */
registerKey({ group: "Beside a house: its token use", order: 72, rows: theme => [
  [c => coins(c, 5, 3, 1, theme), 'One coin: up to 2 million tokens today'],
  [c => coins(c, 5, 3, 5, theme), 'One more each time the day\'s use doubles: 5 coins, 16–32 million'],
  [c => coins(c, 5, 3, COIN_MAX, theme), `${COIN_MAX} coins: 128 million or more`],
] });
