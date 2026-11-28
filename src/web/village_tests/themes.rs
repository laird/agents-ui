//! The themes: every slot filled, in every style.

use super::*;

#[test]
fn village_html_future_theme_fills_every_slot() {
    let body = &village_source();
    // Registered, offered in the Style picker, and remembered like the others.
    // Each theme is a folder whose index.js registers it under its id (#604).
    let registered = |name: &str| {
        let src = village_asset(&format!("themes/{name}/index.js")).unwrap().1;
        src.contains(&format!("registerTheme({});", name.to_uppercase())) && src.contains(&format!("id: '{name}', order: "))
    };
    assert!(registered("medieval") && registered("modern") && registered("future"));
    assert!(body.contains("for (const th of themeList(THEMES)) themePick.add(new Option(th.name, th.id));"));
    assert!(body.contains("name: 'Future',"));
    assert!(body.contains("localStorage.setItem('village-theme', themeName)"));
    let future = js_block(body, "FUTURE");
    let future_slots = slots(future);
    let medieval = slots(js_block(body, "MEDIEVAL"));
    for slot in ["labels", "ground", "channel", "hall", "B", "gate", "destination", "decor", "border", "people", "sign"] {
        assert!(medieval.iter().any(|s| s == slot), "slot parser missed {slot}: {medieval:?}");
    }
    for theme in ["MEDIEVAL", "MODERN"] {
        for slot in slots(js_block(body, theme)) {
            assert!(future_slots.contains(&slot), "Future has no `{slot}`, which {theme} defines");
        }
    }
    // Every area is named, so labels and dialogs read the same in Future.
    for label in ["docks: 'Cargo bay'", "board: 'Holo-board'", "houses: 'Pods'", "quay: 'Launch rail'", "castle: 'Spaceport'", "hall: 'Command dome'"] {
        assert!(future.contains(label), "missing label {label}");
    }
    // A pod for every kind of building the business district draws.
    let pods = js_block(body, "FB");
    for line in js_block(body, "MB").lines() {
        if let Some(kind) = line.strip_prefix("    ").and_then(|l| l.split_once("(c, x, y, st, t)")).map(|(k, _)| k) {
            assert!(pods.contains(&format!("    {kind}(c, x, y, st, t)")), "no Future pod for {kind}");
        }
    }
    // People are robots, with a look for every status.
    assert!(future.contains("people: ROBOTS,"));
    assert!(body.contains("export const ROBOTS = { style: 'future', body: ROBOT_BODY, dress: ROBOT_DRESS, draw: robot, everyStatus: true };"));
    assert!(body.contains("if (kin.draw) return kin.draw(c, x, y, seed, h, kind, opts);"));
    let eyes = &body[body.find("const ROBOT_EYE = {").unwrap()..];
    let eyes = &eyes[..eyes.find('}').unwrap()];
    for status in ["working", "idle", "blocked", "done", "stalled", "unknown"] {
        assert!(eyes.contains(&format!("{status}:")), "no robot look for {status}");
    }
    assert!(body.contains("const slumped = state.T.people.everyStatus && st === 'stalled';"));
    // In a world the platform takes the theme's pair; Future pairs with Modern.
    assert!(js_block(body, "MEDIEVAL").contains("pair: 'modern',") && js_block(body, "MODERN").contains("pair: 'medieval',"));
    assert!(js_block(body, "FUTURE").contains("pair: 'modern',"));
    assert!(body.contains("const otherTheme = () => THEMES[state.T.pair] || THEMES.medieval;"));
    // Reduced motion: no hovering bob and no sparks.
    assert!(body.contains("const now = () => (state.reduce ? 0 : performance.now());"));
    assert!(body.contains("kind === 'stand' && !state.reduce && blink("));
    assert!(body.contains("if (!state.reduce && blink(t + (h % 300), 120))"));
}

