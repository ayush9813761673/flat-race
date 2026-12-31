// How much time the gates of the checkpoint rush give. No page needed here.
import { max } from '../util/math.js';
import { wrap } from '../maps/course.js';
import { TUNING } from '../physics/tuning/index.js';
import { createBody, placeBody, STEP, stepBody } from '../physics/body.js';
import { pilot, speedPlan } from '../race/ai.js';

/** The seconds a good driver needs from one place to another, already at speed. */
export function par(id, from, to) { const v = speedPlan(id); let t = 0; for (let s = Math.round(from); s < to; s++) t += 1 / max(v[wrap(s)] * 0.93, 8); return t; }
/** How generous gate number n is. */
export const kind = (n) => max(1.3 - 0.018 * n, 0.8);
/** The time to the first gate: the car is driven there once, unseen, because a start on snow takes far longer than one on tarmac. */
export function firstGate(spec, from, to) {
  const b = createBody(TUNING[spec.id]), c = { spec, sim: b, grid: { d: from.d, skill: 0.9 }, stuck: 0, done: 0 };
  placeBody(b, from.d, from.s);
  let t = 0, input;
  for (let n = 0; b.s < to && t < 60; n++, t += STEP) {
    if (n % 8 === 0) { Object.assign(c, { d: b.d, s: b.s, psi: b.psi, u: b.u, w: b.w }); input = pilot(c, [c], c); }
    stepBody(b, input);
  }
  return t * 1.15 + 3;
}
