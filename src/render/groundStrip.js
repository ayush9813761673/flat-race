// The shape of the ground: a strip along the whole course.
import * as THREE from 'three';
import { smooth, cos, sin, abs, sign, clamp, max, min, hypot } from '../util/math.js';
import { phone } from '../env.js';
import { flat, lakeAt, M, FIELD, LOOP, road, roomAt, depth } from '../maps/course.js';
import { mat } from './materials.js';

// Pieces of 40 m, with a row every 0.4 m in the snow and every 0.8 m elsewhere. Pieces far from the car draw fewer of their rows.
/** The snow dips under the ice, so the two never touch. */
const bed = (d, s, x, z) => flat(d, s, x, z) - 0.4 * smooth(1, 0.96, lakeAt(d, s));
export function buildGround() {
  const fine = M.snow && !phone, ROW = fine ? 0.4 : 0.8, ROWS = 40 / ROW, skips = fine ? [1, 4, 10] : [1, 5, 10], half = [0];
  for (const [end, w] of [[6, fine ? 0.15 : 0.3], [9, 0.3], [14.4, 0.6], [25.2, 1.2], [50.2, 2.5], [FIELD, 6.2375]])
    for (let d = half.at(-1) + w; d < end + w / 2; d += w) half.push(d);
  const cols = [...half.slice(1).reverse().map((d) => -d), ...half], n = cols.length, total = LOOP / ROW;
  const levels = skips.map((skip) => {
    const idx = [];
    for (let r = 0; r < ROWS; r += skip) for (let c = 0; c < n - 1; c++) { const a = r * n + c, b = a + n * skip; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    return new THREE.BufferAttribute(new Uint16Array(idx), 1);
  });
  // Every point once: place, plain height, and what lies on top.
  const X = new Float32Array(total * n), Z = new Float32Array(total * n), D = new Float32Array(total * n), H = [new Float32Array(total * n), new Float32Array(total * n)];
  for (let r = 0, i = 0; r < total; r++) {
    const s = r * ROW, m = road(s), cx = cos(m.a), cz = sin(m.a);
    for (let c = 0; c < n; c++, i++) {
      const wide = roomAt(cols[c], s), a = abs(cols[c]), d = a <= 12 ? cols[c] : sign(cols[c]) * (12 + (a - 12) * (wide - 12) / (FIELD - 12));
      D[i] = d; X[i] = m.x + cx * d; Z[i] = m.z + cz * d;
      H[0][i] = bed(d, s, X[i], Z[i]); H[1][i] = depth(d, s, X[i], Z[i]);
    }
  }
  const group = new THREE.Group(), pieces = [];
  for (let p = 0; p < LOOP / 40; p++) {
    const count = (ROWS + 1) * n, pos = new Float32Array(count * 3), ds = new Float32Array(count * 2), dir = new Int16Array(count * 4);
    for (let r = 0, i = 0; r <= ROWS; r++) {
      const row = p * ROWS + r, m = road(row * ROW);
      for (let c = 0; c < n; c++, i++) {
        const j = (row % total) * n + c;
        pos[i * 3] = X[j]; pos[i * 3 + 2] = Z[j]; ds[i * 2] = D[j]; ds[i * 2 + 1] = row * ROW;
        dir[i * 4] = cos(m.a) * 32767; dir[i * 4 + 1] = sin(m.a) * 32767; dir[i * 4 + 2] = clamp(m.k * 60, -1, 1) * 32767;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length), 3));
    g.setAttribute('ds', new THREE.BufferAttribute(ds, 2));
    g.setAttribute('dir', new THREE.BufferAttribute(dir, 4, true));
    g.setAttribute('thin', new THREE.BufferAttribute(new Uint8Array(count), 1, true));
    const mesh = new THREE.Mesh(g, mat.snow), mid = road((p + 0.5) * 40);
    mesh.receiveShadow = true;
    group.add(mesh);
    pieces.push({ mesh, x: mid.x, z: mid.z });
  }
  /** Moves every point to the plain height (0) or the noisy one (1). */
  group.lift = (k) => pieces.forEach(({ mesh }, p) => {
    const { position: pos, normal: nor, thin } = mesh.geometry.attributes, h = (i) => H[0][i] + k * H[1][i], step = M.snow ? round_(0.8 / ROW) : 1;
    for (let r = 0, i = 0; r <= ROWS; r++) {
      const row = (p * ROWS + r) % total, up = ((row + 1) % total) * n, down = ((row + total - 1) % total) * n;
      for (let c = 0; c < n; c++, i++) {
        const j = row * n + c, a = row * n + max(c - 1, 0), b = row * n + min(c + 1, n - 1), e = down + c, f = up + c;
        const ax = X[b] - X[a], ay = h(b) - h(a), az = Z[b] - Z[a], bx = X[e] - X[f], by = h(e) - h(f), bz = Z[e] - Z[f];
        let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax;
        const l = (ny < 0 ? -1 : 1) / (hypot(nx, ny, nz) || 1);
        pos.array[i * 3 + 1] = h(j);
        nor.array[i * 3] = nx * l; nor.array[i * 3 + 1] = ny * l; nor.array[i * 3 + 2] = nz * l;
        if (!M.snow) continue;
        // Thin places stand out above the snow half a metre around them.
        const wide = abs(cols[c]) < 6 ? (fine ? 4 : 2) : abs(cols[c]) < 9 ? 2 : 1;
        const over = c >= wide && c < n - wide ? h(j) - (h(j - wide) + h(j + wide) + h(((row + total - step) % total) * n + c) + h(((row + step) % total) * n + c)) / 4 : 0;
        thin.array[i] = clamp(over / 0.16, 0, 1) * 255;
      }
    }
    pos.needsUpdate = nor.needsUpdate = thin.needsUpdate = true;
    mesh.geometry.computeBoundingSphere();
  });
  /** Picks how many rows each piece draws, seen from a place. */
  group.detail = (p) => {
    for (const { mesh, x, z } of pieces) {
      const away = hypot(x - p.x, z - p.z), level = away < 60 ? 0 : away < 150 ? 1 : 2;
      if (mesh.geometry.index !== levels[level]) mesh.geometry.setIndex(levels[level]);
      mesh.castShadow = level === 0;
    }
  };
  return group;
}
const round_ = Math.round;
