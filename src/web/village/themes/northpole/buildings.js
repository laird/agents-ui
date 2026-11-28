/* ---------- The North Pole's buildings at 2× (#598) ----------
 * No DOM, so node tests it (tools/village-tests/northpolebuildings.test.mjs).
 * themes/northpole/index.js draws its elf workshops (the houses), Santa's
 * Workshop (the hall), Santa's List (the board) and the Mailroom (the docks)
 * with these, each in detail pixels (detail.js) on the scene box Medieval's
 * covers. They keep the shared status language: windows lit while working
 * and dark when nobody can say, the door shut and dark while the agent
 * waits on you, chimney smoke while working. */
import { now } from '../../state.js';
import { P, SHADE, blink, glassOf, hash, lit } from '../../palette.js';
import { note } from '../../cvdmarks.js';
import { detail } from '../../detail.js';
import { px } from '../../art2x.js';
import { puffs } from '../../sprites/houses.js';
import { chimney, door2, roof2, wall2, win2 } from '../../sprites/houseparts.js';
import { NPC } from './colours.js';

/* Snow on a roof W wide at (X, Y): a drift along its top, lumpy where it
 * thins. `bare` leaves the right half clear, as if shovelled. */
export function snowCap(g, X, Y, W, bare = false) {
  const w = bare ? (W >> 1) : W - 2;
  px(g, X + 1, Y + 1, w, 3, NPC.snowL); px(g, X + 1, Y + 3, w, 1, NPC.snow);
  for (let k = 0; k < w; k += 4) px(g, X + 1 + k, Y + 4, Math.min(2, w - k), 1 + (k % 8 ? 0 : 1), NPC.snow);
  px(g, X + 1, Y + 1, w, 1, P.white);
}
/* Icicles hanging from eaves W wide at (X, Y) down the wall's face, one to
 * three detail pixels long: drawn after the wall, so they show on it. */
export function icicles(g, X, Y, W) {
  for (let k = X + 2; k < X + W - 2; k += 3) px(g, k, Y, 1, 1 + Math.floor(hash(k, Y) * 3), NPC.iceL);
}
/* A wreath, 6 across at (X, Y): a ring of pine with berries and a red bow. */
export function wreath(g, X, Y) {
  px(g, X + 1, Y, 4, 6, P.o); px(g, X, Y + 1, 6, 4, P.o);
  px(g, X + 1, Y + 1, 4, 4, NPC.pine); px(g, X + 2, Y + 2, 2, 2, P.o);
  px(g, X + 1, Y + 1, 1, 1, NPC.pineL); px(g, X + 4, Y + 3, 1, 1, NPC.red);
  px(g, X + 2, Y + 5, 2, 1, NPC.red); px(g, X + 1, Y + 6, 1, 1, NPC.red); px(g, X + 4, Y + 6, 1, 1, NPC.red);
}
/* A sign hung in the roof, 10 by 8 at (12, 8): what the elves make there. */
const plaque = (g, art) => { px(g, 11, 7, 10, 8, P.o); px(g, 12, 8, 8, 6, P.woodD); px(g, 12, 8, 8, 1, P.wood); art(g); };

/* An elf workshop: a timber cottage under a snowy roof of `roof`, icicles
 * at its eaves, a stone chimney capped with snow, two windows and a door.
 * `gable` draws what hangs in the roof (a wreath, unless told otherwise). */
function elfCottage(g, st, t, roof, roofD, gable) {
  chimney(g, 22, -4, 8, 10); px(g, 22, -5, 8, 2, NPC.snowL); px(g, 23, -6, 5, 1, NPC.snowL);
  roof2(g, 0, 2, 32, 18, roof, roofD);
  snowCap(g, 0, 2, 32);
  wall2(g, 2, 18, 28, 14, P.wood); icicles(g, 0, 20, 32);
  win2(g, 4, 20, st); win2(g, 20, 20, st); door2(g, 12, 22, st);
  if (gable) gable(g, st, t); else wreath(g, 13, 8);
}
/* A house: the cottage in its roof colour, then `extra` over it, both in
 * detail pixels; smoke from the chimney while it works. */
const elf = (roof, roofD, gable, extra, smoke = [P.white, P.stoneL]) => (c, x, y, st, t) => {
  detail(c, x, y, g => { elfCottage(g, st, t, roof, roofD, gable); if (extra) extra(g, st, t); });
  if (lit(st)) puffs(c, x + 12, y - 4, t, smoke[0], smoke[1]);
};
const RED_ROOF = [NPC.red, NPC.redD], GREEN_ROOF = [NPC.green, NPC.greenD];

