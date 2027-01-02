// The mouse on the picture itself. In the menu: drag turns the car around, the wheel comes closer, a click on the car makes it do something.
// In a race: hold the left button to drive to where the cursor is, the right one to brake, the wheel button for nitro.
import * as THREE from 'three';
import { abs, clamp, exp, hypot, sign } from '../util/math.js';
import { cam, race } from '../state.js';
import { camera, renderer } from '../render/renderer.js';
import { me } from '../cars/cars.js';
import { dance, doors, flash } from '../cars/moves.js';
import { click } from '../audio/clicks.js';
import { photo } from '../modes/photo.js';
import { titled } from './feel.js';

export const mouse = { gas: 0, brake: 0, steer: 0, nitro: 0, on: false };
const stage = renderer.domElement, ray = new THREE.Raycaster(), box = new THREE.Box3(), at = new THREE.Vector2(), into = new THREE.Matrix4(), hitAt = new THREE.Vector3();
let drag = null;
const idle = () => race.state === 'ready' && !photo.on && !titled(), driving = () => (race.state === 'count' || race.state === 'go') && !photo.on;
/** Where on the car the cursor is, in metres from its middle, or null beside it. */
function onCar(e) {
  const { nose = 2.4, tail = 2.2, roof = 1.1 } = me.spec.form ?? {};
  box.min.set(-me.spec.wide / 2, 0, -nose); box.max.set(me.spec.wide / 2, roof, tail);
  ray.setFromCamera(at.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
  me.root.updateWorldMatrix(true, false);
  return ray.ray.applyMatrix4(into.copy(me.root.matrixWorld).invert()).intersectBox(box, hitAt);
}
/** A click on the car: the nose flashes its lights, the doors open, the back makes it dance. */
function poke(spot) {
  if (spot.z < -0.9 || me.spec.open && spot.z < 0.6) { flash(me); click('pick'); }
  else if (spot.z < 1 && !me.spec.open) { doors(me); click('open'); }
  else { dance(me); click('pop'); }
}
/** To the side of the middle of the picture: a little does little. */
function steer(e) { const x = clamp((e.clientX / innerWidth - 0.5) / 0.3, -1, 1); mouse.steer = mouse.on ? sign(x) * abs(x) ** 1.4 : 0; }
function free() { Object.assign(mouse, { gas: 0, brake: 0, steer: 0, nitro: 0, on: false }); drag = null; stage.style.cursor = ''; }
/** The buttons that are down. Any change of them comes as a move or a press, whatever else is held. */
function hold(e) {
  const b = e.buttons;
  mouse.gas = +!!(b & 1); mouse.brake = +!!(b & 2); mouse.nitro = +!!(b & 4); mouse.on = !!(b & 7);
  steer(e);
}
stage.addEventListener('pointerdown', (e) => {
  if (idle()) { if (e.button || drag) return; stage.setPointerCapture(e.pointerId); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, spot: onCar(e)?.clone() }; cam.spin = 0; cam.held = true; stage.style.cursor = 'grabbing'; }
  else if (driving() && e.pointerType === 'mouse') { e.preventDefault(); stage.setPointerCapture(e.pointerId); hold(e); }
});
stage.addEventListener('pointermove', (e) => {
  if (driving()) { if (e.pointerType === 'mouse' && (mouse.on || e.buttons)) hold(e); return; }
  if (!idle()) return;
  if (!drag) { if (e.pointerType === 'mouse') stage.style.cursor = onCar(e) ? 'pointer' : 'grab'; return; }
  if (drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX; drag.y = e.clientY; drag.far += hypot(dx, dy);
  if (drag.far < 5) return;
  const by = dx * 0.006; cam.turn = (cam.turn ?? 0) + by; cam.spin = clamp(by, -0.05, 0.05); cam.tilt = clamp((cam.tilt ?? 0.145) + dy * 0.005, 0.04, 0.95);
});
function up(e) {
  if (driving()) { if (e.pointerType === 'mouse') { if (e.type === 'pointerup') hold(e); else free(); } return; }
  if (drag?.id !== e.pointerId) return;
  const { far, spot } = drag;
  cam.held = false;
  free();
  if (e.type === 'pointerup' && idle() && far < 5 && spot) { cam.spin = 0; poke(spot); }
}
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(n, up);
stage.addEventListener('wheel', (e) => { if (idle()) cam.zoom = clamp((cam.zoom ?? 1) * exp(e.deltaY * 0.001), 0.6, 1.25); }, { passive: true });
stage.addEventListener('contextmenu', (e) => e.preventDefault());                    // the right button brakes
stage.addEventListener('mousedown', (e) => { if (e.button === 1 && driving()) e.preventDefault(); });     // and the wheel button does not scroll
addEventListener('blur', () => { cam.held = false; free(); });
/** Once for every picture: nothing stays pressed when a race ends, and a car that was pushed turns on for a moment. */
export function readMouse(dt) {
  if (mouse.on && !driving()) free();
  if (drag && !idle()) { cam.held = false; free(); }
  if (!cam.held && cam.spin) { cam.turn += cam.spin * dt * 60; cam.spin *= exp(-6 * dt); if (abs(cam.spin) < 1e-4) cam.spin = 0; }
  if (!idle() && !mouse.on && stage.style.cursor) stage.style.cursor = '';
}
