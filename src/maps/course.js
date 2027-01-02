// The map we are on: its road, and the height of the ground everywhere. No three.js, no page.
import { hypot, mix, cos, sin, PI, min, sqrt, floor, max, sign, abs, smooth, fbm, noise } from '../util/math.js';
import { MAPS } from './data.js';
import { LOOPS } from './festival.js';
import { awayAt, landAt, looseAt, raiseLand } from './land.js';
import { clearTricks, cutNear, cuts, laneAt, laneHigh, layCuts, layRamps } from './tricks.js';

export let M = MAPS[0];                     // the map we are on
export let ROAD = M.road;                   // half the road's width
export let LOOP = M.length;                 // once around

// Every place is (d, s): s metres along the road, d metres to the right of its middle.
// s keeps growing lap after lap; everything that looks something up wraps it around.
export const FIELD = 150;                   // how far the ground reaches to each side, where there is room
export const LAKE = { d: 18, s: 1300, rd: 82, rs: 100, y: 1 };      // on the winter map the road crosses it from 1200 to 1400 m
export const wrap = (s) => ((s % LOOP) + LOOP) % LOOP;
/** From one place along the road to another, the short way round. */
export const apart = (a, b) => { const x = wrap(a - b); return x > LOOP / 2 ? x - LOOP : x; };

