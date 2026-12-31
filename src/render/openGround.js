// The ground of an open map: land in tiles, finer near the car, with the roads laid over it.
import * as THREE from 'three';
import { clamp, cos, floor, hypot, max, min, PI, sin, smooth } from '../util/math.js';
import { phone } from '../env.js';
import { lines, ROAD } from '../maps/course.js';
import { EDGE, PLAZAS } from '../maps/festival.js';
import { awayAt, land, landAt } from '../maps/land.js';
import { mat } from './materials.js';

const TILE = 200, STEPS = phone ? [4, 10, 20] : [2, 5, 10, 20], AWAY = phone ? [110, 320] : [110, 320, 620];
/** The land dips under the roads, so that it never shows through them. A coarse tile dips more. */
const low = (x, z, step) => landAt(x, z) - (step <= 2 ? 0.16 * smooth(ROAD + 0.3, ROAD - 0.8, awayAt(x, z)) : min(0.12 + step * 0.05, 0.9) * smooth(ROAD + step * 0.9, ROAD + step * 0.3, awayAt(x, z)));
const slope = (x, z, out, i) => { const nx = landAt(x - 2, z) - landAt(x + 2, z), nz = landAt(x, z - 2) - landAt(x, z + 2), l = 1 / hypot(nx, 4, nz); out[i] = nx * l; out[i + 1] = 4 * l; out[i + 2] = nz * l; };

/** What every tile of one fineness shares: its triangles, and that nothing in it is a road. */
const shared = STEPS.map((step) => {
  const n = TILE / step + 1, count = n * n + 4 * n, idx = [], ds = new Float32Array(count * 2), dir = new Int16Array(count * 4);
  for (let i = 0; i < count; i++) { ds[i * 2] = 99; dir[i * 4] = 32767; }
  const two = (a, b, c, d) => idx.push(a, c, b, b, c, d);
  for (let j = 0; j < n - 1; j++) for (let k = 0; k < n - 1; k++) two(j * n + k, j * n + k + 1, (j + 1) * n + k, (j + 1) * n + k + 1);
  // A skirt hides the gap to a neighbour that is coarser.
  const e = n * n;
  for (let k = 0; k < n - 1; k++) { two(e + k, e + k + 1, k, k + 1); two((n - 1) * n + k, (n - 1) * n + k + 1, e + n + k, e + n + k + 1); two(e + 2 * n + k, k * n, e + 2 * n + k + 1, (k + 1) * n); two(k * n + n - 1, e + 3 * n + k, (k + 1) * n + n - 1, e + 3 * n + k + 1); }
  return { step, n, count, index: new THREE.BufferAttribute(new Uint16Array(idx), 1), ds: new THREE.BufferAttribute(ds, 2), dir: new THREE.BufferAttribute(dir, 4, true), thin: new THREE.BufferAttribute(new Uint8Array(count), 1, true) };
});
function tile(x0, z0, { step, n, count, index, ds, dir, thin }) {
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3);
  const put = (i, x, z, down) => { pos[i * 3] = x; pos[i * 3 + 1] = low(x, z, step) - down; pos[i * 3 + 2] = z; slope(x, z, nor, i * 3); };
  for (let j = 0, i = 0; j < n; j++) for (let k = 0; k < n; k++, i++) put(i, x0 + k * step, z0 + j * step, 0);
  for (let k = 0, e = n * n; k < n; k++) { const a = k * step; put(e + k, x0 + a, z0, 2); put(e + n + k, x0 + a, z0 + TILE, 2); put(e + 2 * n + k, x0, z0 + a, 2); put(e + 3 * n + k, x0 + TILE, z0 + a, 2); }
  return dress(pos, nor, ds, dir, thin, index);
}
function dress(pos, nor, ds, dir, thin, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('ds', ds); g.setAttribute('dir', dir); g.setAttribute('thin', thin);
  g.setIndex(index); g.computeBoundingSphere();
  return g;
}

