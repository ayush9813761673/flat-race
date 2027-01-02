// Hits: against the walls beside the road, against the ground, and against other cars. No three.js.
import { abs, clamp, cos, hypot, max, min, sign, sin } from '../util/math.js';
import { M, road, sideAt } from '../maps/course.js';
import { heightAt } from './surface.js';
import { LIMIT } from '../maps/festival.js';
import { solidsNear } from '../maps/land.js';
import { cutNear, HALF } from '../maps/tricks.js';
import { ease, push } from './body.js';
import { note } from './dents.js';

/** Writes a hit down for the picture, on the model of the car. r and n are in the world, r from the centre of gravity. */
function tell(b, rx, ry, rz, nx, ny, nz, v, rub) {
  const { X, Y, Z, tune: t } = b;
  if (v < 1 && rub < 4) return;
  note(b, rx * X[0] + ry * X[1] + rz * X[2], rx * Y[0] + ry * Y[1] + rz * Y[2] + t.cg + 0.08, rx * Z[0] + ry * Z[1] + rz * Z[2] + t.cgBack, nx * X[0] + ny * X[1] + nz * X[2], nx * Y[0] + ny * Y[1] + nz * Y[2], nx * Z[0] + ny * Z[1] + nz * Z[2], v, rub);
}

/** Stops the point r of a car from moving against n. Returns how hard the hit was, in m/s. */
function stop(b, rx, ry, rz, nx, ny, nz, bounce, rub) {
  const vx = b.vx + b.wy * rz - b.wz * ry, vy = b.vy + b.wz * rx - b.wx * rz, vz = b.vz + b.wx * ry - b.wy * rx, vn = vx * nx + vy * ny + vz * nz;
  if (vn >= 0) return 0;
  const j = -(1 + (vn < -1.5 ? bounce : 0)) * vn / ease(b, rx, ry, rz, nx, ny, nz);
  let tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz;
  const l = hypot(tx, ty, tz);
  push(b, rx, ry, rz, nx * j, ny * j, nz * j);
  tell(b, rx, ry, rz, nx, ny, nz, -vn * (M.snow ? 0.6 : 1), l);                       // banks of snow are soft
  if (l > 0.05) { tx /= -l; ty /= -l; tz /= -l; const f = min(rub * j, l / ease(b, rx, ry, rz, tx, ty, tz)); push(b, rx, ry, rz, tx * f, ty * f, tz * f); }
  return -vn;
}
const corners = (b, f) => { const { half, long } = b.tune, { X, Z } = b; for (const e of [-1, 1]) for (const g of [-1, 1]) f(X[0] * e * half + Z[0] * g * long, X[2] * e * half + Z[2] * g * long, X[1] * e * half + Z[1] * g * long); };
/** The wall beside the road stops the corners of the car. */
export function hitWalls(b) {
  const wall = sideAt(b.d, b.s);
  if (abs(b.d) < wall - b.tune.long - 0.3) return;
  const near = cutNear(b.s, b.x, b.z, HALF + 6), r = road(b.s), ca = cos(r.a), sa = sin(r.a), side = sign(b.d);
  let deep = 0;
  corners(b, (x, z) => {
    const over = (b.d + x * ca + z * sa) * side - wall;
    if (over <= 0) return;
    if (near) {
      // Where a shortcut leaves the road the wall is open, and the lane has edges of its own.
      const { c } = near, e = near.e - x * c.fz + z * c.fx, t = near.t + x * c.fx + z * c.fz, out = abs(e) - HALF;
      if (t > 0 && t < c.long) {
        if (out <= 0) return;
        if (out < over) {
          const nx = sign(e) * c.fz, nz = -sign(e) * c.fx, k = min(out, 0.4) * 0.5;
          b.hit = max(b.hit, stop(b, x, 0, z, nx, 0, nz, 0.15, 0.2) / 6); b.x += nx * k; b.z += nz * k;
          return;
        }
      }
    }
    deep = max(deep, over);
    b.hit = max(b.hit, stop(b, x, 0, z, -side * ca, 0, -side * sa, M.snow ? 0 : 0.18, M.snow ? 0.12 : 0.2) / 6);
  });
  if (deep) { const k = side * min(deep, 0.4) * 0.5; b.x -= ca * k; b.z -= sa * k; b.d -= k; }
}
const EDGES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** On an open map: trees, houses and the edge of the world. */
export function hitLand(b) {
  const { half, long } = b.tune, { X, Z } = b;
  for (const [nx, nz] of EDGES) {
    const over = b.x * nx + b.z * nz - LIMIT;
    if (over > 0) { b.hit = max(b.hit, stop(b, 0, 0, 0, -nx, 0, -nz, 0.1, 0.1) / 6); b.x -= nx * over; b.z -= nz * over; }
  }
  for (const o of solidsNear(b.x, b.z)) {
    const dx = o.x - b.x, dz = o.z - b.z;
    if (dx * dx + dz * dz > (o.r + 3) ** 2 || b.y > o.top) continue;
    // The point of the car nearest to the middle of the thing.
    const p = clamp(dx * X[0] + dz * X[2], -half, half), q = clamp(dx * Z[0] + dz * Z[2], -long, long), rx = X[0] * p + Z[0] * q, rz = X[2] * p + Z[2] * q, ex = rx - dx, ez = rz - dz, l = hypot(ex, ez), deep = o.r - l;
    if (deep <= 0) continue;
    const nx = l > 0.01 ? ex / l : -dx, nz = l > 0.01 ? ez / l : -dz;
    b.hit = max(b.hit, stop(b, rx, 0, rz, nx, 0, nz, 0.12, 0.25) / 6);
    b.x += nx * min(deep, 0.3) * 0.5; b.z += nz * min(deep, 0.3) * 0.5;
  }
}
/** The body touches the ground: after a bad landing, or on its roof. */
export function hitGround(b) {
  const { Y, tune: t } = b;
  if (Y[1] > 0.93 && b.height > -0.12) return;
  corners(b, (x, z, y) => {
    for (const up of [0.22 - t.cg, 1.15 - t.cg]) {
      const rx = x + Y[0] * up, ry = y + Y[1] * up, rz = z + Y[2] * up, px = b.x + rx, pz = b.z + rz, r = road(b.s);
      const low = heightAt(b.d + rx * cos(r.a) + rz * sin(r.a), b.s + rx * sin(r.a) - rz * cos(r.a), px, pz) - (b.y + ry);
      if (low <= 0) continue;
      b.hit = max(b.hit, stop(b, rx, ry, rz, 0, 1, 0, 0.1, 0.45) / 8);
      b.y += min(low, 0.3) * 0.3;
    }
  });
}
/**
 * Two cars touch. Each is { x, z, vx, vz, X, Z, long, half, mass } seen from above, with `body` when this computer moves it.
 * A friend's car is moved by the friend: it pushes ours, and theirs is pushed on the other side.
 */
