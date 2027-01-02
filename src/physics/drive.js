// Moves a car by one step, with the handling of this race.
import { spinInput } from '../modes/scenes.js';
import { physics, race, settings } from '../state.js';
import { me, racers } from '../cars/cars.js';
import { brakeHelp, LEVELS, STUCK, pilot, pilotClassic } from '../race/ai.js';
import { drive } from './classic.js';
import { bump } from './bump.js';
import { hitAll, moveCar, read, simOf } from './world.js';
import { stepBody, ASSISTS, rescue } from './body.js';
import { follow } from './slipstream.js';
import { cruise, roamMove } from './roam.js';
import { path } from '../maps/course.js';

const LOOSE = { ...ASSISTS, road: false, traction: false, stability: false, steering: false };
/** The body feels the slipstream. Easy computer cars make less of it. */
const simTow = (c, share) => { if (c.sim) c.sim.tow = c.tow * share; };
/** `own`: what the player does, or null when the computer drives. */
export function moveOne(c, own, dt) {
  // How strong the computer cars are is the choice of whoever computes them. Your own car, after the finish, just drives on.
  const level = c === me ? undefined : LEVELS[settings.level];
  follow(c, racers(), dt);
  simTow(c, c === me ? 1 : LEVELS[settings.level].tow);
  const show = !own && c === me && race.state === 'done' ? spinInput(dt) : null;
  if (show) { c.sim.assist = LOOSE; stepBody(c.sim, show, dt); return read(c); }
  if (physics() === 'classic') return drive(c, own ?? pilotClassic(c, racers(), me, level), dt);
  if (path.plain) {
    simOf(c);
    if (own) roamMove(c, own, race.assist ?? settings, dt); else { c.sim.assist = ASSISTS; cruise(c, racers(), dt); }
    return read(c);
  }
  if (!own) {
    simOf(c);
    if (c.think-- <= 0) { c.think = 3; c.input = pilot(c, racers(), me, level); }         // 60 times a second is enough
    if (c.stuck > STUCK) { rescue(c.sim); c.stuck = 0; }
  } else {
    const { braking } = race.assist ?? settings;
    if (braking) own = brakeHelp(c, own, braking);
  }
  moveCar(c, own ?? c.input, !!own);
}
export function hits() { if (physics() === 'classic') bump(); else hitAll(); }
/** Before the start: the car settles on its springs with the handbrake on. */
export function stand(c) { moveCar(c, { gas: 0, brake: 0, hand: 1, steer: 0 }); }
