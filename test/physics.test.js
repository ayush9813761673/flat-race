// The physics without a page: how fast, how far, how round, and always the same.
import { cutNear, cuts, HALF, ramps } from '../src/maps/tricks.js';
import { judge } from '../src/modes/judge.js';
import { SCALES, SONGS } from '../src/audio/songs.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TUNING } from '../src/physics/tuning/index.js';
import { ASSISTS, createBody, placeBody, STEP, stepBody } from '../src/physics/body.js';
import { SURFACES, surfaceAt } from '../src/physics/surface.js';
import { dressed, setWeather } from '../src/maps/weather.js';
import { hitCars } from '../src/physics/contact.js';
import { BANK, M, road, setCourse, setDeep } from '../src/maps/course.js';
import { MAPS, mapOf } from '../src/maps/data.js';
import { CARS } from '../src/cars/specs.js';
import { brakeHelp, LEVELS, pilot, STUCK } from '../src/race/ai.js';
import { firstGate, kind, par } from '../src/modes/gates.js';

/** A round, flat course: `wide` metres of road to both sides. */
function ring(R, wide, more) {
  const n = 24, length = Math.round(2 * Math.PI * R);
  setCourse({ id: 'test', length, points: Array.from({ length: n }, (_, i) => [R * Math.cos(i / n * 2 * Math.PI), R * Math.sin(i / n * 2 * Math.PI)]), road: wide, wall: wide + 200, up: [0], hills: 0, ...more });
}
const straight = (b) => Math.atan(-b.psi - b.d * 0.02);
function sprint(id) {
  const b = createBody(TUNING[id]);
  placeBody(b, 0, 5);
  let t = 0;
  while (b.speed < 100 / 3.6 && t < 40) { stepBody(b, { gas: 1, brake: 0, hand: 0, steer: 0, angle: straight(b) }); t += STEP; }
  const from = b.s;
  let n = 0;
  while (b.speed > 0.3 && n++ < 9000) stepBody(b, { gas: 0, brake: 1, hand: 0, steer: 0, angle: straight(b) });
  return { t, stop: b.s - from };
}
/** Sideways hold in g, on a big flat place with the steering turned all the way. */
function hold(id, v = 20) {
  const b = createBody(TUNING[id]);
  placeBody(b, 0, 5, 0, v);
  let sum = 0, n = 0;
  for (let k = 0; k < 240 * 5; k++) { stepBody(b, { gas: b.speed < v ? 0.6 : 0, brake: 0, hand: 0, steer: 1 }); if (k > 480) { sum += b.yawRate * b.speed; n++; } }
  return sum / n / 9.81;
}

test('a car at rest stays at rest', () => {
  ring(3000, 14);
  for (const id in TUNING) {
    const b = createBody(TUNING[id]);
    placeBody(b, 0, 5);
    for (let i = 0; i < 480; i++) stepBody(b, { gas: 0, brake: 0, hand: 1, steer: 0 });
    const { x, y, z } = b;
    let shake = 0;
    for (let i = 0; i < 1200; i++) { stepBody(b, { gas: 0, brake: 0, hand: 1, steer: 0 }); shake = Math.max(shake, Math.hypot(b.vx, b.vy, b.vz)); }
    assert.ok(Math.hypot(b.x - x, b.y - y, b.z - z) < 0.01, `${id} crept ${Math.hypot(b.x - x, b.y - y, b.z - z)} m`);
    assert.ok(shake < 0.02, `${id} shakes with ${shake} m/s`);
    assert.ok(Math.abs(b.height) < 0.02, `${id} sits ${b.height} m off its height`);
  }
});

test('0 to 100 km/h and braking are in a sensible order', () => {
  ring(3000, 14);
  const r = Object.fromEntries(Object.keys(TUNING).map((id) => [id, sprint(id)]));
  assert.ok(r.electric.t < r.hyper.t && r.hyper.t < r.super.t && r.super.t < r.coupe.t && r.coupe.t < r.muscle.t && r.rally.t < r.coupe.t, JSON.stringify(r));
  for (const id in r) { assert.ok(r[id].t > 1.8 && r[id].t < 6, `${id} takes ${r[id].t} s`); assert.ok(r[id].stop > 15 && r[id].stop < 45, `${id} needs ${r[id].stop} m`); }
  assert.ok(r.formula.stop < r.hyper.stop && r.hyper.stop < r.coupe.stop && r.coupe.stop < r.muscle.stop);
});

