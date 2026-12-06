/* ---------- A report's tallies, in words and geometry (#626) ----------
 * An adapter's `tallies` ([{id, label, count, list_url}]) stand on one sign
 * by the road where it comes into the village (tallysign.js), opposite the
 * village's name sign: a line per tally, its label and its count. A click
 * on a line has the browser fetch `list_url` and lists its rows (id, name,
 * state, phase, last activity, each linking its `url`) in a dialog.
 * No DOM, so node tests it (tools/village-tests/tallywords.test.mjs).
 *
 * Lines are lettered in the 3x5 font the flags use (flagwords.js), 4
 * detail pixels a character. */
import { FONT3 } from './flagwords.js';

/* The sign, in detail pixels unless named: padding round the lines, the
 * pitch between them, how many it shows, then its posts and the gap below
 * it (scene pixels). The gap clears the "!" a waiting house raises under
 * it: alarms.js's ALARM is 19 tall and stands 2 above the house, and the
 * sign's top is 3 above the band, so 19 more keeps the alarm off the lines. */
export const TALLY_SIGN = { padX: 3, padY: 3, pitch: 7, max: 5, post: 4, below: 19, gap: 3 };

/* Letters the font can write, in capitals; anything else is a blank cell. */
const capsOnly = s => [...String(s || '').toUpperCase()].map(ch => (FONT3[ch] ? ch : ' ')).join('').replace(/\s+/g, ' ').trim();

/* A count that stays short on the sign. */
export const countText = n => {
  const v = Math.max(0, Math.floor(Number(n) || 0));
  return v > 9999 ? '9999+' : String(v);
};

/* The sign's lines: one per tally with an id, at most TALLY_SIGN.max; past
 * that, the last line counts the rest ("+3") and opens nothing. */
export function tallyLines(tallies) {
  const list = Array.isArray(tallies) ? tallies.filter(t => t && String(t.id || '').trim()) : [];
  const line = t => ({ id: String(t.id), label: capsOnly(t.label || t.id), count: countText(t.count), listUrl: tallyUrl(t.list_url), title: String(t.label || t.id) });
  if (list.length <= TALLY_SIGN.max) return list.map(line);
  const shown = list.slice(0, TALLY_SIGN.max - 1).map(line);
  return [...shown, { id: '', label: `+${list.length - shown.length}`, count: '', listUrl: null, more: true }];
}

/* Each line's text, `chars` wide: the label cut to fit, the count right-aligned. */
export function lineText(l, chars) {
  if (l.more) return l.label.slice(0, chars);
  const room = Math.max(1, chars - l.count.length - 1);
  const label = l.label.slice(0, room);
  return label + ' '.repeat(Math.max(1, chars - label.length - l.count.length)) + l.count;
}

/* Where the sign stands and how big it is, in scene pixels: from `x0`, no
 * wider than up to `xEnd`, `y` its top. Null with no tallies or no room. */
export function tallySignFit(tallies, x0, xEnd, y) {
  const lines = tallyLines(tallies);
  if (!lines.length) return null;
  const { padX, padY, pitch, post } = TALLY_SIGN;
  const want = Math.max(...lines.map(l => (l.more ? l.label.length : l.label.length + 1 + l.count.length)));
  const fits = Math.floor(((xEnd - x0) * 2 - 2 * padX + 1) / 4);
  const chars = Math.min(want, fits);
  if (chars < 3) return null;
  const wD = 2 * padX + chars * 4 - 1, boardD = 2 * padY + lines.length * pitch - 2;
  return {
    x: x0, y, chars, lines: lines.map(l => ({ ...l, text: lineText(l, chars) })),
    wD, boardD, w: Math.ceil(wD / 2), board: Math.ceil(boardD / 2), h: Math.ceil(boardD / 2) + post,
  };
}

/* Each line's click target, in scene pixels. */
export function lineRects(fit) {
  if (!fit) return [];
  const { padY, pitch } = TALLY_SIGN;
  return fit.lines.map((l, k) => ({ k, x: fit.x, y: fit.y + (padY + k * pitch - 1) / 2, w: fit.w, h: pitch / 2 }));
}

/* A link the dialog may open: http(s), or a path on this server. */
export function tallyUrl(u) {
  const s = String(u || '').trim();
  if (/^https?:\/\/[^\s]+$/i.test(s)) return s;
  // A path on this server; never `//host` or `/\host`, which a browser reads as another host.
  if (/^\/(?![/\\])[^\s\\]*$/.test(s)) return s;
  return null;
}

/* The rows a list_url answered: a list, or `{rows}` / `{items}`; at most
 * `cap`. Each row {id, name, state, phase, last, url}, url only when safe. */
export const ROWS_CAP = 50;
const rowList = json => (Array.isArray(json) ? json : json && (Array.isArray(json.rows) ? json.rows : Array.isArray(json.items) ? json.items : null));
/* How many rows the answer has in all, counting only real rows. */
export function tallyRowCount(json) {
  const list = rowList(json);
  return list ? list.filter(r => r && typeof r === 'object').length : 0;
}
export function tallyRows(json, cap = ROWS_CAP) {
  const list = rowList(json);
  if (!list) return null;
  const str = v => (v == null ? '' : String(v)).trim();
  return list.filter(r => r && typeof r === 'object').slice(0, cap).map(r => ({
    id: str(r.id), name: str(r.name), state: str(r.state), phase: str(r.phase),
    last: str(r.last_activity ?? r.last ?? r.updated_at), url: tallyUrl(r.url),
  }));
}

/* A row in words: "#42 · checkout · running · review · 5m ago". */
export const tallyRowWords = r => [r.id && (/^\d+$/.test(r.id) ? '#' + r.id : r.id), r.name, r.state, r.phase, r.last].filter(Boolean).join(' · ') || '(no details)';

/* What the dialog says when there is nothing to list. */
export function emptyWords(kind, total) {
  if (kind === 'error') return 'Could not load the list. The adapter must serve it on this origin or with CORS headers.';
  if (kind === 'bad') return 'The list was not in a form the village reads (a JSON list of rows).';
  if (kind === 'none') return 'No list for this tally.';
  return total ? `Showing ${ROWS_CAP} of ${total}.` : 'The list is empty.';
}
