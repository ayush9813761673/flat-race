// Picking a map, a car, laps and the kind of race.
import { clamp } from '../util/math.js';
import { $, phone } from '../env.js';
import { CUP, mapOf, MAPS } from '../maps/data.js';
import { carOf, CARS } from '../cars/specs.js';
import { lookOf, online, picked, store, race, cam, inUnits, physics, settings, sky_ } from '../state.js';
import { topSpeed } from '../physics/drivetrain.js';
import { TUNING } from '../physics/tuning/index.js';
import { toGrid, cars } from '../cars/cars.js';
import { wakeSound } from '../audio/sound.js';
import { bestKey, clockText, endMode, lineUp, setMap, start } from '../race/rules.js';
import { say } from '../net/cars.js';
import { quit } from './card.js';
import { wipe } from './feel.js';
import { mode, MODES } from '../modes/index.js';
import { inCareer, openCareer } from '../modes/career.js';
import { play } from '../modes/replay.js';
import { TIME_NAMES, WEATHER_NAMES } from '../maps/weather.js';
import { M } from '../maps/course.js';
import { LAPS, OPEN, MODES as ALL, ROOM_MODES, TIMES, WEATHERS } from '../../shared/catalog.js';

const kindOf = () => mode();
/** Shows what is picked: place, car, laps and kind of race. With friends, the host picks the place and the laps. */
export function showPick() {
  const r = online.room, host = !r || r.host === r.seat && r.state === 'lobby', map = mapOf(r?.map ?? picked.map), car = carOf(picked.car), laps = r?.laps ?? picked.laps, best = store.get(bestKey(map.id));
  const cup = !r && picked.mode === 'cup', free = MODES[r?.mode ?? picked.mode].free;
  $('mapname').textContent = cup ? `All ${CUP.length} maps` : free ? 'Festival' : map.name;
  $('mapabout').textContent = cup ? 'One race on each, points for every place' : free ? 'Two by two kilometres of open country, all yours' : map.about + (best && !r && !kindOf().endless ? `. Your best lap: ${clockText(best.time)}` : '');
  $('carname').textContent = car.name;
  $('carkind').textContent = car.kind;
  const bar = (id, v) => { $(id).style.setProperty('--v', clamp(v, 0.08, 1)); };
  const top = physics() === 'classic' ? car.top * 0.95 : topSpeed(TUNING[car.id]);
  bar('b-speed', top / 112); bar('b-pull', (car.pull - 6) / 12.5); bar('b-grip', (car.grip - 0.7) / 0.6); bar('b-dirt', (car.dirt - 0.5) / 0.5);
  $('b-speed').lastChild.textContent = `${Math.round(inUnits(top))} ${settings.units}`;
  for (const b of $('place').querySelectorAll('button')) b.disabled = !host || cup || !!free;
  for (const b of $('laps').children) { b.disabled = !host; b.setAttribute('aria-pressed', +b.value === laps); }
  for (const [box, now] of [['weather', sky_()[0]], ['time', sky_()[1]]]) for (const b of $(box).children) { b.disabled = !host; b.setAttribute('aria-pressed', b.value === now); }
  const kind = r ? MODES[r.mode] : MODES[picked.mode], career = !r && picked.mode === 'career';
  $('modename').textContent = kind.name; $('modeabout').textContent = kind.about;
  for (const b of document.querySelectorAll('[data-mode]')) b.disabled = !host;
  $('laps').parentElement.hidden = !!kind.endless || career || !!mapOf(r?.map ?? picked.map).finish;
  for (const id of ['place', 'carturn', 'paint', 'bars', 'skyrow', 'timerow']) $(id).hidden = career;
  if (race.state === 'ready' || !$('go').disabled) $('go').textContent = career ? 'Open career' : free ? 'Drive' : 'Race';
}
export function pick(change) {
  const r = online.room;
  if (r) { if (change.car) { picked.car = change.car; say({ t: 'car', car: change.car, look: lookOf(change.car) }); } if (change.map || change.laps || change.weather || change.time || change.mode) say({ t: 'set', map: r.map, laps: r.laps, ...change }); }
  else Object.assign(picked, change);
  store.set('picked', picked);
  if (change.car) cam.swish = 1;                            // the camera swings round to the new car
  if (!r) {
    endMode();
    race.cup = race.event = race.visit = null;
    if (race.state === 'done') { race.state = 'ready'; toGrid(); }
    lineUp();
    for (const c of cars) c.root.visible = !c.out;
    setMap(MODES[picked.mode].free ? M.open ? M.id : OPEN[0] : picked.map);
  }
  showPick();
}
const turn_ = (list, id, by) => list[(list.findIndex((x) => x.id === id) + by + list.length) % list.length].id;
for (const b of document.querySelectorAll('[data-map]')) b.onclick = () => pick({ map: turn_(MAPS, online.room?.map ?? picked.map, +b.dataset.map) });
for (const b of document.querySelectorAll('[data-car]')) b.onclick = () => pick({ car: turn_(CARS, picked.car, +b.dataset.car) });
/** The next or the last car, as if its arrow was pressed. */
export const turnCar = (by) => document.querySelector(`[data-car="${by}"]`).click();
const choice = (box, list, change) => box.append(...list.map(([value, text]) => { const b = document.createElement('button'); b.type = 'button'; b.value = value; b.textContent = text; b.onclick = () => pick(change(value)); return b; }));
choice($('laps'), LAPS.map((n) => [n, n]), (laps) => ({ laps }));
choice($('weather'), WEATHERS.map((w) => [w, WEATHER_NAMES[w]]), (weather) => ({ weather }));
choice($('time'), TIMES.map((t) => [t, TIME_NAMES[t]]), (time) => ({ time }));
for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => { const r = online.room, list = r ? ROOM_MODES : ALL, now = r?.mode ?? picked.mode; pick({ mode: list[(list.indexOf(now) + +b.dataset.mode + list.length) % list.length] }); };
/** Phones: the whole screen, sideways, where the browser allows it. */
export function goWide() {
  if (!phone || document.fullscreenElement || !document.documentElement.requestFullscreen) return;
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => window.screen.orientation?.lock?.('landscape')).catch(() => {});
}
$('go').onclick = $('again').onclick = () => { if (inCareer() && !race.event) return openCareer(); wakeSound(); goWide(); if (race.cup?.round >= CUP.length) race.cup = null; wipe(start); };
$('home').onclick = quit;
$('watch').onclick = play;
