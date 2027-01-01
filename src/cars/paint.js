// Paint: metal flakes under clear lacquer, stripes and start numbers that follow the shape of the car.
import * as THREE from 'three';
import { HURT } from '../render/materials.js';

/** The start number on a white disc. */
function numberPic(n) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.beginPath(); x.arc(128, 128, 124, 0, 7); x.fill();
  x.lineWidth = 8; x.strokeStyle = '#16212c'; x.beginPath(); x.arc(128, 128, 112, 0, 7); x.stroke();
  x.fillStyle = '#16212c'; x.font = '800 170px "Avenir Next", "Segoe UI", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 128, 138);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return map;
}
const pics = {};
/** kind of stripes: 0 none, 1 two along the middle, 2 a slash over the flanks, 3 one thin and off the middle, 4 dark lower flanks, 5 a dark wedge that grows to the tail, 6 a thin metal line along the flanks, 7 two thin lines low on the doors, 8 the back half in the second colour, cut off at a slant */
const LIVERY = { rally: [2, '#dfe3e7'], coupe: [3, '#dfe3e7'], muscle: [1, '#dfe3e7'], super: [0, '#101418'], hyper: [4, '#101418'], vespera: [5, '#101418'], tanuki: [0, '#101418'], ashdown: [0, '#dfe3e7'], kaido: [7, '#101418'], heckmann: [3, '#101418'], sternberg: [1, '#14181d'], colosse: [8, '#141c28'], merlin: [5, '#e8eaec'], zefiro: [6, '#b87a3a'], electric: [0, '#101418'], formula: [0, '#dfe3e7'] };
const DOOR = { rally: [0.1, 0.68, 0.5], coupe: [0.28, 0.6, 0.44], muscle: [0.42, 0.66, 0.46], super: [0.05, 0.56, 0.4], hyper: [0, 0.52, 0.4], vespera: [-0.02, 0.5, 0.36], tanuki: [0.34, 0.62, 0.44], ashdown: [0.5, 0.6, 0.42], kaido: [0.26, 0.68, 0.46], heckmann: [0.1, 0.62, 0.44], sternberg: [0.58, 0.62, 0.42], colosse: [0.02, 0.62, 0.42], merlin: [-0.05, 0.47, 0.32], zefiro: [0.02, 0.54, 0.38], electric: [0.06, 0.58, 0.4] };

