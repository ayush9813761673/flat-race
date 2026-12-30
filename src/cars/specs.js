// The seven cars. A car is one entry here. No three.js, no page.

// A car looks along -z. Its origin is on the ground, in the middle of the four tires.
// Numbers for driving: top speed (m/s), pull (m/s²), brakes, grip on tarmac and on snow or dirt, and extra grip at speed.
export const CARS = [
  { id: 'rally', name: 'Norden R4', kind: 'Rally car', level: 1, top: 62, pull: 11, brakes: 13, grip: 1, dirt: 1, tone: [42, 1],
    axle: 1.28, track: 0.8, tire: 0.34, tw: 0.24, wide: 1.74, cab: 1.5, belt: 0.95, tuck: 0.32, eye: [-0.34, 1.13, 0.12],
    hull: [[-1.92, 0.34], [-1.95, 0.6], [-1.8, 0.74], [-0.8, 0.9], [1.75, 0.94], [1.86, 0.84], [1.86, 0.52]], roof: [[-0.85, 0.88], [-0.22, 1.36], [1.3, 1.39], [1.72, 0.92]] },
  { id: 'coupe', name: 'Bavaria GT4', kind: 'Sports car', level: 1, top: 78, pull: 11.8, brakes: 15, grip: 1.08, dirt: 0.88, tone: [46, 1],
    axle: 1.4, track: 0.83, tire: 0.35, tw: 0.27, wide: 1.84, cab: 1.5, belt: 0.98, tuck: 0.36, eye: [-0.36, 1.1, 0.12],
    hull: [[-2.02, 0.22], [-2.18, 0.4], [-2.14, 0.7], [-1.95, 0.8], [-0.95, 0.94], [1.35, 1.0], [2.02, 1.03], [2.2, 0.94], [2.17, 0.5], [2.05, 0.3]], roof: [[-0.95, 0.92], [-0.1, 1.36], [0.8, 1.37], [1.85, 0.99]] },
  { id: 'muscle', name: 'Bronson V8', kind: 'Muscle car', level: 1, top: 73, pull: 13, brakes: 13, grip: 0.98, dirt: 0.86, tone: [33, 0.8],
    axle: 1.42, track: 0.84, tire: 0.36, tw: 0.29, wide: 1.88, cab: 1.52, belt: 0.98, tuck: 0.34, eye: [-0.36, 1.12, 0.3],
    hull: [[-2.18, 0.28], [-2.24, 0.5], [-2.2, 0.84], [-0.7, 0.97], [1.65, 1.01], [2.22, 1.02], [2.27, 0.86], [2.2, 0.42]], roof: [[-0.62, 0.95], [0.08, 1.36], [0.95, 1.37], [1.95, 1.0]] },
  { id: 'super', name: 'Rosso 90', kind: 'Supercar', level: 2, top: 90, pull: 14, brakes: 17, grip: 1.16, dirt: 0.84, tone: [58, 1.15],
    axle: 1.36, track: 0.86, tire: 0.35, tw: 0.3, wide: 1.92, cab: 1.42, belt: 0.86, tuck: 0.5, eye: [-0.36, 0.98, 0.02],
    hull: [[-2.05, 0.2], [-2.2, 0.32], [-1.98, 0.54], [-1.1, 0.78], [-0.3, 0.84], [1.2, 0.93], [1.98, 0.92], [2.14, 0.8], [2.08, 0.34]], roof: [[-1.1, 0.76], [-0.12, 1.17], [0.5, 1.18], [1.85, 0.9]] },
  { id: 'hyper', name: 'Fulmine S12', kind: 'Hypercar', level: 2, top: 98, pull: 16.5, brakes: 18, grip: 1.18, dirt: 0.82, tone: [62, 1.25],
    axle: 1.38, track: 0.88, tire: 0.36, tw: 0.32, wide: 1.98, cab: 1.36, belt: 0.8, tuck: 0.6, eye: [-0.35, 0.94, 0.02],
    hull: [[-2.16, 0.15], [-2.38, 0.24], [-2.2, 0.38], [-1.02, 0.7], [-0.2, 0.8], [0.9, 0.96], [1.9, 0.97], [2.2, 0.84], [2.1, 0.36]], roof: [[-1.25, 0.64], [-0.05, 1.11], [0.45, 1.13], [1.85, 0.95]] },
  { id: 'electric', name: 'Volta E', kind: 'Electric hypercar', level: 2, top: 102, pull: 18.5, brakes: 17, grip: 1.12, dirt: 0.86, tone: [150, 3], hum: true,
    axle: 1.4, track: 0.86, tire: 0.36, tw: 0.3, wide: 1.94, cab: 1.44, belt: 0.86, tuck: 0.46, eye: [-0.36, 0.99, 0.02],
    hull: [[-2.08, 0.2], [-2.24, 0.42], [-1.95, 0.62], [-1.05, 0.8], [0, 0.86], [1.3, 0.94], [1.95, 0.9], [2.14, 0.66], [2.04, 0.32]], roof: [[-1.15, 0.77], [-0.1, 1.17], [0.6, 1.18], [1.98, 0.88]] },
  { id: 'formula', name: 'Apex One', kind: 'Formula racer', level: 2, top: 94, pull: 17, brakes: 24, grip: 1.3, dirt: 0.7, air: 0.35, tone: [74, 1.5],
    axle: 1.62, track: 0.84, tire: 0.35, tw: 0.36, open: true, eye: [0, 0.98, 0.18] },
];
export const carOf = (id) => CARS.find((c) => c.id === id) ?? CARS[0];
/** The cars of the computer: others from the same league as yours, always the same ones for the same choice. */
export function rivals(id) {
  const all = CARS.filter((k) => k.level === carOf(id).level), at = all.findIndex((k) => k.id === id);
  return [1, 2, 3].map((i) => all[(at + i) % all.length].id);
}
