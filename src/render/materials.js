// Materials. What needs a shader of its own gets it in the file that draws it.
import * as THREE from 'three';

// Every map is a closed circuit: a length in metres and a few points the road runs through, plus how the place looks.
// server.js knows the lengths too; its test checks that they agree.
export const col = (hex) => new THREE.Color(hex);

export const matte = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0, ...more });
export const mat = {
  snow: matte('#ffffff'),
  road: matte('#ffffff', { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }),            // the roads of an open map, over its land
  crossing: matte('#ffffff', { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -12 }),
  ice: matte('#b9d9ec'),
  tree: matte('#ffffff', { vertexColors: true, flatShading: true }),
  rock: matte('#8a95a1', { flatShading: true }),
  plain: matte('#ffffff'), lump: matte('#f1f6fb'),
  sea: matte('#0d4a63', { roughness: 0.12 }),
  neon: matte('#ffffff', { roughness: 0.5 }),                       // lamps, signs and lit windows
  tower: matte('#ffffff', { roughness: 0.5 }),
  crowd: matte('#ffffff', { vertexColors: true }),
  bumper: matte('#9aa4ad'),
  glass: matte('#22313f', { side: THREE.DoubleSide }),
  rubber: matte('#1d2126'),
  trim: matte('#2b3138'), under: matte('#1b2026', { roughness: 0.7, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 }),
  hub: matte('#dfe4e8'),
  headlight: matte('#fff6d8', { emissive: '#fff1c4', emissiveIntensity: 0.4 }),
  taillight: matte('#c01a16', { emissive: '#ff2a1c', emissiveIntensity: 2.2 }),
  pole: matte('#e8622c'),
};
/** Lets a material know where the car is hurt: `vHurt` from 0 to 1, and `vPart`, the place on the car. A part that was never hit has no such numbers, which reads as 0. */
export const HURT = {
  vertex: (s) => s.replace('#include <common>', '#include <common>\nattribute float hurt; varying float vHurt; varying vec3 vPart;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHurt = hurt; vPart = position;'),
  noise: /* glsl */`varying float vHurt; varying vec3 vPart;
    float hurtDice(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    float hurtNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); vec2 o = vec2(0.0, 1.0);
      return mix(mix(mix(hurtDice(i), hurtDice(i + o.yxx), f.x), mix(hurtDice(i + o.xyx), hurtDice(i + o.yyx), f.x), f.y), mix(mix(hurtDice(i + o.xxy), hurtDice(i + o.yxy), f.x), mix(hurtDice(i + o.xyy), hurtDice(i + o.yyy), f.x), f.y), f.z); }`,
};
/** Marks the cars in the picture's alpha, so that the motion blur can tell them from the road. Where the car is hurt, parts are scuffed and lamps go out. */
export const markCar = (sh) => {
  sh.vertexShader = HURT.vertex(sh.vertexShader);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${HURT.noise}`)
    .replace('#include <color_fragment>', '#include <color_fragment>\nif (vHurt > 0.02) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.155, 0.15), vHurt * 0.6 * smoothstep(0.45, 0.7, hurtNoise(vPart * vec3(30.0, 60.0, 14.0))));')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - 0.85 * smoothstep(0.25, 0.6, vHurt);')
    .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.0;');
};
/** Glass breaks in lines that run from where it was hit, with rings around it. */
const crack = (sh) => {
  markCar(sh);
  sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', /* glsl */`#include <dithering_fragment>
    if (vHurt > 0.03) {
      // The edges between cells of two sizes: small pieces near the hit, long cracks further away.
      float line = 0.0;
      for (int k = 0; k < 2; k++) {
        vec3 p = vPart * (k == 0 ? 7.0 : 19.0), id = floor(p), f = fract(p); float a = 9.0, b = 9.0;
        for (int i = 0; i < 27; i++) { vec3 o = vec3(i % 3, (i / 3) % 3, i / 9) - 1.0, q = id + o; float d = length(o + vec3(hurtDice(q), hurtDice(q + 7.1), hurtDice(q + 3.3)) - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
        float w = fwidth(b - a) + 0.012;
        line = max(line, (1.0 - smoothstep(w * 0.4, w * 1.4, b - a)) * (k == 0 ? smoothstep(0.03, 0.2, vHurt) : smoothstep(0.3, 0.6, vHurt)));
      }
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.62, 0.68, 0.7) * (0.35 + 0.65 * max(dot(gl_FragColor.rgb, vec3(0.5)), 0.35)) * 1.4, line * 0.85);
    }`);
};
// Glass one can look through: always 55% of itself over what is behind it, whatever its alpha says (that one belongs to the motion blur).
mat.window = matte('#0d141b', { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendAlpha: 0.6, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
Object.assign(mat, { seat: matte('#8d2a22', { roughness: 0.75 }), helmet: matte('#f4f6f8', { roughness: 0.25 }), visor: matte('#11161c', { roughness: 0.08 }), suit: matte('#27313d'), glove: matte('#b8342a', { roughness: 0.8 }), white: matte('#eef1f4'), brake: matte('#c8372b', { roughness: 0.5 }), signal: matte('#b5561a', { roughness: 0.3 }), mirror: matte('#c9d6e0'), lens: matte('#d5dee6', { roughness: 0.12, metalness: 0.7, emissive: '#fff1c4', emissiveIntensity: 0.12 }), plate: matte('#e9edf0', { roughness: 0.5 }) });
for (const m of [mat.window, mat.seat, mat.helmet, mat.visor, mat.suit, mat.glove, mat.white, mat.brake, mat.signal, mat.mirror, mat.lens, mat.plate, mat.under, mat.leather = matte('#2b3037', { roughness: 0.7 }), mat.gauge = matte('#0a1016', { emissive: '#6fc8ff', emissiveIntensity: 0.55 }), mat.carbon = matte('#14161a'), mat.accent = matte('#b87333'), mat.bumper, mat.glass, mat.rubber, mat.trim, mat.hub, mat.headlight, mat.taillight]) m.onBeforeCompile = markCar;
mat.window.onBeforeCompile = mat.glass.onBeforeCompile = crack;
/** How every surface shines when the roughness is on. */
export const shiny = [
  [mat.ice, { roughness: 0.08 }], [mat.glass, { roughness: 0.05 }], [mat.rubber, { roughness: 0.9 }], [mat.trim, { roughness: 0.6 }],
  [mat.bumper, { roughness: 0.2, metalness: 1, color: '#e3e8ec' }], [mat.hub, { roughness: 0.35, metalness: 0.7 }],
  [mat.window, { roughness: 0.03 }], [mat.white, { roughness: 0.3 }], [mat.mirror, { roughness: 0.05, metalness: 1 }],
  [mat.headlight, { roughness: 0.2 }], [mat.taillight, { roughness: 0.25 }], [mat.rock, { roughness: 0.75 }], [mat.carbon, { roughness: 0.3 }], [mat.accent, { roughness: 0.25, metalness: 0.9 }], [mat.pole, { roughness: 0.5 }],
];
export function setShine(on) {
  for (const row of shiny) {
    const [m, wet] = row;
    row[2] ??= Object.fromEntries(Object.keys(wet).map((k) => [k, k === 'color' ? '#' + m.color.getHexString() : m[k]]));
    for (const [k, v] of Object.entries(on ? wet : row[2])) if (k === 'color') m.color.set(v); else m[k] = v;
    m.needsUpdate = true;
  }
}
