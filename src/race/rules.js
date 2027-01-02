// The race: countdown, laps, places, finish and the cup.
import { finale } from '../modes/scenes.js';
import { floor } from '../util/math.js';
import { $ } from '../env.js';
import { CUP, mapOf } from '../maps/data.js';
import { LOOP, M } from '../maps/course.js';
import { rivals } from '../cars/specs.js';
import { lookOf, race, online, picked, store, auto, physics, sky_ } from '../state.js';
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
import { WORDS, pace } from '../ui/effects.js';
import { warmUp } from '../render/passes.js';
import { showSong } from '../ui/feel.js';
import { click } from '../audio/clicks.js';
import { mode, MODES } from '../modes/index.js';
import { lineOf, settle } from '../modes/career.js';
import { newFilm } from '../modes/replay.js';
import { settleVisit } from '../modes/roam.js';
import { OPEN } from '../../shared/catalog.js';

const goal = () => mode().endless ? Infinity : M.finish ?? LOOP * race.laps;
const rank = (c) => mode().rank?.(c) ?? (c.done ? 1e9 - c.done : c.s);
export const placeOf = (c) => { const mine_ = rank(c); return 1 + racers().filter((o) => o !== c && rank(o) > mine_).length; };
let running = null;
/** Puts away what the last kind of race left on the road. */
export function endMode() { running?.end?.(); running = null; race.assist = null; }
/** This car is through. Friends hear about it. */
export function endFor(c) {
  if (c.done) return;
  mode().last?.(c);
  c.done = race.clock;
  report(1);
  say({ t: 'done', seat: seatOf(c), time: c.done, score: Math.max(0, Math.round((mode() === MODES.rush ? c.reached : c.points) ?? 0)) });
  if (race.state === 'done' && !online.room && !$('card').hidden) showResult();
}
export const clockText = (t) => `${floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
/** Where the best lap of a map is kept: each handling, weather and time of day has its own. */
export const bestKey = (map) => { const look = sky_().join(':'); return `${physics() === 'classic' ? 'best' : 'best2'}:${map}${look === 'usual:usual' ? '' : ':' + look}`; };
export const nth = (n) => n + ['st', 'nd', 'rd', 'th'][n - 1];

/** Who drives what. Alone: the computer gets cars of the same league. With friends: the server says. */
export function lineUp() {
  pickCars();
  if (mapOf(online.room?.map ?? race.event?.map ?? race.visit?.map ?? (race.cup ? M.id : picked.map)).finish) race.laps = 1;        // from one place to another there is only one way
}
function pickCars() {
  const r = online.room;
  if (r) {
    race.laps = r.laps;
    const lead = r.players.find((p) => p.seat === r.host)?.car ?? 'rally', others = rivals(lead);
    cars.forEach((c, seat) => { const p = r.players.find((o) => o.seat === seat && !o.away); c.out = !p && !!mode().alone; c.tune = c.skill = null; if (!c.out || !c.root) giveCar(c, p?.car ?? others[(seat - r.host + 4) % 4 - 1] ?? lead, p?.look ?? null); });
  } else if (race.event) {
    const e = race.event, { car, tune, others, skill } = lineOf(e);
    race.laps = e.laps;
    cars.forEach((c, i) => { c.out = i > 0 && !!mode().alone; c.tune = i ? null : tune; c.skill = i ? skill + 0.015 * i : null; if (!c.out || !c.root) giveCar(c, i ? others[i - 1] : car, i ? null : lookOf(car)); });
  } else {
    race.laps = race.visit ? 1 : picked.laps;
    const others = rivals(picked.car);
    cars.forEach((c, i) => { c.out = i > 0 && !!mode().alone; c.tune = c.skill = null; if (!c.out || !c.root) giveCar(c, i ? others[i - 1] : picked.car, i ? null : lookOf(picked.car)); });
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
  warmUp(); pace.wait(1.5);
  drawPlan();
  toGrid();
  race.state = 'ready';
  advance(0);
  $('wait').hidden = true;
}
export function start() {
  endMode();
  if (online.room) race.event = race.visit = null;
  if (race.event) setMap(race.event.map, true);
  else if (race.visit) setMap(race.visit.map, true);
  else if (mode().free) setMap(M.open ? M.id : OPEN[0], true);
  else if (!online.room) {
    if (picked.mode === 'cup') { race.cup ??= { round: 0, points: [0, 0, 0, 0] }; setMap(CUP[race.cup.round].id, true); }
    else { race.cup = null; setMap(picked.map, true); }
  } else setMap(online.room.map, true);
  lineUp();
  toGrid();
  for (const c of cars) Object.assign(c, { points: 0, reached: null, won: false, gone: false });
  running = mode();
  const free = running.free && !online.room;
  running.begin?.();
  newFilm();
  document.body.classList.remove('replay');
  Object.assign(race, { state: 'count', clock: 0, count: free ? 0.05 : 3, zero: performance.now() + (free ? 50 : 3000), news: null });
  warmUp(); pace.wait(1.5);                        // everything has arrived by now
  $('card').hidden = true;
  document.body.classList.add('racing');
  document.activeElement?.blur();
  showSong();
}
/** Counts the laps of a car, and tells yours about it. */
function countLap(c) {
  const n = M.finish && !mode().endless ? +(c.s >= M.finish) : floor(c.s / LOOP);
  if (n <= c.laps) return;
  c.laps = n;
  const t = race.clock - c.lapAt, first = !c.best, better = first || t < c.best;
  mode().lap?.(c, t);
  c.lapAt = race.clock;
  if (better) c.best = t;
  if (c !== me) return;
  const key = bestKey(M.id), old = store.get(key), record = !(old?.time <= t);
  if (record && !auto) store.set(key, { time: t, car: c.spec.id });
  tellMe(`${mode().endless ? `Lap ${n + 1}` : n + 1 === race.laps ? 'Last lap' : n < race.laps ? `Lap ${n + 1}` : 'Finish'}  ${clockText(t)}${record && old ? '  your record' : better && !first ? '  best lap' : ''}`);
  if (!me.done && c.s < goal()) click(record && old || better && !first ? 'best' : 'lap');
}
export const tellMe = (text) => { race.news = { text, until: spray.time + 3 }; };
export function step(dt) {
  if (race.state === 'count' && (race.count -= dt) <= 0) race.state = 'go';
  if (race.state === 'count' && physics() !== 'classic') for (const c of racers()) if (mine(c)) stand(c);
  // Friends see what you do on the grid: lights, doors, a dance.
  if (race.state === 'count' && online.room) { for (const c of racers()) if (!mine(c)) ghost(c, dt); report(dt); }
  if (race.state === 'go' || race.state === 'done') {
    race.clock += dt;
    for (const c of racers()) if (mine(c)) moveOne(c, c === me && !auto && !c.done ? player() : null, dt); else ghost(c, dt);
    report(dt);
    hits();
    mode().step?.(dt);
    for (const c of racers()) {
      countLap(c);
      if (c.done || c.s < goal() || !mine(c)) continue;
      endFor(c);
    }
    if (me.done && race.state === 'go') finish();
  }
}
const POINTS = [10, 6, 4, 2];
function finish() {
  race.state = 'done'; finale(placeOf(me));
  click(placeOf(me) === 1 ? 'win' : 'end'); if (placeOf(me) < 4) click('cheer');
  document.body.classList.remove('racing');
  const text = `You finished ${nth(placeOf(me))} of ${racers().length} in ${clockText(me.done)}.`;
  if (online.room) return view('lobby', text);
  if (race.visit) return view('result', `${text} ${settleVisit(placeOf(me))}`);
  if (race.event) return view('result', `${mode().verdict?.() ?? text} ${settle()}`);
  if (mode().verdict) return view('result', mode().verdict());
  if (racers().length === 1) { const best = store.get(bestKey(M.id)); return view('result', `${clockText(me.done)} for ${race.laps === 1 ? 'one lap' : race.laps + ' laps'}. Your best lap here: ${clockText(best?.time ?? me.best)}.`); }
  if (race.cup) { cars.map((c) => [c, placeOf(c)]).forEach(([c, n]) => { race.cup.points[seatOf(c)] += POINTS[n - 1]; }); race.cup.round++; }
  view('result', text);
}
