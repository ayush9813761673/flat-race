// The list after a race.
import { $ } from '../env.js';
import { CUP } from '../maps/data.js';
import { race } from '../state.js';
import { mode } from '../modes/index.js';
import { filmed } from '../modes/replay.js';
import { racers, me } from '../cars/cars.js';
import { placeOf, clockText, nth } from '../race/rules.js';
import { seatOf } from '../net/cars.js';

/** The list of who came when, and what comes next. */
export function showResult() {
  const list = racers().sort((a, b) => placeOf(a) - placeOf(b)), cup = race.cup, over = cup && cup.round >= CUP.length;
  if (cup) list.sort((a, b) => cup.points[seatOf(b)] - cup.points[seatOf(a)]);
  $('places').replaceChildren(...list.map((c) => {
    const li = document.createElement('li'), note = document.createElement('span');
    li.style.setProperty('--c', c.grid.color);
    if (c === me) li.className = 'me';
    li.append(`${c === me ? 'You' : c.spec.name}`);
    note.textContent = cup ? `${cup.points[seatOf(c)]} points` : mode().note?.(c) ?? (c.done ? clockText(c.done) : 'on the road');
    li.append(note);
    return li;
  }));
  if (cup) $('say').textContent = over ? `The cup is over. You came ${nth(1 + list.indexOf(me))} with ${cup.points[seatOf(me)]} points.` : `Race ${cup.round} of ${CUP.length}: you came ${nth(placeOf(me))}. Next: ${CUP[cup.round].name}.`;
  $('watch').hidden = !filmed();
  $('home').textContent = race.visit ? 'Back to the festival' : 'Menu';
  $('again').textContent = over ? 'New cup' : cup ? 'Next race' : 'Race again';
}
