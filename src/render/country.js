// The country around the course: foothills, woods and mountains that stay where they are while you drive past.
// Near the road lies the ground strip (or the land of an open map); this begins where that ends.
import * as THREE from 'three';
import { clamp, fbm, floor, hypot, max, min, mix, noise, smooth } from '../util/math.js';
import { phone } from '../env.js';
import { FIELD, level, LOOP, M, road } from '../maps/course.js';
import { EDGE } from '../maps/festival.js';
import { sunUniform } from './sky.js';
import { SUN } from './renderer.js';
import { mat, matte } from './materials.js';
import { snowUniforms } from './groundShader.js';
import { seaTime } from './propMaterials.js';

/** How wide the country is, in metres, and how many squares it has to a side. */
export const WIDE = 7200;
const N = phone ? 128 : 256, CELL = WIDE / N, PARTS = 4, loader = new THREE.TextureLoader();
const picture = (file, repeat) => loader.loadAsync(`/assets/land/${file}.webp`).then((t) => { t.flipY = false; t.anisotropy = phone ? 2 : 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const GREY = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1), UPRIGHT = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1), LOW = new THREE.DataTexture(new Uint8Array([0, 0, 255, 255]), 1, 1);
for (const t of [GREY, UPRIGHT, LOW]) t.needsUpdate = true;

/** The mountains that tools/mountains.mjs grew, as numbers: metres, on 512 by 512 places. */
let grown = null, asked = null;
const fetchMountains = () => asked ??= Promise.all([picture('mountains'), picture('slopes')]).then(([shape, slopes]) => {
  const c = document.createElement('canvas'), n = c.width = c.height = shape.image.width, pen = c.getContext('2d', { willReadFrequently: true });
  pen.drawImage(shape.image, 0, 0);
  const px = pen.getImageData(0, 0, n, n).data, high = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) high[i] = (px[i * 4 + 1] / 255) ** 2 * 900;
  grown = { n, high, shape, slopes };
}).catch(() => { asked = null; });

