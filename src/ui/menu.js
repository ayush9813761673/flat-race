// Picking a map, a car, laps and the kind of race.
import { clamp } from '../util/math.js';
import { $, phone } from '../env.js';
import { mapOf, MAPS } from '../maps/data.js';
import { carOf, CARS } from '../cars/specs.js';
import { online, picked, store, race, MODES, inUnits, physics, settings, sky_ } from '../state.js';
import { topSpeed } from '../physics/drivetrain.js';
import { TUNING } from '../physics/tuning/index.js';
import { toGrid, cars } from '../cars/cars.js';
import { wakeSound } from '../audio/sound.js';
import { bestKey, clockText, lineUp, setMap, start } from '../race/rules.js';
import { say } from '../net/cars.js';
import { quit } from './card.js';
import { TIME_NAMES, WEATHER_NAMES } from '../maps/weather.js';
import { LAPS, TIMES, WEATHERS } from '../../shared/catalog.js';

/** Shows what is picked: place, car, laps and kind of race. With friends, the host picks the place and the laps. */
export function showPick() {
  const r = online.room, host = !r || r.host === r.seat && r.state === 'lobby', map = mapOf(r?.map ?? picked.map), car = carOf(picked.car), laps = r?.laps ?? picked.laps, best = store.get(bestKey(map.id));
  const cup = !r && picked.mode === 'cup';
  $('mapname').textContent = cup ? 'All six maps' : map.name;
  $('mapabout').textContent = cup ? 'One race on each, points for every place' : map.about + (best && !r ? `. Your best lap: ${clockText(best.time)}` : '');
  $('carname').textContent = car.name;
  $('carkind').textContent = car.kind;
  const bar = (id, v) => { $(id).style.setProperty('--v', clamp(v, 0.08, 1)); };
  const top = physics() === 'classic' ? car.top * 0.95 : topSpeed(TUNING[car.id]);
  bar('b-speed', top / 102); bar('b-pull', (car.pull - 6) / 12.5); bar('b-grip', (car.grip - 0.7) / 0.6); bar('b-dirt', (car.dirt - 0.5) / 0.5);
  $('b-speed').lastChild.textContent = `${Math.round(inUnits(top))} ${settings.units}`;
  for (const b of $('place').querySelectorAll('button')) b.disabled = !host || cup;
  for (const b of $('laps').children) { b.disabled = !host; b.setAttribute('aria-pressed', +b.value === laps); }
  for (const [box, now] of [['weather', sky_()[0]], ['time', sky_()[1]]]) for (const b of $(box).children) { b.disabled = !host; b.setAttribute('aria-pressed', b.value === now); }
  $('modes-row').hidden = !!r;
  for (const b of $('modes').children) b.setAttribute('aria-pressed', b.value === picked.mode);
}
export function pick(change) {
  const r = online.room;
  if (r) { if (change.car) { picked.car = change.car; say({ t: 'car', car: change.car }); } if (change.map || change.laps || change.weather || change.time) say({ t: 'set', map: r.map, laps: r.laps, ...change }); }
  else Object.assign(picked, change);
  store.set('picked', picked);
  if (!r) {
    race.cup = null;
    if (race.state === 'done') { race.state = 'ready'; toGrid(); }
    lineUp();
    for (const c of cars) c.root.visible = !c.out;
    setMap(picked.map);
  }
  showPick();
}
const turn_ = (list, id, by) => list[(list.findIndex((x) => x.id === id) + by + list.length) % list.length].id;
for (const b of document.querySelectorAll('[data-map]')) b.onclick = () => pick({ map: turn_(MAPS, online.room?.map ?? picked.map, +b.dataset.map) });
for (const b of document.querySelectorAll('[data-car]')) b.onclick = () => pick({ car: turn_(CARS, picked.car, +b.dataset.car) });
const choice = (box, list, change) => box.append(...list.map(([value, text]) => { const b = document.createElement('button'); b.type = 'button'; b.value = value; b.textContent = text; b.onclick = () => pick(change(value)); return b; }));
choice($('laps'), LAPS.map((n) => [n, n]), (laps) => ({ laps }));
choice($('weather'), WEATHERS.map((w) => [w, WEATHER_NAMES[w]]), (weather) => ({ weather }));
choice($('time'), TIMES.map((t) => [t, TIME_NAMES[t]]), (time) => ({ time }));
choice($('modes'), Object.entries(MODES), (mode) => ({ mode }));
/** Phones: the whole screen, sideways, where the browser allows it. */
export function goWide() {
  if (!phone || document.fullscreenElement || !document.documentElement.requestFullscreen) return;
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => window.screen.orientation?.lock?.('landscape')).catch(() => {});
}
$('go').onclick = $('again').onclick = () => { wakeSound(); goWide(); if (race.cup?.round >= MAPS.length) race.cup = null; start(); };
$('home').onclick = quit;
