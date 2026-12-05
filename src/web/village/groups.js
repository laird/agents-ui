/* ---------- Worker groups on the house's card (village protocol `group`) ----------
 * The figures are dressed where they are drawn (lifecycle.js, through
 * groupwords.js); this adds the legend to the house's dialog, a swatch in
 * each group's colour beside its counts, and the Key's row. */
import { registerDialogPart, registerKey } from './registry.js';
import { esc } from './panels.js';
import { person } from './people.js';
import { groupLegend } from './groupwords.js';

/* The legend under the house's facts: one row per group, its colour first. */
registerDialogPart(info => {
  const old = document.getElementById('d-groups'), box = old.cloneNode(false);
  old.replaceWith(box);
  const rows = info.house ? groupLegend(info.house) : [];
  if (!rows.length) return;
  box.innerHTML = `<ul class="groups">${rows.map(r =>
    `<li><span class="swatch" style="background:${esc(r.color)}"></span>${esc(r.label)} · ${r.running} running · ${r.waiting} waiting · ${r.total} in all</li>`).join('')}</ul>`;
}, 16);

registerKey({ group: 'Beside a house: worker groups', order: 74, rows: () => [
  [c => { person(c, 1, 0, 'key:group-a', 'stand', { cloth: ['#40b8e8', '#2878a0'] }); person(c, 9, 0, 'key:group-b', 'stand', { cloth: ['#e070d0', '#9c4e92'] }); },
    'People dressed in one colour: a group (the house dialog lists each with its running and waiting counts)', 14],
] });
