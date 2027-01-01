// The festival map without a page: its land, driving freely on it, and the things that stand in the way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ASSISTS, createBody, placeBody, rescue, STEP, stepBody } from '../src/physics/body.js';
import { cruise, roamMove, toRoad } from '../src/physics/roam.js';
import { TUNING } from '../src/physics/tuning/index.js';
import { SURFACES, surfaceAt } from '../src/physics/surface.js';
import { M, lines, path, plainly, setCourse, use } from '../src/maps/course.js';
import { mapOf } from '../src/maps/data.js';
import { LIMIT, PLACES, SPURS, starsFor } from '../src/maps/festival.js';
import { addSolid, awayAt, clearSolids, land, landAt } from '../src/maps/land.js';
import { findRoad, toCrossing } from '../src/maps/roads.js';
import { dressed, setWeather } from '../src/maps/weather.js';
import { CARS } from '../src/cars/specs.js';

const festival = () => { const m = dressed(mapOf('ring')); setCourse(m); setWeather(m); use(null); };
/** A car on a road, d metres to the right of its middle, the way the road goes. */
function carOn(line, s, d, id = 'rally', assist = ASSISTS) {
  const i = ((s % line.L) + line.L) % line.L, a = line.A[i], b = createBody(TUNING[id], assist);
  placeBody(b, line.X[i] + Math.cos(a) * d, -(line.Z[i] + Math.sin(a) * d), a);
  return read({ spec: CARS.find((c) => c.id === id), sim: b, grid: { d: 1.7, skill: 0.96 }, think: 0, stuck: 0, done: 0 });
}
const read = (c) => { const b = c.sim; return Object.assign(c, { d: b.d, s: b.s, psi: b.psi, u: b.u, w: b.w }); };
const GO = { gas: 1, brake: 0, hand: 0, steer: 0 }, HELP = { ...ASSISTS, road: 'strong', braking: true };

test('the four roads cross at one height, are not too steep, and the way back is the same road', () => {
  festival();
  assert.ok(land.crossings.length >= 8);
  for (const l of Object.values(lines)) {
    for (let s = 0; s < l.L; s += 5) {
      const n = (s + 10) % l.L, up = Math.abs(landAt(l.X[n], l.Z[n]) - landAt(l.X[s], l.Z[s])) / 10;
      const ramp = (l.jumps ?? []).some(([at]) => Math.abs(at - s) < 40);
      assert.ok(up < (ramp ? 0.3 : 0.17), `${l.id} at ${s}: ${(up * 100).toFixed(0)} %`);
      assert.ok(awayAt(l.X[s], l.Z[s]) < 1.6, `${l.id} at ${s} is a road`);
      // Level from side to side, except where another road joins.
      if (toCrossing(l.X[s], l.Z[s]) > 60 && !ramp) { const c = Math.cos(l.A[s]), e = Math.sin(l.A[s]), tilt = Math.abs(landAt(l.X[s] + 4 * c, l.Z[s] + 4 * e) - landAt(l.X[s] - 4 * c, l.Z[s] - 4 * e)) / 8; assert.ok(tilt < 0.06, `${l.id} at ${s} leans ${tilt.toFixed(3)}`); }
    }
    const f = findRoad(l.X[500], l.Z[500], l.A[500]), g = findRoad(l.X[500], l.Z[500], l.A[500] + Math.PI);
    assert.ok(f.line === l && g.line === l.back && Math.abs(f.s - 500) < 1 && Math.abs(g.s - (l.L - 500)) < 1.5, l.id);
  }
});

test('ground of an open map: tarmac, gravel and grass, whatever line is in use', () => {
  festival();
  const { ring, forest } = lines;
  assert.equal(plainly(() => surfaceAt(ring.X[800], -ring.Z[800])), SURFACES.tarmac);
  assert.equal(surfaceAt(forest.X[2000], -forest.Z[2000]), SURFACES.dirt);
  use(ring);
  assert.equal(surfaceAt(0, 800), SURFACES.tarmac); assert.equal(surfaceAt(12, 800), SURFACES.grass);
  use(null);
});

