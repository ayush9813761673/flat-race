// The kinds of race. A mode is one file with: name, about, and what it changes about a plain race.
//   free     no race at all: drive where you like
//   alone    no cars of the computer
//   endless  no laps to count: the mode itself says when it is over
//   begin()  at the start      step(dt)  with every step      rank(c)  higher is better
//   hud()    three lines at the side      note(c)  a car's line in the results      verdict()  the sentence after the race
import { online, picked, race } from '../state.js';
import { knockout } from './knockout.js';
import { drift } from './drift.js';
import { rush } from './rush.js';
import { time } from './ghost.js';
import { roam } from './roam.js';

export const MODES = {
  race: { name: 'Race', about: 'Four cars, first over the line wins' },
  roam,
  cup: { name: 'Cup', about: 'Every map once, points for every place' },
  time, knockout, drift, rush,
  career: { name: 'Career', about: 'Win credits, buy cars and make them faster' },
};
/** What is being played right now. */
export const mode = () => MODES[race.event?.mode ?? online.room?.mode ?? (race.visit ? 'race' : picked.mode)] ?? MODES.race;
