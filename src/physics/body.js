// A car as a stiff body on four springs. No three.js.
// Axes of the world: y is up. Axes of the car: x right, y up, z backwards, from its centre of gravity.
import { abs, clamp, cos, hypot, max, min, mix, sign, sin, sqrt } from '../util/math.js';
import { M, path, road } from '../maps/course.js';
import { heightAt, surfaceAt, weatherGrip } from './surface.js';
import { tireForce, PEAK_ANGLE } from './tire.js';
import { drive, fullTorque, shift } from './drivetrain.js';
import { moveWing, WING } from './wing.js';
import { burn } from './nitro.js';
import { airLeft } from './slipstream.js';
import { onCut } from '../maps/tricks.js';
import { hitGround, hitLand, hitWalls } from './contact.js';

export const G = 9.81, STEP = 1 / 240;
export const ASSISTS = { gears: 'auto', abs: true, traction: true, stability: true, steering: true };
// Two strengths of help. follow: share of a bend the road help takes by itself. turn: how much a key adds (m/s²).
// straight: how hard it lines the car up. edge: how hard it leans back in, ahead: how many seconds early. hold: 1 when a key cannot push you off the road.
// ease: 1 when the gas eases off while the front tires have no grip left to turn with.
// brake and fastBrake: how much of the possible speed the brake help lets slow and fast cars take into a bend.
export const HELP = {
  strong: { follow: 1, turn: 6.5, straight: 1.4, edge: 4, hold: 1, ease: 1, ahead: 0.6, brake: 0.93, fastBrake: 0.87, look: 0.3 },
  free: { follow: 1, turn: 6.5, straight: 1.4, edge: 1.2, hold: 0, ease: 1, ahead: 0.3, brake: 0.93, fastBrake: 0.87, look: 0.3 },       // driving freely: strong, but you can leave the road
  light: { follow: 0.6, turn: 7, straight: 1.4, edge: 1, hold: 0, ease: 0, ahead: 0, brake: 0.97, fastBrake: 0.92, look: 0.3 },
};
/** The help these settings ask for. `road` is 'strong', 'light' or false; true was saved before there were two. */
export const helpOf = (assist) => HELP[assist.road === true ? 'strong' : assist.road] ?? HELP.light;