const ACROSS = [-7.6, -5.9, -5.5, -5, -2.5, 0, 2.5, 5, 5.5, 5.9, 7.6], LONG = 180, ROW = 2;
/** A piece of road. In `dir.w` stands how open its sides are (1: a crossing), in `thin` whether it is gravel. */
function ribbon(line, from, to, lift) {
  const rows = Math.round((to - from) / ROW) + 1, n = ACROSS.length, count = rows * n, pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), ds = new Float32Array(count * 2), dir = new Int16Array(count * 4), thin = new Uint8Array(count), idx = [];
  const near = [];
  for (let r = 0, i = 0; r < rows; r++) {
    const s = min(from + r * ROW, to), q = line.open ? min(floor(s), line.L - 1) : floor(s) % line.L, x = line.X[q], z = line.Z[q], c = cos(line.A[q]), e = sin(line.A[q]);
    let away = 1e9; for (const o of land.crossings) away = min(away, hypot(o.x - x, o.z - z) - o.r);
    near.push(away);
    const soft = (line.loose ?? []).reduce((g, [a, b]) => max(g, smooth(a - 3, a + 3, s) * smooth(b + 3, b - 3, s)), 0) * smooth(-2, 4, away);
    for (const d of ACROSS) {
      const px = x + c * d, pz = z + e * d;
      pos[i * 3] = px; pos[i * 3 + 1] = landAt(px, pz) + lift; pos[i * 3 + 2] = pz; slope(px, pz, nor, i * 3);
      ds[i * 2] = d; ds[i * 2 + 1] = s + 100;                  // 100: only the race that runs has a start line, see gate()
      dir[i * 4] = c * 32767; dir[i * 4 + 1] = e * 32767; dir[i * 4 + 2] = clamp(line.K[q] * 60, -1, 1) * 32767; dir[i * 4 + 3] = 0.5 * smooth(6, 1, away) * 32767;
      thin[i] = soft * 255; i++;
    }
  }
  for (let r = 0; r < rows - 1; r++) if (max(near[r], near[r + 1]) > -1.5) for (let k = 0; k < n - 1; k++) { const a = r * n + k, b = a + n; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  if (!idx.length) return null;
  return dress(pos, nor, new THREE.BufferAttribute(ds, 2), new THREE.BufferAttribute(dir, 4, true), new THREE.BufferAttribute(thin, 1, true), new THREE.BufferAttribute(new Uint16Array(idx), 1));
}
/** The round tarmac of a crossing. */
function round({ x, z, r }, lift) {
  const N = 120, RINGS = [0, 6, r - 2.5, r - 0.5, r, r + 0.4, r + 2.1], SIDE = [3, 3, 3, 5, 5.5, 5.9, 7.6], count = RINGS.length * (N + 1), pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), ds = new Float32Array(count * 2), dir = new Int16Array(count * 4), idx = [];
  // Is this place on a road?
  const spots = []; for (const l of Object.values(lines)) for (let i = 0; i < l.L; i++) if (hypot(l.X[i] - x, l.Z[i] - z) < r + 10) spots.push([l.X[i], l.Z[i]]);
  const onRoad = (px, pz) => spots.some(([a, b]) => hypot(a - px, b - pz) < ROAD - 0.1);
  RINGS.forEach((R, j) => { for (let k = 0; k <= N; k++) {
    const a = k / N * 2 * PI, px = x + cos(a) * R, pz = z + sin(a) * R, i = j * (N + 1) + k;
    pos[i * 3] = px; pos[i * 3 + 1] = landAt(px, pz) + lift; pos[i * 3 + 2] = pz; slope(px, pz, nor, i * 3);
    ds[i * 2] = SIDE[j]; ds[i * 2 + 1] = 40; dir[i * 4] = 32767; dir[i * 4 + 3] = (j > 2 && onRoad(px, pz) ? 1 : 0.5) * 32767;
    if (j < RINGS.length - 1 && k < N) { const b = i + N + 1; idx.push(i, i + 1, b, i + 1, b + 1, b); }
  } });
  return dress(pos, nor, new THREE.BufferAttribute(ds, 2), new THREE.BufferAttribute(dir, 4, true), new THREE.BufferAttribute(new Uint8Array(count), 1, true), new THREE.BufferAttribute(new Uint16Array(idx), 1));
}

export function buildOpenGround() {
  const group = new THREE.Group(), tiles = [];
  const add = (g, material) => { const mesh = new THREE.Mesh(g, material); mesh.receiveShadow = true; group.add(mesh); return mesh; };
  const last = shared.length - 1;
  for (let x = -EDGE; x < EDGE; x += TILE) for (let z = -EDGE; z < EDGE; z += TILE) {
    const kept = []; kept[last] = tile(x, z, shared[last]);
    tiles.push({ x, z, kept, mesh: add(kept[last], mat.snow), level: last });
  }
  Object.values(lines).forEach((line, n) => { for (let s = 0; s < line.L; s += LONG) { const g = ribbon(line, s, min(s + LONG, line.L), 0.03 - n * 0.005); if (g) add(g, mat.road); } });
  for (const line of land.spurs) for (let s = 0; s < line.L; s += LONG) add(ribbon(line, s, min(s + LONG, line.L), 0.03), mat.road);
  for (const c of [...land.crossings, ...PLAZAS]) add(round(c, 0.045), mat.crossing);
  group.lift = () => {};
  let first = true;
  /** Finer tiles near a place. Only one is made for a picture, so nothing ever stops. */
  group.detail = (p) => {
    let make = first ? 999 : 1;
    first = false;
    for (const t of tiles) {
      const away = hypot(max(t.x - p.x, 0, p.x - t.x - TILE), max(t.z - p.z, 0, p.z - t.z - TILE));
      let want = AWAY.findIndex((a) => away < a);
      if (want < 0) want = last;
      if (!t.kept[want]) { if (make <= 0) continue; make--; t.kept[want] = tile(t.x, t.z, shared[want]); }
      if (t.level !== want) { t.level = want; t.mesh.geometry = t.kept[want]; }
      t.mesh.castShadow = want === 0;
      if (want > 1 && t.kept[0]) { t.kept[0].dispose(); t.kept[0] = null; }
    }
  };
  /** Frees the tiles that are not in the picture right now. */
  group.free = () => { for (const t of tiles) for (const g of t.kept) g?.dispose(); };
  return group;
}
