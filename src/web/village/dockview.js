/* ---------- Docking the dockPanels on a phone (#595, for #563) ----------
 * docklayout.js decides; this measures the page and applies it. While the
 * chat (chat.js) or the detail dialog (dialogs.js) is open on a phone, the
 * page is pinned to the visual viewport (`html.docked`, village.css) with the
 * map above and the panel below, sized by CSS variables: --vv-top, --vv-h,
 * --map-h. `html.kb-up` hides the bar and collapses the map to a strip while
 * the on-screen keyboard is up. Closing the panel gives the map its room back.
 * Fit (dockPanels.js) refits on the viewport's resize, so it follows by itself. */
import { dockLayout, keyboardUp } from './docklayout.js';
import { chatPanel, chatOutput } from './chat.js';
import { dialog, markSubject } from './dialogs.js';
import { cv } from './layout.js';
import { fit } from './panels.js';
import { placeOverlays } from './registry.js';

const dockRoot = document.documentElement, dockVV = window.visualViewport;
const dockPanels = [dialog, chatPanel];
/* The tallest the visual viewport has been at this width: the height with no
 * keyboard, on iOS (which never resizes the page) and Android (which does). */
let dockFullH = 0, dockFullW = 0, dockBarH = 0;
/* A panel docks when it is open, and not a dialog a mouse hover opened. */
const dockOpen = p => !p.hidden && !p.dataset.hover;
const dockTyping = el => !!el && /^(INPUT|TEXTAREA)$/.test(el.tagName) && dockPanels.some(p => p.contains(el));

function applyDock() {
  // Pinch-zoomed: the visual viewport is the zoomed view, not the room the keyboard leaves.
  if (dockVV && Math.abs((dockVV.scale || 1) - 1) > 0.01) return;
  const width = window.innerWidth, vvHeight = dockVV ? dockVV.height : window.innerHeight, vvTop = dockVV ? dockVV.offsetTop : 0;
  if (Math.abs(width - dockFullW) > 50) { dockFullW = width; dockFullH = 0; } // turned round
  dockFullH = Math.max(dockFullH, vvHeight, window.innerHeight);
  const open = dockPanels.some(dockOpen), keyboard = keyboardUp(dockFullH, vvHeight, dockTyping(document.activeElement));
  // The bar's height, measured while it shows (the keyboard hides it).
  const bar = document.querySelector('.bar');
  if (bar && !dockRoot.classList.contains('kb-up')) dockBarH = bar.offsetHeight;
  const chrome = (bar ? dockBarH + 10 : 0) + 24; // the bar and its margin, the page's padding
  const L = dockLayout({ width, height: dockFullH, vvHeight, vvTop, open, keyboard, chrome,
    aspect: cv.width ? cv.height / cv.width : 0, pad: 28 });
  const docked = L.mode === 'dock', wasKb = dockRoot.classList.contains('kb-up'), mapWas = dockRoot.style.getPropertyValue('--map-h');
  dockRoot.classList.toggle('docked', docked);
  dockRoot.classList.toggle('kb-up', docked && L.keyboard);
  if (docked) {
    dockRoot.style.setProperty('--vv-top', L.top + 'px');
    dockRoot.style.setProperty('--vv-h', L.height + 'px');
    dockRoot.style.setProperty('--map-h', L.map + 'px');
  }
  // Fit at once for the new room, docked or not: the map's own resize
  // observer may only see it a frame or two later.
  const mapNow = docked ? L.map + 'px' : '';
  if (mapNow !== mapWas) {
    if (!docked) dockRoot.style.removeProperty('--map-h');
    if (!open) markSubject(''); // nothing open: no house to ring next time
    if (!cv.hidden) { fit(); placeOverlays(); }
  }
  // The keyboard just came up: the latest lines, just above the input.
  if (docked && L.keyboard && !wasKb) chatOutput.scrollTop = chatOutput.scrollHeight;
}
/* Once per burst of events (a keyboard sliding up sends several). */
let dockTimer = 0;
const dockSoon = () => { if (!dockTimer) dockTimer = setTimeout(() => { dockTimer = 0; applyDock(); }, 16); };
if (dockVV) { dockVV.addEventListener('resize', dockSoon); dockVV.addEventListener('scroll', dockSoon); }
window.addEventListener('resize', dockSoon);
document.addEventListener('focusin', dockSoon);
document.addEventListener('focusout', dockSoon);
if (typeof MutationObserver === 'function') {
  const dockWatcher = new MutationObserver(dockSoon);
  dockPanels.forEach(p => dockWatcher.observe(p, { attributes: true, attributeFilter: ['hidden', 'data-hover'] }));
}
applyDock();
