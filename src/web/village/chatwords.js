/* ---------- What the chat panel says and sends (#566, for #563) ----------
 * No DOM, so node tests it (tools/village-tests/chatwords.test.mjs); chat.js
 * draws the panel. It reuses the web terminal's own endpoints (ui.html):
 * /pane and /pane/stream to read, /input to type and /keys for Enter, Esc,
 * Ctrl-C and, while a menu is up, the arrows (#631). */
import { labelChips } from './issuewords.js';

const agentUrl = (project, role) => `api/swarms/${encodeURIComponent(project)}/agents/${encodeURIComponent(role)}`;
export const paneUrl = (project, role) => `${agentUrl(project, role)}/pane`;
export const streamUrl = (project, role) => `${agentUrl(project, role)}/pane/stream`;
export const inputUrl = (project, role) => `${agentUrl(project, role)}/input`;
export const keysUrl = (project, role) => `${agentUrl(project, role)}/keys`;

/* A pane's text as plain text: colours, cursor moves and other escapes gone. */
// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[@-Z\\-_]|\r/g;
export const plainPane = text => String(text || '').replace(ANSI, '').replace(/\s+$/, '');

/* A trust or consent prompt on screen: the panel never answers one for the
 * user, and says so (the swarm's own rule: worker-start never accepts one). */
const TRUST = /Do you trust the files in this folder|Is this a project you (?:created|trust)|Bypass Permissions mode|dangerously-skip-permissions|Yes, I accept/i;
export function trustPrompt(text) {
  const tail = plainPane(text).split('\n').slice(-30).join('\n');
  return TRUST.test(tail);
}

/* What "Discuss with manager" types for the user to finish: "About #N
 * (<label>): <the worker's question> — ". The label is the blocking one
 * when there is one, else the first; the question is the server's "why it's
 * blocked", on one line. */
export function discussPrefill(d) {
  const chips = labelChips(d.labels), label = (chips.find(c => c.blocking) || chips[0] || {}).name;
  const why = String(d.blocked_reason || '').replace(/\s+/g, ' ').trim();
  return `About #${d.number}${label ? ` (${label})` : ''}: ${why ? why + ' ' : ''}— `;
}

/* What sending `text` posts, in order: the text (no Enter), then Enter. */
export function sendSteps(project, role, text) {
  return [
    { url: inputUrl(project, role), body: { text, enter: false } },
    { url: keysUrl(project, role), body: { items: [{ type: 'key', key: 'Enter' }] } },
  ];
}
/* The panel's Esc and Ctrl-C buttons. */
export const CHAT_KEYS = [{ label: 'Esc', key: 'Escape' }, { label: 'Ctrl-C', key: 'C-c' }];
export const keyStep = (project, role, key) => ({ url: keysUrl(project, role), body: { items: [{ type: 'key', key }] } });

/* ---- A menu of choices on screen (#631) ----
 * While one is up and the line is empty, the arrows and Enter go to the
 * session. Only then: at an agent's own prompt Up recalls an old message,
 * which the next line sent would be typed onto. A menu is a numbered list
 * with a cursor on one option, or a footer naming its keys ("Enter to
 * select"), at the bottom of the pane: anything above the agent's own prompt
 * line is history, such as a menu already answered. */
const MENU_OPTION = /^([❯›▶●>]\s*)?(\d+)[.)]\s+\S/;
const MENU_FOOTER = /\benter to (?:select|confirm|submit|continue|choose|set)\b|↑\s*\/?\s*↓\s*(?:to )?(?:navigate|select|move|choose)|\b(?:use )?arrow keys to\b/i;
const PROMPT_LINE = /^[❯›>](?!\s*\d+[.)]\s)/;
export function menuOnScreen(text) {
  const all = plainPane(text).split('\n').map(l => l.replace(/^[\s│|┃╭╮╰╯─━]+|[\s│|┃╭╮╰╯─━]+$/g, '')).filter(Boolean).slice(-30);
  const lines = all.slice(all.findLastIndex(l => PROMPT_LINE.test(l)) + 1);
  if (lines.slice(-4).some(l => MENU_FOOTER.test(l))) return true;
  const options = lines.map(l => MENU_OPTION.exec(l)).filter(Boolean);
  const at = options.findLastIndex(m => m[1]);
  if (at < 0) return false;
  const n = Number(options[at][2]), near = [options[at - 1], options[at + 1]];
  return near.some((m, k) => m && !m[1] && Number(m[2]) === n + (k ? 1 : -1));
}

/* The key a keydown on the chat's line sends to the menu, by the name /keys
 * takes, or null to leave it to the line: a draft is being edited, a
 * modifier or an input method has it, or it isn't a menu's key. Tab stays
 * the page's, or the keyboard couldn't leave the panel. A held Enter counts
 * once: its repeats would answer whatever menu came next. */
const MENU_KEYS = { ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Enter: 'Enter' };
export function menuKey(e, draft, menu) {
  if (!menu || draft || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return null;
  if (e.key === 'Enter' && e.repeat) return null;
  return Object.hasOwn(MENU_KEYS, e.key) ? MENU_KEYS[e.key] : null;
}

/* Keys in the order pressed: one request at a time, each taking what was
 * pressed meanwhile (64 a request, the server's cap), so a held arrow then
 * Enter can't land the other way round. `send(steps)` posts; `ready(who)`
 * is asked before each request, and a no drops what's waiting, as does a
 * failure, since the rest was pressed for a screen that never came. */
export function keyQueue(send, ready) {
  let waiting = [], busy = false;
  return async (who, key) => {
    waiting.push({ who, key });
    if (busy) return;
    busy = true;
    try {
      while (waiting.length) {
        const to = waiting[0].who;
        if (!ready(to)) { waiting = waiting.filter(w => w.who !== to); continue; }
        let n = 1;
        while (n < waiting.length && n < 64 && waiting[n].who === to) n++;
        const items = waiting.splice(0, n).map(w => ({ type: 'key', key: w.key }));
        await send([{ url: keysUrl(to.project, to.role), body: { items } }]);
      }
    } finally { waiting = []; busy = false; }
  };
}
