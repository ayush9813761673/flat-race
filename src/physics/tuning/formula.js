// Formula racer: half the weight, and wings that press it onto the road.
export default {
  // Kilograms, metres. cg: height of the centre of gravity, cgBack: how far it sits behind the middle of the wheels.
  mass: 810, axle: 1.62, track: 0.84, tire: 0.35, half: 0.98, long: 2.55, cg: 0.3, cgBack: 0.18,
  spread: [1.75, 1.95, 0.4],                               // how hard it is to turn: nose up, sideways, rolling (m²)
  // Grip of the tires, and what they make of tarmac and of loose ground.
  grip: 1.24, tarmac: 1.0, loose: 0.7, wheelInertia: 0.9,
  // Springs in bobs a second (front, back), dampers (1 stops at once), anti-roll bars, and metres until the bump stop.
  spring: [4.2, 4.0], damping: 0.7, bars: [0.7, 0.35], travel: 0.045,
  // Torque in Nm; the curve runs from idle to redline. final: the last pair of gears.
  engine: { torque: 520, idle: 3000, launch: 6500, redline: 12500, brake: 45, inertia: 0.045, curve: [0.62, 0.84, 0.96, 1, 0.98, 0.92, 0.82] },
  gears: [2.9, 2.2, 1.76, 1.45, 1.23, 1.07, 0.94, 0.84], final: 4.5, shiftTime: 0.025, efficiency: 0.9,
  // front: share of the front wheels. preload, lock and center: how far the differentials hold wheels together.
  drive: { front: 0, preload: 90, lock: 0.45, center: 0 },
  brakes: 2.6, bias: 0.57, lock: 0.6,                       // brakes in g, share of the front, largest steering angle
  drag: 0.66, down: 1.7, downFront: 0.44,                      // air: against the car, onto the road, share of the front
  wing: 0.8,                                                // how much the moving wing at the back does
};
