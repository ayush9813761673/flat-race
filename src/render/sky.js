// The sky of each map, and the haze that takes its colour from it.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { PI, sin, cos, max, exp, mix, min, floor } from '../util/math.js';
import { phone } from '../env.js';
import { M } from '../maps/course.js';
import { SUN, scene, renderer } from './renderer.js';

// The skies are photographs from Poly Haven (CC0). Until one has arrived, or without a connection to it, a painted one stands in.
const skyPhoto = (name) => { const k = phone ? '1k' : '2k'; return `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/${k}/${name}_${k}.hdr`; };
export const SUN_GLSL = 'uniform vec3 uSun;';
export const sunUniform = { value: SUN };
const paint = { uSun: sunUniform, uLow: { value: new THREE.Vector3() }, uWarm: { value: new THREE.Vector3() }, uHigh: { value: new THREE.Vector3() } };
export const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: paint,
  vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`${SUN_GLSL}
    uniform vec3 uLow, uWarm, uHigh; varying vec3 vDir;
    void main() {
      vec3 v = normalize(vDir);
      float sun = max(dot(v, uSun), 0.0), side = pow(max(dot(normalize(v.xz + 1e-5), normalize(uSun.xz)), 0.0), 3.0);
      vec3 c = mix(mix(uLow, uWarm, side * 0.8), uHigh, 1.0 - exp(-max(v.y, 0.0) * 3.6));
      c += uWarm * (pow(sun, 90.0) * 0.7 + pow(sun, 9.0) * 0.18 + 9.0 * smoothstep(0.99965, 0.9999, sun));
      gl_FragColor = vec4(c, 1.0);
    }`,
}));
sky.renderOrder = -1;

// The haze takes the colour of the sky just above the horizon, in 16 directions. Every material shares this list.
const haze = new Float32Array(48).fill(0.5);
THREE.ShaderLib.physical.uniforms.uHaze = { value: haze };
THREE.ShaderChunk.fog_pars_fragment += /* glsl */`
  #ifdef USE_FOG
    uniform vec3 uHaze[16];
    vec3 hazeColor(vec3 v) {
      float a = fract(atan(v.x, -v.z) / 6.2831853) * 16.0; int i = int(a) % 16;
      return mix(uHaze[i], uHaze[(i + 1) % 16], fract(a));
    }
  #endif`;
THREE.ShaderChunk.fog_fragment = /* glsl */`
  #ifdef USE_FOG
    gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeColor((vec4(-vViewPosition, 0.0) * viewMatrix).xyz), 1.0 - exp(-vFogDepth * fogDensity));
  #endif`;
scene.fog = new THREE.FogExp2('#ffffff', 0);

