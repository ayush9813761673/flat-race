// What several parts share: the race, what the player picked, and the room with friends.
import { asked } from './env.js';
import { mapOf } from './maps/data.js';
import { M } from './maps/course.js';
import { carOf } from './cars/specs.js';
import { cleanLook, LAPS, MODES, TIMES, WEATHERS } from '../shared/catalog.js';

export const cam = { yaw: 0, back: 7, up: 2.4, fast: 0, rush: false, jump: true, view: 0 };
export const VIEWS = ['Behind', 'Far behind', 'Bonnet', 'Driver'];

export const race = { state: 'ready', clock: 0, count: 0, laps: 1, cup: null, event: null, visit: null, assist: null };       // visit: a race found on the festival map
//       // ready, count, go, done, replay
export let auto = asked.has('auto');        // ?auto drives by itself
export function setAuto(on) { auto = on; }
/** What the player picked in the menu. It is remembered on this device. */
export const store = { get(k) { try { return JSON.parse(localStorage.getItem('flat-race:' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('flat-race:' + k, JSON.stringify(v)); } catch { /* private window */ } } };
export const picked = { map: 'winter', car: 'rally', laps: 2, mode: 'race', weather: 'usual', time: 'usual', ...store.get('picked') };
for (const k of ['map', 'car', 'mode', 'weather', 'time']) if (asked.has(k)) picked[k] = asked.get(k);
if (asked.has('laps')) picked.laps = +asked.get('laps');
picked.map = mapOf(picked.map).id; picked.car = carOf(picked.car).id;
if (!LAPS.includes(picked.laps)) picked.laps = 2;
if (!MODES.includes(picked.mode)) picked.mode = 'race';
if (!WEATHERS.includes(picked.weather)) picked.weather = 'usual';
if (!TIMES.includes(picked.time)) picked.time = 'usual';
/** The colours the player gave to each car. */
const looks = { ...store.get('looks') };
export const lookOf = (id) => cleanLook(looks[id]);
export function setLook(id, look) { looks[id] = cleanLook(look) ?? undefined; store.set('looks', looks); }
/** What was saved here. Until `helps` 2, strong help was what everybody had without asking for it: it drove the car like a train on rails. */
const saved = { ...store.get('settings') };
if (saved.helps !== 2) { if (saved.road) saved.road = 'light'; if (saved.braking) saved.braking = 'light'; }
// Music was off, quiet or loud before there were sliders.
if (saved.music) { saved.tunes ??= { off: 0, quiet: 60, loud: 95 }[saved.music] ?? 60; delete saved.music; }
/** How the player likes it. `physics`: 'new' has tires, springs and gears, 'classic' is the first, simple handling. `level`: the computer cars. */
export const settings = { physics: 'new', level: 'easy', road: 'light', braking: 'light', gears: 'auto', abs: true, traction: true, stability: true, steering: true, rumble: true, shake: true, sfx: 80, around: 80, tunes: 60, play: 'game', scenes: true, damage: true, hands: 'gloves', skin: 'tan', units: 'km/h', ...saved, helps: 2 };
if (['new', 'classic'].includes(asked.get('physics'))) settings.physics = asked.get('physics');
export function saveSettings(change) { Object.assign(settings, change); store.set('settings', settings); }
/** How loud a slider is set: 1 where the effects and the surroundings begin. Ears hear it evenly when it grows with the square. */
export const volume = (key) => (Math.min(100, Math.max(0, +settings[key] || 0)) / 80) ** 2;
/** Metres a second in the unit the player likes. */
export const inUnits = (v) => v * (settings.units === 'mph' ? 2.23694 : 3.6);
/** The handling of this race. In a room the host decides for everybody. The festival only knows the new one. */
export const physics = () => M.open ? 'new' : online.room?.physics ?? (race.event ? 'new' : settings.physics);

// Needs the server (server.js). Everyone drives their own car and sends it 20 times a second;
// the host also drives the empty seats. Opened as a plain file, the game is for one player.
export const online = { ws: null, room: null, name: null, login: 'name', email: '', since: 0, lost: false, invite: asked.get('room') };
/** The weather and the time of day of this race. */
export const sky_ = () => { const { weather = 'usual', time = 'usual' } = online.room ?? race.event ?? picked; return [weather, time]; };
