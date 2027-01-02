// Sign-in, rooms, and what the server tells us.
import { $, asked } from '../env.js';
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
import { hearLink, leaveVoice, matchVoices, voice } from './voice.js';
import { clearChat, hearChat, tellRoom } from '../ui/chat.js';

export async function ask(path, body) {
  const res = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

// The room this tab is in, so that it finds back after a lost connection or when the page is loaded again. Only "Leave the room" ends it.
const KEPT = 'flat-race:room';
const keep = (r) => { try { if (r) sessionStorage.setItem(KEPT, JSON.stringify(r)); else sessionStorage.removeItem(KEPT); } catch { /* not allowed here */ } };
const kept = () => { try { return JSON.parse(sessionStorage.getItem(KEPT)); } catch { return null; } };
let tries = 0, soon = 0;
/** Signs in again under the same name. A server that started anew does not know us any more. */
async function known(name) {
  const me_ = await ask('/api/me');
  if (me_.name || me_.login !== 'name' || !name) return me_;
  return { ...me_, name: (await ask('/api/name', { name })).name };
}
/** Tries to get the connection back, again and again, a little later each time. */
function comeBack(now) {
  clearTimeout(soon);
  if (tries > 200) { const text = 'The connection to the server was lost.'; outOfRoom(); toMenu(); view('home', HOME); $('oops').textContent = text; return; }
  soon = setTimeout(async () => {
    if (online.ws || !online.room) return;
    try { if (!(await known(online.name)).name) throw 0; if (online.room) connect(); } catch { comeBack(); }
  }, now ? 0 : Math.min(400 * 1.6 ** tries++, 5000));
}
const hurry = () => { if (online.lost && !document.hidden) comeBack(true); };
addEventListener('online', hurry); document.addEventListener('visibilitychange', hurry);

export function connect() {
  if (online.ws) return;
  const ws = online.ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/ws');
  ws.onmessage = (e) => hear(JSON.parse(e.data));
  ws.onclose = (e) => {
    if (online.ws !== ws) return;
    online.ws = null;
    if (online.room && e.code === 4001) return hear({ t: 'left', text: 'This room is now open in another tab.' });
    if (online.room) {                                         // keep driving, and keep knocking
      if (!online.lost) { online.lost = true; tellRoom('Connection lost. Getting you back into the room\u2026'); if (!$('card').hidden) showLobby(); }
      return comeBack();
    }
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
/** Out of this race, back to the lobby of the room. */
export function toLobby() {
  const r = online.room;
  if (race.state === 'done' || race.state === 'ready') { if ($('card').hidden) view('lobby'); return; }
  say({ t: 'rest' });
  toMenu(); setMe(cars[r.seat]);
  setMap(placeOfRoom(r)); lineUp();
  view('lobby', 'You left this race. You are still in the room.');
}
const placeOfRoom = (r) => MODES[r.mode].free && !OPEN.includes(r.map) ? OPEN[0] : r.map;
/** Leaves the room for good. */
export function leaveRoom() { if (online.ws?.readyState === 1 && !online.lost) say({ t: 'leave' }); else hear({ t: 'left' }); }
/** The chat and the voices end with the room. */
function outOfRoom() { clearTimeout(soon); online.room = null; online.lost = false; tries = 0; keep(null); document.body.classList.remove('room'); leaveVoice(); clearChat(); }
/** What the server tells us. */
function hear(m) {
  if (m.t === 'hello') {
    const r = online.room ?? (online.invite ? null : kept());
    if (r) { const on = race.state === 'count' || race.state === 'go', { code, key, seat, map, laps, physics, weather, time, mode } = r; say({ t: 'back', code, key, seat, map, laps, physics, weather, time, mode, host: r.host === r.seat, round: on ? r.round : -1, car: picked.car, look: lookOf(picked.car) }); }
    else if (online.invite) { say({ t: 'join', code: online.invite, car: picked.car, look: lookOf(picked.car) }); online.invite = null; } }
  if (m.t === 'error') $('oops').textContent = m.text;
  if (m.t === 'left') { outOfRoom(); toMenu(); view('online', m.text ? '' : 'Open a room, or join a friend.'); $('oops').textContent = m.text ?? ''; }
  if (m.t === 'room') {
    const first = !online.room, returned = online.lost, moved = returned && online.room.seat !== m.seat, drove = roaming() && race.state !== 'ready';
    for (const p of first || returned ? [] : m.players) { const was = online.room.players.find((o) => o.id === p.id); if (!was) tellRoom(`${p.name} came in.`); else if (was.away !== p.away) tellRoom(p.away ? `${p.name} lost the connection.` : `${p.name} is back.`); }
    for (const p of first || returned ? [] : online.room.players) if (!m.players.some((o) => o.id === p.id)) tellRoom(`${p.name} left.`);
    online.room = m; online.lost = false; tries = 0;
    keep({ ...m, players: [], name: online.name });
    online.invite = null;
    if (asked.has('room')) { asked.delete('room'); history.replaceState(null, '', location.pathname + (asked.size ? `?${asked}` : '') + location.hash); }   // from here on the tab itself knows its room
    document.body.classList.add('room');
    matchVoices();
    if (returned) { tellRoom('You are back in the room.'); if (voice.on) say({ t: 'voice', on: true }); }
    if (drove && m.state === 'race') dropIn();
    if (drove && m.state === 'lobby') { endMode(); race.state = 'ready'; document.body.classList.remove('racing'); lineUp(); toGrid(); view('lobby', 'Back in the lobby.'); }
    const calm = race.state === 'ready' || race.state === 'done';
    if (moved && calm) { race.state = 'ready'; toMenu(); setMe(cars[m.seat]); }
    if (first) { toMenu(); say({ t: 'car', car: picked.car, look: lookOf(picked.car) }); }
    if (calm || first) { setMap(placeOfRoom(m)); if (race.state === 'ready') lineUp(); }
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
  const room = online.invite ? null : kept(), { name, login } = await known(room?.name);
  Object.assign(online, { name, login });
  $('out').textContent = login === 'name' ? 'Change name' : 'Sign out';
  if (name) { connect(); if (!online.invite && !room) view('online', login === 'name' ? `You race as ${name}.` : `Signed in as ${name}.`); }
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
  if (online.invite || kept()) toFriends().catch(() => {});
}