test('the wing rises with the speed, stands up as a brake, and really helps', () => {
  ring(3000, 14);
  const from = 65, roll = (id, wing, input, speed = from) => { const b = createBody({ ...TUNING[id], wing }); placeBody(b, 0, 5, 0, speed); let t = 0; while (t < 0.5) { stepBody(b, { gas: 0, brake: 0, hand: 0, steer: 0, angle: straight(b), ...input }); t += STEP; } return b; };
  const stopFrom = (id, wing) => { const b = createBody({ ...TUNING[id], wing }); placeBody(b, 0, 5, 0, from); const s = b.s; let n = 0; while (b.speed > 0.3 && n++ < 9000) stepBody(b, { gas: 0, brake: 1, hand: 0, steer: 0, angle: straight(b) }); return b.s - s; };
  for (const id in TUNING) {
    const slow = roll(id, TUNING[id].wing, { gas: 0.2 }, 8), fast = roll(id, TUNING[id].wing, { gas: 0.5 }), brake = roll(id, TUNING[id].wing, { brake: 1 });
    assert.ok(slow.up === 0 && slow.flap === 0, `${id}: the wing moves in town`);
    assert.ok(fast.up > 0.5 && fast.flap === 0 && brake.flap > 0.9, `${id}: ${fast.up} ${brake.flap}`);
    const a = stopFrom(id, TUNING[id].wing), b = stopFrom(id, 0);
    assert.ok(a < b && a > b * 0.85, `${id} stops in ${a} m with the wing and ${b} m without`);
  }
});

test('nitro makes every car faster until the tank is empty, and it fills again', () => {
  ring(3000, 14);
  for (const id in TUNING) {
    const run = (nitro, seconds) => { const b = createBody(TUNING[id]); placeBody(b, 0, 5, 0, 30); for (let t = 0; t < seconds; t += STEP) stepBody(b, { gas: 1, brake: 0, hand: 0, steer: 0, angle: straight(b), nitro }); return b; };
    const with_ = run(1, 3.5), without = run(0, 3.5), long = run(1, 9);
    assert.ok(with_.speed > without.speed + 1.5, `${id}: ${with_.speed} and ${without.speed} m/s`);
    assert.ok(without.tank === 1 && with_.tank < 0.2 && long.speed < 119, `${id}: ${with_.tank} left, ${long.speed} m/s`);
    const b = long; b.tank = 0; b.nitro = false;
    for (let t = 0; t < 5; t += STEP) stepBody(b, { gas: 0.3, brake: 0, hand: 0, steer: 0, angle: straight(b) });
    assert.ok(b.tank > 0.15 && b.tank < 0.9 && b.boost === 1, `${id}: ${b.tank} after 5 s`);
  }
});

test('stunts: only a real flight that ends on the wheels counts', () => {
  const flight = { air: 1, turn: 0, roll: 0, pitch: 0 };
  assert.equal(judge({ ...flight, air: 0.3 }, true), null);
  assert.equal(judge(flight, false), null);
  assert.deepEqual(judge(flight, true), { points: 100, name: 'Jump' });
  assert.equal(judge({ ...flight, turn: -6.3 }, true).points, 600);
  assert.equal(judge({ ...flight, roll: 6.2 }, true).name, 'Barrel roll');
  assert.ok(judge({ ...flight, pitch: 6.2 }, true).points > judge({ ...flight, roll: 6.2 }, true).points);
});

test('every kind of ground holds differently, and steering right goes right', () => {
  const g = {};
  ring(3000, 400); g.tarmac = hold('coupe');
  ring(3000, 400, { wet: true }); g.wet = hold('coupe');
  ring(3000, 400, { snow: true }); g.snow = hold('coupe', 14); g.rallySnow = hold('rally', 14);
  assert.ok(g.tarmac > g.wet && g.wet > g.snow && g.snow > 0.3, JSON.stringify(g));
  assert.ok(g.rallySnow > g.snow, JSON.stringify(g));
  assert.ok(g.tarmac > 0.9 && g.tarmac < 1.6);
});

test('the same drive whatever the frame rate', async () => {
  // Pictures come at 30, 60 or 144 a second; the car always takes 240 steps a second.
  const run = (fps) => {
    setCourse(mapOf('gp'));
    const b = createBody(TUNING.super);
    placeBody(b, 0, 5);
    let left = 0, steps = 0;
    for (let i = 0; i < fps * 12; i++) { left += 1 / fps; while (left >= STEP - 1e-9) { left -= STEP; const t = steps++ * STEP; stepBody(b, { gas: t % 5 < 3.5 ? 1 : 0, brake: t % 5 > 4 ? 0.7 : 0, hand: 0, steer: Math.sin(t) * 0.4 }); } }
    return [steps, b.x, b.y, b.z, b.speed];
  };
  assert.deepEqual(run(30), run(60));
  assert.deepEqual(run(60), run(144));
});

