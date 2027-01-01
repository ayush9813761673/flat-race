// The shape of the closed cars. One well made model (assets/car.glb, see CREDITS.md) is stretched into fifteen:
// every car has its own wheelbase, length, height, belt line and place of the cabin.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { exp } from '../util/math.js';

// Where things are in the model, in metres, looking along -z: nose, front wheel, windscreen, middle, rear window, rear wheel, tail.
const RIDE = 0.09, HUB = 0.384, BELT = 0.84, ROOF = 1.15, NOSE = -2.42, WHEEL = 1.486, TAIL = 1.94, WIDE = 1.12, ARCH = 0.44;
export const NAMES = ['paint', 'second', 'roof', 'glass', 'dark', 'headlight', 'taillight', 'signal', 'mirror', 'seats', 'cabin'];
export const WHEEL_NAMES = ['wheel_rim', 'wheel_tire', 'wheel_disc', 'wheel_pad'];

const parts = {};
/** Fetches the model. The game waits for it: it is small. */
async function load(tries = 2) {
  try {
    const { scene } = await new GLTFLoader().loadAsync(new URL('../../assets/car.glb', import.meta.url).href);
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const { position: P, normal: N } = o.geometry.attributes, n = P.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), v = new THREE.Vector3();
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); p.set([-v.x, v.y, -v.z], i * 3);          // it looks along +z, our cars along -z
        v.fromBufferAttribute(N, i).normalize(); if (v.lengthSq() < 0.5) v.set(0, 1, 0);       // a few points of the model have no direction
        q.set([-v.x, v.y, -v.z], i * 3);
      }
      parts[o.name] = { p, q, index: o.geometry.index };
    });
  } catch (e) { if (tries > 1) return load(tries - 1); throw e; }
}
await load();
/** The wheel of the model was saved while it steered. This turns it straight: the way in which the tire is narrowest. */
{
  const P = parts.wheel_tire_near.p, turned = (a, b) => { const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); return (x, y, z) => { const x1 = x * ca + z * sa, z1 = z * ca - x * sa; return [x1 * cb - y * sb, x1 * sb + y * cb, z1]; }; };
  let best = [9, 0, 0];
  for (const [from, step] of [[0.6, 0.05], [0.05, 0.005], [0.005, 0.0005]]) {
    const [, a0, b0] = best;
    for (let a = a0 - from; a <= a0 + from; a += step) for (let b = b0 - Math.min(from, 0.1); b <= b0 + Math.min(from, 0.1); b += step) {
      const t = turned(a, b); let low = 9, high = -9;
      for (let i = 0; i < P.length; i += 9) { const x = t(P[i], P[i + 1], P[i + 2])[0]; low = Math.min(low, x); high = Math.max(high, x); }
      if (high - low < best[0] - 1e-6) best = [high - low, a, b];
    }
  }
  const t = turned(best[1], best[2]);
  let low = 9, high = -9; for (let i = 0; i < P.length; i += 3) { const x = t(P[i], P[i + 1], P[i + 2])[0]; low = Math.min(low, x); high = Math.max(high, x); }
  for (const name in parts) if (name.startsWith('wheel_')) for (const list of [parts[name].p, parts[name].q]) for (let i = 0; i < list.length; i += 3) { const v = t(list[i], list[i + 1], list[i + 2]); if (list === parts[name].p) v[0] -= (low + high) / 2; list.set(v, i); }
}

