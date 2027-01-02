// The card with the menu, the forms and the results.
import { $ } from '../env.js';
import { online, race } from '../state.js';
import { stopPlay } from '../modes/replay.js';
import { openCareer } from '../modes/career.js';
import { showResult } from './result.js';
import { say } from '../net/cars.js';
import { toLobby, toMenu } from '../net/room.js';
import { showLobby } from './friends.js';
import { showPick } from './menu.js';
import { openPhoto, photo } from '../modes/photo.js';
import { roaming } from '../modes/roam.js';
import { nth, placeOf, start } from '../race/rules.js';
import { enter, wipe } from './feel.js';
import { mode } from '../modes/index.js';
import { me, racers } from '../cars/cars.js';

const NAMES = { look: 'Your car', settings: 'Settings', career: 'Career', name: 'Race friends', email: 'Race friends', verify: 'Race friends', online: 'Race friends', lobby: 'Your room' };
/** What stands over a page. After a race, how it went. */
function headline(name) {
  const over = race.state === 'done' && (name === 'result' || name === 'lobby'), place = over && racers().length > 1 && !mode().verdict && !race.cup ? placeOf(me) : 0, h = $('card').querySelector('h1');
  h.textContent = place === 1 ? 'You won' : place ? `${nth(place)} place` : over ? 'Finish' : NAMES[name] ?? 'Turbo Yeti';
  h.classList.toggle('won', place === 1);
  $('card').classList.toggle('over', over && name === 'lobby');
}
let page = '';
/** Shows one page of the card, with a line of text above it. */
export function view(name, text) {
  const fresh = $('card').hidden || page !== name;
  page = name;
  $('card').hidden = false;
  $('oops').textContent = '';
  if (text !== undefined) $('say').textContent = text;
  for (const v of document.querySelectorAll('[data-view]')) v.hidden = v.dataset.view !== name;
  if (name === 'lobby') showLobby();
  document.body.classList.toggle('career', name === 'career');
  if (name === 'result') showResult();
  $('pick').hidden = name !== 'home' && name !== 'lobby';
  $('card').scrollTop = 0;
  showPick(); headline(name);
  if (fresh) enter($('pick'), document.querySelector(`[data-view="${name}"]`));
  if (['name', 'email', 'verify', 'online'].includes(name)) document.querySelector(`[data-view="${name}"] input`).focus();
}
export const HOME = 'Pick a place and a car. Drag the car to turn it, click it to try things.';
/** Runs what a form or button does, keeps it from being pressed twice and shows what went wrong. */
export async function act(from, work) {
  const buttons = from.querySelectorAll('button');
  buttons.forEach((b) => { b.disabled = true; });
  $('oops').textContent = '';
  try { await work(); } catch (e) { $('oops').textContent = e instanceof TypeError ? 'The server does not answer. Check your connection.' : e.message; }
  buttons.forEach((b) => { b.disabled = false; });
}
/** Leaves the race for the menu. */
export function quit() {
  if (photo.on) return openPhoto(false);
  if (race.state === 'replay') return stopPlay();
  if (online.room) return roaming() && online.room.host === online.room.seat && !online.lost ? say({ t: 'end' }) : toLobby();         // still in the room
  if (race.visit) { race.visit = null; return start(); }     // back to where the race was found
  const back = race.event;
  wipe(() => { toMenu(); if (back) openCareer(); else view('home', HOME); });
}
