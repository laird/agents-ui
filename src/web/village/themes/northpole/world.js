/* The North Pole under a broken build (#609): its `weather` slot
 * (themes/registry.js), which weather.js asks for. Its `world` is still the
 * Medieval village's, which it extends, until it draws its own. */
import { alarms, snow, tint } from '../../weatherart.js';
import { NPC } from './colours.js';
import { npSky } from './sky.js';

/* A red build is a blizzard: wind-driven snow in a grey-white whiteout, the
 * roofs' lanterns lit; a squall is a cloud snowing on the wrapping station.
 * Every build has gentle snowfall, and a green one an aurora (npSky). */
export const NORTHPOLE_WEATHER = {
  style: 'blizzard', cloud: '#9aa8c0', cloudD: '#6a7890', rain: '#ffffff', tint: 'rgba(222,230,244,0.42)', alarm: NPC.gold, alarmOff: '#806838', sky: npSky,
  words: 'A blizzard over the North Pole',
  fall: snow, drizzle: 'Light snow',
  squall(c, x0, y0, w, t) { snow(c, x0, y0 + 5, w, 20, Math.floor(w / 2), this.rain, t, 1); },
  storm(c, lay, W, H, t) {
    tint(c, W, H, this.tint);
    // A whiteout: snow driven hard across the village, the roofs' lanterns lit.
    snow(c, 0, 4, W, H - 4, Math.floor(W / 2), this.rain, t, 3);
    alarms(c, lay, this, t);
  },
};
