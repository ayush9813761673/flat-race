// Small helpers to build parts of cars.
import * as THREE from 'three';
import { PI, abs, cos, sign, sin } from '../util/math.js';

export const box = (w, h, l) => new THREE.BoxGeometry(w, h, l);
export const tube = (r, l, n = 14, r2 = r) => new THREE.CylinderGeometry(r, r2, l, n).rotateX(PI / 2);       // along z
export const both = (f) => { f(-1); f(1); };
/** A smooth body through sections [z, x, y, half width, half height, square] from front to back. square: 2 is an ellipse, 4 almost a box. */
export function loft(sections, around = 28, steps = 5) {
  const curve = (j) => new THREE.CatmullRomCurve3(sections.map((s) => new THREE.Vector3(s[0], s[j] ?? 2.4, 0)), false, 'centripetal'), lines = [1, 2, 3, 4, 5].map(curve), n = (sections.length - 1) * steps, pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, [x, y, w, h, p] = lines.map((c) => c.getPoint(t).y), z = lines[0].getPoint(t).x;
    for (let k = 0; k < around; k++) { const a = k / around * 2 * PI, c = cos(a), s = sin(a); pos.push(x + sign(c) * abs(c) ** (2 / p) * w, y + sign(s) * abs(s) ** (2 / p) * h, z); }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < around; k++) { const a = i * around + k, b = i * around + (k + 1) % around; idx.push(a, b, a + around, b, b + around, a + around); }
  for (const [at, turn] of [[0, 1], [n * around, 0]]) for (let k = 1; k < around - 1; k++) idx.push(at, at + k + turn, at + k + 1 - turn);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** A wing: a curved blade, `wide` across x. deep: from front to back, tilt: how much it leans into the air. */
export function blade(wide, deep, tilt = 0.15, bend = 0.06, thick = 0.022) {
  const s = new THREE.Shape(), n = 10, y = (t) => -bend * 4 * t * (1 - t) + t * deep * tilt;
  for (let i = 0; i <= n; i++) { const t = i / n; s[i ? 'lineTo' : 'moveTo'](t * deep - deep / 2, y(t) + thick * (1 - t)); }
  for (let i = n; i >= 0; i--) { const t = i / n; s.lineTo(t * deep - deep / 2, y(t) - thick * 0.4 * (1 - t)); }
  return new THREE.ExtrudeGeometry(s, { depth: wide, bevelEnabled: false }).translate(0, 0, -wide / 2).rotateY(-PI / 2);
}
/** A round bar from one point to another. */
export function bar(a, b, r = 0.014) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r, r, from.distanceTo(to), 8);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}
