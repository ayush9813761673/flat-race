// What is under a wheel: how high the ground is, how it holds and how much it brakes. No three.js.
import { abs, cos, sin, min, smooth, fbm } from '../util/math.js';
import { BANK, M, ROAD, flat, gravel, icy, lakeAt, onLane, road } from '../maps/course.js';
import { awayAt, landAt, looseAt } from '../maps/land.js';
import { cuts, rampAt } from '../maps/tricks.js';

// mu: grip of a good tire. peak: slip at which it holds best (loose ground lets a tire slide further).
// fall: how much grip is left when it slides freely. roll: rolling resistance. drag: deep ground, grows with speed.
export const SURFACES = {
  tarmac: { mu: 1.3, peak: 1, fall: 0.8, roll: 0.012, drag: 0, loose: false },
  wet: { mu: 1.0, peak: 1.1, fall: 0.74, roll: 0.014, drag: 0, loose: false },
  puddle: { mu: 0.8, peak: 1.2, fall: 0.7, roll: 0.03, drag: 0.004, loose: false },
  kerb: { mu: 1.18, peak: 1, fall: 0.8, roll: 0.02, drag: 0, loose: false },
  snow: { mu: 0.7, peak: 2, fall: 0.9, roll: 0.03, drag: 0.001, loose: true },
  deepsnow: { mu: 0.55, peak: 2.4, fall: 0.92, roll: 0.07, drag: 0.012, loose: true },
  ice: { mu: 0.48, peak: 1.4, fall: 0.8, roll: 0.012, drag: 0, loose: true },
  dirt: { mu: 0.8, peak: 1.8, fall: 0.9, roll: 0.03, drag: 0.002, loose: true },
  sand: { mu: 0.62, peak: 2.4, fall: 0.94, roll: 0.09, drag: 0.012, loose: true },
  grass: { mu: 0.6, peak: 1.9, fall: 0.88, roll: 0.05, drag: 0.006, loose: true },
};
/** Weather changes the ground for a race: `wet` and `snowy` go from 0 to 1. See render/weather.js. */
export const weather = { wet: 0, snowy: 0 };

const kerbAt = (d, s) => M.kerbs && abs(d) > ROAD - 0.1 && abs(d) < ROAD + 0.95 && abs(road(s).k) > 1 / 160;
/** An open map asks where the nearest road is, whatever line the place is measured along. */
function openSurface(d, s, x, z) {
  if (x === undefined) { const r = road(s); x = r.x + cos(r.a) * d; z = r.z + sin(r.a) * d; }
  if (awayAt(x, z) > ROAD + 0.35) return SURFACES.grass;
  if (looseAt(x, z)) return SURFACES.dirt;
  return weather.wet > 0.4 ? SURFACES.wet : SURFACES.tarmac;
}
/** The kind of ground at a place. x and z, if known, are the same place in the world. */
export function surfaceAt(d, s, x, z) {
  if (M.open) return openSurface(d, s, x, z);
  const a = abs(d), off = a > ROAD + 0.35;
  if (M.snow) return lakeAt(d, s) < 1 ? SURFACES.ice : off ? SURFACES.deepsnow : icy(d, s) > 0.5 ? SURFACES.ice : SURFACES.snow;
  if (kerbAt(d, s)) return SURFACES.kerb;
  if (off && cuts.length) { if (x === undefined) { const r = road(s); x = r.x + cos(r.a) * d; z = r.z + sin(r.a) * d; } if (onLane(d, s, x, z) > 0.4) return SURFACES.dirt; }
  if (off && !M.paved) return M.id === 'desert' || M.beach && a > ROAD + 6 ? SURFACES.sand : M.id === 'city' ? SURFACES.wet : SURFACES.grass;
  if (gravel(s) > 0.5) return SURFACES.dirt;
  if (M.wet || weather.wet > 0.4) return M.wet && icy(d, s) > 0.5 || weather.wet > 0.4 && icy(d, s) > 0.5 ? SURFACES.puddle : SURFACES.wet;
  return SURFACES.tarmac;
}
/** Height of what carries a wheel. Smoother than the picture: a tire is 25 cm wide and rolls over crumbs. */
export const heightAt = (d, s, x, z) => under(d, s, x, z) + rampAt(x, z);
function under(d, s, x, z) {
  if (M.open) return landAt(x, z);
  const a = abs(d), h = flat(d, s, x, z);
  if (M.snow) return h + (a > BANK && lakeAt(d, s) > 1 ? 0.3 * smooth(BANK, BANK + 0.9, a) : 0);
  if (a < ROAD + 0.95) return kerbAt(d, s) ? h + 0.035 * (0.5 + 0.5 * sin(s * 7)) * smooth(ROAD - 0.1, ROAD + 0.2, a) : h;
  if (M.id === 'city' || M.paved) return h;
  return h + smooth(ROAD + 1, ROAD + 7, a) * (1 - onLane(d, s, x, z)) * (M.id === 'desert' ? 0.4 * fbm(x / 9 + 90, z / 9 + 90) : 0.35 * fbm(x / 6 + 90, z / 6 + 90));
}
/** How much a kind of ground is changed by the weather. */
export const weatherGrip = (surface) => surface.loose ? 1 - 0.12 * weather.wet : 1 - 0.52 * min(weather.snowy, 1);