/** Turns the points of a map into a smooth line with one entry a metre: x, z, heading, bend and room to each side. */
function layCourse({ points, length: L, open }) {
  const n = points.length, raw = [];
  const curve = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  for (let i = 0; i < n; i++) for (let j = 0; j < 60; j++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[(i + k + n) % n]);
    raw.push([curve(a[0], b[0], c[0], d[0], j / 60), curve(a[1], b[1], c[1], d[1], j / 60)]);
  }
  const even = (P) => {                       // the same line with L points at even distances
    const at = [0], m = P.length, out = [];
    for (let i = 0; i < m; i++) at.push(at[i] + hypot(P[(i + 1) % m][0] - P[i][0], P[(i + 1) % m][1] - P[i][1]));
    for (let k = 0, i = 0; k < L; k++) {
      const w = (k / L) * at[m];
      while (at[i + 1] < w) i++;
      const t = (w - at[i]) / (at[i + 1] - at[i]), a = P[i % m], b = P[(i + 1) % m];
      out.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]);
    }
    return [out, at[m]];
  };
  let [Q] = even(raw), long;
  for (let r = 0; r < 3; r++) Q = Q.map((_, i) => {            // rounds the corners a little
    let x = 0, z = 0;
    for (let j = -14; j <= 14; j++) { const q = Q[(i + j + L) % L]; x += q[0]; z += q[1]; }
    return [x / 29, z / 29];
  });
  [Q, long] = even(Q);
  // Scaled to its exact length, with the start at 0, looking along -z.
  const k = L / long, a0 = Math.atan2(Q[1][0] - Q[L - 1][0], Q[L - 1][1] - Q[1][1]), [x0, z0] = Q[0], c = cos(-a0), s = sin(-a0);
  if (!open) Q = Q.map(([x, z]) => { x = (x - x0) * k; z = (z - z0) * k; return [x * c - z * s, x * s + z * c]; });
  const X = new Float32Array(L), Z = new Float32Array(L), A = new Float32Array(L), K = new Float32Array(L), room = [new Float32Array(L), new Float32Array(L)];
  let last = 0;
  for (let i = 0; i < L; i++) {
    const p = Q[(i + L - 1) % L], q = Q[(i + 1) % L];
    let a = Math.atan2(q[0] - p[0], p[1] - q[1]);
    a += Math.round((last - a) / (2 * PI)) * 2 * PI;
    [X[i], Z[i]] = Q[i]; A[i] = last = a;
  }
  const turn = Math.round((A[L - 1] - A[0]) / (2 * PI)) * 2 * PI;
  for (let i = 0; i < L; i++) K[i] = ((A[(i + 1) % L] + (i + 1 === L ? turn : 0)) - (A[(i + L - 1) % L] - (i ? 0 : turn))) / 2;
  if (open) return { X, Z, A, K, turn, L, long };             // its ground comes from land.js
  // How far one can walk sideways before another part of the road is nearer.
  const rough = [[], []], STEP = 10;
  for (let i = 0; i < L; i += STEP) for (const e of [0, 1]) {
    const side = e ? 1 : -1;
    let ok = 4, no = FIELD + 1;
    for (let t = 0; t < 7; t++) {
      const d = (ok + no) / 2, x = X[i] + cos(A[i]) * d * side, z = Z[i] + sin(A[i]) * d * side;
      let near = 1e9;
      for (let j = 0; j < L; j += STEP) near = min(near, (X[j] - x) ** 2 + (Z[j] - z) ** 2);
      if (sqrt(near) > d - 0.6) ok = d; else no = d;
    }
    rough[e].push(min(FIELD, ok + 2));
  }
  for (const e of [0, 1]) for (let i = 0; i < L; i++) {
    const f = i / STEP, m = L / STEP, j = floor(f);
    let v = 0;
    for (let q = -1; q <= 2; q++) v += rough[e][(j + q + m) % m] / 4;
    room[e][i] = max(v, 14);
  }
  return { X, Z, A, K, turn, room, L };
}
// On an open map a place can also be plain x and z: d = x and s = -z. That is a straight line without bends.
const PLAIN = { plain: true, L: 1e6, turn: 0 };
/** The loops of the open map, there and back. */
export const lines = {};
function layLines() {
  if (lines.ring) return;
  for (const [id, l] of Object.entries(LOOPS)) {
    let length = 100 * l.points.length;                      // a first guess; then exactly as long as it is
    for (let i = 0; i < 3; i++) length = Math.round(layCourse({ points: l.points, length, open: true }).long);
    const line = lines[id] = { id, loose: l.loose, jumps: l.jumps, ...layCourse({ points: l.points, length, open: true }) }, n = line.L;
    const back = (a, k) => a.map((_, i) => k(a[(n - i) % n]));
    // The same road the other way round.
    line.back = { id: id + '-', of: line, L: n, X: back(line.X, (v) => v), Z: back(line.Z, (v) => v), A: back(line.A, (v) => v + PI), K: back(line.K, (v) => -v), turn: -line.turn };
    line.back.A[0] = line.A[0] + line.turn + PI;
  }
  raiseLand(Object.values(lines), ROAD);
}
export let path = layCourse(M);
/** Measures along another line: one of `lines`, or null for plain x and z. Only on an open map. */
export function use(line) { path = line ?? PLAIN; LOOP = path.L; }
/** Does something with places as plain x and z, whatever line is in use. */
export function plainly(work) { if (!M.open) return work(); const was = path; use(null); try { return work(); } finally { use(was); } }
/** Goes to another map. Only build.js calls this: the rest of the map has to follow. */
export function setCourse(m) {
  M = m; ROAD = m.road; LOOP = m.length;
  clearTricks();
  const free = max(ROAD + 1.2, min(ROAD + 2.2, m.wall - 1.6));
  if (m.open) { layLines(); layRamps(Object.values(lines).map((l) => [l.id, (s) => ({ x: l.X[s], z: l.Z[s], a: l.A[s] })]), free); use(m.route ? lines[m.route] : null); }
  else { path = layCourse(m); layCuts(m.id, road, flat, LOOP); layRamps([[m.id, road]], free); }
}
/** The road's middle at s, its direction a and its bend k (1/radius, right is positive). */
export function road(s) {
  if (path.plain) return { x: 0, z: -s, a: 0, k: 0 };
  const lap = floor(s / LOOP), f = s - lap * LOOP, i = min(floor(f), LOOP - 1), j = (i + 1) % LOOP, t = f - i, { X, Z, A, K, turn } = path;
  return { x: mix(X[i], X[j], t), z: mix(Z[i], Z[j], t), a: mix(A[i], A[j] + (j ? 0 : turn), t) + turn * lap, k: mix(K[i], K[j], t) };
}
/** How much ground there is beside the road at s. */
export const roomAt = (d, s) => M.open ? FIELD : path.room[+(d > 0)][floor(wrap(s))];

