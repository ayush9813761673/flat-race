// The mountains, the sea and the plain far away.
import * as THREE from 'three';
import { PI, dice, sin, cos, max } from '../util/math.js';
import { M } from '../maps/course.js';
import { scene } from './renderer.js';
import { sky } from './sky.js';
import { mat, col } from './materials.js';
import { grainPic } from './textures.js';
import { seaTime } from './propMaterials.js';

/** The land beyond the strip and the mountains around it. They travel with the camera. */
export const far = new THREE.Group();
far.add(sky);
scene.add(far);
const plain = new THREE.Mesh(new THREE.CircleGeometry(3200, 64).rotateX(-PI / 2));
plain.position.y = -0.6;
far.add(plain);
mat.sea.onBeforeCompile = (sh) => {
  sh.uniforms.uGrain = { value: grainPic }; sh.uniforms.uTime = seaTime;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vXz;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvXz = (modelMatrix * vec4(position, 1.0)).xz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain; uniform float uTime; varying vec2 vXz;')
    .replace('#include <normal_fragment_maps>', /* glsl */`{
      vec2 a = texture2D(uGrain, vXz / 21.0 + uTime * vec2(0.021, 0.012)).rg + texture2D(uGrain, vXz / 47.0 - uTime * vec2(0.008, 0.013)).rg + texture2D(uGrain, vXz / 160.0 + uTime * 0.004).rg - 1.5;
      float away = length(vViewPosition);
      normal = normalize((viewMatrix * vec4(normalize(vec3(a.x, 2.4 + away * 0.02, a.y)), 0.0)).xyz);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.7, smoothstep(0.1, 0.5, a.x + a.y));
    }`);
};
let ring = null;
/** The mountains on the horizon: colour, height, and 1 for tables of rock. */
export function raiseMountains() {
  if (ring) { far.remove(ring); ring.geometry.dispose(); ring = null; }
  plain.material = M.sea ? mat.sea : mat.plain;
  mat.plain.color.set(M.field[0]).lerp(col(M.field[1]), 0.5);
  plain.receiveShadow = false;
  if (!M.peaks) return;
  const [hex, high, table] = M.peaks, rnd = dice(7), N = 150, ROWS = 4, pos = [], idx = [];
  const peak = Array.from({ length: N }, (_, i) => { const a = (i / N) * 2 * PI, h = 150 + 110 * sin(a * 5 + 1) * sin(a * 3) + 70 * sin(a * 11) + 130 * rnd(); return table ? (h > 190 ? 260 : h > 120 ? 120 : 30) + rnd() * 12 : h; });
  for (let r = 0; r <= ROWS; r++) for (let i = 0; i <= N; i++) {
    const a = (i / N) * 2 * PI, t = r / ROWS, wob = r > 0 && r < ROWS && i % N ? (rnd() - 0.5) * 60 : 0, R = 2300 + t * (table ? 260 : 500) + wob;
    pos.push(cos(a) * R, r === 0 ? -20 : (max(40, peak[i % N]) * t ** (table ? 0.6 : 1.3) + wob * 0.4) * high, sin(a) * R);
  }
  for (let r = 0; r < ROWS; r++) for (let i = 0; i < N; i++) { const a = r * (N + 1) + i, b = a + N + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  mat.mountain.color.set(hex);
  far.add(ring = new THREE.Mesh(g, mat.mountain));
}
