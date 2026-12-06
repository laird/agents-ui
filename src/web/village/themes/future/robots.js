/* The Future theme's robots and drones (#607): its `people` slot. Where
 * the other themes give person() (people.js) bodies and clothes to draw,
 * this one draws its own (`draw`), and shows every status on the robot
 * (`everyStatus`): a stalled robot sits slumped at its door (lifecycle.js). */
import { now, state } from '../../state.js';
import { F, P, R, blink, shadow } from '../../palette.js';
import { detail } from '../../detail.js';
import { body2x, pose, waveArm } from '../../people.js';

/* Robots. Same grid and the same hand and foot cells, so poses still
 * apply. Letters: h head plate, e eye LED, a antenna tip, c/C shell and
 * its shade, t chest light, s claw, p legs or hover skirt. */
const ROBOT_BODY = [
  // round bot on legs
  ['....a...', '....o...', '.oooooo.', 'ohhhhhho', 'ohehheho', 'ohhhhhho', '.oooooo.', 'oCcttcCo', 'sCccccCs', '.oCccCo.', '.opoopo.', '.oo..oo.'],
  // twin-antenna bot with a visor, hovering on a skirt
  ['.a....a.', '.o....o.', '.oooooo.', 'ohhhhhho', 'oheeeeho', 'ohhhhhho', '.oooooo.', 'oCcttcCo', 'sCccccCs', 'oCccccCo', '.oppppo.', '..oooo..'],
  // tall can bot
  ['...aa...', '...oo...', '..oooo..', '.ohhhho.', '.oehheo.', '.ohhhho.', '.oooooo.', 'oCcttcCo', 'sCcttcCs', '.occcco.', '.opoopo.', '.oo..oo.'],
  // wide one-eyed bot
  ['...a....', '...o....', 'oooooooo', 'ohhhhhho', 'ohheehho', 'ohhhhhho', 'oooooooo', '.oCttCo.', 'sCccccCs', '.occcco.', '.opoopo.', '.oo..oo.']
];
const ROBOT_DRESS = { cloth: [['#40c8e0', '#2890a8'], ['#f070c8', '#b04898'], ['#f8c040', '#c08820'], ['#78e070', '#48a848'], ['#a890f8', '#7058c8'], ['#f08858', '#b85830']],
  accent: ['#40e0f0', '#f048c0', '#f8d040'], legs: ['#585c80', '#40446a'],
  heads: ['#d8dcf0', '#b8c0dc', '#e8e0f8'],
  mayor: { c: '#7a4ae0', C: '#4a2ca0', t: '#f8d040', p: '#40446a' } };
/* A robot's eyes and antenna say its status: cyan at work, red and
 * blinking when it needs you, dim when stalled or asleep, dark when unknown. */
const ROBOT_EYE = { working: '#b8f8ff', idle: '#40e0f0', asleep: '#24606c', blocked: '#e02828', done: '#3878e0', stalled: '#585870', unknown: '#383850', stopped: '#383850' };
/* A sub-agent in Future is a mini drone in its specialty's colour: a
 * rounded shell with two eyes, twin rotors and a light under it. */
function drone(c, x, y, col, t) {
  const b = !state.reduce && blink(t, 300) ? 1 : 0;
  x = Math.round(x) + 1; y = Math.round(y) + 3 + b;
  shadow(c, x + 1, y + 8 - b, 5, 1);
  detail(c, x, y, g => {
    R(g, 1, 2, 12, 8, P.o); R(g, 0, 3, 14, 6, P.o);
    R(g, 2, 4, 10, 4, col); R(g, 2, 4, 10, 1, 'rgba(255,255,255,.35)'); R(g, 2, 7, 10, 1, 'rgba(0,0,0,.2)');
    [4, 8].forEach(ex => { R(g, ex, 5, 2, 2, P.white); R(g, ex + 1, 6, 1, 1, P.o); });
    // Rotors: a shaft each, the blades blurring longer and shorter as they spin.
    R(g, 3, 1, 1, 2, P.o); R(g, 10, 1, 1, 2, P.o);
    R(g, b ? -1 : -2, 0, b ? 8 : 10, 1, P.o); R(g, b ? 7 : 6, 0, b ? 8 : 10, 1, P.o);
    R(g, 6, 10, 2, 2, '#40e0f0');
  });
}

/* Draw a robot: the person() of the Future theme. `opts.status` picks its
 * look; `opts.sub` makes it a drone; `mayor` gives it a crown and a cape. */
