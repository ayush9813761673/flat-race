// The frozen lake, and the mirror it shares with the wet street.
import * as THREE from 'three';
import { PI, cos, sin, sign } from '../util/math.js';
import { LAKE, M } from '../maps/course.js';
import { place } from '../maps/place.js';
import { lamp, camera, renderer, scene } from './renderer.js';
import { mat } from './materials.js';
import { grainPic } from './textures.js';
import { snowUniforms } from './groundShader.js';
import { snow, lake } from '../maps/build.js';

/** The frozen lake, a flat sheet. */
export function buildLake() {
  const pos = [], idx = [], p = new THREE.Vector3(), N = 96, RINGS = 6;
  for (let r = 0; r <= RINGS; r++) for (let i = 0; i <= N; i++) {
    const a = (i / N) * 2 * PI, k = r / RINGS;
    place(LAKE.d + cos(a) * LAKE.rd * k, LAKE.s + sin(a) * LAKE.rs * k, 0, p);
    pos.push(p.x, LAKE.y, p.z);
  }
  for (let r = 0; r < RINGS; r++) for (let i = 0; i < N; i++) {
    const a = r * (N + 1) + i, b = a + N + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => +(i % 3 === 1)), 3));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, mat.ice);
  mesh.receiveShadow = true;
  g.computeBoundingSphere();
  return mesh;
}
// The mirror: the scene once more, from a camera as far below the ice as ours is above it.
export const mirror = {
  on: false, size: 0.5, eye: new THREE.PerspectiveCamera(), map: new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }),
  uniforms: { uMirror: { value: 0 }, uMirrorMap: { value: null }, uMirrorAt: { value: new THREE.Matrix4() }, uGrain: { value: grainPic } },
};
mat.ice.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, mirror.uniforms);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uMirrorAt; varying vec4 vMirror; varying vec2 vXz;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMirror = uMirrorAt * vec4(position, 1.0); vXz = position.xz;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', /* glsl */`#include <common>
      uniform float uMirror; uniform sampler2D uMirrorMap, uGrain; varying vec4 vMirror; varying vec2 vXz;
      vec2 spot(vec2 i) { return fract(sin(vec2(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)))) * 43758.5453); }
      // How far it is to the nearest line between two plates of ice.
      float crackAt(vec2 p) {
        vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); float d = length(g + spot(i + g) - f); if (d < a) { b = a; a = d; } else b = min(b, d); }
        return b - a;
      }`)
    .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      float n1 = texture2D(uGrain, vXz / 90.0).b, n2 = texture2D(uGrain, vXz / 17.0).b, n3 = texture2D(uGrain, vXz / 3.1).b;
      float blown = smoothstep(0.52, 0.60, n1 * 0.55 + n2 * 0.33 + n3 * 0.12) * uMirror;       // patches of blown snow
      vec2 bent = vXz + (vec2(n2, n1) - 0.5) * 3.0; float px = max(fwidth(vXz.x), fwidth(vXz.y));
      float crack = (1.0 - smoothstep(0.004, 0.010 + px * 0.25, crackAt(bent / 7.0))) + 0.5 * (1.0 - smoothstep(0.006, 0.014 + px * 0.6, crackAt(bent / 2.3 + 7.0))) * step(0.5, n2);
      crack = min(crack, 1.0) * (1.0 - smoothstep(0.1, 0.9, px)) * uMirror;
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.06, 0.13, 0.18), vec3(0.13, 0.24, 0.30), n2), uMirror);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.85, 0.92), crack * 0.7);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.92, 0.97), blown);`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.8, blown);')
    .replace('#include <opaque_fragment>', /* glsl */`
      if (uMirror > 0.0) {
        vec2 at = vMirror.xy / vMirror.w + (vec2(n3, n2) - 0.5) * 0.006;
        float haze_ = 0.0008 + 0.007 * smoothstep(0.35, 0.65, n2) * (0.3 + n3);               // rough ice blurs more
        vec3 seen = min(texture2D(uMirrorMap, at).rgb, 20.0) * 2.0;
        for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854; seen += min(texture2D(uMirrorMap, at + vec2(cos(a), sin(a) * 1.7) * haze_ * (mod(float(i), 2.0) + 1.0) * 0.6).rgb, 20.0); }
        float straight = saturate(dot(normal, normalize(vViewPosition)));
        float k = (0.03 + 0.93 * pow(1.0 - straight, 2.6)) * (1.0 - blown) * (1.0 - crack * 0.6) * uMirror;
        outgoingLight = mix(outgoingLight, seen / 10.0, k);
      }
      #include <opaque_fragment>`);
};
export let drawMirror;
{
  const frustum = new THREE.Frustum(), m = new THREE.Matrix4(), v = new THREE.Vector3(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4();
  drawMirror = () => {
    const eye = mirror.eye, wet = M.mirror && mirror.on, sheet = M.mirror ? snow : lake, level = M.mirror ? M.up[0] : LAKE.y;
    snowUniforms.uWet.value = 0; snowUniforms.uMirrorMap.value = null;
    if (lamp.castShadow && !lamp.shadow.map) return;                     // the first picture has no shadows yet
    if (!mirror.on || !sheet || camera.position.y < level + 0.1) return;
    if (!wet && lake.geometry.boundingSphere.distanceToPoint(camera.position) > 320) return;
    camera.updateMatrixWorld();
    if (!wet && !frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsObject(lake)) return;
    const flip = (p) => p.setY(2 * level - p.y);
    eye.position.copy(flip(v.copy(camera.position)));
    eye.up.set(0, 1, 0).transformDirection(camera.matrixWorld);
    eye.up.y *= -1;
    camera.getWorldDirection(v).add(camera.position);
    eye.lookAt(flip(v));
    eye.near = camera.near; eye.far = camera.far;
    eye.updateMatrixWorld();
    const e = eye.projectionMatrix.copy(camera.projectionMatrix).elements;
    mirror.uniforms.uMirrorAt.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    // The near plane lies in the ice, so nothing below it shows (Lengyel's oblique near plane, as in three's Reflector).
    plane.set(v.set(0, 1, 0), -level - 0.01).applyMatrix4(eye.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    q.set((sign(clip.x) + e[8]) / e[0], (sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
    sheet.visible = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(mirror.map);
    renderer.render(scene, eye);
    renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = true;
    sheet.visible = true;
    mirror.uniforms.uMirrorMap.value = mirror.map.texture;
    if (wet) snowUniforms.uMirrorMap.value = mirror.map.texture;
    snowUniforms.uMirrorAt.value.copy(mirror.uniforms.uMirrorAt.value);
    snowUniforms.uWet.value = +wet;
  };
}
