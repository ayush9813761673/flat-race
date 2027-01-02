// The arcade handling: a car is one point with a speed forwards and one to the side. No three.js.
import { abs, clamp, min, sign, max, cos, sin, exp, mix } from '../util/math.js';
import { gravel, M, ROAD, road, wallAt } from '../maps/course.js';
import { cutNear, cuts, HALF } from '../maps/tricks.js';
import { note } from './dents.js';

/** How well this car holds on this ground: 1 is the rally car in the snow. */
export const gripOf = (c, off) => { const k = c.spec, dirt = M.snow || off && !M.paved || gravel(c.s) > 0.5; return (dirt ? k.dirt * (M.snow ? 1 : 0.95) : k.grip * M.grip) * (1 + (k.air ?? 0) * (c.u / 80) ** 2); };

/** Moves one car. gas, brake and hand go from 0 to 1, steer from -1 to 1. */
export function drive(c, input, dt) {
  const off = abs(c.d) > ROAD + 0.4, k = road(c.s).k, spec = c.spec, hold = gripOf(c, off);
  c.steer += clamp(input.steer - c.steer, -5 * dt, 5 * dt);
  let push = input.gas * min(spec.pull, M.snow || off ? 13 : 99) * (1 - (c.u / (spec.top * (0.97 + 0.08 * (c.tow ?? 0)))) ** 2) - c.u * 0.03;
  if (input.brake) push -= c.u > 0.5 ? (M.snow ? 13 : spec.brakes) * input.brake : c.u > -6 ? 5 * input.brake : 0;
  if (input.hand) push -= sign(c.u) * min(6, abs(c.u) * 3);
  if (off) push -= c.u * (M.snow ? 0.28 : 0.2) * min(1, 45 / max(abs(c.u), 1) + 0.4);                    // deep snow, sand or grass
  // The steering may ask for more than the tires hold: then the car slides.
  const grip = (input.hand ? 6 : off ? 9 : 15) * hold;
  const turn = c.steer * min(abs(c.u) * 0.3, 19 * hold / max(abs(c.u), 1)) * (input.hand ? 1.4 : 1) * sign(c.u || 1) + c.w * 0.03;
  const u = c.u;
  c.u += (push + turn * c.w) * dt;
  c.w -= turn * u * dt;
  c.w -= clamp(c.w * 9, -grip, grip) * dt;
  c.w = clamp(c.w, -30, 30);
  const along = (c.u * cos(c.psi) - c.w * sin(c.psi)) / (1 - c.d * k);
  c.s += along * dt;
  c.d += (c.u * sin(c.psi) + c.w * cos(c.psi)) * dt;
  c.psi += (turn - k * along) * dt;
  // The snow or the barrier beside the road stops you before the trees do.
  const wall = wallAt(c.d, c.s, c.psi);
  const r = cuts.length && abs(c.d) > wall ? road(c.s) : null, lane = r && cutNear(c.s, r.x + cos(r.a) * c.d, r.z + sin(r.a) * c.d, HALF);
  const into = (c.u * sin(c.psi) + c.w * cos(c.psi)) * sign(c.d);
  if (abs(c.d) > wall && !lane) {
    if (!c.walled && into > 1) note(c, sign(c.d) * 0.9, 0.5, -1.7, -sign(c.d), 0, 0, into * (M.snow ? 0.6 : 1), abs(c.u));
    c.d = wall * sign(c.d);
    if (sign(c.psi) === sign(c.d)) c.psi *= exp(-6 * dt);
    c.u *= exp(-1.2 * dt);
    c.w *= exp(-5 * dt);
  }
  c.walled = abs(c.d) >= wall - 0.02 && !lane;
  c.s = max(c.s, -100);
  c.slip = abs(c.w) + (input.brake > 0.8 && c.u > 14 ? 2.6 : 0) + (input.hand && c.u > 4 ? 4 : 0);
  c.roll = mix(c.roll, clamp(turn * c.u * 0.0035 / max(1, hold), -0.07, 0.07), 1 - exp(-6 * dt));
  c.dip = mix(c.dip, clamp(push * 0.0028, -0.04, 0.035), 1 - exp(-6 * dt));
}
