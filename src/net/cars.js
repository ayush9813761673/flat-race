// Sends our cars to friends, and shows theirs.
import { movesBits, movesFrom } from '../cars/moves.js';
import { cuts } from '../maps/tricks.js';
import { clamp, exp, cos, sin, abs, max, mix } from '../util/math.js';
import { path, road, M } from '../maps/course.js';
import { online } from '../state.js';
import { cars, me } from '../cars/cars.js';

export const say = (m) => { if (online.ws?.readyState === 1) online.ws.send(JSON.stringify(m)); };
export const seatOf = (c) => cars.indexOf(c);
/** Does this computer drive this car? */
export function mine(c) {
  const r = online.room;
  return !r || c === me || (r.host === r.seat && !r.racing.includes(seatOf(c)));
}
/** Sends the cars this computer drives. */
export function report(dt) {
  if (!online.room || (online.since += dt) < 0.05) return;
  online.since = 0;
  const n = (x) => +x.toFixed(3);
  say({ t: 'cars', c: cars.filter((c) => !c.out && mine(c)).map((c) => [seatOf(c), n(clamp(c.d, ...(!M.open ? [-80, 80] : path.plain ? [-1200, 1200] : [-59, 59]))), n(c.s), n(c.psi), n(clamp(c.u, -60, 119)), n(clamp(c.w, -60, 60)), n(clamp(c.steer, -1, 1)), n(clamp(c.lift, 0, 20)), +!!c.sim?.nitro + (c === me ? 2 * !!c.horn + movesBits(c) : 0)]) });
}
/** Moves a friend's car: on from the last news, and gently towards it. */
export function ghost(c, dt) {
  const f = c.far;
  if (!f) return;
  f.age += dt;
  if (f.age > 0.6) { f.u *= exp(-3 * dt); f.w *= exp(-3 * dt); }          // no news: let it roll out
  const along = (f.u * cos(f.psi) - f.w * sin(f.psi)) / max(0.3, 1 - f.d * road(f.s).k);
  f.s += along * dt;
  f.d = clamp(f.d + (f.u * sin(f.psi) + f.w * cos(f.psi)) * dt, ...(M.open ? [-1200, 1200] : cuts.length ? [-80, 80] : [-M.wall, M.wall]));
  if (abs(f.s - c.s) > 12 || abs(f.d - c.d) > 12) { c.s = f.s; c.d = f.d; c.trail = null; }
  const k = 1 - exp(-9 * dt), push = (f.u - c.u) / 8;
  c.s += along * dt + (f.s - c.s) * k * 0.5;
  c.burns = !!(f.does & 1); c.horn = !!(f.does & 2) && f.age < 0.6; if (f.does > 3 || c.moves) movesFrom(c, f.does);
  for (const x of ['d', 'u', 'w', 'steer', 'lift']) c[x] = mix(c[x], f[x], k);
  c.psi += Math.atan2(sin(f.psi - c.psi), cos(f.psi - c.psi)) * k;           // the short way round
  c.roll = mix(c.roll, clamp(c.steer * 0.06, -0.07, 0.07), k);
  c.dip = mix(c.dip, clamp(push * 0.05, -0.04, 0.035), k);
}
