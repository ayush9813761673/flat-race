// The photographs of the ground: tarmac, grass, leaves, sand and paving. Each is fetched when a map needs it.
import * as THREE from 'three';
import { phone } from '../env.js';

const flat = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
/** Stands in until a photograph is here: no change of colour, no bumps. */
export const PLAIN = flat(128, 128, 128), EVEN = flat(128, 128, 255);
const loader = new THREE.TextureLoader(), known = {};
/** Puts a photograph and its bumps into two uniforms, once they have arrived. */
export function photograph(name, colour, bump) {
  colour.value = PLAIN; bump.value = EVEN;
  colour.wants = name;
  if (!name) return;
  known[name] ??= Promise.all([`${name}.webp`, `${name}_bump.webp`].map((file) => loader.loadAsync(`/assets/ground/${file}`).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = phone ? 4 : 12;
    return t;
  })));
  known[name].then(([a, b]) => { if (colour.wants === name) { colour.value = a; bump.value = b; } }).catch(() => { delete known[name]; });
}

let worn = null;
/** Cracks, bitumen and patches (tools/road/wear.py). Until it is here the road is new. */
const NEW = flat(0, 0, 128);
export function wearPic(wanted) {
  if (!wanted) return NEW;
  if (!worn) { worn = loader.load('/assets/ground/wear.webp'); worn.wrapS = worn.wrapT = THREE.RepeatWrapping; worn.flipY = false; worn.anisotropy = phone ? 4 : 12; }
  return worn;
}
