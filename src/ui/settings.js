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
import { click } from '../audio/clicks.js';
import { nextSong, songName } from '../audio/music.js';
import { addSongs, dropSongs, onOwn, own } from '../audio/own.js';

const ON = [[true, 'On'], [false, 'Off']], SLIDER = 'slider';
// key, name, choices or a slider, what it does.
const ROWS = [
  ['level', 'Bots', [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], 'How fast the cars of the computer are. With friends, the host picks.'],
  ['road', 'Road help', [['strong', 'Strong'], ['light', 'Light'], [false, 'Off']], 'Light: you steer, and the car helps a little in bends. Strong: the car goes round bends by itself and stays on the road.'],
  ['braking', 'Brake help', [['strong', 'Strong'], ['light', 'Light'], [false, 'Off']], 'Light: takes the gas back and brakes softly when you are too fast for a bend. Strong: brakes early and hard for you.'],
  ['quality', 'Picture', Object.entries(QUALITY).map(([id, q]) => [id, q.name]), 'Automatic gives the best picture that still runs smoothly here. H shows a switch for every effect.'],
  ['sfx', 'Effects sound', SLIDER, 'The engines, tires, wind, crashes and buttons.'],
  ['around', 'Surroundings sound', SLIDER, 'Birds, the sea, rain, the city and the people beside the road.'],
  ['tunes', 'Music sound', SLIDER],
  ['play', 'Songs', [['game', 'The game\'s'], ['own', 'My own']]],
  ['physics', 'Handling', [['new', 'New'], ['classic', 'Classic']], 'New has tires, springs and gears. Classic is the first, simple handling, without road or brake help.'],
  ['gears', 'Gears', [['auto', 'Automatic'], ['manual', 'Manual']], 'Manual: E and Q, or B and X on a gamepad.'],
  ['abs', 'ABS', ON, 'Keeps the wheels from locking.'],
  ['traction', 'Traction control', ON, 'Keeps the wheels from spinning.'],
  ['stability', 'Stability help', ON, 'Catches the car when it starts to turn round.'],
  ['steering', 'Steering help', ON, 'With road help off: turns the wheels only as far as the tires can use.'],
  ['damage', 'Damage', ON, 'Crashes leave dents, scratches and cracked glass. The car still drives as before, and is like new in the next race.'],
  ['hands', 'Hands', [['gloves', 'Gloves'], ['bare', 'Bare']], 'What you see of yourself with the camera inside the car. C changes the camera.'],
  ['skin', 'Skin', [['light', 'Light'], ['tan', 'Tan'], ['brown', 'Brown'], ['dark', 'Dark']]],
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
  if (list === SLIDER) {
    const e = document.createElement('input'), n = document.createElement('output');
    Object.assign(e, { type: 'range', min: 0, max: 100, step: 5 }); e.setAttribute('aria-label', name);
    e.oninput = () => { change(key, +e.value); };
    if (key === 'sfx') e.onchange = () => click('pick');
    pickers.className = 'slider'; pickers.append(e, n);
  } else pickers.append(...list.map(([value, text]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.value = value; b.onclick = () => change(key, value); return b; }));
  row.append(label, pickers);
  box.append(row);
  if (about) { const p = document.createElement('small'); p.textContent = about; if (key === 'quality') p.id = 'chip'; box.append(p); }
  if (key === 'play') box.append(songBox());
}
/** Which song plays, and the player's own ones. */
function songBox() {
  const all = document.createElement('div'), turn = document.createElement('div'), row = document.createElement('div'), file = document.createElement('input'), hint = document.createElement('small');
  const button = (text, label, act) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; if (label) b.setAttribute('aria-label', label); b.onclick = act; return b; };
  const name = document.createElement('b'); name.id = 'songname';
  turn.className = 'turn'; turn.append(button('\u2039', 'The song before', () => { nextSong(-1); showSettings(); }), name, button('\u203a', 'The next song', () => { nextSong(); showSettings(); }));
  Object.assign(file, { type: 'file', multiple: true, accept: 'audio/*,.mp3,.m4a,.wav,.ogg,.flac', hidden: true, id: 'songfiles' });
  file.onchange = async () => { const n = await addSongs([...file.files]); file.value = ''; if (n) saveSettings({ play: 'own' }); hint.textContent = n ? HINT : 'These files are not songs this game can play.'; showSettings(); };
  const gone = button('Remove my songs', '', () => { dropSongs(); saveSettings({ play: 'game' }); showSettings(); }); gone.id = 'songsgone';
  row.className = 'row'; row.append(button('Add songs from this device', '', () => file.click()), gone);
  for (const b of row.querySelectorAll('button')) b.classList.add('plain');
  const HINT = 'Your songs stay in this browser. They are never sent to us or to your friends. J plays the next one, M turns all sound off.';
  hint.textContent = HINT; all.id = 'songbox'; all.append(turn, row, file, hint);
  return all;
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
    const slider = row.querySelector('input');
    if (slider) { slider.value = now; row.querySelector('output').textContent = now ? `${now} %` : 'Off'; continue; }
    for (const b of row.querySelectorAll('button')) { b.setAttribute('aria-pressed', b.value === String(now)); b.disabled = !!r && (key === 'physics' && (r.host !== r.seat || r.state !== 'lobby') || key === 'level' && r.host !== r.seat) || key === 'play' && b.value === 'own' && !own.songs.length; }
  }
  $('songname').textContent = songName(); $('songsgone').hidden = !own.songs.length;
}
onOwn(() => { $('songname').textContent = songName(); });
export function openSettings() { view('settings', 'Every change counts at once.'); showSettings(); }
for (const b of document.querySelectorAll('[data-settings]')) b.onclick = openSettings;
$('back').onclick = () => { if (online.room) view('lobby', 'Send this code or the link to your friends.'); else view('home', HOME); };
