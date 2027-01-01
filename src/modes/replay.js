// Watching the race again: every car is written down 20 times a second, and cameras beside the road follow yours.
import { abs, clamp, cos, floor, max, mix, sin } from '../util/math.js';
import { $ } from '../env.js';
import { ground, M, road } from '../maps/course.js';
import { place } from '../maps/place.js';
import { race, cam } from '../state.js';
import { cars, me } from '../cars/cars.js';
import { wear } from '../cars/damage.js';
import { camera } from '../render/renderer.js';
import { marks } from '../render/marks.js';
import { view } from '../ui/card.js';
import { mode } from './index.js';

const EVERY = 0.05, KEYS = ['d', 's', 'psi', 'u', 'w', 'steer', 'lift'], N = KEYS.length + 1, LONGEST = 20 * 60 * 8;
const film = { rows: 0, wait: 0, tracks: [], time: 0, speed: 1, tv: true, shot: null };
export const replay = film;
export const filmed = () => film.rows > 60;
/** At the start: a new film. */
export function newFilm() { Object.assign(film, { rows: 0, wait: 0, tracks: cars.map(() => []) }); }
/** Writes the cars down while they race. */
export function record(dt) {
  if (mode().free || race.state !== 'go' && !(race.state === 'done' && race.clock < (me.done || 0) + 4)) return;
  if ((film.wait -= dt) > 0 || film.rows >= LONGEST) return;
  film.wait += EVERY; if (film.wait < 0) film.wait = 0;
  cars.forEach((c, i) => film.tracks[i]?.push(...KEYS.map((k) => c[k] ?? 0), c.root.visible && !c.out ? 1 : 0));
  film.rows++;
}
export function play() {
  Object.assign(film, { time: 0, speed: 1, tv: true, shot: null });
  race.state = 'replay';
  marks.wipe = true; marks.todo.length = 0;
  for (const c of cars) Object.assign(c, { sim: null, shown: null, truth: null, trail: null, roll: 0, dip: 0 });
  $('card').hidden = true;
  document.body.classList.add('replay');
  cam.jump = true;
}
export function stopPlay() {
  race.state = 'done';
  for (const c of cars) if (!c.out) wear(c, Infinity);
  document.body.classList.remove('replay');
  camera.clearViewOffset();
  view('result');
}
/** Moves the film on. */
export function playOn(dt) {
  film.time += dt * film.speed;
  const end = (film.rows - 1) * EVERY;
  if (film.time >= end) { film.time = 0; film.shot = null; for (const c of cars) c.trail = null; marks.wipe = true; }
  const f = clamp(film.time / EVERY, 0, film.rows - 1.001), i = floor(f), k = f - i;
  cars.forEach((c, n) => {
    if (!c.out) wear(c, f);
    const t = film.tracks[n]; if (c.out || !t.length) return;
    const at = (row, j) => t[row * N + j], near = abs(at(i + 1, 1) - at(i, 1)) < 12;
    KEYS.forEach((key, j) => { c[key] = near ? mix(at(i, j), at(i + 1, j), k) : at(i, j); });
    c.root.visible = !!at(i, N - 1); c.slip = abs(c.w);
    c.roll = clamp(c.steer * 0.07, -0.05, 0.05);
  });
}
const HIGH = [1.1, 3.2, 6, 1.6];
/** The cameras beside the road: each waits ahead of the car and turns with it. */
export function filmCamera() {
  const p = me.root.position, { shot } = film;
  if (!shot || me.s > shot.s + (shot.kind === 'side' ? 12 : 45) || me.s < shot.s - 220) {
    const n = (shot?.n ?? -1) + 1, kind = n % 4 === 3 ? 'side' : 'road', s = me.s + (kind === 'side' ? 90 : clamp(me.u * 2.2, 40, 110)), k = road(s).k, e = abs(k) > 0.003 ? -Math.sign(k) : n % 2 ? 1 : -1;
    film.shot = { n, kind, s, d: e * (M.wall + (n % 3 === 1 ? 0.6 : 2.4)), up: HIGH[n % 4] };
  }
  const q = film.shot;
  if (q.kind === 'side') { const y = road(me.s).a + me.psi, turn = y + 2.3 + sin(film.time * 0.25) * 0.8; camera.position.set(p.x + sin(turn) * 5.6, max(p.y + 1.2, ground(me.d, me.s) + 0.7), p.z - cos(turn) * 5.6); }
  else place(q.d, q.s, q.up, camera.position);
  camera.lookAt(p.x, p.y + 0.6, p.z);
  const away = camera.position.distanceTo(p);
  camera.fov = q.kind === 'side' ? 46 : clamp(2 * Math.atan(4.2 / away) * 57.3, 9, 58);
  camera.updateProjectionMatrix();
}
