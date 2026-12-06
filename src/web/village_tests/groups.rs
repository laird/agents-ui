//! Agent and helper groups (#625): what the page does with `group`. The
//! words and colours are tested under node (groupwords.test.mjs), the
//! model and its counts in groups.rs and framework.rs.

use super::*;

#[test]
fn figures_wear_their_group_and_the_house_dialog_lists_the_groups() {
    let modules = village_asset("modules.js").unwrap().1;
    assert!(modules.contains("import './groups.js';"));
    assert!(modules.contains("import './groupwords.js';"));
    // people.js dresses a figure in its group's colour, in place of its own.
    let people = village_asset("people.js").unwrap().1;
    assert!(people.contains(": opts.cloth || dress.cloth[(h >>> 7) % dress.cloth.length];"));
    // Every figure of a house's crew and helpers asks for its group's cloth.
    let life = village_asset("lifecycle.js").unwrap().1;
    assert_eq!(life.matches("cloth: crewCloth(h, 0)").count(), 5, "the first of the crew, in each pose");
    assert!(life.contains("{ cloth: crewCloth(h, 1) }"));
    assert!(life.contains("cloth: subCloth(h, sa)"));
    assert!(life.contains("cloth: subCloth(v.manager, sa)"));
    assert!(village_asset("well.js").unwrap().1.contains("cloth: crewCloth(h, 0)"));
    // A theme that draws its own people (Future's robots and drones) wears it too.
    let robots = village_asset("themes/future/robots.js").unwrap().1;
    assert!(robots.contains(": opts.cloth || dress.cloth[(h >>> 7) % dress.cloth.length];"));
    assert!(robots.contains("(opts.cloth && opts.cloth[0]) || opts.accent"));
    // The house's dialog lists each group beside a swatch.
    let groups = village_asset("groups.js").unwrap().1;
    assert!(groups.contains("const rows = groupRows(info.house);"));
    assert!(groups.contains("class=\"group-swatch\""));
    assert!(village_asset("village.css").unwrap().1.contains(".dialog .group-swatch"));
}
