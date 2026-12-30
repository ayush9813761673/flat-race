// Materials. What needs a shader of its own gets it in the file that draws it.
import * as THREE from 'three';

// Every map is a closed circuit: a length in metres and a few points the road runs through, plus how the place looks.
// server.js knows the lengths too; its test checks that they agree.
export const col = (hex) => new THREE.Color(hex);

export const matte = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0, ...more });
export const mat = {
  snow: matte('#ffffff'),
  ice: matte('#b9d9ec'),
  tree: matte('#ffffff', { vertexColors: true, flatShading: true }),
  rock: matte('#8a95a1', { flatShading: true }),
  mountain: matte('#e9f1f8', { flatShading: true, side: THREE.DoubleSide }),
  plain: matte('#ffffff'), lump: matte('#f1f6fb'),
  sea: matte('#0d4a63', { roughness: 0.12 }),
  neon: matte('#ffffff', { roughness: 0.5 }),                       // lamps, signs and lit windows
  tower: matte('#ffffff', { roughness: 0.5 }),
  crowd: matte('#ffffff', { vertexColors: true, flatShading: true }),
  bumper: matte('#9aa4ad'),
  glass: matte('#22313f', { side: THREE.DoubleSide }),
  rubber: matte('#1d2126'),
  trim: matte('#2b3138'),
  hub: matte('#dfe4e8'),
  headlight: matte('#fff6d8', { emissive: '#fff1c4', emissiveIntensity: 0.4 }),
  taillight: matte('#c01a16', { emissive: '#ff2a1c', emissiveIntensity: 2.2 }),
  pole: matte('#e8622c'),
};
/** Marks the cars in the picture's alpha, so that the motion blur can tell them from the road. */
export const markCar = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.0;'); };
for (const m of [mat.leather = matte('#2b3037', { roughness: 0.7 }), mat.gauge = matte('#0a1016', { emissive: '#6fc8ff', emissiveIntensity: 0.55 }), mat.carbon = matte('#14161a'), mat.accent = matte('#b87333'), mat.bumper, mat.glass, mat.rubber, mat.trim, mat.hub, mat.headlight, mat.taillight]) m.onBeforeCompile = markCar;
/** How every surface shines when the roughness is on. */
export const shiny = [
  [mat.ice, { roughness: 0.08 }], [mat.glass, { roughness: 0.05 }], [mat.rubber, { roughness: 0.9 }], [mat.trim, { roughness: 0.6 }],
  [mat.bumper, { roughness: 0.2, metalness: 1, color: '#e3e8ec' }], [mat.hub, { roughness: 0.35, metalness: 0.7 }],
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
