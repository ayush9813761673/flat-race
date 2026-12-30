// The six maps. A map is one entry here. No three.js, no page.
import { MAPS as LENGTHS } from '../../shared/catalog.js';

export const MAPS = [
  {
    id: 'winter', name: 'Winter lake', length: LENGTHS.winter, about: 'Deep snow, a dark forest and a frozen lake',
    points: [[0, 0], [0, -300], [60, -560], [230, -760], [470, -800], [680, -690], [760, -480], [700, -250], [760, -20], [660, 190], [430, 250], [180, 240], [30, 150]],
    snow: true, road: 4, wall: 5.2, grip: 1, neon: 1.1, beams: 1, up: [2.6, [5, 1.6, 0], [12, 0.9, 1]], hills: 0, lake: true,
    field: ['#f7fafc', '#e6eef6'], tar: '#d3dfe9', ripple: 1, rough: [0.8, 0.5], spray: '#ffffff', stone: '#8a95a1', peaks: ['#e9f1f8', 1, 0],
    sky: { photo: 'belfast_sunset_puresky', side: 15, up: 10, lamp: '#ff9f55', power: 7.4, view: 0.27, light: 0.19, near: [1, 0.8, 0.58], haze: 0.0004, paint: [[0.36, 0.44, 0.58], [1, 0.62, 0.36], [0.07, 0.17, 0.38]], fog: 0.3 },
  },
  {
    id: 'desert', name: 'Red canyon', length: LENGTHS.desert, about: 'Hot tarmac between dunes and red rock',
    points: [[0, 0], [0, -420], [-110, -640], [-360, -720], [-560, -600], [-520, -400], [-330, -330], [-290, -170], [-430, -40], [-660, 20], [-700, 220], [-520, 360], [-200, 340], [-20, 200]],
    road: 5.5, wall: 10.2, grip: 1.2, neon: 0.3, beams: 0, up: [6, [3, 2.6, 0], [7, 1.3, 1]], hills: 7,
    field: ['#d49a62', '#b8713f'], tar: '#5d5650', ripple: 1, rough: [0.95, 0.8], spray: '#d9a06a', stone: '#a5522f', peaks: ['#b0623c', 0.7, 1],
    sky: { photo: 'kloofendal_43d_clear_puresky', side: 38, up: 30, lamp: '#ffe9c8', power: 4.8, view: 0.4, light: 0.32, near: [1, 0.94, 0.82], haze: 0.00016, paint: [[0.62, 0.62, 0.62], [1, 0.82, 0.58], [0.14, 0.32, 0.66]], fog: 0.035 },
  },
  {
    id: 'coast', name: 'Palm coast', length: LENGTHS.coast, about: 'A fast road along the sea, with tight ends',
    points: [[0, 0], [0, -260], [120, -430], [330, -450], [430, -600], [640, -660], [820, -520], [790, -300], [600, -190], [610, -10], [790, 120], [740, 320], [500, 380], [340, 260], [180, 330], [40, 210]],
    road: 5.5, wall: 8.6, grip: 1.25, neon: 0.3, beams: 0, up: [5.2, [2, 1.6, 0], [5, 1, 1]], hills: 3, sea: true,
    field: ['#6b8f45', '#8f9a56'], beach: '#ead9ae', tar: '#54585c', ripple: 0.35, rough: [0.95, 0.75], spray: '#d8cba4', stone: '#9b9484', peaks: ['#5f8a6a', 0.35, 0],
    sky: { photo: 'kloofendal_48d_partly_cloudy_puresky', side: -42, up: 36, lamp: '#fff3de', power: 4.4, view: 0.55, light: 0.36, near: [1, 0.97, 0.9], haze: 0.00022, paint: [[0.62, 0.74, 0.86], [0.95, 0.9, 0.8], [0.1, 0.3, 0.7]], fog: 0.05 },
  },
  {
    id: 'city', name: 'Neon city', length: LENGTHS.city, about: 'Night streets, wet tarmac, square corners',
    points: [[0, 0], [0, -330], [60, -440], [330, -450], [420, -520], [430, -720], [530, -800], [720, -790], [800, -690], [800, -330], [720, -240], [540, -230], [470, -140], [460, 50], [370, 150], [110, 160], [15, 100]],
    road: 6, wall: 8.4, grip: 1.15, neon: 2.2, beams: 1, up: [1.2], hills: 0, night: true, wet: true, mirror: true,
    field: ['#5c6068', '#50545c'], tar: '#33363c', ripple: 0.05, rough: [0.7, 0.34], spray: '#a9b4c8', stone: '#666a72', peaks: null,
    sky: { photo: 'qwantani_night_puresky', side: 60, up: 38, lamp: '#9db8ff', power: 0.8, view: 0.06, light: 0.13, near: [1, 1, 1], haze: 0.0011, paint: [[0.045, 0.05, 0.1], [0.1, 0.06, 0.12], [0.006, 0.01, 0.03]], fog: 0.5 },
  },
  {
    id: 'alps', name: 'Autumn pass', length: LENGTHS.alps, about: 'Up and down through a burning forest',
    points: [[0, 0], [0, -230], [-90, -400], [-280, -430], [-390, -560], [-590, -600], [-720, -460], [-640, -290], [-440, -250], [-400, -110], [-560, 20], [-600, 210], [-430, 320], [-250, 230], [-90, 250], [-10, 130]],
    road: 5, wall: 7.8, grip: 1.15, neon: 0.6, beams: 0.35, up: [20, [1, 9, 2], [3, 5, 1], [7, 1.2, 0]], hills: 16,
    field: ['#7a7a3c', '#96652f'], tar: '#4c4d50', ripple: 0.4, rough: [0.95, 0.75], spray: '#a88a5a', stone: '#7d7f80', peaks: ['#7f8c92', 1.25, 0],
    sky: { photo: 'autumn_field_puresky', side: 28, up: 20, lamp: '#ffd9a0', power: 5, view: 0.42, light: 0.27, near: [1, 0.9, 0.72], haze: 0.00045, paint: [[0.52, 0.58, 0.64], [1, 0.78, 0.5], [0.14, 0.28, 0.5]], fog: 0.07 },
  },
  {
    id: 'gp', name: 'Grand Prix', length: LENGTHS.gp, about: 'A real circuit: grandstands, kerbs and a big crowd',
    points: [[0, 0], [0, -380], [70, -560], [240, -600], [330, -470], [300, -330], [400, -230], [560, -290], [640, -460], [800, -520], [920, -400], [900, -200], [760, -90], [560, -40], [470, 90], [600, 230], [560, 370], [380, 400], [190, 340], [40, 230]],
    road: 6.5, wall: 13.5, grip: 1.3, up: [3, [1, 1.4, 1], [3, 0.7, 0]], hills: 5, kerbs: true,
    field: ['#5f8f3e', '#739c48'], tar: '#4a4c52', ripple: 0.5, rough: [0.95, 0.62], spray: '#b9b0a0', stone: '#8d8d88', peaks: ['#6b7f8c', 0.5, 0], neon: 1.5, beams: 0.4,
    sky: { photo: 'qwantani_dusk_2_puresky', side: 52, up: 14, lamp: '#ffb27a', power: 5.4, view: 0.34, light: 0.4, near: [1, 0.86, 0.7], haze: 0.0003, paint: [[0.4, 0.44, 0.58], [1, 0.62, 0.42], [0.1, 0.17, 0.38]], fog: 0.05 },
  },
];
// The photographs under our feet: beside the road, and how many metres one picture covers.
const UNDER = { desert: ['sand', 3.4], coast: ['grass', 2.6], city: ['paving', 2.4], alps: ['leaves', 2.6], gp: ['grass', 2.4] };
for (const m of MAPS) m.under = UNDER[m.id] ?? null;
export const mapOf = (id) => MAPS.find((m) => m.id === id) ?? MAPS[0];
