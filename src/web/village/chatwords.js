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

/* A screen line without its box's borders. */
const bare = l => l.replace(/^[\s│|┃╭╮╰╯─━]+|[\s│|┃╭╮╰╯─━]+$/g, '');

/* A trust or consent prompt on screen: the panel never answers one for the
 * user, and says so (the swarm's own rule: worker-start never accepts one). */
const TRUST = /Do you trust the files in this folder|Is this a project you (?:created|trust)|Bypass Permissions mode|dangerously-skip-permissions|Yes, I accept/i;
/* Other clients' wording (Codex, Gemini, an MCP server's), looked for only in
 * an open menu and the few lines asking it: talk of trust stops nothing. */
const TRUST_MENU = /\bdo you (?:want to )?trust\b|\bone you trust\b|\btrust (?:this|the|parent)(?: contents of (?:this|the))? (?:folder|directory|project|workspace)\b|\bnew MCP servers? found\b|\buse this (?:and all future )?MCP servers?\b|\ballow \S+ to work in this folder\b/i;
const oneLine = lines => lines.join(' ').replace(/\s+/g, ' ');
export function trustPrompt(text) {
  // On one line: a narrow pane wraps the question.
  return TRUST.test(oneLine(plainPane(text).split('\n').slice(-30).map(bare))) || TRUST_MENU.test(oneLine(openMenu(text) || []));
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
 * select"), at the bottom of the pane: anything above a prompt line, the
 * agent's own or a shell's, is history, such as a menu already answered. */
const MENU_OPTION = /^([❯›▶●>]\s*)?(\d+)[.)]\s+\S/;
const MENU_FOOTER = /\benter to (?:select|confirm|submit|continue|choose|set)\b|↑\s*\/?\s*↓\s*(?:to )?(?:navigate|select|move|choose)|\b(?:use )?arrow keys to\b/i;
const PROMPT_LINE = /^[❯›>](?!\s*\d+[.)]\s)|^[!$#%](?:\s|$)|^➜|^\[?[\w.-]+@[\w.-]+[\s:].*[$#%>](?:\s|$)|^\S*[@~/\]]\S*\s?[$#%](?:\s|$)|[\w~/\])]\s?[$#]$/;
const RULE = /^\s*[╭─━]{3,}/;
export const menuOnScreen = text => !!openMenu(text);
/* The open menu's lines, from the question above it, or null. */
function openMenu(text) {
  const all = plainPane(text).split('\n').filter(l => l.trim()).slice(-40)
    .map((l, k, raw) => ({ l: bare(l), boxed: k > 0 && RULE.test(raw[k - 1]) })).filter(x => x.l);
  const lines = all.slice(all.findLastIndex(x => PROMPT_LINE.test(x.l)) + 1);
  // Far enough up for a question and its small print wrapped in a narrow
  // pane: refusing a menu costs less than answering a consent prompt.
  const from = at => lines.slice(Math.max(0, at - 12)).map(x => x.l);
  const footer = lines.findLastIndex((x, at) => at >= lines.length - 4 && MENU_FOOTER.test(x.l));
  const options = lines.map((x, at) => ({ at, boxed: x.boxed, m: MENU_OPTION.exec(x.l) })).filter(o => o.m);
  const k = options.findLastIndex(o => o.m[1]);
  // Options with no numbers: only the footer tells.
  if (k < 0) return footer < 0 ? null : all.slice(-15).map(x => x.l);
  let first = k;
  while (first > 0 && Number(options[first - 1].m[2]) === Number(options[first].m[2]) - 1) first--;
  if (footer > options[k].at) return from(options[first].at);
  // Nothing but a short hint under the options.
  if (lines.length - 1 - options.at(-1).at > 4) return null;
  const next = options[k + 1], after = !!next && !next.m[1] && Number(next.m[2]) === Number(options[k].m[2]) + 1;
  // A numbered draft on the agent's own line: straight under the input box's
  // rule (a menu has its question there), or Codex's, whose menus say "enter to".
  if (options[k].m[1].startsWith('›') || (options[k].boxed && first === k)) return null;
  return first < k || after ? from(options[first].at) : null;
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

/* What the panel sends, in the order asked: one request at a time, menu keys
 * pressed meanwhile going together in the next (64 a request, the server's
 * cap). `press` adds a menu key: `ready(who)` is asked before it goes, and a
 * no drops it, as does a failure for the same agent, since it was pressed
 * for a screen that never came. `run` adds the panel's other steps (a line,
 * Esc), which take the place of that agent's waiting keys. Each resolves
 * once sent, or dropped, and rejects if its own request failed. */
export function sendQueue(send, ready) {
  let waiting = [], busy = false;
  const drop = who => { waiting = waiting.filter(w => { const gone = w.key && w.who === who; if (gone) w.ok(); return !gone; }); };
  async function flush() {
    if (busy) return;
    busy = true;
    while (waiting.length) {
      const { who, key } = waiting[0];
      if (key && !ready(who)) { drop(who); continue; }
      let n = 1;
      while (key && n < waiting.length && n < 64 && waiting[n].key && waiting[n].who === who) n++;
      const batch = waiting.splice(0, n);
      const steps = key ? [{ url: keysUrl(who.project, who.role), body: { items: batch.map(w => ({ type: 'key', key: w.key })) } }] : batch[0].steps;
      try { await send(steps); batch.forEach(w => w.ok()); }
      catch (err) { drop(who); batch.forEach(w => w.no(err)); }
    }
    busy = false;
  }
  const add = entry => new Promise((ok, no) => { waiting.push({ ...entry, ok, no }); flush(); });
  return { press: (who, key) => add({ who, key }), run: (who, steps) => { drop(who); return add({ who, steps }); } };
}