/// #597: the North Pole theme registers, the Style picker offers it, and it
/// borrows from the Medieval theme what it does not draw yet.
#[test]
fn the_north_pole_theme_is_offered_in_the_style_picker() {
    let body = &village_source();
    let np = village_asset("themes/northpole/index.js").unwrap().1;
    assert!(np.contains("registerTheme(NORTHPOLE);") && np.contains("id: 'northpole', order: 40,"));
    assert!(np.contains("name: 'North Pole',") && np.contains("extends: 'medieval',"));
    // The picker lists every registered theme by name: North Pole among them.
    assert!(body.contains("for (const th of themeList(THEMES)) themePick.add(new Option(th.name, th.id));"));
    let list = village_asset("themes.js").unwrap().1;
    assert!(list.contains("import './themes/northpole/index.js';"));
    // Its weather: a blizzard when red, and a sky drawn under every build's
    // weather. Each theme's weather draws its own storm and squall (#609).
    assert!(np.contains("weather: NORTHPOLE_WEATHER,"));
    let sky = village_asset("themes/northpole/world.js").unwrap().1;
    assert!(sky.contains("style: 'blizzard'") && sky.contains("sky: npSky"));
    assert!(sky.contains("snow(c, 0, 4, W, H - 4, Math.floor(W / 2), this.rain, t, 3);"));
    let weather = village_asset("weather.js").unwrap().1;
    assert!(weather.contains("if (wx.sky) wx.sky(c, W, H, t, kind, v.build);"));
    assert!(weather.contains("wx.squall(c, x0, y0, w, t);") && weather.contains("wx.storm(c, lay, W, H, t);"));
    // A partial red in the Medieval village still rains streaks under its cloud.
    let medieval = village_asset("themes/medieval/world.js").unwrap().1;
    assert!(medieval.contains("squall(c, x0, y0, w, t) { rain(c, x0, y0 + 5, w, 20, Math.floor(w / 2), this.rain, t); },"));
    // The sea is the caller's to name: the environment row's river and the overview's water.
    assert!(village_asset("envrow.js").unwrap().1.contains("state.T.channel(c, 0, lay.envCy, lay.W, 14, t, 0.6, 'sea');"));
}

/// build.rs itself, so its theme discovery runs on fixtures here (#604).
#[allow(dead_code)]
#[path = "../../../build.rs"]
mod build_script;

#[test]
fn themes_js_imports_every_theme_folder_in_order() {
    let list = village_asset("themes.js").unwrap().1;
    let imports: Vec<&str> = list.lines().filter(|l| l.starts_with("import ")).collect();
    assert_eq!(imports, ["import './themes/medieval/index.js';", "import './themes/modern/index.js';", "import './themes/future/index.js';", "import './themes/northpole/index.js';"]);
    let main = village_asset("main.js").unwrap().1;
    assert!(main.contains("import './themes.js';"));
    for name in ["medieval", "modern", "future", "northpole"] {
        assert!(!main.contains(name), "main.js names the {name} theme");
    }
}

#[test]
fn a_theme_folder_added_to_a_fixture_is_listed_with_no_other_edit() {
    let mut files: Vec<String> = ["main.js", "layout.js", "themes/registry.js", "themes/season.js", "themes/medieval/index.js", "themes/medieval/buildings.js", "themes/modern/index.js", "themes/future/index.js"]
        .iter()
        .map(|s| s.to_string())
        .collect();
    files.push("themes/northpole/index.js".into());
    files.sort();
    let read = |f: &str| match f {
        "themes/northpole/index.js" => "export const NORTHPOLE = {\n  id: 'northpole', order: 40, extends: 'medieval', season: { from: '12-01', to: '01-06' },\n};\nregisterTheme(NORTHPOLE);\n".to_string(),
        other => village_asset(other).unwrap().1.to_string(),
    };
    let themes = build_script::theme_folders(&files, read);
    let ids: Vec<&str> = themes.iter().map(|(_, id)| id.as_str()).collect();
    assert_eq!(ids, ["medieval", "modern", "future", "northpole"]);
    assert!(build_script::theme_list(&themes).ends_with("import './themes/future/index.js';\nimport './themes/northpole/index.js';\n"));
}

#[test]
#[should_panic(expected = "both have order 20")]
fn two_themes_with_one_order_stop_the_build() {
    let files = vec!["themes/a/index.js".to_string(), "themes/b/index.js".to_string()];
    build_script::theme_folders(&files, |f| format!("registerTheme({{ id: '{}', order: 20 }});", &f[7..8]));
}

#[test]
#[should_panic(expected = "no `order:`")]
fn a_theme_with_no_order_stops_the_build() {
    build_script::theme_folders(&["themes/a/index.js".to_string()], |_| "registerTheme({ id: 'a' });".to_string());
}

#[test]
fn a_themes_order_is_its_own_key_not_the_tail_of_border() {
    let themes = build_script::theme_folders(&["themes/a/index.js".to_string()], |_| "registerTheme({ id: 'a', border: 2, order: 40 });".to_string());
    assert_eq!(themes, [(40, "a".to_string())]);
}