/** A new car with these numbers from tuning/. */
export function createBody(tune, assist = ASSISTS) {
  const b = {
    tune, assist: { ...assist },
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,                 // place and speed of the centre of gravity
    qx: 0, qy: 0, qz: 0, qw: 1, wx: 0, wy: 0, wz: 0,       // how it is turned, and how fast it turns (world axes)
    X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1],              // the axes of the car in the world
    d: 0, s: 0, psi: 0, u: 0, w: 0, height: 0,             // the same on the course
    steer: 0, angle: 0, gear: 1, rpm: tune.engine.idle ?? 0, shifting: 0, sinceShift: 9, load: 0, speed: 0,
    up: 0, flap: 0, tank: 1, nitro: false, boost: 1, tow: 0, normal: [0, 1, 0], air: 0, landed: 0, hit: 0, flipped: 0, slide: 0,
    wheels: Array.from({ length: 4 }, (_, i) => ({
      x: (i % 2 ? 1 : -1) * tune.track, z: (i < 2 ? -1 : 1) * tune.axle - tune.cgBack, front: i < 2,
      spin: 0, turn: 0, press: 0, load: 0, ground: 0, touch: true, torque: 0, inertia: tune.wheelInertia, slip: 0, side: 0, ratio: 0, slipAngle: 0, slide: 0, surface: null, d: 0, s: 0, travel: 0,
    })),
  };
  b.inertia = [tune.mass * tune.spread[0], tune.mass * tune.spread[1], tune.mass * tune.spread[2]];
  // Springs from how fast the body should bob, dampers from how quickly that should end.
  b.frontShare = (tune.axle - tune.cgBack) / (2 * tune.axle);              // share of the weight on the front wheels
  for (const w of b.wheels) {
    const m = tune.mass * (w.front ? b.frontShare : 1 - b.frontShare) / 2, spring = tune.spring[w.front ? 0 : 1];
    w.rated = m * G; w.k = m * (2 * Math.PI * spring) ** 2; w.c = 2 * tune.damping * sqrt(w.k * m); w.sag = m * G / w.k; w.press = w.sag;
  }
  return b;
}
/** Puts a car down on the course, at rest or rolling at speed u. */
export function placeBody(b, d, s, psi = 0, u = 0) {
  const r = road(s), yaw = r.a + psi, t = b.tune;
  b.x = r.x + cos(r.a) * d; b.z = r.z + sin(r.a) * d;
  const lift = (e) => { const x = b.x + sin(yaw) * e, z = b.z - cos(yaw) * e; return heightAt(d + sin(psi) * e, s + cos(psi) * e, x, z); }, f = lift(t.axle), g = lift(-t.axle), pitch = Math.atan2(f - g, 2 * t.axle);
  b.y = (f + g) / 2 + t.cg;
  // Turn about y first, then lift the nose.
  const cy = cos(-yaw / 2), sy = sin(-yaw / 2), cp = cos(pitch / 2), sp = sin(pitch / 2);
  b.qw = cy * cp; b.qx = cy * sp; b.qy = sy * cp; b.qz = -sy * sp;
  b.vx = sin(yaw) * u; b.vz = -cos(yaw) * u; b.vy = 0; b.wx = b.wy = b.wz = 0;
  b.d = d; b.s = s; b.psi = psi; b.u = u; b.w = 0; b.steer = b.angle = 0; b.gear = 1; b.shifting = 0; b.sinceShift = 9; b.air = b.flipped = b.up = b.flap = 0; b.nitro = false; b.boost = 1; b.normal = [0, 1, 0]; b.speed = u;
  for (const w of b.wheels) { w.spin = u / t.tire; w.press = w.sag; w.touch = true; w.turn = 0; w.slip = w.slide = w.side = 0; }
  axes(b); locate(b);
}
function axes(b) {
  const { qx: x, qy: y, qz: z, qw: w, X, Y, Z } = b;
  X[0] = 1 - 2 * (y * y + z * z); X[1] = 2 * (x * y + w * z); X[2] = 2 * (x * z - w * y);
  Y[0] = 2 * (x * y - w * z); Y[1] = 1 - 2 * (x * x + z * z); Y[2] = 2 * (y * z + w * x);
  Z[0] = 2 * (x * z + w * y); Z[1] = 2 * (y * z - w * x); Z[2] = 1 - 2 * (x * x + y * y);
}
/** Finds the place on the course nearest to where the car was a moment ago, so laps keep counting. */
export function locate(b) {
  let r;
  for (let i = 0; i < 3; i++) {
    r = road(b.s);
    const ex = b.x - r.x, ez = b.z - r.z, along = ex * sin(r.a) - ez * cos(r.a);
    b.d = ex * cos(r.a) + ez * sin(r.a);
    b.s += clamp(along / max(0.3, 1 - b.d * r.k), -5, 5);
    if (abs(along) < 1e-4) break;
  }
  const yaw = Math.atan2(-b.Z[0], b.Z[2]);
  b.psi = Math.atan2(sin(yaw - r.a), cos(yaw - r.a));
  b.speed = -(b.vx * b.Z[0] + b.vy * b.Z[1] + b.vz * b.Z[2]);
  const l = hypot(b.Z[0], b.Z[2]) || 1;
  b.u = -(b.vx * b.Z[0] + b.vz * b.Z[2]) / l;
  b.w = (-b.vx * b.Z[2] + b.vz * b.Z[0]) / l * -1;
  b.height = b.y - b.tune.cg - heightAt(b.d, b.s, b.x, b.z);
}
/** An impulse (j times a direction) at a point r from the centre of gravity. */
export function push(b, rx, ry, rz, jx, jy, jz) {
  const m = b.tune.mass;
  b.vx += jx / m; b.vy += jy / m; b.vz += jz / m;
  turnBy(b, ry * jz - rz * jy, rz * jx - rx * jz, rx * jy - ry * jx);
}
/** Changes the turning by an angular impulse in world axes. */
function turnBy(b, tx, ty, tz) {
  const { X, Y, Z, inertia: I } = b, a = (tx * X[0] + ty * X[1] + tz * X[2]) / I[0], c = (tx * Y[0] + ty * Y[1] + tz * Y[2]) / I[1], e = (tx * Z[0] + ty * Z[1] + tz * Z[2]) / I[2];
  b.wx += X[0] * a + Y[0] * c + Z[0] * e; b.wy += X[1] * a + Y[1] * c + Z[1] * e; b.wz += X[2] * a + Y[2] * c + Z[2] * e;
}
/** How easily a push at r in direction n moves that point: 1 / mass, as felt there. */
export function ease(b, rx, ry, rz, nx, ny, nz) {
  const { X, Y, Z, inertia: I } = b, tx = ry * nz - rz * ny, ty = rz * nx - rx * nz, tz = rx * ny - ry * nx;
  return 1 / b.tune.mass + (tx * X[0] + ty * X[1] + tz * X[2]) ** 2 / I[0] + (tx * Y[0] + ty * Y[1] + tz * Y[2]) ** 2 / I[1] + (tx * Z[0] + ty * Z[1] + tz * Z[2]) ** 2 / I[2];
}

