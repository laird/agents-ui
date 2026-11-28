/* The Future city's voice for each sound cue (soundcues.js, #489): its
 * `sounds` slot (#614). Synth blips, a falling sweep for thunder, quiet
 * square-wave birdsong and a rising horn. */
import { chirps, hiss, tone } from '../../soundcues.js';

export const FUTURE_SOUNDS = {
  bell: [tone(0, 0.35, 1200, 'triangle', 0.08, 1500), tone(0.3, 0.6, 1800, 'sine', 0.08)],
  thunder: [tone(0, 1.8, 120, 'sawtooth', 0.08, 40), hiss(0, 1.6, 300, 0.1)],
  birdsong: chirps(1800, 'square').map(x => ({ ...x, gain: 0.03 })),
  horn: [tone(0, 1.5, 220, 'sawtooth', 0.05, 330), tone(0.1, 1.4, 110, 'sine', 0.08)],
};
