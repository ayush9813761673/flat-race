// Crashes: what the physics noted becomes dents, sparks and flying bits, and friends see it too.
import { min } from '../util/math.js';
import { online, race, settings } from '../state.js';
import { me, racers } from '../cars/cars.js';
import { hurt } from '../cars/damage.js';
import { DENT } from '../physics/dents.js';
import { click } from '../audio/clicks.js';
import { mine, say, seatOf } from '../net/cars.js';
import { throwBits, throwSparks } from '../render/sparks.js';
import { replay } from '../modes/replay.js';
import { M } from '../maps/course.js';

const two = (x) => Math.round(x * 100) / 100;
/** One hit on a car: here, or told by a friend's computer. */
export function crash(c, hit) {
  const at = settings.damage ? hurt(c, hit, replay.rows) ?? hit : hit, v = hit[6];
  show(c, at, v);
  if (c === me && v > 9) click('glass', 0.6);
}
export function show(c, at, v) { throwSparks(c, at, min(60, Math.round(v * 3)), min(v / 10, 1.5)); if (v > 5) throwBits(c, at, min(14, Math.round(v * 0.7))); }
/** Once for every picture: takes what the physics noted since the last one. */
export function crashes(dt) {
  for (const c of racers()) {
    const o = c.sim ?? c, list = o.blows;
    c.sinceHit = (c.sinceHit ?? 9) + dt;
    if (!list?.length) continue;
    o.blows = null;
    if (!mine(c) || race.state !== 'go' && race.state !== 'done') continue;
    for (const { x, y, z, nx, ny, nz, v, rub } of list) {
      const hit = [x, y, z, nx, ny, nz, min(v, 60)].map(two);
      if (v > DENT.least && c.sinceHit > 0.12) {
        crash(c, hit);
        if (online.room) say({ t: 'hit', seat: seatOf(c), h: hit });
      } else if (rub > 6 && !M.open && Math.random() < dt * 50) { throwSparks(c, hit, 1 + Math.round(min(rub / 12, 4)), 0.2); if (c === me) click('scrape', 0.07); }
    }
    if (list.some((h) => h.v > DENT.least)) c.sinceHit = 0;
  }
}
