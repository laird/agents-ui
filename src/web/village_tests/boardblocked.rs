//! Buttons on the board's blocked issues (#616): Approve for one waiting on
//! approval, Discuss (a chat with the manager, prefilled with a review of the
//! issue) for each. Which note gets which is tested under node
//! (blockedwords.test.mjs).

use super::*;

#[test]
fn the_boards_blocked_issues_get_approve_and_discuss() {
    let modules = village_asset("modules.js").unwrap().1;
    assert!(modules.contains("import './boardblocked.js';"));
    assert!(modules.contains("import './blockedwords.js';"));
    let js = village_asset("boardblocked.js").unwrap().1;
    // Only the board's dialog (a development village's), only rows with buttons to offer.
    assert!(js.contains("if (!info.decide) return;"));
    assert!(js.contains("const acts = blockedActions(note, !!manager);"));
    // Approve posts the issue dialog's own decision (decisions.js, #565).
    assert!(js.contains("import { sendDecision } from './decisions.js';"));
    assert!(js.contains("await sendDecision(project, note.number, 'approve')"));
    assert!(village_asset("decisions.js").unwrap().1.contains("export async function sendDecision(project, n, action, comment)"));
    // Discuss opens the manager's chat with the review prompt on its line.
    assert!(js.contains("openChat(project, manager, discussTitle(note), reviewBlockedPrompt(note.number))"));
    // A button click is not a click on the row, which opens the issue.
    assert!(js.contains("e.stopPropagation();"));
    // Hidden on a read-only server.
    assert!(js.contains("if (!writable || mine !== blockedToken) return;"));
}
