// Puts the model of a car where the car is.
import * as THREE from 'three';
import { sin, cos, min, max, mix, abs, clamp } from '../util/math.js';
import { beside, road, firm, M, lakeAt, ROAD } from '../maps/course.js';
import { moveWing } from '../physics/wing.js';
import { showMoves } from './moves.js';
import { addMark } from '../render/marks.js';
import { snowUniforms } from '../render/groundShader.js';

/** Puts the model of a car where the car is, with all four tires on the ground. */
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4();
export function pose(c, dt) {
  showWing(c, dt);
  if (c.sim && c.shown) poseBody(c, dt); else poseFlat(c, dt);
  showMoves(c, dt);
}
function poseFlat(c, dt) {
  const r = road(c.s), yaw = r.a + c.psi, sp = sin(c.psi), cp = cos(c.psi), { axle, track, tire } = c.spec;
  const at = c.wheels.map((w) => [c.d + w.d * cp + w.f * sp, c.s + w.f * cp - w.d * sp]);
  const h = at.map(([d, s]) => firm(d, s) - (M.snow && lakeAt(d, s) > 1 ? 0.03 * snowUniforms.uMarks.value : 0));
  // In the snow every wheel presses its mark, wider when the car slides and deeper beside the road. Tarmac only keeps the rubber of a slide.
  c.trail ??= at;
  c.trail = at.map(([d, s], i) => {
    const [d0, s0] = c.trail[i], half = c.spec.tw * 0.46 + min(abs(c.w) * 0.012, 0.09), off = beside(d, s);
    const press = M.snow ? clamp(0.72 + abs(c.w) * 0.03 + (abs(d) > ROAD ? 0.28 : 0), 0, 1) : off ? 0.8 : clamp(((c.slip ?? 0) - 1.6) * 0.32, 0, 0.9);
    return addMark(d0, s0, d, s, half, press) ? [d, s] : [d0, s0];
  });
  const nose = (h[0] + h[1] - h[2] - h[3]) / 2, side = (h[1] + h[3] - h[0] - h[2]) / 2;
  _z.set(-sin(yaw), -nose / (2 * axle), cos(yaw)).normalize();
  _x.set(cos(yaw), side / (2 * track), sin(yaw)).normalize();
  _y.crossVectors(_z, _x).normalize();
  _x.crossVectors(_y, _z);
  c.root.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  c.root.position.set(r.x + cos(r.a) * c.d, (h[0] + h[1] + h[2] + h[3]) / 4 + (c.lift > 0.03 ? c.lift : 0), r.z + sin(r.a) * c.d);
  const soft_ = c.spec.open ? 0.35 : c.spec.level > 1 ? 0.6 : 1;
  c.body.rotation.set(c.dip * soft_, 0, c.roll * soft_);
  c.rim.rotation.z = -c.steer * 1.6; c.arms();
  for (const w of c.wheels) {
    if (w.front) w.turn.rotation.y = -clamp(c.steer * 0.5 / (1 + abs(c.u) * 0.03) - c.w * 0.02, -0.5, 0.5);
    w.spin.rotation.x -= (c.u / tire) * dt;
  }
}

/** The wing at the back. A friend's car and a replay have no body here: their wing goes by what the car does. */
function showWing(c, dt) {
  const w = c.wing;
  if (c.sim) { w.up = c.sim.up; w.flap = c.sim.flap; } else { w.up ??= 0; w.flap ??= 0; if (dt > 0) moveWing(w, c.u, c.slowing ? 1 : 0, dt); }
  const burns = c.sim ? c.sim.nitro : !!c.burns && !!c.far;
  c.flame.visible = burns;
  if (burns) for (const [i, o] of c.flame.children.entries()) o.scale.set(1, 1, 0.75 + 0.35 * Math.random() + (i % 2) * 0.2);
  w.lift.position.y = w.y + w.rise * max(w.up, w.flap);
  w.tilt.rotation.x = -mix(mix(w.turn[0], w.turn[1], w.up), w.turn[2], w.flap);
}

/** The same for a car with a body: its springs and its slides are real. */
function poseBody(c, dt) {
  const b = c.sim, { p, q, travel, spin } = c.shown, { tire, tw } = c.spec, t = b.tune;
  c.root.quaternion.fromArray(q);
  c.root.position.set(0, -t.cg, -t.cgBack).applyQuaternion(c.root.quaternion).add(_x.fromArray(p));
  if (M.snow) c.root.position.y -= 0.02 * snowUniforms.uMarks.value;
  // The springs lean the car a little; the picture shows a bit more of it, so it can be felt.
  const lean = t.cg > 0.35 ? 1.1 : 0.4;
  c.body.rotation.set(-(travel[0] + travel[1] - travel[2] - travel[3]) / (4 * t.axle) * lean, 0, -(travel[1] + travel[3] - travel[0] - travel[2]) / (4 * t.track) * lean);
  c.rim.rotation.z = -b.angle * 2.6; c.arms();
  const sp = sin(c.psi), cp = cos(c.psi);
  c.trail ??= c.wheels.map(() => null);
  c.wheels.forEach((w, i) => {
    const on = b.wheels[i], d = c.d + w.d * cp + (w.f + t.cgBack) * sp, s = c.s + (w.f + t.cgBack) * cp - w.d * sp, last = c.trail[i];
    if (w.front) w.turn.rotation.y = -b.angle;
    w.turn.position.y = tire + clamp(travel[i], -0.16, 0.14);
    w.spin.rotation.x -= clamp(spin[i], -90, 90) * dt;       // faster than this the eye sees nothing but a blur
    if (!on.touch || !last) { c.trail[i] = on.touch ? [d, s] : null; return; }
    const off = !M.open && abs(d) > ROAD + 0.2, slide = on.slide, half = tw * 0.46 + min(abs(b.w) * 0.012, 0.09);
    const press = M.snow ? clamp(0.7 + slide * 0.03 + (abs(d) > ROAD ? 0.28 : 0), 0, 1) : off || on.surface.loose ? 0.8 : clamp((slide - 1.4) * 0.16, 0, 0.9) * min(on.load / on.rated, 1.2);
    if (addMark(last[0], last[1], d, s, half, press)) c.trail[i] = [d, s];
  });
}
