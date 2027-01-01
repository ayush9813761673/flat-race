// What makes the buttons and pages feel alive: sounds for every press, the first screen, the wipe into a race, the start lights and what slides in.
import { $, asked, phone } from '../env.js';
import { clamp, floor } from '../util/math.js';
import { race } from '../state.js';
import { sound, wakeSound } from '../audio/sound.js';
import { click } from '../audio/clicks.js';
import { songName } from '../audio/music.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');
/** Plays the animation of a class again, from its start. */
export function again(e, name) { e.classList.remove(name); void e.offsetWidth; e.classList.add(name); }
const OUT = 'cubic-bezier(.16, 1, .3, 1)';
/** The parts of a page come in one after the other, from the side of the panel. */
export function enter(...boxes) {
  if (still.matches) return;
  let n = 0;
  for (const box of boxes) if (!box.hidden) for (const e of box.children) {
    if (e.hidden || n > 24) continue;
    const far = e.id === 'garage';
    e.animate([{ opacity: 0, transform: far ? 'translateX(140px)' : 'translateX(-70px) skewX(8deg)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: far ? 120 : 30 * n++, easing: OUT, fill: 'backwards' });
  }
}
/** A new name slides in from the side one asked for. */
function slide(e, by) { if (!still.matches) e.animate([{ transform: `translateX(${by * 60}px) skewX(${by * -12}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: OUT }); }

let busy = false;
/** A kerb and asphalt go over the screen. `work` is done while nothing can be seen. */
export async function wipe(work) {
  if (busy) return;
  if (still.matches || document.hidden) return work();
  busy = true;
  const e = $('wipe'), at = (x) => ({ transform: `translateX(${x}%) skewX(-16deg)` });
  e.style.visibility = 'visible';
  try {
    await Promise.race([e.animate([at(-112), at(0)], { duration: 260, easing: 'cubic-bezier(.5, 0, .9, .6)', fill: 'forwards' }).finished, new Promise((r) => setTimeout(r, 600))]);
    work();
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
  } finally {
    busy = false;
    const out = e.animate([at(0), at(112)], { duration: 420, easing: 'cubic-bezier(.2, .5, .3, 1)', fill: 'forwards' });
    const end = () => { if (!busy) { for (const a of e.getAnimations()) a.cancel(); e.style.visibility = ''; } };
    out.finished.then(end, end);
  }
}

/** What a button sounds like. */
function voice(b) {
  const d = b.dataset, by = Number(d.mode ?? d.map ?? d.car ?? d.shop ?? d.pattern ?? d.wing);
  if (by) return by < 0 ? 'prev' : 'next';
  if (['go', 'again', 'begin'].includes(b.id)) return 'launch';
  if (['back', 'home', 'quit', 'l-done', 't-menu', 'f-close', 'p-close', 'out'].includes(b.id) || 'home' in d) return 'back';
  if (['paint', 'friends', 'create', 'watch', 't-photo', 'f-photo'].includes(b.id) || 'settings' in d) return 'open';
  return b.parentElement?.closest('.choice, .inks, #words') ? 'pick' : 'press';
}
addEventListener('pointerdown', wakeSound, true);
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('button');
  if (!b || b.id === 'title' || b.disabled) return;
  const name = voice(b);
  click(name);
  if (b.closest('#card, #film, #shoot')) { again(b, 'hit'); setTimeout(() => b.classList.remove('hit'), 380); }
  if (name === 'prev' || name === 'next') slide(b.parentElement.querySelector('div'), name === 'next' ? 1 : -1);
}, true);
document.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse') return;
  const b = e.target.closest?.('button');
  if (b && !b.disabled && b.id !== 'title' && !b.contains(e.relatedTarget)) click('over', 0.04);
});
document.addEventListener('focusin', (e) => { if (e.target.matches?.('#card button:focus-visible')) click('over', 0.04); });

// ── The first screen ──
const title = $('title');
export const titled = () => document.body.classList.contains('title');
/** Away with the first screen: now the sound may play too. */
export function closeTitle(quiet) {
  if (!titled() || title.classList.contains('loading') && !quiet) return;
  document.body.classList.remove('title');
  if (quiet) return title.remove();
  wakeSound(); click('launch');
  title.classList.add('gone');
  setTimeout(() => title.remove(), 650);
  $('card').focus?.();
  for (const a of $('card').getAnimations({ subtree: true })) { a.cancel(); a.play(); }
  enter($('card'));
}
/** The game is ready. Who comes with a link goes right on. */
export function openTitle() {
  title.classList.remove('loading');
  if ([...asked.keys()].length && !asked.has('title')) return closeTitle(true);
  title.querySelector('span').textContent = phone ? 'Tap to start' : 'Press any key';
}
title.onclick = () => closeTitle();
addEventListener('keydown', (e) => {
  if (!titled() || e.metaKey || e.ctrlKey || e.altKey || ['Shift', 'Tab'].includes(e.key)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  closeTitle();
}, true);

// ── The lights over the start ──
const lights = $('lights'), lamps = [...lights.children];
let lit = -1, green = 0;
export function showLights() {
  if (race.state === 'count' && race.count <= 0.06 && lit > 0) return;      // all five are on: the next picture is the start
  const on = race.state === 'count' && race.count > 0.06, n = on ? clamp(floor((3 - race.count) / 0.5), 0, 5) : race.state === 'go' && race.clock < 0.8 && lit > 0 ? 6 : 0;
  if (n === 6 ? !green : green) { green = +(n === 6); lights.classList.toggle('green', !!green); if (green) click('green'); }
  lights.classList.toggle('on', on || !!green);
  if (n === lit || n === 6) return;
  if (n > lit && n > 0) click('lamp');
  lit = n;
  lamps.forEach((e, i) => e.classList.toggle('lit', i < n));
}
/** The name of the song, for a few seconds. */
export function showSong() {
  document.querySelector('#song')?.remove();
  if (!sound.ctx || !sound.on) return;
  const e = document.createElement('div'), bars = document.createElement('span'), name = document.createElement('b');
  e.id = 'song'; name.textContent = songName(); bars.append(...[1, 2, 3, 4].map(() => document.createElement('i')));
  e.append(bars, name); document.body.append(e);
  setTimeout(() => e.remove(), 5000);
}
