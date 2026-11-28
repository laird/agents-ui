/* The Modern business district in a world and under a broken build (#609):
 * the conveyor road an incident rides down, the van up the road, the
 * concrete sluice, and the smog. Theme slots (themes/registry.js) that
 * worlds.js and weather.js ask for. */
import { P, blink } from '../../palette.js';
import { state } from '../../state.js';
import { px } from '../../art2x.js';
import { alarmLamp, alarms, clouds, rain, tint } from '../../weatherart.js';
import { MC } from './houses.js';

/* worlds.js: a conveyor road with white dashes, a white van with a cab
 * carrying one load, a concrete sluice. */
export const MODERN_WORLD = {
  stream: {
    bed: MC.asphaltD, edge: MC.concreteD,
    marks(g, W, w, yy, mark) { mark(yy, 8, (a, n) => px(g, 2 * (w >> 1), a, 2, n, P.white)); },
  },
  cart(g) {
    px(g, 2, 2, 24, 10, P.white);
    px(g, 2, 8, 24, 2, MC.glassL); px(g, 20, -6, 8, 8, P.o); px(g, 22, -4, 4, 4, MC.glassL); px(g, 22, -4, 2, 1, P.white);
  },
  loads: 1,
  sluice: MC.concrete,
};

/* weather.js: brown smog over the town and an alarm light on every roof;
 * a squall is a cloud over the checkpoint with its own alarm. */
export const MODERN_WEATHER = {
  style: 'smog', cloud: '#8a7a5c', cloudD: '#5c5240', rain: '#b8b0a0', tint: 'rgba(96,74,40,0.30)', alarm: '#ff3030',
  words: 'Smog and alarm lights over the town',
  fall: rain, drizzle: 'Drizzle',
  squall(c, x0, y0, w, t) { alarmLamp(c, x0 + (w >> 1), y0 + 6, state.reduce || blink(t, 420), this.alarm); },
  storm(c, lay, W, H, t) {
    tint(c, W, H, this.tint);
    clouds(c, 0, 4, W, this, t);
    alarms(c, lay, this, t);
  },
};
