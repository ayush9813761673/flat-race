// Drift: points for angle and speed. The chain grows while you keep sliding and is lost when you hit something.
import { abs, floor, hypot, min } from '../util/math.js';
import { ROAD } from '../maps/course.js';
import { online, race, settings } from '../state.js';
import { me } from '../cars/cars.js';
import { say } from '../net/cars.js';
import { nth, placeOf, tellMe } from '../race/rules.js';
import { racers } from '../cars/cars.js';
import { medalFor } from './medals.js';

export const chain = { points: 0, time: 0, rest: 0, told: 0 };
const times = () => min(1 + floor(chain.time / 1.5), 6);
const number = (n) => Math.round(n).toLocaleString('en');
/** Points of one second at this slide: `angle` in radians, `speed` in m/s. */
export const pointsFor = (angle, speed) => angle < 0.14 || speed < 7 ? 0 : min(angle, 1.05) * 57.3 * speed * 0.35;
function bank() {
  if (chain.points < 1) return;
  const got = chain.points * times();
  me.points += got;
  tellMe(`+${number(got)}`);
  Object.assign(chain, { points: 0, time: 0, rest: 0 });
}
export const drift = {
  name: 'Drift', about: 'Slide for points: angle, speed and long chains', alone: true, medals: [5000, 15000, 32000],
  begin() {
    Object.assign(chain, { points: 0, time: 0, rest: 0, told: 0 });
    race.assist = { ...settings, stability: false, traction: false, road: false, braking: false };       // help that stops slides would spoil it
  },
  step(dt) {
    if (me.done) return;
    const hit = me.sim ? me.sim.hit > 0.25 : false, speed = hypot(me.u, me.w), angle = me.u > 0 ? Math.atan2(abs(me.w), me.u) : 0, on = abs(me.d) < ROAD + 1.2, now = on ? pointsFor(angle, speed) : 0;
    if (hit && chain.points) { Object.assign(chain, { points: 0, time: 0, rest: 0 }); tellMe('Chain lost'); }
    if (now) { chain.points += now * dt; chain.time += dt; chain.rest = 0; }
    else if (chain.points) { chain.rest += dt * (on ? 1 : 2); if (chain.rest > 1.4) bank(); }
    if (online.room && race.clock > chain.told + 0.5) { chain.told = race.clock; say({ t: 'score', seat: online.room.seat, score: Math.round(me.points) }); }
  },
  last(c) { if (c === me) bank(); },
  rank: (c) => c.points,
  hud: (lap) => [number(me.points), chain.points >= 1 ? `${number(chain.points)} × ${times()}` : lap, racers().length > 1 ? nth(placeOf(me)) : ''],
  note: (c) => `${number(c.points)} points`,
  verdict: () => `${number(me.points)} points${racers().length > 1 ? `, that is ${nth(placeOf(me))}` : ''}.${racers().length > 1 ? '' : medalFor('drift', me.points / race.laps)}`,
  score: () => me.points / race.laps,
};
