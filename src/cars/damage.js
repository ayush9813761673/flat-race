// Shows what crashes did to a car: dents in the metal, scratches down to the primer, cracked glass.
// The body of a car is shared by all cars of its kind, so a car gets copies of its own with the first dent, and gives them back when it is repaired.
import * as THREE from 'three';
import { addDent, bend, frontHurt } from '../physics/dents.js';

const e = 0.012;
/** Every mesh of the body that can be dented, with how high its group sits. */
function pieces(c) {
  const list = [], walk = (o, up, back) => {
    if (o === c.inside || o === c.flame || o === c.lamps) return;
    if (o.isMesh && !o.userData.stays) list.push([o, up, back]);
    for (const k of o.children) if (k === c.wing.lift) walk(k, c.wing.y, k.position.z); else walk(k, up, back);
  };
  walk(c.body, 0, 0);
  return list;
}
/** The point of the paint nearest to where the hit came from: the real car is rounder than the box the physics uses. */
function onSkin(c, hit) {
  const at = [hit[0], hit[1], hit[2]];
  let best = 1e9;
  for (const [o, up, back] of pieces(c)) {
    if (o.material !== c.paint) continue;
    const p = (o.userData.whole ?? o.geometry).attributes.position.array;
    for (let i = 0; i < p.length; i += 9) { const d = (p[i] - hit[0]) ** 2 + (p[i + 1] + up - hit[1]) ** 2 + (p[i + 2] + back - hit[2]) ** 2; if (d < best) { best = d; at[0] = p[i]; at[1] = p[i + 1] + up; at[2] = p[i + 2] + back; } }
  }
  return [...at, ...hit.slice(3)];
}
/** Bends one geometry. `whole` is how it was made, `g` the copy that is shown. */
function shape(whole, g, dents, wheels, up, back) {
  const P = whole.attributes.position.array, N = whole.attributes.normal.array, p = g.attributes.position.array, n = g.attributes.normal.array, h = g.attributes.hurt.array;
  p.set(P); n.set(N); h.fill(0);
  for (let i = 0, k = 0; i < P.length; i += 3, k++) {
    const x = P[i], y = P[i + 1] + up, z = P[i + 2] + back;
    let o = null;
    for (const d of dents) if (Math.abs(d.x - x) < d.wide && Math.abs(d.y - y) < d.wide && Math.abs(d.z - z) < d.wide) { o = d; break; }
    if (!o) continue;
    const [ax, ay, az, hurt] = bend(dents, x, y, z, wheels);
    if (!hurt) continue;
    p[i] += ax; p[i + 1] += ay; p[i + 2] += az; h[k] = hurt;
    // Two steps along the surface, both bent too: together they say where it looks now.
    const nx = N[i], ny = N[i + 1], nz = N[i + 2], q = Math.abs(ny) < 0.8, l = Math.hypot(...(q ? [nz, nx] : [nz, ny])) || 1, s = q ? [nz / l, 0, -nx / l] : [0, nz / l, -ny / l], t = [ny * s[2] - nz * s[1], nz * s[0] - nx * s[2], nx * s[1] - ny * s[0]];
    const step = (v) => { const b = bend(dents, x + v[0] * e, y + v[1] * e, z + v[2] * e, wheels); return [v[0] * e + b[0] - ax, v[1] * e + b[1] - ay, v[2] * e + b[2] - az]; }, S = step(s), T = step(t);
    const mx = S[1] * T[2] - S[2] * T[1], my = S[2] * T[0] - S[0] * T[2], mz = S[0] * T[1] - S[1] * T[0], side = mx * nx + my * ny + mz * nz < 0 ? -1 : 1, m = Math.hypot(mx, my, mz) * side || 1;
    n[i] = mx / m; n[i + 1] = my / m; n[i + 2] = mz / m;
  }
  for (const a of ['position', 'normal', 'hurt']) g.attributes[a].needsUpdate = true;
}
/** Draws the car with its dents. */
function press(c) {
  const copies = new Map(), wheels = { axle: c.spec.axle, tire: c.spec.tire };
  for (const [o, up, back] of pieces(c)) {
    const whole = o.userData.whole ?? o.geometry;
    if (!copies.has(whole)) {
      let g = o.userData.whole ? o.geometry : null;
      if (!g) {
        g = new THREE.BufferGeometry(); g.setIndex(whole.index);
        for (const a in whole.attributes) g.setAttribute(a, a === 'position' || a === 'normal' ? whole.attributes[a].clone() : whole.attributes[a]);
        g.setAttribute('hurt', new THREE.BufferAttribute(new Float32Array(whole.attributes.position.count), 1));
        whole.computeBoundingSphere(); g.boundingSphere = whole.boundingSphere.clone();
      }
      shape(whole, g, c.dents, wheels, up, back);
      copies.set(whole, g);
    }
    if (o.userData.shared) o.userData = { ...o.userData };      // doors share these notes with the part they are cut from
    o.userData.whole = whole; o.geometry = copies.get(whole);
  }
}
/** As good as new. */
export function repair(c) {
  c.hits = []; clean(c);
}
function clean(c) {
  c.dents = []; c.shownHits = 0; c.steam = 0;
  if (!c.body) return;
  const gone = new Set();
  for (const [o] of pieces(c)) if (o.userData.whole) { gone.add(o.geometry); o.geometry = o.userData.whole; o.userData.whole = null; }
  for (const g of gone) { g.setIndex(null); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'hurt'].includes(a)) g.deleteAttribute(a); g.dispose(); }      // the rest still belongs to the whole one
}
/** A hit [x, y, z, nx, ny, nz, v] on the body. `row` is the picture of the film in which it happened. */
export function hurt(c, hit, row = 0) {
  if (c.hits.length >= 120) return;
  const at = onSkin(c, hit);
  c.hits.push({ row, at }); c.shownHits = c.hits.length;
  addDent(c.dents, at); c.steam = frontHurt(c.dents);
  press(c);
  return at;
}
/** For the replay: the car as it was at this row of the film. Returns the hit that has just happened, if there is one. */
export function wear(c, row) {
  let n = 0;
  while (n < c.hits.length && c.hits[n].row <= row) n++;
  if (n === c.shownHits) return null;
  const fresh = n > c.shownHits ? c.hits[n - 1].at : null;
  if (!n) { clean(c); return null; }
  c.dents = []; for (const h of c.hits.slice(0, n)) addDent(c.dents, h.at);
  c.shownHits = n; c.steam = frontHurt(c.dents); press(c);
  return fresh;
}
