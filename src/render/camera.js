// The four cameras.
import * as THREE from 'three';
import { min, PI, abs, max, mix, smooth, exp, sin, cos, clamp, floor } from '../util/math.js';
import { $, asked } from '../env.js';
import { road, ground } from '../maps/course.js';
import { race, cam, VIEWS, store } from '../state.js';
import { camera, cam_ } from './renderer.js';
import { far } from './horizon.js';
import { me, cars } from '../cars/cars.js';
import { tellMe } from '../race/rules.js';

const _eye = new THREE.Vector3();
/** Sets the lens: taller on a phone held upright, and moved aside while the menu covers a part of the picture. */
function setLens(fov, aside) {
  if (camera.aspect < 1.2) fov = min(80, 2 * Math.atan(Math.tan(fov * PI / 360) * 1.2 / camera.aspect) * 180 / PI);
  const box = aside && !$('card').hidden ? $('card').getBoundingClientRect() : null, tall = innerWidth < 620;
  const x = box && !tall ? -Math.round((box.right + 10) / 2) : 0, y = box && tall ? Math.round((innerHeight - box.top) / 2) : 0, key = fov + x * 1e3 + y * 1e7;
  if (abs(cam_.wide - key) < 1e-3) return;
  cam_.wide = key;
  camera.fov = fov;
  if (x || y) camera.setViewOffset(innerWidth, innerHeight, x, y, innerWidth, innerHeight); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
export function follow(dt) {
  const r = road(me.s), slide = Math.atan2(me.w, max(me.u, 6)), p = me.root.position, inCar = race.state !== 'ready' && cam.view === 3;
  for (const c of cars) { c.shell.visible = !(inCar && c === me); c.inside.visible = inCar && c === me; }
  cam.fast = mix(cam.rush ? smooth(48, 54, me.u) + 0.8 * smooth(60, 95, me.u) : 0, cam.fast, exp(-1.6 * dt));        // above 110 mph
  if (race.state === 'ready') {
    // In the menu the camera walks around your car.
    cam.walk = (cam.walk ?? 0) + dt;
    const a = r.a + 0.62 + 0.75 * sin(cam.walk * 0.16), far_ = innerWidth < 620 ? 7.6 : 6.4;
    cam.yaw = a + PI;
    camera.position.set(p.x + sin(a) * far_, p.y + 1.55, p.z - cos(a) * far_);
    camera.lookAt(p.x, p.y + 0.62, p.z);
    setLens(42, true);
  } else {
    cam.yaw = mix(r.a + me.psi + slide * 0.6, cam.yaw, dt ? exp(-7 * dt) : 0);
    const fx = sin(cam.yaw), fz = -cos(cam.yaw), rel = cam.yaw - r.a;
    if (cam.view < 2) {
      cam.back = (cam.view ? 11.5 : 7) + 0.7 * cam.fast; cam.up = cam.view ? 4.3 : me.spec.level > 1 ? 2.15 : 2.4;
      const floorY = ground(me.d - sin(rel) * cam.back, me.s - cos(rel) * cam.back);
      camera.position.set(p.x - fx * cam.back, max(p.y + cam.up, floorY + 1.1), p.z - fz * cam.back);
      camera.lookAt(p.x + fx * 7, p.y + 0.9, p.z + fz * 7);
      setLens(50 + 5 * cam.fast);
    } else {
      const { eye, roof } = me.spec;
      me.root.updateMatrixWorld();
      if (inCar) _eye.fromArray(eye).setY(eye[1] + (roof ? 0.06 : 0)); else if (roof) _eye.set(0, roof[0][1] + 0.36, roof[0][0] - 0.02); else _eye.set(0, 1.42, 0.75);
      _look.set(sin(clamp(slide, -0.4, 0.4)) * 6, inCar ? -0.55 : -0.45, -10).add(_eye);
      camera.position.copy(me.root.localToWorld(_eye));
      camera.lookAt(me.root.localToWorld(_look));
      setLens((inCar ? 62 : 58) + 5 * cam.fast);
    }
  }
  far.position.set(camera.position.x, 0, camera.position.z);
}
const _look = new THREE.Vector3();

/** The next camera: behind, far behind, on the bonnet, in the driver's seat. */
export function nextView() {
  cam.view = (cam.view + 1) % VIEWS.length;
  cam.jump = true;
  store.set('view', cam.view);
  tellMe(VIEWS[cam.view]);
}
cam.view = clamp(floor(+store.get('view') || 0), 0, VIEWS.length - 1);
if (asked.has('view')) cam.view = clamp(floor(+asked.get('view') || 0), 0, VIEWS.length - 1);
