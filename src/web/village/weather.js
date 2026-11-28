/* ---------- Weather: the build's health over the village (#414) ----------
 * The integration branch's build (`build`, src/web/build.rs) as weather a
 * glance can't miss (buildweather.js decides which):
 *   storm    the build is red: dark sky over the whole village, rain, and
 *            now and then lightning. A red BUILD BROKEN sign on the quay
 *            names the failing jobs, and the commit that turned it red is
 *            a crate with a red flag beside it;
 *   squall   red on one OS or one job: a smaller cloud over the gatehouse;
 *   drizzle  the build is running;
 *   clear    green or unknown, as before.
 * Each theme has its own (its `weather` slot, themes/<id>/world.js, #609):
 * a storm in the village, smog and alarm lights downtown, a red alert in
 * the future, a blizzard at the North Pole. The slot draws its storm and
 * what a squall's cloud brings, and says what falls (rain or snow); this
 * module draws the shape every theme shares. A theme's `weather.sky` draws
 * under it on every frame, whatever the build (the North Pole's snowfall).
 * With motion reduced the rain stands still and nothing flashes. The art is
 * drawn at 2× (#458), in weatherart.js. */
import { state } from './state.js';
import { R, shadow } from './palette.js';
import { blameCrate, brokenSign, clouds, puff, SIGN_W, SIGN_H } from './weatherart.js';
import { registerHit, registerKey, registerLabels, registerLayer, tap } from './registry.js';
import { link, repoUrl } from './dialogs.js';
import { actionsLink } from './ghlinks.js';
import { buildSign, buildWords, failingJobs, shortSha, weatherOf } from './buildweather.js';

/* Weather over the dev village, under the labels and over everything else. */
registerLayer({ z: 150, draw(c, { v, lay }, t) {
  const kind = weatherOf(v.build);
  if (!lay) return;
  const wx = state.T.weather, W = lay.devW || lay.W, H = lay.devH || lay.H;
  if (wx.sky) wx.sky(c, W, H, t, kind, v.build);
  if (kind === 'clear') return;
  if (kind === 'drizzle') { wx.fall(c, 0, 12, W, H - 12, Math.floor(W / 8), wx.rain, t, 2); return; }
  if (kind === 'squall') {
    // Over the gatehouse (or where the road meets the quay when there is none).
    const g = lay.gate, x0 = g ? g.x0 - 4 : lay.roadX - 20, y0 = g ? g.y - 12 : lay.quayY - 26, w = g ? g.w + 8 : 46;
    clouds(c, x0, y0, w, wx, t);
    wx.squall(c, x0, y0, w, t);
    tap(x0, y0 - 2, w, 12, { kind: 'build' });
    return;
  }
  // A storm over the whole village, in the theme's own weather.
  wx.storm(c, lay, W, H, t);
  tap(0, 0, W, 10, { kind: 'build' });
} });

/* Where the sign and the blamed commit's crate stand: on the quay, west of
 * the road down to it. */
const signAt = lay => ({ x: lay.roadX - 46, y: lay.quayY - 13 });

/* The BUILD BROKEN sign and the blame crate, while the build is red. */
registerLayer({ z: 86, draw(c, { v, lay }) {
  if (!buildSign(v.build) || !lay) return;
  const { x, y } = signAt(lay);
  shadow(c, x + 1, y + SIGN_H, SIGN_W, 1);
  brokenSign(c, x, y);
  tap(x, y, SIGN_W, SIGN_H, { kind: 'build' });
  const b = v.build;
  if (b.blame) {
    // The commit that turned it red: a crate under a red flag.
    const cx = x - 10, cy = y + 6;
    shadow(c, cx, cy + 7, 7, 1);
    blameCrate(c, cx, cy);
    tap(cx, cy - 7, 7, 14, { kind: 'blame' });
  }
} });

/* The sign's words, readable from across the room. */
registerLabels(sc => {
  const sign = buildSign(sc.v.build);
  if (!sign || !sc.L) return [];
  const { x, y } = signAt(sc.L);
  return [{ x: x + 13, y: y - 1, anchor: 'bottom', text: sign.title, sub: sign.detail, cls: 'buildsign' }];
}, 5);

/* ---------- Dialogs ---------- */
const buildLinks = (v, b) => [link('Open the run', b.url),
  ...(b.jobs || []).filter(j => j.url).map(j => link(`${j.name} · ${j.state}`, j.url)),
  repoUrl(v) && b.sha ? link(`Commit ${shortSha(b.sha)}`, `${repoUrl(v)}/commit/${b.sha}`) : null,
  // No run to open (green, or not known): the repo's workflow runs instead.
  b.url ? null : actionsLink(repoUrl(v))];

registerHit({ kind: 'build', dialog(o, sc) {
  const v = sc.v, b = v.build || {}, branch = v.pipeline.integration || 'The integration branch';
  const title = { red: b.partial ? 'Build partly broken' : 'Build broken', running: 'Build running', green: 'Build green' }[b.state] || 'Build';
  return { title, line: `${branch}: ${buildWords(b) || b.state || 'unknown'}`,
    meta: [failingJobs(b) || null, b.sha ? `at ${shortSha(b.sha)}` : null, b.blame ? `turned red at ${shortSha(b.blame)}` : null,
      ...(b.tests || []).slice(0, 12), (b.tests || []).length > 12 ? `+${b.tests.length - 12} more failing` : null, b.source ? `per ${b.source}` : null],
    links: buildLinks(v, b) };
} });

registerHit({ kind: 'blame', dialog(o, sc) {
  const v = sc.v, b = v.build || {}, base = repoUrl(v);
  return { title: `Commit ${shortSha(b.blame)}`, line: `turned ${v.pipeline.integration || 'the build'} red${b.since ? ` · ${buildWords({ state: 'red', since: b.since }).replace('build red · ', '')}` : ''}`,
    meta: [failingJobs(b) || null], links: [link('Open the run', b.url), base ? link('Open the commit', `${base}/commit/${b.blame}`) : null] };
} });

/* ---------- The Key's rows, in the theme's own weather ---------- */
registerKey({ group: 'Weather: the build', order: 20, rows: theme => {
  const wx = theme.weather, fall = wx.fall;
  return [
    [c => { R(c, 0, 0, 14, 14, wx.tint); puff(c, 0, 2, wx); fall(c, 2, 8, 10, 4, 3, wx.rain, 0, 2); },
      `${wx.words}: the build is red on every OS${wx.flash ? ' (lightning now and then)' : ''}`],
    [c => { puff(c, 0, 3, wx); fall(c, 4, 9, 7, 3, 2, wx.rain, 0, 2); }, 'A cloud over the gatehouse only: red on one OS or one job'],
    [c => fall(c, 2, 2, 10, 10, 4, wx.rain, 0, 2), `${wx.drizzle}: the build is running`],
    [c => brokenSign(c, 0, 0), 'BUILD BROKEN sign on the quay: the failing jobs; click for the tests and the run', SIGN_W],
    [c => blameCrate(c, 3, 7), 'A crate under a red flag on the quay: the commit that turned the build red'],
  ];
} });

