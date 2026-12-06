//! A workstream's flags on a pole up its house's left side (#624): what the
//! page draws for `flags`. The words and geometry are tested under node
//! (flagwords.test.mjs), the model in framework.rs and flags.rs.

use super::*;

#[test]
fn a_house_with_flags_flies_them_on_a_pole_and_a_click_opens_the_house() {
    let modules = village_asset("modules.js").unwrap().1;
    assert!(modules.contains("import './flagpole.js';"));
    assert!(modules.contains("import './flagwords.js';"));
    let pole = village_asset("flagpole.js").unwrap().1;
    // Nothing drawn for a house without flags: a report without them looks as before.
    assert!(pole.contains("const lot = lay.lots[i], flags = houseFlags(h);"));
    assert!(pole.contains("if (!lot || !flags.length) return;"));
    // Placed by the tested geometry, with the "+N" badge past sixteen.
    assert!(pole.contains("const { slots, badge, more } = flagSlots(flags.length);"));
    assert!(pole.contains("slots.forEach((s, k) => cloth(g, s.x, s.y + 2, flags[k], t));"));
    assert!(pole.contains("letters(g, badge.x + 1, badge.y + 3, `+${Math.min(more, 999)}`, P.o);"));
    // Running flutters, waiting droops under a mark.
    assert!(pole.contains("const wave = flagWave(f.state, t), droop = f.state === 'waiting' ? 1 : 0;"));
    assert!(pole.contains("if (f.state === 'waiting') px(g, x, y, FLAG.w, 1, STATE.blocked);"));
    // The pole is part of the house: a click on it opens the house's dialog.
    assert!(pole.contains("{ kind: 'house', i });"));
}