/**
 * Road help: with no key held the car goes with the road, and a key moves you across it.
 * Near the edge it leans back in. It never asks the front tires for more than they hold.
 */
function alongRoad(b, peak) {
  const t = b.tune, help = helpOf(b.assist), v = max(b.speed, 6);
  if (b.air > 0.05) return Math.atan2(b.w, v);              // in the air the wheels point where the car flies, so it lands straight
  const r = road(b.s + v * 0.2), d = b.d + sideways(b) * help.ahead, out = abs(d) - (M.road - 1.5);
  // Near the edge a key that points off the road counts less and less.
  const steer = out > 0 && b.steer * d > 0 ? b.steer * (1 - help.hold * min(out / 1.2, 1)) : b.steer;
  let yaw = v * r.k / max(0.3, 1 - b.d * r.k) * help.follow + steer * min(1.2, help.turn / v) - (1 - abs(steer)) * b.psi * help.straight;
  if (out > 0) yaw -= sign(d) * min(out, 2) * clamp(b.psi * sign(d) + 0.12, 0, 0.4) * help.edge;
  const follow = Math.atan2(b.w + b.yawRate * t.axle, max(b.speed, 4)) * 0.94;
  const angle = Math.atan(2 * t.axle * yaw / v) + yaw * v / G * 0.035 + clamp(Math.atan2(b.w, v), -0.5, 0.5) * 0.7;
  return clamp(angle, follow - peak * 1.15, follow + peak * 1.15);
}
/** How fast the car moves across the road, to the right, in metres a second. */
export const sideways = (b) => b.u * sin(b.psi) + b.w * cos(b.psi);
/** Turns what the player wants into the angle of the front wheels. */
function steering(b, input, dt) {
  const t = b.tune, v = abs(b.speed), rate = input.analog ? 14 : input.steer * b.steer < 0 || abs(input.steer) < abs(b.steer) ? 9 : 4.5 - 2 * min(v / 70, 1);
  b.steer += clamp(input.steer - b.steer, -rate * dt, rate * dt);
  let want;
  if (input.angle !== undefined) want = input.angle;       // the computer knows the angle it wants
  else {
    const peak = PEAK_ANGLE * (b.wheels[0].surface?.peak ?? 1);
    // Not with the handbrake, not backwards, and not after a spin: then the wheels are all yours.
    if (b.assist.road && b.speed > 3 && !(input.hand > 0.5) && abs(b.psi) < 1.3 && !onCut(b)) want = alongRoad(b, peak);
    else if (b.assist.steering && b.speed > 0) {
      // The wheels follow the way the front of the car moves, and steering adds as much slip as the tires can use.
      const side = b.w + b.yawRate * t.axle, follow = Math.atan2(side, max(b.speed, 4)) * (input.hand > 0.5 ? 0.6 : 0.94);
      want = follow + b.steer * mix(t.lock, peak * 1.12, min(v / 9, 1));
    } else want = b.steer * min(t.lock, 2 * t.axle * 16 / max(v * v, 1) + peak * 1.5);
  }
  want = clamp(want, -t.lock, t.lock);
  b.angle += clamp(want - b.angle, -7 * dt, 7 * dt);
}

