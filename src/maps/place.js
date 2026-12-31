// From a place on the course to a place in the world.
import * as THREE from 'three';
import { cos, sin } from '../util/math.js';
import { road, ground } from './course.js';

/** World position of (d, s), lifted up from the ground. */
export function place(d, s, up = 0, out = new THREE.Vector3()) {
  const r = road(s);
  return out.set(r.x + cos(r.a) * d, ground(d, s) + up, r.z + sin(r.a) * d);
}
