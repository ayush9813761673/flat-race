// Slipstream: close behind another car the air is already moving, so it holds you back less. No three.js.
import { abs, clamp, cos, min, sin, smooth } from '../util/math.js';
import { apart, path } from '../maps/course.js';

/** less: how much of the air is gone right behind a car. far: how many metres behind it one still feels it. build, lose: seconds until it is there, and gone. */
export const TOW = { less: 0.42, near: 7, far: 38, build: 0.5, lose: 0.35, long: 4.4 };

/** How much car `c` is in the slipstream of car `o`, from 0 to 1. Each is { s, d, u, psi } on the course. */
export function towFrom(c, o) {
  let ahead = apart(o.s, c.s), side = o.d - c.d;
  // Driving freely, d and s are plain x and -z: the air lies behind the other car, wherever it points.
  if (path.plain) { const a = o.psi, x = side, y = o.s - c.s; ahead = x * sin(a) + y * cos(a); side = x * cos(a) - y * sin(a); if (cos(a - c.psi) < 0.7) return 0; }
  const gap = ahead - TOW.long;
  if (gap < -0.8 || gap > TOW.far) return 0;
  const wide = 1.15 + gap * 0.022;                           // the moving air gets wider, and weaker
  return clamp(1 - (gap - TOW.near) / (TOW.far - TOW.near), 0, 1) * (1 - smooth(wide, wide + 1, abs(side))) * smooth(17, 32, min(o.u, c.u));
}
/** Moves the slipstream of car `c` on: `c.tow` goes from 0 to 1, `c.ahead` is the car it follows. */
export function follow(c, all, dt) {
  let best = 0, ahead = null;
  for (const o of all) if (o !== c && !o.gone && !o.out) { const k = towFrom(c, o); if (k > best) { best = k; ahead = o; } }
  const was = c.tow ?? 0;
  c.tow = was + clamp(best - was, -dt / TOW.lose, dt / TOW.build);
  if (ahead) c.ahead = ahead;
}
/** The share of the air that is left. Near the highest speeds of the game it is all back, so that nobody outruns what the server believes. */
export const airLeft = (tow, speed) => 1 - TOW.less * tow * (1 - smooth(86, 106, speed));
