// Tire marks, drawn into a picture that the ground shader reads.
import * as THREE from 'three';
import { hypot, floor, abs, max, cos, sin } from '../util/math.js';
import { phone } from '../env.js';
import { M, LOOP, road } from '../maps/course.js';
import { renderer } from './renderer.js';

// The whole round is unrolled into one picture: 8 lanes of 460 m side by side, each 12.8 m wide or more.
// Every wheel draws into it. Red is how deep the snow is pressed, green the loose snow pushed up beside it.
export const LANES = 8, laneLen = () => max(460, LOOP / LANES), laneW = () => M.snow ? 12.8 : 2 * M.wall + 3;
// An open map keeps the marks of a square of 200 m around the player. It moves on in strips, and a new strip starts empty.
export const SQUARE = 200, STRIPS = 16, SHOWN = SQUARE / 2 - SQUARE / STRIPS;
export const marks = {
  centre: new THREE.Vector2(1e6, 1e6), empty: [],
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
/** Moves the square of an open map along with the player. */
export function followMarks(x, z) {
  if (!M.open) return;
  const one = SQUARE / STRIPS, c = marks.centre, a = Math.round(x / one), b = Math.round(-z / one), a0 = Math.round(c.x / one), b0 = Math.round(c.y / one);
  if (a === a0 && b === b0) return;
  if (abs(a - a0) >= STRIPS || abs(b - b0) >= STRIPS) marks.wipe = true;
  else for (const [now, was, up] of [[a, a0, 0], [b, b0, 1]]) for (let i = 1; i <= abs(now - was); i++) marks.empty.push([up, now > was ? was + STRIPS / 2 + i - 1 : was - STRIPS / 2 - i]);
  c.set(a * one, b * one);
}
/** Remembers one piece of a mark, from (d0, s0) to (d1, s1). */
export function addMark(d0, s0, d1, s1, half, press) {
  if (M.open) return addOpen(d0, s0, d1, s1, half, press);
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
function addOpen(d0, s0, d1, s1, half, press) {
  const p = road(s0), q = road(s1), x0 = p.x + cos(p.a) * d0, y0 = -p.z - sin(p.a) * d0, x1 = q.x + cos(q.a) * d1, y1 = -q.z - sin(q.a) * d1, l = hypot(x1 - x0, y1 - y0);
  if (l < 0.02 || l > 6) return l > 6;
  const w = half + 0.16, nx = (y1 - y0) / l * w, ny = -(x1 - x0) / l * w;
  if (press <= 0 || max(abs(x0 - marks.centre.x), abs(y0 - marks.centre.y)) > SHOWN) return true;
  // The picture repeats every 200 m: at its border a mark is drawn on both sides.
  const u = x0 - floor(x0 / SQUARE) * SQUARE, v = y0 - floor(y0 / SQUARE) * SQUARE;
  for (const a of u < 8 ? [0, SQUARE] : u > SQUARE - 8 ? [0, -SQUARE] : [0]) for (const b of v < 8 ? [0, SQUARE] : v > SQUARE - 8 ? [0, -SQUARE] : [0]) marks.todo.push([-1, u + a, v + b, u + a + x1 - x0, v + b + y1 - y0, nx, ny, w, half, press]);
  return true;
}
/** Makes the shader of the marks before the first one is needed. */
export function warmMarks() {
  const auto = renderer.autoClear, target = renderer.getRenderTarget();
  renderer.autoClear = false; renderer.setRenderTarget(marks.map); marks.mesh.geometry.setDrawRange(0, 0);
  renderer.render(marks.scene, marks.eye);
  renderer.setRenderTarget(target); renderer.autoClear = auto;
}
/** Draws the new marks into the picture. */
export function pressMarks() {
  if (!marks.wipe && !marks.todo.length && !marks.empty.length) return;
  const auto = renderer.autoClear;
  renderer.autoClear = false;
  renderer.setRenderTarget(marks.map);
  if (marks.wipe) { renderer.setClearColor(0, 0); renderer.clear(); marks.wipe = false; marks.empty.length = 0; }
  if (marks.empty.length) {
    const { map } = marks, n = map.width, one = n / STRIPS;
    renderer.setClearColor(0, 0); map.scissorTest = true;
    for (const [up, i] of marks.empty.splice(0)) { const at = ((i % STRIPS) + STRIPS) % STRIPS * one; if (up) map.scissor.set(0, at, n, one); else map.scissor.set(at, 0, one, n); renderer.setRenderTarget(map); renderer.clear(); }
    map.scissorTest = false; map.scissor.set(0, 0, n, n); renderer.setRenderTarget(map);
  }
  const { position: P, across: A } = marks.mesh.geometry.attributes, wide = laneW();
  while (marks.todo.length) {
    const part = marks.todo.splice(0, marks.MAX);
    part.forEach(([lane, d0, s0, d1, s1, wx, wy, w, half, press], i) => {
      const put = (j, d, s, e) => {
        if (lane < 0) P.setXYZ(i * 4 + j, d / SQUARE * 2 - 1, s / SQUARE * 2 - 1, 0);
        else P.setXYZ(i * 4 + j, ((lane + d / wide + 0.5) / LANES) * 2 - 1, (s / laneLen() - lane) * 2 - 1, 0);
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
