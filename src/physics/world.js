// Joins the cars of the game to their bodies in body.js, and moves all of them in fixed steps.
import { abs, cos, hypot, mix, sin } from '../util/math.js';
import { road } from '../maps/course.js';
import { race, settings } from '../state.js';
import { me, racers } from '../cars/cars.js';
import { TUNING } from './tuning/index.js';
import { ASSISTS, createBody, locate, placeBody, STEP, stepBody } from './body.js';
import { hitCars } from './contact.js';
import { heightAt } from './surface.js';

export { STEP };
/** The body of a car this computer drives. It starts where the car is now. */
export function simOf(c) {
  if (c.sim) return c.sim;
  const b = c.sim = createBody(c.tune ?? TUNING[c.spec.id], c === me ? settings : undefined);
  placeBody(b, c.d, c.s, c.psi, c.u);
  return b;
}
/** Tells the game where the body is. */
export function read(c) {
  const b = c.sim;
  c.d = b.d; c.s = b.s; c.psi = b.psi; c.u = b.u; c.w = b.w; c.steer = b.angle / b.tune.lock; c.slip = b.slide; c.lift = Math.max(0, b.height);
}
export function moveCar(c, input, own) {
  const b = simOf(c);
  if (c === me) b.assist = own ? race.assist ?? settings : ASSISTS;
  stepBody(b, input);
  read(c);
}
/** Puts a car somewhere else on the course, keeping its speed. */
export function moveTo(c, s) {
  c.s = s; c.trail = c.truth = null;
  if (c.sim) { placeBody(c.sim, c.d, s, c.psi, c.u); read(c); }
}
const outline = (c) => {
  const b = c.sim, t = TUNING[c.spec.id];
  if (b) return { body: b, x: b.x, y: b.y, z: b.z, vx: b.vx, vz: b.vz, X: b.X, Z: b.Z, long: t.long, half: t.half, mass: t.mass };
  const r = road(c.s), a = r.a + c.psi, x = r.x + cos(r.a) * c.d, z = r.z + sin(r.a) * c.d, fx = sin(a), fz = -cos(a);
  return { body: null, x, z, y: heightAt(c.d, c.s, x, z) + (c.lift ?? 0) + t.cg, vx: fx * c.u - fz * c.w, vz: fz * c.u + fx * c.w, X: [-fz, 0, fx], Z: [-fx, 0, -fz], long: t.long, half: t.half, mass: t.mass };
};
/** Lets the cars bump into each other. */
export function hitAll() {
  const all = racers().filter((c) => !c.gone);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    if (!a.sim && !b.sim) continue;
    if (!hitCars(outline(a), outline(b))) continue;
    for (const c of [a, b]) if (c.sim) { locate(c.sim); read(c); }
  }
}

// The picture is drawn between two steps. `truth` keeps the real numbers while the car shows the ones in between.
const SHOWN = ['d', 's', 'u', 'w', 'steer', 'slip', 'lift', 'roll', 'dip'];
const copy = (c) => { const o = { psi: c.psi }; for (const k of SHOWN) o[k] = c[k]; const b = c.sim; if (b) { o.p = [b.x, b.y, b.z]; o.q = [b.qx, b.qy, b.qz, b.qw]; o.travel = b.wheels.map((w) => w.travel); o.spin = b.wheels.map((w) => w.spin); } return o; };
/** Before the steps of a picture: back to the real numbers. */
export function toTruth() { for (const c of racers()) if (c.truth) { const t = c.truth.now; c.psi = t.psi; for (const k of SHOWN) c[k] = t[k]; } }
/** Remembers a car after a step. */
export function remember(c) { c.truth = { was: c.truth?.now ?? copy(c), now: copy(c) }; }
/** After the steps: shows every car at part k of the way from the last step to this one. */
export function toShown(k) {
  for (const c of racers()) {
    if (!c.truth) continue;
    const { was, now } = c.truth;
    if (abs(now.s - was.s) > 5) continue;                   // it was put somewhere else
    for (const x of SHOWN) c[x] = mix(was[x], now[x], k);
    c.psi = was.psi + Math.atan2(sin(now.psi - was.psi), cos(now.psi - was.psi)) * k;
    if (!now.p || !was.p) { c.shown = null; continue; }
    const same = was.q.reduce((n, v, i) => n + v * now.q[i], 0) < 0 ? -1 : 1, q = was.q.map((v, i) => mix(v, now.q[i] * same, k)), l = hypot(...q);
    c.shown = { p: was.p.map((v, i) => mix(v, now.p[i], k)), q: q.map((v) => v / l), travel: was.travel.map((v, i) => mix(v, now.travel[i], k)), spin: now.spin };
  }
}
