// A voyage's vessel travels between two environment stops whatever its hull
// (src/web/village/voyages.js, #612): it moors beside the source's east dock
// and the target's west dock, since the gap between villages is narrower
// than any hull.
//   node --test tools/village-tests/voyages.test.mjs
// Also run by `cargo test village_node_tests`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VILLAGE } from './modules.mjs';

const stub = () => new Proxy(function () {}, {
  get(t, k) {
    if (k === Symbol.toPrimitive) return () => '';
    if (k === Symbol.iterator) return function* () {};
    if (k === 'length') return 0;
    if (k === 'then') return undefined;
    return stub();
  },
  apply: () => stub(), construct: () => stub(), set: () => true,
});
globalThis.document ??= stub();
globalThis.window ??= stub();
globalThis.localStorage ??= stub();
globalThis.location ??= { hash: '', search: '' };
performance.now = () => 0;

const { state } = await import(new URL('state.js', VILLAGE));
const { ENV_GAP, ENV_W, ENV_X0 } = await import(new URL('layout.js', VILLAGE));
const { ENV_DOCK, SHED } = await import(new URL('envrow.js', VILLAGE));
const { reach, voyagePose, VOYAGE_SAIL } = await import(new URL('voyages.js', VILLAGE));
const { THEMES } = await import(new URL('themes/registry.js', VILLAGE));
for (const id of ['medieval', 'modern', 'future', 'northpole']) await import(new URL(`themes/${id}/index.js`, VILLAGE));

const envs = ['deploy', 'release'].map((name, k) => ({ s: { name }, x: ENV_X0 + k * (ENV_W + ENV_GAP), w: ENV_W }));
const lay = { envs, envCy: 120 };
const vo = { from: 'deploy', to: 'release', sha: 'abc', state: 'sailing' };
const as = (T, f) => { const was = [state.T, state.reduce]; state.T = T; try { return f(); } finally { [state.T, state.reduce] = was; } };

test('every theme\'s vessel travels from one stop to the next', () => {
  for (const [id, T] of Object.entries(THEMES)) as(T, () => {
    const [h0, , hw] = T.hull, r = reach(lay, vo), [src, dst] = envs;
    assert.ok(r.end - r.start >= 8, `${id}: travels ${r.end - r.start}, hull ${hw}`);
    // Moored over the source's east dock, then the target's west dock, overhanging the gap
    // and clear of each village's warehouse.
    const west = r.start + h0, east = r.end + h0;
    assert.equal(west, src.x + src.w - ENV_DOCK, `${id}: loads at the source's east dock`);
    assert.equal(east + hw, dst.x + ENV_DOCK, `${id}: docks at the target's west dock`);
    assert.ok(east + hw < dst.x + SHED.dx && west > src.x + SHED.dx + SHED.w, `${id}: clear of the warehouses`);
    state.reduce = false;
    const xs = [0, VOYAGE_SAIL / 2, VOYAGE_SAIL].map(t => voyagePose(vo, lay, 0, t).x);
    assert.ok(xs[0] < xs[1] && xs[1] < xs[2], `${id}: under way it moves east ${xs}`);
    assert.equal(voyagePose({ ...vo, state: 'docked' }, lay, 0, 0).x, r.end, `${id}: docked`);
    assert.equal(voyagePose({ ...vo, state: 'loading' }, lay, 0, 0).x, r.start, `${id}: loading`);
  });
});

test('from the dev village the vessel starts at the row river\'s west end', () => {
  for (const [id, T] of Object.entries(THEMES)) as(T, () => {
    const r = reach(lay, { ...vo, from: 'dev', to: 'deploy' });
    assert.ok(r.start + T.hull[0] <= 2, id);
    assert.ok(r.end - r.start >= 8, id);
    assert.equal(r.end + T.hull[0] + T.hull[2], envs[0].x + ENV_DOCK, `${id}: docks at the first stop's west dock`);
  });
});
