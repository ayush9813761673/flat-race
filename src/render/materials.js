// Materials. What needs a shader of its own gets it in the file that draws it.
import * as THREE from 'three';
import { leafPic } from './textures.js';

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
  leaf: matte('#ffffff', { vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.5, roughness: 0.75, map: leafPic }),
  rock: matte('#8a95a1', { flatShading: true }),
  mountain: matte('#e9f1f8', { flatShading: true, side: THREE.DoubleSide }),
  peak: matte('#ffffff', { vertexColors: true, side: THREE.DoubleSide }),
  plain: matte('#ffffff'), lump: matte('#f1f6fb'),
  sea: matte('#0d4a63', { roughness: 0.12 }),
  neon: matte('#ffffff', { roughness: 0.5 }),                       // lamps, signs and lit windows
  tower: matte('#ffffff', { roughness: 0.5 }),
  crowd: matte('#ffffff', { vertexColors: true, flatShading: true }),
  bumper: matte('#9aa4ad'),
  glass: matte('#22313f', { side: THREE.DoubleSide }),
  rubber: matte('#1d2126'),
  trim: matte('#2b3138'), under: matte('#1b2026', { roughness: 0.7, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 }),
  hub: matte('#dfe4e8'),
  headlight: matte('#fff6d8', { emissive: '#fff1c4', emissiveIntensity: 0.4 }),
  taillight: matte('#c01a16', { emissive: '#ff2a1c', emissiveIntensity: 2.2 }),
  pole: matte('#e8622c'),
};
/** Marks the cars in the picture's alpha, so that the motion blur can tell them from the road. */
export const markCar = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.0;'); };
// Glass one can look through: always 55% of itself over what is behind it, whatever its alpha says (that one belongs to the motion blur).
mat.window = matte('#0d141b', { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendAlpha: 0.6, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
Object.assign(mat, { seat: matte('#8d2a22', { roughness: 0.75 }), helmet: matte('#f4f6f8', { roughness: 0.25 }), visor: matte('#11161c', { roughness: 0.08 }), suit: matte('#27313d'), glove: matte('#b8342a', { roughness: 0.8 }), white: matte('#eef1f4'), brake: matte('#c8372b', { roughness: 0.5 }), signal: matte('#b5561a', { roughness: 0.3 }), mirror: matte('#c9d6e0'), lens: matte('#d5dee6', { roughness: 0.12, metalness: 0.7, emissive: '#fff1c4', emissiveIntensity: 0.12 }), plate: matte('#e9edf0', { roughness: 0.5 }) });
for (const m of [mat.window, mat.seat, mat.helmet, mat.visor, mat.suit, mat.glove, mat.white, mat.brake, mat.signal, mat.mirror, mat.lens, mat.plate, mat.under, mat.leather = matte('#2b3037', { roughness: 0.7 }), mat.gauge = matte('#0a1016', { emissive: '#6fc8ff', emissiveIntensity: 0.55 }), mat.carbon = matte('#14161a'), mat.accent = matte('#b87333'), mat.bumper, mat.glass, mat.rubber, mat.trim, mat.hub, mat.headlight, mat.taillight]) m.onBeforeCompile = markCar;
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
