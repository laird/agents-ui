/* ---------- Where the chat and detail panels go (#595, for #563) ----------
 * No DOM, so node tests it (tools/village-tests/docklayout.test.mjs).
 *
 * A wide screen keeps the floating windows (the chat in its corner, no
 * taller than half the window). On a phone, a panel floating over the map
 * covers nearly all of it, so an open panel is DOCKED instead: the page is
 * pinned to the visual viewport, the map shrinks to the room above, and the
 * panel takes the rest, in the page's flow.
 *
 * The on-screen keyboard: iOS Safari overlays it without resizing the page,
 * Android (`interactive-widget=resizes-content`) resizes it. Either way the
 * visual viewport is what is left above it, so the dock follows
 * `visualViewport` (height, offsetTop), never `100vh` or `bottom: 0`. While
 * the keyboard is up the bar is hidden and the map collapses to a strip, so
 * the panel's latest lines and its input row stay above the keyboard. */

/* Narrower than this, or shorter on its short side than PHONE_SHORT (a phone
 * held sideways), panels dock. */
export const NARROW_W = 700;
export const PHONE_SHORT = 500;
/* The visual viewport at least this much shorter than the tallest seen while
 * typing: the keyboard is up. Smaller changes are the browser's own bars. */
export const KEYBOARD_MIN = 120;
/* The map, docked: never under MAP_MIN tall (STRIP_H with the keyboard up),
 * and never more than MAP_SHARE of the room. */
export const MAP_MIN = 120;
export const STRIP_H = 72;
export const MAP_SHARE = 0.5;
/* A floating window's tallest, as a share of the window. */
export const FLOAT_SHARE = 0.5;

export const isPhone = (width, height) => width < NARROW_W || Math.min(width, height) < PHONE_SHORT;

/* Whether the keyboard is up: something takes typing, and the visual
 * viewport is well short of the tallest it has been at this width. */
export const keyboardUp = (fullHeight, vvHeight, typing) => !!typing && fullHeight - vvHeight >= KEYBOARD_MIN;

/* The layout for a window `width` × `height` CSS px whose visual viewport is
 * `vvHeight` tall, `vvTop` down the page.
 *   open      a chat or detail panel is showing
 *   keyboard  the on-screen keyboard is up (keyboardUp)
 *   chrome    the height of what sits above the map (the bar, padding)
 *   aspect    the map's height over its width, so it gets no more room
 *             than it can fill; pad is the stage's own frame around it
 * Returns { mode: 'float', panelMax } on a wide screen, { mode: 'page' } on a
 * phone with nothing open, and otherwise { mode: 'dock', top, height, map,
 * dock, keyboard, chrome }: the page's box (the visual viewport), the map's
 * height, the panel's, and whether the bar shows (chrome 0: hidden). */
export function dockLayout({ width, height, vvHeight = height, vvTop = 0, open = false, keyboard = false, chrome = 0, aspect = 0, pad = 0 }) {
  if (!isPhone(width, height)) return { mode: 'float', panelMax: Math.floor(height * FLOAT_SHARE) };
  if (!open) return { mode: 'page' };
  const top = Math.max(0, Math.round(vvTop)), box = Math.max(0, Math.floor(vvHeight));
  if (keyboard) {
    const map = Math.min(STRIP_H, Math.floor(box * 0.3));
    return { mode: 'dock', top, height: box, map, dock: box - map, keyboard: true, chrome: 0 };
  }
  const room = Math.max(0, box - chrome);
  const fill = aspect > 0 ? Math.ceil(width * aspect) + pad : Infinity;
  const map = Math.max(Math.min(MAP_MIN, room), Math.min(fill, Math.floor(room * MAP_SHARE)));
  return { mode: 'dock', top, height: box, map, dock: room - map, keyboard: false, chrome };
}
