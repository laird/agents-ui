//! The tally sign (village protocol `tallies`): one sign by the road, a line
//! per figure, and the list a figure fetches into the dialog. The sizes,
//! words and rows are tested under node (tallywords.test.mjs), the model in
//! framework.rs.

use super::*;

#[test]
fn the_tally_sign_stands_by_the_road_and_a_figure_opens_its_fetched_list() {
    let modules = village_asset("modules.js").unwrap().1;
    assert!(modules.contains("import './tallysign.js';"));
    assert!(modules.contains("import './tallywords.js';"));
    // layout.js clears its band beside the name sign, east of the road.
    let layout = village_asset("layout.js").unwrap().1;
    assert!(layout.contains("const tally = tallyFit ? { x: roadX + RD + 3, y: NAME_SIGN.y, ...tallyFit } : null;"));
    assert!(layout.contains("const band = Math.max(nameBand, tally ? tally.h + NAME_SIGN.below : 0);"));
    assert!(layout.contains("...(tally ? [[tally.x - 2, tally.y, tally.w + 4, tally.h + 1]] : []),"));
    let sign = village_asset("tallysign.js").unwrap().1;
    // Drawn at 2× in the theme's sign colours; a tap per line and one for the posts.
    assert!(sign.contains("const [frame, board, ink] = theme.sign || [P.woodD, P.parch, P.woodD];"));
    assert!(sign.contains("s.lines.forEach((_, k) => tap(s.x, s.y + padY + k * 6, s.w, 6, { kind: 'tally', k }));"));
    assert!(sign.contains("tap(s.x, s.y + s.board, s.w, s.h - s.board, { kind: 'tallysign' });"));
    // A line acts: it fetches the list and shows the rows; a failure says so with the url.
    assert!(sign.contains("registerHit({ kind: 'tally', act(o, sc) {"));
    assert!(sign.contains("const res = await fetch(t.list_url);"));
    assert!(sign.contains("if (res.ok) rows = listRows(await res.json());"));
    assert!(sign.contains("openInfo({ title, line: rows.length ? `${rows.length} listed` : 'Nothing listed.', project, tallyList: rows, links: [link] });"));
    assert!(sign.contains("Couldn't read the list (HTTP ${status})."));
    // The rows render into their own slot: the id links the url, then the name and the facts.
    let page = village_asset("index.html").unwrap().1;
    assert!(page.contains("<div id=\"d-tally\"></div>"));
    assert!(sign.contains("const id = r.url ? `<a href=\"${esc(r.url)}\" target=\"_blank\" rel=\"noopener\">${esc(r.id || r.name || 'open')}</a>` : esc(r.id);"));
    assert!(sign.contains("rowFacts(r, now).map(f => ` · ${esc(f)}`).join('')"));
}
