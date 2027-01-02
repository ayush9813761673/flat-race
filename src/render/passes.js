// Everything that happens to the picture after it is drawn.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { max, floor, clamp } from '../util/math.js';
import { phone } from '../env.js';
import { M } from '../maps/course.js';
import { cam } from '../state.js';
import { place } from '../maps/place.js';
import { composer, scene, camera, lamp, light, setComposer, renderer, resize } from './renderer.js';
import { sunUniform, SUN_GLSL } from './sky.js';
import { grainPic } from './textures.js';
import { pressMarks, warmMarks } from './marks.js';
import { drawMirror, mirror } from './lake.js';
import { me, cars } from '../cars/cars.js';
import { showSnow, spray } from './spray.js';
import { letFall } from './weather.js';

/** Draws one picture. */
export function draw() {
  pressMarks();
  showSnow();
  letFall();
  drawMirror();
  composer.render();
  remember();
}

// One composer for everything after the 3D picture:
// scene > shade in corners > light in the fog > put together > motion blur > glow > color grade.
const EYE = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export const pic = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: phone ? 2 : 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) });
export const view_ = { inv: { value: new THREE.Matrix4() }, before: { value: new THREE.Matrix4() }, now: new THREE.Matrix4(), dt: 0 };   // this picture's camera, and the last one's

/** A pass that is one shader. `size` below 1 draws it smaller into its own picture instead of handing it on. */
class Step extends Pass {
  constructor(uniforms, fragmentShader, size) {
    super();
    this.uniforms = uniforms;
    this.size = size;
    this.needsSwap = !size;
    if (size) this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: EYE, fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending }));
  }
  setSize(w, h) { this.target?.setSize(max(1, floor(w * this.size)), max(1, floor(h * this.size))); }
  render(renderer, write, read) {
    this.before?.();
    if (this.uniforms.tDiffuse) this.uniforms.tDiffuse.value = read.texture;
    renderer.setRenderTarget(this.target ?? (this.renderToScreen ? null : write));
    this.quad.render(renderer);
  }
}
/** The 3D picture, with its depth. */
class ScenePass extends Pass {
  constructor() { super(); this.needsSwap = false; }
  setSize(w, h) { pic.setSize(w, h); mirror.map.setSize(max(1, floor(w * mirror.size)), max(1, floor(h * mirror.size))); }
  render(renderer) {
    renderer.setRenderTarget(pic);
    renderer.render(scene, camera);
    view_.now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    view_.inv.value.copy(view_.now).invert();
  }
}
/** Shade where surfaces meet, at half size. Only its shade picture is used, see `join`. */
class ShadePass extends GTAOPass {
  constructor() {
    super(scene, camera, 4, 4);
    this.part = 2;
    this.setGBuffer(pic.depthTexture);
    this.output = GTAOPass.OUTPUT.Off;
    this.needsSwap = false;
    this.updateGtaoMaterial({ radius: 1.5, distanceExponent: 1.2, thickness: 1.5, scale: 1.9, samples: 12, distanceFallOff: 1 });
    this.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
  }
  setSize(w, h) { super.setSize(max(1, floor(w / this.part)), max(1, floor(h / this.part))); }
}
export const shadePass = new ShadePass();

