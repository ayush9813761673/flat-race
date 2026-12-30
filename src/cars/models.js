// Builds the model of a car from its entry in specs.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { max, smooth, abs, PI, sqrt, clamp, mix, hypot } from '../util/math.js';
import { scene } from '../render/renderer.js';
import { matte, markCar, shiny, mat } from '../render/materials.js';

/** A flat pane from corners [x, y, z]. */
function pane(...c) {
  const g = new THREE.BufferGeometry(), idx = [];
  g.setAttribute('position', new THREE.Float32BufferAttribute(c.flat(), 3));
  for (let i = 1; i < c.length - 1; i++) idx.push(0, i, i + 1);
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** The body and windows of a car, from its side view. Made once per kind of car. */
export const bodies = {};
function bodyOf(k) {
  if (bodies[k.id]) return bodies[k.id];
  const lean = (x, y) => x * (1 - max(0, y - k.belt) * k.tuck), at = k.axle, arch = k.tire + 0.07;     // the cabin gets narrower at the top
  const ends = k.id === 'rally' ? 0 : k.level > 1 ? 1 : 0.75, plan_ = (z, y) => 1 - ends * (0.2 * smooth(k.axle, k.axle + 1.05, -z) + 0.1 * smooth(k.axle + 0.1, k.axle + 0.95, z) + (k.level > 1 ? 0.06 : 0.03) * smooth(k.axle - 0.35, 0, abs(z)) * smooth(0.95, 0.45, y));
  /** A side view (z, y) pulled out to `width`. */
  const pull = (shape, width, bevel) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth: width - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 12 });
    g.translate(0, 0, -(width - 2 * bevel) / 2).rotateY(-PI / 2);
    const p = g.attributes.position;
    // Seen from above the body is slimmer at the nose and the tail; the flanks bulge over the wheels.
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); p.setX(i, lean(p.getX(i), y) * plan_(z, y)); }
    g.computeVertexNormals();
    return g;
  };
  const hull = new THREE.Shape(), low = k.id === 'rally' ? 0.34 : 0.2, dip = sqrt(max(0, arch * arch - (k.tire - low) ** 2)), a = Math.asin(clamp((k.tire - low) / arch, 0, 1));
  k.hull.forEach(([z, y], i) => (i ? hull.lineTo(z, y) : hull.moveTo(z, y)));
  hull.lineTo(at + dip, low); hull.absarc(at, k.tire, arch, -a, PI + a, false);
  hull.lineTo(-at + dip, low); hull.absarc(-at, k.tire, arch, -a, PI + a, false);
  hull.closePath();
  const cabin = new THREE.Shape(k.roof.map(([z, y]) => new THREE.Vector2(z, y)));
  const [p0, p1, p2, p3] = k.roof, half = k.cab / 2, on = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
  const slope = (a, b, t0, t1) => {                         // the front or rear window, a finger above the metal
    const l = hypot(b[0] - a[0], b[1] - a[1]), nz = -(b[1] - a[1]) / l * 0.045, ny = (b[0] - a[0]) / l * 0.045;
    return pane(...[[t0, -1], [t0, 1], [t1, 1], [t1, -1]].map(([t, e]) => { const [z, y] = on(a, b, t); return [e * lean(half - 0.09, y), y + ny, z + nz]; }));
  };
  const sides = [-1, 1].map((e) => {
    const q = [on(p0, p1, 0.16), on(p3, p2, 0.22), on(p3, p2, 0.88), on(p0, p1, 0.88)], mid = [(p0[0] + p3[0]) / 2, (p0[1] + p1[1]) / 2];
    return pane(...q.map(([z, y]) => { z = mix(z, mid[0], 0.09); y = mix(y, mid[1], 0.1) + 0.015; return [e * (lean(half, y) + 0.012), y, z]; }));
  });
  return bodies[k.id] = { hull: pull(hull, k.wide, 0.06), cabin: pull(cabin, k.cab, 0.05), windows: [slope(p0, p1, 0.08, 0.94), slope(p2, p3, 0.08, 0.86), ...sides], lean };
}

