// How the ground looks: snow, tarmac, lines, kerbs, ice and puddles.
import * as THREE from 'three';
import { BANK, gravel, LOOP, lakeAt, icy, M, ROAD } from '../maps/course.js';
import { sunUniform, SUN_GLSL } from './sky.js';
import { mat } from './materials.js';
import { cuts, HALF } from '../maps/tricks.js';
import { seaTime } from './propMaterials.js';
import { icePic, ICE_W, grainPic, snowPic, roadPic } from './textures.js';
import { PLAIN, EVEN, photograph, wearPic } from './ground.js';
import { laneW, laneLen, marks, LANES, SQUARE, SHOWN } from './marks.js';

/** Hands the look of this map's ground to its shader. */
export function dressGround() {
  const w = 128, h = 2048, px = icePic.image.data;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const d = ((x + 0.5) / w - 0.5) * ICE_W, s = (y + 0.5) / h * (M.open ? 5000 : LOOP); px[2 * i + 1] = gravel(s) * 255; px[2 * i] = lakeAt(d, s) < 1.02 ? 0 : icy(d, s) * 255; }
  icePic.needsUpdate = true;
  const u = snowUniforms;
  u.uSnow.value.set(M.field[0]); u.uField.value.set(M.field[1]); u.uPacked.value.set(M.tar); u.uBeach.value.set(M.beach ?? M.field[1]);
  u.uSnowy.value = +!!M.snow; u.uRoad.value = ROAD; u.uLoop.value = M.open ? 5000 : LOOP; u.uOpen.value = +!!M.open; u.uLaneW.value = laneW(); u.uLaneLen.value = laneLen(); u.uFinish.value = M.finish ?? 0; u.uPaved.value = +!!M.paved;
  photograph(M.bare ? 'earth' : null, u.uSoilPic, u.uSoilBump); u.uBare.value = M.bare ?? 0; u.uSoil.value.set(M.soil ?? M.earth ?? '#777777');
  u.uLoose.value = +!!(M.loose || M.open); u.uEarth.value.set(M.earth ?? '#777777');
  // The snow's worn road and the gravel share a place: no map has both.
  u.uRoadPic.wants = null; u.uRoadPic.value = roadPic;
  if (M.loose || M.open) photograph('gravel', u.uRoadPic, {});
  u.uCut.value.forEach((v, i) => { const c = cuts[i]; v.set(c?.x ?? 0, c?.z ?? 0, c ? c.fx * c.long : 0, c ? c.fz * c.long : 0); }); u.uCuts.value = cuts.length;
  u.uRipple.value = M.ripple;
  u.uRough.value.set(...M.rough); u.uKerb.value = +!!M.kerbs; u.uSea.value = +!!M.sea; u.uWalk.value = M.id === 'city' ? M.wall + 1 : 99;
  u.uRain.value = +(M.fall === 'rain'); u.uCover.value = M.cover ?? 0;
  photograph(M.snow ? null : 'tar', u.uTarPic, u.uTarBump);
  u.uWear.value.set(...M.snow ? [0, 0, 0] : M.wear ?? [0.6, 0.6, 0.6]); u.uWearPic.value = wearPic(!M.snow); u.uVerge.value.set(M.verge ?? M.earth ?? '#857a68');
  photograph(M.under?.[0], u.uFieldPic, u.uFieldBump); u.uFieldSize.value = M.under?.[1] ?? 3;
  u.uLamps.value = M.night && M.id === 'city' ? 1 : 0; u.uSoftLight.value = M.snow ? 1 : 0;
  mat.rock.color.set(M.stone);
}

