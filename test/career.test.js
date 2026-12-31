// The career without a page: what is saved, what things cost, and what a race pays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleaned, EVENTS, PARTS, partPrice, payOf, PRICES, tuned } from '../src/modes/garage.js';
import { TUNING } from '../src/physics/tuning/index.js';
import { CARS, LAPS, MAPS, MODES, TIMES, WEATHERS } from '../shared/catalog.js';

test('a saved career is read, and a broken one starts afresh', () => {
  for (const bad of [null, 7, 'x', [], { credits: 'lots', cars: 'all', parts: 3, medals: null }, { credits: -5, cars: ['ufo', 'constructor'], car: 'ufo' }]) {
    const c = cleaned(bad);
    assert.deepEqual([c.credits, c.cars, c.car], [0, ['rally'], 'rally'], JSON.stringify(bad));
  }
  const c = cleaned({ credits: 1200.4, cars: ['rally', 'coupe'], car: 'coupe', parts: { coupe: { engine: 9, tires: 2 } }, medals: { first: 3, nothing: 3 } });
  assert.deepEqual([c.credits, c.car, c.parts.coupe, c.medals.first, 'nothing' in c.medals], [1200, 'coupe', { engine: 3, tires: 2, weight: 0 }, 3, false]);
  assert.deepEqual(cleaned(JSON.parse(JSON.stringify(c))), c);
});

test('every event can be played, and enough medals come before each', () => {
  let before = 0;
  for (const e of EVENTS) {
    assert.ok(e.map in MAPS && MODES.includes(e.mode) && LAPS.includes(e.laps), e.id);
    assert.ok(WEATHERS.includes(e.weather ?? 'usual') && TIMES.includes(e.time ?? 'usual'), e.id);
    assert.ok(e.stars <= before, `${e.id} opens in time`);
    before += 3;
  }
  assert.deepEqual(Object.keys(PRICES).sort(), [...CARS].sort());
});

test('parts help, cost more each time, and a repeated race pays less', () => {
  for (const id of Object.keys(PRICES)) {
    const all = tuned(id, { engine: 3, tires: 3, weight: 3 }), was = TUNING[id];
    assert.ok(all.engine.torque > was.engine.torque && all.grip > was.grip && all.mass < was.mass);
    assert.deepEqual(tuned(id), { ...was, engine: { ...was.engine } });
    assert.ok(partPrice(id, 2) > partPrice(id, 1) && partPrice(id, 1) > partPrice(id, 0));
  }
  const e = EVENTS[0];
  assert.ok(payOf(e, 3, 0) === e.prize && payOf(e, 3, 3) < e.prize && payOf(e, 1, 0) < payOf(e, 2, 0) && payOf(e, 0, 0) > 0);
  assert.equal(Object.keys(PARTS).length, 3);
});
