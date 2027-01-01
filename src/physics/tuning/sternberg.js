// Front-engined racer: a V8 with two turbos behind the front wheels, and the driver almost on the back axle.
// Only what differs from super.js, where every number is explained.
import base from './super.js';
export default {
  ...base,
  mass: 1560, axle: 1.34, track: 0.87, tire: 0.36, half: 0.96, long: 2.17, cg: 0.42, cgBack: 0.07,
  grip: 1.14, loose: 0.88, spring: [2.7, 2.7], bars: [0.55, 0.4], travel: 0.09,
  engine: { ...base.engine, torque: 850, idle: 850, launch: 3600, redline: 7200, curve: [0.72, 0.95, 1, 1, 0.95, 0.85, 0.72] },
  gears: [3.1, 2.1, 1.52, 1.17, 0.94, 0.77, 0.65], final: 3.6, shiftTime: 0.06,
  drive: { front: 0, preload: 70, lock: 0.45, center: 0 }, brakes: 1.7, bias: 0.6,
  drag: 0.71, down: 0.95, downFront: 0.42, wing: 1,
};
