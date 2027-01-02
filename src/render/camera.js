// The four cameras.
import * as THREE from 'three';
import { min, PI, abs, max, mix, smooth, exp, sin, cos, clamp, floor } from '../util/math.js';
import { $, asked } from '../env.js';
import { road, ground } from '../maps/course.js';
import { race, cam, VIEWS, store, settings } from '../state.js';
import { SURFACES } from '../physics/surface.js';
import { looksBack } from '../ui/input.js';
import { camera, cam_ } from './renderer.js';
import { far } from './horizon.js';
import { me, cars } from '../cars/cars.js';
import { filmCamera, replay } from '../modes/replay.js';
import { finaleCamera, finaleOn, introCamera, introOn } from '../modes/scenes.js';
import { tellMe } from '../race/rules.js';

const _eye = new THREE.Vector3();
/** Sets the lens: taller on a phone held upright, and moved aside while the menu covers a part of the picture. */
function setLens(fov, aside) {
  if (camera.aspect < 1.2) fov = min(80, 2 * Math.atan(Math.tan(fov * PI / 360) * 1.2 / camera.aspect) * 180 / PI);
  const box = aside && !$('card').hidden ? $('card').getBoundingClientRect() : null, tall = innerWidth < 620;
  const x = box && !tall ? -Math.round((box.right + 10) / 2) : 0, y = box && tall ? Math.round((innerHeight - box.top) / 2) : box && !$('pick').hidden && innerWidth > 999 && innerHeight > 599 ? Math.round(innerHeight * 0.07) : 0, key = fov + x * 1e3 + y * 1e7;
  if (abs(cam_.wide - key) < 1e-3) return;
  cam_.wide = key;
  camera.fov = fov;
  if (x || y) camera.setViewOffset(innerWidth, innerHeight, x, y, innerWidth, innerHeight); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
export function follow(dt) {
  if (race.state === 'replay' && replay.tv) { for (const c of cars) { c.shell.visible = true; c.inside.visible = false; if (c.glass) c.glass.visible = true; c.detail(camera); } filmCamera(); cam_.wide = 0; far.position.set(camera.position.x, 0, camera.position.z); return; }
  const r = road(me.s), slide = Math.atan2(me.w, max(me.u, 6)), p = me.root.position, inCar = race.state !== 'ready' && cam.view === 3;
  // How the car feels goes into the picture: it falls back when you speed up, comes closer when you brake, and shakes with the road.
  const push = dt > 0 ? clamp((me.u - (cam.lastU ?? me.u)) / dt, -30, 25) : 0, b = me.sim;
  cam.lastU = me.u;
  cam.lag = mix(clamp(push * 0.05, -0.75, 0.7), cam.lag ?? 0, exp(-3.2 * dt));
  const rough = b ? max(b.hit * 1.6, b.landed * 1.2, b.wheels.some((w) => w.surface === SURFACES.kerb) && b.speed > 8 ? 0.4 : 0, b.wheels[2].surface?.loose ? min(b.speed / 160, 0.25) : 0) : 0;
  cam.shake = settings.shake ? mix(max(rough, smooth(55, 100, me.u) * 0.16), cam.shake ?? 0, exp(-9 * dt)) : 0;
  const time = cam.time = (cam.time ?? 0) + dt, sx = cam.shake * (sin(time * 61) + sin(time * 97 + 1)) * 0.022, sy = cam.shake * (sin(time * 73 + 2) + sin(time * 113)) * 0.022, back = race.state !== 'ready' && looksBack();
  for (const c of cars) { const mine = inCar && c === me; c.shell.visible = !mine; c.inside.visible = mine; if (c.glass) c.glass.visible = !mine; c.detail(camera); }
  cam.fast = mix(cam.rush ? smooth(48, 54, me.u) + 0.8 * smooth(60, 95, me.u) : 0, cam.fast, exp(-1.6 * dt));        // above 110 mph
  const wide = 7 * smooth(12, 92, me.u);                    // the faster, the wider
  if (race.state === 'ready') {
    // In the menu the camera walks around your car, from where the player turned it to (ui/mouse.js).
    if (!cam.held) cam.walk = (cam.walk ?? 0) + dt;
    cam.swish = (cam.swish ?? 0) * exp(-4.5 * dt);
    const a = r.a + 0.62 + 0.75 * sin(cam.walk * 0.16) - 1.5 * cam.swish + (cam.turn ?? 0), far_ = ((innerWidth < 620 ? 7.6 : 6.4) + 2.2 * cam.swish) * (cam.zoom ?? 1), rise = cam.tilt ?? 0.145, out = far_ * cos(rise);
    cam.yaw = a + PI;
    camera.position.set(p.x + sin(a) * out, p.y + 0.62 + sin(rise) * far_, p.z - cos(a) * out);
    camera.lookAt(p.x, p.y + 0.62, p.z);
    setLens(42, true);
  } else if (introOn() || finaleOn()) {
    for (const c of cars) { c.shell.visible = true; c.inside.visible = false; if (c.glass) c.glass.visible = true; }
    cam.jump = true; cam.yaw = r.a + me.psi;
    if (introOn()) setLens(introCamera(6.7, me.spec.level > 1 ? 2.15 : 2.4)); else setLens(finaleCamera(), true);
  } else {
    cam.boost = mix(+!!me.sim?.nitro, cam.boost ?? 0, exp(-4 * dt));
    const to = r.a + me.psi + slide * 0.6;
    cam.yaw = abs(to - cam.yaw) > 1.5 || !dt ? to : mix(to, cam.yaw, exp(-7 * dt));
    const see = cam.yaw + (back ? PI : 0), fx = sin(see), fz = -cos(see), rel = see - r.a;
    if (cam.view < 2) {
      cam.back = (cam.view ? 11.5 : 6.7) + 0.7 * cam.fast + cam.lag; cam.up = cam.view ? 4.3 : me.spec.level > 1 ? 2.15 : 2.4;
      const floorY = ground(me.d - sin(rel) * cam.back, me.s - cos(rel) * cam.back);
      cam.y = dt && !cam.jump && abs(cam.y - p.y) < 3 ? mix(p.y, cam.y, exp(-11 * dt)) : p.y;      // the camera does not jump with every bump
      camera.position.set(p.x - fx * cam.back - fz * sx, max(cam.y + cam.up, floorY + 1.1) + sy, p.z - fz * cam.back + fx * sx);
      camera.lookAt(p.x + fx * 7, p.y + 0.9, p.z + fz * 7);
      setLens(48 + wide + 3 * cam.fast + 7 * cam.boost);
    } else {
      const { eye } = me, roof = !me.spec.open;
      me.root.updateMatrixWorld();
      if (inCar) _eye.fromArray(eye); else if (roof) _eye.set(0, me.spec.form.roof * 0.5 + 0.55, -me.spec.axle + 0.1); else _eye.set(0, 1.42, 0.75);
      _look.set(sin(clamp(slide, -0.4, 0.4)) * 6, inCar ? -0.55 : -0.45, back ? 10 : -10).add(_eye);
      _eye.x += sx * 0.3; _eye.y += sy * 0.3; _look.y += sy * 2;
      camera.position.copy(me.root.localToWorld(_eye));
      camera.lookAt(me.root.localToWorld(_look));
      setLens((inCar ? 60 : 56) + wide + 3 * cam.fast + 5 * cam.boost);
    }
  }
  far.position.set(camera.position.x, 0, camera.position.z);
}
const _look = new THREE.Vector3();

/** The next camera: behind, far behind, on the bonnet, in the driver's seat. */
export function nextView() {
  if (race.state === 'replay') { if (replay.tv) { replay.tv = false; cam.jump = true; return; } if (cam.view === VIEWS.length - 1) { replay.tv = true; replay.shot = null; cam.view = 0; return; } }
  cam.view = (cam.view + 1) % VIEWS.length;
  cam.jump = true;
  store.set('view', cam.view);
  tellMe(VIEWS[cam.view]);
}
cam.view = clamp(floor(+store.get('view') || 0), 0, VIEWS.length - 1);
if (asked.has('view')) cam.view = clamp(floor(+asked.get('view') || 0), 0, VIEWS.length - 1);
