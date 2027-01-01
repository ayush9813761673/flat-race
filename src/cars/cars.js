// The four cars of a race, and which one is yours.
import { carOf } from './specs.js';
import { cam } from '../state.js';
import { scene, light } from '../render/renderer.js';
import { shiny, setShine } from '../render/materials.js';
import { marks } from '../render/marks.js';
import { buildCar } from './models.js';
import { repair } from './damage.js';

const GRID = [
  { color: '#d8382b', number: '7', d: 1.7, s: -26, skill: 0.97 },   // you
  { color: '#2467b8', number: '3', d: -1.7, s: -20, skill: 0.93 },
  { color: '#f0b323', number: '5', d: 1.7, s: -14, skill: 0.96 },
  { color: '#2f8f5b', number: '9', d: -1.7, s: -8, skill: 0.99 },
];
export const cars = GRID.map((g) => ({ grid: g }));
export let me = cars[0];                    // your car
export function setMe(c) { me = c; }
/** Puts a player into another car, or paints the one they have. */
export function giveCar(c, id, look = null) {
  const colors = JSON.stringify(look);
  if (c.spec?.id === id && c.colors === colors && !c.renew) return;
  c.renew = c.clear = null;
  if (c.root) {
    repair(c);
    scene.remove(c.root); c.arms.forget();
    c.root.traverse((o) => { if (o.isMesh && !o.userData.shared) o.geometry.dispose(); });
    c.paint.dispose(); c.tail.dispose();
    shiny.splice(shiny.findIndex((r) => r[0] === c.paint), 1);
  }
  Object.assign(c, buildCar(carOf(id), look?.paint ?? c.grid.color, c.grid.number, look), { trail: null, colors });
  repair(c);
  setShine(light.shine);
}

/** Back to the grid. u and w are the speed forwards and to the right, psi the angle to the road. */
export function toGrid() {
  marks.wipe = true;
  marks.todo.length = 0;
  cam.jump = true;
  for (const c of cars) { Object.assign(c, { d: c.grid.d, s: c.grid.s, psi: 0, u: 0, w: 0, steer: 0, roll: 0, dip: 0, slip: 0, lift: 0, sim: null, truth: null, think: 0, input: null, stuck: 0, done: 0, trail: null, far: null, best: 0, lapAt: 0, laps: 0, tow: 0, ahead: null, blows: null, walled: false }); repair(c); c.root.visible = !c.out; }
}
export const racers = () => cars.filter((c) => !c.out);
