/* ---------- The counted flag over a house with open requests (#620) ----------
 * A pole at the house's right corner, above its context barrel, flying a
 * cloth with the number of requests open for a person, whatever the house
 * is doing: a house can have workers at it and requests waiting at once.
 * The words and the link are in its dialog (pendingwords.js, lifecycle.js). */
import { registerLayer, tap } from './registry.js';
import { P, STATE } from './palette.js';
import { detail } from './detail.js';
import { px } from './art2x.js';
import { numberTag } from './scenery.js';
import { flagText, pendingCount } from './pendingwords.js';

/* Where the pole stands, from the house's lot. */
export const PENDING_FLAG = { dx: 16, dy: -7, pole: 13 };

registerLayer({ z: 74.2, draw(c, { v, lay }) {
  v.houses.forEach((h, i) => {
    const lot = lay.lots[i], n = pendingCount(h);
    if (!lot || !n) return;
    const x = lot.x + PENDING_FLAG.dx, y = lot.y + PENDING_FLAG.dy;
    detail(c, x, y, g => { px(g, 0, 0, 2, 2 * PENDING_FLAG.pole, P.o); px(g, 0, 0, 1, 2 * PENDING_FLAG.pole, P.stone); });
    numberTag(c, x + 2, y + 2, flagText(n), STATE.blocked, P.o);
    tap(x, y, 8, PENDING_FLAG.pole, { kind: 'house', i });
  });
} });
