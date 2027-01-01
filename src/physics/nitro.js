// Nitro: a tank that gives the engine much more for a few seconds. It fills by itself, and faster when you slide, jump or do a stunt. No three.js.
import { max, min, smooth } from '../util/math.js';

export const NITRO = { push: 0.5, burn: 1 / 4, fill: 1 / 24, slide: 1 / 9, least: 0.1 };
/** One step of the tank. `b.boost` is what the torque of the engine is multiplied by. */
export function burn(b, want, dt) {
  b.nitro = want && b.tank > (b.nitro ? 0 : NITRO.least);
  const slides = b.slide > 3 && b.speed > 12 || b.air > 0.3;
  b.tank = b.nitro ? max(0, b.tank - NITRO.burn * dt) : min(1, b.tank + (slides ? NITRO.slide : NITRO.fill) * dt);
  // Near the highest speeds of the game it fades, so that nobody outruns what the server believes.
  b.boost = b.nitro ? 1 + NITRO.push * (1 - smooth(86, 106, b.speed)) : 1;
}
