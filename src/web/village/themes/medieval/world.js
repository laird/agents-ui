/* The Medieval village in a world and under a broken build (#609): the
 * stream an incident floats down, the cart up the road, the sluice, and
 * the storm. Theme slots (themes/registry.js) that worlds.js and weather.js
 * ask for. */
import { P, R } from '../../palette.js';
import { state } from '../../state.js';
import { planks, px } from '../../art2x.js';
import { bolt, clouds, rain, tint } from '../../weatherart.js';

/* worlds.js: water with ripples down the channel, a planked cart carrying
 * two loads, a stone sluice. */
export const MEDIEVAL_WORLD = {
  stream: {
    bed: P.water, edge: P.waterD,
    marks(g, W, w, yy, mark) {
      mark(yy, 4, (a, n) => px(g, 6, a, 2, n, P.waterL));
      mark(yy + 8, 4, (a, n) => px(g, W - 10, a, 2, n, P.waterL));
      mark(yy + 4, 2, (a, n) => px(g, W - 13, a, 1, n, P.waterD));
    },
  },
  cart(g) { px(g, 2, 2, 24, 10, P.wood); px(g, 2, 2, 24, 1, P.woodL); planks(g, 2, 2, 24, 10, 4, P.woodD); },
  loads: 2,
  sluice: P.stone,
};

/* weather.js: a storm. Dark cloud over the village and rain, and now and
 * then lightning: a flash and a bolt, for 150 ms every 5 s. A squall is a
 * cloud raining on the gatehouse. */
export const MEDIEVAL_WEATHER = {
  style: 'storm', cloud: '#50506a', cloudD: '#30303f', rain: '#a8d0f0', tint: 'rgba(16,20,44,0.32)', flash: 'rgba(255,255,236,0.38)', alarm: '#f03030',
  words: 'Storm over the village',
  fall: rain, drizzle: 'Drizzle',
  squall(c, x0, y0, w, t) { rain(c, x0, y0 + 5, w, 20, Math.floor(w / 2), this.rain, t); },
  storm(c, lay, W, H, t) {
    tint(c, W, H, this.tint);
    clouds(c, 0, 4, W, this, t);
    rain(c, 0, 12, W, H - 12, Math.floor(W / 3), this.rain, t);
    if (!state.reduce && t % 5000 < 150) {
      R(c, 0, 0, W, H, this.flash);
      bolt(c, (Math.floor(t / 5000) * 97) % Math.max(20, W - 20) + 10, 8);
    }
  },
};
