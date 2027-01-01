// Electric hypercar: heavy, one gear, and all of its torque at once.
export default {
  // Kilograms, metres. cg: height of the centre of gravity, cgBack: how far it sits behind the middle of the wheels.
  mass: 1960, axle: 1.4, track: 0.86, tire: 0.36, half: 0.97, long: 2.12, cg: 0.36, cgBack: 0.02,
  spread: [1.75, 1.95, 0.4],                               // how hard it is to turn: nose up, sideways, rolling (m²)
  // Grip of the tires, and what they make of tarmac and of loose ground.
  grip: 1.14, tarmac: 1.0, loose: 0.9, wheelInertia: 1.1,
  // Springs in bobs a second (front, back), dampers (1 stops at once), anti-roll bars, and metres until the bump stop.
  spring: [2.6, 2.7], damping: 0.66, bars: [0.5, 0.45], travel: 0.09,
  // Torque in Nm; the curve runs from idle to redline. final: the last pair of gears.
  engine: { electric: true, torque: 1900, power: 900000, idle: 0, launch: 0, redline: 17500, brake: 260, inertia: 0.04 },
  gears: [1], final: 6.4, shiftTime: 0, efficiency: 0.9,
  // front: share of the front wheels. preload, lock and center: how far the differentials hold wheels together.
  drive: { front: 0.4, preload: 0, lock: 0.5, center: 0.2 },
  brakes: 1.7, bias: 0.57, lock: 0.6,                       // brakes in g, share of the front, largest steering angle
  drag: 0.58, down: 0.8, downFront: 0.44,                      // air: against the car, onto the road, share of the front
  wing: 0.9,                                                // how much the moving wing at the back does
};