test('no car ever breaks, whatever is pressed', () => {
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ids = Object.keys(TUNING);
  ids.forEach((id, n) => {
    setCourse(MAPS[n % MAPS.length]);
    const b = createBody(TUNING[id], { ...ASSISTS, abs: n % 2 > 0, traction: n % 3 > 0, stability: n % 2 === 0, steering: n % 3 !== 1, gears: n % 2 ? 'manual' : 'auto' });
    placeBody(b, 0, 5);
    let input = {};
    for (let i = 0; i < 240 * 600; i++) {                     // ten minutes
      if (i % 90 === 0) input = { gas: rnd() < 0.75 ? 1 : 0, brake: rnd() < 0.2 ? 1 : 0, hand: rnd() < 0.1 ? 1 : 0, steer: rnd() * 2 - 1, analog: rnd() < 0.5 };
      stepBody(b, { ...input, shift: i % 90 === 0 ? Math.round(rnd() * 2 - 1) : 0 });
      assert.ok(Math.abs(b.x + b.y + b.z + b.vx + b.wy + b.rpm) < 1e6, `${id} broke at ${i / 240} s`);
      // The festival has no walls: there a car is put back on the road when it is more than 45 m away.
      // Where a shortcut leaves the road the wall is open.
      assert.ok(Math.abs(b.d) < (M.open ? 46 : M.wall + 1.5) || cutNear(b.s, b.x, b.z, HALF + 1.5), `${id} went through the wall on ${M.id}: ${b.d}`);
      assert.ok(b.height > -0.6 && b.height < 12, `${id} is ${b.height} m above ${M.id}`);
    }
  });
});

test('cars push each other apart and pass on their speed', () => {
  const car = (x, z, vz) => ({ body: null, x, y: 0.5, z, vx: 0, vz, X: [1, 0, 0], Z: [0, 0, 1], long: 2.1, half: 0.95, mass: 1500 });
  ring(3000, 14);
  const make = (d, s, u) => { const b = createBody(TUNING.coupe); placeBody(b, d, s, 0, u); return b; };
  const a = make(0, 100, 30), b = make(0, 103.9, 10), out = (q) => ({ body: q, x: q.x, y: q.y, z: q.z, vx: q.vx, vz: q.vz, X: q.X, Z: q.Z, long: 2.15, half: 0.92, mass: q.tune.mass });
  assert.ok(hitCars(out(a), out(b)));
  const va = Math.hypot(a.vx, a.vz), vb = Math.hypot(b.vx, b.vz);
  assert.ok(va < 27 && vb > 13 && Math.abs(va + vb - 40) < 1.5, `${va} and ${vb}`);
  assert.ok(!hitCars(car(0, 0, 0), car(5, 0, 0)));
});

test('the computer drives every car round every map without leaving the road', () => {
  for (const m of MAPS) {
    setCourse(m);
    for (const spec of CARS) {
      const b = createBody(TUNING[spec.id]), c = { spec, sim: b, grid: { d: 1.7, skill: 0.97 }, stuck: 0, done: 0 };
      placeBody(b, 1.7, -20);
      let t = 0, n = 0, off = 0, input;
      const most = Math.max(160, m.length / 20);            // the rally stage is longer than the rest
      while (b.s < m.length && t < most + 40) {
        if (n++ % 4 === 0) { Object.assign(c, { d: b.d, s: b.s, psi: b.psi, u: b.u, w: b.w }); input = pilot(c, [c], c); }
        stepBody(b, input); t += STEP; off += Math.abs(b.d) > m.road + 0.6;
      }
      assert.ok(t < most, `${spec.id} on ${m.id}: not round after ${t} s`);
      assert.ok(off / n < 0.03, `${spec.id} on ${m.id}: ${(off / n * 100).toFixed(1)}% beside the road`);
    }
  }
});

test('the ground under the wheels knows its kind', () => {
  setCourse(mapOf('winter'));
  assert.equal(surfaceAt(0, 300).loose, true);
  assert.equal(surfaceAt(7, 300), SURFACES.deepsnow);
  setCourse(mapOf('city'));
  assert.ok([SURFACES.wet, SURFACES.puddle].includes(surfaceAt(0, 300)));
  setCourse(mapOf('desert'));
  assert.equal(surfaceAt(0, 300), SURFACES.tarmac);
  assert.equal(surfaceAt(9, 300), SURFACES.sand);
  assert.ok(road(0));
});

