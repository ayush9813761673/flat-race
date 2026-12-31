// Knockout: every 30 seconds the last car is out. In a room the host's page decides, so everybody sees the same.
import { max } from '../util/math.js';
import { online, race } from '../state.js';
import { me, racers } from '../cars/cars.js';
import { clockText, endFor, nth, placeOf, tellMe } from '../race/rules.js';

export const EVERY = 30;
const left = () => racers().filter((c) => !c.done);
let next = EVERY;
export const knockout = {
  name: 'Knockout', about: 'Every 30 seconds the last car is out', endless: true,
  begin() { next = EVERY; },
  step() {
    for (const c of racers()) if (c !== me && c.done && !c.won && race.clock > c.done + 2.5 && !c.gone) { c.gone = true; c.root.visible = false; }
    if (race.clock < next) return;
    next += EVERY;
    const r = online.room, on = left();
    if (r && r.host !== r.seat || on.length < 2) return;
    const last = on.reduce((a, b) => (b.s < a.s ? b : a));
    endFor(last);
    if (last !== me && me.done === 0) tellMe(`${last.spec.name} is out`);
    if (on.length === 2) { const first = on.find((c) => c !== last); first.won = true; endFor(first); }
  },
  /** A car that is out ranks by how long it lasted. */
  rank: (c) => c.won ? 1e9 : c.done ? c.done - 1e6 : c.s,
  heard() { const on = left(); if (on.length === 1 && racers().length > 1) on[0].won = true; },
  hud() { const n = left().length; return [nth(placeOf(me)), `${n} cars left`, me.done ? '' : `Last one out in ${max(0, Math.ceil(next - race.clock))}`]; },
  note: (c) => c.won ? 'winner' : c.done ? `out after ${clockText(c.done)}` : 'still in',
  verdict: () => me.won ? 'You are the last one on the road. You win!' : `You are out after ${clockText(me.done)} and came ${nth(placeOf(me))}.`,
};
