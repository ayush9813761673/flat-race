// Extreme track car: hardly more than a V12, a floor full of air and a seat. Holds like a formula racer, with a roof.
// Only what differs from vespera.js, where every number is explained.
import base from './vespera.js';
export default {
  ...base,
  mass: 1130, axle: 1.46, track: 0.88, tire: 0.35, half: 0.98, long: 2.4, cg: 0.33, cgBack: 0.15,
  grip: 1.25, loose: 0.72, spring: [3.8, 3.7], bars: [0.7, 0.4], travel: 0.055,
  engine: { ...base.engine, torque: 690, idle: 1400, launch: 6000, redline: 11000, curve: [0.6, 0.78, 0.92, 1, 1, 0.97, 0.9] },
  gears: [3.0, 2.15, 1.66, 1.35, 1.13, 0.97, 0.85], final: 4.3, shiftTime: 0.03,
  drive: { front: 0, preload: 90, lock: 0.45, center: 0 }, brakes: 2.35, bias: 0.57,
  drag: 0.72, down: 2.0, downFront: 0.44, wing: 1,
};