/** Light in thin fog: walks from the camera to every point in up to 30 steps. */
export const beamPass = new Step({
  tDepth: { value: pic.depthTexture }, uGrain: { value: grainPic }, uInv: view_.inv, uEye: { value: camera.position },
  uSunMap: { value: null }, uSunAt: { value: lamp.shadow.matrix }, uSunny: { value: 0 }, uSunColor: { value: new THREE.Color() },
  uLamp: { value: Array.from({ length: 4 }, () => new THREE.Matrix4()) }, uFloor: { value: 0 }, uTime: { value: 0 },
  uWood: { value: Array.from({ length: 3 }, () => new THREE.Vector3()) }, uSun: sunUniform, uFog: { value: 0.3 }, uCone: { value: 1 }, uSteps: { value: 30 },
}, /* glsl */`
  ${SUN_GLSL}
  precision highp sampler2DShadow;
  uniform highp sampler2D tDepth; uniform sampler2D uGrain; uniform sampler2DShadow uSunMap;
  uniform mat4 uInv, uSunAt, uLamp[4]; uniform vec3 uEye, uSunColor, uWood[3]; uniform float uSunny, uFloor, uTime, uFog, uCone, uSteps; varying vec2 vUv;
  void main() {
    vec4 far = uInv * vec4(vUv * 2.0 - 1.0, texture2D(tDepth, vUv).r * 2.0 - 1.0, 1.0);
    vec3 way = far.xyz / far.w - uEye; float len = length(way), reach = min(len, 150.0); way /= len;
    float start = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    // Which cars can light this ray at all?
    bool near_[4];
    for (int c = 0; c < 4; c++) { vec3 m = (uLamp[c] * vec4(0.0, 0.6, -24.0, 1.0)).xyz - uEye; float t = clamp(dot(m, way), 0.0, reach); near_[c] = length(m - way * t) < 25.0; }
    float glow = 0.12 + 0.95 * pow(max(dot(way, uSun), 0.0), 8.0);
    vec3 sum = vec3(0.0); float last = 0.0;
    for (int i = 0; i < 30; i++) {
      if (float(i) >= uSteps) break;
      float t = reach * pow((float(i) + start) / uSteps, 1.6), step_ = t - last; last = t;
      vec3 p = uEye + way * t;
      if (way.y > 0.0 && p.y - uFloor > 14.0) break;          // above the fog
      float wood = 0.0; for (int k = 0; k < 3; k++) wood = max(wood, 1.0 - smoothstep(30.0, 70.0, length(p.xz - uWood[k].xz)));
      float uneven = texture2D(uGrain, p.xz / 90.0 + vec2(uTime * 0.004, p.y * 0.02)).b * texture2D(uGrain, p.xz / 31.0 - vec2(uTime * 0.007, p.y * 0.05)).b * 4.0;
      float fog = (uFog + 1.0 * wood) * exp(-max(p.y - uFloor, 0.0) / mix(2.0, 5.0, wood)) * (0.15 + uneven * uneven);
      vec3 light = vec3(0.0);
      if (uSunny > 0.0) {
        vec3 q = (uSunAt * vec4(p, 1.0)).xyz;
        float free = all(greaterThan(q, vec3(0.0))) && all(lessThan(q, vec3(1.0))) ? texture(uSunMap, vec3(q.xy, q.z - 0.0008)) : 1.0;
        light += uSunColor * free * glow * uSunny;
      }
      for (int c = 0; c < 4; c++) {
        if (!near_[c]) continue;
        vec3 at = uLamp[c][3].xyz, x = uLamp[c][0].xyz, f = -uLamp[c][2].xyz, d0 = p - at - uLamp[c][1].xyz * 0.64 - f * 2.0;
        for (int e = -1; e <= 1; e += 2) {
          vec3 d = d0 - x * 0.6 * float(e); float along = dot(d, f);
          if (along < 0.0 || along > 48.0) continue;
          float off = length(d - f * along) / (0.12 + along * 0.24);
          light += vec3(1.0, 0.86, 0.62) * exp(-off * off * 2.2) * (1.0 - along / 48.0) * 2.6 * uCone / (1.0 + along * 0.22);
        }
      }
      sum += light * fog * step_;
    }
    sum *= 0.017;
    gl_FragColor = vec4(sum / (1.0 + dot(sum, vec3(0.333)) * 2.2), 1.0);          // never white
  }`, 0.5);
beamPass.before = () => {
  const u = beamPass.uniforms, map = lamp.shadow.map?.depthTexture;
  u.uSunMap.value = map ?? null;
  u.uSunny.value = map && light.shadows && light.evening ? 1 : 0;
  u.uSunColor.value.copy(lamp.color);
  u.uFloor.value = me.root.position.y;
  u.uTime.value = spray.time;
  cars.forEach((c, i) => { if (c.out) u.uLamp.value[i].makeTranslation(0, -9999, 0); else u.uLamp.value[i].copy(c.root.matrixWorld); });
};
/** Sets the fog of this map. Only the winter map has a dark, misty wood. */
beamPass.fit = () => {
  const u = beamPass.uniforms;
  u.uWood.value.forEach((v, i) => { if (M.id === 'winter' && !M.look.includes('fog')) place(0, 253 + i * 67, 0, v); else v.set(1e5, 0, 1e5); });
  u.uFog.value = M.sky.fog; u.uCone.value = M.beams;
};