function change(sh) {
  Object.assign(sh.uniforms, this.userData.uniforms);
  sh.vertexShader = HURT.vertex(sh.vertexShader).replace('#include <common>', '#include <common>\nvarying vec3 vAt, vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vFace = normal;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
    varying vec3 vAt, vFace; ${HURT.noise} uniform int uKind; uniform vec3 uBand, uDoor; uniform sampler2D uNumber;
    float fleck(vec3 p) { return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    float vScuff = 0.0;
    float line(float v, float a, float b) { float w = fwidth(v) + 0.002; return smoothstep(a - w, a + w, v) * (1.0 - smoothstep(b - w, b + w, v)); }`)
    .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
    {
      float x = abs(vAt.x), up = smoothstep(0.1, 0.3, vFace.y), flank = smoothstep(0.35, 0.55, abs(vFace.x)), band = 0.0;
      if (uKind == 1) band = line(x, 0.09, 0.33) * up;
      if (uKind == 2) { float k = vAt.z * 0.8 + vAt.y * 1.1; band = max(max(line(k, 0.95, 1.2), line(k, 1.28, 1.36)), smoothstep(1.45, 1.46, k)) * step(vFace.y, 0.75) * flank; band = max(band, line(vAt.x, -0.16, 0.16) * up * step(vAt.z, 0.0)); }
      if (uKind == 3) band = max(line(vAt.x, 0.2, 0.42), line(vAt.x, 0.46, 0.485)) * up;
      if (uKind == 4) band = 1.0 - smoothstep(0.0, 0.012, vAt.y - 0.47 - 0.10 * smoothstep(-1.2, 1.6, vAt.z));
      if (uKind == 5) band = flank * line(vAt.y, 0.0, 0.4 + 0.3 * smoothstep(-0.9, 1.7, vAt.z)) * step(-0.95, vAt.z);
      if (uKind == 6) band = line(vAt.y - 0.08 * smoothstep(-1.5, 1.8, vAt.z), 0.405, 0.43) * flank;
      if (uKind == 7) band = max(line(vAt.y, 0.36, 0.43), line(vAt.y, 0.46, 0.475)) * flank;
      if (uKind == 8) band = smoothstep(-0.006, 0.006, vAt.z - 0.95 + 0.9 * (vAt.y - 0.4));
      diffuseColor.rgb = mix(diffuseColor.rgb, uBand, band);
      vec2 q = vec2((vAt.z - uDoor.x) * -sign(vAt.x), vAt.y - uDoor.y) / uDoor.z + 0.5;
      vec4 disc = texture2D(uNumber, q);
      if (uDoor.z > 0.0 && all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0)))) diffuseColor.rgb = mix(diffuseColor.rgb, disc.rgb, disc.a * step(0.5, abs(vFace.x)));
      // Where it was hit: fine scratches, then primer, and bare metal on the folds.
      if (vHurt > 0.01) {
        float rough = hurtNoise(vAt * vec3(60.0, 150.0, 7.0)) * 0.65 + hurtNoise(vAt * vec3(150.0, 320.0, 22.0)) * 0.35, patch_ = hurtNoise(vAt * 26.0) * 0.55 + hurtNoise(vAt * 71.0) * 0.45;
        vScuff = smoothstep(0.05, 0.35, vHurt) * smoothstep(0.74 - 0.2 * vHurt, 0.79 - 0.18 * vHurt, rough); float bare = smoothstep(0.35, 0.75, vHurt) * smoothstep(0.7 - 0.1 * vHurt, 0.73 - 0.1 * vHurt, patch_);
        diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.3 * vHurt * hurtNoise(vAt * 9.0)), vec3(0.11, 0.11, 0.115), vScuff * 0.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.175, 0.18) * (0.7 + 0.6 * rough), bare);
        vScuff = max(vScuff, bare);
      }
    }`)
    .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
      // Folded metal: small creases on top of the dents the shape really has.
      if (vHurt > 0.02) { vec3 q = vAt * 24.0; float n0 = hurtNoise(q); vec3 g = vec3(hurtNoise(q + vec3(0.2, 0.0, 0.0)) - n0, hurtNoise(q + vec3(0.0, 0.2, 0.0)) - n0, hurtNoise(q + vec3(0.0, 0.0, 0.2)) - n0) * 5.0; normal = normalize(normal - (viewMatrix * vec4(g, 0.0)).xyz * 0.3 * vHurt); }`)
    .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\nclearcoatNormal = normalize(mix(clearcoatNormal, normal, min(1.0, vHurt * 3.0)));\n#endif')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor += (fleck(vAt * 420.0) - 0.5) * 0.22 * smoothstep(14.0, 4.0, length(vViewPosition));\nroughnessFactor = mix(roughnessFactor, 0.62, vScuff);')
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - vScuff;\n#endif')
    .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.0;');
}
/** The paint of one car. */
export function paintOf(k, color, number, look) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 1, clearcoatRoughness: 0.04 }), [kind, band] = [look?.pattern ?? LIVERY[k.id][0], look?.band ?? LIVERY[k.id][1]], door = DOOR[k.id] ?? [0, 0, 0];
  m.userData.uniforms = { uKind: { value: kind }, uBand: { value: new THREE.Color(band) }, uDoor: { value: new THREE.Vector3(...door) }, uNumber: { value: pics[number] ??= numberPic(number) } };
  m.onBeforeCompile = change;
  m.customProgramCacheKey = () => 'paint';
  return m;
}
export const PAINT_SHINE = { roughness: 0.42, metalness: 0.45, clearcoat: 1 };
export const numberOf = (n) => pics[n] ??= numberPic(n);