export const NPB = {
  cottage: elf(...RED_ROOF),
  // The toy workshop: a hammer on the sign, a rocking horse on the roof.
  workshop: elf(...GREEN_ROOF, g => plaque(g, d => { px(d, 13, 9, 5, 2, P.stoneL); px(d, 15, 11, 1, 3, P.woodL); }), (g, st, t) => {
    const r = lit(st) && blink(t, 400) ? 1 : 0;
    px(g, 3, -3 + r, 8, 4, P.o); px(g, 4, -2 + r, 6, 2, NPC.red); px(g, 9, -5 + r, 3, 3, P.o); px(g, 10, -4 + r, 1, 1, NPC.red);
    px(g, 3, 1, 9, 1, NPC.gold);
  }),
  // Building out: a present being wrapped on the ridge, its ribbon tied while working.
  feature: elf(...RED_ROOF, null, (g, st, t) => {
    px(g, 3, -6, 12, 9, P.o); px(g, 4, -5, 10, 7, NPC.green); px(g, 4, -5, 10, 1, NPC.pineL);
    px(g, 8, -5, 2, 7, NPC.gold);
    if (lit(st)) { const b = blink(t, 300) ? 1 : 0; px(g, 6, -8 + b, 2, 2, NPC.gold); px(g, 10, -8 + b, 2, 2, NPC.gold); }
    else px(g, 4, -2, 10, 1, NPC.gold);
  }),
  // Bug hunting: a beetle on the sign, a magnifying glass sweeping it while working.
  bug: elf(...GREEN_ROOF, g => plaque(g, d => {
    px(d, 14, 9, 4, 4, P.bug); px(d, 15, 9, 1, 4, P.o); px(d, 14, 8, 1, 1, P.o); px(d, 17, 8, 1, 1, P.o);
  }), (g, st, t) => {
    const dx = lit(st) ? Math.round(Math.sin(t / 300) * 6) : 0;
    px(g, 14 + dx, -6, 6, 6, P.o); px(g, 15 + dx, -5, 4, 4, NPC.iceL); px(g, 15 + dx, -5, 1, 1, P.white); px(g, 19 + dx, 0, 2, 2, P.woodD);
  }),
  // Security: a gold bell in the roof, swinging while working.
  security: elf(...RED_ROOF, (g, st, t) => {
    const s = lit(st) && blink(t, 350) ? 1 : 0;
    px(g, 15, 7, 2, 1, P.o); px(g, 13 + s, 8, 6, 6, P.o); px(g, 14 + s, 9, 4, 4, NPC.gold); px(g, 14 + s, 9, 1, 2, P.white); px(g, 15 + s, 14, 2, 1, P.woodD);
  }),
  // The test kitchen: two jars on the roof fizzing, a coloured smoke while working.
  tests: elf(NPC.iceD, NPC.crack, null, (g, st, t) => {
    [5, 14].forEach((tx, k) => {
      px(g, tx, -6, 6, 8, P.o); px(g, tx + 1, -4, 4, 5, k ? P.fizzB : P.fizzA); px(g, tx + 1, -5, 4, 1, NPC.snowL);
      if (lit(st)) px(g, tx + 2, -3 + Math.floor(t / 200 + k * 3) % 4, 1, 1, P.white);
    });
  }, [P.fizzA, P.fizzB]),
  // Research: a brass telescope on the roof, sweeping the sky while working.
  research: elf(...GREEN_ROOF, null, (g, st, t) => {
    const a = -2.3 + (lit(st) ? Math.sin(t / 900) * 0.4 : 0);
    for (let d = 0; d < 9; d++) px(g, 10 + Math.round(Math.cos(a) * d), 2 + Math.round(Math.sin(a) * d * 0.8), 2, 2, d < 8 ? P.copper : P.o);
    px(g, 9, 1, 4, 2, P.woodD);
  }),
  // Docs: a long list unrolled on the sign.
  docs: elf(...RED_ROOF, g => {
    px(g, 11, 6, 10, 11, P.o); px(g, 12, 7, 8, 9, P.parch); px(g, 11, 6, 10, 2, P.millD);
    for (let k = 9; k < 16; k += 2) px(g, 13, k, 5 + (k % 4 ? 0 : -2), 1, P.stoneD);
  }),
  // Refactoring: half the roof shovelled bare, a ladder up to it, snow flying while working.
  refactor: (c, x, y, st, t) => {
    detail(c, x, y, g => {
      chimney(g, 22, -4, 8, 10); px(g, 22, -5, 8, 2, NPC.snowL);
      roof2(g, 0, 2, 32, 18, NPC.green, NPC.greenD); snowCap(g, 0, 2, 32, true);
      wall2(g, 2, 18, 28, 14, P.wood); icicles(g, 0, 20, 16);
      win2(g, 4, 20, st); win2(g, 20, 20, st); door2(g, 12, 22, st); wreath(g, 13, 8);
      [26, 30].forEach(k => px(g, k, 6, 1, 26, P.woodL));
      for (let j = 8; j < 32; j += 4) px(g, 26, j, 5, 1, P.woodD);
      if (lit(st) && blink(t, 200)) { px(g, 20, -2, 2, 2, NPC.snowL); px(g, 24, -4, 1, 1, P.white); }
    });
    if (lit(st)) puffs(c, x + 12, y - 4, t, P.white, P.stoneL);
  },
  // Performance: a candy pinwheel on the roof, spinning while working.
  perf: elf(...RED_ROOF, null, (g, st, t) => {
    px(g, 9, -2, 1, 6, P.woodD);
    const a = lit(st) ? t / 120 : 0.4;
    for (let k = 0; k < 4; k++) {
      const b = a + k * Math.PI / 2;
      for (let d = 1; d < 5; d++) px(g, 9 + Math.round(Math.cos(b) * d), -3 + Math.round(Math.sin(b) * d), 1, 1, k % 2 ? P.white : NPC.red);
    }
    px(g, 9, -3, 1, 1, NPC.gold);
  }),
  // Chores: the woodshed, logs stacked in the roof's gable and a broom by the door.
  chores: elf(...GREEN_ROOF, g => {
    [[12, 9], [16, 9], [14, 5], [10, 13], [14, 13], [18, 13]].forEach(([lx, ly]) => {
      px(g, lx, ly, 4, 4, P.o); px(g, lx + 1, ly + 1, 2, 2, P.plank); px(g, lx + 1, ly + 1, 1, 1, P.woodD);
    });
  }, g => { px(g, 22, 20, 1, 10, P.woodL); px(g, 21, 29, 3, 3, P.thatch); }),
};