function roofNumber(n) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill();
  x.fillStyle = '#16324a'; x.font = '700 92px "Avenir Next", "Segoe UI", sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 64, 70);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const m = matte('#ffffff', { map, alphaTest: 0.5 });
  m.onBeforeCompile = markCar;
  return m;
}

/** Builds the model of a car: { root, body, wheels, paint, shell (hidden from the driver's seat), inside }. */
export function buildCar(k, color, number) {
  const root = new THREE.Group(), body = new THREE.Group(), shell = new THREE.Group(), inside = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 1, clearcoatRoughness: 0.06 });
  paint.onBeforeCompile = markCar;
  shiny.push([paint, { roughness: 0.25, clearcoat: 1 }]);
  let to = body;
  const add = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); to.add(o); return o; };
  const box = (w, h, l) => new THREE.BoxGeometry(w, h, l), both = (f) => { f(-1); f(1); };
  const roofSign = (y, z, size = 0.8) => add(new THREE.PlaneGeometry(size, size).rotateX(-PI / 2), roofNumber(number), 0, y, z);
  if (k.open) {
    // The formula racer: a needle with wings, wheels in the open and a halo over the driver.
    const nose = new THREE.CylinderGeometry(0.1, 0.33, 1.75, 4).rotateY(PI / 4).rotateX(-PI / 2).scale(1.15, 0.8, 1);
    add(nose, paint, 0, 0.42, -1.75);
    add(box(0.72, 0.42, 1.5), paint, 0, 0.45, -0.18);
    add(new THREE.CylinderGeometry(0.12, 0.36, 1.9, 6).rotateX(PI / 2), paint, 0, 0.56, 1.35);
    add(box(0.26, 0.5, 0.85), paint, 0, 0.98, 0.92);
    add(box(0.04, 0.42, 1.1), paint, 0, 0.98, 1.6);
    both((e) => {
      add(new THREE.CylinderGeometry(0.16, 0.27, 1.85, 5).rotateX(PI / 2).scale(1.2, 1, 1), paint, e * 0.53, 0.4, 0.55);
      add(box(0.36, 0.3, 0.06), mat.trim, e * 0.54, 0.42, -0.38);
      add(box(0.03, 0.34, 0.62), mat.accent, e * 0.93, 0.24, -2.42);
      add(box(0.03, 0.42, 0.46), mat.accent, e * 0.52, 1.05, 2.12);
      add(box(0.22, 0.08, 0.12), mat.trim, e * 0.62, 0.92, -0.52);
      for (const z of [-k.axle, k.axle]) for (const y of [0.3, 0.46]) add(box(0.72, 0.035, 0.06), mat.trim, e * 0.5, y, z + (y > 0.4 ? 0.1 : -0.05), 0, e * 0.12, 0);
    });
    add(box(1.86, 0.035, 0.34), mat.carbon, 0, 0.14, -2.5); add(box(1.84, 0.03, 0.2), paint, 0, 0.24, -2.36, 0.25);
    add(box(1.02, 0.04, 0.34), mat.carbon, 0, 1.18, 2.1, 0.12); add(box(1.02, 0.04, 0.24), paint, 0, 0.98, 2.16, 0.2); add(box(0.08, 0.5, 0.2), mat.trim, 0, 0.72, 2.1);
    add(box(1.5, 0.05, 3.3), mat.carbon, 0, 0.13, 0.35);
    add(box(0.16, 0.16, 0.05), mat.taillight, 0, 0.5, 2.3);
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 10).rotateX(PI / 2), mat.hub, 0, 0.72, 2.22);
    to = shell;
    add(new THREE.SphereGeometry(0.17, 18, 12), matte('#f4f6f8', { roughness: 0.3 }), 0, 0.86, 0.12).material.onBeforeCompile = markCar;
    add(new THREE.SphereGeometry(0.174, 18, 8, PI * 1.12, PI * 0.76, PI * 0.38, PI * 0.2), mat.glass, 0, 0.86, 0.12);
    to = body;
    const halo = add(new THREE.TorusGeometry(0.34, 0.03, 8, 20, PI).rotateX(-PI / 2), mat.trim, 0, 1.13, 0.18); halo.scale.z = 1.5;
    add(box(0.03, 0.46, 0.05), mat.trim, 0, 0.92, -0.34, -0.12);
    roofSign(0.665, -0.62, 0.32);
  } else {
    const parts = bodyOf(k), nose = k.hull[0][0], top = max(...k.roof.map((p) => p[1])), tail = max(...k.hull.map((p) => p[0])), w = k.wide, h = w / 2;
    to = shell; add(parts.hull, paint); add(box(w - 0.54, 0.4, k.axle * 2 + 1), mat.trim, 0, 0.48, 0); add(parts.cabin, paint); for (const g of parts.windows) add(g, mat.glass); to = body;
    const mirror_ = (x, y, z) => both((e) => { add(box(0.2, 0.11, 0.1), k.level > 1 ? mat.carbon : paint, e * x, y, z); add(box(0.12, 0.03, 0.05), mat.trim, e * (x - 0.12), y - 0.04, z + 0.02); });
    // The tail: a dark panel with the lights and a number plate.
    if (k.id !== 'rally') { add(box(w * 0.8, k.level > 1 ? 0.3 : 0.26, 0.07), mat.trim, 0, k.level > 1 ? 0.56 : 0.5, tail + 0.05); add(box(0.46, 0.12, 0.02), mat.hub, 0, k.level > 1 ? 0.5 : 0.52, tail + 0.095); }
    const pipe = (x, y, z, r = 0.06) => both((e) => { add(new THREE.CylinderGeometry(r, r, 0.16, 12).rotateX(PI / 2), mat.hub, e * x, y, z); add(new THREE.CylinderGeometry(r * 0.75, r * 0.75, 0.17, 12).rotateX(PI / 2), mat.rubber, e * x, y, z + 0.005); });
    const wing = (y, z, wide, posts, deep_ = 0.34, tilt = 0.1, m = mat.carbon) => { add(box(wide, 0.035, deep_), m, 0, y, z, tilt); both((e) => { add(box(0.03, 0.16, deep_ + 0.06), m, e * wide / 2, y, z); add(box(0.04, y - posts[1], 0.14), mat.trim, e * posts[0], (y + posts[1]) / 2, z - 0.04); }); };
    if (k.level > 1 || k.id === 'coupe') { add(box(w - 0.16, 0.05, 0.46), mat.carbon, 0, 0.17, nose + 0.06); both((e) => add(box(0.07, 0.09, k.axle * 2 - 0.95), mat.carbon, e * (h - 0.02), 0.2, 0)); add(box(w - 0.5, 0.18, 0.2), mat.carbon, 0, 0.28, tail - 0.1); }
    if (k.id === 'rally') {
      add(box(1.68, 0.17, 0.14), mat.bumper, 0, 0.6, 1.89); add(box(1.66, 0.18, 0.14), mat.trim, 0, 0.42, -1.96);
      add(box(1.44, 0.05, 0.3), paint, 0, 1.5, 1.5);
      both((e) => { add(box(0.05, 0.14, 0.2), mat.trim, e * 0.5, 1.42, 1.46); add(box(0.34, 0.15, 0.08), mat.taillight, e * 0.66, 0.79, 1.9); add(box(0.4, 0.13, 0.1), mat.headlight, e * 0.6, 0.64, -1.97); });
      mirror_(0.88, 0.98, -0.5);
      for (const x of [-0.42, -0.14, 0.14, 0.42]) add(new THREE.CylinderGeometry(0.11, 0.09, 0.1, 14).rotateX(PI / 2), mat.headlight, x, 0.88, -1.5);
      add(box(1.14, 0.05, 0.05), mat.trim, 0, 0.8, -1.46);
    }
    if (k.id === 'coupe') {
      both((e) => {
        add(box(0.27, 0.4, 0.08), mat.trim, e * 0.17, 0.54, -2.22); for (let i = 0; i < 4; i++) add(box(0.02, 0.34, 0.03), mat.hub, e * (0.08 + i * 0.06), 0.54, -2.255);
        add(box(0.38, 0.1, 0.14), mat.headlight, e * 0.56, 0.68, -2.14, 0, e * -0.3); add(box(0.4, 0.05, 0.16), mat.trim, e * 0.56, 0.755, -2.12, 0, e * -0.3);
        add(box(0.36, 0.2, 0.08), mat.trim, e * 0.54, 0.36, -2.16, 0, e * -0.15); add(box(0.46, 0.1, 0.06), mat.taillight, e * 0.56, 0.84, 2.26); add(box(0.1, 0.19, 0.08), mat.taillight, e * 0.74, 0.79, 2.25);
        add(box(0.05, 0.05, 0.75), paint, e * 0.38, 0.95, -1.15, 0.13); add(box(0.03, 0.1, 0.3), mat.trim, e * (h + 0.005), 0.7, -0.82);
      });
      add(box(1.42, 0.035, 0.18), mat.carbon, 0, 1.08, 2.08, 0.18); add(box(0.9, 0.02, 1.0), mat.carbon, 0, top + 0.055, 0.36, 0.01);
      pipe(0.5, 0.3, 2.24); pipe(0.34, 0.3, 2.24); mirror_(0.95, 1.03, -0.5);
    }
    if (k.id === 'muscle') {
      add(box(1.44, 0.28, 0.08), mat.trim, 0, 0.66, -2.28); add(box(1.56, 0.07, 0.16), mat.bumper, 0, 0.44, -2.27); add(box(1.62, 0.12, 0.1), mat.bumper, 0, 0.36, 2.32);
      both((e) => {
        for (const x of [0.62, 0.42]) add(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 16).rotateX(PI / 2), mat.headlight, e * (x - 0.02), 0.66, -2.32);
        for (const x of [0.4, 0.58, 0.76]) add(box(0.13, 0.2, 0.06), mat.taillight, e * (x - 0.04), 0.79, 2.33);
        add(box(0.27, 0.012, 1.5), matte('#f4f6f8', { roughness: 0.4 }), e * 0.21, 0.952, -1.42, 0.086).material.onBeforeCompile = markCar;
        add(box(0.27, 0.012, 0.92), matte('#f4f6f8', { roughness: 0.4 }), e * 0.21, top + 0.056, 0.51, 0.011).material.onBeforeCompile = markCar;
        add(box(0.05, 0.1, 0.46), mat.trim, e * (h + 0.005), 0.66, 0.6);
      });
      add(box(0.62, 0.13, 0.75), paint, 0, 1.0, -1.25, 0.06); add(box(0.52, 0.08, 0.05), mat.trim, 0, 1.0, -1.63);
      add(box(1.6, 0.04, 0.24), paint, 0, 1.14, 2.12, 0.14); both((e) => add(box(0.06, 0.1, 0.16), paint, e * 0.7, 1.08, 2.12)); pipe(0.6, 0.27, 2.32, 0.07); mirror_(0.96, 1.03, -0.25);
    }
    if (k.id === 'super') {
      both((e) => {
        add(box(0.13, 0.06, 0.56), mat.headlight, e * 0.66, 0.665, -1.74, 0.29, e * -0.2); add(box(0.46, 0.18, 0.1), mat.trim, e * 0.5, 0.34, -2.2, 0, e * -0.15);
        add(box(0.09, 0.32, 0.62), mat.trim, e * (h - 0.02), 0.64, 0.62, 0, e * -0.1); add(new THREE.TorusGeometry(0.1, 0.035, 8, 18), mat.taillight, e * 0.66, 0.72, 2.24); add(new THREE.TorusGeometry(0.08, 0.03, 8, 18), mat.taillight, e * 0.42, 0.72, 2.24);
      });
      add(box(1.1, 0.02, 0.8), mat.glass, 0, 1.075, 1.2, 0.2); for (let i = 0; i < 4; i++) add(box(1.12, 0.03, 0.05), mat.trim, 0, 1.12 - i * 0.045, 0.92 + i * 0.2, 0.2);
      add(box(1.5, 0.05, 0.2), paint, 0, 0.97, 2.02, 0.2); pipe(0.14, 0.36, 2.2, 0.07); mirror_(0.98, 0.98, -0.62);
    }
    if (k.id === 'hyper') {
      both((e) => {
        add(box(0.05, 0.05, 0.5), mat.headlight, e * 0.62, 0.5, -2.0, 0.28, e * -0.32); add(box(0.05, 0.05, 0.32), mat.headlight, e * 0.5, 0.45, -2.12, 0.25, e * 0.75); add(box(0.05, 0.05, 0.34), mat.headlight, e * 0.76, 0.6, -1.66, 0.3, e * 0.1);
        add(box(0.56, 0.17, 0.08), mat.trim, e * 0.52, 0.28, -2.36, 0, e * -0.14); add(box(0.6, 0.02, 0.1), mat.accent, e * 0.52, 0.18, -2.42, 0, e * -0.14);
        add(box(0.1, 0.42, 0.85), mat.trim, e * (h - 0.04), 0.66, 0.52, 0, e * -0.14); add(box(0.04, 0.05, 1.0), mat.accent, e * (h + 0.01), 0.44, 0.5, -0.25, e * -0.06);
        for (const [x, y] of [[0.42, 0.74], [0.62, 0.74], [0.82, 0.74]]) add(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 6).rotateX(PI / 2), mat.taillight, e * (x - 0.02), y, 2.29);
        add(box(0.05, 0.36, 0.9), mat.carbon, e * 0.3, 1.07, 1.35, 0.14);
      });
      for (let i = 0; i < 5; i++) add(box(1.0, 0.05, 0.17), mat.carbon, 0, 1.13 - i * 0.035, 0.75 + i * 0.24, 0.42);
      wing(1.3, 2.06, 1.76, [0.55, 0.9], 0.36, 0.14); add(box(0.62, 0.06, 0.62), mat.carbon, 0, top + 0.05, 0.15, 0.03);
      for (const x of [-0.17, 0, 0.17]) add(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 6).rotateX(PI / 2), mat.accent, x, 0.7, 2.3); mirror_(1.0, 0.92, -0.72);
    }
    if (k.id === 'electric') {
      add(box(1.4, 0.035, 0.06), mat.headlight, 0, 0.53, -2.27); add(box(1.66, 0.045, 0.06), mat.taillight, 0, 0.77, 2.19);
      both((e) => { add(box(0.3, 0.06, 0.12), mat.headlight, e * 0.66, 0.5, -2.24, 0, e * -0.3); add(box(0.07, 0.16, 1.1), mat.trim, e * (h - 0.01), 0.5, 0.35); add(box(0.4, 0.14, 0.05), mat.trim, e * 0.52, 0.32, -2.2, 0, e * -0.15); });
      add(new THREE.PlaneGeometry(1.05, 1.0).rotateX(-PI / 2), mat.glass, 0, top + 0.056, 0.24, 0.012); add(box(1.5, 0.035, 0.28), mat.carbon, 0, 1.0, 2.02, -0.08); mirror_(0.98, 0.98, -0.66);
    }
    if (k.id === 'rally') roofSign(1.437, 0.5).rotation.x = 0.02; else roofSign(k.id === 'muscle' ? top + 0.066 : top + (k.id === 'coupe' ? 0.07 : 0.085), k.id === 'hyper' ? 0.15 : 0.3, 0.52).rotation.x = 0.012;
  }
  // Wheels: a tire, a dish and spokes.
  const wheels = [], t = k.tire, spokes = k.id === 'rally' ? 6 : k.id === 'muscle' ? 5 : 10;
  const rim = mergeGeometries([new THREE.CylinderGeometry(t * 0.66, t * 0.66, k.tw + 0.01, 24, 1, true).rotateZ(PI / 2), new THREE.CylinderGeometry(t * 0.16, t * 0.16, k.tw + 0.05, 10).rotateZ(PI / 2),
    ...Array.from({ length: spokes }, (_, i) => new THREE.BoxGeometry(k.tw + 0.03, t * 0.56, spokes > 6 ? 0.032 : 0.07).translate(0, t * 0.38, 0).rotateX((i / spokes) * 2 * PI))]);
  for (const z of [-k.axle, k.axle]) for (const e of [-1, 1]) {
    const w = new THREE.Group(), spin = new THREE.Group();
    spin.add(new THREE.Mesh(new THREE.CylinderGeometry(t, t, k.tw, 28).rotateZ(PI / 2), mat.rubber), new THREE.Mesh(rim, k.id === 'hyper' ? mat.accent : mat.hub));
    spin.add(new THREE.Mesh(new THREE.CylinderGeometry(t * 0.62, t * 0.62, k.tw + 0.012, 20).rotateZ(PI / 2), mat.trim));
    w.add(spin);
    w.position.set(e * k.track, t, z);
    root.add(w);
    wheels.push({ turn: w, spin, front: z < 0, d: e * k.track, f: -z });
  }
  // What the driver sees: dashboard, wheel, pillars.
  to = inside;
  const [ex, ey, ez] = k.eye, wheelAt = new THREE.Group();
  if (!k.open) {
    const [p0, p1] = k.roof, hw = k.cab / 2 - 0.04, top = p1[1];
    add(box(hw * 2 + 0.16, 0.16, 0.5), mat.leather, 0, p0[1] - 0.07, p0[0] + 0.36, 0.1); add(box(0.36, 0.09, 0.16), mat.leather, ex, p0[1] - 0.005, ez - 0.6); add(box(0.3, 0.055, 0.01), mat.gauge, ex, p0[1] - 0.01, ez - 0.515, -0.15);
    // The bonnet, as far as one sees it over the dashboard.
    const over = k.hull.filter(([z, y], i) => z < p0[0] && y > 0.36 && i > 0).concat([[p0[0] + 0.3, p0[1]]]);
    for (let i = 0; i < over.length - 1; i++) { const [z0, y0] = over[i], [z1, y1] = over[i + 1], w0 = k.wide / 2 * (1 - 0.2 * smooth(k.axle, k.axle + 1.05, -z0)), w1 = k.wide / 2 * (1 - 0.2 * smooth(k.axle, k.axle + 1.05, -z1)); add(pane([-w1, y1, z1], [w1, y1, z1], [w0, y0, z0], [-w0, y0, z0]), paint).castShadow = false; }
    add(box(0.26, 0.13, 0.02), mat.gauge, 0.06, p0[1] - 0.13, ez - 0.4, -0.3);
    const l = hypot(p1[0] - p0[0], p1[1] - p0[1]), a = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    both((e) => { add(box(0.045, 0.045, l + 0.1), mat.leather, e * (hw - (k.cab * k.tuck * 0.1)), (p0[1] + p1[1]) / 2 + 0.03, (p0[0] + p1[0]) / 2, -a); add(box(0.05, 0.05, 1.6), mat.leather, e * (hw - 0.12), top + 0.02, p1[0] + 0.8); add(box(0.08, 0.1, 1.9), mat.leather, e * (hw + 0.02), p0[1] - 0.03, p0[0] + 1.2); });
    add(box(hw * 2 - 0.1, 0.06, 0.22), mat.leather, 0, top + 0.03, p1[0] + 0.08); add(box(0.24, 0.07, 0.03), mat.trim, 0.0, top - 0.07, p1[0] - 0.02);
  } else add(box(0.44, 0.03, 0.3), mat.leather, 0, 0.7, -0.3);
  wheelAt.position.set(ex, ey - (k.open ? 0.26 : 0.2), ez - 0.46); wheelAt.rotation.x = -0.32;
  const rimAt = new THREE.Group(); rimAt.add(new THREE.Mesh(new THREE.TorusGeometry(k.open ? 0.12 : 0.165, 0.016, 8, 28), mat.bumper), new THREE.Mesh(box(0.3, 0.04, 0.02), mat.trim), new THREE.Mesh(box(0.04, 0.16, 0.02).translate(0, -0.08, 0), mat.trim), new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16).rotateX(PI / 2), mat.accent));
  wheelAt.add(rimAt); inside.add(wheelAt);
  body.add(shell, inside);
  root.add(body);
  root.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  inside.visible = false;
  inside.traverse((o) => { o.castShadow = false; });
  scene.add(root);
  return { root, body, wheels, paint, shell, inside, rim: rimAt, spec: k };
}
