/* ---------- Data ----------
 * The feed: poll /api/village, fold each village into its scene (starting
 * the animations its changes call for), and show the village or world the
 * URL names, in the theme picked. */
import { buildWords } from './buildweather.js';
import { state } from './state.js';
import { THEMES, themeList } from './themes/registry.js';
import { chooseTheme, dayOf } from './themes/season.js';
import { EXT_NOTES, loadExtThemes } from './extthemes.js';
import { placeOverlays } from './registry.js';
import { cv, layout, shownScenes, sizeCanvas } from './layout.js';
import { esc, fit, toast } from './panels.js';
import { kbox, kbuttons, placeKeys, repoUrl } from './dialogs.js';
import { diff } from './trips.js';
import { releaseOf, sail } from './ship.js';
import { noteVoyages } from './voyages.js';
import { scrollToVillage } from './envrow.js';
import { fadeLive } from './features.js';
import { draw, updateWorld } from './worlds.js';
import { worldWords } from './worldloop.js';
import { legend, renderLegend } from './key.js';
import { hashName } from './saver.js';
import { OVERVIEW_NAME, overviewIslands, overviewWords } from './overviewmodel.js';
import { sizeOverview } from './overview.js';
import { selectValley, valleyWanted } from './valley.js';
import { arrangeDocks } from './docks.js';
import { fillEmpty, resetEmpty } from './startswarm.js';

const pick = document.getElementById('pick');
let themeName = 'medieval';

/* Fold a new model into its village's scene, starting the animations its
 * changes call for. */
function updateScene(v, t) {
  const scenes = state.scenes;
  const sc = scenes[v.project] || (scenes[v.project] = { v: null, porters: [], floats: [], gates: {}, voyage: null, supplies: [], nextAt: 0, fireworks: -1e9,
    lastDelivered: null, lastRelease: null, liveSince: {}, fade: {} });
  // The crates stand in dock order (prerequisites first) from here on, so
  // every slot, trip and trail agrees on where each one is.
  v.backlog = arrangeDocks(v.backlog);
  fadeLive(sc, v);
  const lay = layout(v);
  state.porters = sc.porters; state.floats = sc.floats;
  const said = diff(sc.v, v, lay, t, sc);
  sc.porters = state.porters; sc.floats = state.floats;
  // Reduced motion: nobody walks, so say what changed instead.
  if (state.reduce && said.length && shownScenes().some(([x]) => x === sc)) toast(`${v.project}: ${said.slice(0, 4).join(' · ')}${said.length > 4 ? ` · +${said.length - 4} more` : ''}`);
  // A new deployment at the last stop sails the ship. A village with no
  // release to compare (a runtime's stages) still lights up when work arrives.
  const rel = releaseOf(v), delivered = v.pipeline.stops.length ? v.pipeline.stops[v.pipeline.stops.length - 1].issues.join(',') : '';
  const was = sc.lastRelease, sameSource = rel && was && rel.split(':')[0] === was.split(':')[0];
  if (rel) { if (sc.v && sameSource && rel !== was) sail(sc, v, t); sc.lastRelease = rel; }
  else if (!was && sc.lastDelivered !== null && sc.v && delivered !== sc.lastDelivered && delivered) sc.fireworks = t;
  sc.lastDelivered = delivered;
  noteVoyages(sc, sc.v, v, t);
  sc.v = v; sc.L = lay;
  return sc;
}

/* Which village this is, always in the bar (the picker shows it only when
 * there are two or more), plus its GitHub page when a real issue URL shows
 * which repo it is (`repoUrl`), never a guess. */
