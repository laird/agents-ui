/* People, and what they act out. Who the people are is the theme's
 * `people` slot (#607): its body templates and clothes, or, for the Future
 * theme's robots and drones (themes/future/robots.js), its own `draw`.
 * Bodies are drawn at 2× (#419): people2x.js lifts each 8×12 template onto
 * the detail grid (#418) with faces, hair, buttons, shoes and role
 * clothing. The tools and props drawn over them, the action props and the
 * action signs are drawn at 2× too (#460), in detail pixels on the scene
 * pixels they always covered (tools/village-tests/people.test.mjs). */
import { state } from './state.js';
import { P, R, blink, shadow } from './palette.js';
import { detail } from './detail.js';
import { lift, runs } from './people2x.js';
import { disc } from './art2x.js';
import { subProp } from './subprops.js';

/* A posed body at 2×, its top-left at scene (x, y). */
export function body2x(c, x, y, rows, map, opts) {
  const parts = runs(lift(rows, map, opts));
  detail(c, x, y, g => parts.forEach(([px, py, w, col]) => R(g, px, py, w, 1, col)));
}

/* A raised arm and its hand, in detail pixels from the body's top left:
 * upright ('wave') or tilted out ('wave2'), with motion ticks on the
 * outswing when `ticks`. The hand that left the side is tucked at the hip. */
export function waveArm(g, kind, sleeve, shade, hand, ticks) {
  R(g, 14, 12, 4, 4, P.o); R(g, 15, 13, 2, 2, shade);
  const palm = (hx, hy) => { R(g, hx + 1, hy, 6, 8, P.o); R(g, hx, hy + 1, 8, 6, P.o); R(g, hx + 2, hy + 1, 4, 6, hand); R(g, hx + 1, hy + 2, 6, 4, hand); R(g, hx + 2, hy + 1, 1, 1, P.white); };
  if (kind === 'wave') {
    R(g, 16, 2, 4, 12, P.o); R(g, 17, 4, 2, 10, sleeve); R(g, 18, 4, 1, 10, shade);
    palm(14, -4);
  } else {
    R(g, 18, 8, 4, 6, P.o); R(g, 20, 4, 4, 6, P.o); R(g, 19, 9, 2, 4, sleeve); R(g, 21, 5, 2, 4, sleeve);
    palm(20, -2);
    if (ticks) [[29, -2], [31, 2], [29, 6]].forEach(([tx, ty]) => R(g, tx, ty, 1, 2, P.white));
  }
}

/* ---------- People ----------
 * Four body templates per theme (its `people.body`), two women and two men, alternating so a
 * village is a mix. Letters: o outline, h hair, s/S skin and its shade,
 * c/C clothing and its shade, t accent (belt, apron, tie), w shirt, p legs
 * or skirt. Who a villager is (template, skin, hair, clothes) comes from a
 * hash of their agent, so a person looks the same on every refresh. */
const SKIN = [['#f8d0a8', '#d8a880'], ['#e8b088', '#c08860'], ['#c88858', '#a06838'], ['#94603c', '#704428'], ['#603c28', '#482818']];
const HAIR = ['#302018', '#704830', '#c89040', '#a03820', '#181820', '#d0c8c0', '#583828'];
function strHash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
/* Poses are edits of the standing body: a raised hand, both hands up under
 * a crate, a foot lifted mid-step, sitting down. */
const setAt = (row, i, ch) => row.slice(0, i) + ch + row.slice(i + 1);
export function pose(rows, kind) {
  const r = rows.slice();
  // Waving: the right arm is raised (drawn in person()), so its hand leaves the side.
  if (kind === 'wave' || kind === 'wave2' || kind === 'work' || kind === 'work2') { r[7] = setAt(r[7], 7, '.'); r[8] = setAt(r[8], 7, '.'); }
  if (kind === 'carry' || kind === 'carrystep') {
    r[5] = setAt(setAt(r[5], 0, 's'), 7, 's');
    r[8] = setAt(setAt(r[8], 0, '.'), 7, '.');
  }
  if (kind === 'carrystep') r[11] = '.oo...o.';
  // Sitting on the doorstep (#411): two rows lower, the legs folded away, the feet out front.
  if (kind === 'sit') return ['........', '........', ...r.slice(0, 9), r[11]];
  return r;
}
/* Draw a person. `seed` names who they are; `accent` (a specialist's color)
 * overrides their tie, apron or belt; `prop` (a specialty in SUB_PROPS) is
 * held at their left side; `mayor` dresses them for the hall. */
