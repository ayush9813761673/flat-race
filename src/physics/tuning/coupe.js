// Sports car: straight six in front, rear drive, balanced.
export default {
  // Kilograms, metres. cg: height of the centre of gravity, cgBack: how far it sits behind the middle of the wheels.
  mass: 1560, axle: 1.4, track: 0.83, tire: 0.35, half: 0.92, long: 2.15, cg: 0.46, cgBack: -0.03,
  spread: [1.75, 1.95, 0.4],                               // how hard it is to turn: nose up, sideways, rolling (m²)
  // Grip of the tires, and what they make of tarmac and of loose ground.
  grip: 1.06, tarmac: 1.0, loose: 0.95, wheelInertia: 1.1,
  // Springs in bobs a second (front, back), dampers (1 stops at once), anti-roll bars, and metres until the bump stop.
  spring: [2.3, 2.4], damping: 0.62, bars: [0.55, 0.4], travel: 0.11,
  // Torque in Nm; the curve runs from idle to redline. final: the last pair of gears.
  engine: { torque: 680, idle: 900, launch: 3200, redline: 7400, brake: 70, inertia: 0.15, curve: [0.5, 0.86, 1, 1, 0.98, 0.9, 0.74] },
  gears: [3.4, 2.35, 1.72, 1.32, 1.05, 0.86], final: 3.45, shiftTime: 0.08, efficiency: 0.9,
  // front: share of the front wheels. preload, lock and center: how far the differentials hold wheels together.
  drive: { front: 0, preload: 60, lock: 0.4, center: 0 },
  brakes: 1.5, bias: 0.6, lock: 0.6,                       // brakes in g, share of the front, largest steering angle
  drag: 0.75, down: 0.45, downFront: 0.42,                      // air: against the car, onto the road, share of the front
  wing: 0.6,                                                // how much the moving wing at the back does
};