/** How far a place is from the middle of the lake: 1 is the shore. */
export const lakeAt = (d, s) => M.lake ? hypot((d - LAKE.d) / LAKE.rd, apart(s, LAKE.s) / LAKE.rs) : 9;
/** Height of the road's middle. */
function rise(s) {
  let h = M.up[0];
  if (M.jumps) for (const [at, high] of M.jumps) {                       // up a ramp, and down again after its lip
    const x = wrap(s) - at;
    if (x > -18 && x < 14) h += high * (x < 0 ? (1 + x / 18) ** 1.7 : 1 - smooth(0, 14, x));
  }
  for (let i = 1; i < M.up.length; i++) { const [n, high, at] = M.up[i]; h += high * sin((s / LOOP) * n * 2 * PI + at); }
  return h;
}
/** Gravel on the road, from 0 to 1. */
export function gravel(s) {
  if (!M.loose) return 0;
  const w = wrap(s);
  let g = 0;
  for (const [a, b] of M.loose) g = max(g, smooth(a - 3, a + 3, w) * smooth(b + 3, b - 3, w));
  return g;
}
/** Is a place beside the road, and is it gravel? On an open map any road counts. */
export function beside(d, s) { if (!M.open) return abs(d) > ROAD + 0.2; const r = road(s); return awayAt(r.x + cos(r.a) * d, r.z + sin(r.a) * d) > ROAD + 0.2; }
export function gravelAt(d, s) { if (!M.open) return gravel(s); const r = road(s); return +looseAt(r.x + cos(r.a) * d, r.z + sin(r.a) * d); }
/** Things are drawn in pieces, so that only the ones in the picture count: a stretch of road, or a square of 160 m on an open map. */
export const pieceOf = (o, long) => M.open ? floor((o.d + 1200) / TILE) * 100 + floor((o.s + 1200) / TILE) : floor(wrap(o.s) / long);
export const TILE = 160;
/** Is this side of the road the one that looks at the sea? */
export const seaside = (d) => M.sea && sign(d) !== sign(path.turn);

