// How every engine sounds, and how fast it turns. No page.
import { abs, clamp, max } from '../util/math.js';
import { TUNING } from '../physics/tuning/index.js';
import { ratioOf } from '../physics/drivetrain.js';

const even = (n) => Array.from({ length: n }, (_, i) => i / n);
export const VOICES = {
  rally: { fires: even(4), pipe: 92, rough: 0.12, crackle: 1, turbo: 1 },
  coupe: { fires: even(6), pipe: 118, rough: 0.05, crackle: 0.5 },
  // A cross-plane V8 does not fire evenly on each side: that is its burble.
  muscle: { fires: [0, 0.095, 0.25, 0.345, 0.5, 0.655, 0.75, 0.905], pipe: 74, rough: 0.16, crackle: 0.6 },
  super: { fires: even(8), pipe: 150, rough: 0.05, crackle: 0.9 },
  hyper: { fires: even(12), pipe: 138, rough: 0.03, crackle: 0.7 },
  vespera: { fires: even(12), pipe: 156, rough: 0.05, crackle: 1 },
  zefiro: { fires: even(12), pipe: 126, rough: 0.02, crackle: 0.5, whine: 1.5 },
  tanuki: { fires: even(6), pipe: 98, rough: 0.07, crackle: 0.9, turbo: 1 },
  ashdown: { fires: even(12), pipe: 104, rough: 0.03, crackle: 0.6 },
  kaido: { fires: even(6), pipe: 108, rough: 0.09, crackle: 1, turbo: 1 },
  heckmann: { fires: even(6), pipe: 168, rough: 0.08, crackle: 0.7 },
  sternberg: { fires: [0, 0.095, 0.25, 0.345, 0.5, 0.655, 0.75, 0.905], pipe: 96, rough: 0.12, crackle: 1, turbo: 0.6 },
  colosse: { fires: even(16), pipe: 82, rough: 0.06, crackle: 0.4, turbo: 1 },
  merlin: { fires: even(12), pipe: 184, rough: 0.03, crackle: 0.6 },
  electric: { fires: [], pipe: 100, rough: 0, whine: 5.5 },
  formula: { fires: even(10), pipe: 190, rough: 0.03, crackle: 0.4 },
};
/** Turns a minute, gas and gear of any car. A car without a body (classic handling, friends) gets a gear that fits its speed. */
export function engineOf(c, out = {}) {
  const b = c.sim, t = TUNING[c.spec.id], e = t.engine;
  if (b) { out.rpm = b.rpm; out.load = b.load; out.gear = b.gear; return out; }
  const v = abs(c.u), turns = v / t.tire * 60 / (2 * Math.PI);
  let gear = clamp(c.gear ?? 1, 1, t.gears.length);
  while (gear < t.gears.length && turns * ratioOf(t, gear) > e.redline * 0.93) gear++;
  while (gear > 1 && turns * ratioOf(t, gear - 1) < e.redline * 0.7) gear--;
  c.gear = gear;
  out.rpm = max(e.idle, turns * ratioOf(t, gear)); out.gear = c.u < -0.5 ? -1 : gear;
  const pull = (c.u - (c.wasU ?? c.u)); c.wasU = c.u;
  out.load = clamp((out.load ?? 0) + (pull > -0.002 && v > 1 ? 0.12 : -0.15), 0, 1);
  return out;
}
