//! The village sign (#602): the project's name where the road comes in,
//! drawn by each theme, clickable, and kept clear by labels. Its fitting and
//! drawing run under node (`tools/village-tests/signboard.test.mjs`).
use super::*;

#[test]
fn the_village_sign_is_drawn_by_the_theme_and_opens_the_village_dialog() {
    let sign = village_asset("namesign.js").unwrap().1;
    assert!(sign.contains("drawSign(state.T, c, NAME_SIGN.x, NAME_SIGN.y, fit);"));
    assert!(sign.contains("tap(NAME_SIGN.x, NAME_SIGN.y, fit.w, fit.h, { kind: 'namesign' });"));
    assert!(sign.contains("registerHit({ kind: 'namesign'"));
    assert!(sign.contains("link('Repository on GitHub', repo)"));
    // Labels keep off it.
    assert!(sign.contains("{ avoid: { x: NAME_SIGN.x, y: NAME_SIGN.y, w: fit.w, h: fit.h } }"));
}

#[test]
fn every_built_in_theme_has_a_village_sign_and_the_map_makes_room_for_it() {
    for (dir, theme) in [("medieval", "MEDIEVAL"), ("modern", "MODERN"), ("future", "FUTURE")] {
        let sign = village_asset(&format!("themes/{dir}/sign.js")).unwrap().1;
        assert!(sign.contains(&format!("{theme}.villageSign = ")), "{theme} draws no village sign");
    }
    let layout = village_asset("layout.js").unwrap().1;
    assert!(layout.contains("const { fit: sign, band } = nameSignBand(v.project, roadX);"));
    // The band is as tall as the taller of the name sign and the tally sign (#626).
    assert!(layout.contains("const top = 60 + Math.max(band, tally ? tally.h + TALLY_SIGN.below : 0);"));
    let valley = village_asset("valley.js").unwrap().1;
    assert!(valley.contains("nameSignFit(r.project || r.name, w - 8)"));
}
