// Sign-in, rooms, and what the server tells us.
import { $ } from '../env.js';
import { lookOf, online, race, picked, settings } from '../state.js';
import { setMe, cars, toGrid, me } from '../cars/cars.js';
import { endFor, endMode, lineUp, setMap, start } from '../race/rules.js';
import { say, mine } from './cars.js';
import { crash } from '../race/crash.js';
import { repair } from '../cars/damage.js';
import { view, HOME } from '../ui/card.js';
import { showLobby } from '../ui/friends.js';
import { showPick } from '../ui/menu.js';
import { mode, MODES } from '../modes/index.js';
import { roaming } from '../modes/roam.js';
import { M } from '../maps/course.js';
import { OPEN } from '../../shared/catalog.js';
import { hearLink, leaveVoice, matchVoices } from './voice.js';
import { clearChat, hearChat, tellRoom } from '../ui/chat.js';

export async function ask(path, body) {
  const res = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

export function connect() {
  if (online.ws) return;
  const ws = online.ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/ws');
  ws.onmessage = (e) => hear(JSON.parse(e.data));
  ws.onclose = () => {
    if (online.ws !== ws) return;
    const was = online.room, racing = race.state === 'count' || race.state === 'go';
    online.ws = online.room = null;
    outOfRoom();
    if (was && racing) { $('oops').textContent = ''; return; }            // finish the race alone
    if (was) toMenu();
    if (!$('card').hidden) { view('home', HOME); $('oops').textContent = 'The connection to the server was lost.'; }
  };
}
export function toMenu() {
  setMe(cars[0]);
  endMode();
  race.cup = race.event = race.visit = null;
  race.state = 'ready';
  document.body.classList.remove('racing');
  lineUp();
  toGrid();
  if (!online.room) setMap(MODES[picked.mode].free ? M.open ? M.id : OPEN[0] : picked.map);
}
/** Free drive with friends: somebody came or left while we are driving. */
function dropIn() {
  const was = cars.map((c) => c.out);
  lineUp();
  cars.forEach((c, i) => { if (c !== me && was[i] && !c.out) Object.assign(c, { far: null, trail: null, truth: null, sim: null, shown: null, d: 0, s: 1190 }); c.root.visible = !c.out; });
}
/** The chat and the voices end with the room. */
function outOfRoom() { document.body.classList.remove('room'); leaveVoice(); clearChat(); }
/** What the server tells us. */
function hear(m) {
  if (m.t === 'hello') { if (online.invite) { say({ t: 'join', code: online.invite, car: picked.car, look: lookOf(picked.car) }); online.invite = null; } }
  if (m.t === 'error') $('oops').textContent = m.text;
  if (m.t === 'left') { online.room = null; outOfRoom(); toMenu(); view('online', 'Open a room, or join a friend.'); }
  if (m.t === 'room') {
    const first = !online.room, drove = roaming() && race.state !== 'ready';
    for (const p of first ? [] : m.players) if (!online.room.players.some((o) => o.id === p.id)) tellRoom(`${p.name} came in.`);
    for (const p of first ? [] : online.room.players) if (!m.players.some((o) => o.id === p.id)) tellRoom(`${p.name} left.`);
    online.room = m;
    document.body.classList.add('room');
    matchVoices();
    if (drove && m.state === 'race') dropIn();
    if (drove && m.state === 'lobby') { endMode(); race.state = 'ready'; document.body.classList.remove('racing'); lineUp(); toGrid(); view('lobby', 'Back in the lobby.'); }
    const calm = race.state === 'ready' || race.state === 'done';
    if (first) { toMenu(); say({ t: 'car', car: picked.car, look: lookOf(picked.car) }); }
    if (calm || first) { setMap(MODES[m.mode].free && !OPEN.includes(m.map) ? OPEN[0] : m.map); if (race.state === 'ready') lineUp(); }
    if (first && m.host === m.seat && m.physics !== settings.physics) say({ t: 'set', map: m.map, laps: m.laps, physics: settings.physics });
    if (first) { setMe(cars[m.seat]); view('lobby', 'Send this code or the link to your friends.'); }
    else if (!$('card').hidden) { showLobby(); showPick(); }
  }
  if (m.t === 'go' && online.room.racing.includes(online.room.seat)) { setMe(cars[online.room.seat]); online.since = 0; start(); }
  if (m.t === 'cars' && race.state !== 'ready') for (const [seat, d, s, psi, u, w, steer, lift = 0, does = 0] of m.c) {
    const c = cars[seat];
    if (!mine(c)) c.far = { d, s, psi, u, w, steer, lift, does, age: 0 };
  }
  if (m.t === 'hit' && race.state !== 'ready' && !mine(cars[m.seat]) && !cars[m.seat].out) crash(cars[m.seat], m.h);
  if (m.t === 'mend') repair(cars[m.seat]);
  if (m.t === 'chat') hearChat(m);
  if (m.t === 'slow') tellRoom('Slow down a little.');
  if (m.t === 'voice') { const p = online.room?.players.find((o) => o.seat === m.seat); if (p) p.voice = m.voice; matchVoices(); }
  if (m.t === 'link') hearLink(m);
  if (m.t === 'score') cars[m.seat].points = m.score;
  if (m.t === 'done') {
    const c = cars[m.seat];
    if (c === me && !c.done && mode().heard) endFor(c); else c.done = m.time;                 // knockout: the host says who is out
    if (mode() === MODES.drift) c.points = m.score ?? c.points;
    if (mode() === MODES.rush) c.reached = m.score ?? c.s;
    mode().heard?.(); if (!$('card').hidden) showLobby(); }
}
export async function toFriends() {
  const { name, login } = await ask('/api/me');                            // a server that restarted may not know us any more
  Object.assign(online, { name, login });
  $('out').textContent = login === 'name' ? 'Change name' : 'Sign out';
  if (name) { connect(); if (!online.invite) view('online', login === 'name' ? `You race as ${name}.` : `Signed in as ${name}.`); }
  else if (login === 'name') view('name', online.invite ? 'Pick a name to join the race.' : 'Pick a name to race friends.');
  else view('email', 'Sign in to race friends. We email you a code, no password needed.');
}
export function whenOpen(m) { if (online.ws.readyState === 1) say(m); else online.ws.addEventListener('open', () => say(m), { once: true }); }
const ONLINE = 'https://flat-race.onrender.com/', HOSTED = /(^|\.)itch\.(zone|io)$/;
/** A site that only hands out files, such as itch.io, has no rooms: there the button opens the page that has them. */
function sendAway() {
  const b = $('friends');
  b.hidden = false; b.title = 'Opens the online version in a new tab';
  b.onclick = () => window.open(ONLINE, '_blank', 'noopener');
}
/** Is there a server behind this page? Only then friends can play. */
export async function findServer() {
  if (!location.protocol.startsWith('http')) return;
  try { if (HOSTED.test(location.hostname)) throw 0; online.name = (await ask('/api/me')).name; } catch { return sendAway(); }
  $('friends').hidden = false;
  if (online.invite) toFriends().catch(() => {});
}