/** Fills the haze from a function that gives the light from a direction: angle to the right of the start, and height. */
function mixHaze(light, k) {
  for (let i = 0; i < 16; i++) {
    const sum = [0, 0, 0];
    for (let j = -2; j <= 2; j++) for (const up of [0.01, 0.04, 0.08]) light((i + j / 5) / 16 * 2 * PI, up).forEach((v, c) => { sum[c] += v / 15; });
    haze.set(sum.map((v) => v * k), i * 3);
  }
}
const pmrem = new THREE.PMREMGenerator(renderer);
/** The skies: a painted day, this map's painted sky and, once it is here, its photograph. */
export const skies = { photo: null, photos: {}, arrived: null };      // light.js wants to know when a photograph arrives
const dome = new THREE.Scene(), ball = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 12));
dome.add(ball);
ball.material = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: sky.material.vertexShader, fragmentShader: 'varying vec3 vDir; void main() { gl_FragColor = vec4(mix(vec3(0.95, 0.98, 1.0), vec3(0.18, 0.42, 0.85), smoothstep(0.0, 0.7, normalize(vDir).y)), 1.0); }' });
skies.day = { light: pmrem.fromScene(dome, 0, 0.1, 100).texture, lightPower: 0.45 };
const keyOf = (m) => JSON.stringify([m.sky.photo, m.sky.side, m.sky.view, m.sky.light, m.sky.near, !!m.night]);
/** Turns the sun and paints the sky for the map we are on. */
export function paintSky() {
  const { side, up, paint: [low, warm, high] } = M.sky, a = side * PI / 180, b = up * PI / 180;
  SUN.set(sin(a) * cos(b), sin(b), -cos(a) * cos(b));
  paint.uLow.value.fromArray(low); paint.uWarm.value.fromArray(warm); paint.uHigh.value.fromArray(high);
  skies.evening?.map.dispose();
  ball.material = sky.material;
  const map = pmrem.fromScene(dome, 0, 0.1, 100), v = new THREE.Vector3();
  skies.evening = { map, light: map.texture, lightPower: M.id === 'winter' ? 0.55 : 0.75, haze() {
    mixHaze((x, y) => {
      const near = max(0, cos(x - a)) ** 3 * 0.8, t = 1 - exp(-y * 3.6), glow = max(0, v.set(sin(x) * cos(y), sin(y), -cos(x) * cos(y)).dot(SUN)) ** 9 * 0.18;
      return low.map((l, c) => mix(mix(l, warm[c], near), high[c], t) + warm[c] * glow);
    }, 1);
  } };
  const key = keyOf(M);
  skies.photo = skies.photos[key] ?? null;
  if (skies.photo) { delete skies.photos[key]; skies.photos[key] = skies.photo; }           // the last one used goes to the end
  for (const k of Object.keys(skies.photos).slice(0, -4)) if (skies.photos[k]) { skies.photos[k].map.dispose(); skies.photos[k].target.dispose(); delete skies.photos[k]; }
  if (!skies.photo && M.sky.photo) loadSky(M).catch(() => {});            // without the photograph the painted sky stays
}
/** Fetches a photograph, finds the sun in it, turns it to where our sun stands and measures how bright it is. */
async function loadSky(m) {
  const key = keyOf(m);
  if (skies.photos[key] === null) return;                  // already on its way
  skies.photos[key] = null;
  let map;
  try { map = await new HDRLoader().loadAsync(skyPhoto(m.sky.photo)); } catch (e) { delete skies.photos[key]; throw e; }
  const { data, width: w, height: h } = map.image, half = THREE.DataUtils.fromHalfFloat, toward = m.sky.side * PI / 180;
  let best = 0, sunAt = 0, sum = 0, weight = 0;
  for (let y = 0; y < h / 2; y += 2) {                     // the upper half; the first row looks straight up
    const up = PI / 2 - (y + 0.5) / h * PI, k = cos(up) * sin(up);
    for (let x = 0; x < w; x += 2) {
      const i = (y * w + x) * 4, l = half(data[i]) * 0.21 + half(data[i + 1]) * 0.72 + half(data[i + 2]) * 0.07;
      if (l > best) { best = l; sunAt = x; }
      sum += min(l, 20) * k; weight += k;
    }
  }
  const bright = sum / weight, top = THREE.DataUtils.toHalfFloat(min(bright * 7, 60000));
  for (let i = 0; i < data.length; i++) if ((i & 3) < 3 && data[i] > top) data[i] = top;     // the lamp is the sun, not one white point
  map.mapping = THREE.EquirectangularReflectionMapping;
  map.needsUpdate = true;
  const angle = (x) => ((x + 0.5) / w) * 2 * PI + PI / 2 - PI;       // from the start's direction to the right
  const turn = angle(sunAt) - toward;
  // The colours of the horizon are read now, so the big picture need not stay in memory twice.
  const rim = [0.01, 0.04, 0.08].map((up) => { const y = floor((0.5 - up / PI) * h); return Float32Array.from({ length: w * 3 }, (_, i) => min(half(data[(y * w + floor(i / 3)) * 4 + i % 3]), bright * 2.6)); });
  const target = pmrem.fromEquirectangular(map);
  skies.photos[key] = { map, target, turn, power: m.sky.view / bright, light: target.texture, lightPower: m.sky.light / bright, haze() {
    mixHaze((a, up) => {
      const x = floor((((a + turn + PI / 2) / (2 * PI)) % 1 + 1) % 1 * w), row = rim[up < 0.02 ? 0 : up < 0.05 ? 1 : 2], sunny = max(0, cos(a - toward)) ** 4;
      return m.sky.near.map((warm, c) => row[x * 3 + c] * mix(1, warm, sunny) + (m.night ? [0.16, 0.10, 0.24][c] * bright / m.sky.view * (m.id === 'city' ? 0.35 : 0.05) : 0));   // over a city the sky glows
    }, m.sky.view / bright);
  } };
  if (m === M) { skies.photo = skies.photos[key]; skies.arrived?.(); }
}
