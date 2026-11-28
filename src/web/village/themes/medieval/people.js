/* The Medieval theme's villagers (#607): its `people` slot, the body
 * templates and clothes person() (people.js) draws them with. The letters
 * are people.js's: o outline, h hair, s/S skin, c/C clothing, t accent,
 * w shirt, p legs or skirt. `sash`: the manager wears a sash over the tunic. */
export const MEDIEVAL_PEOPLE = {
  style: 'medieval', sash: true,
  body: [
    // man in a belted tunic
    ['..oooo..', '.ohhhho.', 'ohhhhhho', 'ohssssho', 'osossoso', '.oSssSo.', '.occcco.', 'oCccccCo', 'sCttttCs', '.occcco.', '.opoopo.', '.oo..oo.'],
    // woman with long hair in a dress
    ['..oooo..', '.ohhhho.', 'ohhhhhho', 'ohssssho', 'hsossosh', 'hoSssSoh', 'hoctccoh', 'oCccccCo', 'sCccccCs', 'oCccccCo', 'oCCCCCCo', '.oo..oo.'],
    // bearded man in a hood
    ['..oooo..', '.occcco.', 'occcccco', 'ocssssco', 'osossoso', 'ochhhhco', '.ochhco.', 'oCccccCo', 'sCttttCs', '.occcco.', '.opoopo.', '.oo..oo.'],
    // woman with a bun and an apron
    ['...oo...', '..ohho..', '.ohhhho.', 'ohssssho', 'osossoso', '.oSssSo.', '.occcco.', 'oCttttCo', 'sCttttCs', 'oCttttCo', 'oCCCCCCo', '.oo..oo.']
  ],
  dress: { cloth: [['#a87848', '#785030'], ['#4878a0', '#305878'], ['#7a8a3a', '#56622a'], ['#8a4a6a', '#62324a'], ['#a85838', '#783a24']], accent: ['#e8dcc0', '#583820', '#f8f8f8'], legs: ['#585060', '#685038'],
    mayor: { c: '#804098', C: '#582868', t: '#f8d040', p: '#302838' } },
};
