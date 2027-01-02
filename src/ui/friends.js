// The lobby, the sign-in forms and the name tags.
import * as THREE from 'three';
import { abs } from '../util/math.js';
import { $ } from '../env.js';
import { carOf } from '../cars/specs.js';
import { lookOf, online, picked, race } from '../state.js';
import { camera } from '../render/renderer.js';
import { cars, me } from '../cars/cars.js';
import { wakeSound } from '../audio/sound.js';
import { clockText, placeOf } from '../race/rules.js';
import { mode } from '../modes/index.js';
import { say } from '../net/cars.js';
import { view, HOME, act } from './card.js';
import { toFriends, ask, connect, leaveRoom, whenOpen } from '../net/room.js';
import { goWide } from './menu.js';
import { hush, isHushed, voiceOf } from '../net/voice.js';

export function showLobby() {
  const r = online.room;
  if (!r) return;
  const host = r.players.find((p) => p.seat === r.host), over = race.state === 'done', list = [];
  $('code').textContent = r.code;
  cars.forEach((c, seat) => {
    const p = r.players.find((o) => o.seat === seat), li = document.createElement('li'), note = document.createElement('span');
    li.style.setProperty('--c', c.grid.color);
    li.append(p ? p.name + (seat === r.seat ? ' (you)' : '') : over ? 'Computer' : 'Free seat');
    if (p && !over) { const k = document.createElement('small'); k.textContent = carOf(p.car).name; li.append(k); }
    if (!p) li.className = 'empty';
    li.dataset.voice = p ? voiceOf(seat) : '';
    if (voiceOf(seat) === 'lost') { const k = document.createElement('small'); k.textContent = 'no voice'; k.title = 'Your networks do not let each other in.'; li.append(k); }
    note.textContent = over ? mode().note?.(c) ?? (c.done ? clockText(c.done) : 'on the road') : p?.away ? 'lost the connection' : seat === r.host ? 'host' : p ? '' : mode().alone ? '' : 'the computer drives';
    li.append(note);
    if (p && seat !== r.seat) { const b = document.createElement('button'); b.type = 'button'; b.className = 'hush'; b.textContent = isHushed(seat) ? 'Unmute' : 'Mute'; b.setAttribute('aria-label', `${b.textContent} ${p.name}`); b.onclick = () => hush(seat); li.append(b); }
    if (over && c.out) return;
    list.push([over ? placeOf(c) : seat, li]);
  });
  $('seats').replaceChildren(...list.sort((a, b) => a[0] - b[0]).map((x) => x[1]));
  const again = r.state === 'race' && mode().free && race.state === 'ready', ready = !online.lost && (again || r.host === r.seat && r.state === 'lobby');
  $('begin').disabled = !ready;
  $('begin').textContent = online.lost ? 'Connecting again\u2026' : r.state === 'race' && !again ? 'Race is running' : ready ? (mode().free ? 'Drive' : over ? 'Race again' : 'Start the race') : `Waiting for ${host?.name ?? 'the host'}`;
}
/** Name tags above the cars of friends. */
const tags = cars.map(() => { const e = document.createElement('div'); e.className = 'tag'; e.hidden = true; document.body.append(e); return e; });
const _tag = new THREE.Vector3();
export function showTags() {
  cars.forEach((c, seat) => {
    const p = online.room?.players.find((o) => o.seat === seat), e = tags[seat];
    _tag.copy(c.root.position); _tag.y += 2.1; _tag.project(camera);
    e.hidden = !p || c === me || race.state === 'ready' || _tag.z > 1 || abs(_tag.x) > 1.1 || c.root.position.distanceTo(me.root.position) > 300 || c.out;
    if (e.hidden) return;
    if (e.textContent !== p.name) e.textContent = p.name;
    e.classList.toggle('speaks', voiceOf(seat) === 'speaks');
    e.style.transform = `translate(${((_tag.x + 1) / 2) * innerWidth}px, ${((1 - _tag.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
  });
}
for (const b of document.querySelectorAll('[data-home]')) b.onclick = () => view('home', HOME);
document.querySelector('[data-go="email"]').onclick = () => view('email');
$('friends').onclick = () => { wakeSound(); act($('friends').parentElement, toFriends); };
const form = (name, work) => { const f = document.querySelector(`form[data-view="${name}"]`); f.onsubmit = (e) => { e.preventDefault(); act(f, () => work(f.elements)); }; };
form('name', async (f) => { await ask('/api/name', { name: f.name.value }); await toFriends(); });
form('email', async (f) => {
  await ask('/api/login', { email: f.email.value });
  online.email = f.email.value;
  view('verify', `We sent a code to ${online.email}.`);
});
form('verify', async (f) => {
  online.name = (await ask('/api/verify', { email: online.email, code: f.code.value, name: f.name.value })).name;
  f.code.value = '';
  await toFriends();
});
$('join').onsubmit = (e) => { e.preventDefault(); $('oops').textContent = ''; connect(); const code = e.target.elements.room.value; whenOpen({ t: 'join', code, car: picked.car, look: lookOf(picked.car) }); };
$('create').onclick = () => { $('oops').textContent = ''; connect(); whenOpen({ t: 'create', car: picked.car, look: lookOf(picked.car) }); };
$('out').onclick = () => act($('join'), async () => { await ask('/api/logout', {}); online.name = null; const ws = online.ws; online.ws = online.room = null; ws?.close(); if (online.login === 'name') await toFriends(); else view('home', HOME); });
$('begin').onclick = () => { wakeSound(); goWide(); say({ t: 'start' }); };
$('quit').onclick = leaveRoom;
$('copy').onclick = async () => {
  const link = `${location.origin}/?room=${online.room.code}`;
  try { await navigator.clipboard.writeText(link); $('copy').textContent = 'Copied'; setTimeout(() => { $('copy').textContent = 'Copy link'; }, 1500); }
  catch { $('say').textContent = link; }
};
