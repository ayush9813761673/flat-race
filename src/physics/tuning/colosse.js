// Grand hypercar: sixteen cylinders, four turbos and nearly two tonnes. Nothing is faster in a straight line; bends need patience.
// Only what differs from hyper.js, where every number is explained.
import base from './hyper.js';
export default {
  ...base,
  mass: 1930, axle: 1.4, track: 0.9, tire: 0.38, half: 1.02, long: 2.15, cg: 0.42, cgBack: 0.1,
  grip: 1.18, loose: 0.9, spring: [2.7, 2.8], bars: [0.6, 0.45], travel: 0.085,
  engine: { ...base.engine, torque: 1560, idle: 850, launch: 3200, redline: 7000, curve: [0.66, 0.98, 1, 1, 1, 0.97, 0.88] },
  gears: [3.1, 2.1, 1.5, 1.13, 0.88, 0.71, 0.58], final: 2.95, shiftTime: 0.05,
  drive: { front: 0.38, preload: 90, lock: 0.4, center: 0.4 }, brakes: 1.9, bias: 0.59,
  drag: 0.6, down: 0.95, downFront: 0.43, wing: 1.3,
};
