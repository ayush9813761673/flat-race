// Keys and touch.
import { max, min, clamp, sign, abs } from '../util/math.js';
import { $, phone } from '../env.js';
import { online, race } from '../state.js';
import { wakeSound, sound } from '../audio/sound.js';
import { nextView } from '../render/camera.js';
import { start, tellMe } from '../race/rules.js';
import { dance, doors, flash } from '../cars/moves.js';
import { nextSong } from '../audio/music.js';
import { click } from '../audio/clicks.js';
import { closeTitle, showSong, titled, wipe } from './feel.js';
import { turnCar } from './menu.js';
import { quit } from './card.js';
import { pad, readPad, rumble } from './gamepad.js';
import { mouse } from './mouse.js';
import { me } from '../cars/cars.js';
import { SURFACES } from '../physics/surface.js';
import { openPhoto, photo } from '../modes/photo.js';
import { play, replay } from '../modes/replay.js';
import { inCareer } from '../modes/career.js';
import { backToRoad, roaming, visit } from '../modes/roam.js';
import { atlas } from './hud.js';
import { openChat, pressMic } from './chat.js';
import { WORDS, setWord, toggleAll } from './effects.js';

export const keys = new Set(), touch = { gas: 0, brake: 0, hand: 0, steer: 0, nitro: 0, horn: 0 };
let shift = 0;                               // the gear the player just asked for: +1 or -1
/** What the player wants right now, from the keys, the screen and a gamepad. */
export function player() {
  const turn = +(keys.has('ArrowRight') || keys.has('KeyD')) - +(keys.has('ArrowLeft') || keys.has('KeyA')), gear = shift;
  shift = 0;
  return {
    gas: max(touch.gas, pad.gas, mouse.gas, +(keys.has('ArrowUp') || keys.has('KeyW'))), brake: max(touch.brake, pad.brake, mouse.brake, +(keys.has('ArrowDown') || keys.has('KeyS'))),
    steer: clamp(touch.steer + pad.steer + mouse.steer + turn, -1, 1), hand: max(touch.hand, pad.hand, +keys.has('Space')), analog: !turn, shift: gear,
    nitro: +(touch.nitro || mouse.nitro || pad.nitro || keys.has('KeyN') || keys.has('ShiftLeft') || keys.has('ShiftRight')),
  };
}
/** Is the horn pressed? */
export const horn = () => !!(touch.horn || pad.horn || keys.has('KeyG'));
/** How far the gas is pressed. */
export const pedal = () => max(touch.gas, pad.gas, mouse.gas, +(keys.has('ArrowUp') || keys.has('KeyW')));
/** Lets the gamepad feel hits, kerbs and slides. */
export function shakePad() {
  const b = me.sim;
  if (!b || race.state !== 'go') return;
  const kerb = b.wheels.some((w) => w.surface === SURFACES.kerb) ? 0.35 : 0;
  rumble(max(b.hit, b.landed, kerb * min(abs(b.speed) / 20, 1)), clamp((b.slide - 1.5) / 8, 0, 0.8));
}
/** Is the player looking back? */
export const looksBack = () => keys.has('KeyB') || pad.look;
/** Once for every picture: buttons of the gamepad. */
export function readButtons() {
  readPad();
  const { asks } = pad;
  if (titled()) { if (Object.values(asks).some(Boolean)) closeTitle(); return; }
  if (asks.up) shift = 1;
  if (asks.down) shift = -1;
  if (asks.view) nextView();
  if (asks.go && roaming()) visit();
  if (asks.menu && race.state !== 'ready') quit();
  if (asks.go && !online.room && (!inCareer() || race.event) && race.state !== 'replay' && race.state !== 'go' && race.state !== 'count' && !$('card').hidden && !$(race.state === 'done' ? 'again' : 'go').disabled) { click('launch'); wipe(start); }
}

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLInputElement) return;
  const onButton = e.target instanceof HTMLButtonElement;
  if (e.code.startsWith('Arrow') || (e.code === 'Space' && !onButton)) e.preventDefault();
  if (e.repeat) return;
  wakeSound();
  keys.add(e.code);
  if (roaming() && !photo.on) { if (e.code === 'KeyR') return backToRoad(); if (e.code === 'Enter' && visit()) return e.preventDefault(); if (e.code === 'Tab') { e.preventDefault(); return atlas(); } }
  if (!online.room && !photo.on && (!inCareer() || race.event) && race.state !== 'replay' && (e.code === 'KeyR' || (race.state === 'ready' && e.code === 'ArrowUp' && !document.querySelector('[data-view="home"]').hidden && !$('card').hidden))) { click('launch'); if (race.state === 'ready') wipe(start); else start(); }
  // In the menu the arrows to the sides turn to the next car.
  if (/^Arrow(Left|Right)$/.test(e.code) && race.state === 'ready' && !$('pick').hidden && !$('carturn').hidden && !$('card').hidden) turnCar(e.code === 'ArrowLeft' ? -1 : 1);
  if (e.code === 'KeyP') openPhoto();
  if (e.code === 'KeyC' && !photo.on) nextView();
  if (e.code === 'KeyE') shift = 1;
  if (e.code === 'KeyQ') shift = -1;
  if (e.code === 'Escape' && race.state !== 'ready') { click('back'); quit(); }
  if (e.code === 'KeyM') sound.on = !sound.on;
  if (e.code === 'KeyF') flash(me);
  if (e.code === 'KeyY' && online.room) { e.preventDefault(); keys.clear(); openChat(); }
  if (e.code === 'KeyK') pressMic();
  if (e.code === 'KeyT') dance(me);
  if (e.code === 'KeyV') doors(me);
  if (e.code === 'KeyJ') { const name = nextSong(); if (phone) tellMe(`Song: ${name}`); else showSong(); }
  if (e.code === 'KeyH') $('words').hidden = !$('words').hidden;
  // The effects are always on. Their keys only work while the list of switches is open, so that nobody loses one by accident.
  if (!$('words').hidden && /^Digit[1-9]$/.test(e.code)) { const w = WORDS[e.code[5] - 1]; if (w) { w.picked = true; setWord(w, !w.on); } }
  if (!$('words').hidden && e.code === 'Digit0') toggleAll();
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
  for (const name of ['gas', 'brake', 'hand', 'nitro', 'horn']) {
    const b = $(name === 'horn' ? 't-horn' : name), set = (v) => (e) => { e.preventDefault(); if (v) { wakeSound(); b.setPointerCapture(e.pointerId); } touch[name] = v; b.classList.toggle('held', !!v); };
    b.addEventListener('pointerdown', set(1));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, set(0));
  }
  addEventListener('contextmenu', (e) => { if (phone) e.preventDefault(); });
  $('t-view').onclick = nextView;
  $('t-look').onclick = () => { $('words').hidden = !$('words').hidden; };
  $('t-sound').onclick = () => { wakeSound(); sound.on = !sound.on; $('t-sound').setAttribute('aria-pressed', sound.on); };
  // One button for all moves: lights while you drive, doors and a dance when you stand.
  $('t-moves').onclick = () => { if (abs(me.u) > 3 || me.spec.open) flash(me); else if (!doors(me)) dance(me); };
  $('t-menu').onclick = quit;
  $('t-road').onclick = backToRoad;
  $('visit').onclick = () => { visit(); $('visit').blur(); };
  $('plan').onclick = () => { if (roaming()) atlas(); };
}
// The bar under a replay.
$('f-slow').onclick = () => { replay.speed = replay.speed === 1 ? 0.3 : 1; $('f-slow').setAttribute('aria-pressed', replay.speed !== 1); };
$('f-view').onclick = nextView;
$('f-photo').onclick = $('t-photo').onclick = () => openPhoto();
$('f-again').onclick = play;
$('f-close').onclick = quit;
