// The driver in the cars of the computer.
import { min, sqrt, max, abs, clamp } from '../util/math.js';
import { M, road, ROAD } from '../maps/course.js';
import { me, racers } from '../cars/cars.js';
import { gripOf } from '../physics/classic.js';

/** The driver in the other cars: looks ahead, brakes in time for bends, keeps its lane. */
export function pilot(c) {
  const hold = gripOf(c, false), stop = (M.snow ? 13 : c.spec.brakes) * 0.62;
  let speed = c.spec.top * 0.95;
  for (let a = 4; a < 24 + c.u * 2.4; a += 10) speed = min(speed, sqrt(12.2 * hold / max(abs(road(c.s + a).k), 1e-4) + 2 * stop * max(0, a - 8)));
  speed *= c.grid.skill;
  if (c !== me && !me.out) speed *= clamp(1 - (c.s - me.s - 15) * 0.0012, 0.86, 1.07);   // stay near the player
  const inner = ROAD - 1.4;
  let lane = clamp(c.grid.d * 0.8 + road(c.s + 25).k * 90, -inner, inner);
  for (const o of racers()) if (o !== c && o.s > c.s && o.s - c.s < 22 && abs(o.d - lane) < 2 && o.u < c.u + 1) lane = o.d > 0 ? o.d - 3 : o.d + 3;
  lane = clamp(lane, -inner, inner);
  if (c.done) { speed = min(speed, 22); lane = c.grid.d; }
  const k = road(c.s + c.u * 0.12).k, u = max(c.u, 1);
  const want = k * u - c.psi * 2.4 + clamp((lane - c.d) * 0.1, -0.2, 0.2);
  return { gas: c.u < speed ? 1 : 0, brake: c.u > speed + 1.5 ? clamp((c.u - speed) / 6, 0.2, 1) : 0, hand: 0, steer: clamp(want / min(u * 0.3, 19 * hold / u), -1, 1) };
}
