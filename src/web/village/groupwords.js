/* ---------- Agent and helper groups, in words and colours (#625) ----------
 * An adapter's `group` ({id, label, color}) on an agent or helper: the
 * figure wears the group's colour (people.js takes it as `cloth`), and the
 * house's dialog lists each group with its running and waiting counts
 * beside a swatch (groups.js). The server counts them (groups.rs).
 * No DOM, so node tests it (tools/village-tests/groupwords.test.mjs). */

/* A #rgb or #rrggbb, as #rrggbb; anything else is no colour. */
export function groupHex(c) {
  const s = String(c || '').trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) return '#' + [...s.slice(1)].map(d => d + d).join('');
  return null;
}

/* The cloth a figure wears: the colour and a darker fold of it. */
export function groupCloth(c) {
  const hex = groupHex(c);
  if (!hex) return null;
  const dark = [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.7).toString(16).padStart(2, '0')).join('');
  return [hex, '#' + dark];
}

const groupOf = (h, id) => (id && h && Array.isArray(h.groups) ? h.groups.find(g => g && g.id === id) : null) || null;

/* What the k-th of a house's crew wears, or null to dress as usual. */
export function crewCloth(h, k) {
  const ids = h && Array.isArray(h.crew_groups) ? h.crew_groups : [];
  const g = groupOf(h, ids[k]);
  return g ? groupCloth(g.color) : null;
}

/* What a helper of a house (or of the manager) wears, or null. */
export function subCloth(h, sa) {
  const g = groupOf(h, sa && sa.group);
  return g ? groupCloth(g.color) : null;
}

/* The dialog's rows: one per group, "Review: 2 running, 1 waiting", with
 * its swatch colour (null when it has none). */
export function groupRows(h) {
  const list = h && Array.isArray(h.groups) ? h.groups.filter(g => g && g.id) : [];
  return list.map(g => {
    const running = Math.max(0, Number(g.running) || 0), waiting = Math.max(0, Number(g.waiting) || 0);
    const counts = [running ? `${running} running` : null, waiting ? `${waiting} waiting` : null].filter(Boolean).join(', ') || 'none running';
    return { id: g.id, color: groupHex(g.color), words: `${String(g.label || '').trim() || g.id}: ${counts}` };
  });
}
