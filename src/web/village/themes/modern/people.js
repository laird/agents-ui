/* The Modern theme's office workers (#607): its `people` slot, the body
 * templates and clothes person() (people.js) draws them with. The letters
 * are people.js's; downtown the manager's gold tie says it, so no sash. */
export const MODERN_PEOPLE = {
  style: 'modern',
  body: [
    // man in a suit and tie
    ['..oooo..', '.ohhhho.', 'ohhhhhho', 'ohssssho', 'osossoso', '.oSssSo.', '.owttwo.', 'oCcttcCo', 'sCcttcCs', '.occcco.', '.opoopo.', '.oo..oo.'],
    // woman with long hair in a blazer and skirt
    ['..oooo..', '.ohhhho.', 'ohhhhhho', 'ohssssho', 'hsossosh', 'hoSssSoh', 'hocwwcoh', 'oCcwwcCo', 'sCccccCs', '.oppppo.', '.os..so.', '.oo..oo.'],
    // woman with a bob in a trouser suit
    ['..oooo..', '.ohhhho.', 'ohhhhhho', 'hhssssho', 'hsossosh', '.hSssSh.', '.ocwwco.', 'oCcwwcCo', 'sCccccCs', '.occcco.', '.opoopo.', '.oo..oo.'],
    // bearded man in a jacket, open collar
    ['..oooo..', '.ohhhho.', 'ohhhhhho', 'ohssssho', 'osossoso', '.ohhhho.', '.ocwwco.', 'oCcwwcCo', 'sCccccCs', '.occcco.', '.opoopo.', '.oo..oo.']
  ],
  dress: { cloth: [['#283048', '#181c30'], ['#3a3a44', '#262630'], ['#4a3a30', '#33281f'], ['#5a6070', '#40465a'], ['#2a4a70', '#1c3450']], accent: ['#c03838', '#3878c8', '#f8d040', '#48a878'], legs: ['#262630', '#383850'],
    mayor: { c: '#1c2030', C: '#101420', t: '#f8d040', p: '#181c28' } },
};
