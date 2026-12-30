// Moves the whole game on.
import { max } from '../util/math.js';
import { camera } from '../render/renderer.js';
import { snowUniforms } from '../render/groundShader.js';
import { seaTime } from '../render/propMaterials.js';
import { snow } from '../maps/build.js';
import { cars } from '../cars/cars.js';
import { pose } from '../cars/pose.js';
import { spray, throwSnow } from '../render/spray.js';
import { follow } from '../render/camera.js';
import { aimSun, aimBeams } from '../render/light.js';
import { view_ } from '../render/passes.js';
import { step } from './rules.js';

/** Moves the whole game on by dt seconds, in steps of 1/120 s at most. */
export function advance(dt) {
  const n = max(1, Math.ceil(dt * 120));
  for (let i = 0; i < n; i++) step(dt / n);
  cars.forEach((c, i) => { if (c.out) { snowUniforms.uCars.value[i].set(9999, 0, 0); return; } pose(c, dt); snowUniforms.uCars.value[i].set(c.d, c.s, c.psi); });
  spray.time += dt;
  seaTime.value += dt;
  for (const c of cars) throwSnow(c, dt);
  follow(dt);
  snow.detail(camera.position);
  aimSun();
  aimBeams();
  view_.dt += dt;
}
