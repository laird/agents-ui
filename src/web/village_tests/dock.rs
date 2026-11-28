//! Docking the chat and detail panels below the map on a phone (#595, for #563).
//! Where they go is decided under node (docklayout.js); this checks the page
//! wires it up.

use super::*;

/// On a narrow screen an open panel docks under the map: the page follows the
/// visual viewport, so the input stays above the on-screen keyboard.
#[test]
fn village_panels_dock_on_a_phone() {
    let view = village_asset("dockview.js").unwrap().1;
    assert!(view.contains("import { dockLayout, keyboardUp } from './docklayout.js';"));
    assert!(view.contains("const dockPanels = [dialog, chatPanel];"), "both the detail dialog and the chat dock");
    // The visual viewport, not 100vh: its resize and its scroll (iOS scrolls it as the keyboard opens).
    assert!(view.contains("dockVV.addEventListener('resize', dockSoon); dockVV.addEventListener('scroll', dockSoon);"));
    assert!(view.contains("vvHeight = dockVV ? dockVV.height : window.innerHeight, vvTop = dockVV ? dockVV.offsetTop : 0"));
    assert!(view.contains("dockRoot.classList.toggle('docked', docked);"));
    assert!(view.contains("dockRoot.classList.toggle('kb-up', docked && L.keyboard);"));
    assert!(view.contains("dockRoot.style.setProperty('--map-h', L.map + 'px');"));

    let css = village_asset("village.css").unwrap().1;
    assert!(css.contains("html.docked:not(.screensaver) body { position: fixed; left: 0; right: 0; top: var(--vv-top, 0); height: var(--vv-h, 100dvh);"));
    assert!(css.contains("html.docked:not(.screensaver) .stage { display: flex; flex: 0 0 var(--map-h); min-height: 0; }"));
    assert!(css.contains("html.docked .dialog, html.docked .chat { position: relative;"), "in the page's flow, not floating");
    assert!(css.contains("html.kb-up .bar, html.kb-up .alabels, html.kb-up .legend { display: none; }"));
    assert!(css.contains("html.docked .hk.subject { opacity: 1;"), "the house the panel is about is ringed");
    // A wide screen keeps the corner window, at most half the window tall, and it minimises.
    assert!(css.contains("max-height: 50vh; max-height: 50dvh;"));
    assert!(css.contains("html:not(.docked) .chat.min > :not(h2):not(.chat-min):not(.chat-close) { display: none; }"));

    // Fit shrinks the whole map into the room above a docked panel.
    let panels = village_asset("panels.js").unwrap().1;
    assert!(panels.contains("|| document.documentElement.classList.contains('docked');"));
    // A hover's dialog never docks (the map would move from under the pointer),
    // and a docked map ignores the saved zoom, so the whole village shows.
    assert!(view.contains("const dockOpen = p => !p.hidden && !p.dataset.hover;"));
    assert!(panels.contains("if (state.screensaver || document.documentElement.classList.contains('docked')) return f;"));
    // The last thing clicked is marked, so the ring finds it.
    let dialogs = village_asset("dialogs.js").unwrap().1;
    assert!(dialogs.contains("if (info) { openInfo(info); hovered = true; dialog.dataset.hover = '1'; }"));
    assert!(dialogs.contains("markSubject(sc && sc.v ? `${sc.v.project}|${keyOf(o)}` : '');"));
    assert!(dialogs.contains("b.classList.toggle('subject', key === subject);"));
    // Android resizes the page for its keyboard; iOS overlays it either way.
    let html = village_asset("index.html").unwrap().1;
    assert!(html.contains("interactive-widget=resizes-content"));
}

/// The chat's line: Send on the keyboard, no autocorrect or capitals for
/// commands; Esc and Ctrl-C stay buttons, as phone keyboards have neither.
#[test]
fn village_chat_input_suits_a_phone_keyboard() {
    let chat = village_asset("chat.js").unwrap().1;
    assert!(chat.contains(r#"enterkeyhint="send" autocapitalize="off" autocorrect="off" spellcheck="false""#));
    assert!(chat.contains("CHAT_KEYS.map(k => `<button type=\"button\" data-key="));
    assert!(chat.contains("export const chatPanel = panel, chatOutput = out;"));
    assert!(chat.contains(r#"<button type="button" class="chat-min" aria-label="Minimise chat" aria-expanded="true">"#));
}
