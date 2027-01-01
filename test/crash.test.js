// Slipstream and dents, without a page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setCourse, path, LOOP } from '../src/maps/course.js';
import { TUNING } from '../src/physics/tuning/index.js';
import { createBody, placeBody, STEP, stepBody } from '../src/physics/body.js';
import { hitCars } from '../src/physics/contact.js';
import { airLeft, follow, TOW, towFrom } from '../src/physics/slipstream.js';
import { addDent, bend, DENT, frontHurt } from '../src/physics/dents.js';

const R = 3000, n = 24;
setCourse({ id: 'test', length: Math.round(2 * Math.PI * R), points: Array.from({ length: n }, (_, i) => [R * Math.cos(i / n * 2 * Math.PI), R * Math.sin(i / n * 2 * Math.PI)]), road: 14, wall: 214, up: [0], hills: 0 });
const car = (s, d = 0, u = 60) => ({ s, d, u, psi: 0 });

test('slipstream: only close behind a fast car, and also over the finish line', () => {
  const o = car(100);
  assert.equal(towFrom(car(94), o), 1, 'right behind it');
  assert.ok(towFrom(car(75), o) > 0.3 && towFrom(car(75), o) < 0.9, 'further back there is less');
  assert.equal(towFrom(car(40), o), 0, 'far behind');
  assert.equal(towFrom(car(106), o), 0, 'in front of it');
  assert.equal(towFrom(car(100, 2.2), o), 0, 'beside it');
  assert.equal(towFrom(car(90, 3.5), o), 0, 'in another lane');
  assert.equal(towFrom(car(94, 0, 12), car(100, 0, 12)), 0, 'slowly');
  assert.equal(towFrom(car(LOOP - 4), car(2)), 1, 'over the line');
  assert.ok(path);
});

test('slipstream makes every car faster, builds up and fades', () => {
  const c = car(90), lead = car(97);
  for (let t = 0; t < 1; t += STEP) follow(c, [c, lead], STEP);
  assert.ok(c.tow > 0.9); assert.equal(c.ahead, lead);
  lead.d = 8; for (let t = 0; t < 1; t += STEP) follow(c, [c, lead], STEP);
  assert.equal(c.tow, 0);
  assert.equal(airLeft(0, 70), 1); assert.ok(Math.abs(airLeft(1, 60) - (1 - TOW.less)) < 1e-9); assert.equal(airLeft(1, 110), 1, 'never past the speed the server believes');
  for (const id in TUNING) {
    const gain = [0, 1].map((tow) => { const b = createBody(TUNING[id]); placeBody(b, 0, 5, 0, 55); b.tow = tow; for (let i = 0; i < 240 * 6; i++) stepBody(b, { gas: 1, brake: 0, hand: 0, steer: 0, angle: Math.atan(-b.psi - b.d * 0.02) }); return b.speed; });
    assert.ok(gain[1] - gain[0] > 0.8 && gain[1] - gain[0] < 9, `${id}: ${gain.map((v) => (v * 3.6).toFixed(0))} km/h after six seconds`);
  }
});

test('a crash is written down where it happened, a touch is not a dent', () => {
  const at = (b) => ({ body: b, x: b.x, y: b.y, z: b.z, vx: b.vx, vz: b.vz, X: b.X, Z: b.Z, long: b.tune.long, half: b.tune.half, mass: b.tune.mass });
  const a = createBody(TUNING.coupe), b = createBody(TUNING.coupe);
  placeBody(a, 0, 100, 0, 30); placeBody(b, 0.3, 104, 0, 10);
  hitCars(at(a), at(b));
  const [p] = a.blows, [q] = b.blows;
  assert.ok(p.z < -1.5 && p.nz > 0.9 && p.v > 15, 'the front of the one behind');
  assert.ok(q.z > 1.5 && q.nz < -0.9, 'the back of the one in front');
  assert.ok(Math.abs(p.y - 0.5) < 0.2);
});

test('dents: harder hits go deeper, never too deep, and the list stays short', () => {
  const wheels = { axle: 1.35, tire: 0.34 }, one = (v) => { const l = addDent([], [0, 0.6, -2, 0, 0, 1, v]); return bend(l, 0, 0.6, -2, wheels).slice(); };
  assert.ok(one(20)[2] > one(6)[2] && one(6)[2] > 0.02); assert.ok(one(20)[3] > 0.8);
  assert.deepEqual(bend(addDent([], [0, 0.6, -2, 0, 0, 1, 30]), 0, 0.6, 1.5, wheels).slice(), [0, 0, 0, 0], 'the other end is as it was');
  const list = [];
  for (let i = 0; i < 400; i++) { const a = i * 2.4; addDent(list, [Math.cos(a) * 0.9, 0.3 + (i % 5) * 0.15, Math.sin(a * 1.7) * 2, -Math.cos(a), 0, -Math.sin(a), 3 + i % 50]); }
  assert.ok(list.length <= DENT.most);
  for (let i = 0; i < 2000; i++) { const m = bend(list, (i % 20) / 10 - 1, (i % 13) / 10, (i % 47) / 11 - 2.1, wheels); assert.ok(m.every(Number.isFinite) && Math.hypot(m[0], m[1], m[2]) <= DENT.deep + 1e-9); }
  assert.ok(frontHurt(addDent([], [0, 0.6, -2, 0, 0, 1, 30])) > 0.5); assert.equal(frontHurt(addDent([], [0, 0.6, 2, 0, 0, -1, 30])), 0);
});
