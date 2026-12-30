// The switches of the picture. An effect is one line in WORDS.
import { $, phone } from '../env.js';
import { setDeep, M, deep } from '../maps/course.js';
import { cam } from '../state.js';
import { light, beams } from '../render/renderer.js';
import { setShine, mat } from '../render/materials.js';
import { snowUniforms } from '../render/groundShader.js';
import { mirror } from '../render/lake.js';
import { powder, rockBump } from '../render/propMaterials.js';
import { seatProps, props } from '../maps/scenery.js';
import { snow } from '../maps/build.js';
import { spray } from '../render/spray.js';
import { setLight } from '../render/light.js';
import { shadePass, join, beamPass, blurPass, glow, grade } from '../render/passes.js';

// One line for every step: { name: 'Procedural noise', on: true, set(on) { ... } }.
// set(on) must really turn the step on and off while the game runs.
export const WORDS = [
  { name: 'Procedural noise', on: true, set(on) { setDeep(on); snowUniforms.uNoise.value = +on; powder.value = +(on && !!M.snow); snow.lift(deep); seatProps(); if (props.lumps) props.lumps.visible = on; } },
  { name: 'Normal maps', on: true, set(on) { snowUniforms.uBump.value = rockBump.value = +on; } },
  { name: 'Roughness map', on: true, set(on) { snowUniforms.uShine.value = +on; setShine(on); light.shine = on; setLight(); } },
  { name: 'Ambient occlusion', on: true, set(on) { shadePass.enabled = on; join.uniforms.uShade.value = snowUniforms.uHeavy.value = +on; } },
  { name: 'HDRI sky', on: true, set(on) { light.evening = on; setLight(); } },
  { name: 'Soft shadows', on: true, set(on) { light.shadows = on; setLight(); } },
  { name: 'Planar reflection', on: true, set(on) { mirror.on = on; mirror.uniforms.uMirror.value = +on; } },
  { name: 'Subsurface scattering', on: true, set(on) { snowUniforms.uGlow.value = +on; } },
  { name: 'Particles', on: true, set(on) { spray.on = spray.mesh.visible = on; } },
  { name: 'Volumetric light', on: true, set(on) { beamPass.enabled = on; join.uniforms.uBeam.value = +on; for (const b of beams) b.intensity = on ? 24 * M.beams : 0; mat.headlight.emissiveIntensity = on ? 0.4 + 2.6 * M.beams : 0.4; } },
  { name: 'Motion blur', on: true, set(on) { blurPass.enabled = cam.rush = on; cam.jump = true; } },
  { name: 'Color grade', on: true, set(on) { glow.enabled = on; grade.uniforms.uGrade.value = +on; } },
  { name: 'Fresh tire marks', on: true, set(on) { snowUniforms.uMarks.value = +on; } },
];
export function setWord(w, on) {
  w.on = on;
  w.set(on);
  w.button.setAttribute('aria-pressed', on);
}
export function toggleAll() {
  const on = !WORDS.some((w) => w.on);
  for (const w of WORDS) setWord(w, on);
}
/** Makes the buttons and sets every switch. Needs a map that is built. */
export function setUpEffects() {
  WORDS.forEach((w, i) => {
    w.button = document.createElement('button');
    w.button.textContent = `${i + 1}  ${w.name}`;
    w.button.onclick = () => { w.picked = true; setWord(w, !w.on); w.button.blur(); };
    $('words').append(w.button);
    // A phone starts without the three dearest ones. A tap switches them on.
    setWord(w, w.on && !(phone && ['Ambient occlusion', 'Planar reflection', 'Volumetric light'].includes(w.name)));
  });
  $('words').hidden = phone;
}
