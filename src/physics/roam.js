// Driving freely on an open map. Places are plain x and z, but a car on a road still gets the help of that road:
// for one step it is measured along the road, then along x and z again.
import { abs, cos, floor, hypot, min, sin } from '../util/math.js';
import { use } from '../maps/course.js';
import { findRoad, toCrossing } from '../maps/roads.js';
import { brakeHelp, LEVELS, STUCK, pilot } from '../race/ai.js';
import { helpOf, locate, placeBody, stepBody } from './body.js';

/** Does something with the car measured along the road it is on. */
function onRoad(c, work) {
  const b = c.sim;
  use(c.on); b.s = c.onS; locate(b);
  try { work(b); } finally { c.onS = b.s; c.onD = b.d; c.onPsi = b.psi; use(null); b.d = b.x; b.s = -b.z; locate(b); }
}
/** Takes the road under the car, or lets go of it: when the player turns off at a crossing, or drives into the field. */
export function chooseRoad(c, own, dt) {
  // Faster than this nobody turns off at a crossing: then a key only steers along the road.
  const b = c.sim, crossing = b.speed < 21 && toCrossing(b.x, b.z) < 40, hand = own.hand > 0.5;
  c.turning = abs(own.steer) > 0.3 ? (c.turning ?? 0) + dt : 0;
  if (c.on) {
    const out = c.onD * own.steer > 0 && abs(c.onD) > 4.3 && c.onPsi * c.onD > 0 && c.turning > 0.5 + b.speed / 50;
    if (hand || b.speed < 1 || abs(c.onD) > 9 || abs(c.onPsi) > 0.8 || crossing && c.turning > 0.12 || out) { c.on = null; c.wait = 0.3; }
    return;
  }
  if ((c.wait = (c.wait ?? 0) - dt) > 0) return;
  c.wait = 0.05;
  if (hand || b.speed < 4 || crossing && c.turning > 0) return;
  const f = findRoad(b.x, b.z, b.psi, 8, 0.6);
  if (f && !(c.turning > 0 && own.steer * f.d > 0 && abs(f.d) > 3)) Object.assign(c, { on: f.line, onS: f.s, onD: f.d, onPsi: f.psi });
}
const FREE = { strong: 'free', true: 'free' };
/** One step of the player's own car. */
export function roamMove(c, own, assist, dt) {
  const b = c.sim;
  chooseRoad(c, own, dt);
  if (!c.on) { b.assist = { ...assist, road: false }; return stepBody(b, own, dt); }
  b.assist = { ...assist, road: FREE[assist.road] ?? assist.road };
  onRoad(c, () => {
    const input = assist.braking ? brakeHelp({ spec: c.spec, sim: b, u: b.u, s: b.s }, own, assist.braking, helpOf(b.assist)) : own;
    stepBody(b, input, dt);
  });
}
/** Where another car is along this road, if it is near. */
function seenFrom(line, s0, o) {
  const x = o.d, z = -o.s;
  let least = 14, found = null;
  for (let i = -40; i <= 80; i += 4) { const q = ((floor(s0) + i) % line.L + line.L) % line.L, e = hypot(line.X[q] - x, line.Z[q] - z); if (e < least) { least = e; found = { s: s0 + i, d: (x - line.X[q]) * cos(line.A[q]) + (z - line.Z[q]) * sin(line.A[q]), u: o.u * cos(o.psi - line.A[q]) }; } }
  return found;
}
/** One step of a car the computer drives: it cruises along its road and keeps to the right. */
export function cruise(c, all, dt) {
  const b = c.sim;
  if (!c.on) { const f = findRoad(b.x, b.z, b.psi, 60, 1.6); if (!f) return stepBody(b, { gas: 0, brake: 1, hand: 0, steer: 0 }, dt); Object.assign(c, { on: f.line, onS: f.s }); }
  c.cruise ??= 24;
  onRoad(c, () => {
    if (c.think-- <= 0) {
      c.think = 3;
      const others = all.filter((o) => o !== c).map((o) => seenFrom(c.on, b.s, o)).filter(Boolean), was = [c.d, c.s, c.psi, c.u, c.w];
      Object.assign(c, { d: b.d, s: b.s, psi: b.psi, u: b.u, w: b.w });
      c.input = pilot(c, [c, ...others], null, LEVELS.easy);
      [c.d, c.s, c.psi, c.u, c.w] = was;
    }
    if (c.stuck > STUCK || abs(b.d) > 40) { placeBody(b, 2.8, b.s, 0, 0); c.stuck = 0; }
    stepBody(b, c.input, dt);
  });
}
/** Puts a car on the nearest road, the way it looks. */
export function toRoad(b) {
  const f = findRoad(b.x, b.z, b.psi, 400, 1.6);
  if (!f) return placeBody(b, b.x, -b.z, b.psi, 0);
  const i = ((floor(f.s) % f.line.L) + f.line.L) % f.line.L, a = f.line.A[i], d = min(abs(f.d), 2.6);
  placeBody(b, f.line.X[i] + cos(a) * d, -(f.line.Z[i] + sin(a) * d), a, 0);
}