test('rain and snow take grip away, and the computer still gets round', () => {
  const stop = (sort) => {
    const m = dressed({ ...mapOf('gp'), kerbs: false }, sort);
    setCourse(m); setWeather(m);
    const b = createBody(TUNING.coupe); placeBody(b, 0, 40, 0, 30);
    let n = 0;
    while (b.u > 0.3 && n++ < 5000) stepBody(b, { gas: 0, brake: 1, steer: 0, hand: 0, gear: 0 });
    return b.s - 40;
  };
  const dry = stop('clear'), rain = stop('rain'), snow = stop('snow');
  assert.ok(rain > dry * 1.15 && snow > rain * 1.05, `${dry}, ${rain} and ${snow} m to stop`);
  for (const sort of ['rain', 'snow']) for (const id of ['rally', 'super']) {
    const m = dressed(mapOf('coast'), sort, 'night'), b = createBody(TUNING[id]), c = { spec: CARS.find((x) => x.id === id), sim: b, grid: { d: 1.7, skill: 0.97 }, stuck: 0, done: 0 };
    setCourse(m); setWeather(m); placeBody(b, 1.7, -20);
    let t = 0, n = 0, off = 0, input;
    while (b.s < m.length && t < 260) {
      if (n++ % 4 === 0) { Object.assign(c, { d: b.d, s: b.s, psi: b.psi, u: b.u, w: b.w }); input = pilot(c, [c], c); }
      stepBody(b, input); t += STEP; off += Math.abs(b.d) > m.road + 0.6;
    }
    assert.ok(t < 200 && off / n < 0.05, `${id} in ${sort}: ${t.toFixed(0)} s, ${(off / n * 100).toFixed(1)}% beside the road`);
  }
  setWeather(dressed(mapOf('coast')));
});

test('a map as usual is the map as it was made', () => {
  for (const m of MAPS) { const { look, fall, cover, ...rest } = dressed(m); assert.deepEqual(rest, m); assert.deepEqual([look, fall, cover], ['usual:usual', null, 0]); }
  assert.equal(dressed(mapOf('coast'), 'snow').cover > 0, true);
  assert.equal(dressed(mapOf('winter'), 'snow').cover, 0);
  assert.equal(dressed(mapOf('city'), 'clear', 'day').night, false);
});

test('the rally stage has gravel, tarmac and jumps that lift a car off the ground', () => {
  const m = mapOf('himal');
  setCourse(m); setWeather(dressed(m));
  assert.equal(surfaceAt(0, 800), SURFACES.dirt);
  assert.equal(surfaceAt(0, 1500), SURFACES.tarmac);
  assert.ok(m.finish < m.length);
  for (const [at, high] of m.jumps) {
    const b = createBody(TUNING.rally), c = { spec: CARS.find((x) => x.id === 'rally'), sim: b, grid: { d: 0, skill: 1 }, stuck: 0, done: 0 };
    placeBody(b, 0, at - 60, 0, 30);
    let air = 0, n = 0, input;
    while (b.s < at + 120 && n < 240 * 12) {
      if (n++ % 4 === 0) { Object.assign(c, { d: b.d, s: b.s, psi: b.psi, u: b.u, w: b.w }); input = pilot(c, [c], c); }
      stepBody(b, input);
      if (b.wheels.every((w) => !w.load)) air += STEP;
    }
    assert.ok(high > 0 && air > 0.15 && air < 2, `jump at ${at}: ${air.toFixed(2)} s in the air`);
    assert.ok(b.s >= at + 120 && Math.abs(b.d) < m.wall && b.n !== null && !b.flipped, `jump at ${at}: goes on`);
  }
});

test('ramps lift every car into the air and it lands on its wheels', () => {
  let seen = 0;
  for (const m of MAPS) {
    setCourse(m);
    for (const r of ramps.filter((o) => o.id === m.id)) for (const id in TUNING) {
      const b = createBody(TUNING[id]);
      placeBody(b, r.d, r.s - 6, 0, 25);
      let air = 0;
      for (let t = 0; t < 2.5; t += STEP) { stepBody(b, { gas: 0.3, brake: 0, hand: 0, steer: 0, angle: -b.psi * 0.8 }); air = Math.max(air, b.air); }
      assert.ok(air > 0.3 && b.Y[1] > 0.9 && !b.flipped, `${id} at ${m.id} ${r.s}: ${air} s in the air, up ${b.Y[1]}`);
      seen++;
    }
  }
  assert.ok(seen > 200);
});

