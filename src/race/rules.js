// The race: countdown, laps, places, finish and the cup.
import { floor } from '../util/math.js';
import { $ } from '../env.js';
import { mapOf, MAPS } from '../maps/data.js';
import { LOOP, M } from '../maps/course.js';
import { rivals } from '../cars/specs.js';
import { race, online, picked, store, auto, physics, sky_ } from '../state.js';
import { dressed } from '../maps/weather.js';
import { buildMap } from '../maps/build.js';
import { racers, cars, giveCar, toGrid, me } from '../cars/cars.js';
import { moveOne, hits, stand } from '../physics/drive.js';
import { spray } from '../render/spray.js';
import { player } from '../ui/input.js';
import { showResult } from '../ui/result.js';
import { advance } from './advance.js';
import { mine, ghost, report, say, seatOf } from '../net/cars.js';
import { view } from '../ui/card.js';
import { drawPlan } from '../ui/hud.js';
import { WORDS } from '../ui/effects.js';

const goal = () => LOOP * race.laps;
export const placeOf = (c) => 1 + racers().filter((o) => o !== c && (c.done ? o.done && o.done < c.done : o.done || o.s > c.s)).length;
export const clockText = (t) => `${floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
/** Where the best lap of a map is kept: each handling, weather and time of day has its own. */
export const bestKey = (map) => { const look = sky_().join(':'); return `${physics() === 'classic' ? 'best' : 'best2'}:${map}${look === 'usual:usual' ? '' : ':' + look}`; };
export const nth = (n) => n + ['st', 'nd', 'rd', 'th'][n - 1];

/** Who drives what. Alone: the computer gets cars of the same league. With friends: the server says. */
export function lineUp() {
  const r = online.room;
  if (r) {
    race.laps = r.laps;
    const lead = r.players.find((p) => p.seat === r.host)?.car ?? 'rally', others = rivals(lead);
    cars.forEach((c, seat) => { c.out = false; giveCar(c, r.players.find((p) => p.seat === seat)?.car ?? others[(seat - r.host + 4) % 4 - 1] ?? lead); });
  } else {
    race.laps = picked.laps;
    const others = rivals(picked.car);
    cars.forEach((c, i) => { c.out = i > 0 && picked.mode === 'time'; giveCar(c, i ? others[i - 1] : picked.car); });
  }
}
let building = 0;
/** Goes to another map. Building it takes a moment, so the page says so first. */
export async function setMap(id, now) {
  const look = sky_();
  if (M.id === id && M.look === look.join(':')) return;
  const mine_ = ++building;
  if (!now) {
    $('wait').hidden = false;
    await new Promise((r) => setTimeout(r, 60));
    if (mine_ !== building) return;
  }
  buildMap(dressed(mapOf(id), ...look));
  for (const w of WORDS) w.set(w.on);
  drawPlan();
  toGrid();
  race.state = 'ready';
  advance(0);
  $('wait').hidden = true;
}
export function start() {
  if (!online.room) {
    if (picked.mode === 'cup') { race.cup ??= { round: 0, points: [0, 0, 0, 0] }; setMap(MAPS[race.cup.round].id, true); }
    else { race.cup = null; setMap(picked.map, true); }
  } else setMap(online.room.map, true);
  lineUp();
  toGrid();
  Object.assign(race, { state: 'count', clock: 0, count: 3, zero: performance.now() + 3000, news: null });
  $('card').hidden = true;
  document.body.classList.add('racing');
  document.activeElement?.blur();
}
/** Counts the laps of a car, and tells yours about it. */
function countLap(c) {
  const n = floor(c.s / LOOP);
  if (n <= c.laps) return;
  c.laps = n;
  const t = race.clock - c.lapAt, first = !c.best, better = first || t < c.best;
  c.lapAt = race.clock;
  if (better) c.best = t;
  if (c !== me) return;
  const key = bestKey(M.id), old = store.get(key), record = !(old?.time <= t);
  if (record && !auto) store.set(key, { time: t, car: c.spec.id });
  tellMe(`${n + 1 === race.laps ? 'Last lap' : n < race.laps ? `Lap ${n + 1}` : 'Finish'}  ${clockText(t)}${record && old ? '  your record' : better && !first ? '  best lap' : ''}`);
}
export const tellMe = (text) => { race.news = { text, until: spray.time + 3 }; };
export function step(dt) {
  if (race.state === 'count' && (race.count -= dt) <= 0) race.state = 'go';
  if (race.state === 'count' && physics() !== 'classic') for (const c of racers()) if (mine(c)) stand(c);
  if (race.state === 'go' || race.state === 'done') {
    race.clock += dt;
    for (const c of racers()) if (mine(c)) moveOne(c, c === me && !auto && !c.done ? player() : null, dt); else ghost(c, dt);
    report(dt);
    hits();
    for (const c of racers()) {
      countLap(c);
      if (c.done || c.s < goal() || !mine(c)) continue;
      c.done = race.clock;
      report(1);
      say({ t: 'done', seat: seatOf(c), time: c.done });
      if (race.state === 'done' && !online.room) showResult();
    }
    if (me.done && race.state === 'go') finish();
  }
}
const POINTS = [10, 6, 4, 2];
function finish() {
  race.state = 'done';
  document.body.classList.remove('racing');
  const text = `You finished ${nth(placeOf(me))} of ${racers().length} in ${clockText(me.done)}.`;
  if (online.room) return view('lobby', text);
  if (me.out || racers().length === 1) { const best = store.get(bestKey(M.id)); return view('result', `${clockText(me.done)} for ${race.laps === 1 ? 'one lap' : race.laps + ' laps'}. Your best lap here: ${clockText(best?.time ?? me.best)}.`); }
  if (race.cup) { cars.map((c) => [c, placeOf(c)]).forEach(([c, n]) => { race.cup.points[seatOf(c)] += POINTS[n - 1]; }); race.cup.round++; }
  view('result', text);
}
