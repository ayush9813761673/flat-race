// The driver in the cars of the computer. `all` are the cars in the race, `you` is the player's. No three.js.
import { sin, cos, abs, clamp, min, max, sqrt, hypot, mix, exp } from '../util/math.js';
import { M, LOOP, path, road, ROAD, wrap } from '../maps/course.js';
import { gripOf } from '../physics/classic.js';
import { heightAt, surfaceAt, weather, weatherGrip } from '../physics/surface.js';
import { TUNING } from '../physics/tuning/index.js';
import { onCut } from '../maps/tricks.js';
import { G, helpOf, sideways, spare } from '../physics/body.js';

/** The part of the road this driver wants, and how it goes round others. */
function laneOf(c, far, all) {
  const inner = ROAD - 1.4;
  if (c.cruise) return all.some((o) => o !== c && o.s > c.s && o.s - c.s < 26 && abs(o.d - 2.8) < 2.4 && o.u < 3) ? -1.6 : 2.8;      // traffic keeps to the right, and goes round who stands there
  let lane = clamp(c.grid.d * 0.8 + road(c.s + far).k * 90, -inner, inner);
  for (const o of all) if (o !== c && !o.gone && o.s > c.s && o.s - c.s < 22 && abs(o.d - lane) < 2 && o.u < c.u + 1) lane = o.d > 0 ? o.d - 3 : o.d + 3;
  return c.done ? c.grid.d : clamp(lane, -inner, inner);
}
/** After this many seconds of hardly moving a car needs help. */
export const STUCK = 7;
/**
 * How strong the computer cars are. pace: share of their speed in bends, for the slower and the fast cars.
 * power: the most gas they give. tow: how much a slipstream helps them. catchUp: how much they speed up when behind you. wait: how far they slow down when ahead.
 */
export const LEVELS = {
  easy: { pace: [0.84, 0.81], power: 0.8, catchUp: 1, wait: 0.72, tow: 0.3 },
  normal: { pace: [0.95, 0.92], power: 0.93, catchUp: 1.02, wait: 0.86, tow: 0.7 },
  hard: { pace: [1, 1], power: 1, catchUp: 1.07, wait: 0.86, tow: 1 },
};
const paceOf = (c, level) => level.pace[c.spec.level > 1 ? 1 : 0];
const nearPlayer = (c, you, level) => you && c !== you && !you.out ? clamp(1 - (c.s - you.s - 15) * 0.0012, level.wait, level.catchUp) : 1;       // stay near the player
/** Light brake help: as HELP, but it lets you take more speed into a bend, and is softer. */
const LIGHT = { brake: 0.98, fastBrake: 0.93, look: 0.3 };
/** Brake help: slows a person's car in time for the next bend. `how`: 'strong' or 'light'; true was saved before there were two. */
export function brakeHelp(c, input, how = c.sim.assist.braking, road = helpOf(c.sim.assist)) {
  if (input.hand > 0.5 || c.u < 8 || onCut(c.sim)) return input;
  const light = how === 'light', help = light ? LIGHT : road;
  const plan = speedPlan(c.spec.id), over = c.u - min(plan[Math.floor(wrap(c.s + c.u * 0.1))], plan[Math.floor(wrap(c.s + c.u * help.look))]) * (c.spec.level > 1 ? help.fastBrake : help.brake);
  // First it takes the gas back bit by bit, and only then it brakes.
  if (light) {
    const early = surfaceAt(c.sim.d, c.s, c.sim.x, c.sim.z).loose ? 1 : 0, much = over + early;         // gravel and snow need more room
    return much > 0 ? { ...input, gas: input.gas * max(0, 1 - much / 1.5), brake: max(input.brake, clamp((much - 1) / 6, 0, 0.9)) } : input;
  }
  // Strong help also slows a car that is about to run wide.
  const wide = help.ahead && c.u > 14 ? abs(c.sim.d + sideways(c.sim) * help.ahead) - (M.road - 0.9) : 0;
  if (wide > 0 && M.open) {
    // On gravel gently: tires that brake with all they have cannot steer back.
    const q = surfaceAt(c.sim.d, c.s, c.sim.x, c.sim.z), t = TUNING[c.spec.id], mu = t.grip * t.loose * q.mu * weatherGrip(q);
    if (q.loose) return { ...input, gas: 0, brake: max(input.brake, min(wide * 0.35, 0.5 * spare(c.sim, mu) * mu / t.brakes)) };
  }
  if (wide > 0) return { ...input, gas: 0, brake: max(input.brake, min(wide * 0.35, 0.6), over > 0.5 ? clamp(over / 5, 0.15, 1) : 0) };
  return over > 0.5 ? { ...input, gas: 0, brake: max(input.brake, clamp(over / 5, 0.15, 1)) } : input;
}

/** For the classic handling: looks ahead, brakes in time for bends, keeps its lane. */
export function pilotClassic(c, all, you, level = LEVELS.hard) {
  const hold = gripOf(c, false), stop = (M.snow ? 13 : c.spec.brakes) * 0.62;
  let speed = c.spec.top * 0.95;
  for (let a = 4; a < 24 + c.u * 2.4; a += 10) speed = min(speed, sqrt(12.2 * hold / max(abs(road(c.s + a).k), 1e-4) + 2 * stop * max(0, a - 8)));
  speed *= (c.skill ?? c.grid.skill) * paceOf(c, level);
  speed *= nearPlayer(c, you, level);
  if (c.done) speed = min(speed, 22);
  const lane = laneOf(c, 25, all), k = road(c.s + c.u * 0.12).k, u = max(c.u, 1);
  const want = k * u - c.psi * 2.4 + clamp((lane - c.d) * 0.1, -0.2, 0.2);
  return { gas: c.u < speed ? level.power : 0, brake: c.u > speed + 1.5 ? clamp((c.u - speed) / 6, 0.2, 1) : 0, hand: 0, steer: clamp(want / min(u * 0.3, 19 * hold / u), -1, 1) };
}

