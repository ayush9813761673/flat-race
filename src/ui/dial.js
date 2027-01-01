// The rev counter around the gear and the speed.
import { clamp, cos, PI, sin } from '../util/math.js';
import { $ } from '../env.js';
import { race, settings, inUnits } from '../state.js';
import { me } from '../cars/cars.js';
import { again } from './feel.js';
import { TUNING } from '../physics/tuning/index.js';

const FROM = -215, TO = 35, R = 84, X = 100, Y = 96;       // degrees, 0 is to the right
const spot = (k, r) => { const a = (FROM + (TO - FROM) * k) * PI / 180; return `${(X + cos(a) * r).toFixed(1)} ${(Y + sin(a) * r).toFixed(1)}`; };
const arc = (a, b) => `M${spot(a, R)}A${R} ${R} 0 ${(TO - FROM) * (b - a) > 180 ? 1 : 0} 1 ${spot(b, R)}`;
const svg = $('dial'), [ring, red, now] = svg.querySelectorAll('path'), marks = svg.querySelector('g'), [number, unit, gear] = [...$('speed').children].slice(1), last = {};
const put = (e, key, text) => { if (last[key] !== text) { last[key] = text; e.textContent = text; } };
let car = '', top = 8000;
function draw(id) {
  const e = TUNING[id].engine;
  car = id; top = Math.ceil(e.redline / 1000 + 0.4) * 1000;
  ring.setAttribute('d', arc(0, 1)); red.setAttribute('d', arc(e.redline / top, 1)); now.setAttribute('d', arc(0, 1));
  const each = top > 10000 ? 4000 : top > 9000 ? 2000 : 1000;
  marks.innerHTML = '';
  for (let n = 0; n <= top; n += each) { const t = document.createElementNS('http://www.w3.org/2000/svg', 'text'), [x, y] = spot(n / top, R - 17).split(' '); t.setAttribute('x', x); t.setAttribute('y', +y + 4); t.textContent = n / 1000; marks.append(t); }
}
export function showDial() {
  const full = me.sim ? me.sim.tank.toFixed(2) : '0';
  if (last.tank !== full) $('tank').style.setProperty('--n', last.tank = full);
  $('tank').classList.toggle('on', !!me.sim?.nitro); $('tank').hidden = !me.sim;
  const tow = race.state === 'go' ? Math.round((me.tow ?? 0) * 20) / 20 : 0;
  if (last.tow !== tow) { last.tow = tow; $('tow').hidden = tow < 0.1; $('tow').style.setProperty('--n', tow); }
  if (car !== me.spec.id) draw(me.spec.id);
  const { rpm, gear: now_ } = me.ear, turning = race.state === 'count' ? rpm + (me.rev ?? 0) * 3800 * !TUNING[car].engine.electric : rpm, k = clamp(turning / top, 0, 1);
  put(number, 'v', String(Math.round(inUnits(Math.abs(me.u)))));
  put(unit, 'u', settings.units);
  const was = last.g;
  put(gear, 'g', now_ < 0 ? 'R' : TUNING[car].engine.electric ? 'D' : String(now_));
  if (was !== last.g) again($('speed'), 'turned');
  const dash = `${(k * 100).toFixed(1)} 200`;
  if (last.dash !== dash) now.style.strokeDasharray = last.dash = dash;
  const late = turning > TUNING[car].engine.redline * 0.93;
  if (last.late !== late) svg.classList.toggle('late', last.late = late);
}
