// Chat in a room: lines of text, quick ones for while you drive, and the buttons of the voice chat.
import { $ } from '../env.js';
import { online, race } from '../state.js';
import { cars } from '../cars/cars.js';
import { say } from '../net/cars.js';
import { CHAT, cleanChat } from '../../shared/catalog.js';
import { canTalk, isHushed, joinVoice, leaveVoice, muteMe, onVoice, voice, voiceOf } from '../net/voice.js';
import { showLobby } from './friends.js';
import { click } from '../audio/clicks.js';

const QUICK = ['Good luck!', 'Nice one!', 'Watch out!', 'Sorry!', 'Well raced!', 'Again?'], STAYS = 9000;
const writes = [...document.querySelectorAll('.write')], logs = [$('log'), $('lines')];
const nameAt = (seat) => online.room?.players.find((p) => p.seat === seat)?.name;
const driving = () => race.state !== 'ready' && $('card').hidden;

/** Adds a line to the lobby and to the screen while driving. `seat` null: a word from the game. */
function add(seat, text) {
  for (const log of logs) {
    const li = document.createElement('li');
    if (seat !== null) { const b = document.createElement('b'); b.textContent = nameAt(seat) ?? 'Somebody'; b.style.setProperty('--c', cars[seat]?.grid.color); li.append(b, ' '); } else li.className = 'word';
    li.append(text);
    log.append(li);
    while (log.children.length > (log.id === 'log' ? 60 : 5)) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
    if (log.id === 'lines') setTimeout(() => li.remove(), STAYS);
  }
}
export function hearChat(m) { if (isHushed(m.seat)) return; add(m.seat, m.text); click('tell'); }
export const tellRoom = (text) => add(null, text);
export function clearChat() { for (const log of logs) log.replaceChildren(); openChat(false); }

/** Opens or closes the line to write on while driving. */
export function openChat(on = $('chat').hidden) {
  if (on && !(online.room && driving())) return;
  $('chat').hidden = !on;
  const input = $('chat').querySelector('input');
  if (on && !document.body.classList.contains('phone')) input.focus(); else if (!on) { input.value = ''; input.blur(); }
}
function send(text) { const line = cleanChat(text); if (line) say({ t: 'chat', text: line }); }
for (const form of writes) {
  const input = form.querySelector('input'), box = form.querySelector('.quick');
  input.maxLength = CHAT;
  for (const text of QUICK) { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.onclick = () => { send(text); if (form.id === 'chat') openChat(false); }; box.append(b); }
  form.onsubmit = (e) => { e.preventDefault(); send(input.value); input.value = ''; if (form.id === 'chat') openChat(false); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); if (form.id === 'chat') openChat(false); else input.blur(); } });
}

/** The button of the microphone: the first press joins, later ones mute. */
export async function pressMic() {
  if (!online.room) return;
  if (voice.on) return muteMe();
  const why = await joinVoice();
  if (why) { if (driving()) add(null, why); else $('oops').textContent = why; }
}
$('v-join').onclick = () => { $('oops').textContent = ''; if (voice.on) leaveVoice(); else pressMic(); };
$('v-mute').onclick = () => muteMe();
$('t-mic').onclick = pressMic;
$('t-chat').onclick = () => openChat();
function showVoice() {
  $('v-join').hidden = !canTalk();
  $('v-join').disabled = voice.busy; $('v-join').textContent = voice.busy ? 'Allow the microphone\u2026' : voice.on ? 'Leave voice chat' : 'Join voice chat';
  $('v-mute').hidden = !voice.on; $('v-mute').textContent = voice.muted ? 'Unmute' : 'Mute me';
  $('t-mic').textContent = !voice.on ? 'Voice' : 'Mic'; $('t-mic').setAttribute('aria-pressed', !voice.on || !voice.muted);
  const speak = (online.room?.players ?? []).filter((p) => voiceOf(p.seat) === 'speaks').map((p) => p.name);
  $('talks').textContent = speak.length ? `${speak.join(', ')} ${speak.length > 1 ? 'are' : 'is'} talking` : '';
  if (!$('card').hidden && online.room) showLobby();
}
onVoice(showVoice);
showVoice();
