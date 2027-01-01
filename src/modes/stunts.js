// Stunts: long jumps, turns in the air, rolls and long slides give points and fill the nitro.
import { abs, hypot, max, min } from '../util/math.js';
import { race, store } from '../state.js';
import { me } from '../cars/cars.js';
import { spray } from '../render/spray.js';
import { tellMe } from '../race/rules.js';
import { mode, MODES } from './index.js';
import { judge } from './judge.js';

const now = { air: 0, turn: 0, roll: 0, pitch: 0, slide: 0, still: 0 }, clear = () => Object.assign(now, { air: 0, turn: 0, roll: 0, pitch: 0 });
export const stunts = { total: 0, best: 0, ...store.get('stunts') };
function won({ points, name }) {
  stunts.total += points; stunts.best = max(stunts.best, points); store.set('stunts', stunts);
  me.sim.tank = min(1, me.sim.tank + points / 1000);
  if (!race.news || race.news.until <= spray.time || race.news.stunt) { tellMe(`${name} +${points}`); race.news.until -= 1; race.news.stunt = true; }
}
/** Watches your car, once for every picture. */
export function watchStunts(dt) {
  const b = me.sim;
  if (!b || !dt || race.state !== 'go' || mode() === MODES.drift) { clear(); now.slide = 0; return; }
  if (b.air > 0) {
    now.air += dt;
    now.turn -= (b.wx * b.Y[0] + b.wy * b.Y[1] + b.wz * b.Y[2]) * dt; now.roll += (b.wx * b.Z[0] + b.wy * b.Z[1] + b.wz * b.Z[2]) * dt; now.pitch += (b.wx * b.X[0] + b.wy * b.X[1] + b.wz * b.X[2]) * dt;
    now.still = 0;
  } else if (now.air) {
    // A wheel may touch for a moment: the flight is over when the car stays down.
    if ((now.still += dt) > 0.25) { const j = judge(now, b.Y[1] > 0.7); clear(); if (j) won(j); }
  }
  const slides = !b.air && abs(Math.atan2(b.w, max(b.speed, 1))) > 0.22 && hypot(b.vx, b.vz) > 11;
  if (slides) now.slide += dt;
  else if (now.slide) { const t = now.slide; now.slide = 0; if (t > 1.3) won({ points: Math.round(t * 8) * 10, name: 'Drift' }); }
}
