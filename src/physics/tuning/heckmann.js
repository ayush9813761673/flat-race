// Rear-engined racer: light, short, with the weight on the back wheels. It brakes late and pulls out of bends like nothing else.
// Only what differs from super.js, where every number is explained.
import base from './super.js';
export default {
  ...base,
  mass: 1390, axle: 1.23, track: 0.85, tire: 0.355, half: 0.93, long: 2.06, cg: 0.42, cgBack: 0.2,
  grip: 1.18, loose: 0.9, spring: [2.8, 3.1], bars: [0.7, 0.35], travel: 0.085,
  engine: { ...base.engine, torque: 560, idle: 1000, launch: 5200, redline: 9200, curve: [0.58, 0.76, 0.9, 1, 1, 0.97, 0.9] },
  gears: [3.6, 2.35, 1.73, 1.36, 1.11, 0.93, 0.79], final: 4.05, shiftTime: 0.04,
  drive: { front: 0, preload: 70, lock: 0.4, center: 0 }, brakes: 1.9, bias: 0.56,
  drag: 0.7, down: 1.1, downFront: 0.4, wing: 1.1,
};
