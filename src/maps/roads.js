// Which road of an open map is somebody on? No three.js, no page.
import { abs, cos, floor, hypot, sin } from '../util/math.js';
import { lines } from './course.js';
import { land } from './land.js';

const CELL = 50, near = new Map(), key = (x, z) => floor(x / CELL) * 1000 + floor(z / CELL);
function fill() { for (const l of Object.values(lines)) for (let s = 0; s < l.L; s += 6) { const k = key(l.X[s], l.Z[s]); if (!near.has(k)) near.set(k, []); near.get(k).push([l, s]); } }
/**
 * The nearest road within `wide` metres of its middle: { line, s, d, psi }. With `yaw` only roads that go about the same way count
 * (`turn` is the largest angle), and the line is the one that runs the way the car goes.
 */
export function findRoad(x, z, yaw = null, wide = 6, turn = 0.4) {
  if (!near.size) fill();
  let best = null, least = (wide + 4) ** 2;
  const reach = Math.ceil((wide + 4) / CELL);
  for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) for (const [l, s] of near.get(key(x + i * CELL, z + j * CELL)) ?? []) {
    const e = (l.X[s] - x) ** 2 + (l.Z[s] - z) ** 2;
    if (e >= least || yaw !== null && abs(sin(yaw - l.A[s])) > sin(turn) + 0.1) continue;
    least = e; best = [l, s];
  }
  if (!best) return null;
  let [line, s] = best, a = line.A[s];
  const on = line;
  if (yaw !== null && cos(yaw - a) < 0) { s = (line.L - s) % line.L; line = line.back; }
  a = line.A[s];
  s += (x - line.X[s]) * sin(a) - (z - line.Z[s]) * cos(a);
  const i = ((Math.round(s) % line.L) + line.L) % line.L; a = line.A[i];
  const d = (x - line.X[i]) * cos(a) + (z - line.Z[i]) * sin(a), psi = yaw === null ? 0 : Math.atan2(sin(yaw - a), cos(yaw - a));
  return abs(d) > wide || abs(psi) > turn ? null : { line, on, s, d, psi };
}
/** Metres to the middle of the nearest crossing. */
export const toCrossing = (x, z) => { let least = 1e9; for (const c of land.crossings) { const e = hypot(c.x - x, c.z - z); if (e < least) least = e; } return least; };
