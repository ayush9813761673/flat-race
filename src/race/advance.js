// Moves the whole game on.
import { clamp, max } from '../util/math.js';
import { camera } from '../render/renderer.js';
import { snowUniforms } from '../render/groundShader.js';
import { watchStunts } from '../modes/stunts.js';
import { detailPlants } from '../maps/plants.js';
import { detailPeople, showCars } from '../maps/people.js';
import { reach } from '../maps/reach.js';
import { seaTime } from '../render/propMaterials.js';
import { snow } from '../maps/build.js';
import { moveMeadow } from '../render/meadow.js';
import { online, physics, race } from '../state.js';
import { playScenes, slowed } from '../modes/scenes.js';
import { mode } from '../modes/index.js';
import { playOn, record } from '../modes/replay.js';
import { cars, me, racers } from '../cars/cars.js';
import { M, road } from '../maps/course.js';
import { followMarks } from '../render/marks.js';
import { STEP, remember, toShown, toTruth } from '../physics/world.js';
import { pose } from '../cars/pose.js';
import { letSteam, spray, throwSnow } from '../render/spray.js';
import { follow } from '../render/camera.js';
import { aimSun, aimBeams } from '../render/light.js';
import { view_ } from '../render/passes.js';
import { step } from './rules.js';
import { engineOf } from '../audio/voices.js';
import { crashes } from './crash.js';
import { moveSparks } from '../render/sparks.js';
import { moveAir } from '../render/air.js';

let left = 0;
/** Moves the cars on. The new handling always takes the same small steps, so it drives the same on every screen. */
function move(dt) {
  if (race.state === 'replay') return playOn(dt);
  if (physics() === 'classic') {
    const n = max(1, Math.ceil(dt * 120));
    for (let i = 0; i < n; i++) step(dt / n);
    return;
  }
  toTruth();
  left += dt;
  while (left >= STEP - 1e-9) { left -= STEP; step(STEP); for (const c of racers()) remember(c); }
  toShown(clamp(left / STEP, 0, 1));
}
/** Moves the whole game on by dt seconds. */
export function advance(dt) {
  playScenes(dt);
  if (!online.room) dt *= slowed();
  move(dt);
  cars.forEach((c, i) => { if (c.out) { snowUniforms.uCars.value[i].set(9999, 0, 0); return; } pose(c, dt); if (M.open) snowUniforms.uCars.value[i].set(c.root.position.x, -c.root.position.z, road(c.s).a + c.psi); else snowUniforms.uCars.value[i].set(c.d, c.s, c.psi); });
  crashes(dt); moveSparks(dt); moveAir(dt);
  followMarks(me.root.position.x, me.root.position.z);
  mode().picture?.(dt);
  watchStunts(dt);
  record(dt);
  for (const c of racers()) {
    const slower = dt > 0 ? (c.u - (c.lastU ?? c.u)) / dt < -3.5 : false;
    c.lastU = c.u; c.slowing = slower;
    c.tail.emissiveIntensity = (c.sim ? c.sim.braking > 0.05 : slower) ? 6 : 1.4;                 // the brake lights
    c.ear = engineOf(c, c.ear);
  }
  spray.time += dt;
  seaTime.value += dt;
  for (const c of cars) { throwSnow(c, dt); if (c.steam > 0.3) letSteam(c, dt); }
  follow(dt);
  snow.detail(camera.position); detailPlants(camera.position); showCars(); detailPeople(camera); if (M.open) moveMeadow(camera.position, reach.grass > 0);
  aimSun();
  aimBeams();
  view_.dt += dt;
}
