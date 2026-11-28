/* The North Pole theme's people (#600): its `people` slot. The workers and
 * sub-agents are elves in red and green, with pointy hats, pointed ears and
 * curled-toe shoes; the manager is Santa, in a red suit with a white beard
 * and a black belt (`mayorBody`, which people.js draws for the hall).
 * The letters are people.js's: o outline, h hair, s/S skin, c/C clothing
 * (an elf's hat is its clothes), t accent (belt), w white (pompom, fur,
 * beard), p legs. Every pose and status mark is people.js's own. */
import { NPC } from './colours.js';

export const NORTHPOLE_PEOPLE = {
  style: 'northpole',
  body: [
    // an elf, his hat's tip flopped to the right, ears out
    ['......ow', '....occo', '...occo.', 'owwwwwwo', 'Ssossoss', '.oSssSo.', '.occcco.', 'oCccccCo', 'sCttttCs', '.occcco.', '.opoopo.', 'ooo..ooo'],
    // an elf with long hair in a tunic dress, her hat's tip to the left
    ['wo......', 'occo....', '.occo...', 'owwwwwwo', 'hsossosh', 'hoSssSoh', 'hocttcoh', 'oCccccCo', 'sCccccCs', 'oCccccCo', 'oCCCCCCo', 'ooo..ooo'],
    // an elf with a tall straight hat, a bell on its tip
    ['....t...', '...oco..', '..occco.', 'owwwwwwo', 'Ssossoss', '.oSssSo.', '.occcco.', 'oCccccCo', 'sCttttCs', '.occcco.', '.opoopo.', 'ooo..ooo'],
    // an elf with plaits under her hat and an apron
    ['.....ow.', '....oco.', '..occco.', 'owwwwwwo', 'hsossosh', 'h.SssS.h', '.occcco.', 'oCttttCo', 'sCttttCs', 'oCttttCo', 'oCCCCCCo', 'ooo..ooo']
  ],
  // Santa: a red hat with a white trim and pompom, white hair and beard, a black belt, a round red coat.
  mayorBody: ['....ooow', '..occcco', 'owwwwwwo', 'owsssswo', 'osossoso', 'owwsswwo', 'owwwwwwo', 'oCwwwwCo', 'sCttttCs', 'occcccco', '.opoopo.', '.oo..oo.'],
  dress: {
    cloth: [[NPC.green, NPC.greenD], [NPC.red, NPC.redD], ['#3aa860', '#226e3a'], ['#e04848', '#a02424']],
    accent: [NPC.gold, '#5a3a24', NPC.snowL],
    legs: [NPC.red, NPC.green, '#f8f8f8'],
    mayor: { c: NPC.red, C: NPC.redD, t: '#202030', p: NPC.red }
  },
};
