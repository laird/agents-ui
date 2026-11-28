/* ---------- The village sign's lettering (#602) ----------
 * No DOM, so node tests it (tools/village-tests/signboard.test.mjs).
 *
 * The project's name on a big sign where the road comes in (namesign.js):
 * the biggest text on the map, in the 2× font (glyphs2x.js) blown up `k`
 * times. A name is fitted to the room it has, never cut short: at k = 2 on
 * one line or two, else at k = 1 on as many lines as it takes. Lines break
 * after a "-", "_", "." or "/" where they can, mid-word only when a word is
 * longer than a line.
 *
 * Sizes are in scene pixels unless they say detail pixels (half a scene
 * pixel, detail.js). */
import { FONT2X } from './glyphs2x.js';
import { px } from './art2x.js';
import { P } from './palette.js';

/* The marks a repo name has that the font doesn't, 6 by 10 like it. */
export const SIGN_MARKS = {
  '-': ['......', '......', '......', '......', '######', '######', '......', '......', '......', '......'],
  '.': ['......', '......', '......', '......', '......', '......', '......', '......', '..##..', '..##..'],
  '_': ['......', '......', '......', '......', '......', '......', '......', '......', '......', '######'],
  '/': ['....##', '....##', '...##.', '...##.', '..##..', '..##..', '.##...', '.##...', '##....', '##....'],
};
const glyphOf = ch => FONT2X[ch] || SIGN_MARKS[ch] || null;

/* Where the sign stands: just under the main road (y 50-56), from the map's
 * west edge, where the road comes in. Its padding round the letters, the
 * posts it stands on under the board, and the room left under it for the
 * first row's roofs. */
export const NAME_SIGN = { x: 6, y: 57, padX: 3, padY: 2, post: 4, below: 8 };

/* The name as the sign letters it: capitals, anything the font can't draw
 * (a space included) a blank cell. */
export const signLetters = name => [...String(name || '').toUpperCase()].map(ch => (glyphOf(ch) ? ch : ' ')).join('');

/* `text` in lines of at most `n` characters, breaking after a separator
 * where one falls in the line, else at `n`. Nothing is dropped. */
export function wrapName(text, n) {
  const lines = [];
  let rest = text;
  while (rest.length > n) {
    let cut = -1;
    for (let i = n; i > 0; i--) if ('-_./ '.includes(rest[i - 1])) { cut = i; break; }
    if (cut <= 0) cut = n;
    lines.push(rest.slice(0, cut).replace(/ +$/, ''));
    rest = rest.slice(cut).replace(/^ +/, '');
  }
  if (rest || !lines.length) lines.push(rest);
  return lines;
}

/* Width and height of `lines` lettered at k, in scene pixels: a cell is 4k
 * across (3k of ink), a line 5k tall with k between lines. */
export const textW = (lines, k) => Math.max(...lines.map(l => l.length)) * 4 * k - k;
export const textH = (lines, k) => lines.length * 6 * k - k;

/* The sign for `name` in at most `maxW` scene pixels across: { k, lines,
 * w, board, h } (board: the board's height; h: with its posts), or null
 * for a village with no name. */
export function nameSignFit(name, maxW) {
  const text = signLetters(name).trim();
  if (!text) return null;
  const { padX, padY, post } = NAME_SIGN, room = Math.max(4, maxW - 2 * padX);
  const per = k => Math.max(1, Math.floor((room + k) / (4 * k)));
  let k = 2, lines = wrapName(text, per(2));
  if (lines.length > 2) { k = 1; lines = wrapName(text, per(1)); }
  const w = textW(lines, k) + 2 * padX, board = textH(lines, k) + 2 * padY;
  return { k, lines, w, board, h: board + post };
}

/* The sign's room on a map whose road down to the quay is at `roadX`: the
 * fit, and the band it takes above the houses (0 with no sign). */
export function nameSignBand(name, roadX) {
  const fit = nameSignFit(name, roadX - 3 - NAME_SIGN.x);
  return { fit, band: fit ? fit.h + NAME_SIGN.below : 0 };
}

/* Two posts under a board `W` detail pixels wide, from detail y `top` to
 * `H`, 6 pixels in from each edge: `cols` [their colour, their lit side]. */
export function signPosts(g, W, top, H, cols) {
  [6, W - 10].forEach(x => {
    px(g, x, top, 4, H - top, P.o);
    px(g, x + 1, top, 2, H - top, cols[0]);
    px(g, x + 1, top, 1, H - top, cols[1]);
  });
}

/* Letter `fit` onto a board `bw` detail pixels wide, its text area's top at
 * detail y `y0`, each line centred, in `ink`; `shade` (optional) a pixel
 * under each stroke, for letters burnt or painted on. */
export function letterSign(g, fit, bw, y0, ink, shade = null) {
  const { k, lines } = fit;
  lines.forEach((line, j) => {
    const lw = 2 * (line.length * 4 * k - k), x0 = (bw - lw) >> 1, y = y0 + j * 12 * k;
    [...line].forEach((ch, i) => {
      const rows = glyphOf(ch);
      if (!rows) return;
      const gx = x0 + i * 8 * k;
      rows.forEach((row, r) => {
        for (let c = 0; c < row.length;) {
          if (row[c] !== '#') { c++; continue; }
          let e = c;
          while (row[e] === '#') e++;
          if (shade) px(g, gx + c * k, y + r * k + k, (e - c) * k, k, shade);
          px(g, gx + c * k, y + r * k, (e - c) * k, k, ink);
          c = e;
        }
      });
    });
  });
}