/** A smooth curve through points that never swings past them. */
function curve(points) {
  const n = points.length, x = points.map((p) => p[0]), y = points.map((p) => p[1]), h = [], s = [], m = [];
  for (let i = 0; i < n - 1; i++) { h.push(x[i + 1] - x[i]); s.push((y[i + 1] - y[i]) / h[i]); }
  m.push(s[0]);
  for (let i = 1; i < n - 1; i++) m.push(s[i - 1] * s[i] <= 0 ? 0 : 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / s[i - 1] + (h[i] + 2 * h[i - 1]) / s[i]));
  m.push(s[n - 2]);
  return (v) => {
    if (v <= x[0]) return y[0] + (v - x[0]) * m[0];
    if (v >= x[n - 1]) return y[n - 1] + (v - x[n - 1]) * m[n - 1];
    let i = 0;
    while (v > x[i + 1]) i++;
    const t = (v - x[i]) / h[i], u = 1 - t;
    return y[i] * (1 + 2 * t) * u * u + m[i] * h[i] * t * u * u + y[i + 1] * t * t * (3 - 2 * t) - m[i + 1] * h[i] * t * t * u;
  };
}
// Which two axes say where one looks, and along which one, from which end.
const TOP = [0, 2, 1, 1], FRONT = [0, 1, 2, -1], BACK = [0, 1, 2, 1], SIDE = [1, 2, 0, 1];
/** The outermost point of these surfaces along axis `w`, for any place (u, v). Triangles are sorted into squares first, so that asking is quick. */
function outside(skins, u, v, w, sign) {
  const CELL = 0.05, cells = new Map(), key = (i, j) => i * 4096 + j, of = (x) => Math.floor(x / CELL) + 2048;
  for (const g of skins) {
    const p = g.attributes.position.array, ix = g.index?.array, n = ix ? ix.length : p.length / 3;
    for (let t = 0; t < n; t += 3) {
      const [a, b, c] = [0, 1, 2].map((q) => 3 * (ix ? ix[t + q] : t + q)), T = [p[a + u], p[a + v], p[a + w], p[b + u], p[b + v], p[b + w], p[c + u], p[c + v], p[c + w]];
      for (let i = of(Math.min(T[0], T[3], T[6])); i <= of(Math.max(T[0], T[3], T[6])); i++) for (let j = of(Math.min(T[1], T[4], T[7])); j <= of(Math.max(T[1], T[4], T[7])); j++) { const at = key(i, j), list = cells.get(at); if (list) list.push(T); else cells.set(at, [T]); }
    }
  }
  return (x, y) => {
    let best;
    for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of cells.get(key(of(x), of(y))) ?? []) {
      const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (!d) continue;
      const l = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, m = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d;
      if (l < 0 || m < 0 || l + m > 1) continue;
      const z = l * az + m * bz + (1 - l - m) * cz;
      if (best === undefined || (z - best) * sign > 0) best = z;
    }
    return best;
  };
}
const made = {};
/** The parts of one car: { near: { paint, second, ... }, far, warp }. */
export function shapeOf(k) {
  if (made[k.id]) return made[k.id];
  const f = k.form, round = k.tire / 0.38, a = ARCH * round;
  const Z = curve([[NOSE, -f.nose], [-WHEEL - ARCH, -k.axle - a], [-WHEEL, -k.axle], [-WHEEL + ARCH, -k.axle + a], [-0.1, -0.1 + f.cabin], [WHEEL - ARCH, k.axle - a], [WHEEL, k.axle], [WHEEL + 0.25, k.axle + 0.25 * round], [TAIL, f.tail]]);
  const Y = curve([[RIDE, f.ride], [HUB, k.tire], [HUB + ARCH * 0.9, k.tire + a * 0.9 + f.belt * 0.35], [BELT + 0.07, k.tire + a * 0.9 + f.belt], [ROOF, f.roof]]), wide = k.wide / 2 / WIDE;
  const hump = (z, at, w) => exp(-(((z - at) / w) ** 2));
  const warp = (x, y, z) => {
    const high = Math.max(0, (y - 0.55) / 0.35), up = Math.min(high, 1.3);
    // hips: wider over the rear wheels. waist: slimmer at the doors. lean: how far the roof moves back (or forwards, if negative).
    const roof = Math.max(0, y - BELT) / (ROOF - BELT), side = 1 + (f.hips ?? 0) * hump(z, 1.5, 0.7) - (f.waist ?? 0) * hump(z, 0, 0.75);
    return [x * wide * side * (1 + (f.top ?? 0) * roof), Y(y) + up * ((f.bonnet ?? 0) * hump(z, -1.75, 0.85) + (f.rear ?? 0) * hump(z, 1.9, 0.7)), Z(z) + (f.lean ?? 0) * roof];
  };
  const make = (name) => {
    const { p, q, index } = parts[name], n = p.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), e = 0.002;
    for (let i = 0; i < n; i++) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], o = warp(x, y, z), dx = warp(x + e, y, z), dy = warp(x, y + e, z), dz = warp(x, y, z + e);
      P.set(o, i * 3);
      // The normal turns with the surface: cross products of the three stretched axes.
      const [A, B, C] = [dx, dy, dz].map((d) => [d[0] - o[0], d[1] - o[1], d[2] - o[2]]), c = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], [r, s, t] = [c(B, C), c(C, A), c(A, B)];
      const m = [0, 1, 2].map((j) => r[j] * q[i * 3] + s[j] * q[i * 3 + 1] + t[j] * q[i * 3 + 2]), l = Math.hypot(...m) || 1;
      N.set([m[0] / l, m[1] / l, m[2] / l], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(index);
    return g;
  };
  const set = (size) => Object.fromEntries(NAMES.map((name) => [name, make(`${name}_${size}`)]));
  const near = set('near'), far = set('far'), warpAt = (x, y, z) => new THREE.Vector3(...warp(x, y, z));
  /** Height of the car above a point, to put things on it. And how far its nose, tail and side reach. */
  const skins = ['paint', 'second', 'roof', 'glass'].map((n) => near[n]), look = {}, at = (to, ...p) => (look[to] ??= outside(skins, ...to))(...p);
  const top = (x, z) => at(TOP, x + 0.0031, z + 0.0017) ?? k.tire;
  // Past the edge of the car, or where it has an opening: the nearest place further in, or else further up, that is still on it.
  const inward = (to, x, y, other) => { for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) { const v = at(to, x * 0.94 ** i + 0.0031, y + j * 0.025 + 0.0017); if (v !== undefined) return v; } return other; };
  const nose = (x, y) => inward(FRONT, x, y, -f.nose), tail = (x, y) => inward(BACK, x, y, f.tail), side = (y, z) => at(SIDE, y, z) ?? k.wide / 2;
  return made[k.id] = { near, far, warp: warpAt, top, nose, tail, side };
}
const wheels = {};
/** The parts of a wheel of this size. Its outer side looks along +x. */
export function wheelOf(k, size) {
  const key = `${k.tire}:${k.tw}:${size}`;
  if (wheels[key]) return wheels[key];
  const r = k.tire / 0.38, w = k.tw / 0.28, out = {};
  for (const name of WHEEL_NAMES) {
    const part = parts[`${name}_${size}`];
    if (!part) continue;
    const g = new THREE.BufferGeometry(), P = part.p.slice(), N = part.q.slice();
    for (let i = 0; i < P.length; i += 3) { P[i] *= -w; P[i + 1] *= r; P[i + 2] *= -r; N[i] *= -1; N[i + 2] *= -1; }     // the model's left wheel, back as it was
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(part.index);
    out[name.slice(6)] = g;
  }
  return wheels[key] = out;
}
