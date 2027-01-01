// Hypercar: a V12 with electric help on all four wheels.
export default {
  // Kilograms, metres. cg: height of the centre of gravity, cgBack: how far it sits behind the middle of the wheels.
  mass: 1590, axle: 1.38, track: 0.88, tire: 0.36, half: 0.99, long: 2.25, cg: 0.4, cgBack: 0.13,
  spread: [1.75, 1.95, 0.4],                               // how hard it is to turn: nose up, sideways, rolling (m²)
  // Grip of the tires, and what they make of tarmac and of loose ground.
  grip: 1.2, tarmac: 1.0, loose: 0.88, wheelInertia: 1.1,
  // Springs in bobs a second (front, back), dampers (1 stops at once), anti-roll bars, and metres until the bump stop.
  spring: [2.9, 3.0], damping: 0.64, bars: [0.6, 0.45], travel: 0.08,
  // Torque in Nm; the curve runs from idle to redline. final: the last pair of gears.
  engine: { torque: 980, idle: 1000, launch: 3400, redline: 8600, brake: 80, inertia: 0.13, curve: [0.62, 0.88, 1, 1, 0.98, 0.92, 0.8] },
  gears: [3.0, 2.15, 1.64, 1.31, 1.08, 0.9, 0.75], final: 3.75, shiftTime: 0.05, efficiency: 0.9,
  // front: share of the front wheels. preload, lock and center: how far the differentials hold wheels together.
  drive: { front: 0.35, preload: 80, lock: 0.4, center: 0.3 },
  brakes: 1.85, bias: 0.58, lock: 0.6,                       // brakes in g, share of the front, largest steering angle
  drag: 0.7, down: 1.35, downFront: 0.43,                      // air: against the car, onto the road, share of the front
  wing: 1,                                                // how much the moving wing at the back does
};
