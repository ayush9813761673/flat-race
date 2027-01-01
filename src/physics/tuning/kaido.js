// All-wheel turbo: two turbos and four driven wheels. The best of the fast ones in the rain and on dirt.
// Only what differs from hyper.js, where every number is explained.
import base from './hyper.js';
export default {
  ...base,
  mass: 1700, axle: 1.4, track: 0.85, tire: 0.36, half: 0.95, long: 2.2, cg: 0.44, cgBack: 0,
  grip: 1.13, loose: 1.0, spring: [2.6, 2.6], bars: [0.5, 0.5], travel: 0.1,
  engine: { ...base.engine, torque: 790, idle: 900, launch: 4000, redline: 7200, curve: [0.5, 0.78, 1, 1, 0.98, 0.9, 0.78] },
  gears: [3.6, 2.3, 1.62, 1.24, 0.99, 0.79], final: 3.55, shiftTime: 0.05,
  drive: { front: 0.38, preload: 70, lock: 0.4, center: 0.4 }, brakes: 1.6, bias: 0.6,
  drag: 0.72, down: 0.8, downFront: 0.42, wing: 1,
};
