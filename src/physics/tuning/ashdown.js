// Grand tourer: a big V12 in front, calm and quick. Made for long fast bends.
// Only what differs from super.js, where every number is explained.
import base from './super.js';
export default {
  ...base,
  mass: 1690, axle: 1.45, track: 0.84, tire: 0.36, half: 0.94, long: 2.24, cg: 0.44, cgBack: 0,
  grip: 1.08, loose: 0.88, spring: [2.4, 2.4], bars: [0.5, 0.4], travel: 0.1,
  engine: { ...base.engine, torque: 760, idle: 850, launch: 4000, redline: 7600, curve: [0.66, 0.84, 0.95, 1, 1, 0.95, 0.86] },
  gears: [3.1, 2.05, 1.48, 1.14, 0.92, 0.76, 0.63], final: 3.5, shiftTime: 0.08,
  drive: { front: 0, preload: 60, lock: 0.35, center: 0 }, brakes: 1.5, bias: 0.61,
  drag: 0.64, down: 0.5, downFront: 0.42, wing: 0.6,
};
