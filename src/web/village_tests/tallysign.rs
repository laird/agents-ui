//! The tally sign (#626): what the page does with a report's `tallies`.
//! The words, geometry and row parsing are tested under node
//! (tallywords.test.mjs), the model in tallies.rs and framework.rs.

use super::*;

#[test]
fn the_tally_sign_stands_by_the_road_and_a_line_opens_its_list() {
    let modules = village_asset("modules.js").unwrap().1;
    assert!(modules.contains("import './tallysign.js';"));
    // The layout makes room for it across the road from the name sign.
    let layout = village_asset("layout.js").unwrap().1;
    assert!(layout.contains("const tally = tallySignFit(v.tallies, roadX + RD + TALLY_SIGN.gap, cx0 + vw - 2, NAME_SIGN.y);"));
    assert!(layout.contains("const top = 60 + Math.max(band, tally ? tally.h + TALLY_SIGN.below : 0);"));
    let sign = village_asset("tallysign.js").unwrap().1;
    // Nothing drawn without tallies: a report without them looks as before.
    assert!(sign.contains("const fit = lay.tally;\n  if (!fit) return;"));
    // A line per tally is a click target; the "+N" line opens nothing.
    assert!(sign.contains("if (!fit.lines[r.k].more) tap(r.x, r.y, r.w, r.h, { kind: 'tally', k: r.k });"));
    // The browser fetches the list; the rows are escaped and only safe links open.
    assert!(sign.contains("fetch(info.tally.url, { headers: { Accept: 'application/json' }"));
    assert!(sign.contains("`<a href=\"${esc(r.url)}\" target=\"_blank\" rel=\"noopener\">${esc(tallyRowWords(r))}</a>`"));
    assert!(sign.contains(".catch(() => show(fact(emptyWords('error'))))"));
    // A slow answer never fills a later dialog.
    assert!(sign.contains("const mine = ++tallyToken;"));
}