/** Height of the country far from the road, before its mountains. */
export const level = (x, z) => M.up[0] + (M.hills ? M.hills * (fbm(x / 90 + 60, z / 90 + 60) * 2 - 0.75) : 0);
/** The plain ground, before the drifts. x and z are the same place in the world. */
export function flat(d, s, x, z) {
  if (M.open) return landAt(x, z);
  const a = abs(d), away = smooth(ROAD + 4, 60, a);
  let h = mix(rise(s), M.up[0], smooth(25, 100, a));
  if (M.hills) h += away * (level(x, z) - M.up[0]);
  if (seaside(d)) h = mix(h, -3, smooth(16, 58, a + 14 * (noise(x / 26 + 80, z / 26 + 80) - 0.5)));
  else if (M.sea || !M.land) h = mix(h, M.sea ? -3 : -1, smooth(70, FIELD - 8, a));                // where there is land, the country goes on, see country.js
  const near = cuts.length ? cutNear(s, x, z) : null;
  if (near) h = mix(h, laneHigh(near), laneAt(near, a - ROAD));
  // The road runs gently down onto the lake and up again.
  return M.lake ? mix(LAKE.y, h, smooth(1, 1.9, lakeAt(d, s))) : h;
}
/** How much of a place is a shortcut, from 0 to 1. */
export const onLane = (d, s, x, z) => cuts.length ? laneAt(cutNear(s, x, z), abs(d) - ROAD) : 0;
/** Where the ploughed banks of snow begin, in metres from the middle of the road. */
export const BANK = 4.7;
/** What lies on top. Snow: crumbs on the road, a ploughed bank on each side, drifts in the fields. Elsewhere dunes and tufts. */
export function depth(d, s, x, z) {
  const a = abs(d);
  if (!M.snow) {
    if (a < ROAD + 1) return 0;
    if (M.paved || M.open) return 0;
    const far = smooth(ROAD + 1, ROAD + 7, a) * (1 - onLane(d, s, x, z));
    if (M.id === 'city') return 0.14 * smooth(M.wall + 1, M.wall + 1.3, a);
    if (M.id === 'desert') return far * (0.5 * (1 - abs(2 * noise(x / 13 + z / 40 + 70, z / 24 + 70) - 1)) + 0.12 * fbm(x / 3 + 90, z / 3 + 90));
    return far * (0.35 * fbm(x / 6 + 90, z / 6 + 90) + 0.12 * noise(x * 1.3 + 80, z * 1.3 + 80));
  }
  const shore = smooth(1.02, 1.3, lakeAt(d, s)), crumbs = fbm(x * 1.6, z * 1.6) * 0.03 * min(1, shore * 4);
  if (a < 3.9 || !shore) return crumbs;
  const foot = a + (noise(x * 0.4 + 9, z * 0.4) - 0.5) * 0.3, lumpy = fbm(x * 0.8 + 50, z * 0.8);
  // 0.4 to 1 m high, and 1.4 m from 90 to 210 m after the start, where the sun shines through it.
  const w = wrap(s), tall = mix(mix(0.62, 0.92, noise(x / 9, z / 9 + 7)) * (0.6 + 0.8 * lumpy), 1.4 * (0.75 + 0.5 * lumpy), smooth(80, 95, w) * smooth(222, 206, w));
  const bank = smooth(BANK, BANK + 0.9, foot) * tall * (1 - 0.35 * smooth(6, 9, a));
  const drift = smooth(6, 14, a) * (2.6 * max(0, fbm(x / 21 + 9, z / 21) - 0.22) + 0.22 * fbm(x / 2.6, z / 2.6));
  return crumbs + (bank + drift) * (1 - smooth(95, 138, a)) * shore;
}
/** Where the road shines, 0 to 1. Winter: the lake, and long patches of ice, a few every 100 m. City: puddles. */
export function icy(d, s) {
  if (lakeAt(d, s) < 1) return 1;
  if (!M.snow && !M.wet) return 0;
  const w = wrap(s), v = noise(d / 1.5 + 40, w / 12 + 3) * 0.66 + noise(d / 0.6 + 9, w / 4.5) * 0.34, dry = M.wet ? 0.58 : 0.69;
  return smooth(dry, dry + 0.06, v) * smooth(ROAD + 0.2, ROAD - 0.5, abs(d)) * smooth(0, 6, w) * smooth(LOOP, LOOP - 6, w);
}
export let deep = 0;                        // 1 when the noise on the ground is on
export function setDeep(on) { deep = +on; }
/** Height of the ground. Everything that stands on it asks this function. */
export function ground(d, s) {
  const r = road(s), x = r.x + cos(r.a) * d, z = r.z + sin(r.a) * d;
  return flat(d, s, x, z) + (deep && depth(d, s, x, z));
}
/** What carries a car: it ploughs through a snow bank instead of climbing it. */
export function firm(d, s) {
  const r = road(s), x = r.x + cos(r.a) * d, z = r.z + sin(r.a) * d;
  return flat(d, s, x, z) + (deep && min(depth(d, s, x, z), 0.2));
}
/** How far from the middle of the road the side of a car can get. A bank of snow gives way a little, then it holds. On the lake there is none. */
export const sideAt = (d, s) => M.snow && deep ? mix(M.wall + 0.95, BANK + 0.25, smooth(1.02, 1.3, lakeAt(d, s))) : M.wall + 0.95;
/** The same for the middle of a car that is turned by psi. */
export const wallAt = (d, s, psi) => M.open ? 1e4 : !M.snow ? M.wall : deep ? sideAt(d, s) - 0.95 * abs(cos(psi)) - 2.1 * abs(sin(psi)) : 7.5;
