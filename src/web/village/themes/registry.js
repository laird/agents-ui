/* ---------- Themes ----------
 * A theme decides how things look, never what they mean: every theme draws
 * the same slots (ground, roads, buildings per kind, stations) in the same
 * places, and keeps the shared status language -- lit windows for working,
 * an open door and an orange "!" for blocked, dust for stalled, fog for
 * unknown -- so switching themes never means relearning the map.
 *
 * A theme is one folder, themes/<id>/, whose index.js registers it (#604).
 * build.rs finds every themes/<id>/index.js and writes themes.js, which
 * imports them in their `order`; main.js imports themes.js and names no
 * theme, so adding a theme edits no shared file.
 *
 * What a theme registers:
 *   id       its key: the ?theme= value, what the picker remembers
 *   name     the Style picker's label
 *   order    its place in the picker (and in themes.js), distinct per theme
 *   pair     the theme a world draws its other half in
 *   extends  the theme it inherits from: a slot it doesn't define is that
 *            theme's. One level; the Medieval theme is the root and has
 *            every slot.
 *   season   { from: 'MM-DD', to: 'MM-DD' }: the default theme in that
 *            window (season.js), unless the viewer picked one
 *   labels, focus, weather, people, ... and every drawing slot.
 *
 * Slots: a feature module asks the theme for a slot (`state.T.<slot>`) and
 * never compares theme identities (#603): tools/village-tests/
 * themecontract.test.mjs fails on a module outside themes/ that compares a
 * theme or its id, reads state.T.robots, or imports a theme's folder (#605).
 * Each slot, what it draws, and the
 * status marks it must keep:
 *   people   who the villagers are (people.js's person(), #607):
 *              { style, body, dress, sash?, draw?, everyStatus? }
 *            style: a name for the look, which seeds who each agent is
 *              (with the agent's id) and picks sub-agents' props (subprops.js);
 *            body: four 8×12 body templates in people.js's letters (unless draw);
 *            dress: { cloth, accent, legs, mayor: { c, C, t, p } } colours;
 *            sash: the manager wears a sash (Medieval);
 *            mayorBody: the manager's own 8×12 template (North Pole's Santa);
 *            draw(c, x, y, seed, h, kind, opts): draws the figure itself
 *              instead (Future's robots and drones). It must keep the poses
 *              (stand, work, wave, carry, sit) and the status language:
 *              waving and a red "!" for blocked, a tool at work;
 *              and `opts.cloth` ([colour, fold], a group's, #625), when
 *              given, dresses the figure in place of its own;
 *            everyStatus: the figure shows every status, so a stalled one
 *              sits slumped at its door (lifecycle.js).
 *   ghost    ghost(d, t): a flaky test's ghost at the merge gate (ghosts.js,
 *            #607), drawn on the 2× detail grid `d` over GHOST_SHEET
 *            (ghostmarks.js), 12×14 detail pixels; `t` animates it, and
 *            state.reduce must hold it still.
 *   quay(c, x, y, w)   the quay's landing (ship.js), where landed work
 *            waits: w scene pixels wide, 7 tall. Optional: a theme without
 *            one draws its dock there.
 * The economy buildings (#608, each theme's economy.js), all on the 2×
 * detail grid `d`:
 *   almanac  { look, head(d, W, look), bar(d, look, ry, bar) }: the almanac
 *            (almanac.js). look: { name, rim, rimL, head, row, alt, now,
 *            grid, bar, barL } colours, name its label; head marks the
 *            panel's head, W detail pixels wide; bar draws one day's landed
 *            work along the row at ry, `bar` pixels long. The bounce pips,
 *            the revert cross and today's glint are the almanac's own.
 *   counting { look, roof(d, k), trim(d, k) }: the counting house
 *            (countinghouse.js). look: { name, wall, wallD, roof, roofD,
 *            trim, glass, coin, board, bar, door }; roof and trim draw the
 *            roof and the walls' beams or columns in those colours (k).
 *   coins(d, n, s)   a house's token use (coins.js): `n` of s.max coins,
 *            s.w wide, s.rows rows each, standing on row s.base. coins.js
 *            decides n (one more per doubling of the day's use); the slot must
 *            show it as a height, a taller stack or a fuller meter.
 *   barrel(d, level, s)   a house's context (barrels.js): the container,
 *            s.w × s.h, calling level() to draw the fill in its window
 *            (x 2-5, rows 2-13). The fill's colour and its flash at 95% are
 *            the barrel's own, and must show.
 *   well(d)  a worker held by a usage limit (well.js): a dry well or pump,
 *            12×16, with nothing coming out of it.
 * The pipeline and a world (#609), in themes/<id>/pipeline.js and world.js.
 * Each draws in detail pixels (detail.js) on the scene pixels its art always
 * covered; the feature module draws the shape every theme shares:
 *   banner   a feature's flag (bannerart.js): { foot(d), pole, cap, tail,
 *              hem, spec(d) }: the pole's foot and its colour, the knob
 *              while not live, a swallowtail cut (Medieval), the cloth's hem
 *              colour, and the spec lying at its foot. The cloth is always
 *              the feature's own colour; a stuck subtask's red pennant, a
 *              live flag's gold finial and sparkles are drawn for every theme.
 *   rework   rework(d, t): the crate the gate handed back, dressed for
 *            rework (bounceart.js), from the crate's corner, inside the
 *            bounce's tap (scene x-1..x+7, y-2..y+7). It must read as
 *            rejected, in red; `t` may pulse it, state.reduce holds it lit.
 *   debris   [light, mid, dark]: the broken boards (or scrap) by a house
 *            whose crate bounced twice or more (bounceart.js).
 *   env      the environment row (envart.js): its colours { roof, roofD,
 *            roofL, wall, wallD, bay, keep, keepD, pole, poleL, knob,
 *            merlon: [fill, light], boardLight } and the parts that differ:
 *            roofArt(g, W, k), eave(g, W), wallArt(g, W, k), bayArt(g, W, H, k)
 *            of the warehouse; keepArt(g, H, k) of the capital's keep;
 *            post(g), boardTrim(g, frame, ink), boardGlow(g) of the sign
 *            (`k` is the slot). The health flag's colour, the failed flag
 *            and the incident's flame are every theme's.
 *   barge    barge(g, col, t): a feature's boat on the canal (featureart.js),
 *            48×22 detail pixels, carrying the feature's colour; its crates
 *            are drawn over it. state.reduce holds it still.
 *   fog      { wash, wisp: [light, dark] }: the fog over a stop nothing
 *            reports (featureart.js, #597): the wash's 'r,g,b' and its wisps.
 *   hallPole [x, y]: where an epic's flag hangs (shipped.js), in detail
 *            pixels from the hall's origin.
 *   world    a world's channel, cart and sluice (worlds.js): { stream: {
 *              bed, edge, marks(g, W, w, yy, mark) }, cart(g), loads, sluice }:
 *            the channel's bed and banks and the flow marks of one 16-pixel
 *            step; the cart's body over its outline (its wheels and crates
 *            are every theme's) and how many crates it carries; the
 *            sluice's stone.
 *   weather  the build's weather (weather.js): { style, cloud, cloudD,
 *              rain, tint, alarm, alarmOff?, flash?, words, drizzle, fall,
 *              squall(c, x0, y0, w, t), storm(c, lay, W, H, t), sky? }, in
 *            scene pixels with weatherart.js's helpers. `words` names its
 *            storm in the Key, and `drizzle` a running build; a weather with
 *            a `flash` has lightning. `fall` is what comes down in a drizzle
 *            and the Key: weatherart's rain or snow, called (c, x0, y0, w, h,
 *            n, col, t, 2), the 2 a streak's length or the snow's wind. squall
 *            draws what the cloud over the gatehouse brings; storm draws the
 *            red build over the whole village; sky(c, W, H, t, kind, build),
 *            if any, draws under every build's weather (#597). squall and
 *            storm are called as methods and read their colours from `this`,
 *            so a theme that overrides `weather` gives the whole slot, e.g.
 *            `{ ...parent.weather, alarm }`. The clouds and the BUILD BROKEN
 *            sign are every theme's. Nothing may flash with state.reduce.
 *   sounds   the screensaver's quiet cues in the theme's voice (sounds.js,
 *            #489, #614): { bell, thunder, birdsong, horn }, each a list of
 *            notes made with soundcues.js's tone(), hiss() and chirps().
 *            Which cue plays, and when, is every theme's (soundcues.js). */
