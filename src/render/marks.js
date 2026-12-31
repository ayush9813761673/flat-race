// Tire marks, drawn into a picture that the ground shader reads.
import * as THREE from 'three';
import { hypot, floor, abs, max } from '../util/math.js';
import { phone } from '../env.js';
import { M, LOOP } from '../maps/course.js';
import { renderer } from './renderer.js';

// The whole round is unrolled into one picture: 8 lanes of 460 m side by side, each 12.8 m wide or more.
// Every wheel draws into it. Red is how deep the snow is pressed, green the loose snow pushed up beside it.
export const LANES = 8, laneLen = () => max(460, LOOP / LANES), laneW = () => M.snow ? 12.8 : 2 * M.wall + 3;
export const marks = {
  map: new THREE.WebGLRenderTarget(phone ? 2048 : 4096, phone ? 2048 : 4096, { format: THREE.RGFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }),
  scene: new THREE.Scene(), eye: new THREE.Camera(), todo: [], wipe: true, MAX: 2048,
};
{
  const g = new THREE.BufferGeometry(), n = marks.MAX * 4, idx = [];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('across', new THREE.BufferAttribute(new Float32Array(n * 3), 3));   // metres from the middle, half width, pressure
  for (let i = 0; i < n; i += 4) idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  g.setIndex(idx);
  marks.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true,
    blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: 'attribute vec3 across; varying vec3 vA; void main() { vA = across; gl_Position = vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vA;
      void main() {
        float x = abs(vA.x);
        float press = 1.0 - smoothstep(vA.y - 0.03, vA.y + 0.03, x);
        float rim = smoothstep(vA.y, vA.y + 0.05, x) * (1.0 - smoothstep(vA.y + 0.05, vA.y + 0.15, x));
        gl_FragColor = vec4(press * vA.z, rim * vA.z, 0.0, 1.0);
      }`,
  }));
  marks.mesh.frustumCulled = false;
  marks.scene.add(marks.mesh);
}
/** Remembers one piece of a mark, from (d0, s0) to (d1, s1). */
export function addMark(d0, s0, d1, s1, half, press) {
  const l = hypot(d1 - d0, s1 - s0);
  if (l < 0.02 || l > 6) return l > 6;
  const nx = (s1 - s0) / l, ny = -(d1 - d0) / l, w = half + 0.16, lap = floor(s0 / LOOP) * LOOP, edge = laneW() / 2 - w;
  if (press <= 0 || abs(d0) > edge || abs(d1) > edge) return true;
  for (const back of floor(s1 / LOOP) * LOOP === lap ? [lap] : [lap, lap + LOOP]) {       // over the start line it is drawn at both ends
    const a = floor((s0 - back) / laneLen()), b = floor((s1 - back) / laneLen());
    for (const lane of a === b ? [a] : [a, b]) if (lane >= 0) marks.todo.push([lane, d0, s0 - back, d1, s1 - back, nx * w, ny * w, w, half, press]);
  }
  return true;
}
/** Draws the new marks into the picture. */
export function pressMarks() {
  if (!marks.wipe && !marks.todo.length) return;
  const auto = renderer.autoClear;
  renderer.autoClear = false;
  renderer.setRenderTarget(marks.map);
  if (marks.wipe) { renderer.setClearColor(0, 0); renderer.clear(); marks.wipe = false; }
  const { position: P, across: A } = marks.mesh.geometry.attributes, wide = laneW();
  while (marks.todo.length) {
    const part = marks.todo.splice(0, marks.MAX);
    part.forEach(([lane, d0, s0, d1, s1, wx, wy, w, half, press], i) => {
      const put = (j, d, s, e) => {
        P.setXYZ(i * 4 + j, ((lane + d / wide + 0.5) / LANES) * 2 - 1, (s / laneLen() - lane) * 2 - 1, 0);
        A.setXYZ(i * 4 + j, e * w, half, press);
      };
      put(0, d0 - wx, s0 - wy, -1); put(1, d0 + wx, s0 + wy, 1); put(2, d1 - wx, s1 - wy, -1); put(3, d1 + wx, s1 + wy, 1);
    });
    P.needsUpdate = A.needsUpdate = true;
    marks.mesh.geometry.setDrawRange(0, part.length * 6);
    renderer.render(marks.scene, marks.eye);
  }
  renderer.setRenderTarget(null);
  renderer.autoClear = auto;
}
