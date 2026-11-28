//! The screensaver mode and its Omarchy installer.

use super::*;

/// `/village?screensaver=1` (#382): the idle display the Omarchy
/// screensaver opens. Its decisions are tested under node (saver.js).
#[test]
fn village_html_has_a_screensaver_mode() {
    let body = &village_source();
    // Fitted to the whole display: the height bounds the scale too, and zoom is ignored.
    assert!(body.contains("const tall = state.screensaver || !matchMedia(NARROW).matches ||"));
    assert!(body.contains("if (state.screensaver || document.documentElement.classList.contains('docked')) return f;"));
    // No bar, picker or buttons; no cursor; the labels stay on.
    assert!(body.contains("html.screensaver .bar, html.screensaver .fstrip, html.screensaver .legend"));
    assert!(body.contains("cursor: none;"));
    assert!(body.contains("document.getElementById('labels-on').checked = true;"));
    // The page says after each poll whether the server answered; the strip and the "can't reach" read it.
    assert!(body.contains("window.dispatchEvent(new CustomEvent('village:polled', { detail: { ok, at: Date.now() } }))"));
    assert!(body.contains("polled(true);") && body.contains("polled(false);"));
    assert!(body.contains("Can't reach agents-tui on ${esc(location.hostname || 'this server')}"));
    assert!(body.contains("html.ss-offline .stage, html.ss-offline .ss-strip { visibility: hidden; }"), "no frozen map");
    // The hash may carry flags after the name (`#shop&screensaver`).
    assert!(!body.contains("decodeURIComponent(location.hash.slice(1))"), "every hash read goes through hashName");
    // Cycling replaces the hash, so the launcher's window keeps one history entry and may close.
    assert!(body.contains("history.replaceState(null, '', location.pathname + location.search + '#' + encodeURIComponent(next) + '&screensaver');"));
    // Input dismisses only when the launcher asked, through the title it watches for.
    assert!(body.contains("if (saverOpts.dismiss) armDismissal();"));
    assert!(body.contains("document.title = 'agents-village-screensaver-exit';"));
    let launcher = include_str!("../../../tools/omarchy-plugin/agents-village-screensaver/village-screensaver");
    assert!(launcher.contains("EXIT_TITLE=agents-village-screensaver-exit"));
    assert!(launcher.contains("local q=\"screensaver=1&dismiss=1\""));
    // Each page option is a file of its own (#522), read by the launcher and the installer.
    assert!(launcher.contains(". \"$HERE/options.sh\""));
    let cycle = include_str!("../../../tools/omarchy-plugin/agents-village-screensaver/options/cycle.sh");
    assert!(cycle.contains("saver_option cycle --cycle 30 number"));
    // Burn-in care: drift, and dim at night; never blank.
    assert!(body.contains("document.body.style.translate = `${d.x}px ${d.y}px`;"));
    assert!(body.contains("html.ss-dim { filter: brightness(.4); }"));
    // Today's landed count beside the 14-day mean (#500), only when the village has a GitHub summary.
    assert!(body.contains("landed: landedWords(v && v.github),"));
    // The average only once there is a full day to average (#508), and the tooltip says where it comes from.
    assert!(body.contains("`<b>${s.landed.today}</b> landed today${s.landed.avg === null ? '' : ` (avg <b>${s.landed.avg}</b>)`}</span>`"));
    assert!(body.contains("title=\"Issues GitHub closed as completed today; the average is over the full days before today\""));
}

/// "Since you last looked" (#479): after a quiet spell the launcher passes
/// `since=`; the page asks the server what closed and merged, and shows the
/// card over the dimmed map for 20 s. Its decisions are tested under node
/// (recap.js).
#[test]
fn screensaver_opens_with_a_since_you_last_looked_card() {
    let body = &village_source();
    assert!(body.contains("const since = recapSince(location.search)"));
    assert!(body.contains("fetch(`api/village/since?t=${Math.floor(since / 1000)}`"));
    assert!(body.contains("if (reachable && !recapped) { recapped = true; showRecap(card, since); }"));
    assert!(body.contains("setTimeout(close, RECAP_MS);"));
    assert!(body.contains("export const RECAP_MS = 20000;"));
    // Nothing in a module may shadow the global window (its listeners would break).
    assert!(!body.contains("const window =") && !body.contains("let window ="));
    assert!(body.contains("html.ss-recap-on .stage, html.ss-recap-on .ss-strip { filter: brightness(.3);"));
    assert!(body.contains("Nothing happened${m.waiting ? '' : ', and nothing is waiting on you'}."));
    // The launcher's since= comes from the recap option's file (#522).
    let recap = include_str!("../../../tools/omarchy-plugin/agents-village-screensaver/options/recap.sh");
    assert!(recap.contains("echo \"since=$since\""));
    // The spell starts at the last unlock, which the service records (#479).
    assert!(recap.contains("agents-village-screensaver/last-unlock\""));
    let service = include_str!("../../../tools/omarchy-plugin/agents-village-screensaver/Service.qml");
    assert!(service.contains("if (root.locked && !now) recordUnlock()"));
}

/// The installer and launcher (bash, in a throwaway HOME) and the page's
/// decisions (node, when it is installed).
#[test]
fn screensaver_install_and_page_tests_pass() {
    let root = env!("CARGO_MANIFEST_DIR");
    let dir = format!("{root}/tools/omarchy-plugin/agents-village-screensaver/tests");
    let out = std::process::Command::new("bash").arg(format!("{dir}/test_install.sh")).output().expect("run test_install.sh");
    assert!(out.status.success(), "test_install.sh failed:\n{}{}", String::from_utf8_lossy(&out.stdout), String::from_utf8_lossy(&out.stderr));
    // saver.test.mjs and recap.test.mjs (#479): every node test there.
    node_tests_in(&dir);
}
