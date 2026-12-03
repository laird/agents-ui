/* ---------- What each blocked note on the board offers (#616) ----------
 * The board's list (lifecycle.js) holds proposals, which proposals.js
 * decides, and issues blocked by another label. Each of those gets the
 * buttons its label calls for: one waiting on approval (decidewords.js's
 * approve group) gets Approve; every one gets Discuss, which opens a chat
 * with the manager (chat.js) with a prompt to review that issue. No DOM, so
 * node tests it (tools/village-tests/blockedwords.test.mjs); boardblocked.js
 * puts the buttons on the rows. */
import { decideGroup } from './decidewords.js';

/* The buttons a board note gets, in order: [] for a proposal (its own flow)
 * or a note with no blocking label this knows. `discuss` is offered only
 * when the village has a manager to discuss it with. */
export function blockedActions(note, hasManager) {
  if (!note || !(note.number > 0)) return [];
  const group = decideGroup([note.label]);
  if (!group) return [];
  const acts = group === 'approve' ? ['approve'] : [];
  if (hasManager) acts.push('discuss');
  return acts;
}

/* What Discuss types into the manager's session for the user to send:
 * autocoder's review of that one blocked issue. */
export const reviewBlockedPrompt = n => `/autocoder:review-blocked ${n}`;

/* The chat panel's title for it. */
export const discussTitle = note => `Chat · manager · review #${note.number}`;

/* The buttons' words. */
export const BLOCKED_BUTTONS = { approve: 'Approve', discuss: 'Discuss' };
