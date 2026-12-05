/* ---------- The tally sign's figures and the list behind them ----------
 * A report's `tallies: [{id, label, count, list_url}]` (the village
 * protocol) is one sign where the road comes in (tallysign.js), a line per
 * tally reading its label and count; a click on a line fetches `list_url`
 * and shows the rows in the village's dialog. This decides the sign's size
 * and words and reads the list, with no DOM, so node tests it
 * (tools/village-tests/tallywords.test.mjs).
 *
 * Sizes are in scene pixels: a line is lettered in the 2× font at k = 1
 * (signboard.js), 4 per character, 6 per line. */
import { FONT2X } from './glyphs2x.js';
import { NAME_SIGN, textH, textW } from './signboard.js';
import { ageWords } from './ghpanellines.js';

/* At most this many lines on the sign; label letters kept; the board's padding. */
export const TALLY_SIGN = { lines: 8, label: 6, padX: 3, padY: 2, post: NAME_SIGN.post };

/* The tallies a village shows: each with an id, a label (the id when none)
 * and a whole count of 0 or more; up to TALLY_SIGN.lines of them. */
export function talliesOf(v) {
  const list = v && Array.isArray(v.tallies) ? v.tallies : [];
  return list.filter(t => t && (t.id != null || t.label)).slice(0, TALLY_SIGN.lines).map(t => ({
    id: t.id != null ? String(t.id) : String(t.label), label: String(t.label || t.id), count: tallyCount(t.count),
    list_url: typeof t.list_url === 'string' && t.list_url ? t.list_url : null }));
}
const tallyCount = n => (Number.isFinite(Number(n)) && Number(n) > 0 ? Math.floor(Number(n)) : 0);

/* The count as the sign letters it: whole below ten thousand, else "12K". */
export const countText = n => (n < 10000 ? String(n) : `${Math.floor(n / 1000)}K`);

/* The label as the sign letters it: capitals the font has, the first six. */
export const labelText = s => [...String(s || '').toUpperCase()].map(ch => (FONT2X[ch] ? ch : ' ')).join('').trim().slice(0, TALLY_SIGN.label).trimEnd();

/* One line of the sign: "RUNS 12", the count right after the label. */
export const tallyLine = t => `${labelText(t.label)} ${countText(t.count)}`.trim();

/* The sign for `v`'s tallies: { lines, w, board, h } in scene pixels (board:
 * the board's height; h: with its posts), or null with nothing to tally. */
export function tallySignFit(v) {
  const tallies = talliesOf(v);
  if (!tallies.length) return null;
  const lines = tallies.map(tallyLine), { padX, padY, post } = TALLY_SIGN;
  const w = textW(lines, 1) + 2 * padX, board = textH(lines, 1) + 2 * padY;
  return { lines, tallies, w, board, h: board + post };
}

/* The dialog's words for a tally: "12 runs". */
export const tallyWords = t => `${t.count} ${t.label}`;

/* The rows of a fetched list: the payload is an array, or an object with
 * `rows`, `items` or `list`; each row keeps id, name, state, phase, its last
 * activity and url, whatever else it carries. */
export function listRows(payload) {
  const list = Array.isArray(payload) ? payload : payload && (payload.rows || payload.items || payload.list);
  if (!Array.isArray(list)) return [];
  return list.filter(r => r && typeof r === 'object').map(r => ({
    id: r.id != null ? String(r.id) : r.number != null ? String(r.number) : '',
    name: String(r.name || r.title || ''),
    state: String(r.state || r.status || ''),
    phase: String(r.phase || r.stage || ''),
    last: String(r.last_activity || r.last_activity_at || r.updated_at || r.last || ''),
    url: typeof r.url === 'string' && r.url ? r.url : null,
  }));
}

/* A row's last activity for a reader: "5 min ago" from a timestamp, else the words as given. */
export function lastWords(last, now = Date.now()) {
  if (!last) return '';
  const w = ageWords(last, new Date(now).toISOString());
  return w == null ? last : w === '0 min' ? 'just now' : `${w} ago`;
}

/* The row's facts after its id and name: state, phase, last activity, the empty ones left out. */
export const rowFacts = (r, now = Date.now()) => [r.state, r.phase, lastWords(r.last, now)].filter(Boolean);
