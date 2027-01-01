// The shapes of trees, houses and everything else beside the road.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise, PI } from '../util/math.js';

const tint = (g, hex) => {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
};
/** One shape from [geometry, colour] pairs. */
const build = (...parts) => mergeGeometries(parts.map(([g, hex]) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return tint(g, hex); }));
export const cyl = (a, b, h, n = 6) => new THREE.CylinderGeometry(a, b, h, n), cube = (w, h, l) => new THREE.BoxGeometry(w, h, l), blob = (r, n = 1) => new THREE.IcosahedronGeometry(r, n);
/** A stem with ribs: lighter on their edges, darker between them. */
function ribbed(at, radii, ribs) {
  const line = at.map((p) => new THREE.Vector3(...p)), N = ribs * 2, pos = [], ink = [], idx = [], light = new THREE.Color('#7f9c62'), dark = new THREE.Color('#37552f'), x = new THREE.Vector3(), y = new THREE.Vector3(), way = new THREE.Vector3();
  line.forEach((p, j) => { way.copy(line[Math.min(j + 1, line.length - 1)]).sub(line[Math.max(j - 1, 0)]).normalize(); x.set(0, 0, 1).cross(way).normalize(); y.copy(way).cross(x);
    for (let i = 0; i < N; i++) { const a = i / N * 2 * PI, r = radii[j] * (i % 2 ? 0.76 : 1.06), c = i % 2 ? dark : light; pos.push(p.x + (x.x * Math.cos(a) + y.x * Math.sin(a)) * r, p.y + (x.y * Math.cos(a) + y.y * Math.sin(a)) * r, p.z + (x.z * Math.cos(a) + y.z * Math.sin(a)) * r); ink.push(c.r, c.g, c.b); if (j) { const q = j * N + i, w = j * N + (i + 1) % N; idx.push(q - N, w - N, q, w - N, w, q); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(ink, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const greens = (...list) => mergeGeometries(list);
/** A table of rock, 1 wide and 1 high: a skirt of rubble, walls that the rain has cut into pillars, and hard layers that stand out. */
function butte() {
  const N = 56, rows = [[-0.25, 1.75], [0, 1.42], [0.12, 1.16], [0.2, 1.0], [0.22, 0.95], [0.36, 0.92], [0.38, 0.97], [0.42, 0.97], [0.44, 0.88], [0.62, 0.85], [0.64, 0.9], [0.69, 0.9], [0.71, 0.8], [0.9, 0.76], [0.93, 0.8], [0.98, 0.78], [1.0, 0.7], [1.01, 0.35], [1.015, 0]], pos = [], ink = [], idx = [];
  rows.forEach(([h, r], j) => { for (let i = 0; i < N; i++) {
    const a = i / N * 2 * PI, x = Math.cos(a), z = Math.sin(a), wall = h > 0.15 && r > 0.5 ? 1 : 0.35, big = noise(x * 1.3 + 20, z * 1.3 + 20) - 0.5, pillar = Math.abs(noise(x * 5 + 40, z * 5 + 40 + h * 0.35) - 0.5) * 2, small = noise(x * 13 + 60, z * 13 + h * 7) - 0.5;
    const q = r * (1 + 0.55 * big) * (1 - wall * 0.2 * (1 - pillar) ** 2) + small * 0.06 * wall, shade = 0.78 + 0.3 * pillar;
    pos.push(x * q, h + (r < 0.5 ? 0.03 * small : 0.05 * big * (h > 0 ? 1 : 0)), z * q); ink.push(shade, shade, shade);
    if (j) { const u = j * N + i, w = j * N + (i + 1) % N; idx.push(u - N, u, w - N, w - N, u, w); }
  } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(ink, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** A round limb from one place to another. */
function limb(a, b, r0, r1, n = 5) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), way = to.clone().sub(from), g = new THREE.CylinderGeometry(r1, r0, way.length(), n, 1, false);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate(...from.add(to).multiplyScalar(0.5).toArray());
}
/** A person without arms: legs, shoes, a chest that is wider than the waist, neck, head and hair. */
function body() {
  const chest = new THREE.LatheGeometry([[0.0, 0.8], [0.155, 0.82], [0.14, 1.02], [0.185, 1.3], [0.15, 1.42], [0.05, 1.47]].map(([r, y]) => new THREE.Vector2(r, y)), 7).scale(1.12, 1, 0.68);
  return [[chest, '#ffffff'], [limb([0, 1.42, 0], [0, 1.54, 0], 0.05, 0.05), '#ff0000'], [new THREE.SphereGeometry(0.115, 7, 6).scale(0.9, 1.15, 1).translate(0, 1.62, 0), '#ff0000'], [new THREE.SphereGeometry(0.128, 7, 4, 0, 2 * PI, 0, PI * 0.52).scale(0.95, 1.1, 1.03).rotateX(0.35).translate(0, 1.64, 0.015), '#0000ff'],
    ...[-1, 1].flatMap((e) => [[limb([e * 0.085, 0.84, 0], [e * 0.1, 0.06, e * 0.03], 0.085, 0.055), '#00ff00'], [cube(0.09, 0.08, 0.24).translate(e * 0.1, 0.03, e * 0.03 - 0.05), '#2a2a2c']])];
}
/** Windows with frames and shutters on a wall of a house that is 1 wide: [side, along, height, half width, half height]. */
const windows = (list, shutter) => list.flatMap(([side, x, y, w = 0.07, h = 0.1]) => {
  const on = (bw, bh, out, dx, dy, hex) => { const g = cube(bw, bh, 0.02).translate(x + dx, y + dy, 0.5 + out); return [g.rotateY(PI / 2 * side), hex]; };
  return [on(w * 2 + 0.03, h * 2 + 0.03, 0, 0, 0, '#f4f1ea'), on(w * 2, h * 2, 0.006, 0, 0, '#26323b'), on(0.008, h * 2, 0.01, 0, 0, '#f4f1ea'), on(w * 2, 0.01, 0.01, 0, h * 0.25, '#f4f1ea'), on(w * 2 + 0.06, 0.018, 0.018, 0, -h - 0.02, '#cfc8ba'), ...(shutter ? [on(w * 0.9, h * 2 + 0.01, 0.014, -w * 1.55, 0, shutter), on(w * 0.9, h * 2 + 0.01, 0.014, w * 1.55, 0, shutter)] : [])];
});
/** A hipped roof of tiles with its eaves. */
function tiles() {
  const list = [], N = 9;
  for (let i = 0; i < N; i++) { const a = 1 - i / N, b = 1 - (i + 0.86) / N, y = 0.8 + 0.42 * i / N, r = (t) => 0.1 + 0.48 * t; const g = new THREE.CylinderGeometry(r(b) * Math.SQRT2, r(a) * Math.SQRT2, 0.42 / N * 1.25, 4, 1).rotateY(PI / 4).toNonIndexed(); g.computeVertexNormals(); list.push([g.translate(0, y + 0.03, 0), ['#b5573a', '#a84e34', '#bb6042'][i % 3]]); }
  return list;
}
const SHAPES = {
  cactus: () => greens(...[[[[0, -0.2, 0], [0, 1, 0], [0.02, 2, 0], [0, 2.85, 0], [0, 3.05, 0]], [0.23, 0.27, 0.26, 0.2, 0.05], 11], [[[0.1, 1.15, 0], [0.5, 1.2, 0.05], [0.78, 1.45, 0.08], [0.82, 2, 0.08], [0.8, 2.5, 0.08], [0.8, 2.62, 0.08]], [0.12, 0.13, 0.15, 0.15, 0.12, 0.03], 8], [[[-0.1, 1.6, 0], [-0.42, 1.66, -0.04], [-0.66, 1.88, -0.06], [-0.68, 2.3, -0.06], [-0.67, 2.5, -0.06]], [0.11, 0.12, 0.13, 0.12, 0.03], 8]].map((part) => ribbed(...part))),
  mesa: () => butte(),
  house: () => build([cube(1, 1.1, 1).translate(0, 0.25, 0), '#ffffff'], [cube(1.02, 0.12, 1.02).translate(0, -0.02, 0), '#a89f92'], [cube(1.12, 0.03, 1.12).translate(0, 0.8, 0), '#e9e2d4'], ...tiles(), [cube(0.09, 0.3, 0.09).translate(0.2, 1.12, 0.12), '#a2654c'], [cube(0.11, 0.03, 0.11).translate(0.2, 1.28, 0.12), '#6d5a50'],
    ...windows([0, 1, 2, 3].flatMap((e) => [-0.3, 0, 0.3].flatMap((x) => [[e, x, 0.58], ...(x || e % 2 ? [[e, x, 0.22]] : [])])), '#4f6b5c'),
    ...[0, 2].flatMap((e) => [[cube(0.16, 0.34, 0.03).translate(0, 0.2, 0.5).rotateY(PI / 2 * e), '#f4f1ea'], [cube(0.13, 0.32, 0.03).translate(0, 0.19, 0.505).rotateY(PI / 2 * e), '#5d3a28'], [cube(0.24, 0.02, 0.1).translate(0, 0.39, 0.54).rotateY(PI / 2 * e), '#a2654c'], [cube(0.22, 0.04, 0.1).translate(0, 0.03, 0.54).rotateY(PI / 2 * e), '#b9b2a6']])),
  rail: () => build([cube(0.05, 0.3, 4.12).translate(0, 0.62, 0), '#b9c0c6'], [cube(0.08, 0.05, 4.12).translate(0, 0.62, 0), '#8f979e'], [cube(0.1, 0.9, 0.12).translate(0.05, 0.3, 0), '#7d858c']),
  fence: () => build([cube(0.07, 0.16, 4.12).translate(0, 0.42, 0), '#9a7550'], [cube(0.07, 0.16, 4.12).translate(0, 0.78, 0), '#a98258'], [cyl(0.09, 0.1, 1.3).translate(0, 0.4, 0), '#7a5a3c']),
  parapet: () => build([cube(0.35, 0.95, 4.12).translate(0, 0.25, 0), '#efe6d4'], [cube(0.46, 0.12, 4.12).translate(0, 0.76, 0), '#dcd0b8']),
  barrier: () => build([cube(0.5, 0.35, 4.1).translate(0, 0.1, 0), '#8b9098'], [cube(0.24, 0.6, 4.1).translate(0, 0.55, 0), '#a4a9b0']),
  street: () => build([cyl(0.06, 0.1, 7).translate(0, 3.4, 0), '#3a3f48'], [cube(2, 0.09, 0.1).translate(-1, 6.85, 0), '#3a3f48']),
  // People: white is the shirt (it takes the colour of each person), pure red is skin, green the trousers, blue the hair. Each person's own tones come from the shader.
  person: () => build(...body(), ...[-1, 1].flatMap((e) => [[limb([e * 0.2, 1.38, 0], [e * 0.27, 1.1, 0.02], 0.062, 0.05), '#ffffff'], [limb([e * 0.27, 1.1, 0.02], [e * 0.23, 0.84, -0.06], 0.045, 0.035), '#ff0000']])),
  fan: () => build(...body(), ...[-1, 1].flatMap((e) => [[limb([e * 0.2, 1.38, 0], [e * 0.34, 1.62, 0], 0.062, 0.05), '#ffffff'], [limb([e * 0.34, 1.62, 0], [e * 0.3, 1.95, -0.05], 0.045, 0.04), '#ff0000']])),
  // A grandstand, 24 m long. +x points away from the road.
  stand: () => build(...Array.from({ length: 10 }, (_, i) => [cube(0.9, 1.5 + i * 0.5, 24).translate(i * 0.9, (1.5 + i * 0.5) / 2 - 0.6, 0), i % 2 ? '#8f98a3' : '#a7b0ba']),
    ...Array.from({ length: 10 }, (_, i) => [cube(0.34, 0.1, 23.4).translate(i * 0.9 + 0.2, 1.24 + i * 0.5, 0), '#2467b8']),
    [cube(0.3, 9.4, 24).translate(9.2, 3.6, 0), '#5d6670'], [cube(11, 0.25, 24.6).rotateZ(0.1).translate(4.2, 9.2, 0), '#e8ecf0'], [cube(0.35, 0.9, 24.6).translate(-1.3, 8.8, 0), '#d8382b'], [cube(0.12, 1.1, 24).translate(-0.6, 0.75, 0), '#c9d0d6'],
    ...[-11.6, -4, 4, 11.6].map((z) => [cyl(0.12, 0.14, 9.2).translate(8.6, 4, z), '#5d6670'])),
  mast: () => build([cyl(0.16, 0.34, 19, 8).translate(0, 9, 0), '#8a929b'], [cube(0.5, 2.4, 4.2).translate(0, 19, 0), '#4b525b']),
  pits: () => build([cube(8, 4.4, 60).translate(0, 1.7, 0), '#e9edf0'], [cube(9.5, 0.4, 61).translate(-0.6, 4.1, 0), '#d8382b'], [cube(6.4, 2.8, 58).translate(0.6, 5.7, 0), '#b9c6d2'], [cube(0.2, 1.8, 57).translate(-2.7, 5.8, 0), '#20303f'], [cube(8.5, 0.35, 60.5).translate(0, 7.3, 0), '#f4f6f8'],
    ...Array.from({ length: 10 }, (_, i) => [cube(0.2, 3, 4.6).translate(-4, 1.1, -27 + i * 6), i % 2 ? '#2b3540' : '#39434f'])),
  tires: () => build(...Array.from({ length: 6 }, (_, i) => [cyl(0.34, 0.34, 0.78, 10).translate(0, 0.35, (i - 2.5) * 0.69), i % 3 === 0 ? '#e9e9e9' : i % 3 === 1 ? '#1c1f24' : '#c22f25'])),
  tent: () => build([new THREE.ConeGeometry(3.1, 1.9, 4).rotateY(PI / 4).translate(0, 3.2, 0), '#ffffff'], [cube(4.3, 0.4, 4.3).translate(0, 2.2, 0), '#eeeeee'], ...[[-2, -2], [2, -2], [-2, 2], [2, 2]].map(([x, z]) => [cyl(0.05, 0.05, 2.4).translate(x, 1, z), '#888f96']), [cube(3.4, 0.9, 0.7).translate(0, 0.4, 1.4), '#6a7178']),
  flag: () => build([cyl(0.035, 0.05, 5.4).translate(0, 2.5, 0), '#d5dade'], [cube(0.03, 0.75, 1.5).translate(0, 4.7, 0.78), '#ffffff'], [cube(0.032, 0.75, 0.5).translate(0, 4.7, 1.78), '#d9d9d9']),
  balloon: () => build([blob(6, 2).scale(1, 1.12, 1), '#ffffff'], [cyl(4.4, 1.4, 4.6, 14).translate(0, -6.6, 0), '#f0d9c0'], [cyl(5.95, 5.95, 1.3, 20).translate(0, -0.4, 0), '#ffe08a'], [cube(1.5, 1.2, 1.5).translate(0, -11.4, 0), '#7a5a3c'], ...[-0.7, 0.7].map((x) => [cyl(0.03, 0.03, 2.6, 4).translate(x, -9.8, 0), '#444444'])),
  cabin: () => build([cube(6, 3, 5).translate(0, 1.1, 0), '#8a5f3e'], ...[0.35, 1.05, 1.75, 2.35].map((y) => [cube(6.1, 0.09, 5.1).translate(0, y, 0), '#6b472c']), [cube(6.8, 0.22, 3.7).rotateX(0.62).translate(0, 3.5, 1.45), '#4a3a30'], [cube(6.8, 0.22, 3.7).rotateX(-0.62).translate(0, 3.5, -1.45), '#4a3a30'],
    [cyl(2.95, 2.95, 5.6, 3).rotateX(PI / 2).rotateY(PI / 2).scale(1, 0.72, 0.78).translate(0, 2.95, 0), '#7a5236'], [cube(0.7, 1.7, 0.7).translate(1.8, 4.6, -0.9), '#77706a'], [cube(0.12, 1.9, 1).translate(-3.05, 0.6, -1.2), '#3d2a1c']),
  snowman: () => build([blob(0.62).translate(0, 0.45, 0), '#ffffff'], [blob(0.45).translate(0, 1.25, 0), '#ffffff'], [blob(0.3).translate(0, 1.85, 0), '#ffffff'], [new THREE.ConeGeometry(0.05, 0.35, 5).rotateZ(PI / 2).translate(-0.42, 1.85, 0), '#e8762c'], [cyl(0.2, 0.2, 0.3, 8).translate(0, 2.22, 0), '#22262c'], [cyl(0.34, 0.34, 0.04, 8).translate(0, 2.08, 0), '#22262c'], [cube(0.7, 0.12, 0.5).translate(0, 1.6, 0), '#c22f25']),
  lantern: () => build([cyl(0.07, 0.11, 4).translate(0, 1.8, 0), '#3b3f45'], [cube(0.42, 0.08, 0.42).translate(0, 4.35, 0), '#3b3f45'], [cube(0.3, 0.06, 0.3).translate(0, 3.8, 0), '#3b3f45'], [cube(0.9, 0.06, 0.06).translate(0, 3.5, 0), '#3b3f45']),
  pylon: () => build([cyl(0.12, 0.17, 9).translate(0, 4.2, 0), '#6b5138'], [cube(2.8, 0.14, 0.14).translate(0, 8.2, 0), '#6b5138'], [cube(2, 0.12, 0.12).translate(0, 7.4, 0), '#6b5138'], ...[-1.3, -0.5, 0.5, 1.3].map((x) => [cyl(0.05, 0.05, 0.2).translate(x, 8.35, 0), '#dfe6ea'])),
  wire: () => build(...[-1.3, 1.3].flatMap((x) => Array.from({ length: 6 }, (_, i) => { const a = (i - 3) / 6, b = (i - 2) / 6, y = (t) => 8.4 - 1.5 * (1 - 4 * t * t); return [cube(0.035, 0.035, 50 / 6 + 0.2).rotateX(-Math.atan2(y(b) - y(a), 50 / 6)).translate(x, (y(a) + y(b)) / 2, (a + b) * 25), '#22262b']; }))),
  board: () => build([cube(0.25, 3.4, 8).translate(0, 4.4, 0), '#ffffff'], [cube(0.3, 0.5, 8.05).translate(0, 3.3, 0), '#2b3540'], [cyl(0.12, 0.12, 5).translate(0.2, 1.6, -3), '#555c64'], [cyl(0.12, 0.12, 5).translate(0.2, 1.6, 3), '#555c64']),
  adobe: () => build([cube(8, 3.4, 7).translate(0, 1.2, 0), '#ffffff'], [cube(5, 2.4, 5).translate(1, 4, 0.6), '#f2e6d8'], [cube(8.3, 0.4, 7.3).translate(0, 2.95, 0), '#e6d3bf'], [cube(0.1, 2.1, 1.1).translate(-4.02, 0.6, 1), '#4f6f78'], [cube(0.1, 0.9, 1.2).translate(-4.02, 1.5, -1.6), '#26323a'], ...[-2.4, -0.8, 0.8, 2.4].map((z) => [cyl(0.09, 0.09, 0.9).rotateZ(PI / 2).translate(-4.2, 2.5, z), '#6b4a30'])),
  gas: () => build([cube(6, 3.2, 10).translate(6, 1.2, 0), '#f1ece2'], [cube(6.4, 0.5, 10.4).translate(6, 2.9, 0), '#d8382b'], [cube(0.1, 1.8, 6).translate(2.98, 1.3, 0), '#26323a'], [cube(7, 0.45, 12).translate(-2, 5, 0), '#ffffff'], [cube(7.1, 0.2, 12.1).translate(-2, 4.8, 0), '#d8382b'], ...[-4, 4].map((z) => [cyl(0.16, 0.16, 5.4).translate(-2, 2.2, z), '#c9cdd1']), ...[-2.2, 2.2].map((z) => [cube(0.7, 1.6, 1).translate(-2, 0.6, z), '#d8382b'])),
  tank: () => build([cyl(2.3, 2.3, 3.4, 14).translate(0, 10, 0), '#a9b3ba'], [new THREE.ConeGeometry(2.6, 1.3, 14).translate(0, 12.3, 0), '#8b4a35'], ...[[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]].map(([x, z]) => [cyl(0.12, 0.16, 9.4).translate(x, 4, z), '#6c757c']), [cube(3.2, 0.12, 0.12).translate(0, 5, 1.5), '#6c757c'], [cube(3.2, 0.12, 0.12).translate(0, 5, -1.5), '#6c757c']),
  parasol: () => build([cyl(0.04, 0.04, 2.6).translate(0, 1.1, 0), '#e8e2d2'], [new THREE.ConeGeometry(1.5, 0.6, 10).translate(0, 2.4, 0), '#ffffff'], [cube(0.65, 0.12, 1.9).translate(1.1, 0.3, 0), '#f5efe0'], [cube(0.65, 0.7, 0.1).rotateX(0.5).translate(1.1, 0.6, 0.95), '#f5efe0']),
  boat: () => build([new THREE.ConeGeometry(1.1, 7, 4).rotateY(PI / 4).rotateX(PI / 2).scale(1, 0.55, 1).translate(0, 0.35, -1), '#ffffff'], [cube(1.5, 0.75, 3.4).translate(0, 0.35, 2.2), '#ffffff'], [cyl(0.05, 0.07, 9).translate(0, 5, 0), '#c9b28a'],
    ...[1, -1].map((e) => { const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(e > 0 ? [0.05, 9, 0.1, 0.05, 1.3, 0.1, 0.25, 1.3, 3.6] : [-0.0, 9, 0.1, 0.2, 1.3, 3.6, 0, 1.3, 0.1], 3)); s.computeVertexNormals(); return [s, '#fdf6e6']; })),
  lighthouse: () => build([cyl(1.9, 2.8, 15, 14).translate(0, 6.5, 0), '#ffffff'], [cyl(2.45, 2.62, 3, 14).translate(0, 3.5, 0), '#d8382b'], [cyl(2.1, 2.27, 3, 14).translate(0, 9.6, 0), '#d8382b'], [cyl(2.5, 2.5, 0.4, 14).translate(0, 14.2, 0), '#3b4249'], [cyl(1.2, 1.2, 1.9, 10).translate(0, 15.3, 0), '#ffe9a8'], [new THREE.ConeGeometry(1.7, 1.3, 14).translate(0, 16.9, 0), '#d8382b']),
  parked: () => build([cube(1.8, 0.62, 4.3).translate(0, 0.62, 0), '#ffffff'], [cube(1.55, 0.55, 2.2).translate(0, 1.18, 0.15), '#1c242c'], [cube(1.5, 0.08, 1.9).translate(0, 1.47, 0.15), '#ffffff'], ...[[-0.8, -1.35], [0.8, -1.35], [-0.8, 1.35], [0.8, 1.35]].map(([x, z]) => [cyl(0.33, 0.33, 0.22, 12).rotateZ(PI / 2).translate(x, 0.33, z), '#14171b'])),
  bin: () => build([cube(0.6, 0.9, 0.6).translate(0, 0.4, 0), '#3f5a4c'], [cube(0.66, 0.1, 0.66).translate(0, 0.88, 0), '#2d3f36']),
  signal: () => build([cyl(0.07, 0.09, 5.4).translate(0, 2.6, 0), '#2f343b'], [cube(3.4, 0.09, 0.09).translate(-1.6, 5.2, 0), '#2f343b'], [cube(0.3, 0.95, 0.3).translate(-3.1, 4.9, 0), '#1b1e22']),
  hay: () => build([cyl(0.75, 0.75, 1.3, 12).rotateZ(PI / 2).translate(0, 0.6, 0), '#d6b45c'], [cyl(0.5, 0.5, 1.33, 12).rotateZ(PI / 2).translate(0, 0.6, 0), '#c29e48']),
  chapel: () => build([cube(6, 5, 10).translate(0, 2, 0), '#ffffff'], [cyl(4.6, 4.6, 10.4, 3).rotateX(PI / 2).scale(1, 0.62, 1).translate(0, 5.6, 0), '#6b4636'], [cube(3, 11, 3).translate(0, 5, -5.6), '#f3eee4'], [new THREE.ConeGeometry(2.5, 5, 4).rotateY(PI / 4).translate(0, 13, -5.6), '#5a4a48']),
  // The high pass: houses of stone with a flat roof and painted windows, walls without mortar, thin poles.
  stonehouse: () => build([cube(7, 5.4, 8).translate(0, 2.1, 0), '#ffffff'], [cube(7.7, 0.35, 8.7).translate(0, 4.95, 0), '#6b4a34'], [cube(7.2, 0.35, 8.2).translate(0, 5.25, 0), '#a89a86'], [cube(7.05, 0.5, 8.05).translate(0, 2.35, 0), '#8f3b2e'], [cube(0.12, 2, 1.2).translate(-3.5, 0.6, 0), '#5a3424'],
    ...[-2.4, 0, 2.4].flatMap((z) => [[cube(0.12, 1.25, 1.1).translate(-3.48, 3.5, z), '#2c5f8a'], [cube(0.14, 0.85, 0.75).translate(-3.49, 3.5, z), '#20282e']]), ...[-2.5, 2.5].map((z) => [cube(0.14, 0.9, 0.9).translate(-3.48, 1.2, z), '#2c5f8a']), ...Array.from({ length: 9 }, (_, i) => [cube(0.7, 0.5, 0.5).translate(-3.3, 5.6, -3.7 + i * 0.92), i % 2 ? '#8a6a48' : '#77583a'])),
  drywall: () => build(...Array.from({ length: 14 }, (_, i) => [blob(0.3, 0).scale(1, 0.62, 1.25).rotateY(i * 1.7).translate((i % 3 - 1) * 0.05, 0.12 + (i % 2) * 0.33, -2 + (i >> 1) * 0.62 + (i % 2) * 0.3), ['#8d877e', '#7a756d', '#a09a90'][i % 3]]), [cube(0.34, 0.5, 4.1).translate(0, 0.15, 0), '#6f6a62']),
  pole: () => cyl(0.05, 0.08, 9.2).translate(0, 3.6, 0),
  // The dock: a container of 12 m, and a crane on four legs.
  container: () => build([cube(2.4, 2.55, 12).translate(0, 1.28, 0), '#ffffff'], ...Array.from({ length: 10 }, (_, i) => [cube(2.5, 2.2, 0.6).translate(0, 1.28, -5.4 + i * 1.2), '#e6e6e6']), ...[-1.27, 1.27].flatMap((y) => [-1.2, 1.2].map((x) => [cube(0.14, 0.14, 12.05).translate(x, 1.28 + y, 0), '#c8c8c8']))),
  crane: () => build(...[[-7, -8], [7, -8], [-7, 8], [7, 8]].map(([x, z]) => [cube(1, 30, 1).translate(x, 14, z), '#ffffff']), [cube(15, 1.2, 1).translate(0, 12, -8), '#f0f0f0'], [cube(15, 1.2, 1).translate(0, 12, 8), '#f0f0f0'], [cube(60, 1.6, 2).translate(12, 30, 0), '#ffffff'], [cube(2, 1.6, 17).translate(-7, 29, 0), '#f0f0f0'], [cube(2, 1.6, 17).translate(7, 29, 0), '#f0f0f0'], [cube(0.8, 14, 0.8).translate(-1, 37, 0), '#ffffff'],
    [cube(34, 0.35, 0.35).rotateZ(-0.36).translate(15, 37.5, 0), '#d8d8d8'], [cube(3, 2.4, 3).translate(16, 28, 0), '#3b4249'], [cube(0.15, 10, 0.15).translate(28, 25, 0), '#22262b'], [cube(2.4, 2.5, 12).rotateY(PI / 2).translate(28, 18.6, 0), '#2f6d9c']),
  // The festival. +x of the stage points away from its crowd.
  stage: () => build([cube(12, 1.4, 26).translate(0, 0.7, 0), '#23272e'], [cube(0.5, 11, 27).translate(6, 6.5, 0), '#15181d'], [cube(14.5, 0.5, 29).translate(-0.4, 12.4, 0), '#2c323a'], [cube(0.5, 0.7, 29).translate(-7.2, 11.8, 0), '#8f98a3'],
    ...[-14, 14].flatMap((z) => [-7, 6.4].map((x) => [cube(0.6, 12.4, 0.6).translate(x, 6.2, z), '#8f98a3'])), ...[-16.6, 16.6].flatMap((z) => [0, 1, 2, 3].map((i) => [cube(2.2, 1.9, 2.8).rotateZ(0.05 * i).translate(-5.5 + i * 0.1, 1.2 + i * 1.95, z), i % 2 ? '#1a1d22' : '#22262c'])),
    [cube(1.6, 1.3, 4.6).translate(0.5, 2, 0), '#3b424c'], ...[-9, 9].map((z) => [cube(3, 0.9, 4).translate(2, 1.85, z), '#30363f']), [cube(0.3, 1.1, 40).translate(-10, 0.55, 0), '#9aa2ab']),
  wheelring: () => build([new THREE.TorusGeometry(20, 0.28, 6, 48), '#ffffff'], [new THREE.TorusGeometry(20, 0.28, 6, 48).translate(0, 0, 2.4), '#ffffff'], [new THREE.TorusGeometry(9, 0.16, 5, 32).translate(0, 0, 1.2), '#dfe5ea'], [cyl(1.1, 1.1, 3.6, 12).rotateX(PI / 2).translate(0, 0, 1.2), '#d8382b'],
    ...Array.from({ length: 16 }, (_, i) => [cube(20, 0.16, 0.16).translate(10, 0, i % 2 ? 0 : 2.4).rotateZ(i / 16 * 2 * PI), '#e4e9ed']), ...Array.from({ length: 16 }, (_, i) => [blob(1.35, 1).translate(20.9 * Math.cos(i / 16 * 2 * PI), 20.9 * Math.sin(i / 16 * 2 * PI), 1.2), ['#d8382b', '#f0b323', '#2467b8', '#2f8f5b'][i % 4]])),
  wheelfoot: () => build(...[-1.6, 4].flatMap((z) => [-1, 1].map((e) => [cube(0.7, 25.5, 0.5).translate(0, -12.6, 0).rotateZ(e * 0.42).translate(0, 23.4, z), '#c9d0d6'])), [cube(26, 0.8, 9).translate(0, 0.1, 1.2), '#5d6670'], [cube(4, 2.6, 3).translate(-9, 1.5, 6), '#d8382b']),
  stall: () => build([cube(3, 1.1, 5).translate(0, 0.55, 0), '#ffffff'], [cube(3.4, 0.18, 5.6).rotateZ(-0.12).translate(-0.2, 2.9, 0), '#ffffff'], [cube(0.12, 2.8, 5).translate(1.45, 1.4, 0), '#e6e0d2'], ...[-2.4, 2.4].map((z) => [cyl(0.05, 0.05, 2.8).translate(-1.4, 1.4, z), '#5d6670'])),
  rampside: () => build([cube(0.35, 1, 1).translate(0, 0.5, 0), '#ffffff']),
  gravel: () => blob(1),
  tower: () => cube(1, 1, 1).translate(0, 0.5, 0),
  stone: () => blob(1),
  lump: () => { const g = blob(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.72 + 0.56 * noise(p.getX(i) * 2.1 + 9, p.getZ(i) * 2.1 + p.getY(i) * 1.7 + 9); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; },
  stick: () => cyl(0.035, 0.045, 1.7),
};
const shapes = {};
export const shape = (name) => shapes[name] ??= SHAPES[name]();
