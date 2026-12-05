//! The flagpole on a house (village protocol `flags`): a pole up the house
//! with a flag per entry, one column or two, and the "+N" badge. The
//! geometry and words are tested under node (flagwords.test.mjs), the model
//! in framework.rs.

use super::*;

#[test]
fn a_house_with_flags_flies_them_from_a_pole_and_lists_them_in_its_dialog() {
    let modules = village_asset("modules.js").unwrap().1;
    assert!(modules.contains("import './flagpole.js';"));
    assert!(modules.contains("import './flagwords.js';"));
    let pole = village_asset("flagpole.js").unwrap().1;
    // A pole per house with flags, its flags placed by flagwords.js, a badge for the rest.
    assert!(pole.contains("const lot = lay.lots[i], flags = flagsOf(h);"));
    assert!(pole.contains("if (!lot || !flags.length) return;"));
    assert!(pole.contains("const placed = flagpoleArt(c, x, y, flags, FLAGPOLE.h, t + i * 311);"));
    assert!(pole.contains("{ kind: 'flag', i, k: f.k }"));
    assert!(pole.contains("badge(c, bx, by, placed.more);"));
    // Running flags move at the tip, waiting ones droop under a mark, still ones hang flat.
    assert!(pole.contains("const lift = f.state === 'running' && !state.reduce ? (blink(t, 240) ? -1 : 0) : 0;"));
    assert!(pole.contains("const tip = i >= f.w - 6, dy = tip ? (f.state === 'waiting' ? 1 : lift) : 0;"));
    assert!(pole.contains("if (f.state === 'waiting') px(g, f.x + f.w - 1, f.y - 1, 1, 1, STATE.blocked);"));
    // Drawn at 2×, inside detail().
    assert!(pole.contains("detail(c, x, y, g => {"));
    // The house's dialog counts them; a flag has a dialog of its own; the Key shows the three states.
    let life = village_asset("lifecycle.js").unwrap().1;
    assert!(life.contains("pendingWords(h), flagWords(h), ...groupWords(h),"));
    assert!(pole.contains("registerHit({ kind: 'flag', dialog(o, sc) {"));
    assert!(pole.contains("registerKey({ group: 'On a house: its flags', order: 73, rows: () => ["));
    // Tab order: a flag belongs to its house (keyorder.js).
    let order = village_asset("keyorder.js").unwrap().1;
    assert!(order.contains("o.kind === 'flag' ||"));
    assert!(order.contains("flag: 5 }"));
}