function nameBar(name, v) {
  const vn = document.getElementById('vname'), a = document.getElementById('repo'), repo = v ? repoUrl(v) : null;
  vn.textContent = name;
  vn.hidden = !pick.hidden;
  a.hidden = !repo;
  if (repo) { a.href = repo; a.textContent = repo.replace(/^https:\/\/github\.com\//, '') + ' on GitHub'; }
}

/* `· autocoder · development`, `· agentex · runtime`: which framework drew it, and which half of the loop it is. */
function describe(v) {
  const fw = v.workflow || v.framework;
  return [fw, v.plane].filter(Boolean).map(x => '· ' + x).join(' ');
}
/* The name of what is shown, as the URL and the picker give it. */
export const viewName = view => (view ? (view.overview ? OVERVIEW_NAME : view.valley ? 'valley:' + view.valley : view.world || view.village) : undefined);

/* Every swarm at once (#481), when there is one to show. */
function selectOverview() {
  state.view = { overview: true };
  sizeOverview();
  document.getElementById('workflow').textContent = '\u00b7 ' + overviewWords(overviewIslands(state.villages, state.worlds));
  nameBar('All swarms', null);
  fit();
  if (state.reduce) draw(0);
  placeOverlays();
}

/* Show a village (`shop`) or a world (`world:shop`), or every swarm (`*`);
 * `shop@release` scrolls to that environment's village. */
function select(want) {
  const { villages, worlds } = state, [name, env] = String(want).split('@');
  // `?valley=<group>`: the group's valley, whatever the hash says (#510).
  if (valleyWanted()) { nameBar(`Valley \u00b7 ${valleyWanted()}`, null); selectValley(valleyWanted()); return; }
  if (name === OVERVIEW_NAME && villages.length) { selectOverview(); return; }
  const w = worlds.find(x => x.name === name);
  const v = villages.find(x => x.project === name);
  if (w) state.view = { world: w.name };
  else if (v || villages[0]) state.view = { village: (v || villages[0]).project };
  else return;
  const view = state.view;
  if (view.world) {
    shownScenes(); // lays the dev row out with the platform in its slot
    document.getElementById('workflow').textContent = worldWords(w);
    nameBar(`${w.dev} \u21c4 ${w.platform}`, villages.find(x => x.project === w.dev));
  } else {
    const sc = state.scenes[view.village];
    if (sc.L.slot) sc.L = layout(sc.v); // shown alone, a world's dev village has no platform in its row
    document.getElementById('workflow').textContent = describe(sc.v);
    nameBar(sc.v.project, sc.v);
    sizeCanvas(sc.L.W, sc.L.H);
  }
  fit();
  if (state.reduce) draw(0);
  const sc = state.scenes[view.world ? w.dev : view.village], e = env && sc && sc.L && sc.L.envs.find(x => x.s.name === env);
  if (e && state.scrolledTo !== want) { state.scrolledTo = want; scrollToVillage(e.x, e.top); }
  placeOverlays();
}

/* Whether the server answered, for what shows it (the screensaver's strip). */
const polled = ok => window.dispatchEvent(new CustomEvent('village:polled', { detail: { ok, at: Date.now() } }));

async function poll() {
  try {
    const res = await fetch('api/village');
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    const villages = state.villages = data.villages || [];
    const worlds = state.worlds = data.worlds || [];
    const t = performance.now();
    villages.forEach(v => updateScene(v, t));
    worlds.forEach(w => updateWorld(w, t));
    const swarms = [...worlds.map(w => w.name), ...villages.map(v => v.project)];
    // The picker ends with every swarm at once (#481).
    const names = swarms.length ? [...swarms, OVERVIEW_NAME] : swarms;
    const label = n => { const w = worlds.find(x => x.name === n); return n === OVERVIEW_NAME ? 'All swarms' : w ? `${w.dev} \u21c4 ${w.platform}` : n; };
    pick.hidden = swarms.length < 2;
    if (pick.options.length !== names.length || [...pick.options].some((o, i) => o.value !== names[i])) {
      pick.innerHTML = names.map(n => `<option value="${esc(n)}">${esc(label(n))}</option>`).join('');
    }
    const view = state.view;
    const want = String(hashName(location.hash) || viewName(view) || names[0] || '');
    if (names.includes(want.split('@')[0])) pick.value = want.split('@')[0];
    if (valleyWanted()) { pick.hidden = true; select(); } // the valley says itself what is missing
    else {
      document.getElementById('empty').hidden = villages.length > 0;
      cv.hidden = villages.length === 0;
      // No villages at all: there is no repo to be "in" (#578), so the empty
      // state offers Start swarm itself instead of just saying there is none.
      if (!villages.length) fillEmpty(document.getElementById('empty'));
      else { resetEmpty(); select(want.includes('@') && want.split('@')[0] === pick.value ? want : pick.value || names[0]); }
    }
    // The shown village's build, in words (weather.js draws it).
    const world = worlds.find(w => w.name === pick.value);
    // A valley is many villages: no one build speaks for it.
    const shown = valleyWanted() ? null : villages.find(v => v.project === (world ? world.dev : pick.value));
    const build = shown ? buildWords(shown.build) : '';
    const status = document.getElementById('status');
    // Its first read of GitHub is still running (#534): the backlog and build are to come.
    // The valley shows every village: any one still being read is said.
    const reading = (shown ? [shown] : valleyWanted() ? villages : []).some(v => v.reading) ? ' · reading GitHub…' : '';
    status.textContent = 'Live · updated ' + new Date().toLocaleTimeString() + (build ? ' · ' + build : '') + reading;
    status.classList.toggle('red', !!(shown && shown.build && shown.build.state === 'red'));
    polled(true);
  } catch (e) {
    document.getElementById('status').textContent = "Can't reach agents-tui. Retrying…";
    polled(false);
  }
  setTimeout(poll, 3000);
}

/* Start the page: the themes from outside the repo first (extthemes.js,
 * #606), then the theme from the URL, else the season's (season.js, #604)
 * unless the viewer picked one in it, else the one remembered; the Style
 * picker, the feed and the animation loop. */
export async function start() {
  await loadExtThemes();
  const stored = key => { try { return localStorage.getItem(key); } catch { return null; } };
  themeName = chooseTheme({
    themes: THEMES, url: new URLSearchParams(location.search).get('theme'),
    picked: stored('village-theme'), pickedOn: stored('village-theme-day'), today: new Date(),
  });
  state.T = THEMES[themeName];

  const themePick = document.getElementById('theme');
  // One option per registered theme, in picker order (`order`).
  for (const th of themeList(THEMES)) themePick.add(new Option(th.name, th.id));
  // An outside theme that was skipped is a note at the end, not an option.
  for (const { id, why } of EXT_NOTES) {
    const note = new Option(`${id}: not loaded`, '');
    note.disabled = true; note.title = why;
    themePick.add(note);
  }
  themePick.value = themeName;
  themePick.addEventListener('change', () => {
    themeName = themePick.value; state.T = THEMES[themeName];
    // Remembered with the day it was picked, so a seasonal theme knows the
    // pick was made in its window and stays out of the way (season.js).
    try { localStorage.setItem('village-theme', themeName); localStorage.setItem('village-theme-day', dayOf(new Date())); } catch {}
    const view = state.view;
    if (!legend.hidden) renderLegend();
    if (view) select(viewName(view));
  });
  pick.addEventListener('change', () => { location.hash = pick.value; select(pick.value); });
  window.addEventListener('hashchange', () => select(hashName(location.hash)));

  poll();

  if (!state.reduce) {
    // The first frame records what is clickable; place the keyboard targets then, not a poll later.
    const placed = () => String(viewName(state.view));
    const loop = t => { draw(t); if (!kbuttons.size && kbox.dataset.placed !== placed()) { kbox.dataset.placed = placed(); placeKeys(); } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
}
