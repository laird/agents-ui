/* ---------- The tally sign (#626) ----------
 * One sign by the road where it comes into the village, across the road
 * from the village's name sign: a line per tally in the report, its label
 * and count. A click on a line fetches the tally's `list_url` in the
 * browser and lists its rows in the village's dialog. The server never
 * fetches it (tallies.rs). Words, geometry and row parsing: tallywords.js. */
import { P } from './palette.js';
import { detail } from './detail.js';
import { px } from './art2x.js';
import { esc } from './panels.js';
import { link } from './dialogs.js';
import { registerDialogPart, registerHit, registerLabels, registerLayer, tap } from './registry.js';
import { FONT3 } from './flagwords.js';
import { TALLY_SIGN, emptyWords, lineRects, tallyRowWords, tallyRows } from './tallywords.js';

function writeTally(g, x, y, text, col) {
  [...text].forEach((ch, j) => (FONT3[ch] || []).forEach((row, r) => {
    for (let i = 0; i < 3; i++) if (row[i] === '#') px(g, x + j * 4 + i, y + r, 1, 1, col);
  }));
}

registerLayer({ z: 47.5, draw(c, { lay }) {
  const fit = lay.tally;
  if (!fit) return;
  const { padX, padY, pitch } = TALLY_SIGN;
  detail(c, fit.x, fit.y, g => {
    // Two posts under the board, then the board and its lines.
    [3, fit.wD - 5].forEach(x => { px(g, x, fit.boardD, 2, TALLY_SIGN.post * 2, P.woodD); px(g, x, fit.boardD, 1, TALLY_SIGN.post * 2, P.wood); });
    px(g, 0, 0, fit.wD, fit.boardD, P.woodD);
    px(g, 1, 1, fit.wD - 2, fit.boardD - 2, P.plank);
    fit.lines.forEach((l, k) => writeTally(g, padX, padY + k * pitch, l.text, l.more ? P.woodD : P.o));
  });
  lineRects(fit).forEach(r => { if (!fit.lines[r.k].more) tap(r.x, r.y, r.w, r.h, { kind: 'tally', k: r.k }); });
} });

registerHit({ kind: 'tally', dialog(o, sc) {
  const l = sc.L.tally && sc.L.tally.lines[o.k];
  if (!l) return null;
  return { title: l.title, line: `${l.count} in all`,
    meta: [l.listUrl ? 'Loading the list…' : emptyWords('none')],
    links: [l.listUrl ? link('The list', l.listUrl) : null], tally: l.listUrl ? { url: l.listUrl, count: l.count } : null };
} });

/* The rows, fetched when the dialog opens. Every dialog moves the token, so
 * a slow answer never fills a later dialog. */
let tallyToken = 0;
registerDialogPart(info => {
  const mine = ++tallyToken;
  if (!info.tally) return;
  const show = html => { const meta = mine === tallyToken && document.getElementById('d-meta'); if (meta) meta.innerHTML = html; };
  const fact = s => `<span class="fact">${esc(s)}</span>`;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctl && setTimeout(() => ctl.abort(), 8000);
  fetch(info.tally.url, { headers: { Accept: 'application/json' }, signal: ctl ? ctl.signal : undefined })
    .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then(json => {
      const rows = tallyRows(json);
      if (!rows) return show(fact(emptyWords('bad')));
      if (!rows.length) return show(fact(emptyWords('empty', 0)));
      const total = Array.isArray(json) ? json.length : (json.rows || json.items).length;
      const items = rows.map(r => `<li>${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(tallyRowWords(r))}</a>` : esc(tallyRowWords(r))}</li>`).join('');
      show(`<ul class="tally-rows">${items}</ul>${total > rows.length ? fact(emptyWords('more', total)) : ''}`);
    })
    .catch(() => show(fact(emptyWords('error'))))
    .finally(() => timer && clearTimeout(timer));
}, 27);

/* Names on the map keep clear of the sign. */
registerLabels(sc => {
  const fit = sc.L.tally;
  return fit ? [{ avoid: { x: fit.x, y: fit.y, w: fit.w, h: fit.h } }] : [];
}, 14);