/** The line through a stretch of road, with or without its shortcut: a point every metre, with the corners rounded. */
function lineOver(c, lane) {
  let P = [];
  const add = (s) => { const r = road(s); P.push([r.x, r.z]); };
  for (let s = c.a - 150; s < c.a - (lane ? 14 : 0); s++) add(s);
  if (lane) for (let t = 8; t < c.long - 8; t++) P.push([c.x + c.fx * t, c.z + c.fz * t]);
  for (let s = lane ? c.b + 14 : c.a; s < c.b + 110; s++) add(s);
  P = P.flatMap((p, k) => { if (!k) return [p]; const o = P[k - 1], n = Math.max(1, Math.round(Math.hypot(p[0] - o[0], p[1] - o[1]))); return Array.from({ length: n }, (_, q) => [0, 1].map((e) => o[e] + (p[e] - o[e]) * (q + 1) / n)); });
  for (let r = 0; r < (lane ? 60 : 25); r++) P = P.map((p, k) => k && k < P.length - 1 ? [0, 1].map((e) => (P[k - 1][e] + 2 * p[e] + P[k + 1][e]) / 4) : p);
  return P;
}
test('a shortcut is open, wide enough, and quicker than the road', () => {
  const turned = (a) => Math.atan2(Math.sin(a), Math.cos(a)), way = (p, q) => Math.atan2(q[0] - p[0], p[1] - q[1]);
  let seen = 0;
  for (const m of MAPS.filter((o) => !o.open)) {
    setCourse(m);
    for (const c of cuts) for (const id of ['rally', 'kaido', 'colosse']) {
      const t = TUNING[id], drive = (lane) => {
        const P = lineOver(c, lane), last = P.length - 1, b = createBody(t);
        const V = P.map((p, k) => Math.min(75, Math.sqrt((m.loose || lane && cutNear(c.a + (c.b - c.a) * 0.5, p[0], p[1], 9) ? 6 : 10) * 7 / Math.max(Math.abs(turned(way(p, P[Math.min(last, k + 7)]) - way(P[Math.max(0, k - 7)], p))), 1e-3))));
        V[last] = 30; for (let k = last - 1; k >= 0; k--) V[k] = Math.min(V[k], Math.sqrt(V[k + 1] ** 2 + 12));
        placeBody(b, 0, c.a - 140, 0, 20);
        let time = 0, hit = 0, k = 10;
        const far = (q) => (P[q][0] - b.x) ** 2 + (P[q][1] - b.z) ** 2;
        for (; b.s < c.b + 60 && time < 50; time += STEP) {
          while (k < last - 1 && far(k + 1) <= far(k)) k++;
          const ahead = Math.round(5 + b.speed * 0.35), e = turned(way([b.x, b.z], P[Math.min(last, k + ahead)]) - Math.atan2(-b.Z[0], b.Z[2])), v = V[Math.min(last, k + Math.round(b.speed * 0.1))] * 0.93;
          stepBody(b, { gas: b.speed < v ? 1 : 0, brake: b.speed > v + 1 ? Math.min(1, (b.speed - v) / 4) : 0, hand: 0, steer: 0, angle: Math.max(-t.lock, Math.min(t.lock, Math.atan(4 * t.axle * Math.sin(e) / ahead) + Math.atan2(b.w, Math.max(b.speed, 5)) * 0.5)) });
          hit = Math.max(hit, b.hit);
        }
        return { time, hit };
      };
      const plain = drive(false), cut = drive(true);
      assert.ok(cut.time < plain.time - 0.5 && cut.hit < 0.4, `${m.id} ${c.a} ${id}: ${cut.time.toFixed(1)} s on the lane, ${plain.time.toFixed(1)} s on the road, hit ${cut.hit}`);
      seen++;
    }
  }
  assert.equal(seen, 12);
});

test('beside the road of the dock is still concrete', () => {
  const m = mapOf('park');
  setCourse(m); setWeather(dressed(m));
  assert.equal(surfaceAt(m.road + 2, 300), SURFACES.tarmac);
});

