/* ---------- A house's flags, in words and in their places ----------
 * A report's `flags: [{id, label, color, state}]` on a workstream (the
 * village protocol) is a pole on the house with a flag per entry, stacked
 * down it, sticking right (flagpole.js draws them). This decides the
 * geometry and the words, with no DOM, so node tests it
 * (tools/village-tests/flagwords.test.mjs).
 *
 * Sizes are in detail pixels (detail.js: two to a scene pixel). A label is
 * lettered in a 3×5 font, four characters wide, so a flag's cloth is 17 by
 * 5; flags stack at a pitch of 6. A pole of `poleH` holds floor(poleH / 6)
 * flags in a column: all of them in one where the pole is tall enough, else
 * two columns side by side, and a "+N" badge for any that still don't fit. */
import { FEATURE_COLS, P } from './palette.js';

/* The cloth and the stack. */
export const FLAG = { chars: 4, cell: 4, w: 17, h: 5, pitch: 6, pole: 2, gap: 1, cols: 2 };

/* A 3×5 font: capitals, digits and a few marks, each 15 cells row by row. */
export const FLAG_FONT = {
  A: '010101111101101', B: '110101110101110', C: '111100100100111', D: '110101101101110', E: '111100111100111',
  F: '111100111100100', G: '111100101101111', H: '101101111101101', I: '111010010010111', J: '001001001101111',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '111101101101111',
  P: '111101111100100', Q: '111101101111001', R: '110101110101101', S: '111100111001111', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111',
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
  5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111',
  '-': '000000111000000', '+': '000010111010000', '.': '000000000000010', '/': '001001010100100', ' ': '000000000000000',
};

/* The flags a house flies: the list, each with an id, or none. */
export const flagsOf = h => ((h && Array.isArray(h.flags)) ? h.flags : []).filter(f => f && (f.id != null || f.label));

/* The label on the cloth: the label (else the id) in capitals, anything the
 * font lacks a blank, the first four characters. */
export function flagLetters(f) {
  const raw = String((f && (f.label || f.id)) || '').trim().toUpperCase();
  return [...raw].map(ch => (FLAG_FONT[ch] ? ch : ' ')).join('').slice(0, FLAG.chars).trimEnd();
}

/* The flag's state in the three words the page draws: running, waiting, still. */
export function flagState(f) {
  const s = String((f && f.state) || '').trim().toLowerCase();
  if (['running', 'working', 'busy', 'active', 'executing', 'starting'].includes(s)) return 'running';
  if (['waiting', 'blocked', 'stalled', 'paused', 'needs_input', 'awaiting'].includes(s)) return 'waiting';
  return 'still';
}

/* A colour the canvas can take: `#rgb` or `#rrggbb` from the report, else
 * one of the feature palette by the flag's place. */
const FLAG_HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
export const flagColour = (f, k = 0) => (f && FLAG_HEX.test(String(f.color || '')) ? String(f.color).toLowerCase() : FEATURE_COLS[k % FEATURE_COLS.length]);

/* Dark ink on a light cloth, light ink on a dark one. */
export function flagInk(colour) {
  let hex = String(colour).slice(1);
  if (hex.length === 3) hex = [...hex].map(ch => ch + ch).join('');
  const n = parseInt(hex, 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55 ? P.o : P.white;
}

/* Where `n` flags go on a pole `poleH` tall: how many fit in a column, how
 * many columns are used, how many rows the stack has, and how many are
 * left over for the badge. One column when it holds them all, else two. */
export function flagColumns(n, poleH) {
  const per = Math.max(1, Math.floor(poleH / FLAG.pitch));
  const cols = n <= per ? 1 : FLAG.cols;
  const rows = Math.min(per, Math.ceil(n / cols));
  return { per, cols, rows, shown: Math.min(n, cols * rows), more: Math.max(0, n - cols * rows) };
}

/* Each shown flag's place: { k, col, row, x, y, text, colour, ink, state },
 * in detail pixels from the pole's top-left (x, y). Column 0 hugs the pole;
 * column 1 stands a gap to its right. The stack fills column 0 first. */
export function flagLayout(flags, poleH, x = 0, y = 0) {
  const n = flags.length, { cols, rows, shown, more } = flagColumns(n, poleH);
  const out = [];
  for (let k = 0; k < shown; k++) {
    const col = Math.floor(k / rows), row = k % rows, f = flags[k];
    out.push({ k, col, row, x: x + FLAG.pole + col * (FLAG.w + FLAG.gap), y: y + FLAG.gap + row * FLAG.pitch,
      w: FLAG.w, h: FLAG.h, text: flagLetters(f), colour: flagColour(f, k), ink: flagInk(flagColour(f, k)), state: flagState(f) });
  }
  return { cols, rows, flags: out, more, w: FLAG.pole + cols * FLAG.w + (cols - 1) * FLAG.gap, h: poleH };
}

/* The house dialog's line: "Flags: 16 · 3 running · 2 waiting", or null without any. */
export function flagWords(h) {
  const fl = flagsOf(h);
  if (!fl.length) return null;
  const n = s => fl.filter(f => flagState(f) === s).length, running = n('running'), waiting = n('waiting');
  return `Flags: ${fl.length}${running ? ` · ${running} running` : ''}${waiting ? ` · ${waiting} waiting` : ''}`;
}

/* One flag's own dialog words: its title and its state line. */
export const flagTitle = f => `${(f && (f.label || f.id)) || 'flag'} · flag`;
export const flagLine = f => ({ running: 'Running', waiting: 'Waiting on a person', still: 'Nothing running' })[flagState(f)];