function robot(c, x, y, seed, h, kind, opts) {
  const t = now(), st = kind === 'work' || kind === 'work2' ? 'working' : opts.status || 'idle';
  // A group's colour (#625, opts.cloth) paints a drone or a robot's shell.
  if (opts.sub && kind !== 'wave' && kind !== 'wave2') return drone(c, x, y, (opts.cloth && opts.cloth[0]) || opts.accent || '#f8f8f8', t + (h % 997));
  const dress = ROBOT_DRESS, bodies = ROBOT_BODY;
  const slump = st === 'stalled';
  let rows = pose(bodies[h % bodies.length], kind);
  if (slump) rows = ['......a.', '.....o..', ...rows.slice(2)];
  const shell = opts.mayor ? [dress.mayor.c, dress.mayor.C] : opts.cloth || dress.cloth[(h >>> 7) % dress.cloth.length];
  const eye = opts.sub && st !== 'blocked' ? '#40e0f0' : ROBOT_EYE[st] || ROBOT_EYE.idle;
  const tip = st === 'blocked' ? (blink(t, 300) ? '#e02828' : '#802828') : st === 'working' && blink(t + (h % 500), 600) ? '#b8f8ff' : slump || st === 'asleep' ? '#585870' : '#f048c0';
  const map = {
    o: P.o, w: P.white, s: '#9098b8', S: '#686e90',
    h: dress.heads[(h >>> 11) % dress.heads.length], e: eye, a: tip,
    c: shell[0], C: shell[1],
    t: opts.accent || (opts.mayor ? dress.mayor.t : dress.accent[(h >>> 15) % dress.accent.length]),
    p: opts.mayor ? dress.mayor.p : dress.legs[(h >>> 19) % dress.legs.length]
  };
  x = Math.round(x); y = Math.round(y);
  // Idle robots hover gently; reduced motion keeps them on the ground.
  const bob = st === 'idle' && kind === 'stand' && !state.reduce && blink(t + (h % 900), 700) ? -1 : 0;
  shadow(c, x + 1, y + 11, 7, 1);
  const yy = y + bob + (slump ? 1 : 0);
  if (opts.mayor) detail(c, x, yy, g => [-2, 16].forEach(cx => { R(g, cx, 14, 2, 8, map.C); R(g, cx + (cx < 0 ? 1 : 0), 15, 1, 6, map.c); }));
  body2x(c, x, yy, rows, map, { robot: true });
  detail(c, x, yy, g => {
    // The mayor's crown: a gold band on three points, a red jewel at its front.
    if (opts.mayor) {
      R(g, 4, -4, 10, 4, P.o); R(g, 4, -2, 10, 2, P.gold);
      [[4, -4], [8, -6], [12, -4]].forEach(([cx, cy]) => { R(g, cx, cy, 2, 2, P.gold); R(g, cx, cy, 1, 1, P.white); });
      R(g, 8, -2, 2, 2, P.p0);
    }
    if (kind === 'wave' || kind === 'wave2') {
      waveArm(g, kind, map.s, map.C, map.s, false);
      // A red "!" light beside a robot that needs you.
      if (st === 'blocked') {
        R(g, -6, 0, 4, 7, P.o); R(g, -5, 1, 2, 5, '#e02828'); R(g, -5, 1, 1, 1, P.white);
        R(g, -6, 9, 4, 4, P.o); R(g, -5, 10, 2, 2, '#e02828');
      }
    }
    if (st === 'working') {
      // Arms at work with a tiny wrench, sparks at the tip (none with reduced motion).
      const up = !state.reduce && blink(t + (h % 400), 260), a = up ? 12 : 14, w = up ? 10 : 12;
      R(g, 16, a, 6, 2, P.o); R(g, 17, a, 4, 1, '#686e90');
      R(g, 20, w, 2, 6, '#9098b8'); R(g, 20, w, 1, 6, '#c8d0e8'); R(g, 19, w, 1, 2, '#9098b8'); R(g, 22, w, 1, 2, '#9098b8');
      if (!state.reduce && blink(t + (h % 300), 120)) {
        R(g, 22, 8, 1, 1, P.white); R(g, 23, 9, 1, 1, P.white);
        R(g, 24, 12, 2, 1, P.gold); R(g, 25, 13, 1, 1, P.gold); R(g, 24, 6, 1, 2, '#40e0f0');
      }
    }
    if (st === 'done') { R(g, 6, 14, 4, 2, '#3878e0'); R(g, 6, 14, 1, 1, '#a8c8f8'); }
    // Porters carry their crate on a hover-tray, its underside glowing.
    if (kind === 'carry' || kind === 'carrystep') {
      R(g, -2, -2, 20, 4, P.o); R(g, 0, -2, 16, 2, F.hull); R(g, 0, -2, 16, 1, 'rgba(255,255,255,.35)');
      if (!state.reduce && blink(t, 160)) { R(g, 2, 2, 12, 1, F.cyan); R(g, 4, 3, 8, 1, 'rgba(64,224,240,.4)'); }
    }
  });
}

export const ROBOTS = { style: 'future', body: ROBOT_BODY, dress: ROBOT_DRESS, draw: robot, everyStatus: true };
