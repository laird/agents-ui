/* ---------- The tally sign (village protocol `tallies`) ----------
 * One sign east of the road where it comes in, under the main road and
 * over the first row of houses (layout.js clears the band), a line per
 * tally reading its label and count in the theme's sign colours. A click on
 * a line fetches the tally's `list_url` and shows the rows in the dialog:
 * id, name, state, phase and last activity, each linking its url
 * (tallywords.js reads them). A village with no tallies has no sign. */
import { state } from './state.js';
import { P, SHADE } from './palette.js';
import { detail } from './detail.js';
import { px } from './art2x.js';
import { rounded, write } from './glyphs2x.js';
import { signPosts } from './signboard.js';
import { lighten } from './people2x.js';
import { esc } from './panels.js';
import { openInfo } from './dialogs.js';
import { registerDialogPart, registerHit, registerKey, registerLabels, registerLayer, tap } from './registry.js';
import { TALLY_SIGN, listRows, rowFacts, tallySignFit, tallyWords } from './tallywords.js';

/* The sign at scene (x, y) for `fit` (tallySignFit()), in `theme`'s sign colours. */
export function tallySignArt(c, x, y, fit, theme = state.T) {
  const [frame, board, ink] = theme.sign || [P.woodD, P.parch, P.woodD];
  const { padX, padY } = TALLY_SIGN, W = 2 * fit.w, B = 2 * fit.board, H = 2 * fit.h;
  detail(c, x, y, g => {
    signPosts(g, W, B - 2, H, [frame, lighten(frame, 0.3)]);
    rounded(g, 0, 0, W, B, { outline: P.o, fill: board, light: lighten(board, 0.35), dark: SHADE });
    px(g, 1, 1, W - 2, 1, frame);
    fit.lines.forEach((line, j) => write(g, 2 * padX, 2 * padY + j * 12, line, ink));
  });
}
registerLayer({ z: 47.5, draw(c, { lay }) {
  const s = lay.tally;
  if (!s) return;
  tallySignArt(c, s.x, s.y, s);
  const { padY } = TALLY_SIGN;
  s.lines.forEach((_, k) => tap(s.x, s.y + padY + k * 6, s.w, 6, { kind: 'tally', k }));
  tap(s.x, s.y + s.board, s.w, s.h - s.board, { kind: 'tallysign' });
} });

/* The sign's own dialog: every figure, and where each is listed. */
registerHit({ kind: 'tallysign', dialog(o, sc) {
  const fit = sc.L.tally;
  if (!fit) return null;
  return { title: 'Tallies', line: `${fit.tallies.length} ${fit.tallies.length === 1 ? 'figure' : 'figures'} on the sign (click one for its list)`,
    meta: fit.tallies.map(tallyWords), links: fit.tallies.filter(t => t.list_url).map(t => ({ label: `List: ${t.label}`, url: t.list_url })) };
} });

let tallyListToken = 0;
/* A figure's list: fetched from its list_url into the dialog. Without a
 * list_url the figure's words stand alone. */
export async function openTallyList(t, project) {
  const mine = ++tallyListToken, title = tallyWords(t);
  if (!t.list_url) { openInfo({ title, line: 'No list for this figure.', project }); return; }
  openInfo({ title, line: 'Loading…', project, tallyList: [] });
  let rows = null, status = 0;
  try {
    const res = await fetch(t.list_url);
    status = res.status;
    if (res.ok) rows = listRows(await res.json());
  } catch { /* unreachable or not JSON: said below */ }
  if (mine !== tallyListToken) return;
  const link = { label: 'The list', url: t.list_url };
  if (!rows) { openInfo({ title, line: status ? `Couldn't read the list (HTTP ${status}).` : "Couldn't reach the list.", project, links: [link] }); return; }
  openInfo({ title, line: rows.length ? `${rows.length} listed` : 'Nothing listed.', project, tallyList: rows, links: [link] });
}

registerHit({ kind: 'tally', act(o, sc) {
  const fit = sc.L.tally, t = fit && fit.tallies[o.k];
  if (!t) return false;
  openTallyList(t, sc.v.project);
  return true;
} });

/* The rows under the dialog's line: id (linking its url), name, then its facts. */
registerDialogPart(info => {
  const old = document.getElementById('d-tally'), box = old.cloneNode(false);
  old.replaceWith(box);
  const rows = info.tallyList;
  if (!rows || !rows.length) return;
  const now = Date.now();
  box.innerHTML = `<ul class="tally-list">${rows.map(r => {
    const id = r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.id || r.name || 'open')}</a>` : esc(r.id);
    return `<li>${id}${r.name && r.id ? ` <strong>${esc(r.name)}</strong>` : ''}${rowFacts(r, now).map(f => ` · ${esc(f)}`).join('')}</li>`;
  }).join('')}</ul>`;
}, 17);

/* Labels keep off the sign; it is its own label. */
registerLabels(sc => {
  const s = sc.L.tally;
  return s ? [{ avoid: { x: s.x, y: s.y, w: s.w, h: s.h } }] : [];
}, 14.5);

registerKey({ group: 'other', order: 83, rows: theme => [
  [c => tallySignArt(c, 1, 0, tallySignFit({ tallies: [{ id: 'runs', label: 'runs', count: 12 }] }), theme), 'A sign by the road reading figures: the report\'s tallies (click a line for its list)', 16],
] });