const own = {
  uShape: { value: LOW }, uSlopes: { value: UPRIGHT }, uStonePic: { value: GREY }, uStoneBump: { value: UPRIGHT }, uSlopePic: { value: GREY }, uSlopeBump: { value: UPRIGHT },
  uStone: { value: new THREE.Color() }, uWood: { value: new THREE.Color() }, uWhite: { value: 0 }, uWhiteAt: { value: 9999 }, uMiddle: { value: new THREE.Vector2() }, uTurn: { value: new THREE.Vector2(1, 0) }, uHigh: { value: 1 }, uTable: { value: 0 }, uStoneSize: { value: 70 },
};
mat.country = matte('#ffffff');
mat.country.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, own, { uSun: sunUniform, uGrain: snowUniforms.uGrain, uSnow: snowUniforms.uSnow, uField: snowUniforms.uField, uFieldPic: snowUniforms.uFieldPic, uFieldSize: snowUniforms.uFieldSize, uSnowy: snowUniforms.uSnowy, uNoise: snowUniforms.uNoise, uBump: snowUniforms.uBump, uCover: snowUniforms.uCover, uTime: seaTime });
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 about; attribute vec2 lean; varying vec4 vAbout; varying vec2 vLean; varying vec3 vAt;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAbout = about; vLean = lean; vAt = position;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      uniform sampler2D uShape, uSlopes, uStonePic, uStoneBump, uSlopePic, uSlopeBump, uGrain, uFieldPic;
      uniform vec3 uStone, uWood, uSnow, uField, uSun; uniform vec2 uMiddle, uTurn; uniform float uWhite, uWhiteAt, uHigh, uTable, uStoneSize, uFieldSize, uSnowy, uNoise, uBump, uCover, uTime;
      varying vec4 vAbout; varying vec2 vLean; varying vec3 vAt;
      // about: how much of the mountains is here, how much wood, how much sun, how far from the road (1 is 1000 m).
      float shade_; vec3 slopeN; float stony, woody, snowed;
      vec3 sq(vec3 v) { return 4.0 * v * v; }`)
    .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      {
        vec2 p = (vAt.xz - uMiddle) / ${WIDE.toFixed(1)}, at = vec2(p.x * uTurn.x - p.y * uTurn.y, p.x * uTurn.y + p.y * uTurn.x) + 0.5;
        vec3 shape = texture2D(uShape, at).rgb; vec2 g = (texture2D(uSlopes, at).rg - 0.5) * 4.0;
        if (uTable > 0.0) { float q = shape.g * shape.g * 900.0 / 115.0, t = clamp((fract(q) - 0.5) / 0.4, 0.0, 1.0); g *= mix(1.0, 0.25 + 0.75 * 6.0 * t * (1.0 - t) / 0.4, uTable); }
        g = vec2(g.x * uTurn.x + g.y * uTurn.y, -g.x * uTurn.y + g.y * uTurn.x) * uHigh * vAbout.x + vLean;
        float n1 = texture2D(uGrain, vAt.xz / 23.0).b, n2 = texture2D(uGrain, vAt.zx / 190.0).b, n3 = texture2D(uGrain, vAt.xz / 900.0).b, far_ = length(vViewPosition);
        // Every slope has smaller ones on it.
        vec2 small = (texture2D(uGrain, vAt.xz / 160.0).rg - 0.5) * 1.1 + (texture2D(uGrain, vAt.zx / 47.0).gr - 0.5) * 0.7;
        g += small * (0.25 + min(length(g), 1.0)) * uBump * smoothstep(0.12, 0.35, vAbout.w);
        float steep = length(g);
        slopeN = normalize(vec3(-g.x, 1.0, -g.y));
        float rough_ = (n1 - 0.5) * 0.5 + (n2 - 0.5) * 0.6;
        stony = smoothstep(0.62, 0.98, steep + rough_ * 0.8 + uTable * 0.12); float mid = smoothstep(0.3, 0.62, steep + rough_ * 0.7) * (1.0 - stony);
        vec3 w = pow(abs(slopeN), vec3(3.0)); w /= w.x + w.y + w.z;
        vec3 s1 = texture2D(uStonePic, vAt.zy / uStoneSize).rgb * w.x + texture2D(uStonePic, vAt.xy / uStoneSize).rgb * w.z + texture2D(uStonePic, vAt.xz / uStoneSize).rgb * w.y;
        vec3 s2 = texture2D(uStonePic, vAt.zy / uStoneSize / 4.3 + 0.37).rgb * w.x + texture2D(uStonePic, vAt.xy / uStoneSize / 4.3 + 0.37).rgb * w.z + texture2D(uStonePic, vAt.xz / uStoneSize / 4.3).rgb * w.y;
        vec3 stone = uStone * mix(vec3(1.0), sq(s1) * mix(vec3(1.0), sq(s2), 0.7), uNoise) * (0.75 + 0.5 * n2);
        vec3 f1 = texture2D(uFieldPic, vAt.xz / uFieldSize).rgb, f2 = texture2D(uFieldPic, mat2(0.79, 0.61, -0.61, 0.79) * vAt.xz / (uFieldSize * 3.7)).rgb;
        vec3 field = mix(uSnow, uField, smoothstep(0.35, 0.65, n1 * 0.45 + n2 * 0.35 + n3 * 0.2)) * (0.8 + 0.4 * n2) * mix(vec3(1.0), sq(mix(f1, f2, 0.5)), uNoise * (1.0 - smoothstep(150.0, 600.0, far_)));
        vec3 rubble = mix(field, uStone, 0.45) * mix(vec3(1.0), sq(texture2D(uSlopePic, vAt.xz / 61.0).rgb), uNoise);
        // Streams are greener and darker.
        field *= 1.0 - 0.3 * smoothstep(0.45, 0.9, shape.r) * vAbout.x * (1.0 - uTable);
        vec3 c = mix(mix(field, rubble, mid), stone, stony);
        // Woods, as they look from far above: crowns with dark between them.
        float crowns = texture2D(uGrain, vAt.xz / 61.0).b * 0.55 + n1 * 0.45, patch_ = vAbout.y + (n2 - 0.5) * 0.7 + (n1 - 0.5) * 0.25;
        woody = smoothstep(0.42, 0.56, patch_) * (1.0 - stony * 0.9) * smoothstep(0.1, 0.3, vAbout.w + 0.06);
        c = mix(c, uWood * (0.35 + 1.25 * crowns * crowns) * (0.8 + 0.4 * n3), woody * 0.94);
        float lies = slopeN.y * 1.5 + (n1 - 0.5) * 0.5 + (n2 - 0.5) * 0.4;
        snowed = max(uWhite * smoothstep(-70.0, 90.0, vAt.y - uWhiteAt + (n2 - 0.5) * 170.0 + (n3 - 0.5) * 200.0) * smoothstep(0.86, 1.12, lies), max(uCover, uSnowy) * smoothstep(0.75, 1.0, lies) * (1.0 - 0.72 * woody * smoothstep(0.25, 0.5, crowns)));
        c = mix(c, mix(vec3(0.72, 0.80, 0.90), vec3(0.93, 0.95, 0.98), n1), snowed);
        shade_ = vAbout.z * mix(0.55 + 0.45 * shape.b, 1.0, 1.0 - vAbout.x);
        c *= mix(1.0, 0.45 + 0.6 * shape.b, vAbout.x);
        diffuseColor.rgb = c;
      }`)
    .replace('#include <normal_fragment_maps>', /* glsl */`{
        vec3 nW = slopeN, b = texture2D(uStoneBump, (abs(slopeN.x) > abs(slopeN.z) ? vAt.zy : vAt.xy) / uStoneSize).xyz * 2.0 - 1.0, e = texture2D(uSlopeBump, vAt.xz / 61.0).xyz * 2.0 - 1.0;
        vec3 side = normalize(vec3(-slopeN.z, 0.0, slopeN.x) + 1e-4);
        nW += (side * b.x + vec3(0.0, b.y, 0.0)) * stony * 1.3 * uBump * (1.0 - snowed * 0.7) + vec3(e.x, 0.0, -e.y) * (1.0 - stony) * (1.0 - woody) * 0.5 * uBump * (1.0 - snowed * 0.7);
        vec2 crown = texture2D(uGrain, vAt.xz / 61.0).rg - 0.5 + (texture2D(uGrain, vAt.xz / 23.0).rg - 0.5) * 0.8; nW.xz -= crown * woody * 1.3 * uBump;
        normal = normalize((viewMatrix * vec4(normalize(nW), 0.0)).xyz);
      }`)
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= shade_; reflectedLight.directSpecular *= shade_ * 0.4; reflectedLight.indirectSpecular *= 0.4;');
};

