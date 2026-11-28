/* The Medieval village's voice for each sound cue (soundcues.js, #489):
 * its `sounds` slot (#614). A church bell, rolling thunder, birdsong and a
 * ship's horn. */
import { chirps, hiss, tone } from '../../soundcues.js';

export const MEDIEVAL_SOUNDS = {
  bell: [tone(0, 2.4, 523, 'sine', 0.14), tone(0, 1.6, 1046, 'sine', 0.05), tone(0, 1.1, 1318, 'sine', 0.03)],
  thunder: [hiss(0, 2.8, 180, 0.18), hiss(0.4, 2.2, 90, 0.16)],
  birdsong: chirps(2200, 'sine'),
  horn: [tone(0, 1.8, 98, 'sawtooth', 0.07), tone(0, 1.8, 147, 'sawtooth', 0.04)],
};
