// What a stunt is worth. No page, no three.js.
import { abs, floor, PI } from '../util/math.js';

/** What a flight is worth: { points, name }, or null. Turns, rolls and somersaults count when the car lands on its wheels. */
export function judge({ air, turn, roll, pitch }, upright) {
  if (air < 0.55 || !upright) return null;
  const spins = floor(abs(turn) / (2 * PI) + 0.2), rolls = floor(abs(roll) / (2 * PI) + 0.25), flips = floor(abs(pitch) / (2 * PI) + 0.25);
  const points = Math.round(air * 10) * 10 + spins * 500 + rolls * 1000 + flips * 1500;
  const name = flips ? 'Somersault' : rolls ? 'Barrel roll' : spins ? spins > 1 ? `${spins} spins in the air` : 'Spin in the air' : air > 1.6 ? 'Huge jump' : 'Jump';
  return { points, name };
}
