// The chat panel's words and requests (src/web/village/chatwords.js, #566):
//   node --test tools/village-tests/chatwords.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAT_KEYS, discussPrefill, inputUrl, keyQueue, keyStep, menuKey, menuOnScreen, paneUrl, plainPane, sendSteps, streamUrl, trustPrompt } from '../../src/web/village/chatwords.js';

test("it reads and types through the web terminal's own endpoints", () => {
  assert.equal(paneUrl('agents ui', 'wt-1'), 'api/swarms/agents%20ui/agents/wt-1/pane');
  assert.equal(streamUrl('p', 'manager'), 'api/swarms/p/agents/manager/pane/stream');
  assert.equal(inputUrl('p', 'manager'), 'api/swarms/p/agents/manager/input');
});

test('sending types the line, then presses Enter', () => {
  assert.deepEqual(sendSteps('p', 'manager', 'go ahead'), [
    { url: 'api/swarms/p/agents/manager/input', body: { text: 'go ahead', enter: false } },
    { url: 'api/swarms/p/agents/manager/keys', body: { items: [{ type: 'key', key: 'Enter' }] } },
  ]);
  assert.deepEqual(CHAT_KEYS.map(k => k.key), ['Escape', 'C-c']);
  assert.deepEqual(keyStep('p', 'wt-2', 'C-c').body, { items: [{ type: 'key', key: 'C-c' }] });
});

test('the output is plain text: no colours, no cursor moves, no trailing blank lines', () => {
  assert.equal(plainPane('\x1b[1;32m● done\x1b[0m\r\n\x1b[2K> \x1b]0;title\x07ok\n\n  '), '● done\n> ok');
  assert.equal(plainPane(null), '');
});

test('a trust or consent prompt is spotted, colours and all, and ordinary output is not', () => {
  assert.ok(trustPrompt('…\n\x1b[1mDo you trust the files in this folder?\x1b[0m\n❯ 1. Yes, proceed'));
  assert.ok(trustPrompt('WARNING: Claude Code running in Bypass Permissions mode\n❯ 1. No, exit\n  2. Yes, I accept'));
  assert.ok(!trustPrompt('Running cargo test…\n1209 passed'));
  // Only what is on screen now: a prompt scrolled far up is gone.
  assert.ok(!trustPrompt('Do you trust the files in this folder?\n' + 'line\n'.repeat(40)));
});

test('"Discuss with manager" starts the line with the issue, its blocking label and its question', () => {
  const d = { number: 42, labels: ['P2', 'needs-design'], blocked_reason: '🚫 **Blocked**\n\nSSE or WebSocket?' };
  assert.equal(discussPrefill(d), 'About #42 (needs-design): 🚫 **Blocked** SSE or WebSocket? — ');
  assert.equal(discussPrefill({ number: 7, labels: [] }), 'About #7: — ');
  assert.equal(discussPrefill({ number: 8, labels: ['bug'], blocked_reason: 'why' }), 'About #8 (bug): why — ');
});

const CLAUDE_MENU = '│ stale (#2930). Release them so workers can claim them?\n❯ 1. Release all 8 (Recommended)\n     Frees every lock\n  2. Release only 4\n  3. Type something.\n────\n  4. Chat about this\nEnter to select · ↑/↓ to navigate · Esc to cancel\n';
const IDLE = '────\n❯ \n────\n  ctx 26% of 1M | Opus 5\n  ⏵⏵ bypass permissions on · 2 shells · ← for agents\n';

