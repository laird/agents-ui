/* The Modern town's voice for each sound cue (soundcues.js, #489): its
 * `sounds` slot (#614). A two-note chime, thunder over a low rumble,
 * birdsong and a ship's horn. */
import { chirps, hiss, tone } from '../../soundcues.js';

export const MODERN_SOUNDS = {
  bell: [tone(0, 0.6, 880, 'sine', 0.12), tone(0.22, 0.9, 660, 'sine', 0.12)],
  thunder: [hiss(0, 2.2, 220, 0.16), tone(0, 1.2, 70, 'sine', 0.1)],
  birdsong: chirps(2600, 'triangle'),
  horn: [tone(0, 1.4, 110, 'square', 0.04), tone(0, 1.4, 165, 'triangle', 0.08)],
};
