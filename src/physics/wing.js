// The wing at the back of every car moves: it stays low in town, rises with the speed, and stands up when you brake hard. No three.js.
import { clamp, smooth } from '../util/math.js';

/** What it adds for a wing of size 1: pressing on the road when up, the same when it stands as a brake, and how hard it then holds the car back. */
export const WING = { press: 0.25, brakePress: 0.45, stop: 0.65 };
/** Moves the wing of `o` on: `up` and `flap` go from 0 to 1. It rises from 60 to 150 km/h; as a brake it needs speed too, or it would only look silly. */
export function moveWing(o, speed, brake, dt) {
  const up = smooth(16, 42, speed), flap = clamp(brake * 1.4, 0, 1) * smooth(14, 24, speed);
  o.up += clamp(up - o.up, -0.9 * dt, 1.4 * dt);
  o.flap += clamp(flap - o.flap, -3 * dt, 8 * dt);
}