/** Puts the picture, the shade and the light in the fog together. */
export const join = new Step({
  tPic: { value: pic.texture }, tDepth: { value: pic.depthTexture }, tShade: { value: shadePass.gtaoMap }, tBeam: { value: beamPass.target.texture },
  uShade: { value: 0 }, uBeam: { value: 0 }, uExposure: { value: 1 }, uFar: { value: new THREE.Vector2(camera.near, camera.far) },
}, /* glsl */`
  uniform sampler2D tPic, tShade, tBeam; uniform highp sampler2D tDepth; uniform float uShade, uBeam, uExposure; uniform vec2 uFar; varying vec2 vUv;
  float away(vec2 uv) { float d = texture2D(tDepth, uv).r; return uFar.x * uFar.y / (uFar.y - d * (uFar.y - uFar.x)); }
  void main() {
    vec4 c = min(texture2D(tPic, vUv), 1000.0);                  // a glint can be brighter than the format can hold
    if (!(c.r + c.g + c.b >= 0.0)) c.rgb = vec3(0.0);             // one broken point would turn the whole glow black
    if (uShade + uBeam > 0.0) {
      // The small pictures are read through neighbours at the same distance, so no edge gets a border.
      vec2 px = 1.0 / vec2(textureSize(tBeam, 0)); float z = away(vUv), sum = 0.0, dark = 0.0; vec3 beam = vec3(0.0);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 at = vUv + vec2(x, y) * px * 1.33;
        float w = 1.0 / (0.02 + abs(away(at) - z) / z);
        sum += w; beam += texture2D(tBeam, at).rgb * w; dark += texture2D(tShade, at).r * w;
      }
      float shade = mix(1.0, dark / sum, uShade * (1.0 - smoothstep(45.0, 80.0, z)));
      c.rgb *= mix(vec3(shade), vec3(1.0), vec3(0.0, 0.02, 0.07) * (1.0 - shade));
      c.rgb += beam / sum * uBeam;
    }
    c.rgb *= uExposure;
    float top = max(c.r, max(c.g, c.b));
    gl_FragColor = vec4(c.rgb * min(1.0, (2.2 + 0.12 * min(top, 20.0)) / max(top, 1e-4)), c.a);        // the sun in the paint is bright, not blinding
  }`);

/** Motion blur: where was this point one picture ago? The cars are followed on their own. */
export const blurPass = new Step({
  tDiffuse: { value: null }, tDepth: { value: pic.depthTexture }, uInv: view_.inv, uBefore: view_.before, uMuch: { value: 0 }, uSteps: { value: 16 },
  uCar: { value: Array.from({ length: 4 }, () => new THREE.Matrix4()) }, uCarBefore: { value: Array.from({ length: 4 }, () => new THREE.Matrix4()) },
}, /* glsl */`
  uniform sampler2D tDiffuse; uniform highp sampler2D tDepth; uniform mat4 uInv, uBefore, uCar[4], uCarBefore[4]; uniform float uMuch, uSteps; varying vec2 vUv;
  void main() {
    vec4 me = texture2D(tDiffuse, vUv); bool car = me.a < 0.5;
    vec4 p = uInv * vec4(vUv * 2.0 - 1.0, texture2D(tDepth, vUv).r * 2.0 - 1.0, 1.0); p /= p.w;
    if (car) for (int i = 0; i < 4; i++) {
      vec4 q = uCar[i] * p;
      if (abs(q.x) < 1.2 && abs(q.z) < 2.75 && q.y > -0.2 && q.y < 1.8) { p = uCarBefore[i] * q; break; }
    }
    vec4 old = uBefore * p;
    vec2 move = old.w > 0.1 ? (vUv - (old.xy / old.w * 0.5 + 0.5)) * uMuch : vec2(0.0);
    float l = length(move); if (l > 0.08) move *= 0.08 / l;
    float start = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec3 sum = me.rgb; float n = 1.0;
    for (int i = 0; i < 16; i++) {
      if (float(i) >= uSteps) break;
      vec4 c = texture2D(tDiffuse, vUv + move * ((float(i) + start) / uSteps - 0.5));
      if ((c.a < 0.5) != car) continue;                   // the road never smears over a car
      sum += c.rgb; n += 1.0;
    }
    gl_FragColor = vec4(sum / n, me.a);
  }`);
