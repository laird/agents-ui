/* The North Pole theme (#596, part 1: #597). */
import { registerTheme } from '../registry.js';
import { NPC } from './colours.js';
import { npBorder, npChannel, npDecor, npGround, npRoad, npTree, npYard } from './scenery.js';
import { npSky } from './sky.js';
/* ---------- North Pole ----------
 * The village at the mythical North Pole: snow for ground, packed-snow
 * roads, frozen rivers, an Arctic sea, snowy pines with fairy lights. It
 * extends the Medieval theme (registry.js): every slot it doesn't draw yet
 * (the buildings, #598; the presents and the sleigh, #599; the elves, #600)
 * is the village's. It keeps the shared status language. */
export const NORTHPOLE = {
  id: 'northpole', order: 40,
  name: 'North Pole',
  extends: 'medieval',
  pair: 'modern',
  // The keyboard's focus ring (keynav.js): candy red, plain on snow.
  focus: NPC.red,
  /* A red build is a blizzard: wind-driven snow in a grey-white whiteout,
   * the roofs' lanterns lit. Every build has gentle snowfall, and a green
   * one an aurora (sky.js). */
  weather: { style: 'blizzard', cloud: '#9aa8c0', cloudD: '#6a7890', rain: '#ffffff', tint: 'rgba(222,230,244,0.42)', alarm: NPC.gold, alarmOff: '#806838', sky: npSky },
  // Fog over a stop nothing reports is a freezing mist: pale ice blue.
  fog: { wash: '214,232,248', wisp: ['rgba(240,250,255,.42)', 'rgba(160,196,228,.28)'] },
  labels: { docks: 'Mailroom', board: "Santa's List", houses: 'Elf workshops', quay: 'Sleigh Barn', castle: 'Rooftops', hall: "Santa's Workshop", ship: 'Sleigh', sails: 'takes off', gate: 'Wrapping Station' },
  ground: npGround, road: npRoad, yard: npYard, channel: npChannel, tree: npTree, decor: npDecor, border: npBorder,
};

registerTheme(NORTHPOLE);
