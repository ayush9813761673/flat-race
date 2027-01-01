// The numbers and the plan of the track during a race.
import { cuts } from '../maps/tricks.js';
import { abs, min, max, clamp, floor, cos, sin } from '../util/math.js';
import { $ } from '../env.js';
import { lines, path, LOOP, M, road } from '../maps/course.js';
import { race } from '../state.js';
import { showDial } from './dial.js';
import { showDebug } from './debug.js';
import { racers, me } from '../cars/cars.js';
import { spray } from '../render/spray.js';
import { clockText, nth, placeOf } from '../race/rules.js';
import { mode } from '../modes/index.js';
import { showTags } from './friends.js';
import { places, roaming } from '../modes/roam.js';
import { click } from '../audio/clicks.js';
import { again, showLights } from './feel.js';

/** The plan of the track, with a dot for every car. */
const plan = { pen: $('plan').getContext('2d'), at: null, road: null, size: 0 };
export function drawPlan() {
  const { X, Z } = M.open ? { X: [-950, 950], Z: [-930, 930] } : path, x0 = min(...X), x1 = max(...X), z0 = min(...Z), z1 = max(...Z), dpr = min(devicePixelRatio, 2), size = $('plan').width = $('plan').height = (plan.big ? 440 : 150) * dpr;
  const k = (size - 22 * dpr) / max(x1 - x0, z1 - z0), ox = (size - (x1 - x0) * k) / 2, oz = (size - (z1 - z0) * k) / 2;
  plan.at = (x, z) => [ox + (x - x0) * k, oz + (z - z0) * k];
  plan.road = new Path2D();
  const trace = (to, l, n) => { for (let i = 0; i < n; i += 8) { const p = plan.at(l.X[i], l.Z[i]); if (i) to.lineTo(...p); else to.moveTo(...p); } to.closePath(); };
  if (!path.plain) trace(plan.road, path, LOOP);
  plan.cuts = new Path2D(); for (const c of cuts) { plan.cuts.moveTo(...plan.at(c.x, c.z)); plan.cuts.lineTo(...plan.at(c.x + c.fx * c.long, c.z + c.fz * c.long)); }
  plan.rest = null;
  if (M.open) { plan.rest = new Path2D(); for (const l of Object.values(lines)) trace(plan.rest, l, l.L); }
  plan.dpr = dpr;
}
const INK = { race: '#ff4a3a', trap: '#35c9ff', jump: '#ffb224', drift: '#d65bff' };
/** The places of the festival, with their names on the big map. */
function showPlaces(pen, at, dpr, big) {
  pen.font = `600 ${11 * dpr}px "Avenir Next", "Segoe UI", sans-serif`; pen.textBaseline = 'middle';
  const told = big ? places().map((p) => { const [x, y] = at(p.x, p.z); return { x: x - 6 * dpr, y, w: 12 * dpr }; }) : [];     // taken room: the squares, then the names
  for (const p of places()) {
    const [x, y] = at(p.x, p.z), r = (big ? 5 : 2.8) * dpr;
    pen.beginPath(); pen.rect(x - r, y - r, 2 * r, 2 * r); pen.fillStyle = INK[p.kind]; pen.fill();
    if (!big) continue;
    // Not over another name: the other side, or a little lower or higher, until there is room.
    const wide = pen.measureText(p.name).width, gap = 9 * dpr, high = 13 * dpr, sides = x > pen.canvas.width * 0.68 ? [x - gap - wide, x + gap] : [x + gap, x - gap - wide];
    const spots = [0, 1, -1, 2, -2].flatMap((by) => sides.map((left) => ({ x: left, y: y + by * high, w: wide })));
    const free = (o) => o.x > 4 * dpr && o.x + wide < pen.canvas.width - 4 * dpr && !told.some((q) => abs(q.y - o.y) < high * 0.95 && q.x < o.x + wide + 4 && o.x < q.x + q.w + 4);
    const spot = spots.find(free) ?? spots[0];
    told.push(spot); pen.textAlign = 'left'; pen.lineWidth = 3 * dpr; pen.strokeStyle = '#12283c'; pen.lineJoin = 'round'; pen.strokeText(p.name, spot.x, spot.y); pen.fillStyle = '#fff'; pen.fillText(p.name, spot.x, spot.y);
  }
}
/** The big map, and back. */
export function atlas() { plan.big = document.body.classList.toggle('atlas'); drawPlan(); }
function showPlan() {
  if (plan.big && !document.body.classList.contains('atlas')) { plan.big = false; drawPlan(); }
  if (plan.plain !== path) { plan.plain = path; drawPlan(); }

  const { pen, at, dpr } = plan, w = $('plan').width;
  pen.clearRect(0, 0, w, w);
  pen.lineJoin = 'round';
  if (plan.big) { pen.fillStyle = '#12283ce0'; pen.beginPath(); pen.roundRect(0, 0, w, w, 14 * dpr); pen.fill(); }
  if (plan.rest) { pen.strokeStyle = '#0d2233a0'; pen.lineWidth = 5 * dpr; pen.stroke(plan.rest); pen.strokeStyle = path.plain ? '#ffffff' : '#ffffff80'; pen.lineWidth = (plan.big ? 3 : 2) * dpr; pen.stroke(plan.rest); }
  if (roaming()) showPlaces(pen, at, dpr, plan.big);
  if (cuts.length) { pen.strokeStyle = '#ffc93c'; pen.lineWidth = 3 * dpr; pen.setLineDash([4 * dpr, 3 * dpr]); pen.stroke(plan.cuts); pen.setLineDash([]); }
  pen.strokeStyle = '#0d2233b0'; pen.lineWidth = 8 * dpr; pen.stroke(plan.road);
  pen.strokeStyle = '#ffffff'; pen.lineWidth = 3.4 * dpr; pen.stroke(plan.road);
  if (!path.plain) {
  const [a, b] = [at(road(0).x, road(0).z), 5 * dpr];
  pen.fillStyle = '#d8382b'; pen.fillRect(a[0] - b, a[1] - dpr, 2 * b, 2 * dpr);
  }
  for (const c of racers().sort((p, q) => (p === me) - (q === me))) {
    const r = road(c.s), off = M.open ? c.d : 0, [x, y] = at(r.x + cos(r.a) * off, r.z + sin(r.a) * off);
    if (path.plain && c === me) { pen.save(); pen.translate(x, y); pen.rotate(c.psi); pen.beginPath(); pen.moveTo(0, -9 * dpr); pen.lineTo(6 * dpr, 7 * dpr); pen.lineTo(0, 4 * dpr); pen.lineTo(-6 * dpr, 7 * dpr); pen.closePath(); pen.fillStyle = c.grid.color; pen.fill(); pen.lineWidth = 1.6 * dpr; pen.strokeStyle = '#fff'; pen.stroke(); pen.restore(); continue; }
    pen.beginPath(); pen.arc(x, y, (c === me ? 6 : 4.4) * dpr, 0, 7);
    pen.fillStyle = c.grid.color; pen.fill(); pen.lineWidth = 1.8 * dpr; pen.strokeStyle = '#fff'; pen.stroke();
  }
}
const put = (e, text) => { if (e.textContent === text) return false; e.textContent = text; return true; };
const PLACE = /^(\d)(st|nd|rd|th)$/;
/** A place won comes up from below in green, a lost one from above in red. */
function showPlace(text) {
  const e = $('race').children[0], was = PLACE.exec(e.textContent), now = PLACE.exec(text);
  if (!put(e, text) || !was || !now || race.state !== 'go' || race.clock < 2) return;
  const won = now[1] < was[1];
  e.classList.remove('up', 'down'); again(e, won ? 'up' : 'down'); click(won ? 'up' : 'down', 0.4);
}
export function show() {
  const on = race.state !== 'ready', alone = racers().length === 1;
  if (on) showDial();
  const lap = M.finish && !mode().endless ? `${(max(M.finish - me.s, 0) / 1000).toFixed(1)} km to go` : `Lap ${clamp(floor(me.s / LOOP) + 1, 1, race.laps)} of ${race.laps}`;
  const lines = !on ? ['', '', ''] : mode().hud?.(lap) ?? [alone ? clockText(me.done || race.clock) : nth(placeOf(me)), lap, alone ? (me.best ? `Best lap ${clockText(me.best)}` : '') : clockText(me.done || race.clock)];
  lines.forEach((text, i) => i ? put($('race').children[i], text) : showPlace(text));
  const going = race.state === 'go' && race.clock < 0.8;
  if (put($('count'), race.state === 'count' ? String(Math.ceil(race.count)) : going ? 'Go' : '')) { $('count').classList.toggle('number', race.state === 'count'); if (going) again($('count'), 'go'); else $('count').classList.remove('go'); }
  showLights();
  const told = put($('note'), race.state === 'go' && !mode().free && cos(me.psi) < -0.2 && me.u > 3 ? 'Wrong way' : race.state === 'go' && race.news && spray.time < race.news.until ? race.news.text : '');
  if (told && $('note').textContent) $('note').animate([{ clipPath: 'inset(0 50%)', letterSpacing: '.3em' }, { clipPath: 'inset(0 0)', letterSpacing: '0em' }], { duration: 380, easing: 'cubic-bezier(.16, 1, .3, 1)' });
  document.body.classList.toggle('menu', !on);
  document.body.classList.toggle('over', race.state === 'done' && !$('card').hidden);
  if (on) showPlan();
  showTags();
  showDebug();
}
