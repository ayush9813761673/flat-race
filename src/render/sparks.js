// Sparks, and bits of bodywork that fly off in a crash.
import * as THREE from 'three';
import { clamp, cos, hypot, min, sin } from '../util/math.js';
import { phone } from '../env.js';
import { scene, camera } from './renderer.js';
import { ground, M, road } from '../maps/course.js';
import { spray } from './spray.js';

const SPARKS = phone ? 160 : 320, BITS = phone ? 24 : 48;
// A cross of two thin quads, one metre long: stretched along the way it flies.
const streak = new THREE.BufferGeometry();
streak.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 0, 1, -0.5, 0, 0, 0.5, 0, 1, -0.5, 0, 1, 0, -0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 0, 0, 0.5, 1, 0, -0.5, 1], 3));
const glow = new THREE.InstancedMesh(streak, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), SPARKS);
// A bent splinter, a few centimetres long.
const splinter = new THREE.BufferGeometry();
splinter.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.5, 0.45, 0.12, -0.3, 0.1, 0, 0.5, -0.5, 0, -0.5, 0.1, 0, 0.5, -0.35, 0.16, 0.2], 3)); splinter.computeVertexNormals();
const bits = new THREE.InstancedMesh(splinter, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.45, metalness: 0.2 }), BITS);
const fire = Array.from({ length: SPARKS }, () => ({ left: 0 })), junk = Array.from({ length: BITS }, () => ({ left: 0 }));
let nextFire = 0, nextBit = 0;
for (const [m, n] of [[glow, SPARKS], [bits, BITS]]) { m.frustumCulled = false; m.visible = false; m.count = n; for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(1, 1, 1)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
bits.castShadow = true;

const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _z = new THREE.Vector3(0, 0, 1), _e = new THREE.Euler(), _c = new THREE.Color(), rnd = Math.random, some = () => rnd() - 0.5;
/** Where a point of the model of a car is now, which way `n` points there, and how fast the car moves. */
function world(c, [x, y, z, nx, ny, nz]) {
  c.root.localToWorld(_p.set(x, y, z)); _n.set(nx, ny, nz).applyQuaternion(c.root.quaternion);
  const a = road(c.s).a + c.psi;
  return [sin(a) * c.u + cos(a) * c.w, -cos(a) * c.u + sin(a) * c.w];
}
/** Sparks from a point of a car that rubs along something hard. They fly with it, and off to the side. */
export function throwSparks(c, hit, n, hard = 1) {
  if (!spray.on || M.snow || c.root.position.distanceToSquared(camera.position) > 160 * 160) return;
  const [vx, vz] = world(c, hit), v = hypot(vx, vz);
  for (let i = 0; i < n; i++) {
    const o = fire[nextFire = (nextFire + 1) % SPARKS], k = 0.25 + rnd() * 0.65, wild = 1.5 + v * 0.1 + hard * 2;
    Object.assign(o, { x: _p.x + some() * 0.2, y: _p.y + some() * 0.25, z: _p.z + some() * 0.2, vx: vx * k + _n.x * rnd() * 3 + some() * wild, vy: 0.4 + rnd() * (1.6 + hard * 2.2), vz: vz * k + _n.z * rnd() * 3 + some() * wild, left: 0.2 + rnd() * 0.55, heat: 0.5 + rnd() });
    o.life = o.left;
  }
}
/** Splinters of paint, plastic and glass. */
export function throwBits(c, hit, n) {
  if (!spray.on || c.root.position.distanceToSquared(camera.position) > 120 * 120) return;
  const [vx, vz] = world(c, hit);
  for (let i = 0; i < n; i++) {
    nextBit = (nextBit + 1) % BITS;
    const o = junk[nextBit], k = 0.3 + rnd() * 0.5, kind = rnd();
    Object.assign(o, { x: _p.x + some() * 0.5, y: _p.y + some() * 0.3, z: _p.z + some() * 0.5, vx: vx * k + _n.x * rnd() * 4 + some() * 4, vy: 1.4 + rnd() * 3.4, vz: vz * k + _n.z * rnd() * 4 + some() * 4, left: 5 + rnd() * 3, a: rnd() * 6, b: rnd() * 6, spin: 6 + rnd() * 16, size: 0.04 + rnd() * rnd() * 0.17, d: c.d, s: c.s });
    bits.setColorAt(nextBit, kind < 0.45 ? _c.copy(c.paint.color).multiplyScalar(0.8) : kind < 0.85 ? _c.set('#17191c') : _c.set('#aeb9bf'));
  }
  bits.instanceColor.needsUpdate = true;
}
/** Once for every picture. */
export function moveSparks(dt) {
  let on = false;
  fire.forEach((o, i) => {
    if (o.left <= 0) { glow.setMatrixAt(i, _m.makeScale(0, 0, 0)); return; }
    on = true; o.left -= dt;
    const slow = Math.exp(-1.1 * dt);
    o.vx *= slow; o.vz *= slow; o.vy = o.vy * slow - 9.8 * dt;
    o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
    const v = hypot(o.vx, o.vy, o.vz), k = clamp(o.left / o.life, 0, 1), wide = 0.006 + 0.0011 * camera.position.distanceTo(_p.set(o.x, o.y, o.z));
    _q.setFromUnitVectors(_z, _n.set(-o.vx, -o.vy, -o.vz).divideScalar(v || 1));
    glow.setMatrixAt(i, _m.compose(_p, _q, _s.set(wide, wide, 0.04 + min(v * 0.022, 0.5) * k)));
    const heat = o.heat * k; glow.setColorAt(i, _c.setRGB(9 * heat, 4.2 * heat * k + 0.2 * heat, 1.6 * heat * k * k));
  });
  glow.visible = on;
  if (on) { glow.instanceMatrix.needsUpdate = true; glow.instanceColor.needsUpdate = true; }
  on = false;
  junk.forEach((o, i) => {
    if (o.left <= 0) { bits.setMatrixAt(i, _m.makeScale(0, 0, 0)); return; }
    on = true; o.left -= dt;
    if (!o.low || o.y < o.low + 1) {                          // the ground below it, near enough from where the car was
      const r = road(o.s), dx = o.x - r.x, dz = o.z - r.z; o.low = ground(dx * cos(r.a) + dz * sin(r.a), o.s + dx * sin(r.a) - dz * cos(r.a)) + 0.015;
    }
    const lies = o.y <= o.low && Math.abs(o.vy) < 0.8;
    if (!lies) { o.vy -= 9.8 * dt; o.a += o.spin * dt; o.b += o.spin * 0.7 * dt; }
    o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
    if (o.y < o.low) { o.y = o.low; o.vy = Math.abs(o.vy) * 0.32; o.vx *= 0.6; o.vz *= 0.6; o.spin *= 0.6; }
    if (lies) { o.vy = 0; const k = Math.exp(-6 * dt); o.vx *= k; o.vz *= k; o.a *= k; }
    const k = min(1, o.left) * o.size;
    bits.setMatrixAt(i, _m.compose(_p.set(o.x, o.y, o.z), _q.setFromEuler(_e.set(o.a, o.b, 0)), _s.set(k, k, k * 1.5)));
  });
  bits.visible = on;
  if (on) bits.instanceMatrix.needsUpdate = true;
}