export const THEMES = {};

/* A theme that extends another: its own slots, and the parent's for the
 * rest. The parent is looked up when a slot is read, so the two may
 * register in either order. What says which theme it is (its id, name,
 * order and season) is never inherited: a child with no season of its own
 * is no seasonal default. */
const OWN = new Set(['id', 'name', 'order', 'season', 'extends']);
const inherit = theme => new Proxy(theme, {
  get: (t, k) => (k in t || OWN.has(k) ? t[k] : THEMES[t.extends]?.[k]),
  has: (t, k) => k in t || (!OWN.has(k) && THEMES[t.extends] ? k in THEMES[t.extends] : false),
});

/* Every theme draws its own sprites at 2×, in detail() (detail.js): its
 * buildings since #463-#465, which retired the Scale2x upscaling (#466).
 * tools/village-tests/scenepixels.test.mjs holds every theme to it. */
export function registerTheme(theme) {
  if (!theme || typeof theme.id !== 'string' || !theme.id) throw new Error('registerTheme: a theme needs an `id`');
  if (theme.extends === theme.id) throw new Error(`registerTheme: ${theme.id} extends itself`);
  THEMES[theme.id] = theme.extends ? inherit(theme) : theme;
  return THEMES[theme.id];
}

/* The registered themes in picker order: by `order`, then by id. */
export const themeList = (themes = THEMES) =>
  Object.values(themes).sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/* The registered themes as they are now, to tell what loading more changed
 * and to put it back: how extthemes.js skips an outside theme that fails
 * or would replace another (#606). */
export function snapshotThemes() {
  const was = { ...THEMES };
  return {
    replaced: () => Object.keys(was).filter(k => THEMES[k] !== was[k]),
    restore: () => {
      for (const k of Object.keys(THEMES)) if (!(k in was)) delete THEMES[k];
      Object.assign(THEMES, was);
    },
  };
}
