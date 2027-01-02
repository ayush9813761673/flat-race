// Snow, dust and smoke from the wheels.
import * as THREE from 'three';
import { abs, hypot, min, sin, cos, floor, sign, exp, smooth } from '../util/math.js';
import { phone } from '../env.js';
import { beside as isBeside, gravelAt, apart, BANK, M, deep, ROAD, lakeAt, icy, road } from '../maps/course.js';
import { scene, camera, light } from './renderer.js';
import { sunUniform, SUN_GLSL } from './sky.js';
import { snowUniforms } from './groundShader.js';
import { me } from '../cars/cars.js';

// Every flake is a formula: born at a fixed time where the wheel was then, thrown back and to the side,
// slowed by the air, pulled down. Three kinds: powder (clouds of fine grains), small bright flakes and lumps.
const FLAKES = phone ? 5000 : 12000, F = 12;           // numbers per flake: place 3, throw 3, born, lasts, size, strength, kind, seed
export const spray = { next: 0, time: 0, on: true, all: new Float32Array(FLAKES * F), key: new Uint16Array(FLAKES), first: new Uint32Array(1025) };
for (let i = 0; i < FLAKES; i++) spray.all[i * F + 6] = -99;
spray.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  uniforms: { uSunny: { value: 0 }, uTint: { value: new THREE.Color('#ffffff') }, uSun: sunUniform },
  // The matrix of a flake holds its numbers: place and size in the first column, strength, kind and seed in the second.
  vertexShader: /* glsl */`
    varying vec2 vUv; varying vec3 vLook, vInfo;
    void main() {
      vUv = uv; vInfo = instanceMatrix[1].xyz; vLook = instanceMatrix[0].xyz - cameraPosition;
      vec4 v = viewMatrix * vec4(instanceMatrix[0].xyz, 1.0);
      v.xy += position.xy * instanceMatrix[0].w;
      gl_Position = projectionMatrix * v;
    }`,
  fragmentShader: /* glsl */`
    ${SUN_GLSL}
    uniform float uSunny; uniform vec3 uTint; varying vec2 vUv; varying vec3 vLook, vInfo;
    float dice(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 q = vUv - 0.5; float r = length(q) * 2.0, a = vInfo.x, light = 1.0;
      if (vInfo.y < 0.5) {
        // Powder: hundreds of grains in one small cloud, each in its own cell.
        vec2 cell = vUv * 64.0 + vInfo.z * 71.0, id = floor(cell), at = vec2(dice(id), dice(id + 9.7)) * 0.5 + 0.25;
        float thick = pow(max(1.0 - r, 0.0), 1.4), wide = fwidth(cell.x);
        float grain = (1.0 - smoothstep(0.10, 0.34 + wide * 0.5, length(fract(cell) - at))) * step(1.0 - thick * 0.75, dice(id + 3.1)) * (0.35 + 0.65 * dice(id + 5.3));
        a *= mix(grain * 0.9 + thick * 0.22, thick * 0.42, smoothstep(0.3, 0.9, wide));
      } else if (vInfo.y < 1.5) a *= smoothstep(1.0, 0.3, r);
      else { a *= smoothstep(1.0, 0.85, r + 0.25 * sin(atan(q.y, q.x) * 3.0 + vInfo.z * 40.0)); light = 0.72 + 0.5 * vUv.y; }
      if (a < 0.004) discard;
      float back = pow(max(dot(normalize(vLook), uSun), 0.0), 3.0);
      gl_FragColor = vec4(mix(vec3(0.95), vec3(0.34, 0.41, 0.54) + vec3(1.25, 0.74, 0.36) * back, uSunny) * light * uTint, a);
    }`,
}), FLAKES);
spray.mesh.frustumCulled = false;
spray.mesh.count = 0;
spray.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(spray.mesh);

