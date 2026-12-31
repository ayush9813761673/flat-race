// Sign-in, rooms, and what the server tells us.
import { $ } from '../env.js';
import { online, race, picked, settings } from '../state.js';
import { setMe, cars, toGrid, me } from '../cars/cars.js';
import { endFor, endMode, lineUp, setMap, start } from '../race/rules.js';
import { say, mine } from './cars.js';
import { view, HOME } from '../ui/card.js';
import { showLobby } from '../ui/friends.js';
import { showPick } from '../ui/menu.js';
import { mode, MODES } from '../modes/index.js';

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
    if (was && racing) { $('oops').textContent = ''; return; }            // finish the race alone
    if (was) toMenu();
    if (!$('card').hidden) { view('home', HOME); $('oops').textContent = 'The connection to the server was lost.'; }
  };
}
export function toMenu() {
  setMe(cars[0]);
  endMode();
  race.cup = race.event = null;
  race.state = 'ready';
  document.body.classList.remove('racing');
  lineUp();
  toGrid();
  if (!online.room) setMap(picked.map);
}
/** What the server tells us. */
function hear(m) {
  if (m.t === 'hello') { if (online.invite) { say({ t: 'join', code: online.invite }); online.invite = null; } }
  if (m.t === 'error') $('oops').textContent = m.text;
  if (m.t === 'left') { online.room = null; toMenu(); view('online', 'Open a room, or join a friend.'); }
  if (m.t === 'room') {
    const first = !online.room;
    online.room = m;
    const calm = race.state === 'ready' || race.state === 'done';
    if (first) { toMenu(); say({ t: 'car', car: picked.car }); }
    if (calm || first) { setMap(m.map); if (race.state === 'ready') lineUp(); }
    if (first && m.host === m.seat && m.physics !== settings.physics) say({ t: 'set', map: m.map, laps: m.laps, physics: settings.physics });
    if (first) { setMe(cars[m.seat]); view('lobby', 'Send this code or the link to your friends.'); }
    else if (!$('card').hidden) { showLobby(); showPick(); }
  }
  if (m.t === 'go' && online.room.racing.includes(online.room.seat)) { setMe(cars[online.room.seat]); online.since = 0; start(); }
  if (m.t === 'cars' && race.state !== 'ready') for (const [seat, d, s, psi, u, w, steer, lift = 0] of m.c) {
    const c = cars[seat];
    if (!mine(c)) c.far = { d, s, psi, u, w, steer, lift, age: 0 };
  }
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
/** Is there a server behind this page? Only then friends can play. */
export async function findServer() {
  if (!location.protocol.startsWith('http')) return;
  try { online.name = (await ask('/api/me')).name; } catch { return; }
  $('friends').hidden = false;
  if (online.invite) toFriends().catch(() => {});
}
