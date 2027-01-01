// Shortcuts and ramps. A shortcut is a straight dirt lane between two places on the road of a closed map, a ramp is a wedge
// beside the road. Everything here is by x and z in the world, whatever line the cars are measured along. No three.js, no page.
import { abs, clamp, cos, floor, hypot, max, min, mix, sin, smooth } from '../util/math.js';

/** Half the width of a shortcut, and how long, wide and high a ramp is. */
export const HALF = 6.5, RAMP = { long: 11, half: 1.75, side: 0.9, back: 1.3, high: 0.95 };
/** From where to where along the road (metres after the start), and the ramps: [metres after the start, side]. */
const WHERE = {
  desert: { ramps: [[120, 1], [2000, -1], [2700, 1]] },
  coast: { ramps: [[140, 1], [1190, -1], [3300, 1]] },
  city: { ramps: [[120, 1], [1560, -1], [2750, 1]] },
  alps: { cuts: [[490, 910], [2700, 3080]], ramps: [[110, 1], [960, 1], [2040, -1]] },
  gp: { ramps: [[250, 1], [2950, -1]] },
  himal: { cuts: [[530, 790], [2190, 2450]] },
  park: { ramps: [[60, 1]] },
  ring: { ramps: [[300, 1], [1500, 1], [2600, 1]] }, street: { ramps: [[300, 1], [1500, 1], [2600, 1]] }, hill: { ramps: [[620, 1], [1560, 1]] },
};
export let cuts = [], ramps = [];
let loop = 1;
/** Takes away the tricks of the last map. */
export function clearTricks() { cuts = []; ramps = []; }

/** Lays the lanes of a map. road(s) is its road, high(d, s, x, z) the ground without the lanes. */
export function layCuts(id, road, high, around) {
  clearTricks(); loop = around;
  const laid = (WHERE[id]?.cuts ?? []).map(([a, b]) => {
    const p = road(a), q = road(b), long = hypot(q.x - p.x, q.z - p.z), fx = (q.x - p.x) / long, fz = (q.z - p.z) / long, c = { a, b, x: p.x, z: p.z, fx, fz, long, turn: Math.atan2(fx, -fz), at: [], H: [] };
    // Where the lane is as seen from the road, and how high the land is there; then a smooth slope along it.
    const raw = [], D = [];
    for (let s = a; s <= b; s++) {
      const r = road(s), nx = cos(r.a), nz = sin(r.a), det = nx * fz - nz * fx, ex = p.x - r.x, ez = p.z - r.z, d = (ex * fz - ez * fx) / det, x = r.x + nx * d, z = r.z + nz * d;
      D.push(d); raw.push([(x - p.x) * fx + (z - p.z) * fz, high(d, s, x, z)]);
    }
    c.at = D;
    for (let t = 0, i = 0; t <= long + 1; t++) { while (i < raw.length - 2 && raw[i + 1][0] < t) i++; const [u, h] = raw[i], [v, k] = raw[i + 1]; c.H.push(mix(h, k, clamp((t - u) / max(v - u, 0.01), 0, 1))); }
    const n = c.H.length, wide = 26;
    c.H = c.H.map((_, i) => { let h = 0, m = 0; for (let j = -wide; j <= wide; j++) { const w = 1 + wide - abs(j); h += c.H[clamp(i + j, 0, n - 1)] * w; m += w; } return mix(h / m, mix(c.H[0], c.H[n - 1], i / (n - 1)), 0.65); });          // knolls are cut through, hollows filled
    return c;
  });
  cuts = laid;
}
/** The lane near a place: { c, t metres along it, e metres to the right of its middle }, or null. */
export function cutNear(s, x, z, reach = HALF + 9) {
  if (!cuts.length) return null;
  s = ((s % loop) + loop) % loop;
  for (const c of cuts) {
    if (s < c.a - 20 || s > c.b + 20) continue;
    const dx = x - c.x, dz = z - c.z, t = dx * c.fx + dz * c.fz, e = -dx * c.fz + dz * c.fx;
    if (t > -4 && t < c.long + 4 && abs(e) < reach) return { c, t, e };
  }
  return null;
}
/** How much a place belongs to a lane: 1 on it, 0 where the land is as it was. `off` is how far it is from the edge of the road. */
export const laneAt = (near, off) => near ? smooth(HALF + 9, HALF, abs(near.e)) * smooth(0.5, 7, off) * smooth(-4, 3, near.t) * smooth(near.c.long + 4, near.c.long - 3, near.t) : 0;
export const laneHigh = ({ c, t }) => { const u = clamp(t, 0, c.H.length - 1.01), i = floor(u); return mix(c.H[i], c.H[i + 1], u - i); };
/** Is this car on a lane, or about to drive into one? Then the help with braking and steering leaves it alone. */
export function onCut(b) {
  if (!cuts.length) return false;
  const near = cutNear(b.s, b.x, b.z, HALF + 1);
  if (!near || near.t < 2 || near.t > near.c.long - 12) return false;
  return -b.Z[0] * near.c.fx - b.Z[2] * near.c.fz > 0.955;
}

/** Puts the ramps of these roads down. `lines` are [id, road] pairs, `free` is how far from the middle of the road a ramp stands. */
export function layRamps(roads, free) {
  ramps = roads.flatMap(([id, road]) => (WHERE[id]?.ramps ?? []).map(([s, side]) => { const r = road(s), d = side * free; return { s, d, id, x: r.x + cos(r.a) * d, z: r.z + sin(r.a) * d, a: r.a, fx: sin(r.a), fz: -cos(r.a) }; }));
}
/** How high a ramp stands over the ground at a place. */
export function rampAt(x, z) {
  let h = 0;
  for (const r of ramps) {
    const dx = x - r.x, dz = z - r.z;
    if (dx * dx + dz * dz > 190) continue;
    const t = dx * r.fx + dz * r.fz, e = abs(-dx * r.fz + dz * r.fx), { long, half, side, back, high } = RAMP;
    if (t <= 0 || t >= long + back || e >= half + side) continue;
    h = max(h, high * (t < long ? (t / long) ** 1.35 : 1 - (t - long) / back) * min(1, (half + side - e) / side));
  }
  return h;
}
