// What crashes do to the shape of a car: a short list of dents, and how far each of them pushes a point of the body. No three.js.
// Places are in metres on the model of the car: x right, y up, z backwards, from the middle of the ground below it.
import { abs, clamp, hypot, max, min, sin, smooth } from '../util/math.js';

/** least: a softer hit leaves nothing (m/s). most: dents a car remembers. deep: the furthest any point of a car moves. */
export const DENT = { least: 2.4, most: 12, deep: 0.3 };

/** The physics notes a hit: where, which way it pushes, how hard, and how fast the two things rub along each other. Hits close to each other are one. */
export function note(holder, x, y, z, nx, ny, nz, v, rub) {
  const list = holder.blows ??= [], same = list.find((o) => hypot(o.x - x, o.y - y, o.z - z) < 0.5);
  if (same) { same.rub = max(same.rub, rub); if (v > same.v) Object.assign(same, { x, y, z, nx, ny, nz, v }); } else if (list.length < 4) list.push({ x, y, z, nx, ny, nz, v, rub });
}
/** Adds a hit [x, y, z, nx, ny, nz, v] to the dents of a car. A second one in the same place makes the first one deeper. */
export function addDent(list, [x, y, z, nx, ny, nz, v]) {
  const deep = min(DENT.deep, 0.025 + (v - DENT.least) * 0.017), wide = 0.36 + min(v, 25) * 0.022, to = (o) => hypot(o.x - x, o.y - y, o.z - z);
  let old = list.length ? list.reduce((a, b) => to(b) < to(a) ? b : a) : null;
  if (old && to(old) > 0.5 && list.length < DENT.most) old = null;
  if (!old) { list.push({ x, y, z, nx, ny, nz, deep, wide, v }); return list; }
  const k = deep / (deep + old.deep), mix = (a, b) => a + (b - a) * k, l = hypot(mix(old.nx, nx), mix(old.ny, ny), mix(old.nz, nz)) || 1;
  Object.assign(old, { x: mix(old.x, x), y: mix(old.y, y), z: mix(old.z, z), nx: mix(old.nx, nx) / l, ny: mix(old.ny, ny) / l, nz: mix(old.nz, nz) / l, deep: min(DENT.deep, hypot(old.deep, deep) * 1.08), wide: max(old.wide, wide), v: max(old.v, v) });
  return list;
}
const out = [0, 0, 0, 0];
/**
 * How far a point of the body has moved: [x, y, z, how badly it is hurt from 0 to 1]. Metal folds, so the push is not smooth.
 * `wheels` is { axle, tire }: close to them the body gives way less, or the tires would stick out through it.
 */
export function bend(list, x, y, z, wheels) {
  let X = 0, Y = 0, Z = 0, hurt = 0;
  for (const o of list) {
    const dx = x - o.x, dy = (y - o.y) * 1.15, dz = z - o.z, k = (dx * dx + dy * dy + dz * dz) / (o.wide * o.wide);
    if (k >= 1) continue;
    const fall = (1 - k) * (1 - k), fold = sin(x * 23 + z * 9 + o.x * 40) * sin(y * 27 - z * 17) * 0.3 + sin((x + y + z) * 47) * 0.1, far = o.deep * fall * (1 + fold * min(1, k * 4));
    X += o.nx * far; Y += o.ny * far; Z += o.nz * far;
    hurt = max(hurt, smooth(0, 0.55, fall) * clamp(0.3 + o.deep * 5, 0, 1));
  }
  const near = min(hypot(y - wheels.tire, z - wheels.axle), hypot(y - wheels.tire, z + wheels.axle)), stiff = 0.2 + 0.8 * smooth(wheels.tire + 0.06, wheels.tire + 0.34, near), l = hypot(X, Y, Z), most = l > DENT.deep ? DENT.deep / l : 1;
  out[0] = X * stiff * most; out[1] = Y * stiff * most; out[2] = Z * stiff * most; out[3] = hurt;
  return out;
}
/** How badly the front is hurt, from 0 to 1: that is where the radiator sits. */
export const frontHurt = (list) => clamp(list.reduce((n, o) => n + (o.z < -1.2 && abs(o.nz) > 0.4 ? o.deep : 0), 0) / 0.42, 0, 1);
