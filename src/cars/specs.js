// The sixteen cars. A car is one entry here. No three.js, no page.

// A car looks along -z. Its origin is on the ground, in the middle of the four tires.
// Numbers for driving: top speed (m/s), pull (m/s²), brakes, grip on tarmac and on snow or dirt, and extra grip at speed.
export const CARS = [
  { id: 'rally', name: 'Norden R4', kind: 'Rally car', level: 1, top: 62, pull: 11, brakes: 13, grip: 1, dirt: 1, tone: [42, 1],
    axle: 1.28, track: 0.8, tire: 0.35, tw: 0.24, wide: 1.86, 
    form: { nose: 2.0, tail: 1.86, ride: 0.23, roof: 1.42, belt: 0.1, cabin: 0.04, bonnet: 0.05, rear: 0.06 } },
  { id: 'coupe', name: 'Bavaria GT4', kind: 'Sports car', level: 1, top: 78, pull: 11.8, brakes: 15, grip: 1.08, dirt: 0.88, tone: [46, 1],
    axle: 1.4, track: 0.83, tire: 0.35, tw: 0.27, wide: 1.9, 
    form: { nose: 2.18, tail: 2.12, ride: 0.12, roof: 1.29, belt: 0.06, cabin: 0.16, bonnet: 0.04, rear: 0.03 } },
  { id: 'muscle', name: 'Bronson V8', kind: 'Muscle car', level: 1, top: 73, pull: 13, brakes: 13, grip: 0.98, dirt: 0.86, tone: [33, 0.8],
    axle: 1.42, track: 0.84, tire: 0.36, tw: 0.29, wide: 1.94, 
    form: { nose: 2.26, tail: 2.2, ride: 0.15, roof: 1.33, belt: 0.09, cabin: 0.3, bonnet: 0.1, rear: 0.05 } },
  { id: 'tanuki', name: 'Tanuki 3.0', kind: 'Turbo coupe', level: 1, top: 78, pull: 12.6, brakes: 14, grip: 1.05, dirt: 0.86, tone: [44, 1], rims: 'trim',
    axle: 1.33, track: 0.82, tire: 0.345, tw: 0.27, wide: 1.9,
    form: { nose: 2.3, tail: 2.06, ride: 0.11, roof: 1.25, belt: 0.02, cabin: 0.2, bonnet: -0.01, rear: 0.07, hips: 0.03, lean: 0.08 } },
  { id: 'ashdown', name: 'Ashdown V12', kind: 'Grand tourer', level: 1, top: 84, pull: 12.4, brakes: 15, grip: 1.07, dirt: 0.85, tone: [56, 1], rims: 'hub',
    axle: 1.45, track: 0.84, tire: 0.36, tw: 0.28, wide: 1.95,
    form: { nose: 2.32, tail: 2.16, ride: 0.12, roof: 1.24, belt: 0.03, cabin: 0.32, bonnet: 0.02, rear: 0, hips: 0.045, waist: 0.03, lean: 0.06 } },
  { id: 'kaido', name: 'Kaido R4', kind: 'All-wheel turbo', level: 2, top: 88, pull: 15.6, brakes: 16, grip: 1.14, dirt: 0.93, tone: [48, 1], rims: 'accent',
    axle: 1.4, track: 0.85, tire: 0.36, tw: 0.3, wide: 1.97,
    form: { nose: 2.3, tail: 2.14, ride: 0.11, roof: 1.33, belt: 0.1, cabin: 0.14, bonnet: 0.07, rear: 0.1, top: -0.04 } },
  { id: 'heckmann', name: 'Heckmann RS', kind: 'Rear-engined racer', level: 2, top: 87, pull: 14.6, brakes: 19, grip: 1.19, dirt: 0.85, tone: [54, 1.2], rims: 'hub',
    axle: 1.23, track: 0.85, tire: 0.355, tw: 0.3, wide: 1.94,
    form: { nose: 1.98, tail: 2.14, ride: 0.1, roof: 1.28, belt: 0.02, cabin: 0, bonnet: -0.05, rear: 0.03, hips: 0.055, waist: 0.03, top: -0.05, lean: 0.14 } },
  { id: 'sternberg', name: 'Sternberg GT8', kind: 'Front-engined racer', level: 2, top: 89, pull: 14.2, brakes: 17, grip: 1.15, dirt: 0.84, tone: [38, 0.9], rims: 'trim',
    axle: 1.34, track: 0.87, tire: 0.36, tw: 0.31, wide: 2.0,
    form: { nose: 2.44, tail: 1.9, ride: 0.09, roof: 1.25, belt: 0.06, cabin: 0.42, bonnet: 0.05, rear: 0, hips: 0.02, lean: -0.05 } },
  { id: 'super', name: 'Rosso 90', kind: 'Supercar', level: 2, top: 90, pull: 14, brakes: 17, grip: 1.16, dirt: 0.84, tone: [58, 1.15],
    axle: 1.36, track: 0.86, tire: 0.35, tw: 0.3, wide: 1.96, 
    form: { nose: 2.2, tail: 1.9, ride: 0.09, roof: 1.15, belt: 0, cabin: 0 } },
  { id: 'hyper', name: 'Fulmine S12', kind: 'Hypercar', level: 2, top: 98, pull: 16.5, brakes: 18, grip: 1.18, dirt: 0.82, tone: [62, 1.25],
    axle: 1.38, track: 0.88, tire: 0.36, tw: 0.32, wide: 2.02, 
    form: { nose: 2.34, tail: 2.04, ride: 0.07, roof: 1.08, belt: -0.02, cabin: -0.05, rear: -0.02 } },
  { id: 'vespera', name: 'Vespera R12', kind: 'Track hypercar', level: 2, top: 96, pull: 16.8, brakes: 20, grip: 1.24, dirt: 0.78, tone: [66, 1.3],
    axle: 1.4, track: 0.9, tire: 0.36, tw: 0.34, wide: 2.08, 
    form: { nose: 2.46, tail: 2.12, ride: 0.06, roof: 1.04, belt: -0.03, cabin: -0.12, bonnet: -0.03, rear: -0.03 } },
  { id: 'zefiro', name: 'Zefiro H12', kind: 'Hybrid hypercar', level: 2, top: 101, pull: 17.5, brakes: 18, grip: 1.17, dirt: 0.84, tone: [60, 1.2],
    axle: 1.42, track: 0.88, tire: 0.37, tw: 0.32, wide: 2.04, 
    form: { nose: 2.28, tail: 2.16, ride: 0.08, roof: 1.11, belt: 0, cabin: -0.02, rear: 0.02 } },
  { id: 'colosse', name: 'Colosse W16', kind: 'Grand hypercar', level: 2, top: 114, pull: 18, brakes: 18, grip: 1.16, dirt: 0.86, tone: [40, 1.1], rims: 'bumper',
    axle: 1.4, track: 0.9, tire: 0.38, tw: 0.35, wide: 2.08,
    form: { nose: 2.2, tail: 2.1, ride: 0.1, roof: 1.2, belt: 0.06, cabin: -0.04, bonnet: 0.02, rear: 0.05, hips: 0.03, waist: 0.04 } },
  { id: 'merlin', name: 'Merlin X', kind: 'Extreme track car', level: 2, top: 95, pull: 17.2, brakes: 22, grip: 1.28, dirt: 0.72, tone: [72, 1.4], rims: 'trim',
    axle: 1.46, track: 0.88, tire: 0.35, tw: 0.33, wide: 2.0,
    form: { nose: 2.5, tail: 2.3, ride: 0.05, roof: 1.04, belt: -0.05, cabin: -0.18, bonnet: -0.07, rear: -0.07, waist: 0.1, top: -0.28, lean: 0.1 } },
  { id: 'electric', name: 'Volta E', kind: 'Electric hypercar', level: 2, top: 102, pull: 18.5, brakes: 17, grip: 1.12, dirt: 0.86, tone: [150, 3], hum: true,
    axle: 1.4, track: 0.86, tire: 0.36, tw: 0.3, wide: 1.96, 
    form: { nose: 2.16, tail: 2.0, ride: 0.1, roof: 1.19, belt: 0.01, cabin: 0.02 } },
  { id: 'formula', name: 'Apex One', kind: 'Formula racer', level: 2, top: 94, pull: 17, brakes: 24, grip: 1.3, dirt: 0.7, air: 0.35, tone: [74, 1.5],
    axle: 1.62, track: 0.84, tire: 0.35, tw: 0.36, open: true, eye: [0, 0.98, 0.18] },
];
export const carOf = (id) => CARS.find((c) => c.id === id) ?? CARS[0];
/** The cars of the computer: others from the same league as yours, always the same ones for the same choice. */
export function rivals(id) {
  const all = CARS.filter((k) => k.level === carOf(id).level), at = all.findIndex((k) => k.id === id);
  return [1, 2, 3].map((i) => all[(at + i) % all.length].id);
}
