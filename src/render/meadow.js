// Grass on an open map: one patch of tufts that goes along with the camera. A square that falls behind is planted again in front.
import * as THREE from 'three';
import { dice, floor, mix, noise, smooth } from '../util/math.js';
import { phone } from '../env.js';
import { M, ROAD } from '../maps/course.js';
import { awayAt, landAt } from '../maps/land.js';
import { plantMesh } from './foliage.js';

const SIDE = 14, CELL = 8, EACH = 150, N = SIDE * SIDE * EACH;
const p = new THREE.Vector3(), q = new THREE.Quaternion(), z = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), ink = new THREE.Color(), one = new THREE.Color('#86b354'), two = new THREE.Color('#b0bf66');
let mesh = null, held = null;
/** A new patch for a new map. */
export function plantMeadow(world) {
  mesh = null;
  if (!M.open || phone || M.cover > 0.5) return;
  mesh = plantMesh('meadow', 'near', N);
  mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.setColorAt(0, ink); held = new Int32Array(SIDE * SIDE * 2).fill(1e6);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  world.add(mesh);
}
/** Call it for every picture. */
export function moveMeadow(eye, on) {
  if (!mesh) return;
  mesh.visible = on;
  if (!on) return;
  const a = floor(eye.x / CELL) - SIDE / 2, b = floor(eye.z / CELL) - SIDE / 2;
  let some = false;
  for (let i = 0; i < SIDE; i++) for (let j = 0; j < SIDE; j++) {
    // The square of the world that this square of the patch stands for.
    const x = a + (((i - a) % SIDE) + SIDE) % SIDE, y = b + (((j - b) % SIDE) + SIDE) % SIDE, k = i * SIDE + j;
    if (held[k * 2] === x && held[k * 2 + 1] === y) continue;
    held[k * 2] = x; held[k * 2 + 1] = y; some = true;
    const rnd = dice(x * 7919 + y * 104729);
    for (let n = 0; n < EACH; n++) {
      p.x = (x + rnd()) * CELL; p.z = (y + rnd()) * CELL; p.y = landAt(p.x, p.z);
      const thick = noise(p.x / 7 + 40, p.z / 7 + 40) * 0.65 + noise(p.x / 2.3, p.z / 2.3) * 0.35, away = awayAt(p.x, p.z), h = away < ROAD + 0.7 ? 0 : mix(0.5, 1.7, smooth(0.25, 0.8, thick)) * mix(0.75, 1.2, rnd()) * smooth(ROAD + 0.2, ROAD + 3.5, away + 1.5), wide = h ? mix(0.45, 0.85, rnd()) : 0;
      mesh.setMatrixAt(k * EACH + n, m.compose(p, q.setFromAxisAngle(up, rnd() * 6.28), z.set(wide, h, wide)));
      mesh.setColorAt(k * EACH + n, ink.copy(one).lerp(two, rnd()).multiplyScalar(mix(0.8, 1.15, rnd())));
    }
  }
  if (some) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
}