/** Rock that stands beside the road, in the same stone as the mountains. */
mat.cliff = matte('#ffffff', { vertexColors: true });
mat.cliff.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, { uStonePic: own.uStonePic, uStoneBump: own.uStoneBump, uStone: own.uStone, uNoise: snowUniforms.uNoise, uBump: snowUniforms.uBump, uGrain: snowUniforms.uGrain });
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = (instanceMatrix * vec4(position, 1.0)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uStonePic, uStoneBump, uGrain; uniform vec3 uStone; uniform float uNoise, uBump; varying vec3 vSpot;')
    .replace('#include <normal_fragment_maps>', /* glsl */`{
        vec3 nW = inverseTransformDirection(normal, viewMatrix), w = pow(abs(nW), vec3(4.0)); w /= w.x + w.y + w.z;
        vec3 a = vSpot / 15.0, s = texture2D(uStonePic, a.zy).rgb * w.x + texture2D(uStonePic, a.xy).rgb * w.z + texture2D(uStonePic, a.xz).rgb * w.y, b = texture2D(uStonePic, a.zy / 4.7 + 0.3).rgb * w.x + texture2D(uStonePic, a.xy / 4.7 + 0.3).rgb * w.z + vec3(0.5) * w.y;
        float dust = smoothstep(0.55, 0.8, nW.y) * 0.75, grain = texture2D(uGrain, vSpot.xz / 7.0).b;
        diffuseColor.rgb *= mix(uStone * mix(vec3(1.0), 4.0 * s * s * mix(vec3(1.0), 4.0 * b * b, 0.5), uNoise), uStone * vec3(1.25, 1.35, 1.4) * (0.75 + 0.5 * grain), dust);
        vec3 x = texture2D(uStoneBump, a.zy).xyz * 2.0 - 1.0, z = texture2D(uStoneBump, a.xy).xyz * 2.0 - 1.0;
        nW += (vec3(0.0, x.y, x.x) * w.x + vec3(z.x, z.y, 0.0) * w.z) * 1.4 * uBump * (1.0 - dust);
        normal = normalize((viewMatrix * vec4(normalize(nW), 0.0)).xyz);
      }`);
};
/** Metres from a place to the nearest road, for every corner of the net, and how high that road is. */
function measure(cx, cz) {
  const n = N + 1, away = new Float32Array(n * n).fill(1e9), low = new Float32Array(n * n);
  if (M.open) { for (let j = 0, i = 0; j < n; j++) for (let k = 0; k < n; k++, i++) away[i] = max(Math.abs(cx + k * CELL - WIDE / 2), Math.abs(cz + j * CELL - WIDE / 2)) - EDGE + FIELD; return { away, low }; }
  for (let s = 0; s < LOOP; s += 15) {
    const r = road(s);
    for (let j = 0, i = 0; j < n; j++) { const dz = (cz + j * CELL - WIDE / 2 - r.z) ** 2; for (let k = 0; k < n; k++, i++) { const d = (cx + k * CELL - WIDE / 2 - r.x) ** 2 + dz; if (d < away[i]) away[i] = d; } }
  }
  for (let i = 0; i < n * n; i++) away[i] = Math.sqrt(away[i]);
  return { away, low };
}
/** What tells one place of the country from another, for the trees on it. */
export const country = { group: new THREE.Group(), high: null, wood: null, away: null, middle: [0, 0], at: null };
/** Height of the country, between the corners of its net. */
export function countryAt(x, z, what = country.high) {
  const u = clamp((x - country.middle[0] + WIDE / 2) / CELL, 0, N - 0.001), v = clamp((z - country.middle[1] + WIDE / 2) / CELL, 0, N - 0.001), k = floor(u), j = floor(v), p = u - k, q = v - j, i = j * (N + 1) + k;
  return (what[i] * (1 - p) + what[i + 1] * p) * (1 - q) + (what[i + N + 1] * (1 - p) + what[i + N + 2] * p) * q;
}
let build = 0;
/** Lays the country of this map. The mountains come when their picture has arrived; `then` runs each time it changes. */
export function layCountry(then) {
  const now = ++build, L = M.land;
  clearCountry();
  if (!L) return;
  own.uStone.value.set(L.stone ?? M.stone); own.uWood.value.set(L.wood); own.uWhite.value = L.white ? 1 : 0; own.uWhiteAt.value = L.white ?? 9999; own.uHigh.value = L.high; own.uTable.value = L.table ?? 0; own.uStoneSize.value = L.table ? 95 : 70;
  const t = (L.turn ?? 0) * Math.PI / 2; own.uTurn.value.set(Math.round(Math.cos(t)), Math.round(Math.sin(t)));
  for (const [file, a, b] of [[L.table ? 'strata' : 'stone', own.uStonePic, own.uStoneBump], ['slope', own.uSlopePic, own.uSlopeBump]]) {
    a.wants = file;
    Promise.all([kept[file] ??= picture(file, true), kept[`${file}_bump`] ??= picture(`${file}_bump`, true)]).then(([p, q]) => { if (a.wants === file) { a.value = p; b.value = q; } }).catch(() => { delete kept[file]; delete kept[`${file}_bump`]; });
  }
  raise(); then?.();
  if (!grown) fetchMountains().then(() => { if (now === build && grown) { raise(); then?.(); } });
}
const kept = {};
export function clearCountry() { for (const m of country.group.children) m.geometry.dispose(); country.group.clear(); country.high = null; }
function raise() {
  for (const m of country.group.children) m.geometry.dispose();
  country.group.clear();
  const L = M.land, n = N + 1;
  let cx = 0, cz = 0;
  if (!M.open) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let s = 0; s < LOOP; s += 20) { const r = road(s); x0 = min(x0, r.x); x1 = max(x1, r.x); z0 = min(z0, r.z); z1 = max(z1, r.z); } cx = (x0 + x1) / 2; cz = (z0 + z1) / 2; }
  country.middle = [cx, cz]; own.uMiddle.value.set(cx, cz);
  if (grown) { own.uShape.value = grown.shape; own.uSlopes.value = grown.slopes; }
  const { away } = country.away?.for === M ? { away: country.away } : measure(cx, cz); away.for = M; country.away = away;
  const high = new Float32Array(n * n), lift = new Float32Array(n * n), base = new Float32Array(n * n), wood = country.wood = new Float32Array(n * n), { x: co, y: si } = own.uTurn.value;
  country.high = high;
  const mountain = (x, z) => {
    if (!grown) return 0;
    const u0 = (x - cx) / WIDE, v0 = (z - cz) / WIDE, m = grown.n, u = clamp((u0 * co - v0 * si + 0.5) * m - 0.5, 0, m - 1.001), v = clamp((u0 * si + v0 * co + 0.5) * m - 0.5, 0, m - 1.001), k = u | 0, j = v | 0, p = u - k, q = v - j, i = j * m + k, H = grown.high;
    const h = (H[i] * (1 - p) + H[i + 1] * p) * (1 - q) + (H[i + m] * (1 - p) + H[i + m + 1] * p) * q;
    if (!L.table) return h;
    const a = h / 115, f = a - floor(a), t = clamp((f - 0.5) / 0.4, 0, 1); return mix(h, (0.25 * a + 0.75 * (floor(a) + t * t * (3 - 2 * t))) * 115, L.table);
  };
  for (let j = 0, i = 0; j < n; j++) for (let k = 0; k < n; k++, i++) {
    const x = cx + k * CELL - WIDE / 2, z = cz + j * CELL - WIDE / 2, d = away[i];
    lift[i] = M.sea ? smooth(600, 1300, d) : smooth(190, 620, d);
    base[i] = M.sea ? -60 : M.open ? -3.3 : level(x, z);
    base[i] += M.sea ? 0 : smooth(170, 620, d) * (L.roll ?? 40) * fbm(x / 420 + 11, z / 420 + 11);
    high[i] = base[i] + lift[i] * L.high * mountain(x, z);
    if (d < 125) high[i] = min(high[i], 0) - 40 * smooth(135, 90, d) - 4;     // below the strip
  }
  // The sun of this map, and where a mountain stands in front of it.
  const sunny = new Float32Array(n * n), flat = hypot(SUN.x, SUN.z) || 1e-3, ux = SUN.x / flat / CELL, uz = SUN.z / flat / CELL, climb = SUN.y / flat;
  for (let j = 0, i = 0; j < n; j++) for (let k = 0; k < n; k++, i++) {
    let open = 1;
    for (let s = CELL * 1.3; s < 2600; s *= 1.22) { const a = k + ux * s, b = j + uz * s; if (a < 0 || b < 0 || a >= N || b >= N) break; const p = a | 0, q = b | 0, u = a - p, v = b - q, o = q * n + p, h = (high[o] * (1 - u) + high[o + 1] * u) * (1 - v) + (high[o + n] * (1 - u) + high[o + n + 1] * u) * v; open = min(open, 1 - (h - high[i] - climb * s) / (s * 0.05 + 6)); if (open <= 0) break; }
    sunny[i] = clamp(open, 0, 1);
  }
  for (let j = 0, i = 0; j < n; j++) for (let k = 0; k < n; k++, i++) {
    const x = cx + k * CELL - WIDE / 2, z = cz + j * CELL - WIDE / 2, h = high[i], a = high[i - (k > 0)], b = high[i + (k < N)], c = high[i - (j > 0 ? n : 0)], e = high[i + (j < N ? n : 0)], steep = hypot(b - a, e - c) / 2 / CELL;
    wood[i] = L.woods ? clamp(L.woods + 1.5 * (fbm(x / 520 + 30, z / 520 + 30) - 0.5), 0, 1) * smooth((L.treeline ?? 400) + 60, (L.treeline ?? 400) - 60, h + 120 * (noise(x / 130, z / 130) - 0.5)) * smooth(1.1, 0.7, steep) * (M.sea ? smooth(0, 6, h) : 1) : 0;
  }
  const S = N / PARTS, idx = new Uint16Array(S * S * 6);
  for (let j = 0, o = 0; j < S; j++) for (let k = 0; k < S; k++) { const a = j * (S + 1) + k, b = a + S + 1; if ((j + k) % 2) idx.set([a, b, a + 1, a + 1, b, b + 1], o); else idx.set([a, b, b + 1, a, b + 1, a + 1], o); o += 6; }
  const index = new THREE.BufferAttribute(idx, 1);
  for (let pj = 0; pj < PARTS; pj++) for (let pk = 0; pk < PARTS; pk++) {
    const count = (S + 1) ** 2, pos = new Float32Array(count * 3), nor = new Int8Array(count * 4), about = new Float32Array(count * 4), lean = new Float32Array(count * 2);
    for (let j = 0, o = 0; j <= S; j++) for (let k = 0; k <= S; k++, o++) {
      const J = pj * S + j, K = pk * S + k, i = J * n + K, l = base[i - (K > 0)], r = base[i + (K < N)], u = base[i - (J > 0 ? n : 0)], d = base[i + (J < N ? n : 0)];
      pos[o * 3] = cx + K * CELL - WIDE / 2; pos[o * 3 + 1] = high[i]; pos[o * 3 + 2] = cz + J * CELL - WIDE / 2; nor[o * 4 + 1] = 127;
      about[o * 4] = lift[i]; about[o * 4 + 1] = wood[i]; about[o * 4 + 2] = sunny[i]; about[o * 4 + 3] = away[i] / 1000;
      lean[o * 2] = (r - l) / 2 / CELL; lean[o * 2 + 1] = (d - u) / 2 / CELL;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('about', new THREE.BufferAttribute(about, 4)); g.setAttribute('lean', new THREE.BufferAttribute(lean, 2));
    g.setIndex(index); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat.country); mesh.receiveShadow = false; country.group.add(mesh);
  }
}
