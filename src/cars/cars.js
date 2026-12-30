// The four cars of a race, and which one is yours.
import { carOf } from './specs.js';
import { cam } from '../state.js';
import { scene, light } from '../render/renderer.js';
import { shiny, setShine } from '../render/materials.js';
import { marks } from '../render/marks.js';
import { bodies, buildCar } from './models.js';

const GRID = [
  { color: '#d8382b', number: '7', d: 1.7, s: -26, skill: 0.97 },   // you
  { color: '#2467b8', number: '3', d: -1.7, s: -20, skill: 0.93 },
  { color: '#f0b323', number: '5', d: 1.7, s: -14, skill: 0.96 },
  { color: '#2f8f5b', number: '9', d: -1.7, s: -8, skill: 0.99 },
];
export const cars = GRID.map((g) => ({ grid: g }));
export let me = cars[0];                    // your car
export function setMe(c) { me = c; }
/** Puts a player into another car. */
export function giveCar(c, id) {
  if (c.spec?.id === id) return;
  if (c.root) {
    scene.remove(c.root);
    c.root.traverse((o) => { if (o.isMesh && !Object.values(bodies).some((b) => b.hull === o.geometry || b.cabin === o.geometry || b.windows.includes(o.geometry))) o.geometry.dispose(); });
    c.paint.dispose();
    shiny.splice(shiny.findIndex((r) => r[0] === c.paint), 1);
  }
  Object.assign(c, buildCar(carOf(id), c.grid.color, c.grid.number), { trail: null });
  setShine(light.shine);
}

/** Back to the grid. u and w are the speed forwards and to the right, psi the angle to the road. */
export function toGrid() {
  marks.wipe = true;
  marks.todo.length = 0;
  cam.jump = true;
  for (const c of cars) { Object.assign(c, { d: c.grid.d, s: c.grid.s, psi: 0, u: 0, w: 0, steer: 0, roll: 0, dip: 0, slip: 0, lift: 0, sim: null, truth: null, think: 0, input: null, stuck: 0, done: 0, trail: null, far: null, best: 0, lapAt: 0, laps: 0 }); c.root.visible = !c.out; }
}
export const racers = () => cars.filter((c) => !c.out);
