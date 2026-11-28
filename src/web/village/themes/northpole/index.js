/* The North Pole theme (#596; part 1, the scenery and weather: #597;
 * part 2, the buildings: #598; part 3, the port and presents: #599;
 * part 4, the people: #600; part 5, its season and sleigh bells: #601;
 * the environment stops as rooftops: #613). */
import { registerTheme } from '../registry.js';
import { NPC } from './colours.js';
import { npBorder, npChannel, npDecor, npGround, npRoad, npTree, npYard } from './scenery.js';
import { NORTHPOLE_WEATHER } from './world.js';
import { NORTHPOLE_PEOPLE } from './people.js';
import { SLEIGH_HOLD, SLEIGH_HULL, npBarn, npCrate, npPostSled, npSleigh } from './port.js';
import { NPB, npBoard, npDock, npHall } from './buildings.js';
import { npGatehouse, npHarbour, npRework } from './station.js';
import { NORTHPOLE_ECONOMY } from './economy.js';
import { NORTHPOLE_ENV } from './pipeline.js';
import { NORTHPOLE_SOUNDS } from './sounds.js';
/* ---------- North Pole ----------
 * The village at the mythical North Pole: snow for ground, packed-snow
 * roads, frozen rivers, an Arctic sea, snowy pines with fairy lights. It
 * extends the Medieval theme (registry.js): every slot it doesn't draw
 * is the village's. Its elves and Santa: people.js (#600).
 * Its buildings (buildings.js, station.js, economy.js, sign.js): elf
 * workshops, Santa's Workshop, Santa's List, the Mailroom, the Wrapping
 * Station, the Great Tree on an ice quay, the reindeer paddock and Mrs.
 * Claus's kitchen. It keeps the shared status language. */
export const NORTHPOLE = {
  // The almanac, the counting house and the coins (economy.js).
  ...NORTHPOLE_ECONOMY,
  id: 'northpole', order: 40,
  name: 'North Pole',
  extends: 'medieval',
  // The default theme from Dec 1 to Jan 6, unless the viewer picked one (season.js, #601).
  season: { from: '12-01', to: '01-06' },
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
  B: NPB, hall: npHall, board: npBoard, dock: npDock, gatehouse: npGatehouse, destination: npHarbour,
  // A present the Wrapping Station handed back: its paper torn (station.js).
  rework: npRework,
  /* The environment stops are rooftops, where the sleigh lands: snowy
   * roofs with chimneys, the capital's great chimney stack and a sign on
   * a candy-cane post (pipeline.js, #613). */
  env: NORTHPOLE_ENV,
  // The Great Tree, where the lighthouse stands: labels keep off it.
  towers: [[25, -60, 13, 42]],
  // Elves for the workers and sub-agents, Santa for the manager (people.js, #600).
  people: NORTHPOLE_PEOPLE,
  // Medieval's cues, but sleigh bells for a release (sounds.js, #601, #614).
  sounds: NORTHPOLE_SOUNDS,
};

registerTheme(NORTHPOLE);
