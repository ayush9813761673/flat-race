// The sun, its shadows, and our headlights.
import * as THREE from 'three';
import { sin, cos, max } from '../util/math.js';
import { phone } from '../env.js';
import { M } from '../maps/course.js';
import { race, cam } from '../state.js';
import { lamp, light, SUN, NOON, soft, scene, beams } from './renderer.js';
import { skies, sky } from './sky.js';
import { me } from '../cars/cars.js';

Object.assign(lamp.shadow.camera, { left: -75, right: 75, top: 28, bottom: -28, near: 5, far: 620 });
let SHADE_N = phone ? 2048 : 4096;
lamp.shadow.mapSize.set(SHADE_N, SHADE_N);
/** How fine the shadow picture is, in points along a side. */
export function setShadowSize(n) {
  if (n === SHADE_N) return;
  SHADE_N = n; lamp.shadow.mapSize.set(n, n);
  lamp.shadow.map?.dispose(); lamp.shadow.map = null;                // three makes a new one for the next picture
}
lamp.shadow.radius = 2;
lamp.shadow.bias = -0.0004;
lamp.shadow.normalBias = 0.04;
const _r = new THREE.Vector3(), _u = new THREE.Vector3();
/** Moves the lamp and its shadow picture along with the car, in whole points so that the edges do not crawl. */
export function aimSun() {
  const dir = light.evening ? SUN : NOON, ahead = light.evening && race.state !== 'ready' ? 62 : 24, p = me.root.position;
  const t = lamp.target.position.set(p.x + sin(cam.yaw) * ahead, p.y, p.z - cos(cam.yaw) * ahead);
  _r.set(0, 1, 0).cross(dir).normalize(); _u.crossVectors(dir, _r);
  const tall = light.evening ? max(28, 100 * dir.y) : 28, s = lamp.shadow.camera;
  if (s.top !== tall) { s.top = tall; s.bottom = -tall; s.updateProjectionMatrix(); }        // a high sun needs a taller picture for the same ground
  const a = 150 / SHADE_N, b = 2 * tall / SHADE_N, x = t.dot(_r), y = t.dot(_u);
  t.addScaledVector(_r, Math.round(x / a) * a - x).addScaledVector(_u, Math.round(y / b) * b - y);
  lamp.position.copy(t).addScaledVector(dir, 330);
}
/** Sets lamps, sky and haze for the steps that are on. */
export function setLight() {
  const { evening, shine, shadows } = light, view = evening ? skies.photo ?? skies.evening : shine ? skies.day : null;
  lamp.castShadow = shadows;
  lamp.color.set(evening ? M.sky.lamp : '#ffffff');
  lamp.intensity = evening ? M.sky.power : 1.5;
  soft.color.set('#ffffff');
  soft.groundColor.set('#cfdcea');
  soft.intensity = evening ? 0 : shine ? 1.1 : 1.65;
  scene.environment = view?.light ?? null;
  scene.environmentIntensity = view?.lightPower ?? 1;
  scene.environmentRotation.y = view?.turn ?? 0;
  const photo = evening && skies.photo;
  sky.visible = evening && !photo;
  scene.background = photo ? photo.map : new THREE.Color('#8fc3ec');
  scene.backgroundIntensity = photo ? photo.power : 1;
  scene.backgroundRotation.y = photo ? photo.turn : 0;
  scene.fog.density = evening ? M.sky.haze : 0;
  if (evening) view.haze();
  aimSun();
}
skies.arrived = setLight;
/** Our two headlights go where our car goes. */
export function aimBeams() {
  const m = me.root.matrixWorld;
  me.root.updateMatrixWorld();
  for (const b of beams) { b.position.set(b.x, 0.66, -2.05).applyMatrix4(m); b.target.position.set(b.x * 1.6, -0.5, -20).applyMatrix4(m); }
}