blurPass.before = () => {
  const u = blurPass.uniforms;
  if (cam.jump) { view_.before.value.copy(view_.now); cars.forEach((c, i) => u.uCarBefore.value[i].copy(c.root.matrixWorld)); cam.jump = false; }
  cars.forEach((c, i) => u.uCar.value[i].copy(c.root.matrixWorld).invert());
  u.uMuch.value = view_.dt > 0 ? clamp(0.0075 / view_.dt, 0.1, 2.5) : 0;           // the same smear at every picture rate
};

export const glow = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.17, 0.5, 1.3);
/** The last step, in linear light: lens, film curve, colors, corners and grain, then sRGB once. */
export const grade = new Step({ tDiffuse: { value: null }, uGrade: { value: 0 }, uTime: { value: 0 } }, /* glsl */`
  uniform sampler2D tDiffuse; uniform float uGrade, uTime; varying vec2 vUv;
  vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
  void main() {
    vec3 col = texture2D(tDiffuse, vUv).rgb;
    if (uGrade > 0.0) {
      vec2 c = vUv - 0.5; float r2 = dot(c, c); vec2 shift = c * r2 * 0.005;
      col = vec3(texture2D(tDiffuse, vUv - shift).r, col.g, texture2D(tDiffuse, vUv + shift).b);      // the edge of the lens
      col = film(col * 0.86);
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(col, col * vec3(0.80, 0.96, 1.22), 1.0 - smoothstep(0.0, 0.42, l));                    // cold shadows
      col = mix(col, col * vec3(1.05, 1.0, 0.92), smoothstep(0.35, 0.95, l));                          // warm lights
      col = max(mix(vec3(l), col, 1.10), 0.0);
      col *= 1.0 - 0.55 * smoothstep(0.12, 0.62, r2);                                                  // darker corners
      float grain = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 311.7, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      col += grain * 0.045 * sqrt(max(col, 0.0)) * (1.0 - 0.6 * l);
    }
    gl_FragColor = sRGBTransferOETF(vec4(clamp(col, 0.0, 1.0), 1.0));
  }`);
grade.before = () => { grade.uniforms.uTime.value = spray.time; };

setComposer(new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })));
for (const p of [new ScenePass(), shadePass, beamPass, join, blurPass, glow, grade]) composer.addPass(p);
shadePass.enabled = beamPass.enabled = blurPass.enabled = glow.enabled = false;
/** How much work each part of the picture is: points at the edges, steps through the fog and along the blur, and the size of the small pictures. */
export function setWork({ edges, fog, fogSize, blur, shade, mirrored }) {
  if (pic.samples !== edges) { pic.samples = edges; pic.dispose(); }
  beamPass.uniforms.uSteps.value = fog; beamPass.size = fogSize; blurPass.uniforms.uSteps.value = blur; shadePass.part = shade; mirror.size = mirrored;
}
/** Makes every shader that this map can need, while nobody is driving yet. Otherwise each new one stops the picture for a moment, and on Windows for a long one. Of everything it draws one piece, into one point. */
export function warmUp() {
  const hidden = [], culled = [], many = [];
  scene.traverse((o) => { if (o.isLight) return; if (!o.visible) { hidden.push(o); o.visible = true; } if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } if (o.isInstancedMesh && o.instanceMatrix.count) { many.push([o, o.count]); o.count = 1; } });
  const target = renderer.getRenderTarget();
  renderer.setRenderTarget(pic); pic.scissorTest = true; pic.scissor.set(0, 0, 1, 1);
  renderer.render(scene, camera);
  pic.scissorTest = false; renderer.setRenderTarget(target);
  for (const o of hidden) o.visible = false;
  for (const o of culled) o.frustumCulled = true;
  for (const [o, n] of many) o.count = n;
  warmMarks();
}
/** Keeps this picture's places for the next one. */
function remember() {
  view_.before.value.copy(view_.now);
  cars.forEach((c, i) => blurPass.uniforms.uCarBefore.value[i].copy(c.root.matrixWorld));
  view_.dt = 0;
}
resize();