const F = [0, 0, 0], T = [0, 0, 0], NONE = { gas: 0, brake: 0, hand: 0, steer: 0 };
/** The share of the grip that the bend here, and just ahead, leaves for gas and brakes. */
export function spare(b, mu) {
  const v = max(b.speed, 1), k = max(abs(road(b.s).k), abs(road(b.s + v * 0.5).k));
  return sqrt(max(0.04, 1 - min(1, v * v * k / (mu * G)) ** 2));
}
/** Moves one car by one fixed step. Input: gas, brake and hand from 0 to 1, steer from -1 to 1. */
export function stepBody(b, input = NONE, dt = STEP) {
  const t = b.tune, { X, Y, Z, wheels, assist } = b, m = t.mass, g = b.normal;
  b.yawRate = -(b.wx * Y[0] + b.wy * Y[1] + b.wz * Y[2]);  // to the right is positive
  shift(b, input, b.speed, dt);
  steering(b, input, dt);
  const back = b.gear < 0, gas = back ? input.brake : input.gas, brake = back ? input.gas : input.brake;
  const r = road(b.s), sa = sin(r.a), ca = cos(r.a), bend = max(0.3, 1 - b.d * r.k);

  // 1. Springs.
  let touching = 0;
  for (const w of wheels) {
    const y = t.tire + 0.3 - t.cg, px = X[0] * w.x + Y[0] * y + Z[0] * w.z, py = X[1] * w.x + Y[1] * y + Z[1] * w.z, pz = X[2] * w.x + Y[2] * y + Z[2] * w.z;
    w.d = b.d + px * ca + pz * sa; w.s = b.s + (px * sa - pz * ca) / bend;
    const wx = b.x + px, wz = b.z + pz, h = w.ground = heightAt(w.d, w.s, wx, wz);
    const dist = (b.y + py - h) / max(Y[1], 0.35), press = 0.3 + w.sag - (dist - t.tire);
    w.surface = surfaceAt(w.d, w.s, wx, wz);
    const was = w.press;
    w.touch = press > 0 && Y[1] > 0.2;
    w.press = clamp(press, 0, w.sag + t.travel + 0.12);
    w.speed = clamp((w.press - was) / dt, -4, 4);
    w.travel = w.press - w.sag;                             // for the picture: up is positive
    const reach = w.touch ? dist : t.tire + 0.3 + w.sag;
    w.rx = px - Y[0] * reach; w.ry = py - Y[1] * reach; w.rz = pz - Y[2] * reach;
    touching += w.touch;
  }
  // The ground under the car leans as its four contact points do.
  if (touching > 2) {
    const [a, c, e, f] = wheels, nose = (a.ground + c.ground - e.ground - f.ground) / (4 * t.axle), side = (c.ground + f.ground - a.ground - e.ground) / (4 * t.track);
    const l = hypot(Z[0], Z[2]) || 1, fx = -Z[0] / l, fz = -Z[2] / l, nx = -nose * fx + side * fz, nz = -nose * fz - side * fx, n = hypot(nx, 1, nz);
    g[0] = nx / n; g[1] = 1 / n; g[2] = nz / n;
  }
  const roll = [wheels[1].press - wheels[0].press, wheels[3].press - wheels[2].press];
  let fall = 0;
  wheels.forEach((w, i) => {
    if (!w.touch) { w.load = 0; return; }
    const over = max(0, w.press - w.sag - t.travel), bar = (i % 2 ? 1 : -1) * roll[i >> 1] * w.k * t.bars[i >> 1];
    w.load = max(0, w.k * w.press + bar + w.c * w.speed * (w.speed > 0 ? 0.85 : 1.15) + over * w.k * 9 + (over > 0 ? w.c * 2 * max(w.speed, 0) : 0));
    w.load = min(w.load, w.rated * 9);
    fall += w.load;
  });

  // 2. Pedals, with help.
  burn(b, input.nitro > 0.5 && !back && gas > 0.4 && brake < 0.1, dt);
  const v2 = b.speed * b.speed, grip = (w) => t.grip * (w.surface.loose ? t.loose : t.tarmac) * w.surface.mu * weatherGrip(w.surface);
  let push_ = gas;
  if (assist.traction && gas > 0 && b.gear && input.hand < 0.5) {
    // No more torque than the driven tires can carry, a little less while they also hold the car in a bend.
    const share = t.drive.front, can = (i) => { const w = wheels[i]; return grip(w) * w.load * sqrt(max(0.12, 1 - min(1, w.side ** 2) * 0.92)) * t.tire; };
    const most = min(share ? (can(0) + can(1)) / share : 1e9, share < 1 ? (can(2) + can(3)) / (1 - share) : 1e9) * 1.02, full = fullTorque(b, gas);
    if (gas * full > most) push_ = most / full;
  }
  if (assist.stability && input.hand < 0.5 && b.speed > 8) push_ *= clamp(1.35 - abs(Math.atan2(b.w, b.speed)) * 2.2, 0.25, 1);
  if (assist.road && helpOf(assist).ease && input.hand < 0.5 && b.speed > 12) {
    const used = (abs(wheels[0].slipAngle) + abs(wheels[1].slipAngle)) / 2 / (PEAK_ANGLE * (wheels[0].surface.peak ?? 1));
    push_ *= clamp(1 - (used - 0.7) / 0.3, 0, 1);
    // On the festival's gravel a strong engine could use all the grip there is. Part of it is kept for the bend.
    const mu = grip(wheels[0]);
    if (M.open && wheels[0].surface.loose) push_ = min(push_, 0.7 * spare(b, mu) * mu * m * G * t.tire / fullTorque(b, 1));
  }
  drive(b, push_, dt);

  // 3. Tires.
  F[0] = F[1] = F[2] = T[0] = T[1] = T[2] = 0;
  const add = (w, x, y, z) => { F[0] += x; F[1] += y; F[2] += z; T[0] += w.ry * z - w.rz * y; T[1] += w.rz * x - w.rx * z; T[2] += w.rx * y - w.ry * x; };
  let slide = 0;
  for (const w of wheels) {
    w.turn = w.front ? b.angle : 0;
    const c = cos(w.turn), e = sin(w.turn), spinIn = w.inertia;
    const bt = brake * t.brakes * m * G * t.tire * (w.front ? t.bias : 1 - t.bias) / 2, ht = w.front ? 0 : input.hand * m * G * 0.75 * t.tire / 2 * 1.6;
    if (!w.touch || !w.load) {
      const drag = (bt + ht) * dt / spinIn;
      w.spin += w.torque * dt / spinIn; w.spin -= clamp(w.spin, -drag, drag); w.slip = w.slide = w.ratio = w.slipAngle = 0; w.side = 0;
      continue;
    }
    // Forwards along the ground, and to the right of it.
    let fx = -Z[0] * c + X[0] * e, fy = -Z[1] * c + X[1] * e, fz = -Z[2] * c + X[2] * e;
    const up = fx * g[0] + fy * g[1] + fz * g[2];
    fx -= g[0] * up; fy -= g[1] * up; fz -= g[2] * up;
    const l = 1 / (hypot(fx, fy, fz) || 1);
    fx *= l; fy *= l; fz *= l;
    const sx = fy * g[2] - fz * g[1], sy = fz * g[0] - fx * g[2], sz = fx * g[1] - fy * g[0];
    const cx = b.vx + b.wy * w.rz - b.wz * w.ry, cy = b.vy + b.wz * w.rx - b.wx * w.rz, cz = b.vz + b.wx * w.ry - b.wy * w.rx;
    const along = cx * fx + cy * fy + cz * fz, across = cx * sx + cy * sy + cz * sz;
    const mu = grip(w), { peak, fall: left, roll: rr, drag } = w.surface, R = t.tire, rated = w.rated;
    // The wheel can turn much faster than the car can: its speed is solved together with the force that slows it.
    const f0 = tireForce(w.load, rated, along, across, w.spin * R, mu, peak, left).fx, f1 = tireForce(w.load, rated, along, across, w.spin * R + 0.05, mu, peak, left).fx;
    const stiff = max(0, (f1 - f0) / 0.05) * R * R, D = spinIn + dt * stiff;
    let spin = w.spin + dt * (w.torque - f0 * R) / D;
    let stop = bt;
    if (assist.abs && bt > 0 && abs(along) > 2) stop = min(bt, R * mu * w.load * sqrt(max(0.1, 1 - min(1, w.side ** 2) * 0.9)) * 0.98);
    stop = (stop + ht) * dt / D;
    // While braking, the brake holds against the road too.
    spin -= clamp(spin, -stop, stop);
    w.spin = clamp(spin, -400, 400);
    const f = tireForce(w.load, rated, along, across, w.spin * R, mu, peak, left);
    w.slip = f.slip; w.side += (f.fy / (mu * w.load) - w.side) * 0.12; w.ratio = (w.spin * R - along) / max(abs(along), 3); w.slipAngle = Math.atan2(across, max(abs(along), 3)); w.slide = f.slip > 0.9 ? hypot(w.spin * R - along, across) : 0;
    slide = max(slide, w.slide);
    const hold = w.load * (rr * clamp(along, -1, 1) + drag * along), tx = f.fx - hold, ty = f.fy - (w.surface.loose ? w.load * drag * across : 0);
    w.fx = f.fx; w.fy = f.fy;
    add(w, g[0] * w.load + fx * tx + sx * ty, g[1] * w.load + fy * tx + sy * ty, g[2] * w.load + fz * tx + sz * ty);
  }
  b.slide = slide; b.braking = brake;

  // 4. Air.
  moveWing(b, b.speed, brake, dt);
  const v = hypot(b.vx, b.vy, b.vz), air = (t.drag * airLeft(b.tow, v) + t.wing * WING.stop * b.flap) * v, press = (t.down + t.wing * (WING.press * b.up + WING.brakePress * b.flap)) * v2;
  F[0] -= air * b.vx + Y[0] * press; F[1] -= air * b.vy + Y[1] * press; F[2] -= air * b.vz + Y[2] * press;
  F[1] -= m * G;
  if (press && touching) { const lean = press * (b.frontShare - t.downFront) * 2 * t.axle; T[0] += X[0] * lean; T[1] += X[1] * lean; T[2] += X[2] * lean; }
  if (assist.stability && touching > 2 && input.hand < 0.5 && b.speed > 6) {
    // Turns the car back when it turns faster than its front wheels ask for.
    const mu = grip(wheels[2]), most = mu * G * (1 + press / (m * G)) / max(b.speed, 6), want = clamp(b.speed * Math.tan(b.angle) / (2 * t.axle), -most, most), more = b.yawRate - want;
    if (more * Math.sign(b.yawRate || 1) > 0.06) { const k = clamp(more * 5, -2.2, 2.2) * b.inertia[1]; T[0] += Y[0] * k; T[1] += Y[1] * k; T[2] += Y[2] * k; }
  }
  if (!touching) { b.air += dt; const k = -b.inertia[0] * 0.8; T[0] += b.wx * k; T[1] += b.wy * k * 0.5; T[2] += b.wz * k; } else { b.landed = b.air > 0.12 ? min(1, b.air) : max(0, b.landed - dt * 3); b.air = 0; }

  // 5. Move.
  b.vx += F[0] / m * dt; b.vy += F[1] / m * dt; b.vz += F[2] / m * dt;
  turnBy(b, T[0] * dt, T[1] * dt, T[2] * dt);
  const spin = hypot(b.wx, b.wy, b.wz);
  if (spin > 12) { const k = 12 / spin; b.wx *= k; b.wy *= k; b.wz *= k; }
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  const { qx, qy, qz, qw, wx, wy, wz } = b, h = dt / 2;
  b.qx += h * (wx * qw + wy * qz - wz * qy); b.qy += h * (wy * qw + wz * qx - wx * qz); b.qz += h * (wz * qw + wx * qy - wy * qx); b.qw += h * (-wx * qx - wy * qy - wz * qz);
  const q = 1 / hypot(b.qx, b.qy, b.qz, b.qw);
  b.qx *= q; b.qy *= q; b.qz *= q; b.qw *= q;
  axes(b);
  b.hit = max(0, b.hit - dt * 4);
  hitGround(b);
  locate(b);
  if (M.open) { hitLand(b); if (abs(b.d) > 45 && !path.plain) rescue(b); } else hitWalls(b);
  // On its roof, or stuck on its side: back on the wheels after a moment.
  b.flipped = Y[1] < 0.35 && v < 4 ? b.flipped + dt : 0;
  if (b.flipped > 1.5 || !Number.isFinite(b.x + b.y + b.z)) rescue(b);
}
/** Puts a car back on the road, facing the right way. */
export function rescue(b) {
  if (path.plain) return placeBody(b, b.x || 0, -b.z || 0, b.psi || 0, 0);       // driving freely: upright where it is
  if (!Number.isFinite(b.s)) b.s = 0;
  if (!Number.isFinite(b.d)) b.d = 0;
  placeBody(b, clamp(b.d, -2.5, 2.5), b.s, 0, 0);
}
