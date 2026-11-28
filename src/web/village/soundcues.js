/* ---------- Sound cues: the decisions ----------
 * Which quiet cue the screensaver plays, if any (#489), with no DOM, so node
 * can test it (tools/village-tests/soundcues.test.mjs). sounds.js plays them,
 * in the voice of the theme's `sounds` slot (#614).
 *
 * Cues mark transitions only, seen between two polls, never a state that
 * lasts: a bell when more starts waiting on you, thunder when the build
 * breaks, birdsong when it is green again, a ship's horn when a deploy docks
 * at the production (right-most) environment (sleigh bells at the North
 * Pole, #601). The first poll of a village
 * only sets the baseline, so opening the page is silent. */
import { saverSummary } from './saver.js';

/* Most important first: one poll plays at most one cue, the first of these. */
export const CUES = ['thunder', 'bell', 'horn', 'birdsong'];

/* What a village's cues are decided from. The build keeps its last settled
 * state (red or green) through a run, so red, running, green is still
 * birdsong; `docked` holds the production voyages that have docked. */
export function cueSnapshot(villages, before = new Map()) {
  const out = new Map();
  for (const v of villages || []) {
    if (!v || !v.project) continue;
    const prev = before.get(v.project), p = v.pipeline || {}, stops = p.stops || [];
    const prod = stops.length ? stops[stops.length - 1].name : null;
    const st = v.build && v.build.state;
    out.set(v.project, {
      waiting: saverSummary(v).waiting,
      build: st === 'red' || st === 'green' ? st : prev ? prev.build : null,
      docked: new Set((p.voyages || []).filter(vo => vo && vo.state === 'docked' && prod && vo.to === prod)
        .map(vo => `${vo.to}|${vo.sha}`)),
    });
  }
  return out;
}

/* The cues between two snapshots, most important first, each once. */
export function cuesBetween(before, after) {
  const found = new Set();
  for (const [project, now] of after) {
    const was = before.get(project);
    if (!was) continue;
    if (now.waiting > was.waiting) found.add('bell');
    if (was.build === 'green' && now.build === 'red') found.add('thunder');
    if (was.build === 'red' && now.build === 'green') found.add('birdsong');
    if ([...now.docked].some(k => !was.docked.has(k))) found.add('horn');
  }
  return CUES.filter(c => found.has(c));
}

/* Rate limit: the first cue not heard in the last `gap` ms, and nothing
 * within `quiet` ms of the last cue of any kind. `played` maps cue → ms. */
export function pickCue(cues, played, now, { gap = 120000, quiet = 15000 } = {}) {
  const last = Math.max(-Infinity, ...played.values());
  if (now - last < quiet) return null;
  return cues.find(c => !played.has(c) || now - played.get(c) >= gap) || null;
}

/* The notes a theme's `sounds` slot is made of (themes/<id>/sounds.js):
 * start `at` and `dur` in seconds, `freq` in Hz (gliding to `to`), a
 * `wave` (or `noise`, low-passed at `freq`) and a peak `gain`. All soft:
 * nothing above 0.2. */
export const tone = (at, dur, freq, wave = 'sine', gain = 0.12, to) => ({ at, dur, freq, wave, gain, ...(to ? { to } : {}) });
export const hiss = (at, dur, freq, gain) => ({ at, dur, freq, wave: 'noise', gain });
/* Birdsong: five rising chirps from `base` Hz. */
export const chirps = (base, wave) => [0, 0.18, 0.5, 0.66, 1.1].map((at, i) => tone(at, 0.12, base + i * 120, wave, 0.06, base + 700 + i * 90));
