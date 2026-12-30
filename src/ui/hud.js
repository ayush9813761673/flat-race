// The numbers and the plan of the track during a race.
import { min, max, abs, clamp, floor, cos } from '../util/math.js';
import { $ } from '../env.js';
import { path, LOOP, road } from '../maps/course.js';
import { race, inUnits, settings } from '../state.js';
import { showDebug } from './debug.js';
import { racers, me } from '../cars/cars.js';
import { spray } from '../render/spray.js';
import { clockText, nth, placeOf } from '../race/rules.js';
import { showTags } from './friends.js';

/** The plan of the track, with a dot for every car. */
const plan = { pen: $('plan').getContext('2d'), at: null, road: null, size: 0 };
export function drawPlan() {
  const { X, Z } = path, x0 = min(...X), x1 = max(...X), z0 = min(...Z), z1 = max(...Z), dpr = min(devicePixelRatio, 2), size = $('plan').width = $('plan').height = 150 * dpr;
  const k = (size - 22 * dpr) / max(x1 - x0, z1 - z0), ox = (size - (x1 - x0) * k) / 2, oz = (size - (z1 - z0) * k) / 2;
  plan.at = (x, z) => [ox + (x - x0) * k, oz + (z - z0) * k];
  plan.road = new Path2D();
  for (let i = 0; i < LOOP; i += 8) plan.road.lineTo(...plan.at(X[i], Z[i]));
  plan.road.closePath();
  plan.dpr = dpr;
}
function showPlan() {
  const { pen, at, dpr } = plan, w = $('plan').width;
  pen.clearRect(0, 0, w, w);
  pen.lineJoin = 'round';
  pen.strokeStyle = '#0d2233b0'; pen.lineWidth = 8 * dpr; pen.stroke(plan.road);
  pen.strokeStyle = '#ffffff'; pen.lineWidth = 3.4 * dpr; pen.stroke(plan.road);
  const [a, b] = [at(road(0).x, road(0).z), 5 * dpr];
  pen.fillStyle = '#d8382b'; pen.fillRect(a[0] - b, a[1] - dpr, 2 * b, 2 * dpr);
  for (const c of racers().sort((p, q) => (p === me) - (q === me))) {
    const r = road(c.s), [x, y] = at(r.x, r.z);
    pen.beginPath(); pen.arc(x, y, (c === me ? 6 : 4.4) * dpr, 0, 7);
    pen.fillStyle = c.grid.color; pen.fill(); pen.lineWidth = 1.8 * dpr; pen.strokeStyle = '#fff'; pen.stroke();
  }
}
const put = (e, text) => { if (e.textContent !== text) e.textContent = text; };
export function show() {
  const on = race.state !== 'ready', alone = racers().length === 1;
  put($('speed').children[0], String(Math.round(inUnits(abs(me.u)))));
  put($('speed').children[1], settings.units);
  put($('speed').children[2], me.sim ? (me.sim.gear < 0 ? 'R' : String(me.sim.gear)) : '');
  put($('race').children[0], !on ? '' : alone ? clockText(me.done || race.clock) : nth(placeOf(me)));
  put($('race').children[1], !on ? '' : `Lap ${clamp(floor(me.s / LOOP) + 1, 1, race.laps)} of ${race.laps}`);
  put($('race').children[2], !on ? '' : alone ? (me.best ? `Best lap ${clockText(me.best)}` : '') : clockText(me.done || race.clock));
  put($('count'), race.state === 'count' ? String(Math.ceil(race.count)) : race.state === 'go' && race.clock < 0.8 ? 'Go' : '');
  put($('note'), race.state === 'go' && cos(me.psi) < -0.2 && me.u > 3 ? 'Wrong way' : race.state === 'go' && race.news && spray.time < race.news.until ? race.news.text : '');
  document.body.classList.toggle('menu', !on);
  document.body.classList.toggle('over', race.state === 'done' && !$('card').hidden);
  if (on) showPlan();
  showTags();
  showDebug();
}
