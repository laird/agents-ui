/* ---------- Worker groups, in words and colours (village protocol `group`) ----------
 * An agent's or helper's `group: {id, label, color}` dresses its figure in
 * the group's colour (people.js takes `cloth`), and the house's dialog
 * carries a legend: each group with how many of its people are running and
 * how many are waiting. No DOM, so node tests it
 * (tools/village-tests/groupwords.test.mjs). */
import { FEATURE_COLS } from './palette.js';

const GROUP_HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const groupHash = s => [...String(s)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);

/* A report's group as the page keeps it, or null for none. */
export function groupOf(g) {
  if (!g || typeof g !== 'object') return null;
  const id = g.id != null ? String(g.id) : String(g.label || '');
  if (!id) return null;
  return { id, label: String(g.label || id), color: groupColour(g) };
}

/* The group's colour: `#rgb` or `#rrggbb` as given, else one of the feature
 * palette picked by its id, the same every poll. */
export function groupColour(g) {
  if (g && GROUP_HEX.test(String(g.color || ''))) return String(g.color).toLowerCase();
  return FEATURE_COLS[groupHash((g && (g.id ?? g.label)) || '') % FEATURE_COLS.length];
}

/* A darker shade of `#rrggbb`, for the cloth's folds. */
export function groupShade(hex, k = 0.3) {
  let h = String(hex).slice(1);
  if (h.length === 3) h = [...h].map(ch => ch + ch).join('');
  const n = parseInt(h, 16);
  if (!/^[0-9a-f]{6}$/i.test(h) || Number.isNaN(n)) return hex;
  const ch = s => Math.round(((n >> s) & 255) * (1 - k));
  return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('');
}

/* What person() takes to dress a figure in `g`: { cloth: [colour, shade] }, or nothing. */
export function dressOf(g) {
  const grp = groupOf(g);
  return grp ? { cloth: [grp.color, groupShade(grp.color)] } : {};
}

/* The crew member `k` of house `h`: its group, from `groups` (one per crew member). */
export const crewGroup = (h, k) => groupOf(h && Array.isArray(h.groups) ? h.groups[k] : null);
export const crewDress = (h, k) => dressOf(crewGroup(h, k));
export const helperDress = sa => dressOf(sa && sa.group);

const groupRunning = st => st === 'working' || st === 'building';
const groupWaiting = st => st === 'blocked';

/* The legend: [{ id, label, color, running, waiting, total }] for every group
 * anyone at the house is in, in first-seen order. The crew count under the
 * house's status; each helper under its own. */
export function groupLegend(h) {
  if (!h) return [];
  const seen = new Map();
  const add = (g, st) => {
    const grp = groupOf(g);
    if (!grp) return;
    const row = seen.get(grp.id) || { ...grp, running: 0, waiting: 0, total: 0 };
    row.total += 1;
    if (groupRunning(st)) row.running += 1;
    if (groupWaiting(st)) row.waiting += 1;
    seen.set(grp.id, row);
  };
  (h.groups || []).forEach(g => add(g, h.status));
  (h.subagents || []).forEach(sa => add(sa.group, sa.status));
  return [...seen.values()];
}

/* The legend's lines for the dialog: "Group alpha: 2 running · 1 waiting (3)". */
export const groupWords = h => groupLegend(h).map(r => `Group ${r.label}: ${r.running} running · ${r.waiting} waiting (${r.total})`);
