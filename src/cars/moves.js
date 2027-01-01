// What a car can do besides driving: open its doors, flash its lights, and dance on its springs.
import * as THREE from 'three';
import { abs, clamp, max, min, sin } from '../util/math.js';

/** Which doors swing up instead of out. */
const UP = ['super', 'hyper', 'vespera', 'zefiro', 'merlin', 'colosse'];
const SLOW = 3;
const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.2, 6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
/** The moves of a car: `want` is what its driver asks for. Friends' cars get theirs from the net. */
export const movesOf = (c) => c.moves ??= { flash: 0, dance: 0, open: false, door: 0, time: 0 };
export const flash = (c) => { movesOf(c).flash = 1.1; };
export const dance = (c) => { const m = movesOf(c); m.dance = m.dance > 0 ? 0 : 6; };
export const doors = (c) => { const m = movesOf(c); if (!c.spec.open && abs(c.u) < SLOW) m.open = !m.open; return m.open; };
/** For the net: 4 lights, 8 dance, 16 doors. */
export const movesBits = (c) => { const m = c.moves; return m ? 4 * (m.flash > 0) + 8 * (m.dance > 0) + 16 * m.open : 0; };
export function movesFrom(c, bits) { const m = movesOf(c); if (bits & 4) m.flash = max(m.flash, 0.2); m.dance = bits & 8 ? max(m.dance, 0.3) : min(m.dance, 0.1); m.open = !!(bits & 16); }

/** Two lamps that can light up, where this car has its headlights. */
function lampsOf(c) {
  const g = new THREE.Group(), lamp = c.lampAt ?? [0.6, 0.6, -2];
  for (const e of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), glow); o.scale.set(1.5, 0.75, 0.7); o.position.set(e * lamp[0], lamp[1], lamp[2]); g.add(o); }
  c.body.add(g);
  return g;
}
/**
 * The doors. Nothing is cut out of the model: while a door is open, the car is drawn without the box the door is in, and a second
 * copy of the same skin shows only that box, turned around its hinge.
 */
function doorsOf(c) {
  const box = c.doorBox, skin = [], copies = new Map(), sets = [-1, 1].map((e) => ({ e, hinge: new THREE.Group(), planes: Array.from({ length: 6 }, () => new THREE.Plane()) })), cuts = Array.from({ length: 5 }, () => new THREE.Plane());
  const copy = (m, planes, whole) => { const o = m.clone(); o.userData = m.userData; o.onBeforeCompile = m.onBeforeCompile; o.customProgramCacheKey = m.customProgramCacheKey; o.clippingPlanes = planes; o.clipIntersection = whole; o.clipShadows = true; if (whole) return o;
    o.side = THREE.DoubleSide;
    // The inside of a door is dark lining, not the paint seen from behind.
    if (!m.transparent) { o.onBeforeCompile = function (sh, r) { m.onBeforeCompile.call(this, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'if (!gl_FrontFacing) outgoingLight = vec3(0.03, 0.03, 0.034) * (1.0 + 0.6 * normal.y);\n#include <opaque_fragment>'); }; o.customProgramCacheKey = () => `${m.customProgramCacheKey()} door`; }
    return o;
  };
  for (const group of c.skin) for (const o of group.children) if (o.isMesh && !o.userData.room) skin.push(o);
  for (const s of sets) {
    s.hinge.position.set(s.e * box.x, box.y, box.z0);
    for (const o of skin) { const d = new THREE.Mesh(o.geometry, copy(o.material, s.planes, false)); d.position.set(-s.e * box.x, -box.y, -box.z0); d.castShadow = true; d.receiveShadow = true; s.hinge.add(d); }
    c.body.add(s.hinge);
  }
  const mine = new Map();
  for (const o of skin) { if (!copies.has(o.material)) copies.set(o.material, copy(o.material, cuts, true)); mine.set(o, [o.material, copies.get(o.material)]); }
  return { box, skin, sets, cuts, mine, on: false };
}
const _n = new THREE.Vector3(), _p = new THREE.Vector3();
/** The outline of a door as planes, seen from the side: hinge, rear edge, sill, roof and the pillar of the windscreen; `e` also picks a side of the car. */
function planes(list, { z0, z1, y0, y1, pillar: [a, b], x }, e, world, inside) {
  const k = inside ? 1 : -1, l = Math.hypot(b.y - a.y, b.z - a.z), set = (i, nx, ny, nz, px, py, pz) => list[i]?.setFromNormalAndCoplanarPoint(_n.set(nx * k, ny * k, nz * k).transformDirection(world), _p.set(px, py, pz).applyMatrix4(world));
  set(0, 0, 0, 1, 0, 0, z0); set(1, 0, 0, -1, 0, 0, z1); set(2, 0, 1, 0, 0, y0, 0); set(3, 0, -1, 0, 0, y1, 0); set(4, 0, (a.z - b.z) / l, (b.y - a.y) / l, 0, a.y, a.z); set(5, e, 0, 0, e * x * 0.35, 0, 0);
}
/** Once for every picture, after the car has been put where it is. */
export function showMoves(c, dt) {
  const m = c.moves;
  if (!m) return;
  m.time += dt;
  if (m.flash > 0 || c.lamps?.visible) { c.lamps ??= lampsOf(c); m.flash = max(0, m.flash - dt); c.lamps.visible = m.flash > 0 && m.time % 0.22 < 0.12; }
  if (m.dance > 0) {
    m.dance = max(0, m.dance - dt);
    const k = min(1, m.dance * 2) * clamp(1 - abs(c.u) / 12, 0, 1), t = m.time * 9;
    c.body.position.y = k * 0.09 * abs(sin(t)); c.body.rotation.z += k * 0.075 * sin(t); c.body.rotation.x += k * 0.045 * sin(t * 0.5 + 1);
  } else if (c.body.position.y) c.body.position.y = 0;
  if (c.spec.open) return;
  if (abs(c.u) > SLOW + 1) m.open = false;
  m.door += clamp((m.open ? 1 : 0) - m.door, -dt * 1.5, dt * 1.5);
  const show = m.door > 0 && c.root.visible && c.near.visible && c.shell.visible;
  if (!show && !c.doorSet?.on) return;
  const d = c.doorSet ??= doorsOf(c);
  if (show !== d.on) { d.on = show; for (const [o, [shut, cut]] of d.mine) o.material = show ? cut : shut; for (const s of d.sets) s.hinge.visible = show; }
  if (!show) return;
  const k = m.door * m.door * (3 - 2 * m.door), up = UP.includes(c.spec.id);
  for (const s of d.sets) if (up) s.hinge.rotation.set(k * -1.1, 0, s.e * k * -0.22); else s.hinge.rotation.y = s.e * k * 1.05;
  c.body.updateWorldMatrix(true, true);
  planes(d.cuts, d.box, 0, c.body.matrixWorld, false);
  for (const s of d.sets) planes(s.planes, d.box, s.e, _m.copy(s.hinge.matrixWorld).multiply(_t.makeTranslation(-s.e * d.box.x, -d.box.y, -d.box.z0)), true);
}
const _m = new THREE.Matrix4(), _t = new THREE.Matrix4();
