// The festival map: four loops of road that cross, and the hills they lie on. x and z in metres, z grows to the south.
// No three.js, no page.
import { cos, exp, fbm, hypot, max, abs, mix, sin, smooth } from '../util/math.js';

/** Each loop is a race of its own. Together they are the roads of the map. The first ones lie on top where two cross. */
export const LOOPS = {
  ring: {
    name: 'Festival ring', about: 'The fast road around the festival',
    points: [[170, 430], [430, 400], [640, 260], [760, 40], [740, -220], [600, -430], [380, -540], [120, -560], [-150, -520], [-400, -560], [-640, -470], [-780, -250], [-760, 0], [-640, 200], [-420, 340], [-150, 425]],
  },
  street: {
    name: 'Main street', about: 'Through the middle of the festival and out to the east',
    points: [[0, 60], [0, -140], [40, -330], [60, -560], [120, -740], [320, -850], [580, -800], [810, -640], [900, -380], [905, -60], [860, 250], [700, 500], [430, 660], [160, 720], [10, 600], [-10, 430], [0, 240]],
  },
  hill: {
    name: 'Hill climb', about: 'Up to the lookout in the north-west and down again',
    points: [[-210, 60], [-330, -90], [-370, -260], [-310, -430], [-330, -640], [-450, -800], [-640, -880], [-840, -800], [-900, -610], [-870, -400], [-910, -190], [-890, 20], [-880, 240], [-740, 400], [-540, 440], [-420, 330], [-330, 190]],
  },
  forest: {
    name: 'Forest rally', about: 'Gravel, jumps and trees in the south',
    points: [[180, 60], [340, 100], [450, 230], [490, 400], [580, 580], [690, 760], [560, 890], [330, 880], [120, 830], [-120, 900], [-360, 850], [-610, 890], [-800, 760], [-780, 590], [-600, 610], [-420, 700], [-240, 620], [-150, 430], [-130, 230], [20, 110]],
    loose: [[560, 3450]], jumps: [[1240, 1.1], [2145, 0.9]],
  },
};
/** A car cannot get further from the middle than this. The hills go on behind it. */
export const LIMIT = 1000, EDGE = 1200;
/** The festival ground: flat, in the middle. */
export const SITE = { x: 0, z: 30, y: 9, r: 150 };

const hump = (x, z, x0, z0, wide, high) => high * exp(-((x - x0) ** 2 + (z - z0) ** 2) / (2 * wide * wide));
/** The slow hills that also carry the roads. Where two roads cross they are equally high, because both lie on this. */
export function hills(x, z) {
  let h = 10 + 6 * sin(x / 210 + 1) * cos(z / 170) + 4 * sin((x + z) / 330) + hump(x, z, -700, -730, 235, 62) + hump(x, z, 640, 640, 190, 24) + hump(x, z, 700, -560, 210, 18);
  h = mix(SITE.y, h, smooth(SITE.r, SITE.r + 200, hypot(x - SITE.x, z - SITE.z)));
  const out = (x ** 6 + z ** 6) ** (1 / 6) + 60 * (fbm(x / 160 + 60, z / 160 + 60) - 0.5) * smooth(900, 960, max(abs(x), abs(z)));
  return mix(h + 24 * smooth(930, 1050, out), -3, smooth(1060, 1190, out));
}
/** What is added away from the roads: knolls and hollows. */
export const knolls = (x, z) => 9 * (fbm(x / 95 + 60, z / 95 + 60) * 2 - 0.8) * smooth(SITE.r - 20, SITE.r + 90, hypot(x - SITE.x, z - SITE.z)) + 0.5 * (fbm(x / 8 + 90, z / 8 + 90) - 0.5);

/** Straight strips of gravel in the fields with a big ramp: x and z where they begin, the way they go (0 is north) and how long they are. */
export const SPURS = [
  { id: 'jump1', name: 'Hay field jump', x: -600, z: 130, a: 0, L: 190, jumps: [[85, 2.6]] },
  { id: 'jump2', name: 'Meadow jump', x: 240, z: -160, a: 1.45, L: 190, jumps: [[85, 2.3]] },
  { id: 'jump3', name: 'Ridge jump', x: 330, z: -690, a: 1.6, L: 200, jumps: [[90, 3]] },
];
/** Round places of tarmac. */
export const PLAZAS = [{ id: 'plaza', name: 'Drift plaza', x: 58, z: -45, r: 50 }];
/** What stands where on the festival ground. +x of the stage points away from its crowd. */
export const STAGE = { x: -128, z: 0, turn: Math.PI }, WHEEL = { x: 122, z: 22, r: 20 };
/** Places to drive to, with what one, two and three stars take: km/h, metres, points, or the place in the race. */
export const PLACES = [
  { id: 'race-ring', kind: 'race', name: 'Festival ring race', line: 'ring', s: -62, d: 10.5, r: 6 },
  { id: 'race-street', kind: 'race', name: 'Main street race', line: 'street', s: -62, d: -10.5, r: 6 },
  { id: 'race-hill', kind: 'race', name: 'Hill climb race', line: 'hill', s: -62, d: 10.5, r: 6 },
  { id: 'race-forest', kind: 'race', name: 'Forest rally race', line: 'forest', s: -62, d: 10.5, r: 6 },
  { id: 'trap-ring', kind: 'trap', name: 'East side speed trap', line: 'ring', s: 1400, stars: [130, 170, 210] },
  { id: 'trap-west', kind: 'trap', name: 'West side speed trap', line: 'ring', s: 2950, stars: [130, 170, 210] },
  { id: 'trap-street', kind: 'trap', name: 'North road speed trap', line: 'street', s: 2100, stars: [120, 160, 200] },
  { id: 'trap-hill', kind: 'trap', name: 'Lookout speed trap', line: 'hill', s: 2050, stars: [100, 130, 160] },
  { id: 'jump1', kind: 'jump', name: 'Hay field jump', stars: [20, 38, 55] },
  { id: 'jump2', kind: 'jump', name: 'Meadow jump', stars: [20, 38, 55] },
  { id: 'jump3', kind: 'jump', name: 'Ridge jump', stars: [20, 40, 60] },
  { id: 'plaza', kind: 'drift', name: 'Drift plaza', stars: [2000, 6000, 14000] },
];
export const starsFor = (place, value) => !value ? 0 : place.kind === 'race' ? max(0, 4 - value) : place.stars.filter((n) => value >= n).length;
