// Short names for numbers, and the noise everything uneven is made of. No three.js, no page.

export const { sin, cos, abs, min, max, PI, floor, sqrt, hypot, exp, sign } = Math;
export const clamp = (x, a, b) => min(b, max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** A repeatable random generator, so the forest is the same on every load. */
export function dice(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const GRID_N = 256, grid = new Float32Array(GRID_N * GRID_N);
{ const rnd = dice(11); for (let i = 0; i < grid.length; i++) grid[i] = rnd(); }
/** Value noise from 0 to 1. It repeats every `wrap` units (at most 256, a power of two). */
export function noise(x, y, wrap = GRID_N) {
  const xi = floor(x), yi = floor(y), w = wrap - 1;
  let u = x - xi, v = y - yi;
  u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
  const x0 = xi & w, x1 = (xi + 1) & w, y0 = (yi & w) * GRID_N, y1 = ((yi + 1) & w) * GRID_N;
  const a = grid[y0 + x0], b = grid[y0 + x1], c = grid[y1 + x0], d = grid[y1 + x1];
  return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v;
}
/** Four octaves of noise, from 0 to 1. */
export function fbm(x, y) {
  return (noise(x, y) * 8 + noise(x * 2 + 17, y * 2 + 5) * 4 + noise(x * 4 + 31, y * 4 + 71) * 2 + noise(x * 8 + 3, y * 8 + 47)) / 15;
}