export function hitCars(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  if (dx * dx + dz * dz > (a.long + b.long + 1) ** 2 || abs(a.y - b.y) > 1.3) return 0;
  // The direction in which they overlap least.
  let best = 1e9, nx = 0, nz = 0;
  for (const [p, q] of [[a.X[0], a.X[2]], [a.Z[0], a.Z[2]], [b.X[0], b.X[2]], [b.Z[0], b.Z[2]]]) {
    const l = hypot(p, q) || 1, x = p / l, z = q / l, reach = (o) => abs(o.X[0] * x + o.X[2] * z) * o.half + abs(o.Z[0] * x + o.Z[2] * z) * o.long;
    const gap = dx * x + dz * z, over = reach(a) + reach(b) - abs(gap);
    if (over <= 0) return 0;
    if (over < best) { best = over; const k = gap < 0 ? -1 : 1; nx = x * k; nz = z * k; }
  }
  // They touch between the corners that reach furthest into each other.
  const deepest = (o, k) => { let n = 0, x = 0, z = 0, top = -1e9; const list = []; for (const e of [-1, 1]) for (const g of [-1, 1]) { const px = o.x + o.X[0] * e * o.half + o.Z[0] * g * o.long, pz = o.z + o.X[2] * e * o.half + o.Z[2] * g * o.long, h = (px * nx + pz * nz) * k; list.push([h, px, pz]); top = max(top, h); } for (const [h, px, pz] of list) if (h > top - 0.12) { n++; x += px; z += pz; } return [x / n, z / n, n]; };
  const pa = deepest(a, 1), pb = deepest(b, -1), use = pa[2] === 1 ? pa : pb[2] === 1 ? pb : [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2], ra = [use[0] - a.x, use[1] - a.z], rb = [use[0] - b.x, use[1] - b.z];
  const turn = (o) => o.body ? -o.body.wy : 0;             // to the right, seen from above
  const va = [a.vx - turn(a) * ra[1], a.vz + turn(a) * ra[0]], vb = [b.vx - turn(b) * rb[1], b.vz + turn(b) * rb[0]], vn = (vb[0] - va[0]) * nx + (vb[1] - va[1]) * nz;
  const give = (o, r) => o.body ? ease(o.body, r[0], 0, r[1], nx, 0, nz) : 1 / o.mass + (r[0] * nz - r[1] * nx) ** 2 / (o.mass * 1.9);
  if (vn < 0) {
    const j = -1.15 * vn / (give(a, ra) + give(b, rb)), tx = -nz, tz = nx, vt = (vb[0] - va[0]) * tx + (vb[1] - va[1]) * tz, f = clamp(-vt * 0.4 / (1 / a.mass + 1 / b.mass), -0.18 * j, 0.18 * j);
    if (a.body) { tell(a.body, ra[0], 0, ra[1], -nx, 0, -nz, -vn, abs(vt)); push(a.body, ra[0], 0, ra[1], -nx * j - tx * f, 0, -nz * j - tz * f); a.body.hit = max(a.body.hit, -vn / 6); }
    if (b.body) { tell(b.body, rb[0], 0, rb[1], nx, 0, nz, -vn, abs(vt)); push(b.body, rb[0], 0, rb[1], nx * j + tx * f, 0, nz * j + tz * f); b.body.hit = max(b.body.hit, -vn / 6); }
  }
  const move = min(best, 0.5) * 0.4, both = a.body && b.body ? 0.5 : 1;
  if (a.body) { a.body.x -= nx * move * both; a.body.z -= nz * move * both; }
  if (b.body) { b.body.x += nx * move * both; b.body.z += nz * move * both; }
  return max(0, -vn);
}
