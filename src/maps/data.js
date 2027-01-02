// The maps. A map is one entry here. No three.js, no page.
import { FINISH, MAPS as LENGTHS } from '../../shared/catalog.js';
import { LOOPS } from './festival.js';

/** A line of corners: a third number makes one tight, with its bend starting that many metres before it. */
const corners = (list) => list.flatMap(([x, z, tight], i) => {
  if (!tight) return [[x, z]];
  const to = ([a, b]) => { const l = Math.hypot(a - x, b - z); return [x + (a - x) / l * tight, z + (b - z) / l * tight]; }, before = to(list.at(i - 1)), after = to(list[(i + 1) % list.length]);
  return [before, [x * 0.6 + (before[0] + after[0]) * 0.2, z * 0.6 + (before[1] + after[1]) * 0.2], after];
});
// The festival: open country with four roads. Each road is a map of its own on the same land.
const FESTIVAL = {
  open: true, road: 5.5, wall: 9, grip: 1.2, neon: 1.2, beams: 0.4, up: [9], hills: 0,
  field: ['#64803a', '#8b8f4c'], tar: '#4c4f54', earth: '#84694a', ripple: 0.4, rough: [0.95, 0.75], spray: '#b8a888', stone: '#86837c',
  sky: { photo: 'kloofendal_43d_clear_puresky', side: -28, up: 26, lamp: '#ffe6bd', power: 4.9, view: 0.45, light: 0.32, near: [1, 0.95, 0.84], haze: 0.00017, paint: [[0.56, 0.66, 0.78], [1, 0.84, 0.62], [0.1, 0.26, 0.6]], fog: 0.03 },
};
export const MAPS = [
  {
    id: 'winter', name: 'Winter lake', length: LENGTHS.winter, about: 'Deep snow, a dark forest and a frozen lake',
    points: [[0, 0], [0, -300], [60, -560], [230, -760], [470, -800], [680, -690], [760, -480], [700, -250], [760, -20], [660, 190], [430, 250], [180, 240], [30, 150]],
    snow: true, road: 4, wall: 5.2, grip: 1, neon: 1.1, beams: 1, up: [2.6, [5, 1.6, 0], [12, 0.9, 1]], hills: 0, lake: true,
    field: ['#f7fafc', '#e6eef6'], tar: '#d3dfe9', ripple: 1, rough: [0.8, 0.5], spray: '#ffffff', stone: '#8a95a1',
    sky: { photo: 'belfast_sunset_puresky', side: 15, up: 10, lamp: '#ff9f55', power: 7.4, view: 0.27, light: 0.19, near: [1, 0.8, 0.58], haze: 0.0004, paint: [[0.36, 0.44, 0.58], [1, 0.62, 0.36], [0.07, 0.17, 0.38]], fog: 0.3 },
  },
  {
    id: 'desert', name: 'Red canyon', length: LENGTHS.desert, about: 'Hot tarmac between dunes and red rock',
    points: [[0, 0], [0, -420], [-110, -640], [-360, -720], [-560, -600], [-520, -400], [-330, -330], [-290, -170], [-430, -40], [-660, 20], [-700, 220], [-520, 360], [-200, 340], [-20, 200]],
    road: 5.5, wall: 10.2, grip: 1.2, neon: 0.3, beams: 0, up: [6, [3, 2.6, 0], [7, 1.3, 1]], hills: 7,
    field: ['#d49a62', '#b8713f'], tar: '#6d645a', wear: [0.85, 0.9, 0.5], verge: '#c08a58', ripple: 1, rough: [0.95, 0.8], spray: '#d9a06a', stone: '#a5522f',
    sky: { photo: 'kloofendal_43d_clear_puresky', side: 38, up: 30, lamp: '#ffe9c8', power: 4.8, view: 0.4, light: 0.32, near: [1, 0.94, 0.82], haze: 0.00016, paint: [[0.62, 0.62, 0.62], [1, 0.82, 0.58], [0.14, 0.32, 0.66]], fog: 0.035 },
  },
  {
    id: 'coast', name: 'Palm coast', length: LENGTHS.coast, about: 'A fast road along the sea, with tight ends',
    points: [[0, 0], [0, -260], [120, -430], [330, -450], [430, -600], [640, -660], [820, -520], [790, -300], [600, -190], [610, -10], [790, 120], [740, 320], [500, 380], [340, 260], [180, 330], [40, 210]],
    road: 5.5, wall: 8.6, grip: 1.25, neon: 0.3, beams: 0, up: [5.2, [2, 1.6, 0], [5, 1, 1]], hills: 3, sea: true,
    field: ['#66823f', '#8e9052'], beach: '#ead9ae', tar: '#625f5b', wear: [0.6, 0.85, 0.7], verge: '#a3947a', ripple: 0.35, rough: [0.95, 0.75], spray: '#d8cba4', stone: '#9b9484',
    sky: { photo: 'kloofendal_48d_partly_cloudy_puresky', side: -42, up: 36, lamp: '#fff3de', power: 4.4, view: 0.55, light: 0.36, near: [1, 0.97, 0.9], haze: 0.00022, paint: [[0.62, 0.74, 0.86], [0.95, 0.9, 0.8], [0.1, 0.3, 0.7]], fog: 0.05 },
  },
  {
    id: 'city', name: 'Neon city', length: LENGTHS.city, about: 'Night streets, wet tarmac, square corners',
    points: [[0, 0], [0, -330], [60, -440], [330, -450], [420, -520], [430, -720], [530, -800], [720, -790], [800, -690], [800, -330], [720, -240], [540, -230], [470, -140], [460, 50], [370, 150], [110, 160], [15, 100]],
    road: 6, wall: 8.4, grip: 1.15, neon: 2.2, beams: 1, up: [1.2], hills: 0, night: true, wet: true, mirror: true,
    field: ['#5c6068', '#50545c'], tar: '#35373c', wear: [0.45, 0.6, 1], ripple: 0.05, rough: [0.7, 0.34], spray: '#a9b4c8', stone: '#666a72',
    sky: { photo: 'qwantani_night_puresky', side: 60, up: 38, lamp: '#9db8ff', power: 0.8, view: 0.06, light: 0.13, near: [1, 1, 1], haze: 0.0011, paint: [[0.045, 0.05, 0.1], [0.1, 0.06, 0.12], [0.006, 0.01, 0.03]], fog: 0.5 },
  },
  {
    id: 'alps', name: 'Autumn pass', length: LENGTHS.alps, about: 'Up and down through a burning forest',
    points: [[0, 0], [0, -230], [-90, -400], [-280, -430], [-390, -560], [-590, -600], [-720, -460], [-640, -290], [-440, -250], [-400, -110], [-560, 20], [-600, 210], [-430, 320], [-250, 230], [-90, 250], [-10, 130]],
    road: 5, wall: 7.8, grip: 1.15, neon: 0.6, beams: 0.35, up: [20, [1, 9, 2], [3, 5, 1], [7, 1.2, 0]], hills: 16,
    earth: '#6e523a', field: ['#7a7a3c', '#96652f'], tar: '#585550', wear: [0.95, 1, 0.8], ripple: 0.4, rough: [0.95, 0.75], spray: '#a88a5a', stone: '#7d7f80',
    sky: { photo: 'autumn_field_puresky', side: 28, up: 20, lamp: '#ffd9a0', power: 5, view: 0.42, light: 0.27, near: [1, 0.9, 0.72], haze: 0.00045, paint: [[0.52, 0.58, 0.64], [1, 0.78, 0.5], [0.14, 0.28, 0.5]], fog: 0.07 },
  },
  {
    id: 'gp', name: 'Grand Prix', length: LENGTHS.gp, about: 'A real circuit: grandstands, kerbs and a big crowd',
    points: [[0, 0], [0, -380], [70, -560], [240, -600], [330, -470], [300, -330], [400, -230], [560, -290], [640, -460], [800, -520], [920, -400], [900, -200], [760, -90], [560, -40], [470, 90], [600, 230], [560, 370], [380, 400], [190, 340], [40, 230]],
    road: 6.5, wall: 13.5, grip: 1.3, up: [3, [1, 1.4, 1], [3, 0.7, 0]], hills: 5, kerbs: true,
    field: ['#5f8f3e', '#739c48'], tar: '#4d4d4f', wear: [0.16, 0.35, 0.3], ripple: 0.5, rough: [0.95, 0.76], spray: '#b9b0a0', stone: '#8d8d88', neon: 1.5, beams: 0.4,
    sky: { photo: 'qwantani_dusk_2_puresky', side: 52, up: 14, lamp: '#ffb27a', power: 5.4, view: 0.34, light: 0.4, near: [1, 0.86, 0.7], haze: 0.0003, paint: [[0.4, 0.44, 0.58], [1, 0.62, 0.42], [0.1, 0.17, 0.38]], fog: 0.05 },
  },
  {
    id: 'himal', name: 'High pass', length: LENGTHS.himal, about: 'A rally stage from the valley over the pass: gravel, tarmac and jumps',
    points: corners([[0, 0], [0, -300], [70, -470, 45], [-70, -640, 45], [-40, -800], [-190, -900, 40], [-170, -1090], [0, -1150, 45], [40, -1010, 40], [250, -1010], [330, -1160, 45], [520, -1120], [560, -930, 45], [760, -900], [880, -1010, 45], [1030, -880], [960, -700, 45], [800, -660], [790, -480, 40], [980, -420, 45], [1040, -230], [900, -90, 45], [740, -170], [620, -300, 40], [500, -190, 40], [530, 10], [400, 90, 40], [300, -30, 40], [170, 60, 40], [150, 230, 40], [20, 210, 40]]),
    road: 4.2, wall: 7.4, grip: 1, neon: 0.6, beams: 0.3, up: [34, [1, 27, -1.5708], [4, 4, 1], [9, 1.3, 0]], hills: 15,
    // Where the road is gravel, from metre to metre. The rest is tarmac.
    loose: [[330, 1290], [1720, 2900], [3270, 4330]], earth: '#7d6449',
    jumps: [[490, 1.0], [1455, 1.2], [2170, 1.25], [3770, 1.2], [4660, 0.9]],            // where, and how high
    field: ['#6f7a3e', '#8a7a44'], tar: '#605c56', wear: [1, 0.9, 0.9], ripple: 0.4, rough: [0.95, 0.8], spray: '#b09a78', stone: '#86827c',
    sky: { photo: 'kloofendal_43d_clear_puresky', side: -34, up: 27, lamp: '#ffeccc', power: 4.8, view: 0.45, light: 0.32, near: [1, 0.96, 0.86], haze: 0.00026, paint: [[0.56, 0.66, 0.78], [1, 0.86, 0.66], [0.1, 0.26, 0.6]], fog: 0.05 },
  },
  {
    id: 'park', name: 'Dock drift', length: LENGTHS.park, about: 'Wide concrete between containers, made for sliding',
    points: corners([[0, 0], [0, -200], [70, -300, 38], [200, -270, 34], [180, -110, 34], [300, -50, 42], [340, -230, 36], [470, -230, 40], [500, -40, 38], [390, 40], [400, 150, 34], [260, 190], [200, 90, 32], [90, 110, 34], [50, 235, 44], [-30, 180, 46]]),
    road: 8.5, wall: 13, grip: 1.2, neon: 1.6, beams: 0.5, up: [2.2, [1, 0.6, 0]], hills: 0, paved: true,
    field: ['#7c7f85', '#686b71'], tar: '#54555a', wear: [0.6, 0.7, 0.8], ripple: 0.05, rough: [0.85, 0.6], spray: '#d4d6da', stone: '#77797c',
    sky: { photo: 'belfast_sunset_puresky', side: 40, up: 12, lamp: '#ffa765', power: 6.4, view: 0.29, light: 0.27, near: [1, 0.82, 0.62], haze: 0.0004, paint: [[0.36, 0.42, 0.56], [1, 0.6, 0.38], [0.08, 0.16, 0.36]], fog: 0.16 },
  },
  ...Object.entries(LOOPS).map(([id, l]) => ({ ...FESTIVAL, id, route: id, points: l.points, length: LENGTHS[id], name: `Festival: ${l.name}`, about: l.about })),
];
// The photographs under our feet: beside the road, and how many metres one picture covers.
const UNDER = { desert: ['sand', 3.4], coast: ['grass', 2.6], city: ['paving', 2.4], alps: ['leaves', 2.6], gp: ['grass', 2.4], himal: ['grass', 2.6], park: ['paving', 3.2], festival: ['grass', 2.6] };
// The country around the course, see render/country.js. high: how much of the mountains, roll: how high the foothills are, white: where the snow begins,
// woods: how much of it is wood, and up to which height; table: 1 makes steps out of the slopes; turn: which side of the mountains looks at us.
const LAND = {
  winter: { high: 0.85, roll: 45, wood: '#2c3b36', woods: 0.72, treeline: 330, stone: '#767f8a', white: 60 },
  desert: { high: 0.62, roll: 26, wood: '#6f6a3a', woods: 0, stone: '#b3643a', table: 1, turn: 1 },
  coast: { high: 0.5, wood: '#3f5c33', woods: 0.66, treeline: 260, stone: '#99917f', turn: 2 },
  alps: { high: 1, roll: 60, wood: '#8a5a26', woods: 0.74, treeline: 300, stone: '#85878a', white: 400, turn: 3 },
  gp: { high: 0.42, roll: 50, wood: '#3d5a2c', woods: 0.6, treeline: 330, stone: '#8b8b84', turn: 1 },
  himal: { high: 1.55, roll: 70, wood: '#3c4f33', woods: 0.56, treeline: 270, stone: '#7f7d7c', white: 330, turn: 2 },
  park: { high: 0.4, roll: 34, wood: '#3a4a34', woods: 0.5, treeline: 300, stone: '#7c7d80' },
  festival: { high: 0.95, roll: 50, wood: '#40592e', woods: 0.64, treeline: 330, stone: '#8a8a88', white: 430, turn: 3 },
};
// How much bare earth there is between the plants, and its colour.
const SOIL = { desert: { bare: 0.8, soil: '#b06c40' }, coast: { bare: 0.55, soil: '#a08c66' }, alps: { bare: 0.55, soil: '#6b523c' }, gp: { bare: 0.25, soil: '#7d6c4e' }, himal: { bare: 0.9, soil: '#86725a' }, festival: { bare: 0.6, soil: '#86704f' } };
for (const m of MAPS) {
  Object.assign(m, SOIL[m.open ? 'festival' : m.id]);
  m.land = LAND[m.open ? 'festival' : m.id] ?? null;
  m.under = UNDER[m.open ? 'festival' : m.id] ?? null;
  m.finish = FINISH[m.id] ?? null;
}
/** The maps of the cup. */
export const CUP = MAPS.filter((m) => !m.open);
export const mapOf = (id) => MAPS.find((m) => m.id === id) ?? MAPS[0];
