// The people beside the road: real bodies in clothes with folds (see tools/people). Every one has three shapes for near, middle and far, and three poses: they wait, they cheer, and they look after the cars.
import * as THREE from 'three';
import { phone } from '../env.js';
import { cheer, seaTime } from './propMaterials.js';

/** How quickly each one moves, how high they jump, and whether their third pose is for waiting (1) or for cheering (0). */
const WAYS = { ben: [9, 0.22, 1], aya: [17, 0.03, 1], kofi: [7, 0.1, 1], ama: [8.5, 0.2, 1], sepp: [7.5, 0.05, 0], mia: [9, 0.12, 0], raj: [8, 0.14, 0], lena: [7, 0.07, 0] };
export const CHEER = ['ben', 'ama', 'kofi', 'aya'], CALM = ['aya', 'sepp', 'mia', 'raj', 'lena'];
/** Who comes when there is snow: nobody in shorts or short sleeves. */
export const WARM = ['kofi', 'lena', 'mia', 'sepp', 'kofi'];
export const LODS = ['near', 'mid', 'far'];

const WHO = 'float who = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);';
/** What the people see: the cars (place and speed, x and z), and how excited everybody is whatever they see. */
export const sight = { cars: { value: Array.from({ length: 4 }, () => new THREE.Vector4(1e4, 1e4, 0, 0)) }, joy: { value: 0 }, wave: { value: 0 } };
// Everyone follows the nearest car with head and shoulders, and cheers from a moment before it comes until a moment after it has gone.
const MOVE = /* glsl */`
      vec3 moved; float turned = 0.0;
      {
        ${WHO}
        vec3 at = instanceMatrix[3].xyz; float luck = fract(who * 7.3), joy = uJoy * step(0.06, who), best = 1e5; vec2 seen = vec2(0.0, 1.0);
        for (int i = 0; i < 4; i++) {
          vec2 to = uRacers[i].xy - at.xz, v = uRacers[i].zw; float fast = length(v), near = length(to);
          float t = clamp(-dot(to, v) / max(dot(v, v), 1.0), -1.6 - 1.4 * who, 1.1 + 0.9 * luck);
          joy = max(joy, smoothstep(44.0 + 22.0 * luck, 12.0 + 12.0 * who, length(to + v * t)) * smoothstep(2.0, 14.0, fast));
          near -= fast * 0.3; if (near < best) { best = near; seen = to; }
        }
        joy = max(joy, smoothstep(0.90, 0.95, sin(uTime * (0.23 + 0.2 * luck) + who * 90.0)) * step(0.5, luck) * 0.8);                 // now and then somebody cheers anyway
        joy = max(joy, smoothstep(0.90, 0.99, cos((at.x + at.z) * 0.035 - uTime * 1.3)) * uWave);                                          // a wave runs along the stands
        joy *= uCheer;
        float beat = uTime * uWay.x * (0.85 + 0.3 * who) + who * 60.0, k = 0.5 - 0.5 * cos(beat), slow = 0.5 - 0.5 * cos(uTime * (0.5 + 0.5 * who) + who * 60.0);
        vec3 wait = uWay.z > 0.5 ? mix(third, other, 0.05 * slow) : mix(position, other, slow), up_ = uWay.z > 0.5 ? mix(position, other, k) : mix(third, position, 0.16 * k);
        moved = mix(wait, up_, smoothstep(0.1, 0.9, joy)) * ${(32767 / 12000).toFixed(6)};
        moved.y += joy * uWay.y * max(0.0, -cos(beat)) * step(0.25, luck);
        vec2 to = vec2(dot(seen, instanceMatrix[0].xz), dot(seen, instanceMatrix[2].xz)); float a = atan(to.x, -to.y + 1e-4);
        turned = clamp(a, -1.25, 1.25) * (1.0 - smoothstep(1.9, 2.6, abs(a))) * smoothstep(95.0, 50.0, best) * (0.75 + 0.25 * luck);
        turned *= 0.62 * smoothstep(0.75, 1.25, moved.y) + 0.38 * smoothstep(1.4, 1.52, moved.y) * smoothstep(0.26, 0.15, length(moved.xz));
        float c = cos(turned), s = sin(turned); moved.xz = vec2(moved.x * c - moved.z * s, moved.x * s + moved.z * c);
      }`;
