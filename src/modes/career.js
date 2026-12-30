// The career page: races that pay credits, and a garage. What things cost and pay is in garage.js.
import { $ } from '../env.js';
import { online, picked, race, store } from '../state.js';
import { carOf, CARS } from '../cars/specs.js';
import { mapOf } from '../maps/data.js';
import { TIME_NAMES, WEATHER_NAMES } from '../maps/weather.js';
import { placeOf, start } from '../race/rules.js';
import { racers, me } from '../cars/cars.js';
import { view } from '../ui/card.js';
import { wakeSound } from '../audio/sound.js';
import { goWide } from '../ui/menu.js';
import { MODES } from './index.js';
import { cleaned, EVENTS, PARTS, partPrice, payOf, PRICES, tuned } from './garage.js';
import { MEDALS, medalOf } from './medals.js';

export let career = cleaned(store.get('career'));
const save = () => store.set('career', career);
const stars = () => Object.values(career.medals).reduce((a, b) => a + b, 0);
/** After an event: medal, credits and what to say. */
export function settle() {
  const e = race.event, alone = racers().length === 1, medal = alone ? medalOf(e.mode, MODES[e.mode].score()) : Math.max(0, 4 - placeOf(me)), before = career.medals[e.id], pay = payOf(e, medal, before);
  career.credits += pay; career.medals[e.id] = Math.max(before, medal);
  save();
  return `${medal ? `${MEDALS[medal - 1][0].toUpperCase() + MEDALS[medal - 1].slice(1)} medal. ` : ''}You win ${pay.toLocaleString('en')} credits.`;
}
const button = (text, click, more = {}) => Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: click, ...more });
const el = (tag, text, name) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (name) e.className = name; return e; };
let shop = 0;                               // the car the garage shows
export function showCareer() {
  const spec = CARS[shop], own = career.cars.includes(spec.id), now = stars(), parts = career.parts[spec.id] ?? {};
  $('credits').textContent = `${career.credits.toLocaleString('en')} credits, ${now} of ${EVENTS.length * 3} medals`;
  $('c-name').textContent = spec.name; $('c-kind').textContent = own ? spec.id === career.car ? `${spec.kind}, your car` : `${spec.kind}, in your garage` : `${spec.kind}, ${PRICES[spec.id].toLocaleString('en')} credits`;
  const box = $('c-parts'); box.replaceChildren();
  if (!own) box.append(button(`Buy for ${PRICES[spec.id].toLocaleString('en')}`, () => { career.credits -= PRICES[spec.id]; career.cars.push(spec.id); career.car = spec.id; career = cleaned(career); save(); showCareer(); }, { disabled: career.credits < PRICES[spec.id] }));
  else for (const [id, [name, does]] of Object.entries(PARTS)) {
    const level = parts[id] ?? 0, price = partPrice(spec.id, level), row = el('div', undefined, 'part');
    row.append(el('span', name), el('small', '●'.repeat(level) + '○'.repeat(3 - level) + '  ' + does), button(level === 3 ? 'Full' : price.toLocaleString('en'), () => { career.credits -= price; career.parts[spec.id][id]++; save(); showCareer(); }, { disabled: level === 3 || career.credits < price, ariaLabel: `${name}: ${level === 3 ? 'full' : `buy level ${level + 1} for ${price} credits`}` }));
    box.append(row);
  }
  $('events').replaceChildren(...EVENTS.map((e) => {
    const li = el('li'), open = now >= e.stars, extra = [e.laps > 1 && MODES[e.mode].endless !== true ? `${e.laps} laps` : '', e.weather ? WEATHER_NAMES[e.weather].toLowerCase() : '', e.time ? TIME_NAMES[e.time].toLowerCase() : ''].filter(Boolean).join(', ');
    const b = button('', () => { wakeSound(); goWide(); race.event = e; race.cup = null; start(); }, { disabled: !open });
    b.append(el('b', e.name), el('small', open ? `${MODES[e.mode].name}, ${mapOf(e.map).name}${extra ? ', ' + extra : ''}` : `Opens with ${e.stars} medal${e.stars === 1 ? '' : 's'}`), el('i', '●'.repeat(career.medals[e.id]) + '○'.repeat(3 - career.medals[e.id])), el('span', e.prize.toLocaleString('en')));
    li.append(b);
    return li;
  }));
}
export function openCareer() {
  race.event = null;
  shop = Math.max(0, CARS.findIndex((c) => c.id === career.car));
  view('career', 'Win races, buy cars, make them faster.');
  showCareer();
}
for (const b of document.querySelectorAll('[data-shop]')) b.onclick = () => {
  shop = (shop + +b.dataset.shop + CARS.length) % CARS.length;
  if (career.cars.includes(CARS[shop].id)) { career.car = CARS[shop].id; save(); }
  showCareer();
};
/** Which car and which computer drivers an event has. */
export const lineOf = (e) => ({ car: career.car, tune: tuned(career.car, career.parts[career.car]), others: CARS.filter((c) => c.level === carOf(career.car).level && c.id !== career.car).slice(0, 3).map((c) => c.id), skill: e.skill ?? 0.95 });
export const inCareer = () => !online.room && picked.mode === 'career';