/* Santa's Workshop, the hall (#598): a long timber lodge, 80 across on the
 * 32-wide hall slot like Medieval's castle, under a steep snowy red roof
 * edged with gingerbread icing, candy canes at its corners, four windows
 * and a great green door under a wreath. The door stands dark and open
 * while Santa waits on you; the windows light and the chimney smokes
 * while he works. */
export const npHall = (c, x, y, st) => {
  const t = now(), glass = glassOf(st);
  detail(c, x - 4, y, g => {
    chimney(g, 58, -20, 10, 14); px(g, 57, -21, 12, 3, NPC.snowL); px(g, 58, -22, 8, 1, NPC.snowL);
    // The roof: a steep pitch in courses, the far slope in shade, snow along it.
    for (let j = 0; j < 20; j++) {
      const a = Math.max(0, 18 - 2 * j), Y = -22 + j;
      px(g, 4 + a, Y, 72 - 2 * a, 1, P.o);
      if (j === 0) continue;
      px(g, 5 + a, Y, 70 - 2 * a, 1, j < 5 ? NPC.snowL : j % 4 === 0 ? NPC.redD : NPC.red);
      if (j >= 5 && j < 7) for (let k = 6 + a; k < 74 - a; k += 5) px(g, k, Y, 2, 1, NPC.snow);
      if (j > 4) px(g, 58 - a / 2, Y, 16 - a / 2, 1, SHADE);
    }
    px(g, 0, -2, 80, 2, P.o);
    // The walls: logs laid one on another, each lit along its top.
    px(g, 2, 0, 76, 44, P.o); px(g, 3, 3, 74, 41, P.wood);
    for (let j = 6; j < 44; j += 4) { px(g, 3, j, 74, 1, P.woodD); px(g, 3, j + 1, 74, 1, P.woodL); }
    px(g, 3, 3, 74, 1, SHADE); px(g, 70, 3, 7, 41, SHADE);
    // Gingerbread icing scalloped under the eaves, a sweet in every dip.
    for (let k = 1; k < 79; k += 6) { px(g, k, 0, 5, 2, P.white); px(g, k + 1, 2, 3, 1, P.white); px(g, k + 5, 1, 1, 1, NPC.bulbs[(k / 6 | 0) % 4]); }
    [6, 18, 54, 66].forEach(X => {
      px(g, X, 12, 10, 12, P.o); px(g, X + 1, 13, 8, 10, glass);
      px(g, X + 5, 13, 1, 10, P.o); px(g, X + 1, 17, 8, 1, P.o);
      px(g, X, 24, 10, 2, P.white); px(g, X, 11, 10, 1, P.white);
      if (st === 'working') px(g, X + 2, 14, 1, 2, P.white);
    });
    // The great door: green planks and a gold ring, or dark while Santa waits on you.
    px(g, 31, 18, 18, 26, P.o); px(g, 33, 17, 14, 1, P.o);
    if (st !== 'blocked') {
      px(g, 33, 19, 14, 25, NPC.greenD); [36, 40, 44].forEach(k => px(g, k, 19, 1, 25, NPC.green));
      px(g, 43, 31, 2, 2, NPC.gold);
    }
    wreath(g, 37, 8);
    // Candy canes at the corners.
    [0, 76].forEach(X => {
      px(g, X, 8, 4, 36, P.o); px(g, X + 1, 9, 2, 35, P.white);
      for (let j = 10; j < 44; j += 5) px(g, X + 1, j, 2, 2, NPC.red);
      px(g, X + (X ? -2 : 1), 4, 5, 5, P.o); px(g, X + (X ? -1 : 2), 5, 3, 3, NPC.red);
    });
    px(g, 3, 42, 74, 2, NPC.snowS);
  });
  if (lit(st)) puffs(c, x + 27, y - 12, t, P.white, P.stoneL);
};

