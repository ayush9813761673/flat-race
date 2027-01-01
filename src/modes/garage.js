// What the career costs and pays: cars, parts and races. No page needed here.
import { TUNING } from '../physics/tuning/index.js';

export const PRICES = { rally: 0, muscle: 3000, coupe: 5000, tanuki: 6500, ashdown: 8500, kaido: 10500, super: 12000, heckmann: 14000, sternberg: 15500, electric: 18000, hyper: 24000, zefiro: 28000, formula: 32000, vespera: 36000, merlin: 40000, colosse: 45000 };
export const PARTS = { engine: ['Engine', 'more pull'], tires: ['Tires', 'more grip'], weight: ['Weight', 'lighter'] };
export const partPrice = (id, level) => Math.round((600 + PRICES[id] * 0.07) * (level + 1) / 50) * 50;
/** The races, from easy to hard. `stars` opens an event once you have that many medals. */
export const EVENTS = [
  { id: 'first', name: 'First snow', map: 'winter', mode: 'race', laps: 1, skill: 0.86, prize: 900, stars: 0 },
  { id: 'coastday', name: 'Beach road', map: 'coast', mode: 'race', laps: 1, skill: 0.88, prize: 1000, stars: 0 },
  { id: 'gates1', name: 'Canyon rush', map: 'desert', mode: 'rush', laps: 1, prize: 1100, stars: 1 },
  { id: 'slide1', name: 'Slide school', map: 'gp', mode: 'drift', laps: 1, prize: 1200, stars: 2 },
  { id: 'leaves', name: 'Falling leaves', map: 'alps', mode: 'race', laps: 2, skill: 0.9, prize: 1600, stars: 3 },
  { id: 'fest1', name: 'Festival opening', map: 'ring', mode: 'race', laps: 1, skill: 0.9, prize: 1700, stars: 4 },
  { id: 'out1', name: 'Night knockout', map: 'city', mode: 'knockout', laps: 1, skill: 0.91, prize: 1900, stars: 5 },
  { id: 'rain', name: 'Storm on the coast', map: 'coast', mode: 'race', laps: 2, weather: 'rain', skill: 0.92, prize: 2400, stars: 7 },
  { id: 'dock', name: 'Dock drift night', map: 'park', mode: 'drift', laps: 2, time: 'night', prize: 2200, stars: 6 },
  { id: 'fest2', name: 'Gravel and jumps', map: 'forest', mode: 'race', laps: 1, skill: 0.92, prize: 2500, stars: 8 },
  { id: 'gates2', name: 'Rush after dark', map: 'alps', mode: 'rush', laps: 1, time: 'night', prize: 2600, stars: 9 },
  { id: 'white', name: 'White Grand Prix', map: 'gp', mode: 'race', laps: 2, weather: 'snow', skill: 0.94, prize: 3400, stars: 12 },
  { id: 'fest3', name: 'Night climb', map: 'hill', mode: 'race', laps: 1, time: 'night', skill: 0.94, prize: 3500, stars: 12 },
  { id: 'pass', name: 'Over the high pass', map: 'himal', mode: 'race', laps: 1, skill: 0.93, prize: 3800, stars: 13 },
  { id: 'slide2', name: 'Wet slides', map: 'city', mode: 'drift', laps: 2, weather: 'rain', prize: 3600, stars: 15 },
  { id: 'fog', name: 'Fog in the canyon', map: 'desert', mode: 'knockout', laps: 1, weather: 'fog', skill: 0.96, prize: 4500, stars: 18 },
  { id: 'pass2', name: 'The pass in the rain', map: 'himal', mode: 'race', laps: 1, weather: 'rain', time: 'sunset', skill: 0.97, prize: 5500, stars: 20 },
  { id: 'final', name: 'The Grand Final', map: 'gp', mode: 'race', laps: 3, time: 'sunset', skill: 0.99, prize: 8000, stars: 26 },
];
const empty = () => ({ credits: 0, cars: ['rally'], car: 'rally', parts: {}, medals: {} });
/** Reads the saved career; anything odd in it is replaced. */
export function cleaned(raw) {
  const c = { ...empty(), ...(raw && typeof raw === 'object' ? raw : {}) };
  c.credits = Number.isFinite(c.credits) ? Math.max(0, Math.round(c.credits)) : 0;
  c.cars = ['rally', ...(Array.isArray(c.cars) ? c.cars : []).filter((id) => id !== 'rally' && Object.hasOwn(PRICES, id))];
  if (!c.cars.includes(c.car)) c.car = 'rally';
  c.parts = Object.fromEntries(c.cars.map((id) => [id, Object.fromEntries(Object.keys(PARTS).map((p) => [p, Math.min(3, Math.max(0, Math.floor(+c.parts?.[id]?.[p] || 0)))]))]));
  c.medals = Object.fromEntries(EVENTS.map((e) => [e.id, Math.min(3, Math.max(0, Math.floor(+c.medals?.[e.id] || 0)))]));
  return c;
}
/** The numbers of a car with its parts. */
export function tuned(id, parts) {
  const t = TUNING[id], { engine = 0, tires = 0, weight = 0 } = parts ?? {};
  return { ...t, engine: { ...t.engine, torque: t.engine.torque * (1 + 0.07 * engine) }, grip: t.grip * (1 + 0.025 * tires), mass: t.mass * (1 - 0.035 * weight) };
}
/** What you win: the full prize for gold, less for the others, and less again for a race you have won before. */
export const payOf = (event, medal, before) => Math.round([0.1, 0.4, 0.65, 1][medal] * event.prize * (medal > before ? 1 : 0.4) / 10) * 10;
