// The switches of the picture. An effect is one line in WORDS.
import { $, phone } from '../env.js';
import { setDeep, M, deep } from '../maps/course.js';
import { cam, settings, store } from '../state.js';
import { reach } from '../maps/reach.js';
import { light, beams, chip, setSharp } from '../render/renderer.js';
import { LAST, guess, makePace } from '../render/pace.js';
import { thinWoods } from '../maps/plants.js';
import { setShine, mat } from '../render/materials.js';
import { snowUniforms } from '../render/groundShader.js';
import { mirror } from '../render/lake.js';
import { powder, rockBump } from '../render/propMaterials.js';
import { seatProps, props } from '../maps/scenery.js';
import { snow } from '../maps/build.js';
import { spray } from '../render/spray.js';
import { setLight, setShadowSize } from '../render/light.js';
import { shadePass, join, beamPass, blurPass, glow, grade, setWork } from '../render/passes.js';

// One line for every step: { name: 'Procedural noise', on: true, set(on) { ... } }.
// set(on) must really turn the step on and off while the game runs.
export const WORDS = [
  { name: 'Procedural noise', on: true, set(on) { setDeep(on); snowUniforms.uNoise.value = +on; powder.value = on ? M.snow ? 1 : M.cover ?? 0 : 0; snow.lift(deep); seatProps(); if (props.lumps) props.lumps.visible = on; } },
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
  });
  $('words').hidden = true;                                  // H or the button Effects shows them
  setQuality(settings.quality ?? 'auto');
}
/**
 * The steps of the picture, from everything to the lightest. The effects stay on as long as they can: first the picture gets fewer points and each effect does less work.
 * `sharp` and `most`: points drawn for each point of the page, and millions of them in all. `edges`, `fog`, `blur`, `shade`, `mirrored`: see setWork(). `shadow`: points along the shadow picture.
 */
const AO = 'Ambient occlusion', FOG = 'Volumetric light', MIRROR = 'Planar reflection', BLUR = 'Motion blur';
const STEPS = [
  { sharp: 2, most: 9, edges: 4, fog: 30, fogSize: 0.5, blur: 16, shade: 2, mirrored: 0.5, shadow: 4096, near: 130, grass: 95, woods: 1, people: 1, fine: 1, off: [] },
  { sharp: 1.5, most: 3.7, edges: 4, fog: 26, fogSize: 0.5, blur: 14, shade: 2, mirrored: 0.5, shadow: 4096, near: 75, grass: 58, woods: 1, people: 1, fine: 1, off: [] },
  { sharp: 1.25, most: 2.1, edges: 4, fog: 18, fogSize: 0.4, blur: 10, shade: 2.5, mirrored: 0.4, shadow: 2048, near: 60, grass: 46, woods: 0.8, people: 0.8, fine: 1, off: [] },
  { sharp: 1, most: 1.5, edges: 2, fog: 12, fogSize: 0.33, blur: 8, shade: 3, mirrored: 0.33, shadow: 2048, near: 42, grass: 34, woods: 0.6, people: 0.6, fine: 1, off: [] },
  { sharp: 1, most: 1.05, edges: 2, fog: 10, fogSize: 0.3, blur: 6, shade: 3, mirrored: 0.25, shadow: 2048, near: 30, grass: 24, woods: 0.45, people: 0.45, fine: 0, off: [AO] },
  { sharp: 1, most: 0.75, edges: 0, fog: 10, fogSize: 0.3, blur: 6, shade: 3, mirrored: 0.25, shadow: 1024, near: 12, grass: 16, woods: 0.3, people: 0.3, fine: 0, off: [AO, FOG, MIRROR, BLUR] },
  { sharp: 1, most: 0.5, edges: 0, fog: 10, fogSize: 0.3, blur: 6, shade: 3, mirrored: 0.25, shadow: 1024, near: 0, grass: 0, woods: 0.2, people: 0.2, fine: 0, off: [AO, FOG, MIRROR, BLUR] },
];
/** What the player can pick. Automatic finds the best step that still runs smoothly, see render/pace.js. */
export const QUALITY = { auto: { name: 'Automatic' }, low: { name: 'Low', step: 5 }, medium: { name: 'Medium', step: 3 }, high: { name: 'High', step: 1 }, ultra: { name: 'Ultra', step: 0 } };
export const quality = { now: 'auto', step: -1 };
/** Automatic starts where it was the last time with this graphics chip, or with a guess. */
const known = store.get('pace');
export const pace = makePace(known?.chip === chip && known.step >= 0 && known.step <= LAST ? known.step : guess(chip, phone));
function setStep(i) {
  const q = STEPS[i], first = quality.step < 0;
  quality.step = i;
  setWork(q); setShadowSize(phone ? Math.min(2048, q.shadow) : q.shadow);
  setSharp(q.sharp, q.most);
  Object.assign(reach, { near: q.near, grass: phone ? Math.min(30, q.grass) : q.grass, woods: q.woods, people: q.people });
  thinWoods(); snowUniforms.uFine.value = q.fine;
  document.body.classList.toggle('plain', i >= 3);
  for (const w of WORDS) { const on = !q.off.includes(w.name); if (first || !w.picked && w.on !== on) setWord(w, on); }        // what the player switched with H stays
}
export function setQuality(id) {
  quality.now = QUALITY[id] ? id : 'auto';
  for (const w of WORDS) w.picked = false;
  quality.step = -1;
  setStep(QUALITY[quality.now].step ?? pace.step);
  pace.wait();
}
/** Once for every picture. `calm`: nobody is racing. */
export function keepPace(dt, calm) {
  if (quality.now !== 'auto') return;
  const step = pace.tick(dt, calm);
  if (step === null) return;
  setStep(step); store.set('pace', { chip, step });
}
