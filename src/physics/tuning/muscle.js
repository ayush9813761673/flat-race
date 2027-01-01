// Muscle car: a big V8 in front, heavy, soft, and always ready to slide.
export default {
  // Kilograms, metres. cg: height of the centre of gravity, cgBack: how far it sits behind the middle of the wheels.
  mass: 1740, axle: 1.42, track: 0.84, tire: 0.36, half: 0.94, long: 2.22, cg: 0.52, cgBack: -0.09,
  spread: [1.75, 1.95, 0.4],                               // how hard it is to turn: nose up, sideways, rolling (m²)
  // Grip of the tires, and what they make of tarmac and of loose ground.
  grip: 0.98, tarmac: 1.0, loose: 0.94, wheelInertia: 1.1,
  // Springs in bobs a second (front, back), dampers (1 stops at once), anti-roll bars, and metres until the bump stop.
  spring: [1.75, 1.8], damping: 0.52, bars: [0.4, 0.25], travel: 0.14,
  // Torque in Nm; the curve runs from idle to redline. final: the last pair of gears.
  engine: { torque: 840, idle: 800, launch: 2800, redline: 6400, brake: 90, inertia: 0.24, curve: [0.72, 0.94, 1, 0.98, 0.92, 0.82, 0.68] },
  gears: [3.0, 2.05, 1.5, 1.15, 0.9, 0.74], final: 3.4, shiftTime: 0.16, efficiency: 0.9,
  // front: share of the front wheels. preload, lock and center: how far the differentials hold wheels together.
  drive: { front: 0, preload: 40, lock: 0.3, center: 0 },
  brakes: 1.35, bias: 0.62, lock: 0.6,                       // brakes in g, share of the front, largest steering angle
  drag: 0.92, down: 0.2, downFront: 0.4,                      // air: against the car, onto the road, share of the front
  wing: 0.6,                                                // how much the moving wing at the back does
};