test('checkpoint rush: every car can reach the first gates, on every map and in snow', () => {
  for (const place of MAPS) for (const sort of ['usual', 'rain', 'snow']) {
    const m = dressed(place, sort);
    setCourse(m); setWeather(m);
    const step = m.length / Math.round(m.length / 380);
    for (const spec of CARS) {
      const b = createBody(TUNING[spec.id]), c = { spec, sim: b, grid: { d: 1.7, skill: 0.88 }, stuck: 0, done: 0 };
      placeBody(b, 1.7, -20);
      let left = firstGate(spec, { d: 1.7, s: -20 }, step), gate = 0, n = 0, input;
      while (left > 0 && gate < 3) {
        if (n++ % 8 === 0) { Object.assign(c, { d: b.d, s: b.s, psi: b.psi, u: b.u, w: b.w }); input = pilot(c, [c], c); }
        stepBody(b, input); left -= STEP;
        if (b.s >= (gate + 1) * step) { gate++; left += par(spec.id, gate * step, (gate + 1) * step) * kind(gate); }
      }
      assert.equal(gate, 3, `${spec.id} on ${m.id} in ${sort}: only ${gate} gates`);
    }
  }
  setWeather(dressed(MAPS[0]));
});

const helped = () => createBody(TUNING.rally, { ...ASSISTS, road: true });

test('road help lines the car up with the road, and a key moves you across it', () => {
  ring(3000, 8);
  const b = helped();
  placeBody(b, 0, 5, 0.15, 20);
  const go = (seconds, steer) => { for (let i = 0; i < 240 * seconds; i++) stepBody(b, { gas: b.speed < 20 ? 0.6 : 0, brake: 0, hand: 0, steer }); };
  go(2, 0);
  assert.ok(Math.abs(b.psi) < 0.03, `still ${b.psi} off the road's direction`);
  const from = b.d;
  go(0.6, 1);
  go(1.5, 0);
  assert.ok(b.d - from > 0.8 && b.d - from < 6, `moved ${b.d - from} m to the right`);
  assert.ok(Math.abs(b.psi) < 0.05);
});

test('brake help slows a car that holds the gas into a bend', () => {
  ring(60, 8);
  const run = (help) => {
    const b = helped(), c = { spec: CARS[0], sim: b };
    placeBody(b, 0, 5, 0, 38);
    for (let i = 0; i < 240 * 5; i++) {
      let input = { gas: 1, brake: 0, hand: 0, steer: 0 };
      if (help) input = brakeHelp(Object.assign(c, { u: b.u, s: b.s }), input);
      stepBody(b, input);
    }
    return b.speed;
  };
  const without = run(false), withIt = run(true);
  assert.ok(withIt < 27 && without > withIt + 4, `${withIt} m/s with help, ${without} without`);
});

test('easy computer cars take longer round than hard ones', () => {
  setCourse(mapOf('gp'));
  const lap = (level) => {
    const b = createBody(TUNING.rally), c = { spec: CARS[0], sim: b, grid: { d: 1.7, skill: 0.96 }, stuck: 0, done: 0 };
    placeBody(b, 1.7, -20);
    let t = 0, n = 0, input;
    while (b.s < mapOf('gp').length && t < 200) {
      if (n++ % 4 === 0) { Object.assign(c, { d: b.d, s: b.s, psi: b.psi, u: b.u, w: b.w }); input = pilot(c, [c], c, level); }
      stepBody(b, input); t += STEP;
    }
    return t;
  };
  const easy = lap(LEVELS.easy), normal = lap(LEVELS.normal), hard = lap(LEVELS.hard);
  assert.ok(easy > normal && normal > hard && easy > hard * 1.06, `${easy}, ${normal} and ${hard} s`);
});

