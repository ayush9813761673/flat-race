// Engine, gears and differentials: from the pedal to the driven wheels. No three.js.
import { abs, clamp, max, min, mix } from '../util/math.js';

const RPM = 60 / (2 * Math.PI);
/** Torque of the engine at full gas, in Nm. A petrol engine follows its curve, an electric one is flat until its power is reached. */
export function torqueAt(t, rpm) {
  const e = t.engine;
  if (e.electric) return min(e.torque, e.power / (max(rpm, 1) / RPM)) * (rpm > e.redline ? 0 : 1);
  if (rpm > e.redline) return 0;
  const c = e.curve, x = clamp((rpm - e.idle) / (e.redline - e.idle), 0, 1) * (c.length - 1), i = min(Math.floor(x), c.length - 2);
  return e.torque * mix(c[i], c[i + 1], x - i);
}
export const ratioOf = (t, gear) => gear < 0 ? -t.gears[0] * t.final : gear ? t.gears[gear - 1] * t.final : 0;
/** Picks the gear, and says how far the clutch is closed. Manual: `input.shift` is +1 or -1 for one step. */
export function shift(b, input, speed, dt) {
  const t = b.tune, e = t.engine, R = t.tire;
  b.shifting = max(0, b.shifting - dt);
  b.sinceShift += dt;
  const go = (gear) => { if (gear === b.gear) return; b.gear = gear; b.shifting = e.electric ? 0 : t.shiftTime; b.sinceShift = 0; };
  // Standing still, the brake pedal becomes reverse, and gas goes forwards again.
  if (b.gear > 0 && speed < 0.6 && input.brake > 0.1 && input.gas < 0.05) return go(-1);
  if (b.gear < 0 && speed > -0.6 && input.gas > 0.05) return go(1);
  if (b.gear < 0 || e.electric) return;
  const rpmIn = (g) => abs(speed) / R * abs(ratioOf(t, g)) * RPM;
  if (b.assist.gears === 'manual') {
    if (input.shift > 0 && b.gear < t.gears.length) go(b.gear + 1);
    else if (input.shift < 0 && b.gear > 1 && rpmIn(b.gear - 1) < e.redline * 1.02) go(b.gear - 1);
    return;
  }
  if (b.sinceShift < 0.3) return;
  if (b.gear < t.gears.length && rpmIn(b.gear) > e.redline * (0.94 - 0.2 * (1 - input.gas))) go(b.gear + 1);
  else if (b.gear > 1 && rpmIn(b.gear - 1) < e.redline * (0.5 + 0.28 * max(input.gas, input.brake * 0.9))) go(b.gear - 1);
}
/** The speed where the air pushes as hard as the engine, in metres a second. */
export function topSpeed(t) {
  let best = 0;
  for (let g = 1; g <= t.gears.length; g++) for (let v = 20; v < 120; v += 0.5) {
    const ratio = ratioOf(t, g), rpm = v / t.tire * ratio * RPM;
    if (rpm < t.engine.redline && torqueAt(t, rpm) * ratio * t.efficiency / t.tire > t.drag * v * v + t.mass * 9.81 * 0.012) best = max(best, v);
  }
  return best;
}
/** Torque at all driven wheels together with the pedal down. */
export function fullTorque(b, gas) {
  const t = b.tune, e = t.engine;
  return max(1, torqueAt(t, max(b.rpm, e.electric ? 0 : e.idle + (e.launch - e.idle) * gas)) * abs(ratioOf(t, b.gear)) * t.efficiency * (b.boost ?? 1));
}
/** Torque at each wheel from the engine, and how much the engine adds to the inertia of a driven wheel. */
export function drive(b, gas, dt) {
  const t = b.tune, e = t.engine, w = b.wheels, ratio = ratioOf(t, b.gear), front = t.drive.front, n = front > 0 && front < 1 ? 4 : 2, first = front > 0 ? 0 : 2;
  let spin = 0;
  for (let i = first; i < first + n; i++) spin += w[i].spin / n;
  const wheelRpm = abs(spin * ratio) * RPM, launch = e.electric ? 0 : e.idle + (e.launch - e.idle) * gas;
  const open = b.shifting > 0, target = open ? max(e.idle, abs(ratio) * abs(b.speed) / t.tire * RPM) : max(launch, wheelRpm, e.electric ? 0 : e.idle);
  b.rpm = mix(target, b.rpm, Math.exp(-dt * (open ? 9 : 30)));
  let torque = 0;
  if (!open && ratio) {
    const rpm = max(launch, wheelRpm);
    torque = gas * torqueAt(t, rpm) * (b.boost ?? 1) - (1 - gas) * e.brake * min(wheelRpm / e.redline, 1.2) * Math.sign(spin * ratio || 0);
  }
  b.load = open ? 0 : gas;
  const all = torque * ratio * t.efficiency;
  for (let i = 0; i < 4; i++) {
    const axle = i < 2 ? front : 1 - front, other = w[i ^ 1], driven = axle > 0;
    w[i].torque = driven ? all * axle / 2 : 0;
    w[i].inertia = t.wheelInertia + (driven && !open ? e.inertia * ratio * ratio / n : 0);
    // The differential holds the faster wheel back and helps the slower one.
    if (driven) { const lock = t.drive.preload + t.drive.lock * abs(all) * axle / 2, pull = clamp((other.spin - w[i].spin) * w[i].inertia * 0.2 / dt, -lock, lock); w[i].torque += pull; }
  }
  if (n === 4 && t.drive.center) {                         // and between front and back
    const f = (w[0].spin + w[1].spin) / 2, r = (w[2].spin + w[3].spin) / 2, lock = t.drive.center * abs(all) / 4 + 40, pull = clamp((r - f) * w[0].inertia * 0.15 / dt, -lock, lock);
    w[0].torque += pull; w[1].torque += pull; w[2].torque -= pull; w[3].torque -= pull;
  }
}
