// Painting your car: paint, stripes and rims. Every car keeps its own look on this device, and friends see it.
import { $ } from '../env.js';
import { lookOf, online, picked, race, setLook } from '../state.js';
import { lineUp } from '../race/rules.js';
import { say } from '../net/cars.js';
import { view, HOME } from './card.js';
import { me } from '../cars/cars.js';
import * as moves from '../cars/moves.js';
import { PATTERNS, RIMS, WINGS } from '../../shared/catalog.js';

const PAINTS = { Red: '#d8382b', Orange: '#e8701a', Yellow: '#f0b323', Lime: '#8cc63f', Green: '#1f6b45', Turquoise: '#1fa7a0', 'Light blue': '#5cb3e6', Blue: '#2456b8', 'Dark blue': '#14284f', Purple: '#6a3bb0', Pink: '#e0508f', Brown: '#6b4630', Silver: '#aab2b9', Grey: '#4b545c', Black: '#121417', White: '#eef1f4' };
const STRIPES = ['None', 'Two along the middle', 'Rally slash', 'One beside the middle', 'Dark lower half', 'Wedge', 'Thin line', 'Two lines on the doors', 'Two colours'];
const WING_NAMES = { none: 'No wing', lip: 'Small lip', track: 'Track wing', double: 'Double wing' };
const INK = { silver: '#c9d0d6', black: '#15181b', copper: '#b87333', white: '#eef1f4', red: '#b3201a', gold: '#c9a23a', blue: '#1f58b8' };
const now = () => lookOf(picked.car) ?? {};
function change(what) {
  setLook(picked.car, what && { ...now(), ...what });
  if (online.room) say({ t: 'car', car: picked.car, look: lookOf(picked.car) }); else if (race.state === 'ready') lineUp();
  showLook();
}
/** A row of colours. */
const inks = (box, list, pick) => $(box).append(...list.map(([name, color, value]) => { const b = document.createElement('button'); b.type = 'button'; b.title = name; b.value = value; b.setAttribute('aria-label', name); b.style.setProperty('--ink', color); b.onclick = () => pick(value); return b; }));
inks('l-paint', Object.entries(PAINTS).map(([n, c]) => [n, c, c]), (paint) => change({ paint }));
inks('l-band', Object.entries(PAINTS).map(([n, c]) => [n, c, c]), (band) => change({ band }));
inks('l-rims', RIMS.map((r) => [r, INK[r], r]), (rims) => change({ rims }));
function showLook() {
  const look = now();
  $('l-pattern').textContent = look.pattern === null || look.pattern === undefined ? 'As it was made' : STRIPES[look.pattern];
  $('l-wing').textContent = WING_NAMES[look.wing] ?? 'As it was made';
  $('l-wings').hidden = me.spec.open;                 // the formula car needs its own
  for (const [box, v] of [['l-paint', look.paint], ['l-band', look.band], ['l-rims', look.rims]]) for (const b of $(box).children) b.setAttribute('aria-pressed', b.value === v);
}
// The patterns go round, and 'as it was made' is one of them.
for (const b of document.querySelectorAll('[data-pattern]')) b.onclick = () => { const n = ((now().pattern ?? -1) + 1 + +b.dataset.pattern + PATTERNS + 1) % (PATTERNS + 1) - 1; change({ pattern: n < 0 ? null : n }); };
for (const b of document.querySelectorAll('[data-wing]')) b.onclick = () => { const all = [null, ...WINGS]; change({ wing: all[(all.indexOf(now().wing ?? null) + +b.dataset.wing + all.length) % all.length] }); };
$('paint').onclick = () => { view('look', 'Make it yours.'); showLook(); };
$('l-new').onclick = () => change(null);
$('l-done').onclick = () => { if (online.room) view('lobby', 'Send this code or the link to your friends.'); else view('home', HOME); };
for (const b of document.querySelectorAll('[data-move]')) b.onclick = () => moves[b.dataset.move](me);
