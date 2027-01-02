// The renderer, the scene, the camera and the lamps.
import * as THREE from 'three';
import { max, min, sqrt } from '../util/math.js';
import { phone } from '../env.js';

export const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });     // laptops with two graphics chips should use the strong one
const tells = renderer.getContext().getExtension('WEBGL_debug_renderer_info');
/** The name of the graphics chip, as far as the browser tells it. */
export const chip = renderer.getContext().getParameter(tells ? tells.UNMASKED_RENDERER_WEBGL : renderer.getContext().RENDERER) ?? '';
let finest = phone ? 1.25 : 1.5, most = Infinity;
const fit = () => min(devicePixelRatio, finest, sqrt(most * 1e6 / max(1, innerWidth * innerHeight)));
export let sharp = fit();                         // points drawn for each point of the page
/** At most `v` points for each point of the page, and at most `millions` of points in all, however large the window is. */
export function setSharp(v, millions = Infinity) { finest = v; most = millions; resize(); }
renderer.setPixelRatio(sharp);
renderer.localClippingEnabled = true;             // for doors that open, see cars/moves.js
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);
export const scene = new THREE.Scene();
scene.background = new THREE.Color('#8fc3ec');
export const camera = new THREE.PerspectiveCamera(50, 1, 0.2, 6000);

export const lamp = new THREE.DirectionalLight();   // the white lamp from above, or the low sun
export const soft = new THREE.HemisphereLight();    // the soft light from everywhere
scene.add(lamp, lamp.target, soft);
export const beams = [-0.6, 0.6].map((x) => Object.assign(new THREE.SpotLight('#ffe6bd', 0, 70, 0.36, 0.9, 0.6), { x }));   // our headlights
for (const b of beams) scene.add(b, b.target);
/** Where the sun of this map stands, see paintSky(). */
export const SUN = new THREE.Vector3(0, 1, 0);
export const NOON = new THREE.Vector3(0.25, 1, 0.35).normalize();

export const cam_ = { wide: 0 };                     // makes the camera set its lens again
export let composer = null;                         // everything after the 3D picture, see passes.js
export function setComposer(c) { composer = c; }
export function resize() {
  sharp = fit();
  renderer.setPixelRatio(sharp);
  renderer.setSize(innerWidth, innerHeight);
  composer?.setPixelRatio(sharp);
  composer?.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  cam_.wide = 0;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
export const light = { evening: false, shine: false, shadows: false };
