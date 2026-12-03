/* ---------- A house's open requests, in words (#620) ----------
 * An adapter's `pending` ({count, label, url}) is a counted flag on the
 * house (pendingflag.js) and a line in its dialog. No DOM, so node tests it
 * (tools/village-tests/pendingwords.test.mjs). */

/* The count to fly, or 0 for no flag. */
export const pendingCount = h => {
  const n = h && h.pending && Number(h.pending.count);
  return n > 0 ? Math.floor(n) : 0;
};

/* The dialog's line: "3 open requests: guidance", or null without any. */
export function pendingWords(h) {
  const n = pendingCount(h);
  if (!n) return null;
  const label = String(h.pending.label || '').trim();
  return `${n} open request${n === 1 ? '' : 's'}${label ? ': ' + label : ''}`;
}

/* Where they are listed, as the dialog's link, when the adapter says. */
export function pendingLink(h) {
  if (!pendingCount(h) || !h.pending.url) return null;
  return { label: 'Open requests', url: h.pending.url };
}

/* The flag's text: the count, "99+" past 99 so it stays on the cloth. */
export const flagText = n => (n > 99 ? '99+' : String(n));