export const snowUniforms = {
  uNoise: { value: 0 }, uBump: { value: 0 }, uShine: { value: 0 }, uHeavy: { value: 0 }, uGlow: { value: 0 }, uMarks: { value: 0 }, uFine: { value: 1 },
  uMap: { value: marks.map.texture }, uGrain: { value: grainPic }, uSnowPic: { value: snowPic }, uRoadPic: { value: roadPic }, uIcePic: { value: icePic },
  uCars: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) },   // d, s and angle of every car
  uSnow: { value: new THREE.Color() }, uField: { value: new THREE.Color() }, uPacked: { value: new THREE.Color() }, uBeach: { value: new THREE.Color() }, uSun: sunUniform,
  uSnowy: { value: 1 }, uRoad: { value: 4 }, uLoop: { value: 3000 }, uLaneW: { value: 12.8 }, uRipple: { value: 1 }, uRough: { value: new THREE.Vector2() },
  uKerb: { value: 0 }, uSea: { value: 0 }, uWalk: { value: 99 }, uLamps: { value: 0 }, uSoftLight: { value: 1 },
  uLaneLen: { value: 460 }, uFinish: { value: 0 }, uLoose: { value: 0 }, uPaved: { value: 0 }, uEarth: { value: new THREE.Color() }, uRain: { value: 0 }, uCover: { value: 0 }, uTime: seaTime, uWear: { value: new THREE.Vector3() }, uWearPic: { value: PLAIN }, uVerge: { value: new THREE.Color() }, uTarPic: { value: PLAIN }, uTarBump: { value: EVEN }, uFieldPic: { value: PLAIN }, uFieldBump: { value: EVEN }, uFieldSize: { value: 3 }, uSoilPic: { value: PLAIN }, uSoilBump: { value: EVEN }, uBare: { value: 0 }, uSoil: { value: new THREE.Color() },
  uCut: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uCuts: { value: 0 }, uOpen: { value: 0 }, uMarkAt: { value: marks.centre }, uWet: { value: 0 }, uMirrorMap: { value: null }, uMirrorAt: { value: new THREE.Matrix4() },
};
mat.snow.onBeforeCompile = mat.road.onBeforeCompile = mat.crossing.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, snowUniforms);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec2 ds; attribute vec4 dir; attribute float thin; varying vec4 vDir; varying vec2 vDs; varying vec2 vXz; varying float vThin, vHigh; uniform mat4 uMirrorAt; varying vec4 vMirror;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDs = ds; vDir = dir; vXz = position.xz; vThin = thin; vHigh = position.y; vMirror = uMirrorAt * vec4(position, 1.0);');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', /* glsl */`#include <common>
      ${SUN_GLSL}
      uniform float uNoise, uBump, uShine, uHeavy, uGlow, uMarks, uFine;
      uniform sampler2D uMap, uGrain, uSnowPic, uRoadPic, uIcePic;
      uniform vec3 uCars[4], uSnow, uField, uPacked, uBeach; uniform vec2 uRough; uniform sampler2D uMirrorMap;
      uniform float uLaneLen, uFinish, uLoose, uPaved; uniform vec3 uEarth; uniform float uSnowy, uRoad, uLoop, uLaneW, uRipple, uKerb, uSea, uWalk, uLamps, uSoftLight, uWet, uRain, uCover, uTime, uFieldSize; uniform sampler2D uTarPic, uTarBump, uFieldPic, uFieldBump, uSoilPic, uSoilBump; uniform float uBare; uniform vec3 uSoil, uWear, uVerge; uniform sampler2D uWearPic;
      uniform float uOpen, uCuts; uniform vec2 uMarkAt; uniform vec4 uCut[2];
      varying vec2 vDs, vXz; varying vec4 vDir, vMirror; varying float vThin, vHigh;
      float line_(float x, float half_, float px) { return 1.0 - smoothstep(half_ - px * 0.5, half_ + px * 0.5 + 0.004, abs(x)); }
      // Pressed depth and pushed up snow at a place on the road.
      vec2 markAt(vec2 p) {
        if (uOpen > 0.5) { vec2 a = abs(p - uMarkAt); return texture2D(uMap, fract(p / ${SQUARE.toFixed(1)})).rg * step(max(a.x, a.y), ${SHOWN.toFixed(1)}); }
        if (abs(p.x) > uLaneW * 0.5 - 0.05) return vec2(0.0);
        float q = p.y / uLaneLen, lane = floor(q);
        return texture2D(uMap, vec2((lane + p.x / uLaneW + 0.5) / ${LANES.toFixed(1)}, q - lane)).rg;
      }
      float heightOf(vec2 m) { return m.y * 0.035 - m.x * 0.055; }`)
    .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      // On an open map marks and cars are at x and -z; dir.w says how open the sides of the road are, thin that it is gravel.
      vec2 here = uOpen > 0.5 ? vec2(vXz.x, -vXz.y) : vDs; float mouth = vDir.w * uOpen, noLine = smoothstep(0.0, 0.5, mouth), wide_ = smoothstep(0.6, 0.9, mouth);
      float side = mix(abs(vDs.x), min(abs(vDs.x), 3.0), wide_), soil = 1.0 - smoothstep(uRoad - 0.3, uRoad + 0.35, side);
      float grainA = texture2D(uGrain, vXz / 2.7).b, grainB = texture2D(uGrain, vXz / 23.0).b;
      vec3 snowPic = texture2D(uSnowPic, vXz / 2.5).rgb, roadPic = texture2D(uRoadPic, vec2(vDs.x / 6.4 + 0.5, vDs.y / 9.6)).rgb;
      vec2 icePic_ = texture2D(uIcePic, vec2(vDs.x / ${ICE_W.toFixed(1)} + 0.5, vDs.y / uLoop)).rg; float dirt = (uOpen > 0.5 ? vThin : icePic_.g) * uLoose * step(uSnowy, 0.5);
      float ice = icePic_.r * uShine * step(side, uRoad + 0.6);
      float wobble = (grainA - 0.5) * 0.5 + (grainB - 0.5) * 0.7;
      float onRoad = mix(1.0 - step(uRoad, side), soil * (1.0 - uSnowy) + uSnowy * (1.0 - smoothstep(4.0, 4.6, side + wobble * 0.7)), uNoise * mix(0.0, 1.0, uSnowy));
      vec3 fresh = mix(uSnow, mix(vec3(0.80, 0.87, 0.95), vec3(0.97, 0.98, 1.0), smoothstep(0.3, 0.62, grainB * 0.65 + grainA * 0.35)), uNoise);
      vec3 packed_ = uPacked * mix(1.0, 0.86 + 0.26 * grainA, uNoise);
      vec3 snowCol = mix(fresh, packed_, onRoad);
      // Snow in the crease at the foot of the bank gets less light.
      float crease = (side - ${(BANK + 0.15).toFixed(2)} + wobble * 0.4) / 0.42;
      snowCol *= 1.0 - uNoise * 0.2 * exp(-crease * crease);
      // The worn tracks of everybody who drove here before.
      float worn = roadPic.b * uBump * step(side, 3.0) * (1.0 - ice) * uSnowy;
      snowCol = mix(snowCol, vec3(0.46, 0.57, 0.71), worn * (0.5 + 0.25 * uHeavy));
      snowCol = mix(snowCol, vec3(0.42, 0.63, 0.82) * (0.85 + 0.3 * grainA), ice * 0.92);
      float lineWear = 0.72 + 0.28 * smoothstep(0.35, 0.6, grainA);
      // Marks: read three places across, as wide as one point on the screen, so they do not flicker far away.
      float foot = length(vec2(dFdx(vDs.x), dFdy(vDs.x))) + 1e-4, long_ = length(vec2(dFdx(vDs.y), dFdy(vDs.y))) + 1e-4;
      float spot = length(vec2(dFdx(here.x), dFdy(here.x))), fine_ = 1.0 - smoothstep(0.02, 0.12, uOpen > 0.5 ? spot : foot);
      vec2 mark = (markAt(here) * 2.0 + markAt(here + vec2(spot * 0.6, 0.0)) + markAt(here - vec2(spot * 0.6, 0.0))) * 0.25 * uMarks * (1.0 - 0.8 * ice);
      float block = smoothstep(-0.25, 0.25, sin(vDs.y * 48.0 + abs(fract(vDs.x * 4.0) - 0.5) * 14.0)) * (1.0 - smoothstep(0.01, 0.05, long_));
      vec3 old_ = snowCol;
      vec3 shineHere = vec3(0.0); float soily = 0.0, steepY = inverseTransformDirection(normalize(vNormal), viewMatrix).y; vec2 soilAt = mat2(0.94, 0.34, -0.34, 0.94) * vXz / 4.1; float rubber = 0.0, covered = 0.0, crack = 0.0, seal = 0.0, mend = 0.0, rolled = 0.0;
      vec2 tarAt = (mouth > 0.45 ? vXz : vec2(vDs.x + 0.7, vDs.y)) / 4.4, fieldAt = (uWalk < 90.0 ? vDs : vXz) / uFieldSize;
      if (uSnowy < 0.5) {
        // Tarmac, its painted lines, kerbs, and grass or sand beside it.
        float wideX = foot * 1.5, wideY = long_ * 1.5, line = 0.0;
        float patchy = smoothstep(0.35, 0.65, grainB * 0.7 + grainA * 0.3);
        vec3 field = mix(mix(uSnow, uField, 0.5), mix(uSnow, uField, patchy) * (0.82 + 0.36 * grainA), uNoise);
        // The photographs: twice each, turned and larger the second time, so that nothing repeats in rows.
        vec3 f1 = texture2D(uFieldPic, fieldAt).rgb, f2 = texture2D(uFieldPic, mat2(0.79, 0.61, -0.61, 0.79) * vXz / (uFieldSize * 3.7)).rgb;
        f1 = uWalk < 90.0 ? f1 : mix(f1, f2, smoothstep(0.35, 0.65, grainB) * 0.8 + 0.1);
        field *= mix(vec3(1.0), 4.0 * f1 * f1, uNoise);
        // Wide patches of other grass, and bare earth with stones: where it is steep, beside the road, and where nothing grows.
        float wide1 = texture2D(uGrain, vXz.yx / 190.0).b, wide2 = texture2D(uGrain, vXz / 71.0).b;
        field *= mix(1.0, (0.72 + 0.56 * wide1) * (0.84 + 0.32 * wide2), uNoise * step(98.0, uWalk));
        if (uBare > 0.0) {
          vec3 e1 = texture2D(uSoilPic, soilAt).rgb; float high_ = dot(e1, vec3(0.333)) - f1.g;
          soily = uBare * uNoise * clamp(smoothstep(0.50, 0.66, wide2 * 0.5 + grainB * 0.3 + wide1 * 0.2 + high_ * 0.25) + smoothstep(0.90, 0.72, steepY) + 0.9 * smoothstep(uRoad + 1.7, uRoad + 0.2, side + (grainB - 0.5) * 1.6 + (grainA - 0.5) * 0.7), 0.0, 1.0);
          soily = smoothstep(0.3, 0.62, soily + high_ * 0.5);
          field = mix(field, uSoil * 4.0 * e1 * e1 * (0.78 + 0.44 * grainB), soily);
        }
        // The verge: grit and dust that the cars throw off the road.
        float ragged_ = (grainB - 0.5) * 0.9 + (grainA - 0.5) * 0.5 + (f1.g - 0.5) * 0.5;
        vec3 grit = texture2D(uTarPic, vXz / 1.9).rgb;
        field = mix(field, uVerge * (0.35 + 2.6 * grit.g * grit.g) * (0.8 + 0.4 * grainA), uNoise * step(98.0, uWalk) * (1.0 - uKerb) * (1.0 - uPaved) * smoothstep(uRoad + 1.0, uRoad + 0.15, side + ragged_) * 0.85);
        field = mix(field, uBeach * mix(1.0, 4.0 * f1.g * f1.g, 0.5) * (0.9 + 0.2 * grainA), uSea * smoothstep(1.9, 0.9, vHigh + (grainB - 0.5) * 1.4));
        field = mix(field, uPacked * 1.5 + 0.05, smoothstep(uWalk, uWalk + 0.1, side) * 0.8);                            // the pavement of the city
        
        // A shortcut: hard earth with two tracks, its edges grown over.
        for (int i = 0; i < 2; i++) if (float(i) < uCuts) {
          vec2 q = vXz - uCut[i].xy, f = uCut[i].zw; float l = length(f); f /= l; float t = dot(q, f), e = abs(-q.x * f.y + q.y * f.x);
          float lane = smoothstep(${HALF.toFixed(1)} + 0.5, ${HALF.toFixed(1)} - 1.3, e + (grainB - 0.5) * 2.6 + (grainA - 0.5)) * smoothstep(-2.0, 3.0, t) * smoothstep(l + 2.0, l - 3.0, t), ruts = exp(-pow((e - 1.1 + (grainB - 0.5) * 0.5) / 0.5, 2.0));
          field = mix(field, uEarth * (0.72 + 0.5 * grainA) * (0.85 + 0.3 * grainB) * mix(vec3(1.0), 3.4 * vec3(f2.g * f2.g) + 0.25, 0.5 * uNoise) * (1.0 - 0.28 * ruts), lane * 0.94);
        }
        vec3 tar = uPacked * mix(1.0, (0.82 + 0.36 * grainA) * (0.88 + 0.24 * grainB), uNoise);
        vec3 t1 = texture2D(uTarPic, tarAt).rgb, t2 = texture2D(uTarPic, vec2(-here.y, here.x) / 9.7 + 0.31).rgb;
        t1 = mix(t1, t2, 0.25 + 0.5 * smoothstep(0.42, 0.58, grainB));
        tar *= mix(vec3(1.0), 0.15 + 0.85 * 4.0 * t1 * t1, uNoise);
        // Close by one sees the single stones.
        float close_ = uNoise * (1.0 - smoothstep(0.003, 0.014, max(foot, long_ * 0.35)));
        if (uFine > 0.5) tar *= mix(1.0, 0.45 + 1.1 * texture2D(uTarPic, tarAt * 3.7).g, close_);
        // What the years did: cracks, bitumen in them, and patches. Two layers of other sizes come and go along the road, so that no stretch looks like another.
        float still = (1.0 - noLine) * uNoise, lane = uRoad * 0.5;
        float streak = 0.5, streak2 = 0.5;
        if (uFine > 0.5) {                                      // slow computers leave this out
        vec4 come = smoothstep(0.42, 0.58, vec4(texture2D(uGrain, vec2(vDs.y / 210.0, 0.13)).b, texture2D(uGrain, vec2(vDs.y / 150.0, 0.57)).b, texture2D(uGrain, vec2(vDs.y / 260.0, 0.81)).b, grainB));
        vec3 w1 = texture2D(uWearPic, vec2(vDs.x / 8.0 + 0.48, vDs.y / 16.0)).rgb, w2 = texture2D(uWearPic, vec2(0.33 - vDs.x / 10.3, vDs.y / 21.7 + 0.4)).rgb;
        crack = max(w1.g * (0.35 + 0.65 * come.x), w2.g * come.y) * uWear.x * still;
        seal = max(w1.r * come.z, w2.r * come.y * 0.9) * uWear.y * still;
        mend = ((w1.b - 0.5) * come.z + (w2.b - 0.5) * come.y * 0.8) * uWear.z * still;
        streak = texture2D(uGrain, vec2(vDs.x / 1.3, vDs.y / 70.0)).b; streak2 = texture2D(uGrain, vec2(vDs.x / 3.1 + 0.4, vDs.y / 31.0)).b;
        }
        // Where the wheels roll it is darker and smooth, with streaks of rubber; oil drips between them.
        rolled = (exp(-pow((abs(side - lane) - 0.78) / 0.34, 2.0)) * (0.4 + 1.2 * streak) + uKerb * 0.9 * exp(-pow((side - 1.2) / 2.2, 2.0)) * smoothstep(0.3, 0.7, streak)) * still;
        tar *= (1.0 - 0.3 * min(rolled, 1.3)) * (1.0 - 0.24 * exp(-pow((side - lane) / 0.36, 2.0)) * smoothstep(0.3, 0.75, streak2) * still) * (1.0 + 0.22 * (streak - 0.5) * still);
        tar *= 1.0 + 1.15 * mend;
        tar = mix(tar, uVerge * (0.3 + 1.2 * grit.g), uNoise * (1.0 - uKerb) * step(98.0, uWalk) * 0.38 * smoothstep(uRoad - 1.5, uRoad, side + ragged_ * 0.5));        // dust towards the edge
        tar *= 1.0 - 0.82 * crack; tar = mix(tar, vec3(0.011, 0.011, 0.012), seal * 0.86);
        line = line_(side - uRoad + 0.35, 0.07, wideX) + line_(vDs.x, 0.06, wideX) * (1.0 - uKerb) * smoothstep(4.0 + wideY, 4.0, mod(vDs.y, 10.0)) * step(uLamps, 2.0);
        line *= 1.0 - noLine;
        if (uLoose > 0.5) {
          // Gravel: two tracks driven hard, loose stones between and beside them.
          vec3 g1 = texture2D(uRoadPic, vDs / 3.1).rgb, g2 = texture2D(uRoadPic, vec2(-vDs.y, vDs.x) / 7.3 + 0.4).rgb;
          float track = exp(-pow((side - 1.35 + (grainB - 0.5) * 0.7) / 0.55, 2.0));
          vec3 stones = uEarth * mix(vec3(1.0), 4.0 * mix(g1 * g1, g2 * g2, 0.35), uNoise) * (0.8 + 0.4 * grainB);
          stones = mix(stones, uEarth * vec3(1.18, 1.14, 1.08) * (0.85 + 0.3 * grainA), track * 0.6 * uNoise);
          tar = mix(tar, stones, smoothstep(0.35, 0.65, dirt + (grainA - 0.5) * 0.5 * step(0.02, dirt) * step(dirt, 0.98))); line *= 1.0 - smoothstep(0.02, 0.2, dirt);
        }
        // Paint: it came off the tops of the stones, broke along the cracks, and is grey where wheels cross it.
        float paint = min(line, 1.0) * mix(lineWear, smoothstep(0.16, 0.42, grainA * 0.55 + grainB * 0.25 + t1.g * 0.45 - 0.3 * uWear.x) * (1.0 - 0.9 * crack) * (1.0 - 0.8 * seal), uNoise);
        tar = mix(tar, mix(vec3(0.78), vec3(0.64, 0.63, 0.585) * (0.72 + 0.56 * t1.g) * (1.0 - 0.25 * min(rolled, 1.0)), uNoise), paint);
        // Iron covers in the street.
        if (uWalk < 90.0) {
          float cell = floor(vDs.y / 43.0), luck = fract(sin(cell * 91.7) * 437.5); vec2 q = vec2(vDs.x - (luck < 0.5 ? -1.0 : 1.0) * (lane + 0.35 * luck), mod(vDs.y, 43.0) - 9.0 - 24.0 * luck); float r = length(q), lid = smoothstep(0.34, 0.33, r);
          float knobs = smoothstep(0.2, 0.5, sin(q.x * 78.0) * sin(q.y * 78.0)) * (1.0 - smoothstep(0.004, 0.012, foot));
          tar = mix(tar, vec3(0.05, 0.048, 0.046) * (0.7 + 1.1 * knobs), lid * still); tar *= 1.0 - 0.7 * smoothstep(0.03, 0.0, abs(r - 0.35)) * still; rolled = max(rolled, lid); crack *= 1.0 - lid; seal *= 1.0 - lid; mend *= 1.0 - lid;
        }
        float curb = uKerb * smoothstep(0.18, 0.3, abs(vDir.z)) * smoothstep(uRoad - 0.15, uRoad - 0.1, side) * smoothstep(uRoad + 0.95, uRoad + 0.9, side);
        field = mix(field, uBeach * vec3(1.35, 1.1, 1.0), uKerb * smoothstep(0.35, 0.6, abs(vDir.z)) * smoothstep(uRoad + 0.9, uRoad + 1.2, side) * smoothstep(uRoad + 6.5, uRoad + 6.0, side + wobble));   // gravel
        float asph = uKerb > 0.5 ? 1.0 - smoothstep(uRoad, uRoad + 0.12, side) : onRoad;
        snowCol = mix(field, tar, asph);
        snowCol = mix(snowCol, mix(vec3(0.62, 0.05, 0.03), vec3(0.8), step(0.5, fract(vDs.y / 2.4))), curb);
        // Tarmac ends in crumbs, and the wind blows sand and leaves over its edge.
        float crumbs = uNoise * (1.0 - uKerb) * step(uWalk, 98.0) * 0.0 + uNoise * step(98.0, uWalk) * (1.0 - curb) * smoothstep(uRoad - 0.5, uRoad - 0.04, side + (f1.g - 0.5) * 0.6 + (grainA - 0.5) * 0.5 + (grainB - 0.5) * 1.1 * uWear.x - 0.08) * step(side, uRoad + 0.12);
        snowCol = mix(snowCol, field * 0.85, crumbs * 0.75);
        // Fallen snow: thick beside the road, thin and driven away in the middle.
        float driven = exp(-pow((side - 1.5) / 0.75, 2.0)) * 0.75;
        covered = uCover * mix(smoothstep(0.16, 0.42, grainA * 0.5 + grainB * 0.5 + 0.08), clamp((0.95 - driven) * smoothstep(0.28, 0.55, grainB * 0.6 + grainA * 0.4 + 0.12 * smoothstep(1.0, uRoad, side)), 0.0, 1.0), asph);
        covered *= 1.0 - 0.75 * mark.x;
        // The start line.
        float grid_ = max(smoothstep(2.4 + wideY, 2.4, mod(vDs.y, uLoop)), smoothstep(2.4 + wideY, 2.4, mod(vDs.y - uFinish, uLoop))) * step(side, uRoad - 0.42);
        snowCol = mix(snowCol, vec3(mod(floor(vDs.x / 0.8 + 100.0) + floor(vDs.y / 0.8), 2.0) * 0.72 + 0.03), grid_);
        onRoad = max(asph, curb);
        rubber = mark.x * mix(0.35, mix(0.75, 0.34, dirt), max(onRoad, uPaved));
        snowCol = mix(snowCol, snowCol * vec3(0.16), rubber);
        snowCol = mix(snowCol, snowCol * vec3(0.38), max(ice * (1.0 - 0.6 * dirt), uRain * 0.45 * onRoad));
        snowCol *= 1.0 - 0.25 * uRain * (1.0 - onRoad);
        snowCol = mix(snowCol, mix(vec3(0.72, 0.80, 0.90), vec3(0.93, 0.95, 0.98), grainA), covered);                                                                // wet
        // Warm pools under the street lamps, one every 40 m, left and right in turn.
        float lampAt = floor(vDs.y / 40.0 + 0.5), left = mod(lampAt, 2.0) * -2.0 + 1.0;
        vec2 pool = vec2(vDs.x - left * (uWalk - 0.5), vDs.y - lampAt * 40.0) / vec2(7.0, 9.0);
        shineHere = vec3(1.0, 0.72, 0.42) * uLamps * 7.0 / (1.0 + dot(pool, pool) * 3.2) * snowCol;
      } else {
        snowCol = mix(old_, vec3(0.42, 0.55, 0.70), mark.x * (0.5 + 0.2 * block + 0.12 * uHeavy));
        snowCol = mix(snowCol, vec3(1.0), mark.y * 0.55);
        float grid_ = smoothstep(1.6 + long_, 1.6, mod(vDs.y, uLoop)) * step(side, 3.4);
        snowCol = mix(snowCol, vec3(0.16, 0.2, 0.26), grid_ * 0.75 * mod(floor(vDs.x / 0.8 + 100.0) + floor(vDs.y / 0.8), 2.0));
      }
      // A soft dark place under every car and around its tires.
      float under = 0.0;
      for (int i = 0; i < 4; i++) {
        vec2 q = here - uCars[i].xy; float c = cos(uCars[i].z), s = sin(uCars[i].z);
        q = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
        under = max(under, 0.72 * exp(-length(max(abs(q) - vec2(0.72, 1.6), 0.0)) * 3.4));
        under = max(under, 0.85 * exp(-length(max(abs(abs(q) - vec2(0.8, 1.28)) - vec2(0.08, 0.12), 0.0)) * 11.0));
      }
      snowCol *= mix(vec3(1.0), vec3(0.16, 0.22, 0.32), under * uHeavy);
      diffuseColor.rgb = snowCol;`)
    .replace('#include <roughnessmap_fragment>', /* glsl */`
      float roughnessFactor = mix(roughness, mix(mix(mix(uRough.x, uRough.y, onRoad), 0.5, max(worn, mark.x) * uSnowy), 0.08, ice), uShine);
      if (uSnowy < 0.5) {
        roughnessFactor = clamp(roughnessFactor - onRoad * uShine * (0.08 * min(rolled, 1.0) + 0.15 * seal - 0.25 * mend * step(mend, 0.0) - 0.12 * crack + 0.16 * (grainB - 0.5)), 0.05, 1.0);
        roughnessFactor = mix(roughnessFactor, mix(0.9, 0.12 + 0.2 * grainA, onRoad), uRain * uShine * (1.0 - ice) * (1.0 - 0.7 * dirt));
        roughnessFactor = mix(roughnessFactor, 0.95, dirt * onRoad * (1.0 - uRain * 0.4));
        roughnessFactor = mix(roughnessFactor, 0.85, covered);
      }`)
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = max(ice * 0.38, uRain * onRoad * 0.22 * step(uSnowy, 0.5) * uShine);                  // ice gives back the sky more than its own colour')
    .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
      {
        vec2 a = normalize(vDir.xy);                                     // the road's own directions
        vec3 R = vec3(a.x, 0.0, a.y), F = vec3(a.y, 0.0, -a.x);
        vec3 nW = inverseTransformDirection(normal, viewMatrix);
        vec2 g = (snowPic.rg * 2.0 - 1.0) * 0.8 * mix(uRipple * (1.0 - soil), 1.0, uSnowy), t = mix(texture2D(uGrain, vXz / 1.7).rg * 2.0 - 1.0, (roadPic.rg * 2.0 - 1.0) * 1.2, uSnowy) * mix(0.05, 1.0, uSnowy);
        nW.xz -= g * uBump * mix(1.0, 0.25, soil) * (1.0 - 0.9 * ice);
        nW -= (R * t.x + F * t.y) * uBump * soil * (1.0 - 0.9 * ice);
        if (uSnowy < 0.5) {
          vec3 b1 = texture2D(uFieldBump, fieldAt).xyz * 2.0 - 1.0, b2 = texture2D(uTarBump, tarAt).xyz * 2.0 - 1.0;
          vec3 across_ = uWalk < 90.0 ? R * b1.x - F * b1.y : vec3(b1.x, 0.0, -b1.y);
          if (uBare > 0.0) { vec3 b3 = texture2D(uSoilBump, soilAt).xyz * 2.0 - 1.0; across_ = mix(across_, vec3(b3.x, 0.0, -b3.y) * 1.3, soily); }
          nW += across_ * 0.9 * uBump * (1.0 - onRoad) * (1.0 - covered * 0.7);
          nW += (R * b2.x - F * b2.y) * mix(0.55, 1.3, dirt) * uBump * onRoad * (1.0 - ice) * (1.0 - 0.6 * uRain) * (1.0 - covered);
          nW.xz += (texture2D(uGrain, vXz / 9.0).rg * 2.0 - 1.0) * 0.035 * uBump * onRoad * (1.0 - covered);           // it is never quite flat
          if (uRain > 0.0 && foot < 0.05) {
            // Rings where drops fall into the water.
            for (int k = 0; k < 2; k++) {
              vec2 q = vXz * (2.6 + float(k)) + float(k) * 7.3, cell = floor(q), f = fract(q) - 0.5; float luck = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453), age = fract(uTime * 1.6 + luck), r = length(f + (vec2(luck, fract(luck * 37.0)) - 0.5) * 0.4);
              nW.xz += normalize(f + 1e-4) * sin((r - age * 0.45) * 60.0) * smoothstep(0.07, 0.0, abs(r - age * 0.45)) * (1.0 - age) * 0.22 * (0.3 + 0.7 * ice) * onRoad * (1.0 - smoothstep(0.015, 0.05, foot));
            }
          }
        }
        float e = max(0.03, spot); vec3 Rm = uOpen > 0.5 ? vec3(1.0, 0.0, 0.0) : R, Fm = uOpen > 0.5 ? vec3(0.0, 0.0, -1.0) : F;
        if (uFine > 0.5) {
        float across = (heightOf(markAt(here + vec2(e, 0.0))) - heightOf(markAt(here - vec2(e, 0.0)))) / (2.0 * e);
        float along = (heightOf(markAt(here + vec2(0.0, 0.12))) - heightOf(markAt(here - vec2(0.0, 0.12)))) / 0.24;
        nW -= (Rm * across + Fm * (along + (block - 0.5) * mark.x * 0.35)) * uMarks * fine_ * 1.1 * (1.0 - 0.8 * ice) * mix(1.0 - onRoad, 1.0, uSnowy);
        }
        normal = normalize((viewMatrix * vec4(normalize(nW), 0.0)).xyz);
        if (uWear.x + uWear.y > 0.0 && foot < 0.03) {
          // Cracks go down, bitumen and patches stand up a little.
          float h = (0.004 * seal - 0.006 * crack + 0.003 * abs(mend)) * onRoad * (1.0 - covered) * uBump * (1.0 - smoothstep(0.01, 0.03, foot));
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
        }
      }`)
    .replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
      {
        // Light inside the snow: warm through thin crests with the sun behind them, a little cold blue in the shade.
        float shade = 1.0 - smoothstep(0.02, 0.3, dot(reflectedLight.directDiffuse, vec3(0.333)));
        vec3 look = (vec4(-geometryViewDir, 0.0) * viewMatrix).xyz;
        float into = pow(max(dot(look, uSun), 0.0), 3.0);
        totalEmissiveRadiance += shineHere + uSoftLight * uGlow * (1.0 - ice) * (vec3(1.0, 0.46, 0.17) * vThin * into * (0.35 + 0.65 * shade) * 2.4 + vec3(0.008, 0.028, 0.075) * shade * (1.0 - under * uHeavy));
      }`)
    .replace('#include <opaque_fragment>', /* glsl */`
      if (uWet > 0.0) {
        // Wet tarmac mirrors the street: sharp in the puddles, smeared up and down between them.
        vec2 at = vMirror.xy / vMirror.w + (vec2(grainA, grainB) - 0.5) * 0.012 * (1.0 - ice);
        float smear = mix(0.05, 0.004, ice); vec3 seen = vec3(0.0);
        for (int i = 0; i < 9; i++) { float k = float(i) - 4.0; seen += min(texture2D(uMirrorMap, at + vec2(sin(k * 9.0) * smear * 0.12, k * 0.25 * smear)).rgb, 12.0); }
        float straight = saturate(dot(normal, normalize(vViewPosition)));
        outgoingLight += seen / 9.0 * uWet * onRoad * mix(0.16, 0.75, ice) * (0.10 + 0.90 * pow(1.0 - straight, 3.0));
      }
      #include <opaque_fragment>`);
};
