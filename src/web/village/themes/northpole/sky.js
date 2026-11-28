/* ---------- The North Pole's sky (#597) ----------
 * The theme's `weather.sky(c, W, H, t, kind, build)`, which weather.js draws
 * under the build's weather on every frame:
 *   gentle snowfall over the whole map, whatever the build (the blizzard
 *   brings its own, heavier);
 *   build green: a starry sky with an aurora band rippling along the top.
 * With motion reduced the flakes, the stars and the aurora hold still.
 * And the theme's `weather` slot (#609): a red build is a blizzard. */
import { state } from '../../state.js';
import { P, blink, hash } from '../../palette.js';
import { detail } from '../../detail.js';
import { px } from '../../art2x.js';
import { alarms, snow, tint } from '../../weatherart.js';
import { NPC } from './colours.js';

const AURORA = ['rgba(150,110,240,.16)', 'rgba(80,240,160,.22)', 'rgba(150,255,210,.32)'];
/* The aurora: a curtain of light rippling along the top `h` scene pixels
 * of a map `W` wide, violet over green, stars twinkling through it. */
export function aurora(c, W, t, h = 14) {
  t = state.reduce ? 0 : t;
  detail(c, 0, 0, g => {
    const X = 2 * W, H = 2 * h;
    for (let x = 0; x < X; x += 2) {
      const y = Math.round(H * 0.45 + Math.sin((x + t / 40) / 23) * 4 + Math.sin(x / 9) * 2);
      px(g, x, Math.max(0, y - 12), 2, 5, AURORA[0]); px(g, x, y - 7, 2, 7, AURORA[1]); px(g, x, y - 3, 2, 3, AURORA[2]);
    }
    for (let i = 0; i * 9 < X; i++) {
      const v = hash(i, 41), x = Math.floor(v * X), y = 1 + Math.floor(hash(41, i) * (H - 4));
      if (v < 0.45) px(g, x, y, 1, 1, state.reduce || !blink(t + i * 170, 1300) ? P.white : '#b8c8f0');
    }
  });
}

export function npSky(c, W, H, t, kind, build) {
  if (build && build.state === 'green') aurora(c, W, t);
  if (kind !== 'storm') snow(c, 0, 4, W, H - 4, Math.floor(W / 6), P.white, t, 0.4);
}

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