test('driving freely: the road helps, a key turns off at a crossing, and the handbrake lets go of the road', () => {
  festival();
  // With the gas down and no key held, the car stays on the ring, both ways.
  for (const line of [lines.ring, lines.hill.back]) {
    const c = carOn(line, 250, 2, 'coupe');
    let off = 0;
    for (let t = 0; t < 45; t += STEP) { roamMove(c, GO, HELP, STEP); read(c); off = Math.max(off, awayAt(c.sim.x, c.sim.z)); }
    assert.ok(off < 5.5, `${line.id}: ${off.toFixed(1)} m from the middle`);
    assert.equal(c.on, line);
    assert.ok(path.plain, 'places are plain again after a step');
  }
  // Main street meets the ring: slow down, turn right, and the car is on the other road.
  const at = land.crossings.find((o) => o.roads[0][0] === 'ring' && o.roads[1][0] === 'hill'), c = carOn(lines.ring, at.roads[0][1] - 120, 2), yaw = c.psi;
  for (let t = 0; t < 22; t += STEP) {
    const b = c.sim, x = toCrossing(b.x, b.z), turned = Math.abs(Math.atan2(Math.sin(b.psi - yaw), Math.cos(b.psi - yaw))), slow = x < 60 && turned < 1.2;
    roamMove(c, { gas: slow && b.speed > 11 ? 0 : 0.6, brake: slow && b.speed > 13 ? 0.7 : 0, hand: 0, steer: x < 16 && turned < 1.25 ? 1 : 0 }, HELP, STEP); read(c);
    if (turned > 1 && x > 70) break;
  }
  assert.equal(c.on?.of ?? c.on, lines.hill);
  roamMove(c, { ...GO, hand: 1 }, HELP, STEP);
  assert.equal(c.on, null);
});

test('on the forest road nobody who only holds the gas slides off the gravel, least of all in the electric car', () => {
  festival();
  for (const id of ['electric', 'hyper', 'muscle']) for (const line of [lines.forest, lines.forest.back]) {
    const c = carOn(line, 560, 2, id);
    let off = 0, n = 0;
    for (let t = 0; t < 100; t += STEP) { roamMove(c, GO, HELP, STEP); read(c); n++; off += awayAt(c.sim.x, c.sim.z) > 5.9; }
    assert.ok(off / n < 0.03, `${id} on ${line.id}: ${(off / n * 100).toFixed(1)} % beside the road`);
  }
});

test('traffic keeps to the right side of its road and stops behind a car that stands there', () => {
  festival();
  const cars = [carOn(lines.forest, 600, 2.8), carOn(lines.street.back, 900, 2.8, 'muscle')];
  Object.assign(cars[0], { on: lines.forest, onS: 600, cruise: 22 }); Object.assign(cars[1], { on: lines.street.back, onS: 900, cruise: 24 });
  for (let t = 0; t < 60; t += STEP) for (const c of cars) { cruise(c, cars, STEP); read(c); assert.ok(t < 5 || c.onD > 0.2 && c.onD < 5.5, `${c.on.id} ${c.onD}`); }
  assert.ok(cars[0].onS > 1500 && cars[1].onS > 1900);
});

test('trees and the edge of the world stop a car, and it can be put back on the road', () => {
  festival(); clearSolids();
  const b = createBody(TUNING.rally); placeBody(b, 300, 100, 0, 15);
  addSolid(b.x, b.z - 30, 0.5, 1e3);
  let least = 1e9;
  for (let t = 0; t < 4; t += STEP) { stepBody(b, GO); least = Math.min(least, Math.hypot(b.x - 300, b.z + 130)); }
  assert.ok(least > 0.9, `${least.toFixed(2)} m from the middle of the tree`);
  clearSolids();
  const e = createBody(TUNING.coupe); placeBody(e, LIMIT - 40, 0, Math.PI / 2, 30);
  for (let t = 0; t < 6; t += STEP) { stepBody(e, GO); assert.ok(e.x < LIMIT + 1 && Number.isFinite(e.y)); }
  const at = [e.x, e.z]; rescue(e);
  assert.ok(Math.hypot(e.x - at[0], e.z - at[1]) < 1, 'rescue does not move it away');
  toRoad(e);
  assert.ok(awayAt(e.x, e.z) < 4 && e.speed === 0);
});

test('places: ramps throw a car far enough for stars, and stars are counted right', () => {
  festival();
  for (const o of SPURS) {
    const b = createBody(TUNING.super); placeBody(b, o.x - Math.sin(o.a) * 25, -(o.z + Math.cos(o.a) * 25), o.a, 12);
    let from = null, far = 0, spun = false;
    for (let t = 0; t < 9 && !far; t += STEP) { stepBody(b, { ...GO }); if (!from && b.air > 0.05 && Math.hypot(b.x - o.x, b.z - o.z) > 60) from = [b.x, b.z]; if (from && b.air === 0) far = Math.hypot(b.x - from[0], b.z - from[1]); spun ||= b.Y[1] < 0.6; }
    const place = PLACES.find((p) => p.id === o.id);
    assert.ok(starsFor(place, far) >= 1 && !spun, `${o.id}: ${far.toFixed(0)} m`);
  }
  assert.deepEqual([1, 2, 3, 4, undefined].map((n) => starsFor(PLACES[0], n)), [3, 2, 1, 0, 0]);
  assert.equal(new Set(PLACES.map((p) => p.id)).size, PLACES.length);
  assert.ok(M.open);
});