test('a menu of choices is spotted, whichever client drew it (#631)', () => {
  assert.ok(menuOnScreen(CLAUDE_MENU));
  assert.ok(menuOnScreen('╭────╮\n│ Do you want to proceed?  │\n│ \x1b[36m❯ 1. Yes\x1b[0m   │\n│   2. No (esc)   │\n╰────╯\n'), 'boxed, coloured, no footer');
  assert.ok(menuOnScreen('Which?\n  1. A\n  2. B\n❯ 3. C\n'), 'the cursor on the last option');
  assert.ok(menuOnScreen('Allow command?\n› 1. Yes, proceed (y)\n  2. No (n)\n\n  Press enter to confirm or esc to cancel\n'), 'Codex');
  assert.ok(menuOnScreen('● 1. Allow once\n  2. Allow always\n'), 'Gemini');
  assert.ok(menuOnScreen('Select a model\n❯ Default\n  Haiku\nEnter to select · Esc to cancel\n'), 'options with no numbers');
  assert.ok(menuOnScreen('> \nan older prompt\n' + CLAUDE_MENU), 'an empty prompt above it is history');
});

test("an agent's own prompt, a plain list and an answered menu are not menus (#631)", () => {
  assert.ok(!menuOnScreen(IDLE));
  assert.ok(!menuOnScreen(CLAUDE_MENU + '● Released.\n' + IDLE), 'answered');
  assert.ok(!menuOnScreen('● Press Enter to select it.\n❯ try a suggestion\n  ctx 2%\n'), 'prose above a prompt with text on it');
  assert.ok(!menuOnScreen('Plan:\n1. Read the code\n2. Fix the bug\n'));
  assert.ok(!menuOnScreen(''));
  assert.ok(!menuOnScreen(null));
});

test('with a menu up and the line empty, the arrows and Enter are the menu\'s (#631)', () => {
  const sent = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown', 'Enter'].map(key => menuKey({ key }, '', true));
  assert.deepEqual(sent, ['Up', 'Down', 'Left', 'Right', 'Home', 'End', 'PageUp', 'PageDown', 'Enter']);
  assert.equal(menuKey({ key: 'ArrowDown' }, '', false), null, 'no menu: Up would recall an old message');
  assert.equal(menuKey({ key: 'Enter' }, '2', true), null, 'a typed number still goes by Send');
  for (const key of ['Tab', '2', 'a', 'Escape', 'toString']) assert.equal(menuKey({ key }, '', true), null, key);
  for (const mod of ['ctrlKey', 'altKey', 'metaKey', 'shiftKey', 'isComposing']) assert.equal(menuKey({ key: 'ArrowUp', [mod]: true }, '', true), null, mod);
  assert.equal(menuKey({ key: 'ArrowDown', repeat: true }, '', true), 'Down');
  assert.equal(menuKey({ key: 'Enter', repeat: true }, '', true), null, 'a held Enter answers one menu');
});

test('menu keys arrive in the order pressed, one request at a time (#631)', async () => {
  const sent = [], gates = [], a = { project: 'p', role: 'manager' };
  const push = keyQueue(steps => { sent.push(steps[0]); return new Promise((ok, no) => gates.push({ ok, no })); }, () => true);
  const done = push(a, 'Down');
  push(a, 'Down'); push(a, 'Enter');
  assert.equal(sent.length, 1, 'the rest wait for the first');
  gates[0].ok(); await new Promise(setImmediate);
  assert.equal(sent[1].url, 'api/swarms/p/agents/manager/keys');
  assert.deepEqual(sent.map(s => s.body.items.map(i => i.key)), [['Down'], ['Down', 'Enter']]);
  gates[1].ok(); await done;
});

test('keys are dropped once the panel leaves the agent or a send fails (#631)', async () => {
  const sent = [], a = { project: 'p', role: 'a' }, b = { project: 'p', role: 'b' };
  let now = a, fail = false;
  const push = keyQueue(async steps => { sent.push(steps[0].url); await null; if (fail) throw new Error('500'); }, who => who === now);
  const done = push(a, 'Down');
  push(a, 'Enter'); now = b; push(b, 'Up');
  await done;
  assert.deepEqual(sent, ['api/swarms/p/agents/a/keys', 'api/swarms/p/agents/b/keys'], "a's Enter was never sent");
  fail = true;
  const failed = push(b, 'Down'); push(b, 'Enter');
  await assert.rejects(failed, /500/);
  fail = false; await push(b, 'Up');
  assert.equal(sent.length, 4, 'the Enter behind the failure is gone, and the queue works again');
});
