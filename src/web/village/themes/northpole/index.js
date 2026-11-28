/* The North Pole theme (#596, part 1: #597). */
import { registerTheme } from '../registry.js';
import { NPC } from './colours.js';
import { npBorder, npChannel, npDecor, npGround, npRoad, npTree, npYard } from './scenery.js';
import { NORTHPOLE_WEATHER } from './world.js';
import { SLEIGH_HOLD, SLEIGH_HULL, npBarn, npCrate, npPostSled, npSleigh } from './port.js';
/* ---------- North Pole ----------
 * The village at the mythical North Pole: snow for ground, packed-snow
 * roads, frozen rivers, an Arctic sea, snowy pines with fairy lights. It
 * extends the Medieval theme (registry.js): every slot it doesn't draw yet
 * (the buildings, #598; the elves, #600)
 * is the village's. It keeps the shared status language. */
export const NORTHPOLE = {
  id: 'northpole', order: 40,
  name: 'North Pole',
  extends: 'medieval',
  pair: 'modern',
  // The keyboard's focus ring (keynav.js): candy red, plain on snow.
  focus: NPC.red,
  // A red build is a blizzard; every build has snowfall (world.js, sky.js).
  weather: NORTHPOLE_WEATHER,
  // Fog over a stop nothing reports is a freezing mist: pale ice blue.
  fog: { wash: '214,232,248', wisp: ['rgba(240,250,255,.42)', 'rgba(160,196,228,.28)'] },
  labels: { docks: 'Mailroom', board: "Santa's List", houses: 'Elf workshops', quay: 'Sleigh Barn', castle: 'Rooftops', hall: "Santa's Workshop", ship: 'Sleigh', sails: 'takes off', gate: 'Wrapping Station' },
  ground: npGround, road: npRoad, yard: npYard, channel: npChannel, tree: npTree, decor: npDecor, border: npBorder,
  /* The port (port.js, #599): wrapped presents for crates, the postal sled
   * bringing new issues, the Sleigh Barn for the quay, and Santa's sleigh,
   * which flies: it takes off on a release, and travels between the
   * environment stops in an arc through the air (ship.js, voyages.js). */
  crate: npCrate, supply: npPostSled, quay: npBarn, vessel: npSleigh,
  hold: SLEIGH_HOLD, holdBadge: [21, -12], hull: SLEIGH_HULL, flies: true,
  // What it throws up taking off (ship.js's puffs): powder snow.
  steam: [NPC.snowL, NPC.iceL],
};

registerTheme(NORTHPOLE);