// A person who is not good at this: keys only, half a second late, three looks a second, forgets one press in five, never brakes.
const CLUMSY = { late: 0.55, each: 72, forgets: 0.2, blind: 1.6 }, NORMAL = { late: 0.28, each: 36, forgets: 0.04, blind: 1.1 };
function clumsy(m, spec, steers = CLUMSY, help = 'strong', until = Infinity) {
  const b = createBody(TUNING[spec.id], { ...ASSISTS, road: help, braking: help }), c = { spec, sim: b }, late = [];
  let seed = 7, steer = 0, t = 0, n = 0, off = 0, turned = 0, first = Infinity;
  const chance = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  placeBody(b, 1.7, -20);
  for (; b.s < Math.min(until, m.finish ?? m.length) && t < 300; n++, t += STEP) {
    if (steers && n % steers.each === 0) {
      const v = Math.max(b.speed, 4), r = road(b.s), q = road(b.s + 5 + v * 0.8), dx = q.x - r.x - Math.cos(r.a) * b.d, dz = q.z - r.z - Math.sin(r.a) * b.d, yaw = r.a + b.psi + Math.atan2(b.w, v);
      const miss = dx * Math.cos(yaw) + dz * Math.sin(yaw) - b.yawRate * v * 0.32;
      late.push([t + steers.late, Math.abs(miss) < steers.blind || chance() < steers.forgets ? 0 : Math.sign(miss)]);
    }
    while (late.length && late[0][0] <= t) steer = late.shift()[1];
    stepBody(b, brakeHelp(Object.assign(c, { u: b.u, s: b.s }), { gas: 1, brake: 0, hand: 0, steer }));
    const out = Math.abs(b.d) > m.road + 0.4;
    if (out && !off) first = b.s;
    off += out; turned += Math.cos(b.psi) < 0;
  }
  return { t, off: off / n, turned, first };
}
test('with the help a new player has, a clumsy driver stays on the road and beats an easy car', () => {
  for (const [id, car, sky] of [['coast', 'electric'], ['himal', 'super'], ['winter', 'rally'], ['gp', 'coupe', 'rain']]) {
    const m = dressed(mapOf(id), sky), spec = CARS.find((c) => c.id === car);
    setCourse(m); setWeather(m);
    const me = clumsy(m, spec), b = createBody(TUNING[car]), c = { spec, sim: b, grid: { d: 1.7, skill: 0.96 }, stuck: 0, done: 0 };
    assert.ok(me.off < 0.02 && !me.turned, `${car} on ${id}: ${(me.off * 100).toFixed(1)} % off the road`);
    placeBody(b, 1.7, -20);
    let t = 0, input;
    for (let n = 0; b.s < (m.finish ?? m.length) && t < 300; n++, t += STEP) {
      if (n % 4 === 0) { Object.assign(c, { d: b.d, s: b.s, psi: b.psi, u: b.u, w: b.w }); input = pilot(c, [c], c, LEVELS.easy); }
      stepBody(b, input);
    }
    assert.ok(me.t < t * 0.98, `${car} on ${id}: ${me.t.toFixed(0)} s, the easy car ${t.toFixed(0)} s`);
  }
  setCourse(mapOf('winter')); setWeather(dressed(mapOf('winter')));
});

test('light help, which everybody starts with: you have to steer, but who steers stays on the road and is faster than with strong help', () => {
  for (const [id, car] of [['coast', 'super'], ['himal', 'rally'], ['winter', 'rally'], ['gp', 'coupe']]) {
    const m = dressed(mapOf(id)), spec = CARS.find((c) => c.id === car);
    setCourse(m); setWeather(m); setDeep(id === 'winter');          // with the banks of snow, as in the game
    assert.ok(clumsy(m, spec, null, 'light', 2000).first < 2000, `${car} on ${id} drives by itself, like a train`);
    const light = clumsy(m, spec, NORMAL, 'light'), strong = clumsy(m, spec, NORMAL, 'strong');
    assert.ok(light.off < 0.03 && !light.turned, `${car} on ${id}: ${(light.off * 100).toFixed(1)} % off the road`);
    assert.ok(light.t < strong.t, `${car} on ${id}: ${light.t.toFixed(1)} s, with strong help ${strong.t.toFixed(1)} s`);
  }
  setDeep(0); setCourse(mapOf('winter')); setWeather(dressed(mapOf('winter')));
});

test('light brake help takes the gas back first, and leaves the brake alone when you are not too fast', () => {
  setCourse(mapOf('gp')); setWeather(dressed(mapOf('gp')));
  const b = createBody(TUNING.super, { ...ASSISTS, road: 'light', braking: 'light' }), c = { spec: CARS.find((x) => x.id === 'super'), sim: b, s: 0 }, gas = { gas: 1, brake: 0, hand: 0, steer: 0 };
  const at = (u) => { placeBody(b, 0, c.s, 0, u); return brakeHelp(Object.assign(c, { u }), gas); };
  let limit = 10; while (at(limit).gas === 1 && limit < 110) limit += 0.1;
  if (limit >= 110) { c.s = 400; limit = 10; while (at(limit).gas === 1 && limit < 110) limit += 0.1; }
  assert.ok(limit < 110);
  const little = at(limit + 0.5), much = at(limit + 6), strong = brakeHelp(c, gas, 'strong');
  assert.ok(little.gas > 0 && little.gas < 1 && !little.brake, 'a little too fast: only less gas');
  assert.ok(!much.gas && much.brake > 0.5 && much.brake < strong.brake, 'much too fast: it brakes, but softer than strong help');
});

