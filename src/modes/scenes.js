// Two short scenes: the camera goes round your car before the start, and after the finish with confetti for the first three.
import * as THREE from 'three';
import { cos, max, mix, PI, sin, smooth } from '../util/math.js';
import { race, settings } from '../state.js';
import { ground, road } from '../maps/course.js';
import { me, racers } from '../cars/cars.js';
import { camera, scene } from '../render/renderer.js';
import { mode } from './index.js';

const END = 0.7;                             // seconds before the start from when on you look over your car again
export const scenes = { end: 0, won: false };
/** Is the camera on its way round the car before the start? */
export const introOn = () => settings.scenes && race.state === 'count' && race.count > END && !mode().free;
export const finaleOn = () => settings.scenes && race.state === 'done' && scenes.end > 0;
/** From low in front of the car, along its side, to where the camera stands in the race. `back` and `up` say where that is. */
export function introCamera(back, up) {
  const k = smooth(3, END, race.count), p = me.root.position, a = road(me.s).a + me.psi + mix(0.5, PI, k), away = mix(4.2, back, k), c = camera.position;
  c.set(p.x + sin(a) * away, 0, p.z - cos(a) * away);
  c.y = max(p.y + mix(0.55, up, smooth(0.35, 1, k)), ground(me.d, me.s) + 0.4);
  camera.lookAt(p.x + sin(a + PI) * 7 * k, p.y + mix(0.6, 0.9, k), p.z - cos(a + PI) * 7 * k);
  return mix(38, 48, k);
}
/** Slowly round the car, near the ground. */
export function finaleCamera() {
  const p = me.root.position, a = road(me.s).a + 2.5 + scenes.time * 0.35, away = 6.6, c = camera.position;
  c.set(p.x + sin(a) * away, max(p.y + 1.25, ground(me.d, me.s) + 0.5), p.z - cos(a) * away);
  camera.lookAt(p.x, p.y + 0.6, p.z);
  return 42;
}
/** At the finish: how good was it? */
export function finale(place) {
  Object.assign(scenes, { end: 30, time: 0, won: place === 1 && racers().length > 1 });
  if (settings.scenes && place <= 3 && racers().length > 1) throwConfetti();
}
/** The game runs slower for a moment after the finish, when nobody waits for you. */
export const slowed = () => finaleOn() && scenes.time < 1.3 ? 0.35 : 1;
/** What the winner's car does: it stops, then goes round in small circles with smoking tires. The turning is a show and helped along. */
export function spinInput(dt) {
  if (!scenes.won || !finaleOn() || scenes.time > 9) return null;
  const b = me.sim;
  if (!b) return null;
  if (!scenes.spin && b.speed > 5) return { gas: 0, brake: 0.9, hand: 0, steer: 0 };
  if (!scenes.spin) { scenes.spin = true; scenes.at = [b.x, b.z]; }
  const k = 1 - Math.exp(-4 * dt), fast = scenes.time > 8 ? 0 : 2.7;
  if (b.Y[1] > 0.9 && b.air < 0.1) {
    b.wy += (-fast - b.wy) * k;
    // Round a point beside the car, and never far from where it began.
    b.vx += (-b.Z[0] * 3.4 * (fast > 0) + (scenes.at[0] - b.x) * 0.5 - b.vx) * k; b.vz += (-b.Z[2] * 3.4 * (fast > 0) + (scenes.at[1] - b.z) * 0.5 - b.vz) * k;
  }
  return { gas: fast ? 0.8 : 0, brake: fast ? 0 : 1, hand: 0, steer: 1 };
}

const N = 260, paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.075), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: '#ffffff', fog: false }), N), bits = [];
paper.frustumCulled = false; paper.visible = false; scene.add(paper);
function throwConfetti() {
  const p = me.root.position, c = new THREE.Color();
  bits.length = 0; bits.x = p.x; bits.z = p.z;
  for (let i = 0; i < N; i++) {
    const a = Math.random() * 6.28, out = Math.random();
    bits.push({ x: cos(a) * 2, y: p.y + 1.2, z: sin(a) * 2, vx: cos(a) * out * 6, vy: 7 + Math.random() * 9, vz: sin(a) * out * 6, spin: Math.random() * 9, turn: Math.random() * 6 });
    paper.setColorAt(i, c.set(['#d8382b', '#f0b323', '#2fb3a8', '#5cb3e6', '#e0508f', '#ffffff'][i % 6]));
  }
  paper.instanceColor.needsUpdate = true; paper.visible = true;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
/** Once for every picture. */
export function playScenes(dt) {
  if (race.state !== 'done') { if (scenes.end) { scenes.end = 0; scenes.spin = scenes.won = false; paper.visible = false; } return; }
  scenes.end = max(0, scenes.end - dt); scenes.time += dt;
  if (!paper.visible) return;
  if (scenes.time > 9) { paper.visible = false; return; }
  // The cloud stays with the car while it flies.
  const at = me.root.position, low = at.y + 0.02, near = scenes.time < 4 ? 1 - Math.exp(-9 * dt) : 0;
  bits.x += (at.x - bits.x) * near; bits.z += (at.z - bits.z) * near;
  bits.forEach((b, i) => {
    const slow = Math.exp(-1.7 * dt);
    b.vx *= slow; b.vz *= slow; b.vy = (b.vy + 1.6) * slow - 1.6 - 2.2 * dt;
    if (b.y > low) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.turn += b.spin * dt; }
    paper.setMatrixAt(i, _m.compose(_p.set(bits.x + b.x, b.y, bits.z + b.z), _q.setFromEuler(_e.set(b.turn, b.turn * 0.7 + i, 0)), _s));
  });
  paper.instanceMatrix.needsUpdate = true;
}
