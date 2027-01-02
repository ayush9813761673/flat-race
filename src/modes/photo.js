// Photo mode: the game stands still, the camera is yours, and the picture can be saved.
import { clamp, cos, max, sin } from '../util/math.js';
import { $ } from '../env.js';
import { online, race, cam } from '../state.js';
import { me } from '../cars/cars.js';
import { camera, cam_ } from '../render/renderer.js';
import { draw } from '../render/passes.js';

export const photo = { on: false, a: 0.7, b: 0.2, away: 6, fov: 45, from: null };
const held = new Map();
/** Standing still is only possible when nobody waits for you. */
export const canPhoto = () => race.state === 'replay' || !online.room && race.state !== 'count' && race.state !== 'ready' || race.state === 'done';
export function openPhoto(on = !photo.on) {
  if (on && !canPhoto()) return;
  photo.on = on;
  document.body.classList.toggle('photo', on);
  if (!on) { cam.jump = true; cam_.wide = 0; held.clear(); return; }
  const v = camera.position.clone().sub(me.root.position);
  photo.a = Math.atan2(v.x, -v.z); photo.away = clamp(v.length(), 3, 14); photo.b = clamp(Math.asin(v.y / v.length()), 0.02, 1.3); photo.fov = 42;
}
export function photoCamera() {
  const p = me.root.position, { a, b, away } = photo, c = camera.position;
  c.set(p.x + sin(a) * cos(b) * away, p.y + 0.5 + sin(b) * away, p.z - cos(a) * cos(b) * away);
  c.y = max(c.y, p.y + 0.25);
  camera.clearViewOffset(); camera.fov = photo.fov; camera.lookAt(p.x, p.y + 0.6, p.z); camera.updateProjectionMatrix();
}
const stage = document.querySelector('canvas');
stage.style.touchAction = 'none';
stage.addEventListener('pointerdown', (e) => { if (!photo.on) return; stage.setPointerCapture(e.pointerId); held.set(e.pointerId, [e.clientX, e.clientY]); });
stage.addEventListener('pointermove', (e) => {
  const was = held.get(e.pointerId); if (!photo.on || !was) return;
  const other = [...held].find(([id]) => id !== e.pointerId)?.[1], now = [e.clientX, e.clientY];
  if (other) { const d = (q) => Math.hypot(q[0] - other[0], q[1] - other[1]); photo.away = clamp(photo.away * d(was) / max(d(now), 1), 2.6, 40); }
  else { photo.a -= (now[0] - was[0]) * 0.006; photo.b = clamp(photo.b + (now[1] - was[1]) * 0.005, -0.03, 1.45); }
  held.set(e.pointerId, now);
});
for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, (e) => held.delete(e.pointerId));
stage.addEventListener('wheel', (e) => { if (photo.on) photo.away = clamp(photo.away * Math.exp(e.deltaY * 0.001), 2.6, 40); }, { passive: true });
$('p-zoom').oninput = (e) => { photo.fov = 80 - +e.target.value; };
$('p-close').onclick = () => openPhoto(false);
$('p-save').onclick = () => {
  photoCamera(); draw();
  stage.toBlob((blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'turbo-yeti.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, 'image/png');
};
