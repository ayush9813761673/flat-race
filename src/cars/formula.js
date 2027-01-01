// The formula racer: a slim body, wings, wheels in the open and a halo over the driver.
import * as THREE from 'three';
import { mat } from '../render/materials.js';
import { bar, blade, both, box, loft, tube } from './kit.js';

/** Adds the parts with `add(geometry, material, x, y, z, rx, ry, rz)`; `hide` are parts the driver does not see. */
export function buildFormula(k, add, hide, { paint, disc, tail, moving, pipes }) {
  add(loft([[-2.62, 0, 0.2, 0.08, 0.045], [-2.3, 0, 0.24, 0.12, 0.07], [-1.7, 0, 0.34, 0.17, 0.12], [-1.0, 0, 0.44, 0.27, 0.19, 3], [-0.45, 0, 0.45, 0.36, 0.24, 3.2], [0.1, 0, 0.44, 0.38, 0.26, 3.2]]), paint);
  add(loft([[0.02, 0, 0.42, 0.36, 0.26, 3], [0.5, 0, 0.5, 0.3, 0.36, 2.6], [1.1, 0, 0.5, 0.22, 0.32, 2.4], [1.7, 0, 0.45, 0.13, 0.2, 2.3], [2.2, 0, 0.42, 0.07, 0.1, 2.2]]), paint);
  add(loft([[0.3, 0, 0.98, 0.13, 0.15, 2.4], [0.6, 0, 0.92, 0.14, 0.2, 2.3], [1.1, 0, 0.78, 0.08, 0.2, 2.2], [1.8, 0, 0.58, 0.02, 0.14, 2]]), paint);      // the air scoop
  add(tube(0.085, 0.03, 20), mat.rubber, 0, 0.98, 0.295); add(box(0.025, 0.3, 0.9), paint, 0, 0.84, 1.35, 0.2);
  both((e) => {
    add(loft([[-0.42, e * 0.56, 0.42, 0.2, 0.17, 4], [-0.05, e * 0.58, 0.42, 0.25, 0.2, 3.2], [0.6, e * 0.52, 0.37, 0.23, 0.18, 3], [1.2, e * 0.38, 0.32, 0.14, 0.13, 2.6], [1.75, e * 0.25, 0.28, 0.06, 0.07, 2.2]]), paint);
    add(box(0.31, 0.26, 0.02), mat.rubber, e * 0.57, 0.43, -0.425);
    // Wings, their end plates and the parts that hold the wheels.
    add(blade(0.8, 0.24, 0.1, 0.03), mat.carbon, e * 0.5, 0.12, -2.62, 0, e * -0.12); add(blade(0.74, 0.17, 0.28, 0.03), paint, e * 0.53, 0.17, -2.46, 0, e * -0.12); add(blade(0.66, 0.13, 0.5, 0.02), mat.carbon, e * 0.57, 0.23, -2.34, 0, e * -0.1);
    add(box(0.018, 0.26, 0.52), paint, e * 0.94, 0.21, -2.4, 0, e * 0.06); add(box(0.02, 0.62, 0.5), paint, e * 0.51, 0.92, 2.12); add(box(0.2, 0.07, 0.03), mat.mirror, e * 0.6, 0.76, -0.5);
    add(bar([e * 0.36, 0.62, -0.42], [e * 0.6, 0.74, -0.49], 0.012), mat.carbon); add(box(0.22, 0.1, 0.07), paint, e * 0.6, 0.76, -0.54);
    for (const [z, y, r] of [[-k.axle, 0.24, 0.2], [-k.axle, 0.46, 0.2], [k.axle, 0.24, 0.12], [k.axle, 0.46, 0.12]]) { add(bar([e * r, y + 0.02, z - 0.28], [e * 0.72, y, z]), mat.carbon); add(bar([e * r, y + 0.02, z + 0.24], [e * 0.72, y, z]), mat.carbon); }
    add(bar([e * 0.18, 0.5, -k.axle + 0.05], [e * 0.72, 0.26, -k.axle]), mat.carbon);
  });
  add(blade(1.02, 0.34, 0.12, 0.05), mat.carbon, 0, 1.08, 2.06); moving(1.17, 2.24, 0, [-0.12, 0, 0.55])[0](blade(1.0, 0.2, 0.55, 0.03), paint); add(box(0.03, 0.5, 0.22), mat.carbon, 0, 0.8, 2.05, -0.1);
  pipes.push([0, 0.56, 2.16]);
  add(box(1.36, 0.03, 3.2), mat.carbon, 0, 0.1, 0.35); add(blade(0.9, 0.5, 0.35, 0.02), mat.carbon, 0, 0.2, 2.05); add(box(0.12, 0.14, 0.04), tail, 0, 0.42, 2.24); add(tube(0.06, 0.16, 16), mat.hub, 0, 0.56, 2.1);
  add(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 28).scale(0.95, 1, 1.75), mat.rubber, 0, 0.675, -0.02);                                         // where the driver sits
  add(new THREE.PlaneGeometry(0.34, 0.34).rotateX(-Math.PI / 2 + 0.13), disc, 0, 0.62, -1.08);
  hide(new THREE.SphereGeometry(0.15, 24, 16).scale(1, 1.05, 1.12), mat.helmet, 0, 0.84, 0.1);
  hide(new THREE.SphereGeometry(0.153, 24, 10, Math.PI * 1.14, Math.PI * 0.72, Math.PI * 0.38, Math.PI * 0.2).scale(1, 1.05, 1.12), mat.visor, 0, 0.84, 0.1);
  hide(loft([[-0.12, 0, 0.66, 0.2, 0.06], [0.06, 0, 0.67, 0.25, 0.09], [0.28, 0, 0.66, 0.22, 0.08]], 20, 3), mat.suit);
  const hoop = new THREE.CatmullRomCurve3([[-0.3, 0.74, 0.55], [-0.33, 0.98, 0.32], [-0.31, 1.06, 0], [-0.2, 1.06, -0.28], [0, 1.05, -0.4], [0.2, 1.06, -0.28], [0.31, 1.06, 0], [0.33, 0.98, 0.32], [0.3, 0.74, 0.55]].map((p) => new THREE.Vector3(...p)));
  add(new THREE.TubeGeometry(hoop, 40, 0.026, 10), mat.carbon); add(bar([0, 1.04, -0.4], [0, 0.66, -0.62], 0.02), mat.carbon);
}
