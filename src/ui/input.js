// Keys and touch.
import { max, clamp, sign, abs } from '../util/math.js';
import { $, phone } from '../env.js';
import { online, race } from '../state.js';
import { wakeSound, sound } from '../audio/sound.js';
import { nextView } from '../render/camera.js';
import { start } from '../race/rules.js';
import { quit } from './card.js';
import { WORDS, setWord, toggleAll } from './effects.js';

export const keys = new Set(), touch = { gas: 0, brake: 0, hand: 0, steer: 0 };
export const player = () => ({
  gas: max(touch.gas, +(keys.has('ArrowUp') || keys.has('KeyW'))), brake: max(touch.brake, +(keys.has('ArrowDown') || keys.has('KeyS'))),
  steer: clamp(touch.steer + +(keys.has('ArrowRight') || keys.has('KeyD')) - +(keys.has('ArrowLeft') || keys.has('KeyA')), -1, 1), hand: max(touch.hand, +keys.has('Space')),
});

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLInputElement) return;
  const onButton = e.target instanceof HTMLButtonElement;
  if (e.code.startsWith('Arrow') || (e.code === 'Space' && !onButton)) e.preventDefault();
  if (e.repeat) return;
  wakeSound();
  keys.add(e.code);
  if (!online.room && (e.code === 'KeyR' || (race.state === 'ready' && e.code === 'ArrowUp' && !document.querySelector('[data-view="home"]').hidden && !$('card').hidden))) start();
  if (e.code === 'KeyC') nextView();
  if (e.code === 'Escape' && race.state !== 'ready') quit();
  if (e.code === 'KeyM') sound.on = !sound.on;
  if (e.code === 'KeyH') $('words').hidden = !$('words').hidden;
  if (/^Digit[1-9]$/.test(e.code)) { const w = WORDS[e.code[5] - 1]; if (w) { w.picked = true; setWord(w, !w.on); } }
  if (e.code === 'Digit0') toggleAll();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

// Left thumb: slide sideways to steer, from wherever it lands. Right thumb: the pedals.
document.body.classList.toggle('phone', phone);
{
  const pad = $('pad'), knob = $('knob');
  let from = null;
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); wakeSound(); pad.setPointerCapture(e.pointerId); const b = pad.getBoundingClientRect(); from = { id: e.pointerId, x: e.clientX }; knob.style.left = e.clientX - b.left + 'px'; knob.style.top = e.clientY - b.top + 'px'; pad.classList.add('held'); });
  pad.addEventListener('pointermove', (e) => { if (from?.id !== e.pointerId) return; const x = clamp((e.clientX - from.x) / 64, -1, 1); touch.steer = sign(x) * abs(x) ** 1.35; knob.style.setProperty('--x', x * 64 + 'px'); });
  const free = (e) => { if (from?.id !== e.pointerId) return; from = null; touch.steer = 0; knob.style.setProperty('--x', '0px'); pad.classList.remove('held'); };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, free);
  for (const name of ['gas', 'brake', 'hand']) {
    const b = $(name), set = (v) => (e) => { e.preventDefault(); if (v) { wakeSound(); b.setPointerCapture(e.pointerId); } touch[name] = v; b.classList.toggle('held', !!v); };
    b.addEventListener('pointerdown', set(1));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, set(0));
  }
  addEventListener('contextmenu', (e) => { if (phone) e.preventDefault(); });
  $('t-view').onclick = nextView;
  $('t-look').onclick = () => { $('words').hidden = !$('words').hidden; };
  $('t-sound').onclick = () => { wakeSound(); sound.on = !sound.on; $('t-sound').setAttribute('aria-pressed', sound.on); };
  $('t-menu').onclick = quit;
}