// White shirts in the picture take the colour of each person. Trousers, skin and hair get their own tones.
const DYE = /* glsl */`{
        ${WHO}
        float a = fract(who * 37.17), b = fract(who * 71.93), c = fract(who * 17.31);
        float grey = dot(instanceColor, vec3(0.3, 0.6, 0.1));
        vec3 shirt = (a < 0.3 ? mix(vec3(0.03, 0.035, 0.05), vec3(0.72, 0.7, 0.66), step(0.5, b)) : mix(vec3(grey), instanceColor, 0.5 + 0.25 * c)) * (0.62 + 0.3 * b);
        vec3 legs = (a < 0.4 ? vec3(0.045, 0.075, 0.16) : a < 0.6 ? vec3(0.025, 0.026, 0.03) : a < 0.75 ? vec3(0.34, 0.26, 0.16) : a < 0.88 ? vec3(0.13, 0.13, 0.12) : vec3(0.16, 0.24, 0.38)) * (0.75 + 0.5 * c);
        vColor = vec4(mix(mix(mix(mix(vec3(1.0), shirt / 0.62, kind.x), legs / 0.5, kind.y), vec3(0.86 + 0.24 * b), kind.z), vec3(0.6 + 1.1 * c * c), kind.w), 1.0);
        vCut = vec4(position.xy * ${(32767 / 12000).toFixed(6)}, kind.x, who);
      }`;
// Stripes, a print on the chest, or plain.
const PRINT = /* glsl */`
        if (vCut.z > 0.5) {
          float sort = fract(vCut.w * 211.7), dark = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)) > 0.25 ? 0.4 : 2.0, soft = max(fwidth(vCut.y), 1e-4);
          if (sort < 0.16) { float s = abs(fract(vCut.y / 0.07) - 0.5) * 0.07; diffuseColor.rgb *= mix(1.0, dark, smoothstep(0.0175 + soft, 0.0175 - soft, s) * smoothstep(0.07, 0.02, soft)); }
        }`;

const loader = new THREE.TextureLoader();
const picture = (file, colour) => loader.loadAsync(`/assets/people/${file}.webp`).then((t) => { t.flipY = false; t.anisotropy = phone ? 2 : 4; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; });

function shapes(data) {
  const size = new DataView(data).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))), base = 4 + size, out = {};
  for (const [name, h] of Object.entries(head.shapes)) {
    const g = out[name] = new THREE.BufferGeometry(), put = (key, Kind, n, as = key) => g.setAttribute(as, new THREE.BufferAttribute(new Kind(data, base + h[key], h.points * n), n, true));
    put('position', Int16Array, 4); put('other', Int16Array, 4); put('third', Int16Array, 4); put('normal', Int8Array, 4); put('uv', Uint16Array, 2); put('kind', Uint8Array, 4);
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(data, base + h.index, h.corners), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2);
  }
  return out;
}

function looks(name, map, normalMap) {
  const way = { value: new THREE.Vector3(...WAYS[name]) }, uniforms = (sh) => Object.assign(sh.uniforms, { uTime: seaTime, uCheer: cheer, uWay: way, uRacers: sight.cars, uJoy: sight.joy, uWave: sight.wave });
  const head = '#include <common>\nuniform float uTime, uCheer, uJoy, uWave; uniform vec3 uWay; uniform vec4 uRacers[4]; attribute vec3 other, third;';
  const material = new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.82, metalness: 0 });
  material.onBeforeCompile = (sh) => {
    uniforms(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `${head} attribute vec4 kind; varying vec4 vCut;`).replace('#include <color_vertex>', DYE).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${MOVE}\n      { float c = cos(turned), s = sin(turned); objectNormal.xz = vec2(objectNormal.x * c - objectNormal.z * s, objectNormal.x * s + objectNormal.z * c); }`).replace('#include <begin_vertex>', 'vec3 transformed = moved;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vCut;').replace('#include <color_fragment>', `#include <color_fragment>${PRINT}`);
  };
  material.customProgramCacheKey = () => 'people';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => { uniforms(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', head).replace('#include <begin_vertex>', `${MOVE}\n      vec3 transformed = moved;`); };
  depth.customProgramCacheKey = () => 'people depth';
  return { material, depth };
}

let asked;
/** Everybody's shapes and materials: { ben: { near, mid, far, material, depth }, … }. */
export const fetchPeople = () => asked ??= Promise.all([fetch('/assets/people/people.bin').then((r) => { if (!r.ok) throw new Error('people'); return r.arrayBuffer(); }), picture('people', true), picture('people_bump')]).then(([data, map, bump]) => {
  const all = shapes(data);
  return Object.fromEntries(Object.keys(WAYS).map((n) => [n, { near: all[`${n} near`], mid: all[`${n} mid`], far: all[`${n} far`], ...looks(n, map, bump) }]));
}).catch((e) => { asked = null; throw e; });