test('every computer driver gets away from the line on snow and ice, and does not roll back', () => {
  setCourse(mapOf('winter')); setWeather(dressed(mapOf('winter'))); setDeep(1);
  for (const id of Object.keys(TUNING)) for (const [lane, s] of [[-1.7, -8], [1.3, -16], [1.3, 8]]) {
    const b = createBody(TUNING[id], { ...ASSISTS }), c = { d: lane, s, psi: 0, u: 0, w: 0, skill: 0.9, sim: b, stuck: 0, lane, grid: { d: lane, skill: 0.9 }, done: 0, spec: CARS.find((x) => x.id === id) };
    placeBody(b, lane, s, 0, 0);
    let input;
    for (let i = 0; i < 240 * 8; i++) {
      if (i % 4 === 0) { Object.assign(c, { d: b.d, s: b.s, psi: b.psi, u: b.u, w: b.w }); input = pilot(c, [c], c, LEVELS.normal); }
      stepBody(b, input);
      assert.ok(b.gear > 0, `${id} goes backwards after ${(i / 240).toFixed(1)} s`);
    }
    assert.ok(b.u > 7, `${id} on lane ${lane} at ${s} m: only ${b.u.toFixed(1)} m/s after 8 s`);
  }
  setDeep(0);
});

test('a computer driver that cannot get away tries backwards, then asks to be put back on the road', () => {
  setCourse(mapOf('winter'));
  const b = createBody(TUNING.rally), c = { d: 1.3, s: 20, psi: 0, u: 0, w: 0, skill: 0.9, sim: b, stuck: 0, done: 0, grid: { d: 1.3, skill: 0.9 }, spec: CARS.find((x) => x.id === 'rally') };
  const back = [];
  for (let i = 0; i < 60 * (STUCK + 1); i++) if (pilot(c, [c], c, LEVELS.normal).brake === 1) back.push(i / 60);
  assert.ok(back[0] > 1.5 && back.at(-1) < STUCK - 2, `backwards from ${back[0]} to ${back.at(-1)} s`);
  assert.ok(c.stuck > STUCK);
});

test('a bank of snow stops the side of a car before it is buried, and the car slides on', () => {
  setCourse(mapOf('winter')); setDeep(1);
  for (const id of Object.keys(TUNING)) for (const e of [-1, 1]) for (const steer of [0.15, 0.5]) {
    const b = createBody(TUNING[id], { ...ASSISTS, road: false }), { half, long } = b.tune;
    placeBody(b, 0, 300, 0, 30);
    for (let i = 0; i < 240 * 4; i++) {
      stepBody(b, { gas: 0.8, brake: 0, hand: 0, steer: e * steer });
      const a = road(b.s).a, x = Math.abs(b.X[0] * Math.cos(a) + b.X[2] * Math.sin(a)) * half, z = Math.abs(b.Z[0] * Math.cos(a) + b.Z[2] * Math.sin(a)) * long;
      assert.ok(Math.abs(b.d) + x + z < BANK + 0.5, `${id}: a corner is ${(Math.abs(b.d) + x + z).toFixed(2)} m from the middle`);
      assert.ok(!b.flipped, `${id} turned over`);
    }
    assert.ok(b.speed > 12, `${id} is stuck: ${b.speed.toFixed(1)} m/s`);
  }
  setDeep(0);
});

test('strong road help does not let a held key push the car off the road', () => {
  ring(3000, 8);
  const b = createBody(TUNING.rally, { ...ASSISTS, road: 'strong' });
  placeBody(b, 0, 5, 0, 35);
  for (let i = 0; i < 240 * 6; i++) { stepBody(b, { gas: b.speed < 35 ? 0.6 : 0, brake: 0, hand: 0, steer: 1 }); assert.ok(Math.abs(b.d) < 8.5, `${b.d} m from the middle`); }
  assert.ok(b.d > 4, 'but it does go to that side');
});

test('every song is complete: full bars of drums, chords we know, and a speed one can drive to', () => {
  assert.equal(new Set(SONGS.map((s) => s.name)).size, SONGS.length);
  assert.ok(SONGS.filter((s) => s.hard).length >= 8);
  for (const s of SONGS) {
    for (const line of ['kick', 'snare', 'hat', 'bass']) assert.match(s[line], /^[xo.]{16}$/, `${s.name} ${line}`);
    for (const [, kind] of s.chords) assert.ok(['min', 'maj'].includes(kind), s.name);
    assert.ok(s.bpm >= 80 && s.bpm <= 180 && s.root >= 36 && s.root <= 55, s.name);
    if (!s.hard) continue;
    assert.match(s.shout, /^[x.]{16}$/, s.name); assert.equal(SCALES[s.scale].length, 10, s.name); assert.equal(s.tune.length, 4, s.name);
    for (const bar of s.tune) assert.match(bar, /^[0-9.]{16}$/, s.name);
  }
});
