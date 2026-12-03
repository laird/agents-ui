//! Quiet houses and the counted flag for open requests (#620): what the
//! page draws for a house with nobody in it and for `pending`. The words
//! are tested under node (pendingwords.test.mjs), the model in framework.rs.

use super::*;

#[test]
fn a_quiet_house_has_nobody_at_its_door_and_pending_flies_a_counted_flag() {
    let modules = village_asset("modules.js").unwrap().1;
    assert!(modules.contains("import './pendingflag.js';"));
    assert!(modules.contains("import './pendingwords.js';"));
    let life = village_asset("lifecycle.js").unwrap().1;
    // Nobody at the door of a quiet house: not awake, not asleep.
    assert!(life.contains("if (!away && !h.quiet) {"));
    // The dialog counts the requests and links where they are listed.
    assert!(life.contains("pendingWords(h)"));
    assert!(life.contains("pendingLink(h)"));
    let flag = village_asset("pendingflag.js").unwrap().1;
    assert!(flag.contains("const lot = lay.lots[i], n = pendingCount(h);"));
    assert!(flag.contains("numberTag(c, x + 2, y + 2, flagText(n), STATE.blocked, P.o);"));
    assert!(flag.contains("tap(x, y, 8, PENDING_FLAG.pole, { kind: 'house', i });"));
}