export function person(c, x, y, seed, kind = 'stand', opts = {}) {
  const kin = state.T.people, style = kin.style, h = strHash(seed + '|' + style);
  if (opts.prop) subProp(c, x, y, opts.prop, style);
  // A theme whose people aren't drawn from body templates draws them itself (Future's robots).
  if (kin.draw) return kin.draw(c, x, y, seed, h, kind, opts);
  const bodies = kin.body, dress = kin.dress;
  // A theme may dress its manager in a body of its own (the North Pole's Santa).
  const rows = pose(opts.mayor && kin.mayorBody ? kin.mayorBody : bodies[h % bodies.length], kind);
  const [skin, skinS] = SKIN[(h >>> 3) % SKIN.length];
  // A group's colour (groupwords.js `cloth`: [colour, shade]) dresses the figure over the theme's own.
  const cloth = opts.cloth || (opts.mayor ? [dress.mayor.c, dress.mayor.C] : dress.cloth[(h >>> 7) % dress.cloth.length]);
  const map = {
    o: P.o, s: skin, S: skinS, w: P.white,
    h: HAIR[(h >>> 11) % HAIR.length],
    c: cloth[0], C: cloth[1],
    t: opts.accent || (opts.mayor ? dress.mayor.t : dress.accent[(h >>> 15) % dress.accent.length]),
    p: opts.mayor ? dress.mayor.p : dress.legs[(h >>> 19) % dress.legs.length]
  };
  x = Math.round(x); y = Math.round(y);
  shadow(c, x + 1, y + 11, 7, 1);
  // The manager's sash is medieval dress; downtown its gold tie says it already.
  body2x(c, x, y, rows, map, { mayor: opts.mayor && !!kin.sash, sash: dress.mayor.t, sub: opts.sub, accent: opts.accent });
  if (kind === 'work' || kind === 'work2') {
    // Busy: a hammer swinging between raised and struck, so a working
    // agent reads as working even with no action sign.
    detail(c, x, y, g => {
      R(g, 14, 10, 4, 4, P.o); R(g, 15, 11, 2, 2, map.s);
      if (kind === 'work') {
        R(g, 16, 2, 2, 9, P.woodD); R(g, 16, 2, 1, 9, P.wood);
        R(g, 14, 0, 6, 4, P.o); R(g, 15, 1, 4, 2, P.stone); R(g, 15, 1, 4, 1, P.stoneL);
      } else {
        R(g, 16, 12, 8, 2, P.woodD); R(g, 16, 12, 8, 1, P.wood);
        R(g, 22, 8, 4, 8, P.o); R(g, 23, 9, 2, 6, P.stone); R(g, 23, 9, 1, 6, P.stoneL);
        R(g, 26, 14, 2, 2, P.gold); R(g, 28, 12, 1, 1, P.gold); R(g, 27, 16, 1, 1, P.white);
      }
    });
  }
  if (kind === 'wave' || kind === 'wave2') {
    // An arm raised above the head, swinging between upright and tilted out,
    // with motion ticks on the outswing: readable at a glance.
    detail(c, x, y, g => waveArm(g, kind, map.c, map.C, map.s, true));
  }
}

/* ---------- Actions ----------
 * What an agent is doing right now, acted out with a prop: a thought cloud,
 * a book, a swinging hammer, a terminal, a magnifying glass, a letter.
 * Searching and messaging also walk a few steps back and forth. */
export const wander = (action, t, seed) =>
  action === 'searching' || action === 'messaging' ? Math.round(Math.sin(t / 520 + (strHash(seed) % 7)) * 3) : 0;
