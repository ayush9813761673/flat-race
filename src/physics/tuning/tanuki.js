// Turbo coupe: a straight six with one big turbo. Sleepy low down, then it goes, and the back wheels notice.
// Only what differs from super.js, where every number is explained.
import base from './super.js';
export default {
  ...base,
  mass: 1480, axle: 1.33, track: 0.82, tire: 0.345, half: 0.91, long: 2.15, cg: 0.44, cgBack: -0.05,
  grip: 1.05, loose: 0.9, spring: [2.5, 2.5], bars: [0.5, 0.4], travel: 0.1,
  engine: { ...base.engine, torque: 620, idle: 900, launch: 4200, redline: 7200, curve: [0.56, 0.68, 0.88, 1, 1, 0.92, 0.78] },
  gears: [3.3, 2.05, 1.42, 1.08, 0.87, 0.7], final: 3.6, shiftTime: 0.1,
  drive: { front: 0, preload: 60, lock: 0.35, center: 0 }, brakes: 1.45, bias: 0.62,
  drag: 0.72, down: 0.4, downFront: 0.41, wing: 0.8,
};
