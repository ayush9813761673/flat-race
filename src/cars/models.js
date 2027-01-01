// Builds the model of a car from its entry in specs.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PI } from '../util/math.js';
import { scene } from '../render/renderer.js';
import { mat, markCar, shiny } from '../render/materials.js';
import { wheelOf } from './shapes.js';
import { PAINT_SHINE, numberOf, paintOf } from './paint.js';
import { buildFormula } from './formula.js';
import { buildClosed } from './closed.js';
import { bar, box, loft } from './kit.js';

/** Joins the meshes of a group that share a material, so that a car is a handful of draws and not a hundred. */
function join(group) {
  const kinds = new Map();
  for (const o of [...group.children]) { if (!o.isMesh || o.userData.shared) continue; o.updateMatrix(); const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry).applyMatrix4(o.matrix); for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal' && !(n === 'uv' && o.material.map)) g.deleteAttribute(n); if (!kinds.has(o.material)) kinds.set(o.material, []); kinds.get(o.material).push(g); group.remove(o); }
  for (const [m, list] of kinds) { const o = new THREE.Mesh(mergeGeometries(list), m); o.castShadow = o.receiveShadow = true; group.add(o); }
}
const FAR = 26;                              // metres from the camera where the light copy takes over
/** { root, body, wheels, paint, shell (hidden from the driver's seat), inside, rim (the steering wheel), lamps, detail() }. */
export function buildCar(k, color, number) {
  const root = new THREE.Group(), body = new THREE.Group(), near = new THREE.Group(), far = new THREE.Group(), shell = new THREE.Group(), inside = new THREE.Group(), extra = new THREE.Group();
  const paint = paintOf(k, color, number), tail = mat.taillight.clone(), disc = new THREE.MeshStandardMaterial({ map: numberOf(number), alphaTest: 0.5, roughness: 0.5 });
  tail.onBeforeCompile = disc.onBeforeCompile = markCar;
  shiny.push([paint, PAINT_SHINE]);
  const put = (group) => (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); group.add(o); return o; };
  // The part of the wing that moves: `lift` goes up and down, `tilt` in it also turns. What is added to them is placed from (y, z).
  const wing = { lift: new THREE.Group(), tilt: new THREE.Group(), y: 0, rise: 0, turn: [0, 0, 0] };
  wing.lift.add(wing.tilt); extra.add(wing.lift);
  const moving = (y, z, rise, turn) => { Object.assign(wing, { y, rise, turn }); wing.lift.position.set(0, y, z); return [put(wing.tilt), put(wing.lift)]; };
  const looks = { moving, paint, disc, tail, add: put(extra), hide: put(shell) };
  let eye = k.eye, hands = new THREE.Vector3(0, k.open ? 0.76 : 0.66, k.open ? -0.32 : -0.9), part = {};
  if (k.open) buildFormula(k, looks.add, looks.hide, looks); else ({ part, eye, hands } = buildClosed(k, near, far, looks));
  join(extra); join(shell); join(wing.tilt); join(wing.lift);
  // Wheels: tire, rim, disc and pads. The pads do not turn.
  const wheels = [], dish = k.rims ? mat[k.rims] : k.id === 'electric' || k.id === 'vespera' ? mat.trim : k.id === 'hyper' || k.id === 'zefiro' ? mat.accent : k.id === 'rally' ? mat.white : k.id === 'formula' ? mat.trim : mat.hub;
  const side = k.open ? k.track : k.wide / 2 - k.tw / 2 - 0.02;      // the tires end where the body ends
  const sizes = [wheelOf(k, 'near'), wheelOf(k, 'far')];
  for (const z of [-k.axle, k.axle]) for (const e of [-1, 1]) {
    const w = new THREE.Group(), spin = new THREE.Group(), fixed = new THREE.Group(), turn = new THREE.Group();
    for (const [i, set] of sizes.entries()) for (const name in set) { const o = new THREE.Mesh(set[name], { tire: mat.rubber, rim: dish, disc: mat.bumper, pad: mat.brake }[name]); o.userData.shared = true; o.userData.far = i; o.castShadow = name === 'tire' || name === 'rim' && i === 1; o.receiveShadow = true; (name === 'pad' ? fixed : spin).add(o); }
    turn.rotation.y = e < 0 ? PI : 0;                     // the outer side looks outwards
    turn.add(fixed);
    const outer = new THREE.Group(); outer.rotation.y = turn.rotation.y; outer.add(...spin.children); spin.add(outer);
    w.add(spin, turn);
    w.position.set(e * side, k.tire, z);
    root.add(w);
    wheels.push({ turn: w, spin, front: z < 0, d: e * side, f: -z });
  }
  // What only the driver sees: the steering wheel with two gloves, and a screen behind it.
  const wheelAt = new THREE.Group(), rim = new THREE.Group(), grip = put(rim), r = k.open ? 0.12 : 0.15;
  wheelAt.position.copy(hands); wheelAt.rotation.x = -0.3;
  grip(new THREE.TorusGeometry(r, 0.016, 10, 32), mat.leather); grip(box(r * 1.9, 0.045, 0.02), mat.trim); grip(box(0.11, 0.075, 0.025), mat.trim); grip(new THREE.PlaneGeometry(0.085, 0.045), mat.gauge, 0, 0.004, 0.014);
  for (const e of [-1, 1]) grip(new THREE.SphereGeometry(0.042, 12, 8).scale(0.8, 1.25, 0.9), mat.glove, e * r, 0.005, 0.005);
  wheelAt.add(rim); inside.add(wheelAt);
  for (const e of [-1, 1]) put(inside)(loft([[0, e * r, 0, 0.038, 0.038], [0.2, e * (r + 0.07), -0.1, 0.048, 0.048], [0.42, e * (r + 0.09), -0.16, 0.06, 0.06]], 12, 4).translate(0, hands.y - 0.03, hands.z + 0.02), mat.suit);
  if (k.open) put(inside)(bar([-0.2, 0.7, -0.5], [0.2, 0.7, -0.5], 0.02), mat.carbon);
  near.add(shell, inside);
  body.add(near, far, extra);
  root.add(body);
  inside.visible = false;
  scene.add(root);
  if (k.open) far.visible = false;
  let light = null;
  return {
    root, body, wheels, paint, shell, inside, rim, tail, wing, glass: part.glass, eye, spec: k,
    /** Shows the light copy when the camera is far away. */
    detail(camera) {
      const away = camera.position.distanceToSquared(root.position) > FAR * FAR;
      if (away === light) return;
      light = away;
      if (!k.open) { near.visible = !away; far.visible = away; }
      root.traverse((o) => { if (o.userData.far !== undefined) o.visible = +away === o.userData.far; });
    },
  };
}
