// The page with the settings: handling, help with driving, gears and units.
import { $ } from '../env.js';
import { online, physics, race, saveSettings, settings } from '../state.js';
import { toGrid } from '../cars/cars.js';
import { say } from '../net/cars.js';
import { view, HOME } from './card.js';

const ON = [[true, 'On'], [false, 'Off']];
// key, name, choices, what it does.
const ROWS = [
  ['physics', 'Handling', [['new', 'New'], ['classic', 'Classic']], 'New has tires, springs and gears. Classic is the first, simple handling.'],
  ['gears', 'Gears', [['auto', 'Automatic'], ['manual', 'Manual']], 'Manual: E and Q, or B and X on a gamepad.'],
  ['abs', 'ABS', ON, 'Keeps the wheels from locking.'],
  ['traction', 'Traction control', ON, 'Keeps the wheels from spinning.'],
  ['stability', 'Stability help', ON, 'Catches the car when it starts to turn round.'],
  ['steering', 'Steering help', ON, 'Turns the wheels only as far as the tires can use.'],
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
  if (about) { const p = document.createElement('small'); p.textContent = about; box.append(p); }
}
function change(key, value) {
  const r = online.room;
  if (key === 'physics' && r) say({ t: 'set', map: r.map, laps: r.laps, physics: value });
  else {
    saveSettings({ [key]: value });
    if (key === 'physics') { if (race.state === 'done') race.state = 'ready'; toGrid(); }
  }
  showSettings();
}
export function showSettings() {
  const r = online.room;
  for (const row of box.querySelectorAll('[data-key]')) {
    const { key } = row.dataset, now = key === 'physics' ? physics() : settings[key];
    for (const b of row.querySelectorAll('button')) { b.setAttribute('aria-pressed', b.value === String(now)); b.disabled = key === 'physics' && !!r && (r.host !== r.seat || r.state !== 'lobby'); }
  }
}
export function openSettings() { view('settings', 'Settings'); showSettings(); }
for (const b of document.querySelectorAll('[data-settings]')) b.onclick = openSettings;
$('back').onclick = () => { if (online.room) view('lobby', 'Send this code or the link to your friends.'); else view('home', HOME); };
