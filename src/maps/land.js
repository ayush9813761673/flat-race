// The land of an open map: heights and roads by x and z, on a grid of 2 m. No three.js, no page.
import { abs, cos, floor, hypot, max, min, sin, smooth } from '../util/math.js';
import { EDGE, hills, knolls, PLAZAS, SPURS } from './festival.js';

const CELL = 2, N = EDGE + 1, BESIDE = 48;                 // N points to a side; roads are felt this far away
export const land = { ready: false, height: null, away: null, loose: null, crossings: [], N, CELL };
const at = (v) => (v + EDGE) / CELL;

/** Lays the roads into the hills. `lines` are the loops, as course.js lays them. `half` is half a road's width. */
export function raiseLand(lines, half) {
  if (land.ready) return;
  const strips = land.spurs = SPURS.map((o) => { const all = (f) => Float64Array.from({ length: o.L }, (_, i) => f(i)); return { ...o, open: true, loose: [[-9, o.L + 9]], X: all((i) => o.x + sin(o.a) * i), Z: all((i) => o.z - cos(o.a) * i), A: all(() => o.a), K: all(() => 0) }; });
  const height = land.height = new Float32Array(N * N), away = land.away = new Float32Array(N * N).fill(BESIDE), loose = land.loose = new Uint8Array(N * N), level = new Float32Array(N * N);        // level: how high the nearest road is
  for (const l of [...lines, ...strips]) for (let i = 0; i < l.L; i += 3) {
    const x = l.X[i], z = l.Z[i], c = cos(l.A[i]), s = sin(l.A[i]), soft = l.loose?.some(([a, b]) => i > a && i < b) ? 1 : 0, next = l.open ? min(i + 1, l.L - 1) : (i + 1) % l.L, high = hills(x, z), rise = (hills(l.X[next], l.Z[next]) - high);
    const x0 = max(0, floor(at(x - BESIDE))), x1 = min(N - 1, floor(at(x + BESIDE)) + 1), z0 = max(0, floor(at(z - BESIDE))), z1 = min(N - 1, floor(at(z + BESIDE)) + 1);
    for (let j = z0; j <= z1; j++) for (let k = x0; k <= x1; k++) {
      const dx = k * CELL - EDGE - x, dz = j * CELL - EDGE - z, along = dx * s - dz * c, d = abs(along) < 2.2 ? abs(dx * c + dz * s) : hypot(dx, dz), q = j * N + k;
      if (d < away[q]) { away[q] = d; loose[q] = soft; level[q] = high + rise * max(-3, min(3, along)); }
    }
  }
  land.crossings = findCrossings(lines);
  // A round of tarmac where roads cross, so that you can turn from one into the other.
  for (const { x, z, r } of [...land.crossings, ...PLAZAS]) for (let j = floor(at(z - r - 46)); j <= at(z + r + 46); j++) for (let k = floor(at(x - r - 46)); k <= at(x + r + 46); k++) {
    const q = j * N + k, d = hypot(k * CELL - EDGE - x, j * CELL - EDGE - z);
    if (d < r + 1) loose[q] = 0;
    const edge = max(0, d - r + half);
    if (edge < away[q]) { away[q] = edge; level[q] = hills(k * CELL - EDGE, j * CELL - EDGE); }
  }
  for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
    const x = k * CELL - EDGE, z = j * CELL - EDGE, q = j * N + k, d = away[q], off = smooth(half + 1.5, BESIDE - 2, d);
    height[q] = hills(x, z) + (off ? off * knolls(x, z) : 0);
    if (d > half + 14) continue;
    // Roads are cut level into the hillside, except where they cross: there both lie on the slope.
    let cut = smooth(half + 14, half + 2, d);
    for (const c of land.crossings) cut *= smooth(18, 50, hypot(x - c.x, z - c.z));
    height[q] += (level[q] - height[q]) * cut;
  }
  for (const l of [...lines, ...strips]) for (const jump of l.jumps ?? []) ramp(l, jump, half);
  land.ready = true;
}
/** Builds a ramp of 18 m with a lip, and the way down after it. */
function ramp(l, [s0, high], half) {
  for (let s = s0 - 24; s < s0 + 20; s += 1) for (let d = -half - 8; d <= half + 8; d += 1) {
    const i = (s + l.L) % l.L, x = l.X[i] + cos(l.A[i]) * d, z = l.Z[i] + sin(l.A[i]) * d, k = Math.round(at(x)), j = Math.round(at(z)), q = j * N + k;
    if (done.has(q)) continue;
    // Where this point of the grid lies along the road.
    const ex = k * CELL - EDGE - l.X[i], ez = j * CELL - EDGE - l.Z[i], t = s - s0 + ex * sin(l.A[i]) - ez * cos(l.A[i]), a = abs(ex * cos(l.A[i]) + ez * sin(l.A[i]));
    if (t <= -18 || t >= 16) continue;
    done.add(q);
    land.height[q] += high * (t < 0 ? (1 + t / 18) ** 1.7 : 1 - smooth(0, 16, t)) * smooth(half + 7, half + 0.5, a);
  }
  done.clear();
}
const done = new Set();
/** Where two loops, or two parts of one, cross. */
function findCrossings(lines) {
  const found = [];
  lines.forEach((a, m) => lines.forEach((b, n) => {
    if (n <= m) return;
    for (let i = 0; i < a.L; i += 4) for (let j = 0; j < b.L; j += 4) {
      const dx = b.X[j] - a.X[i], dz = b.Z[j] - a.Z[i];
      if (dx * dx + dz * dz > 16 || found.some((f) => hypot(f.x - a.X[i], f.z - a.Z[i]) < 40)) continue;
      let best = 1e9, p = i, q = j;
      for (let u = i - 8; u <= i + 8; u++) for (let v = j - 8; v <= j + 8; v++) { const uu = (u + a.L) % a.L, vv = (v + b.L) % b.L, e = hypot(b.X[vv] - a.X[uu], b.Z[vv] - a.Z[uu]); if (e < best) { best = e; p = uu; q = vv; } }
      found.push({ x: a.X[p], z: a.Z[p], r: 15, roads: [[a.id, p], [b.id, q]], angle: abs(sin(a.A[p] - b.A[q])) });
    }
  }));
  return found;
}
const read = (grid, x, z) => {
  const u = min(max(at(x), 0), N - 1.001), v = min(max(at(z), 0), N - 1.001), k = u | 0, j = v | 0, p = u - k, w = v - j, q = j * N + k;
  return (grid[q] * (1 - p) + grid[q + 1] * p) * (1 - w) + (grid[q + N] * (1 - p) + grid[q + N + 1] * p) * w;
};
/** Height of the ground. */
export const landAt = (x, z) => read(land.height, x, z);
/** Metres to the middle of the nearest road, up to 48. */
export const awayAt = (x, z) => read(land.away, x, z);
/** Is the nearest road gravel? */
export const looseAt = (x, z) => land.loose[min(max(Math.round(at(z)), 0), N - 1) * N + min(max(Math.round(at(x)), 0), N - 1)] === 1;

// What a car cannot drive through: trees, houses, tents. Each is a round post, kept in squares of 16 m.
const SQUARE = 16, solids = new Map(), NONE = [], key = (x, z) => floor((x + 2000) / SQUARE) * 1000 + floor((z + 2000) / SQUARE);
export function clearSolids() { solids.clear(); }
/** Puts down a post of radius r that reaches up to `top`. */
export function addSolid(x, z, r, top) {
  const o = { x, z, r, top }, reach = r + 3;
  for (let i = floor((x - reach) / SQUARE); i <= floor((x + reach) / SQUARE); i++) for (let j = floor((z - reach) / SQUARE); j <= floor((z + reach) / SQUARE); j++) { const k = key(i * SQUARE + 1, j * SQUARE + 1); if (!solids.has(k)) solids.set(k, []); solids.get(k).push(o); }
}
export const solidsNear = (x, z) => solids.get(key(x, z)) ?? NONE;
