// Supercar: engine behind the seats, quick to turn, happy to rev.
export default {
  // Kilograms, metres. cg: height of the centre of gravity, cgBack: how far it sits behind the middle of the wheels.
  mass: 1420, axle: 1.36, track: 0.86, tire: 0.35, half: 0.96, long: 2.12, cg: 0.41, cgBack: 0.17,
  spread: [1.75, 1.95, 0.4],                               // how hard it is to turn: nose up, sideways, rolling (m²)
  // Grip of the tires, and what they make of tarmac and of loose ground.
  grip: 1.17, tarmac: 1.0, loose: 0.88, wheelInertia: 1.1,
  // Springs in bobs a second (front, back), dampers (1 stops at once), anti-roll bars, and metres until the bump stop.
  spring: [2.7, 2.8], damping: 0.64, bars: [0.6, 0.4], travel: 0.08,
  // Torque in Nm; the curve runs from idle to redline. final: the last pair of gears.
  engine: { torque: 760, idle: 1000, launch: 3600, redline: 8400, brake: 70, inertia: 0.11, curve: [0.5, 0.8, 0.97, 1, 0.98, 0.92, 0.78] },
  gears: [3.1, 2.2, 1.67, 1.33, 1.1, 0.91, 0.76], final: 3.9, shiftTime: 0.05, efficiency: 0.9,
  // front: share of the front wheels. preload, lock and center: how far the differentials hold wheels together.
  drive: { front: 0, preload: 80, lock: 0.45, center: 0 },
  brakes: 1.75, bias: 0.58, lock: 0.6,                       // brakes in g, share of the front, largest steering angle
  drag: 0.67, down: 1.1, downFront: 0.42,                      // air: against the car, onto the road, share of the front
  wing: 0.8,                                                // how much the moving wing at the back does
};
