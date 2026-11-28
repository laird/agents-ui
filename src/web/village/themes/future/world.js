/* The Future in a world and under a broken build (#609): the plasma
 * conveyor an incident rides down, the van up the road, the hull-plate
 * sluice, and the red alert. Theme slots (themes/registry.js) that worlds.js
 * and weather.js ask for. */
import { F, P, R, blink } from '../../palette.js';
import { state } from '../../state.js';
import { px } from '../../art2x.js';
import { alarmLamp, alarms, rain, tint } from '../../weatherart.js';
import { MODERN_WORLD } from '../modern/world.js';

/* worlds.js: a conveyor through space with plasma dashes, the district's
 * van, a hull-plate sluice. */
export const FUTURE_WORLD = {
  stream: {
    bed: F.space, edge: F.magentaD,
    marks(g, W, w, yy, mark) { mark(yy, 8, (a, n) => px(g, 2 * (w >> 1), a, 2, n, F.plasmaL)); },
  },
  cart: MODERN_WORLD.cart,
  loads: 1,
  sluice: F.hullD,
};

/* weather.js: a red alert. The tint pulses (held with reduced motion), red
 * light bars run along the top and every roof's alarm blinks; a squall is
 * a cloud over the scanner arch with its own alarm. */
export const FUTURE_WEATHER = {
  style: 'alert', cloud: '#501828', cloudD: '#300818', rain: '#ff7090', tint: 'rgba(224,24,48,0.20)', alarm: '#ff2040',
  words: 'Red alert over the base',
  fall: rain, drizzle: 'Drizzle',
  squall(c, x0, y0, w, t) { alarmLamp(c, x0 + (w >> 1), y0 + 6, state.reduce || blink(t, 420), this.alarm); },
  storm(c, lay, W, H, t) {
    tint(c, W, H, this.tint, state.reduce ? 1 : 0.6 + 0.4 * Math.abs(Math.sin(t / 700)));
    for (let x = 2; x < W; x += 16) R(c, x, 1, 8, 2, blink(t + x * 20, 500) || state.reduce ? this.alarm : P.redD);
    alarms(c, lay, this, t);
  },
};
