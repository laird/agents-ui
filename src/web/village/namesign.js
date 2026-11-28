/* ---------- The village sign (#602) ----------
 * The project's name on a big sign where the road comes in, so a village
 * says whose it is on the map itself: in a world, or beside its neighbours.
 * It is the biggest text on the map, lettered by signboard.js; each theme
 * draws the sign itself (its `villageSign` slot, themes/namesigns.js): a
 * carved board, a welcome billboard, a holographic marquee. A click opens
 * the village's own dialog: its repo, the swarm, the stops its work goes
 * through. */
import { state } from './state.js';
import { NAME_SIGN } from './signboard.js';
import { link, repoUrl } from './dialogs.js';
import { registerHit, registerKey, registerLabels, registerLayer, tap } from './registry.js';
import { MEDIEVAL } from './themes/medieval.js';
import './themes/namesigns.js';

/* The theme's sign, or the village's carved board for a theme without one. */
export const drawSign = (theme, c, x, y, fit) => (theme.villageSign || MEDIEVAL.villageSign)(c, x, y, fit);

registerLayer({ z: 47, draw(c, { lay }) {
  const fit = lay.sign;
  if (!fit) return;
  drawSign(state.T, c, NAME_SIGN.x, NAME_SIGN.y, fit);
  tap(NAME_SIGN.x, NAME_SIGN.y, fit.w, fit.h, { kind: 'namesign' });
} });

/* "2 working, 1 idle, 1 blocked" over the houses, in the order the map uses. */
export function crewWords(houses) {
  const n = {};
  (houses || []).forEach(h => { n[h.status] = (n[h.status] || 0) + 1; });
  const order = ['working', 'blocked', 'stalled', 'idle'], rest = Object.keys(n).filter(s => !order.includes(s)).sort();
  return [...order, ...rest].filter(s => n[s]).map(s => `${n[s]} ${s}`).join(', ');
}

registerHit({ kind: 'namesign', dialog(o, sc, theme) {
  const v = sc.v, repo = repoUrl(v), houses = v.houses || [];
  const stops = (v.pipeline && v.pipeline.stops) || [];
  return { title: v.project, line: repo ? repo.replace(/^https:\/\//, '') : `The ${theme.labels.houses.toLowerCase()} of ${v.project}`,
    meta: [`Swarm: ${houses.length} ${houses.length === 1 ? 'worker' : 'workers'}${houses.length ? ' · ' + crewWords(houses) : ''}`,
      `Backlog: ${(v.backlog || []).length}`,
      v.pipeline && v.pipeline.integration ? `Lands on: ${v.pipeline.integration}` : null,
      stops.length ? `Stops: ${stops.map(s => s.name).join(' → ')}` : null],
    links: [link('Repository on GitHub', repo)].filter(Boolean) };
} });

/* Labels keep off the sign; the sign is its own label. */
registerLabels(sc => {
  const fit = sc.L.sign;
  return fit ? [{ avoid: { x: NAME_SIGN.x, y: NAME_SIGN.y, w: fit.w, h: fit.h } }] : [];
}, 13);

registerKey({ group: 'other', order: 82, rows: theme => [
  [c => drawSign(theme, c, 1, 0, { k: 1, lines: ['NAME'], w: 21, board: 9, h: 13 }), 'The village sign where the road comes in: the project\'s name (click it for the repo and the swarm)', 14]] });