const plans = new Map(), high = (s) => { const r = road(s); return heightAt(0, s, r.x, r.z); };
/** The fastest a car can be at every metre of this map: what its tires hold in the bend, and what its brakes can still do before it. */
export function speedPlan(id) {
  const key = `${path.id ?? M.id}:${M.look}:${id}:${weather.wet.toFixed(1)}:${weather.snowy.toFixed(1)}`, known = plans.get(key);
  if (known) return known;
  const t = TUNING[id], v = new Float32Array(LOOP), holds = new Float32Array(LOOP), bend = new Float32Array(LOOP), down = new Float32Array(LOOP);
  for (let s = 0; s < LOOP; s++) {
    let mu = 9, k = 0;
    for (const d of [-1.5, 0, 1.5]) { const q = surfaceAt(d, s); mu = min(mu, t.grip * (q.loose ? t.loose : t.tarmac) * q.mu * weatherGrip(q)); }
    for (let i = -6; i <= 6; i += 3) k += road(s + i).k / 5;
    holds[s] = mu;
    // Over a hilltop a car gets light, and holds less.
    const light = M.open ? min(0, high(s + 12) + high(s - 12) - 2 * high(s)) / 144 : 0;
    bend[s] = abs(k); down[s] = M.open ? (high(s) - high(s + 10)) / 10 : 0;
    // Grip is shared: what pushes the car against the air is missing in the bend. Snow and gravel on hills show it, flat tarmac hardly.
    const need = M.open ? hypot(k, t.drag / t.mass) : abs(k);
    v[s] = min(110, sqrt(mu * 0.84 * G / max(need - mu * 0.8 * t.down / t.mass - mu * 0.84 * light, 1e-4)));
  }
  for (let n = 0; n < 2 * LOOP; n++) {
    const s = LOOP - 1 - n % LOOP, next = v[(s + 1) % LOOP], air = t.drag * next * next / t.mass;
    // Brakes too get only what the bend leaves over, and downhill the car pushes on.
    const left = M.open ? sqrt(max(0.06, 1 - (next * next * bend[s] / (holds[s] * G + holds[s] * 0.8 * t.down * next * next / t.mass)) ** 2)) : 1;
    const a = max(min(holds[s], t.brakes) * G * 0.66 * left + air - G * down[s], 0.4);
    v[s] = min(v[s], sqrt(next * next + 2 * a));
  }
  plans.set(key, v);
  return v;
}
/** For the new handling. It aims at a point ahead on its lane, and knows how fast it may be everywhere. */
export function pilot(c, all, you, level = LEVELS.hard) {
  const b = c.sim, t = TUNING[c.spec.id], plan = speedPlan(c.spec.id), v = max(c.u, 1);
  let speed = min(plan[Math.floor(wrap(c.s + v * 0.08))], plan[Math.floor(wrap(c.s + v * 0.2))]) * (c.skill ?? c.grid.skill) * paceOf(c, level) * nearPlayer(c, you, level);
  const far = 5 + v * 0.42, lane = c.lane = mix(laneOf(c, far + 8, all), c.lane ?? c.d, exp(-1.6 / 60)), r = road(c.s), q = road(c.s + far);
  const dx = q.x + cos(q.a) * lane - r.x - cos(r.a) * c.d, dz = q.z + sin(q.a) * lane - r.z - sin(r.a) * c.d, yaw = r.a + c.psi;
  const right = dx * cos(yaw) + dz * sin(yaw), ahead = dx * sin(yaw) - dz * cos(yaw), k = 2 * right / max(dx * dx + dz * dz, 9);
  if (c.done) speed = min(speed, 22);
  if (c.cruise) { speed = min(speed, c.cruise); for (const o of all) if (o !== c && o.s > c.s && o.s - c.s < 7 + v * 1.3 && abs(o.d - c.d) < 2.3) speed = min(speed, max(o.u - 1, o.u < 3 && abs(c.d) < 2 ? 5 : 0)); }
  if (abs(c.d) > ROAD) speed = min(speed, 30);              // on the grass, gently back
  let angle = Math.atan(2 * t.axle * k) + k * v * v / G * 0.035 + clamp(Math.atan2(c.w, max(v, 6)), -0.5, 0.5) * 0.7;
  if (ahead < 0) angle = clamp(right, -1, 1) * t.lock;
  const over = c.u - speed;
  // Turned round or against a wall: backwards for a moment.
  // It gives the car two seconds to get going, for on ice that takes a while. If going backwards does not help either, it is put back on the road after STUCK seconds.
  c.stuck = c.done || c.u >= 1.5 ? 0 : c.stuck + 1 / 60;
  if (c.stuck > 2 && c.stuck < 3.8) return { gas: 0, brake: 1, hand: 0, steer: 0, angle: b.gear < 0 ? -clamp(right, -1, 1) * t.lock : angle };
  // On hills and gravel: sliding sideways, it eases off both pedals until the tires hold again.
  const calm = M.open ? clamp(1 - (abs(c.w) - 2) / 3, 0.15, 1) : 1;
  return { gas: over < 0 ? clamp(-over / 1.5, 0.15, 1) * level.power * calm : 0, brake: over > 0.6 ? clamp(over / 5, 0.1, 1) * max(calm, 0.35) : 0, hand: 0, steer: 0, angle };
}
