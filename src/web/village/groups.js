/* ---------- Agent and helper groups in a house's dialog (#625) ----------
 * Each group the house's agents and helpers are in, a line apiece beside a
 * swatch of its colour, with how many are running and waiting. The figures
 * wear the colour themselves (lifecycle.js passes `cloth` to person()); the
 * words are in groupwords.js. */
import { registerDialogPart } from './registry.js';
import { esc } from './panels.js';
import { groupRows } from './groupwords.js';

registerDialogPart(info => {
  const rows = groupRows(info.house);
  const meta = rows.length && document.getElementById('d-meta');
  if (!meta) return;
  meta.insertAdjacentHTML('beforeend', rows.map(r =>
    `<span class="fact group-row"><span class="group-swatch" aria-hidden="true" style="background:${r.color || 'transparent'}"></span>${esc(r.words)}</span>`).join(''));
}, 26);
