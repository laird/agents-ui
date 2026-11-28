/* The North Pole's voice for each sound cue (soundcues.js, #489): its
 * `sounds` slot (#614). It is the Medieval village under snow, so it keeps
 * its bell, thunder and birdsong; a release, Santa's sleigh taking off,
 * rings sleigh bells instead of a ship's horn (#601). */
import { tone } from '../../soundcues.js';
import { MEDIEVAL_SOUNDS } from '../medieval/sounds.js';

/* Sleigh bells: two shakes of small, bright jingles, each a pair of high
 * partials, ringing a little longer at the end of each shake. */
const jingles = () => [0, 0.55].flatMap(t => [0, 0.07, 0.13, 0.2, 0.26, 0.31].flatMap((at, i) => {
  const f = [2637, 3136, 2794, 3520, 2960, 3322][i], dur = i === 5 ? 0.5 : 0.16;
  return [tone(t + at, dur, f, 'triangle', 0.06), tone(t + at, dur * 0.7, f * 2.76, 'sine', 0.02)];
}));

export const NORTHPOLE_SOUNDS = { ...MEDIEVAL_SOUNDS, horn: jingles() };
