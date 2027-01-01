// Makes the mountains in assets/land: the ground rises slowly while rivers cut into it, until ridges and valleys stand (stream power law, as geologists use it).
//   node tools/mountains.mjs <folder for the raw numbers> [seed]      then tools/land.py makes the pictures.
// The square is 7.2 km wide: a wide valley in the middle, where the track goes, and ranges around it.
import { writeFileSync } from 'node:fs';

const [out, seed = '5'] = process.argv.slice(2), WIDE = 7200;
let die = +seed * 7919 + 13;
const rnd = () => { die = (Math.imul(die ^ (die >>> 15), 1 | die) + 0x6d2b79f5) | 0; let t = die ^ (die >>> 7); t = Math.imul(t ^ (t >>> 12), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Smooth noise of f cells to a side, which repeats. */
const noise = (f) => { const g = Float32Array.from({ length: f * f }, rnd), e = (t) => t * t * t * (t * (t * 6 - 15) + 10); return (x, y) => { x = ((x * f) % f + f) % f; y = ((y * f) % f + f) % f; const i = x | 0, j = y | 0, u = e(x - i), v = e(y - j), i1 = (i + 1) % f, j1 = (j + 1) % f; return (g[j * f + i] * (1 - u) + g[j * f + i1] * u) * (1 - v) + (g[j1 * f + i] * (1 - u) + g[j1 * f + i1] * u) * v; }; };
const n3 = noise(3), n6 = noise(6), n12 = noise(12), wx = noise(7), wy = noise(7), hard = noise(20), hard2 = noise(45);
const mass = (x, y) => { const a = x + 0.09 * (wx(x, y) - 0.5), b = y + 0.09 * (wy(x, y) - 0.5), r = Math.hypot(x - 0.5, y - 0.5) * 2; return (r - 0.29) * 0.62 + (n3(a, b) * 0.3 + n6(a, b) * 0.42 + n12(a, b) * 0.28 - 0.5) * 0.52; };

function grow(N, from, steps, dt) {
  const cell = WIDE / N, n = N * N, h = new Float64Array(n), rise = new Float64Array(n), steep = new Float64Array(n), base = new Uint8Array(n), K = new Float64Array(n), down = new Int32Array(n), far = new Float64Array(n), area = new Float64Array(n), first = new Int32Array(n + 1), kids = new Int32Array(n), order = new Int32Array(n);
  for (let j = 0, i = 0; j < N; j++) for (let k = 0; k < N; k++, i++) {
    const x = k / N, y = j / N, m = mass(x, y), up = Math.min(1, Math.max(0, m / 0.34));
    rise[i] = 0.0021 * up * up * (3 - 2 * up) * (0.6 + 0.8 * n6(x + 0.3, y)); base[i] = m < 0.004 ? 1 : 0; steep[i] = 0.62 + 0.75 * hard2(x + 0.5, y) * hard(y, x) * 2;
    K[i] = 1.9e-5 * (0.55 + 0.9 * (0.6 * hard(x, y) + 0.4 * hard2(x, y)));
    h[i] = from ? sample(from, x, y) + rnd() * 1.5 : base[i] ? rnd() * 0.5 : 2 + rnd() * 12;
  }
  const near = []; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (a || b) near.push([a, b, Math.hypot(a, b) * cell]);
  const at = (k, j) => ((j + N) % N) * N + (k + N) % N;
  for (let step = 0; step < steps; step++) {
    // Where the water of each place goes: the steepest way down, with a little luck so that rivers do not run along the grid.
    for (let j = 0, i = 0; j < N; j++) for (let k = 0; k < N; k++, i++) {
      let best = 0, to = i, f = 1;
      if (!base[i]) for (const [a, b, l] of near) { const q = at(k + a, j + b), s = (h[i] - h[q]) / l * (0.8 + 0.4 * rnd()); if (s > best) { best = s; to = q; f = l; } }
      down[i] = to; far[i] = f;
    }
    first.fill(0); for (let i = 0; i < n; i++) if (down[i] !== i) first[down[i] + 1]++;
    for (let i = 0; i < n; i++) first[i + 1] += first[i];
    const put = first.slice(); for (let i = 0; i < n; i++) if (down[i] !== i) kids[put[down[i]]++] = i;
    let top = 0; for (let i = 0; i < n; i++) if (down[i] === i) order[top++] = i;
    for (let p = 0; p < top; p++) { const i = order[p]; for (let c = first[i]; c < first[i + 1]; c++) order[top++] = kids[c]; }
    area.fill(cell * cell); for (let p = n - 1; p >= 0; p--) { const i = order[p]; if (down[i] !== i) area[down[i]] += area[i]; }
    for (let p = 0; p < n; p++) {
      const i = order[p]; if (base[i]) { h[i] *= 0.9; continue; }
      h[i] += rise[i] * dt; if (down[i] === i) { h[i] += 0.5; continue; }             // a pit fills up
      const f = K[i] * dt * Math.sqrt(area[i]) / far[i], r = h[down[i]]; h[i] = (h[i] + f * r) / (1 + f);
      h[i] = Math.min(h[i], r + steep[i] * far[i]);                                      // no steeper than this
    }
    // Slopes creep.
    const creep = 0.06 * (256 / N), old = h.slice();
    for (let j = 0, i = 0; j < N; j++) for (let k = 0; k < N; k++, i++) h[i] += creep * (old[at(k + 1, j)] + old[at(k - 1, j)] + old[at(k, j + 1)] + old[at(k, j - 1)] - 4 * old[i]) * 0.5;
  }
  return { N, h, area };
}
function sample({ N, h }, x, y) { x *= N; y *= N; const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, q = (a, b) => h[((b + N) % N) * N + (a + N) % N]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }

const a = grow(128, null, 160, 12000), b = grow(256, a, 90, 7000), c = grow(512, b, 45, 3000), d = grow(1024, c, 10, 1200);
// Bent a little, so that nothing runs along the grid, and with small ridges on the slopes.
const N = 1024, H = new Float32Array(N * N), A = new Float32Array(N * N), bx = [noise(9), noise(26), noise(70)], by = [noise(9), noise(26), noise(70)], fine = [noise(160), noise(330)];
for (let j = 0, i = 0; j < N; j++) for (let k = 0; k < N; k++, i++) {
  const x = k / N, y = j / N, u = x + (bx[0](x, y) - 0.5) * 0.05 + (bx[1](x, y) - 0.5) * 0.018 + (bx[2](x, y) - 0.5) * 0.006, v = y + (by[0](x, y) - 0.5) * 0.05 + (by[1](x, y) - 0.5) * 0.018 + (by[2](x, y) - 0.5) * 0.006, h = sample(d, u, v), ridge = (f) => 1 - Math.abs(2 * f(x, y) - 1);
  H[i] = h + Math.min(1, h / 60) * (ridge(fine[0]) * 9 + ridge(fine[1]) * 4.5); A[i] = sample({ N, h: d.area }, u, v);
}
writeFileSync(`${out}/mountains_h.f32`, H); writeFileSync(`${out}/mountains_a.f32`, A);
let high = 0, sum = 0; for (const v of H) { high = Math.max(high, v); sum += v; } console.log(`highest ${high.toFixed(0)} m, mean ${(sum / H.length).toFixed(0)} m`);
