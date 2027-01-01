// Rally car: four driven wheels, soft and light. Best on snow and dirt.
export default {
  // Kilograms, metres. cg: height of the centre of gravity, cgBack: how far it sits behind the middle of the wheels.
  mass: 1230, axle: 1.28, track: 0.8, tire: 0.35, half: 0.87, long: 1.92, cg: 0.47, cgBack: -0.06,
  spread: [1.75, 1.95, 0.4],                               // how hard it is to turn: nose up, sideways, rolling (m²)
  // Grip of the tires, and what they make of tarmac and of loose ground.
  grip: 1.0, tarmac: 1.0, loose: 1.12, wheelInertia: 1.1,
  // Springs in bobs a second (front, back), dampers (1 stops at once), anti-roll bars, and metres until the bump stop.
  spring: [2.0, 2.1], damping: 0.62, bars: [0.35, 0.5], travel: 0.17,
  // Torque in Nm; the curve runs from idle to redline. final: the last pair of gears.
  engine: { torque: 470, idle: 1100, launch: 3800, redline: 7600, brake: 60, inertia: 0.13, curve: [0.55, 0.82, 1, 1, 0.94, 0.82, 0.66] },
  gears: [3.0, 2.05, 1.5, 1.18, 0.95, 0.79], final: 4.55, shiftTime: 0.09, efficiency: 0.9,
  // front: share of the front wheels. preload, lock and center: how far the differentials hold wheels together.
  drive: { front: 0.45, preload: 60, lock: 0.35, center: 0.35 },
  brakes: 1.35, bias: 0.6, lock: 0.6,                       // brakes in g, share of the front, largest steering angle
  drag: 1.02, down: 0.35, downFront: 0.42,                      // air: against the car, onto the road, share of the front
  wing: 0.7,                                                // how much the moving wing at the back does
};
