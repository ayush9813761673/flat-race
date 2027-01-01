// Track hypercar: a light V12 car under a very big wing. Unbeaten in fast bends, and the air holds it back on long straights.
export default {
  // Kilograms, metres. cg: height of the centre of gravity, cgBack: how far it sits behind the middle of the wheels.
  mass: 1470, axle: 1.4, track: 0.9, tire: 0.36, half: 1.02, long: 2.3, cg: 0.37, cgBack: 0.13,
  spread: [1.75, 1.95, 0.4],                               // how hard it is to turn: nose up, sideways, rolling (m²)
  // Grip of the tires, and what they make of tarmac and of loose ground.
  grip: 1.22, tarmac: 1.0, loose: 0.82, wheelInertia: 1.1,
  // Springs in bobs a second (front, back), dampers (1 stops at once), anti-roll bars, and metres until the bump stop.
  spring: [3.3, 3.3], damping: 0.66, bars: [0.65, 0.45], travel: 0.065,
  // Torque in Nm; the curve runs from idle to redline. final: the last pair of gears.
  engine: { torque: 920, idle: 1000, launch: 3400, redline: 8900, brake: 80, inertia: 0.13, curve: [0.62, 0.88, 1, 1, 0.98, 0.92, 0.8] },
  gears: [3.0, 2.15, 1.64, 1.31, 1.08, 0.9, 0.75], final: 3.75, shiftTime: 0.05, efficiency: 0.9,
  // front: share of the front wheels. preload, lock and center: how far the differentials hold wheels together.
  drive: { front: 0.3, preload: 80, lock: 0.4, center: 0.3 },
  brakes: 2.05, bias: 0.58, lock: 0.6,                       // brakes in g, share of the front, largest steering angle
  drag: 0.78, down: 1.75, downFront: 0.43,                      // air: against the car, onto the road, share of the front
  wing: 1.3,                                                // how much the moving wing at the back does
};
