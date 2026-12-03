/* ---------- Buttons on the board's blocked issues (#616) ----------
 * In the board's dialog, each issue blocked by a label other than
 * `proposal` (proposals.js has those) gets what its label calls for
 * (blockedwords.js): Approve posts the same decision the issue's own
 * dialog does (decisions.js, #565); Discuss opens a chat with the manager
 * (chat.js, #566) with `/autocoder:review-blocked <N>` on its line, ready to
 * send. Hidden on a read-only server, as every other control is
 * (readonly.js). */
import { registerDialogPart } from './registry.js';
import { state } from './state.js';
import { esc } from './panels.js';
import { canWrite } from './readonly.js';
import { openChat } from './chat.js';
import { sendDecision } from './decisions.js';
import { BLOCKED_BUTTONS, blockedActions, discussTitle, reviewBlockedPrompt } from './blockedwords.js';

function blockedRow(li, project, manager, note, acts) {
  const box = document.createElement('div');
  box.className = 'decide blocked-acts';
  box.innerHTML = `<div class="opts">${acts.map(a => `<button type="button" data-b="${a}">${esc(BLOCKED_BUTTONS[a])}</button>`).join('')}</div><p class="dim" role="status"></p>`;
  li.appendChild(box);
  const msg = box.querySelector('[role=status]'), buttons = [...box.querySelectorAll('button')];
  box.addEventListener('click', async e => {
    // A click here is this button's, not the row's (which opens the issue, issuedialog.js).
    e.stopPropagation();
    const b = e.target.dataset && e.target.dataset.b;
    if (b === 'discuss') openChat(project, manager, discussTitle(note), reviewBlockedPrompt(note.number));
    else if (b === 'approve') {
      buttons.forEach(x => { x.disabled = true; }); msg.textContent = 'Sending…';
      const r = await sendDecision(project, note.number, 'approve');
      msg.textContent = r.words;
      if (r.ok) { box.querySelector('.opts').remove(); li.classList.add('decided'); return; }
      buttons.forEach(x => { x.disabled = false; });
    }
  });
}

/* The dialog this ask last filled: a slow answer for an earlier one is dropped. */
let blockedToken = 0;

registerDialogPart(info => {
  // Every dialog moves the token, so a late answer can't decorate a later list.
  const mine = ++blockedToken;
  if (!info.decide) return;
  const project = info.decide;
  canWrite().then(writable => {
    if (!writable || mine !== blockedToken) return;
    const v = (state.scenes[project] || {}).v, manager = v && v.manager && v.manager.role;
    for (const note of info.items || []) {
      const acts = blockedActions(note, !!manager);
      const li = acts.length && document.querySelector(`#d-meta li[data-n="${note.number}"]`);
      if (li && !li.querySelector('.blocked-acts')) blockedRow(li, project, manager, note, acts);
    }
  });
}, 22);