/* Santa's List, the notice board: a long scroll hung from a post, rolled
 * at either end, a line of writing on it, and a note pinned on it for each
 * issue that waits on a person (eight at most), where the board's are. */
export const npBoard = (c, x, y, notes) => {
  detail(c, x, y, g => {
    px(g, 16, 20, 4, 10, P.o); px(g, 17, 20, 2, 10, P.woodD); px(g, 17, 20, 1, 10, P.wood);
    px(g, 1, 2, 34, 18, P.o); px(g, 2, 3, 32, 16, P.parch);
    for (let j = 5; j < 18; j += 3) px(g, 3, j, 30, 1, 'rgba(96,72,40,.18)');
    px(g, 30, 3, 4, 16, SHADE);
    [0, 19].forEach(Y => {
      px(g, 0, Y, 36, 3, P.o); px(g, 1, Y + 1, 34, 1, P.mill); px(g, 1, Y, 34, 1, P.millD);
      px(g, 0, Y, 2, 3, NPC.red); px(g, 34, Y, 2, 3, NPC.red);
    });
    px(g, 14, 0, 8, 2, NPC.gold); px(g, 17, 0, 2, 2, NPC.red);
  });
  notes.slice(0, 8).forEach((n, i) => note(c, x + 2 + (i % 4) * 4, y + 2 + Math.floor(i / 4) * 4, n.label, P.white));
  // A pin at the top of each note.
  detail(c, x, y, g => notes.slice(0, 8).forEach((n, i) => px(g, 6 + (i % 4) * 8, 4 + Math.floor(i / 4) * 8, 1, 1, P.stoneD)));
};

/* The Mailroom's counter, the dock (#598): snow along its top where the
 * presents stand, and down its front a row of pigeonholes, letters to
 * Santa in most of them. */
export const npDock = (c, x, y, w) => detail(c, x, y, g => {
  const W = 2 * w;
  px(g, 0, 0, W, 14, P.o); px(g, 1, 0, W - 2, 13, P.woodD); px(g, 1, 0, W - 2, 3, NPC.snowL); px(g, 1, 0, W - 2, 1, P.white);
  px(g, 1, 3, W - 2, 1, P.woodL);
  for (let k = 3; k + 6 < W; k += 8) {
    px(g, k, 5, 6, 6, P.o);
    if (hash(x + k, y) < 0.7) { px(g, k + 1, 7, 4, 3, P.white); px(g, k + 1, 7, 4, 1, NPC.snowS); px(g, k + 3, 8, 1, 1, NPC.red); }
  }
  px(g, 1, 12, W - 2, 1, P.o);
});
