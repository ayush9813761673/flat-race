// One tire: how hard it pulls for the way it slips. A short form of Pacejka's formula. No three.js.
import { hypot, max, sin } from '../util/math.js';

const { atan, tan, PI } = Math;
/** Grip from 0 to 1 for a slip of x times the best one. It rises steeply, peaks at 1 and falls to `fall`. */
export function curve(x, fall) {
  const c = 2 - (2 / PI) * Math.asin(fall);                // sin(c·90°) is what is left at the end
  return sin(c * atan(tan(PI / (2 * c)) * x));
}
export const PEAK_RATIO = 0.095, PEAK_ANGLE = 0.115;       // slip ratio and slip angle where good tarmac holds best
const out = { fx: 0, fy: 0, slip: 0 };
/**
 * Force along (fx) and across (fy) the wheel.
 * load: how hard it is pressed down, rated: the load it is made for, vx and vy: speed of the car over the ground at this
 * wheel, along and across it, spin: speed of the tread, mu, peak and fall: what tire and ground can do together.
 */
export function tireForce(load, rated, vx, vy, spin, mu, peak, fall) {
  if (load <= 0) { out.fx = out.fy = out.slip = 0; return out; }
  // Below 3 m/s slip is measured against 3 m/s: the tire then works like a damper and never jitters.
  const speed = max(Math.abs(vx), 3), sx = (spin - vx) / speed / (PEAK_RATIO * peak), sy = -vy / speed / (PEAK_ANGLE * peak), s = hypot(sx, sy);
  out.slip = s;
  if (s < 1e-9) { out.fx = out.fy = 0; return out; }
  // Twice the load gives less than twice the grip.
  const f = load * mu * max(0.55, 1 - 0.1 * (load / rated - 1)) * curve(s, fall) / s;
  out.fx = f * sx; out.fy = f * sy;
  return out;
}
