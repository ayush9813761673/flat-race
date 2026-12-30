// Moves a car by one step, with the handling of this race.
import { physics } from '../state.js';
import { me, racers } from '../cars/cars.js';
import { pilot, pilotClassic } from '../race/ai.js';
import { drive } from './classic.js';
import { bump } from './bump.js';
import { hitAll, moveCar, simOf } from './world.js';
import { rescue } from './body.js';

/** `own`: what the player does, or null when the computer drives. */
export function moveOne(c, own, dt) {
  if (physics() === 'classic') return drive(c, own ?? pilotClassic(c, racers(), me), dt);
  if (!own) {
    simOf(c);
    if (c.think-- <= 0) { c.think = 3; c.input = pilot(c, racers(), me); }                // 60 times a second is enough
    if (c.stuck > 5) { rescue(c.sim); c.stuck = 0; }
  }
  moveCar(c, own ?? c.input, !!own);
}
export function hits() { if (physics() === 'classic') bump(); else hitAll(); }
/** Before the start: the car settles on its springs with the handbrake on. */
export function stand(c) { moveCar(c, { gas: 0, brake: 0, hand: 1, steer: 0 }); }
