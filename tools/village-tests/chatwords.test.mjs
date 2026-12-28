// The chat panel's words and requests (src/web/village/chatwords.js, #566):
//   node --test tools/village-tests/chatwords.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAT_KEYS, discussPrefill, inputUrl, keyStep, menuKey, menuOnScreen, paneUrl, plainPane, sendQueue, sendSteps, streamUrl, trustPrompt } from '../../src/web/village/chatwords.js';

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

test("a draft on the agent's line, or a menu left above a shell, is not a menu (#631)", () => {
  assert.ok(!menuOnScreen('● Ready.\n────\n❯ 1. fix the thing\n  2. then test\n────\n  ctx 26% of 1M\n'), 'a numbered draft');
  assert.ok(!menuOnScreen('╭─────╮\n│ > 1. fix it   │\n│   2. test     │\n╰─────╯\n'), 'a boxed one');
  assert.ok(!menuOnScreen('› 1. fix it\n  2. test\n\n  gpt-5 · 40% context left\n'), "Codex's");
  for (const shell of ['user@host:~$', 'user@host:~/src$ ls', '~/src %', 'root@host:/#', '$', '! ', '➜  src git:(master) ✗', 'user@host ~/src>', '[user@host src]$ ls']) assert.ok(!menuOnScreen('Proceed?\n❯ 1. Yes\n  2. No\n' + shell), shell);
  assert.ok(!menuOnScreen('Proceed?\n❯ 1. Yes\n  2. No\n' + 'more output\n'.repeat(5)), 'output has gone on below it');
  assert.ok(!menuOnScreen('● Press enter to confirm\n────\n❯ 1. fix\n  2. test\n────\n'), 'a footer above a draft');
  assert.ok(menuOnScreen('Which?\n  1. A\n  2. B\n────\n❯ 3. Chat about this\n'), 'a rule inside a menu');
});

test("every client's trust or consent menu is refused, wrapped or not (#631)", () => {
  const refused = [
    'Do you trust the contents of this directory?\n› 1. Yes, continue\n  2. No, quit\n  Press enter to continue',
    'Do you trust this folder?\n● 1. Trust folder\n  2. Trust parent folder\n  3. Don\'t trust',
    'New MCP server found in .mcp.json: x\n❯ 1. Use this MCP server\n  2. Continue without\nEnter to confirm',
    '│ Is this a project   │\n│ you created or one you trust? │\n│ ❯ 1. Yes │\n│   2. No │',
  ];
  refused.push('Allow Codex to work in this folder without asking for approval?\n› 1. Yes\n  2. No\nPress enter to continue');
  // Wrapped at 32 columns, with the small print between question and options.
  refused.push('New MCP server found in\n.mcp.json: github\nMCP servers may execute code or\naccess system resources. All\ntool calls require approval.\nLearn more in the MCP\ndocumentation.\n❯ 1. Use this and all future MCP\nservers in this project\n2. Use this MCP server\n3. Continue without using this\nMCP server\nEnter to confirm · Esc to cancel');
  refused.push('Do you trust the contents of this directory?\n' + 'small print\n'.repeat(9) + '› 1. Yes, continue\n  2. No, quit\nPress enter to continue');
  for (const pane of refused) assert.ok(trustPrompt(pane), pane);
  assert.ok(!trustPrompt(CLAUDE_MENU));
  for (const pane of [
    '● The config has two MCP servers.\n' + CLAUDE_MENU,
    'What next?\n❯ 1. Restart the MCP server\n  2. Wait\nEnter to select',
    '● I would not trust the cache here.\nDo you want to proceed?\n❯ 1. Yes\n  2. No\n',
    'Where should the consent banner go?\n❯ 1. Top\n  2. Bottom\nEnter to select',
    'Do you trust this folder?\n' + 'line\n'.repeat(14) + CLAUDE_MENU,
  ]) { assert.ok(!trustPrompt(pane), pane); assert.ok(menuOnScreen(pane), pane); }
  assert.ok(!trustPrompt('● Do you trust the cache here? I would not.\n' + IDLE), 'talk of trust, no menu');
});

const A = { project: 'p', role: 'a' }, B = { project: 'p', role: 'b' };
const names = steps => steps.map(s => `${s.url.split('/')[4]}:${s.body.items ? s.body.items.map(i => i.key).join('+') : s.body.text}`).join(' ');
/* A queue whose requests wait to be let go: `go(k)`, or `go(k, true)` to fail. */
function gated(ready = () => true) {
  const sent = [], gates = [];
  const q = sendQueue(steps => { sent.push(names(steps)); return new Promise((ok, no) => gates.push({ ok, no })); }, ready);
  const go = async (k, fail) => { if (fail) gates[k].no(new Error('500')); else gates[k].ok(); await new Promise(setImmediate); };
  return { q, sent, go };
}

test('menu keys arrive in the order pressed, one request at a time (#631)', async () => {
  const { q, sent, go } = gated();
  q.press(A, 'Down'); q.press(A, 'Down');
  const last = q.press(A, 'Enter');
  assert.deepEqual(sent, ['a:Down'], 'the rest wait for the first');
  await go(0); await go(1); await last;
  assert.deepEqual(sent, ['a:Down', 'a:Down+Enter']);
});

test('waiting keys are dropped once the panel leaves their agent (#631)', async () => {
  let now = A;
  const { q, sent, go } = gated(who => who === now);
  q.press(A, 'Down');
  const dropped = q.press(A, 'Enter');
  now = B; q.press(B, 'Up');
  await go(0); await dropped; await go(1);
  assert.deepEqual(sent, ['a:Down', 'b:Up']);
});

test("a failure drops that agent's waiting keys, not another's (#631)", async () => {
  const { q, sent, go } = gated();
  const failed = assert.rejects(q.press(A, 'Down'), /500/);
  q.press(A, 'Enter'); q.press(B, 'Up');
  await go(0, true); await failed; await go(1);
  q.press(A, 'Up'); await go(2);
  assert.deepEqual(sent, ['a:Down', 'b:Up', 'a:Up'], 'and the queue works again');
});

test('Esc or a sent line replaces the keys still waiting, after the one on its way (#631)', async () => {
  const { q, sent, go } = gated();
  q.press(A, 'Down'); q.press(A, 'Enter');
  q.run(A, [keyStep('p', 'a', 'Escape')]);
  q.run(A, sendSteps('p', 'a', 'hi'));
  await go(0); await go(1); await go(2);
  assert.deepEqual(sent, ['a:Down', 'a:Escape', 'a:hi a:Enter']);
});
