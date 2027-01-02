// The page with the settings: handling, help with driving, gears and units.
import { $ } from '../env.js';
import { online, physics, race, saveSettings, settings } from '../state.js';
import { cars, toGrid } from '../cars/cars.js';
import { repair } from '../cars/damage.js';
import { dressHands } from '../cars/driver.js';
import { say } from '../net/cars.js';
import { view, HOME } from './card.js';
import { QUALITY, quality, setQuality } from './effects.js';
import { chip } from '../render/renderer.js';
import { LAST, noChip } from '../render/pace.js';

const ON = [[true, 'On'], [false, 'Off']];
// key, name, choices, what it does.
const ROWS = [
  ['level', 'Bots', [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], 'How fast the cars of the computer are. With friends, the host picks.'],
  ['road', 'Road help', [['strong', 'Strong'], ['light', 'Light'], [false, 'Off']], 'Light: you steer, and the car helps a little in bends. Strong: the car goes round bends by itself and stays on the road.'],
  ['braking', 'Brake help', [['strong', 'Strong'], ['light', 'Light'], [false, 'Off']], 'Light: takes the gas back and brakes softly when you are too fast for a bend. Strong: brakes early and hard for you.'],
  ['quality', 'Picture', Object.entries(QUALITY).map(([id, q]) => [id, q.name]), 'Automatic gives the best picture that still runs smoothly here. H shows a switch for every effect.'],
  ['physics', 'Handling', [['new', 'New'], ['classic', 'Classic']], 'New has tires, springs and gears. Classic is the first, simple handling, without road or brake help.'],
  ['gears', 'Gears', [['auto', 'Automatic'], ['manual', 'Manual']], 'Manual: E and Q, or B and X on a gamepad.'],
  ['abs', 'ABS', ON, 'Keeps the wheels from locking.'],
  ['traction', 'Traction control', ON, 'Keeps the wheels from spinning.'],
  ['stability', 'Stability help', ON, 'Catches the car when it starts to turn round.'],
  ['steering', 'Steering help', ON, 'With road help off: turns the wheels only as far as the tires can use.'],
  ['damage', 'Damage', ON, 'Crashes leave dents, scratches and cracked glass. The car still drives as before, and is like new in the next race.'],
  ['hands', 'Hands', [['gloves', 'Gloves'], ['bare', 'Bare']], 'What you see of yourself with the camera inside the car. C changes the camera.'],
  ['skin', 'Skin', [['light', 'Light'], ['tan', 'Tan'], ['brown', 'Brown'], ['dark', 'Dark']]],
  ['music', 'Music', [['off', 'Off'], ['quiet', 'Quiet'], ['loud', 'Loud']], 'Seven songs, made by the game. They open up the faster you drive. J plays the next one.'],
  ['scenes', 'Short scenes', ON, 'The camera goes round your car before the start and after the finish.'],
  ['units', 'Speed in', [['km/h', 'km/h'], ['mph', 'mph']]],
  ['shake', 'Camera shakes', ON],
  ['rumble', 'Gamepad shakes', ON],
];
const box = $('settings');
for (const [key, name, list, about] of ROWS) {
  const row = document.createElement('div'), label = document.createElement('span'), pickers = document.createElement('div');
  row.className = 'choice wide'; row.dataset.key = key;
  label.textContent = name;
  if (about) row.title = about;
  pickers.append(...list.map(([value, text]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.value = value; b.onclick = () => change(key, value); return b; }));
  row.append(label, pickers);
  box.append(row);
  if (about) { const p = document.createElement('small'); p.textContent = about; if (key === 'quality') p.id = 'chip'; box.append(p); }
}
function change(key, value) {
  const r = online.room;
  if (key === 'physics' && r) say({ t: 'set', map: r.map, laps: r.laps, physics: value });
  else {
    saveSettings({ [key]: value });
    if (key === 'quality') setQuality(value);
    if (key === 'hands' || key === 'skin') dressHands();
    if (key === 'damage' && !value) cars.forEach(repair);
    if (key === 'physics') { if (race.state === 'done') race.state = 'ready'; toGrid(); }
  }
  showSettings();
}
const ABOUT_PICTURE = $('chip').textContent;
/** What Automatic found, and with which graphics chip: the first thing to ask when it does not run smoothly. */
function showChip() {
  const name = chip.match(/ANGLE \([^,]*, ([^,(]+)/)?.[1].replace(/^ANGLE Metal Renderer: /, '').replace(/ Direct3D.*/, '').trim() || chip;
  $('chip').textContent = noChip(chip) ? 'This browser draws without the graphics chip, so the game is slow. Turn on hardware or graphics acceleration in the settings of the browser, and start it again.'
    : `${ABOUT_PICTURE}${quality.now === 'auto' ? ` Now at ${LAST + 1 - quality.step} of ${LAST + 1}` : ' Now fixed'}, with ${name}.`;
}
export function showSettings() {
  const r = online.room;
  showChip();
  for (const row of box.querySelectorAll('[data-key]')) {
    const { key } = row.dataset, now = key === 'physics' ? physics() : key === 'quality' ? quality.now : settings[key];
    for (const b of row.querySelectorAll('button')) { b.setAttribute('aria-pressed', b.value === String(now)); b.disabled = !!r && (key === 'physics' && (r.host !== r.seat || r.state !== 'lobby') || key === 'level' && r.host !== r.seat); }
  }
}
export function openSettings() { view('settings', 'Every change counts at once.'); showSettings(); }
for (const b of document.querySelectorAll('[data-settings]')) b.onclick = openSettings;
$('back').onclick = () => { if (online.room) view('lobby', 'Send this code or the link to your friends.'); else view('home', HOME); };
