//! Coins by each house's door for its token use (#515, for #496): drawn from
//! `tokens.today` on the house (usage.rs, #514), and said in the house's
//! dialog. The scale and the drawing are tested under node (coins.test.mjs).

use super::*;

#[test]
fn houses_show_their_token_use() {
    assert!(village_asset("modules.js").unwrap().1.contains("import './coins.js';"));
    let coins = village_asset("coins.js").unwrap().1;
    // No field or nothing today: no stack.
    assert!(coins.contains("const lot = lay.lots[i], n = coinCount(h.tokens && h.tokens.today && h.tokens.today.total);"));
    assert!(coins.contains("if (!lot || !n) return;"));
    // A click on the stack opens its house.
    assert!(coins.contains("{ kind: 'house', i }"));
    // Every theme draws it, in its own `coins` slot (#608).
    assert!(coins.contains("theme.coins(d, n, { base: COIN_MAX * 2, w: COIN_W, rows: COIN_ROWS, max: COIN_MAX });"));
    for dir in ["medieval", "modern", "future"] {
        let eco = village_asset(&format!("themes/{dir}/economy.js")).unwrap().1;
        assert!(eco.contains("coins(d, n, s) {"), "{dir} draws no coins");
    }
    // The house dialog says today's use and its issue's.
    let lifecycle = village_asset("lifecycle.js").unwrap().1;
    assert!(lifecycle.contains("import { tokenWords } from './coins.js';"));
    assert!(lifecycle.contains("contextWords(h), ...tokenWords(h),"));
    // Clear of the house's flags (#628): coins and barrel both stand where
    // houseSeats puts them (the geometry is tested in coins.test.mjs).
    assert!(coins.contains("const { x, y } = houseSeats(lot, houseFlags(h).length).coins;"));
    let barrels = village_asset("barrels.js").unwrap().1;
    assert!(barrels.contains("const { x, y } = houseSeats(lot, houseFlags(h).length).barrel;"));
    // The key explains the scale.
    assert!(coins.contains("registerKey({ group: \"Beside a house: its token use\", order: 72,"));
}