const _spot = new THREE.Vector3();
/** Throws the snow of one car, from every wheel. */
export function throwSnow(c, dt) {
  if (!spray.on || dt <= 0 || c.out || abs(apart(c.s, me.s)) > 160) return;
  const v = hypot(c.u, c.w), inBank = M.snow && deep && abs(c.d) + 0.95 * abs(cos(c.psi)) + 2.1 * abs(sin(c.psi)) > BANK + 0.05 && lakeAt(c.d, c.s) > 1.1;
  const wild = min(abs(c.w) / 5, 1) + min(abs(c.steer), 1) * 0.5 + (abs(c.d) > ROAD ? 1 : 0);
  const hit = inBank && !c.inBank ? 420 * min(v / 25, 1) : 0;                      // a burst when it runs into the bank
  c.inBank = inBank;
  if (v < 3) return;
  // Off the snow: dust beside the road, smoke from sliding tires, fine water in the wet city.
  const beside = !M.paved && isBeside(c.d, c.s) || gravelAt(c.d, c.s) > 0.5, much = M.snow ? 1 : beside ? 0.9 : M.fall === 'rain' ? 0.75 : c.slip > 2.4 ? min(c.slip / 7, 0.9) : M.wet ? 0.28 : M.cover ? 0.5 : 0;
  if (!much) return;
  const slick = snowUniforms.uShine.value * icy(c.d, c.s);
  c.debt = (c.debt ?? 0) + dt * min(v / 40, 1) * (420 + 800 * wild) * (1 - 0.85 * slick) * much * (phone ? 0.5 : 1) + hit;
  const a = road(c.s).a, yaw = a + c.psi, fx = sin(yaw), fz = -cos(yaw), rx = cos(yaw), rz = sin(yaw), rnd = Math.random, f = spray.all;
  for (let burst = hit; c.debt > 1; c.debt--, burst--) {
    const i = spray.next * F, w = c.wheels[burst > 0 ? (c.d > 0 ? 1 : 0) + 2 * floor(rnd() * 2) : rnd() < 0.7 ? 2 + floor(rnd() * 2) : floor(rnd() * 2)], ago = rnd() * dt;
    spray.next = (spray.next + 1) % FLAKES;
    c.root.localToWorld(_spot.set(w.d + (rnd() - 0.5) * 0.25, 0.06, -w.f + 0.25));
    const p = rnd(), kind = M.snow ? (p < 0.34 ? 0 : p < 0.95 ? 1 : 2) : beside ? (p < 0.6 ? 0 : p < 0.9 ? 1 : 2) : p < 0.9 ? 0 : 1, up = burst > 0 ? 2.2 : 1;
    const along = v * [0.35, 0.5, 0.6][kind] * rnd(), out = sign(w.d) * rnd() * (0.6 + wild) * up - c.w * 0.35 * rnd() + (rnd() - 0.5);
    f[i] = _spot.x - fx * c.u * ago; f[i + 1] = _spot.y + (kind ? 0 : 0.2); f[i + 2] = _spot.z - fz * c.u * ago;
    f[i + 3] = fx * along + rx * out; f[i + 4] = ([0.6, 1.5, 1.2][kind] + rnd() * (1.2 + 1.6 * wild) * min(v / 30, 1.3)) * up; f[i + 5] = fz * along + rz * out;
    f[i + 6] = spray.time - ago; f[i + 7] = [0.7 + rnd() * 0.7, 0.5 + rnd() * 0.5, 0.5 + rnd() * 0.3][kind];
    f[i + 8] = [0.35 + rnd() * 0.45, 0.018 + rnd() * 0.035, 0.05 + rnd() * 0.07][kind]; f[i + 9] = [0.42 + 0.25 * min(wild, 1), 0.95, 1][kind];
    f[i + 10] = kind; f[i + 11] = rnd();
  }
}
/** Steam from a broken radiator: soft clouds that rise from the front and stay behind. */
export function letSteam(c, dt) {
  if (!spray.on || dt <= 0 || c.out || c.gone || !c.root.visible || abs(apart(c.s, me.s)) > 120) return;
  c.puff = (c.puff ?? 0) + dt * (phone ? 14 : 26) * c.steam;
  const a = road(c.s).a + c.psi, f = spray.all, rnd = Math.random;
  for (; c.puff > 1; c.puff--) {
    const i = spray.next * F; spray.next = (spray.next + 1) % FLAKES;
    c.root.localToWorld(_spot.set((rnd() - 0.5) * 0.9, 0.75, -(c.spec.form?.nose ?? 2.2) + 0.5));
    f.set([_spot.x, _spot.y, _spot.z, sin(a) * c.u * 0.9 + rnd() - 0.5, 1 + rnd() * 1.2, -cos(a) * c.u * 0.9 + rnd() - 0.5, spray.time - rnd() * dt, 0.9 + rnd() * 1.1, 0.3 + rnd() * 0.3, 0.3 * c.steam + 0.1, 0, rnd()], i);
  }
}
/** Works out where every flake is now and hands them over from far to near. */
export function showSnow() {
  const { all: f, key, first, time, mesh } = spray, to = mesh.instanceMatrix.array, e = camera.matrixWorldInverse.elements;
  mesh.count = 0;
  if (!spray.on) return;
  camera.updateMatrixWorld();
  mesh.material.uniforms.uSunny.value = +light.evening;
  mesh.material.uniforms.uTint.value.set(M.fall === 'rain' ? '#b4c0cc' : M.cover ? '#ffffff' : M.spray).multiplyScalar(M.night && light.evening ? 0.3 : M.snow ? 1 : 1.25);
  const at = (n) => {                                        // place now, and how far it has come
    const i = n * F, t = time - f[i + 6], drag = f[i + 10] === 0 ? 2.6 : 0.9, slow = (1 - exp(-drag * t)) / drag;
    return [f[i] + f[i + 3] * slow, f[i + 1] + f[i + 4] * slow - [0.18, 4.4, 4.9][f[i + 10]] * t * t, f[i + 2] + f[i + 5] * slow, t / f[i + 7]];
  };
  first.fill(0);
  for (let n = 0; n < FLAKES; n++) {
    const age = time - f[n * F + 6];
    key[n] = 0;
    if (age < 0 || age > f[n * F + 7]) continue;
    const [x, y, z] = at(n), away = -(e[2] * x + e[6] * y + e[10] * z + e[14]);
    if (away < 0.8 || away > 200) continue;
    key[n] = 1023 - floor(Math.log2(away / 0.8) / 8 * 1022);       // 1 is far, 1023 is near
    first[key[n] + 1]++;
  }
  for (let k = 1; k < 1025; k++) first[k] += first[k - 1];
  for (let n = 0; n < FLAKES; n++) {
    if (!key[n]) continue;
    const j = first[key[n]]++ * 16, [x, y, z, k] = at(n), i = n * F, away = 0.8 * 2 ** ((1023 - key[n]) / 1022 * 8);
    to[j] = x; to[j + 1] = y; to[j + 2] = z; to[j + 3] = f[i + 8] * (f[i + 10] === 0 ? 1 + 2.2 * k : 1);
    to[j + 4] = f[i + 9] * smooth(0, 0.08, k) * (1 - k) * smooth(0.8, 3, away); to[j + 5] = f[i + 10]; to[j + 6] = f[i + 11];
    mesh.count++;
  }
  mesh.instanceMatrix.needsUpdate = true;
}
