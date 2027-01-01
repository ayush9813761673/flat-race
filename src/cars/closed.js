// The fifteen closed cars: the stretched model of shapes.js, and what makes each of them its own.
import * as THREE from 'three';
import { PI } from '../util/math.js';
import { mat } from '../render/materials.js';
import { NAMES, shapeOf } from './shapes.js';
import { bar, blade, both, box, loft, patch, plate, tube } from './kit.js';

/** Adds the parts of one car. `near` and `far` are groups: far is a lighter copy for cars that are a long way off. */
export function buildClosed(k, near, far, { paint, disc, tail, add, hide, moving: turning, pipes: ends, look }) {
  // With a wing the player picked, the one the car was made with is left out.
  const own = look?.wing, nothing = () => {};
  let moving = own ? () => [nothing, nothing] : turning;
  const s = shapeOf(k), f = k.form, h = k.wide / 2, dark = { rally: mat.white, muscle: mat.trim }[k.id] ?? mat.carbon, whole = ['coupe', 'super', 'tanuki', 'ashdown', 'kaido', 'heckmann', 'sternberg', 'colosse'];
  const looks = { paint, second: whole.includes(k.id) ? paint : dark, roof: k.id === 'electric' ? mat.glass : ['hyper', 'super', 'vespera', 'zefiro', 'merlin', 'heckmann'].includes(k.id) ? mat.carbon : paint, glass: mat.window, dark: mat.under, headlight: mat.headlight, taillight: tail, signal: mat.signal, mirror: mat.mirror, seats: mat.seat, cabin: mat.leather };
  const part = {};
  for (const name of NAMES) for (const [group, set, far_] of [[near, s.near, false], [far, s.far, true]]) {
    if (far_ && (name === 'cabin' || name === 'seats' || name === 'mirror')) continue;
    const m = new THREE.Mesh(set[name], far_ && name === 'glass' ? mat.glass : looks[name]);
    m.userData.shared = true; m.userData.room = ['seats', 'cabin', 'dark'].includes(name); m.userData.stays = name === 'seats' || name === 'cabin';
    m.castShadow = ['paint', 'second', 'roof', 'dark'].includes(name) || far_ && name === 'glass';
    m.receiveShadow = name !== 'glass';
    group.add(m);
    if (!far_) part[name] = m;
  }
  // Where the doors are, by the lines pressed into the metal, and where the headlights shine.
  const spot = (y, z) => s.warp(1, y, z), hinge = spot(0.6, -0.93);
  part.door = { x: Math.abs(hinge.x) * 0.93, y: hinge.y, z0: hinge.z, z1: spot(0.6, 0.57).z, y0: spot(0.2, 0).y, y1: spot(1.1, 0.2).y, pillar: [spot(0.84, -0.6), spot(1.12, 0.2)] };
  { const g = s.near.headlight; g.computeBoundingBox(); const b = g.boundingBox; part.lamp = [b.max.x * 0.8, (b.min.y + b.max.y) / 2, b.min.z + 0.12]; }
  const at = (g, m, x, z, up = 0, ...turn) => add(g, m, x, s.top(x, z) + up, z, ...turn);
  const lean = (x, z) => Math.atan2(s.top(x + 0.011, z - 0.15) - s.top(x + 0.011, z + 0.15), 0.3);                              // how much the metal slopes there
  const pipes = (x, y, r = 0.05) => both((e) => { const z = s.tail(e * x, y) + 0.02; add(tube(r, 0.16, 18), mat.hub, e * x, y, z); add(tube(r * 0.82, 0.165, 18), mat.rubber, e * x, y, z + 0.004); ends.push([e * x, y, z + 0.06]); });
  /** Where the tail ends low down. Looking in under the bumper one would see the nose from behind. */
  const under = (x) => Math.max(s.tail(x, f.ride + 0.17), f.tail - 0.4);
  /** A flat lip that follows the nose, seen from above. */
  const lip = (wide, out) => { const n = 24, shape = new THREE.Shape(), y = f.ride + 0.07, edge = (x) => -(s.nose(x, y) - out * 0.35); for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * wide; shape[i ? 'lineTo' : 'moveTo'](x, edge(x * 0.98)); } shape.lineTo(wide / 2, k.axle + 0.42); shape.lineTo(-wide / 2, k.axle + 0.42); return new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: false }).rotateX(-PI / 2); };
  const splitter = (wide, deep = 0.2) => add(lip(wide, deep), mat.carbon, 0, f.ride + 0.025, 0);
  /** A wing on four legs. It turns on them, and with `rise` the legs push it up too. */
  const wing = (wide, z, y, deep, tilt, m = mat.carbon, rise = 0) => {
    const [blade_, legs] = moving(y, z, rise, [-0.1, 0.06, 0.6]);
    blade_(blade(wide, deep, tilt, 0.045, 0.026), m);
    both((e) => { const x = e * wide * 0.3; blade_(box(0.018, 0.17, deep + 0.08), m, e * wide / 2, 0.01, 0); for (const [foot, top] of [[-0.22, -0.02], [-0.05, 0.06]]) legs(bar([x, s.top(x, z + foot) - 0.03 - rise - y, foot], [x, -0.015, top], 0.018), mat.trim); });
    return blade_;
  };
  /** A lip that lies on the tail and comes out of it on two legs when the car is fast. */
  const lid = (wide, deep, tilt, bend, z, up, rise, m = mat.carbon, more) => {
    const [blade_, legs] = moving(s.top(0, z) + up, z, rise, [0, 0.1, 0.75]);
    blade_(blade(wide, deep, tilt, bend), m); more?.(blade_);
    both((e) => legs(box(0.024, rise + 0.08, 0.055), mat.trim, e * wide * 0.3, -(rise + 0.08) / 2 - 0.005, 0));
  };
  // Flat pieces that lie on the skin: seen from above, from the front and from behind.
  const panel = (corners, m, up = 0.03) => add(patch((x, z) => [x, s.top(x, z) + up, z], corners, [0, 1, 0], up + 0.05), m);
  const front = (corners, m, out = 0.008) => add(patch((x, y) => [x, y, s.nose(x, y) - out], corners, [0, 0, -1], 0.03), m);
  const rear = (corners, m, out = 0.008) => add(patch((x, y) => [x, y, s.tail(x, y) + out], corners, [0, 0, 1], 0.03), m);
  // A number plate and reflectors for the look of a real tail.
  const plateAt = k.tire + ({ vespera: 0, merlin: -0.02, colosse: 0.02 }[k.id] ?? 0.17); add(box(0.42, 0.11, 0.015), mat.plate, 0, plateAt, s.tail(0, plateAt) + 0.01, -0.12);

  if (k.id === 'rally') {
    // Lamps on the nose, a scoop for air on the roof, a big wing, plates under the engine and flaps behind the wheels.
    const y = 0.72, z = s.nose(0.2, y) - 0.06;
    add(bar([-0.62, y - 0.05, z + 0.02], [0.62, y - 0.05, z + 0.02], 0.02), mat.trim);
    for (const x of [-0.48, -0.17, 0.17, 0.48]) { const q = s.nose(x, y) - 0.07; add(tube(0.115, 0.1, 22, 0.09), mat.trim, x, y + 0.03, q); add(tube(0.1, 0.02, 22), mat.lens, x, y + 0.03, q - 0.05); add(tube(0.03, 0.03, 12), mat.headlight, x, y + 0.03, q - 0.052); }
    add(loft([[-0.12, 0, 0, 0.2, 0.055, 3.4], [0.2, 0, 0.005, 0.19, 0.05, 3], [0.55, 0, -0.02, 0.12, 0.02, 2.6]], 20, 3).translate(0, s.top(0, 0.1) + 0.03, 0.05), paint); add(box(0.3, 0.06, 0.02), mat.rubber, 0, s.top(0, 0.0) + 0.035, -0.075);
    wing(1.56, 1.66, s.top(0, 1.5) + 0.34, 0.32, 0.22, mat.white);
    add(box(1.1, 0.03, 0.7), mat.bumper, 0, f.ride + 0.0, -f.nose + 0.42, 0.18); both((e) => { for (const w of [-1, 1]) add(box(0.3, 0.26, 0.015), mat.rubber, e * (h - 0.17), 0.24, w * k.axle + 0.42, -0.1); add(box(0.06, 0.09, 1.5), mat.trim, e * (h - 0.05), f.ride + 0.06, 0); });
    add(new THREE.PlaneGeometry(0.5, 0.5).rotateX(-PI / 2), disc, 0, s.top(0, 0.62) + 0.012, 0.62, lean(0, 0.62)); pipes(0.45, 0.36, 0.045);
  }
  if (k.id === 'muscle') {
    // A scoop on the bonnet, a wide dark mouth with a chrome line, a lip on the tail.
    const z = -1.5, y = s.top(0, z);
    add(loft([[-0.42, 0, 0.03, 0.27, 0.055, 3.6], [0, 0, 0.03, 0.28, 0.06, 3.2], [0.5, 0, 0, 0.2, 0.03, 2.6]], 20, 3).rotateX(lean(0, z)).translate(0, y + 0.02, z), paint); add(box(0.46, 0.06, 0.02), mat.rubber, 0, s.top(0.011, z - 0.4) + 0.055, z - 0.425);
    both((e) => { add(box(0.52, 0.13, 0.03), mat.rubber, e * 0.3, 0.47, s.nose(e * 0.3, 0.47) - 0.012, 0, e * 0.06); add(box(0.52, 0.014, 0.03), mat.bumper, e * 0.3, 0.545, s.nose(e * 0.3, 0.545) - 0.018, 0, e * 0.06); });
    lid(1.46, 0.24, 0.4, 0.02, f.tail - 0.16, 0.03, 0.06, paint); splitter(1.5, 0.16); pipes(0.55, 0.32, 0.06); pipes(0.41, 0.32, 0.06);
  }
  if (k.id === 'hyper') {
    splitter(1.86, 0.3); wing(1.74, 1.78, s.top(0, 1.6) + 0.22, 0.36, 0.2, mat.carbon, 0.1);
    add(loft([[-0.5, 0, 0, 0.02, 0.02, 2], [0.1, 0, 0.09, 0.02, 0.1, 2], [0.75, 0, 0.12, 0.018, 0.15, 2]], 12, 4).translate(0, s.top(0, 1.0) - 0.04, 1.0), mat.carbon);                    // the fin
    both((e) => { add(box(0.05, 0.03, 2.1), mat.accent, e * (h - 0.01), f.ride + 0.03, 0.02); add(blade(0.22, 0.14, 0.3, 0.01), mat.carbon, e * (h - 0.12), 0.42, -f.nose + 0.28, 0, e * -0.35); for (let i = 0; i < 4; i++) { const x = e * (0.12 + i * 0.18); add(box(0.018, 0.13, 0.26), mat.carbon, x, f.ride + 0.1, under(x) - 0.1, -0.2); }; });
    for (const x of [-0.13, 0, 0.13]) { const z = s.tail(x, 0.6) + 0.01; add(tube(0.055, 0.12, 6), mat.accent, x, 0.62, z); add(tube(0.045, 0.125, 6), mat.rubber, x, 0.62, z + 0.004); ends.push([x, 0.62, z + 0.04]); }
  }
  if (k.id === 'vespera') {
    // Everything for the air: a wing of two blades on two curved arms, a fin from the roof to the wing, canards, ribs over the wheels.
    splitter(1.84, 0.34); add(lip(1.66, 0.2), mat.accent, 0, f.ride + 0.05, 0);
    const back = f.tail - 0.16, high = s.top(0, 1.5) + 0.42;
    const [on] = moving(high, back, 0, [-0.1, 0.04, 0.55]);
    on(blade(1.96, 0.34, 0.22, 0.05, 0.028), mat.carbon); on(blade(1.96, 0.15, 0.6, 0.02, 0.02), mat.accent, 0, 0.095, 0.2);
    both((e) => {
      on(plate([[-0.24, -0.2], [0.14, -0.26], [0.34, 0], [0.34, 0.2], [-0.1, 0.1], [-0.26, -0.04]], 0.018), mat.carbon, e * 0.985);
      const x = e * 0.42, z = back - 0.34, y = s.top(x, z) - 0.03;                            // the arms hold the wing from above
      if (!own) add(plate([[z - 0.16, y], [z + 0.06, y], [z + 0.16, high + 0.09], [back + 0.06, high + 0.12], [back + 0.04, high + 0.02], [back - 0.04, high + 0.02], [back - 0.06, high + 0.07], [z + 0.06, high + 0.07]], 0.022), mat.trim, x, 0, 0);
      for (let i = 0; i < 4; i++) { const z = -k.axle - 0.24 + i * 0.13, x = e * (h - 0.27); add(box(0.26, 0.016, 0.07), mat.carbon, x, s.top(x, z) + 0.022, z, lean(x, z) - 0.35); }
      add(blade(0.3, 0.2, 0.35, 0.01), mat.carbon, e * (h - 0.13), 0.36, -f.nose + 0.36, 0, e * -0.4); add(blade(0.24, 0.16, 0.35, 0.01), mat.carbon, e * (h - 0.1), 0.48, -f.nose + 0.5, 0, e * -0.4);
      panel([[e * 0.12, -1.95], [e * 0.44, -1.8], [e * 0.52, -1.18], [e * 0.2, -1.05]], paint, 0.022);
      panel([[e * 0.16, 0.95], [e * 0.62, 0.8], [e * 0.7, 1.72], [e * 0.2, 1.8]], paint, 0.035);
      add(plate([[-0.85, f.ride - 0.01], [0.95, f.ride - 0.01], [0.95, f.ride + 0.2], [0.7, f.ride + 0.05], [-0.7, f.ride + 0.05]], 0.02), mat.carbon, e * (h + 0.015), 0, 0);
      // Big dark air intakes with a light blade above each, and a spear of light over the headlamps.
      front([[e * 0.3, 0.2], [e * 0.84, 0.2], [e * 0.8, 0.46], [e * 0.46, 0.36]], mat.rubber, 0.01); front([[e * 0.24, 0.395], [e * 0.44, 0.42], [e * 0.8, 0.52], [e * 0.8, 0.5]], mat.headlight, 0.012);
      front([[e * 0.3, 0.2], [e * 0.34, 0.2], [e * 0.6, 0.41], [e * 0.56, 0.4]], mat.accent, 0.022);
      for (let i = 0; i < 5; i++) { const x = e * (0.1 + i * 0.17); add(box(0.018, 0.2, 0.34), mat.carbon, x, f.ride + 0.12, under(x) - 0.1, -0.2); }
      rear([[e * 0.2, 0.34], [e * 0.86, 0.34], [e * 0.9, 0.6], [e * 0.3, 0.52]], mat.rubber, 0.006);
      for (let i = 0; i < 3; i++) rear([[e * (0.34 + i * 0.18), 0.5 + i * 0.02], [e * (0.38 + i * 0.18), 0.5 + i * 0.02], [e * (0.5 + i * 0.18), 0.6 + i * 0.01], [e * (0.44 + i * 0.18), 0.6 + i * 0.01]], tail, 0.014);
    });
    add(plate([[-0.25, s.top(0, -0.25) - 0.02], [0.25, s.top(0, 0.2) + 0.07], [back - 0.1, high - 0.03], [back - 0.02, high - 0.03], [back - 0.02, s.top(0, back - 0.1) - 0.04], [0.5, s.top(0, 0.5) - 0.05]], 0.02), mat.carbon);
    for (const [x, y] of [[-0.07, 0.62], [0.07, 0.62], [-0.07, 0.49], [0.07, 0.49]]) { const z = s.tail(x, y) + 0.01; add(tube(0.055, 0.14, 18), mat.hub, x, y, z); add(tube(0.045, 0.145, 18), mat.rubber, x, y, z + 0.004); ends.push([x, y, z + 0.05]); }
  }
  if (k.id === 'zefiro') {
    // Smooth and long: no wing, a tail that stands up a little, ribs over the engine, and lights like rows of slats.
    splitter(1.76, 0.16); lid(1.5, 0.28, 0.3, 0.02, f.tail - 0.17, 0.035, 0.14, mat.carbon, (on) => on(blade(1.5, 0.05, 0.4, 0.005), mat.accent, 0, 0.052, 0.155));
    for (let i = 0; i < 6; i++) { const z = 0.86 + i * 0.15, half = 0.4 - i * 0.025; panel([[-half, z], [half, z], [half - 0.02, z + 0.085], [-half + 0.02, z + 0.085]], mat.carbon, 0.03); }
    panel([[-0.09, -0.3], [0.09, -0.3], [0.2, 0.78], [-0.2, 0.78]], mat.trim, 0.028);
    both((e) => {
      panel([[e * 0.1, -1.98], [e * 0.3, -1.9], [e * 0.56, -1.1], [e * 0.34, -1.02]], paint, 0.018);
      panel([[e * 0.48, 0.72], [e * 0.74, 0.9], [e * 0.76, 1.7], [e * 0.5, 1.78]], paint, 0.03);
      add(box(0.02, 0.05, 2.0), mat.accent, e * (h - 0.015), f.ride + 0.05, 0.02);
      panel([[e * (h - 0.36), -k.axle - 0.1], [e * (h - 0.2), -k.axle - 0.16], [e * (h - 0.2), -k.axle + 0.2], [e * (h - 0.36), -k.axle + 0.26]], mat.carbon, 0.012);
      // A low wide mouth, short slats of light that get smaller to the middle, and the same idea behind.
      front([[e * 0.02, 0.19], [e * 0.74, 0.19], [e * 0.82, 0.34], [e * 0.1, 0.27]], mat.rubber, 0.008);
      for (let i = 0; i < 6; i++) { const x = 0.82 - i * 0.085, y = 0.5 - i * 0.008, t = 0.05 - i * 0.006; front([[e * x, y - t], [e * (x - 0.03), y - t], [e * (x - 0.05), y + t], [e * (x - 0.02), y + t]], mat.headlight, 0.01); }
      rear([[e * 0.0, 0.53], [e * 0.92, 0.53], [e * 0.94, 0.65], [e * 0.0, 0.63]], mat.rubber, 0.006);
      for (let i = 0; i < 9; i++) { const x = 0.12 + i * 0.088; rear([[e * x, 0.55], [e * (x + 0.035), 0.55], [e * (x + 0.055), 0.625], [e * (x + 0.02), 0.625]], tail, 0.014); }
      for (let i = 0; i < 3; i++) { const x = e * (0.16 + i * 0.22); add(box(0.018, 0.12, 0.24), mat.carbon, x, f.ride + 0.1, under(x) - 0.09, -0.2); }
      const x = e * 0.3, y = 0.46, z = s.tail(x, y) + 0.01; add(new THREE.CapsuleGeometry(0.05, 0.14, 6, 16).rotateZ(PI / 2).scale(1, 1, 1.2), mat.accent, x, y, z); add(new THREE.CapsuleGeometry(0.038, 0.14, 6, 16).rotateZ(PI / 2).scale(1, 1, 1.5), mat.rubber, x, y, z + 0.006); ends.push([x, y, z + 0.04]);
    });
  }
  /** Slats across a dark opening: `bars` of them between two heights, `half` wide. */
  const grille = (half, low, high, bars, m = mat.bumper, upright = false) => {
    front([[-half, low], [half, low], [half * 0.9, high], [-half * 0.9, high]], mat.rubber, 0.006);
    for (let i = 1; i <= bars; i++) { const t = i / (bars + 1); if (upright) { const x = (t * 2 - 1) * half * 0.9; front([[x - 0.006, low + 0.015], [x + 0.006, low + 0.015], [x + 0.006, high - 0.015], [x - 0.006, high - 0.015]], m, 0.016); } else { const y = low + (high - low) * t, w = half * (1 - 0.1 * t) * 0.97; front([[-w, y - 0.006], [w, y - 0.006], [w, y + 0.006], [-w, y + 0.006]], m, 0.016); } }
  };
  /** A lamp on the tail (or, with `front`, on the nose): four corners on one side, mirrored on the other. */
  const lamps = (corners, m = tail, on = rear, out = 0.014) => both((e) => on(corners.map(([x, y]) => [x * e, y]), m, out));
  const sills = (m = mat.carbon) => both((e) => add(box(0.03, 0.055, 1.9), m, e * (h - 0.02), f.ride + 0.05, 0.02));
  const fins = (n, from, step) => both((e) => { for (let i = 0; i < n; i++) { const x = e * (from + i * step); add(box(0.018, 0.12, 0.24), mat.carbon, x, f.ride + 0.1, under(x) - 0.09, -0.2); } });
  /** Ribs over an engine or a duct: `n` from z on, each `half` wide around x. */
  const ribs = (x, z, half, n, step = 0.12, m = mat.carbon) => { for (let i = 0; i < n; i++) { const q = z + i * step; panel([[x - half, q], [x + half, q], [x + half, q + step * 0.55], [x - half, q + step * 0.55]], m, 0.02); } };

  if (k.id === 'coupe') {
    // Short and muscular: a mouth with upright slats, air curtains at the corners, a raised bonnet, and hooks of light behind.
    splitter(1.66, 0.2); sills(); grille(0.44, 0.2, 0.44, 11, mat.trim, true); lid(1.44, 0.24, 0.45, 0.02, f.tail - 0.16, 0.02, 0.08);
    lamps([[0.54, 0.19], [0.86, 0.19], [0.84, 0.4], [0.6, 0.34]], mat.rubber, front, 0.008); lamps([[0.55, 0.19], [0.585, 0.19], [0.645, 0.345], [0.615, 0.335]], mat.carbon, front, 0.02); lamps([[0.6, 0.385], [0.84, 0.44], [0.84, 0.455], [0.6, 0.4]], mat.headlight, front, 0.014);
    both((e) => {
      panel([[e * 0.1, -1.95], [e * 0.3, -1.88], [e * 0.4, -1.45], [e * 0.24, -1.42]], paint, 0.02); ribs(e * 0.5, -1.42, 0.08, 3, 0.09, mat.rubber);
      add(plate([[-0.86, 0.34], [-0.72, 0.34], [-0.64, 0.6], [-0.74, 0.6]], 0.016), mat.rubber, e * (s.side(0.5, -0.76) + 0.002), 0, 0);
    });
    lamps([[0.44, 0.55], [0.92, 0.55], [0.93, 0.71], [0.48, 0.69]], mat.rubber, rear, 0.006); lamps([[0.48, 0.655], [0.91, 0.665], [0.91, 0.69], [0.49, 0.68]]); lamps([[0.86, 0.57], [0.91, 0.57], [0.91, 0.67], [0.87, 0.67]]); lamps([[0.58, 0.575], [0.86, 0.575], [0.86, 0.595], [0.59, 0.595]]);
    rear([[-0.74, 0.2], [0.74, 0.2], [0.68, 0.38], [-0.68, 0.38]], mat.rubber, 0.006); pipes(0.52, 0.31, 0.055); pipes(0.39, 0.31, 0.055); fins(3, 0.08, 0.1);
  }
  if (k.id === 'super') {
    // Low and wide: two deep mouths, a duct through the nose, air for the engine behind the doors, slats over it and one bar of light.
    splitter(1.76, 0.26); sills(); lid(1.44, 0.26, 0.35, 0.02, f.tail - 0.15, 0.02, 0.12);
    lamps([[0.16, 0.16], [0.84, 0.16], [0.82, 0.37], [0.3, 0.3]], mat.rubber, front, 0.008); lamps([[0.2, 0.225], [0.83, 0.235], [0.83, 0.25], [0.22, 0.24]], mat.carbon, front, 0.018); lamps([[0.46, 0.4], [0.82, 0.48], [0.82, 0.496], [0.46, 0.412]], mat.headlight, front, 0.014);
    panel([[-0.3, -1.88], [0.3, -1.88], [0.22, -1.66], [-0.22, -1.66]], mat.rubber, 0.01); ribs(0, 0.98, 0.34, 5, 0.12);
    both((e) => {
      panel([[e * 0.26, -1.9], [e * 0.46, -1.82], [e * 0.56, -1.26], [e * 0.39, -1.22]], paint, 0.018);
      add(plate([[0.5, 0.42], [0.86, 0.5], [0.9, 0.68], [0.62, 0.66]], 0.02), mat.rubber, e * (s.side(0.56, 0.72) + 0.002), 0, 0);
    });
    rear([[-0.9, 0.52], [0.9, 0.52], [0.92, 0.66], [-0.92, 0.66]], mat.rubber, 0.006); rear([[-0.9, 0.615], [0.9, 0.615], [0.91, 0.64], [-0.91, 0.64]], tail, 0.014); lamps([[0.66, 0.545], [0.88, 0.545], [0.89, 0.575], [0.69, 0.575]]);
    rear([[-0.8, 0.17], [0.8, 0.17], [0.7, 0.34], [-0.7, 0.34]], mat.rubber, 0.006); pipes(0.13, 0.43, 0.06); fins(4, 0.1, 0.17);
  }
  if (k.id === 'tanuki') {
    // Round and soft, with a tall hoop of a wing in the colour of the car, and one fat pipe.
    splitter(1.62, 0.14); sills(mat.trim); grille(0.62, 0.2, 0.37, 2, mat.trim);
    lamps([[0.5, 0.56], [0.84, 0.56], [0.86, 0.68], [0.52, 0.7]], mat.rubber, rear, 0.006); lamps([[0.53, 0.58], [0.66, 0.58], [0.67, 0.675], [0.54, 0.68]]); lamps([[0.7, 0.58], [0.82, 0.58], [0.83, 0.66], [0.71, 0.67]]);
    const y = s.top(0, 1.7) + 0.34, z = 1.72, [on, legs] = moving(y, z, 0.04, [-0.1, 0.05, 0.55]);
    on(blade(1.5, 0.28, 0.25, 0.03, 0.03), paint);
    both((e) => { const x = e * 0.76, foot = s.top(e * 0.72, z) - y - 0.08; legs(loft([[-0.11, 0, 0, 0.022, 0.17, 3], [0.11, 0, 0, 0.022, 0.17, 3]], 14, 2).translate(x, foot + 0.17, 0), paint); legs(loft([[-0.1, 0, 0, 0.022, 0.1, 3], [0.12, 0, 0, 0.022, 0.1, 3]], 14, 2).translate(x, -0.07, 0), paint); });
    const px = 0.56, py = 0.33, pz = s.tail(px, py); add(tube(0.08, 0.2, 22), mat.hub, px, py, pz); add(tube(0.068, 0.205, 22), mat.rubber, px, py, pz + 0.004); ends.push([px, py, pz + 0.08]);
    both((e) => panel([[e * 0.3, -1.5], [e * 0.52, -1.46], [e * 0.5, -1.12], [e * 0.34, -1.08]], mat.trim, 0.008));
  }
  if (k.id === 'ashdown') {
    // Long, calm and clean: chrome, two long ducts on the bonnet and a tail that only lifts when it must.
    splitter(1.6, 0.1); sills(mat.trim); grille(0.5, 0.24, 0.46, 9, mat.bumper, true); lid(1.36, 0.24, 0.3, 0.015, f.tail - 0.17, 0.02, 0.09, paint);
    both((e) => {
      panel([[e * 0.24, -1.72], [e * 0.34, -1.72], [e * 0.44, -0.92], [e * 0.34, -0.9]], mat.trim, 0.008);
      panel([[e * 0.05, -2.0], [e * 0.16, -1.98], [e * 0.24, -0.9], [e * 0.09, -0.86]], paint, 0.014);
      add(plate([[-0.84, 0.5], [-0.3, 0.56], [-0.32, 0.585], [-0.86, 0.56]], 0.016), mat.bumper, e * (s.side(0.54, -0.55) + 0.004), 0, 0);
    });
    lamps([[0.34, 0.62], [0.9, 0.6], [0.9, 0.635], [0.34, 0.645]]); lamps([[0.84, 0.5], [0.9, 0.5], [0.9, 0.6], [0.84, 0.6]]);
    pipes(0.5, 0.33, 0.06); fins(2, 0.14, 0.16);
  }
  if (k.id === 'kaido') {
    // Square and serious: ducts in the bonnet, lights like blocks, a wing on two swan necks.
    splitter(1.8, 0.2); sills(); grille(0.66, 0.22, 0.48, 3, mat.trim); wing(1.66, 1.78, s.top(0, 1.6) + 0.2, 0.3, 0.22, mat.carbon, 0.06);
    both((e) => {
      ribs(e * 0.36, -1.62, 0.13, 3, 0.1, mat.trim); panel([[e * 0.1, -1.05], [e * 0.26, -1.05], [e * 0.24, -0.88], [e * 0.12, -0.88]], mat.rubber, 0.02);
      add(box(0.05, 0.07, 0.75), mat.carbon, e * (h - 0.005), k.tire * 2 + 0.07, k.axle); add(blade(0.26, 0.16, 0.3, 0.01), mat.carbon, e * (h - 0.12), 0.38, -f.nose + 0.34, 0, e * -0.35);
    });
    lamps([[0.42, 0.56], [0.92, 0.56], [0.92, 0.74], [0.42, 0.74]], mat.rubber, rear, 0.006);
    for (const x of [0.45, 0.61, 0.77]) for (const y of [0.58, 0.66]) lamps([[x, y], [x + 0.12, y], [x + 0.12, y + 0.055], [x, y + 0.055]]);
    pipes(0.6, 0.34, 0.06); pipes(0.45, 0.34, 0.06); fins(2, 0.1, 0.16);
  }
  if (k.id === 'heckmann') {
    // Short, with hips: slats over the engine behind the back wheels, a high wing and two pipes in the middle.
    splitter(1.74, 0.22); sills(); wing(1.6, 1.86, s.top(0, 1.6) + 0.36, 0.3, 0.2, mat.carbon, 0.05); ribs(0, 1.16, 0.44, 5, 0.11); pipes(0.1, 0.34, 0.055);
    grille(0.56, 0.17, 0.3, 1, mat.trim);
    both((e) => { panel([[e * 0.3, -1.42], [e * 0.56, -1.36], [e * 0.6, -1.1], [e * 0.34, -1.14]], mat.rubber, 0.01); for (let i = 0; i < 4; i++) { const z = -k.axle - 0.16 + i * 0.1, x = e * (h - 0.24); add(box(0.2, 0.014, 0.05), mat.carbon, x, s.top(x, z) + 0.016, z, lean(x, z) - 0.3); } });
    lamps([[0.3, 0.6], [0.88, 0.66], [0.9, 0.72], [0.34, 0.64]]); lamps([[0.5, 0.56], [0.86, 0.59], [0.87, 0.62], [0.52, 0.59]]); fins(3, 0.22, 0.17);
  }
  if (k.id === 'sternberg') {
    // All bonnet: a wide mouth with flat slats, vents behind the front wheels and pipes that come out under the doors.
    splitter(1.84, 0.24); sills(); grille(0.72, 0.2, 0.5, 5, mat.bumper); wing(1.64, 1.6, s.top(0, 1.4) + 0.3, 0.3, 0.2);
    both((e) => {
      ribs(e * 0.44, -1.5, 0.12, 5, 0.085, mat.trim); panel([[e * 0.04, -2.1], [e * 0.13, -2.08], [e * 0.2, -0.75], [e * 0.08, -0.72]], paint, 0.022);
      for (const z of [0.5, 0.64]) { add(tube(0.045, 0.16, 16).rotateY(PI / 2), mat.hub, e * (h - 0.02), f.ride + 0.06, z); add(tube(0.036, 0.165, 16).rotateY(PI / 2), mat.rubber, e * (h - 0.018), f.ride + 0.06, z); }
      for (let i = 0; i < 3; i++) { const z = -0.72 + i * 0.1, y = 0.56; add(box(0.02, 0.18, 0.03), mat.rubber, e * (s.side(y, z) + 0.002), y, z, 0.35); }
    });
    lamps([[0.5, 0.58], [0.9, 0.57], [0.9, 0.68], [0.54, 0.66]], mat.rubber, rear, 0.006); lamps([[0.54, 0.6], [0.88, 0.59], [0.88, 0.61], [0.55, 0.62]]); lamps([[0.56, 0.64], [0.88, 0.64], [0.88, 0.66], [0.57, 0.655]]); fins(4, 0.12, 0.18);
  }
  if (k.id === 'colosse') {
    // Big and heavy and in two colours: a round back with one row of six pipes, and a wide wing that only shows at speed.
    splitter(1.8, 0.12); sills(mat.trim); grille(0.34, 0.2, 0.44, 3, mat.bumper); ribs(0, 1.02, 0.3, 4, 0.16, mat.trim);
    lid(1.62, 0.34, 0.16, 0.02, f.tail - 0.2, 0.02, 0.17, mat.carbon);
    lamps([[0.5, 0.2], [0.9, 0.2], [0.88, 0.4], [0.56, 0.34]], mat.rubber, front);
    lamps([[0.0, 0.615], [0.9, 0.6], [0.94, 0.64], [0.0, 0.64]]); lamps([[0.9, 0.48], [0.96, 0.48], [0.97, 0.62], [0.92, 0.62]]); rear([[-0.72, 0.42], [0.72, 0.42], [0.78, 0.56], [-0.78, 0.56]], mat.rubber, 0.006);
    for (const x of [-0.25, -0.15, -0.05, 0.05, 0.15, 0.25]) { const y = 0.49, z = s.tail(x, y); add(tube(0.046, 0.12, 16), mat.bumper, x, y, z); add(tube(0.037, 0.125, 16), mat.rubber, x, y, z + 0.004); ends.push([x, y, z + 0.04]); }
    both((e) => { add(loft([[0.42, 0, 0, 0.012, 0.05, 2.4], [0.9, 0, 0.02, 0.05, 0.13, 2.4], [1.0, 0, 0.02, 0.045, 0.12, 2.4]], 16, 3).translate(e * (s.side(0.66, 0.85) - 0.02), 0.68, 0), mat.carbon); panel([[e * 0.36, -1.9], [e * 0.52, -1.84], [e * 0.62, -1.2], [e * 0.5, -1.16]], paint, 0.016); });
    fins(3, 0.3, 0.2);
  }
  if (k.id === 'merlin') {
    // A cabin like a drop with air all round it: plates over the wheels, a tall fin, and a floor wider than the body.
    splitter(1.9, 0.4); add(lip(1.72, 0.26), mat.accent, 0, f.ride + 0.055, 0); add(box(1.96, 0.02, 1.9), mat.carbon, 0, f.ride + 0.02, 0.05);
    const back = f.tail - 0.2, high = s.top(0, 1.5) + 0.34;
    wing(1.84, back, high, 0.34, 0.24, mat.carbon); add(plate([[0.3, s.top(0, 0.3) - 0.03], [0.7, s.top(0, 0.5) + 0.1], [back + 0.1, high - 0.05], [back + 0.1, s.top(0, back - 0.1) - 0.04]], 0.018), mat.carbon);
    add(loft([[0.0, 0, 0, 0.11, 0.05, 2.6], [0.35, 0, 0.01, 0.11, 0.07, 2.4], [0.95, 0, -0.07, 0.03, 0.04, 2.2]], 18, 3).translate(0, s.top(0, 0.15) + 0.04, 0), paint); add(tube(0.07, 0.02, 20), mat.rubber, 0, s.top(0, 0.15) + 0.045, -0.006);
    both((e) => {
      panel([[e * 0.3, -2.1], [e * 0.62, -1.96], [e * 0.6, -1.0], [e * 0.34, -0.86]], mat.rubber, 0.012); for (let i = 0; i < 4; i++) { const z = -1.9 + i * 0.24; add(blade(0.3, 0.1, 0.4, 0.01), mat.carbon, e * 0.46, s.top(e * 0.46, z) + 0.05, z); }
      for (const w of [-1, 1]) for (let i = 0; i < 3; i++) { const z = w * k.axle - 0.16 + i * 0.14, x = e * (h - 0.2); add(box(0.24, 0.014, 0.06), mat.carbon, x, s.top(x, z) + 0.02, z, lean(x, z) - 0.35); }
      add(plate([[-0.9, f.ride + 0.02], [0.95, f.ride + 0.02], [0.9, f.ride + 0.28], [0.6, f.ride + 0.12], [-0.6, f.ride + 0.12], [-0.86, f.ride + 0.22]], 0.016), mat.carbon, e * (h - 0.01), 0, 0);
      for (let i = 0; i < 4; i++) { const x = e * (0.16 + i * 0.2); add(box(0.018, 0.24, 0.42), mat.carbon, x, f.ride + 0.14, under(x) - 0.14, -0.15); }
    });
    lamps([[0.84, 0.4], [0.9, 0.4], [0.92, 0.66], [0.87, 0.66]]); lamps([[0.66, 0.34], [0.86, 0.38], [0.86, 0.4], [0.66, 0.36]], mat.headlight, front, 0.012); rear([[-0.6, 0.3], [0.6, 0.3], [0.66, 0.5], [-0.66, 0.5]], mat.rubber, 0.006); pipes(0.09, 0.57, 0.05);
  }
  if (k.id === 'electric') {
    // Thin lines of light from side to side.
    const line = (y, nose, m, half) => { const p = Array.from({ length: 15 }, (_, i) => { const x = (i / 7 - 1) * half; return new THREE.Vector3(x, y - 0.03 * (x / half) ** 2, (nose ? s.nose(x, y) - 0.008 : s.tail(x, y) + 0.008)); }); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 40, 0.011, 6), m); };
    line(0.56, true, mat.headlight, 0.72); line(0.66, false, tail, 0.82); lid(1.34, 0.2, 0.2, 0.01, f.tail - 0.15, 0.012, 0.1);
    both((e) => add(box(0.02, 0.05, 2.0), mat.carbon, e * (h - 0.02), f.ride + 0.05, 0.02));
  }
  moving = turning;
  if (own === 'lip') lid(h * 1.5, 0.22, 0.42, 0.02, f.tail - 0.17, 0.02, 0.08);
  if (own === 'track' || own === 'double') {
    const wide = h * 1.74, on = wing(wide, f.tail - 0.26, s.top(0, 1.55) + 0.32, 0.32, 0.22, mat.carbon, 0.06);
    if (own === 'double') on(blade(wide, 0.15, 0.6, 0.02, 0.02), mat.accent, 0, 0.105, 0.19);
  }
  // The driver sits in the middle, with both hands on the wheel.
  const seat = s.warp(0, 0.74, -0.34), hy = Math.min(seat.y + 0.2, f.roof - 0.2);
  hide(new THREE.SphereGeometry(0.135, 20, 14).scale(1, 1.06, 1.12), mat.helmet, 0, hy, seat.z);
  hide(new THREE.SphereGeometry(0.138, 20, 8, PI * 1.14, PI * 0.72, PI * 0.38, PI * 0.2).scale(1, 1.06, 1.12), mat.visor, 0, hy, seat.z);
  hide(loft([[-0.12, 0, 0, 0.17, 0.2], [0.02, 0, 0, 0.23, 0.24], [0.14, 0, 0.02, 0.2, 0.22]], 18, 3).translate(0, hy - 0.38, seat.z + 0.05), mat.suit);
  return { part, eye: [0, hy + 0.01, seat.z - 0.02], hands: s.warp(0, 0.66, -0.93) };
}