export function drawAction(c, x, y, action, t) {
  const up = blink(t, 240);
  detail(c, x, y, g => {
    switch (action) {
      case 'thinking':
        // Thought bubbles, rising and growing, each a shaded disc.
        [[8, -2, 1], [10, -4, 1], [12, -7, 2]].forEach(([dx, dy, sz], k) => {
          if (blink(t + k * 160, 480) || state.reduce) disc(g, 2 * dx - 2, 2 * dy - 2, 2 * sz + 4, { outline: P.o, fill: P.white, light: P.white, dark: '#c8c8d8' });
        });
        break;
      case 'reading':
        // An open book: two pages ruled with lines, a dark spine between.
        R(g, 2, 14, 12, 6, P.o); R(g, 3, 14, 4, 4, P.white); R(g, 9, 14, 4, 4, P.parch); R(g, 7, 14, 2, 5, P.woodD);
        [15, 17].forEach(ly => { R(g, 4, ly, 2, 1, P.stoneL); R(g, 10, ly, 2, 1, 'rgba(32,32,48,.25)'); });
        break;
      case 'writing':
        if (up) { R(g, 16, 8, 2, 8, P.woodD); R(g, 16, 8, 1, 8, P.wood); R(g, 14, 6, 6, 4, P.o); R(g, 15, 7, 4, 2, P.stone); R(g, 15, 7, 4, 1, P.stoneL); }
        else {
          R(g, 16, 14, 6, 2, P.woodD); R(g, 16, 14, 6, 1, P.wood);
          R(g, 20, 12, 4, 6, P.o); R(g, 21, 13, 2, 4, P.stone); R(g, 21, 13, 1, 4, P.stoneL);
          R(g, 24, 20, 2, 2, P.gold); R(g, 26, 19, 1, 1, P.white);
        }
        break;
      case 'running':
        // A terminal, its screen scrolling green lines as the command runs.
        R(g, 16, 16, 10, 8, P.o); R(g, 17, 17, 8, 1, P.dark); R(g, 18, 18, 6, 4, up ? '#58e878' : P.dark);
        if (up) { R(g, 19, 19, 3, 1, '#c8ffd8'); R(g, 19, 21, 2, 1, '#c8ffd8'); }
        else R(g, 19, 19, 1, 2, '#58e878');
        break;
      case 'searching':
        // A magnifying glass: a lens with a glint, on a wooden handle.
        disc(g, 14, 2, 8, { outline: P.o, fill: P.glass, light: '#e0f0ff', dark: '#80a8d0' });
        R(g, 20, 10, 2, 2, P.woodD); R(g, 21, 11, 2, 2, P.woodD); R(g, 22, 12, 2, 2, P.o);
        break;
      case 'messaging':
        // A letter: its flap folded down to a red wax seal.
        R(g, 12, 14, 8, 6, P.o); R(g, 13, 15, 6, 4, P.white);
        [[13, 15], [14, 16], [17, 16], [18, 15]].forEach(([fx, fy]) => R(g, fx, fy, 1, 1, P.stoneL));
        R(g, 15, 17, 2, 2, P.p0);
        break;
    }
  });
}
/* Actions with nothing to hammer: no sparks fly off the crate. */
export const QUIET_ACTIONS = new Set(['thinking', 'reading', 'searching', 'messaging']);
/* Each action's icon on its sign, drawn for the 2× grid (#460): 10 by 10
 * detail pixels, '#' in the sign's ink, '+' in a softer tone of it. */
export const ACTION_ICONS = {
  thinking: ['..####....', '.######...', '##++######', '#+########', '.########.', '..######..', '..........', '..##......', '..........', '#.........'],
  reading: ['.###..###.', '#+++##+++#', '#.#.##.#.#', '#+++##+++#', '#.#.##.#.#', '#+++##+++#', '#.#.##.#.#', '#...##...#', '.###..###.', '..........'],
  writing: ['.#####....', '#++++##...', '#######...', '.#####....', '...##.....', '...#+.....', '...##.....', '...#+.....', '...##.....', '...##.....'],
  running: ['....##....', '.#.####.#.', '..######..', '.###..###.', '####..####', '####..####', '.###..###.', '..######..', '.#.####.#.', '....##....'],
  searching: ['..####....', '.#++..#...', '#+.....#..', '#......#..', '#......#..', '.#....#...', '..#####...', '......##..', '.......##.', '........##'],
  messaging: ['##########', '##......##', '#.#....#.#', '#..#..#..#', '#...##...#', '#........#', '#........#', '##########', '..........', '..........']
};
/* A small sign over a busy house naming what its own agent is doing: a
 * framed board 7 by 7, its icon redrawn at 2×. */
export function actionSign(c, x, y, action) {
  const icon = ACTION_ICONS[action]; if (!icon) return;
  const [frame, face, ink] = state.T.sign;
  detail(c, x, y, g => {
    R(g, 0, 0, 14, 14, frame); R(g, 2, 2, 10, 10, face); R(g, 2, 2, 10, 1, 'rgba(255,255,255,.25)');
    icon.forEach((row, r) => [...row].forEach((ch, k) => {
      if (ch === '#') R(g, 2 + k, 2 + r, 1, 1, ink);
      else if (ch === '+') { R(g, 2 + k, 2 + r, 1, 1, ink); R(g, 2 + k, 2 + r, 1, 1, 'rgba(255,255,255,.45)'); }
    }));
  });
}
