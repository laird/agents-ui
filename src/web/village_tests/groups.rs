//! Worker groups (village protocol `group`): a figure dressed in its group's
//! colour and the legend on the house's card. The words and colours are
//! tested under node (groupwords.test.mjs), the model in framework.rs.

use super::*;

#[test]
fn people_dress_in_their_group_colour_and_the_house_card_carries_the_legend() {
    let modules = village_asset("modules.js").unwrap().1;
    assert!(modules.contains("import './groups.js';"));
    assert!(modules.contains("import './groupwords.js';"));
    // person() takes a cloth over the theme's own.
    let people = village_asset("people.js").unwrap().1;
    assert!(people.contains("const cloth = opts.cloth || (opts.mayor ? [dress.mayor.c, dress.mayor.C] : dress.cloth[(h >>> 7) % dress.cloth.length]);"));
    // The crew at the door, the second crew member and every helper are dressed where they are drawn.
    let life = village_asset("lifecycle.js").unwrap().1;
    assert!(life.contains("const dress = crewDress(h, 0);"));
    assert_eq!(life.matches("...dress }").count(), 5, "the five crew figures at the door");
    assert!(life.contains("person(c, lot.x + 12, lot.y + 11, h.id + '#crew', 'stand', crewDress(h, 1));"));
    assert_eq!(life.matches("...helperDress(sa) }").count(), 2, "the house's helpers and the manager's");
    // The legend: a dialog part into its own slot, a swatch per group.
    let page = village_asset("index.html").unwrap().1;
    assert!(page.contains("<div id=\"d-groups\"></div>"));
    let groups = village_asset("groups.js").unwrap().1;
    assert!(groups.contains("const rows = info.house ? groupLegend(info.house) : [];"));
    assert!(groups.contains("<span class=\"swatch\" style=\"background:${esc(r.color)}\"></span>"));
    assert!(groups.contains("registerKey({ group: 'Beside a house: worker groups', order: 74, rows: () => ["));
    let css = village_asset("village.css").unwrap().1;
    assert!(css.contains(".dialog .swatch {"));
}
