/* ---------- A workstream's flags, in words and geometry (#624) ----------
 * An adapter's `flags` ([{id, label, color, state}]) fly on a pole up the
 * house's left side (flagpole.js), one cloth per entry stacked down it,
 * lettered with four characters of its label in a 3x5 font on the 2× grid.
 * No DOM, so node tests it (tools/village-tests/flagwords.test.mjs).
 *
 * Everything here is in detail pixels (half a scene pixel; detail.js). */

/* Digits and capitals, 3 wide and 5 tall, '#' for ink: small enough that
 * eight flags fit a house's height, still readable at default zoom. */
export const FONT3 = {
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'],
  2: ['##.', '..#', '.#.', '#..', '###'], 3: ['##.', '..#', '.#.', '..#', '##.'],
  4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '##.', '..#', '##.'],
  6: ['.##', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'],
  8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '##.'],
  A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'],
  C: ['.##', '#..', '#..', '#..', '.##'], D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'], F: ['###', '#..', '##.', '#..', '#..'],
  G: ['.##', '#..', '#.#', '#.#', '.##'], H: ['#.#', '#.#', '###', '#.#', '#.#'],
  I: ['###', '.#.', '.#.', '.#.', '###'], J: ['..#', '..#', '..#', '#.#', '.#.'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'], L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#.#', '###', '###', '#.#', '#.#'], N: ['##.', '#.#', '#.#', '#.#', '#.#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'], P: ['##.', '#.#', '##.', '#..', '#..'],
  Q: ['.#.', '#.#', '#.#', '##.', '.##'], R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'], V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
  W: ['#.#', '#.#', '###', '###', '#.#'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], Z: ['###', '..#', '.#.', '#..', '###'],
  '+': ['...', '.#.', '###', '.#.', '...'],
};

/* The geometry, in detail pixels: the pole's width, a cloth's size (a pad,
 * four 3-pixel letters a pixel apart), the pitch between flags and between
 * columns, how many a column holds and how many a house shows at most. */
export const FLAG = { pole: 2, w: 17, h: 7, pitch: 8, colPitch: 18, perCol: 8, cols: 2, chars: 4 };
export const FLAG_MAX = FLAG.perCol * FLAG.cols;

/* The state words: `running` (raised and moving), `waiting` (drooping under
 * a mark), `still` (nothing running; the default). The agent-state words
 * are accepted too, as the rest of the protocol takes them. */
const RUNNING = ['running', 'working', 'busy', 'active', 'thinking', 'executing', 'in_progress', 'starting', 'launching'];
const WAITING = ['waiting', 'blocked', 'needs_input', 'input', 'waiting_for_human', 'awaiting', 'approval', 'paused'];
export function flagState(s) {
  const w = String(s || '').trim().toLowerCase();
  if (RUNNING.includes(w)) return 'running';
  if (WAITING.includes(w)) return 'waiting';
  return 'still';
}

/* Four characters of the label the font can write, in capitals; the id when
 * the label has none. */
export function flagLetters(f) {
  const pick = s => [...String(s || '').toUpperCase()].filter(ch => FONT3[ch]).slice(0, FLAG.chars).join('');
  return pick(f && f.label) || pick(f && f.id);
}

/* The cloth's colour: a #rgb or #rrggbb the adapter gave, or parchment. */
export const FLAG_DEFAULT = '#e8d8b0';
export function flagColor(c) {
  const s = String(c || '').trim();
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s) ? s.toLowerCase() : FLAG_DEFAULT;
}

/* Dark letters on a light cloth, light letters on a dark one. */
export function inkFor(hex) {
  let h = flagColor(hex).slice(1);
  if (h.length === 3) h = [...h].map(d => d + d).join('');
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 140 ? '#202030' : '#f8f8f0';
}

/* The flags a house flies, cleaned: each with its text, colour, ink and
 * state. A flag with nothing to write is left off. */
export function houseFlags(h) {
  const list = h && Array.isArray(h.flags) ? h.flags : [];
  return list.map(f => ({ id: String(f.id || ''), text: flagLetters(f), color: flagColor(f.color), ink: inkFor(f.color), state: flagState(f.state) }))
    .filter(f => f.text);
}

/* Where each of `n` flags goes: up to eight in one column, sixteen in two.
 * Past sixteen the last slot is a "+N" badge counting the rest, so nothing
 * overlaps. Each slot is {col, row, x, y} from the pole's top, x to the
 * cloth's left edge; `more` is the badge's count (0 for none). */
export function flagSlots(n) {
  const count = Math.max(0, Math.floor(Number(n) || 0));
  const shown = count > FLAG_MAX ? FLAG_MAX - 1 : count;
  const slot = i => {
    const col = Math.floor(i / FLAG.perCol), row = i % FLAG.perCol;
    return { col, row, x: FLAG.pole + col * FLAG.colPitch, y: row * FLAG.pitch };
  };
  const slots = Array.from({ length: shown }, (_, i) => slot(i));
  const more = count - shown;
  return { slots, more, badge: more ? slot(shown) : null, cols: count > FLAG.perCol ? 2 : (count ? 1 : 0) };
}

/* How long the pole is for `n` flags: down to the last row in use. */
export function poleLength(n) {
  const rows = Math.min(FLAG.perCol, Math.max(0, Math.floor(Number(n) || 0)));
  return rows ? (rows - 1) * FLAG.pitch + FLAG.h + 4 : 0;
}

/* How far a running flag's free end has moved at time `t` (ms): 0 or 1,
 * flipping every 300ms. Waiting and still flags don't move. */
export const flagWave = (state, t) => (state === 'running' ? Math.floor((Number(t) || 0) / 300) % 2 : 0);
