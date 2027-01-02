// The engines: their recordings are there, and they turn as fast as the car says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { Engine, loaded } from '../src/audio/engine.js';
import { TAPES } from '../src/audio/tapes.js';
import { VOICES } from '../src/audio/voices.js';
import { TUNING } from '../src/physics/tuning/index.js';

test('every engine that burns something has a recording, in the order of its speeds', () => {
  for (const id of Object.keys(TUNING)) assert.equal(!!VOICES[id].tape, !TUNING[id].engine.electric, id);
  for (const { tape } of Object.values(VOICES)) if (tape) assert.ok(TAPES[tape], tape);
  for (const [name, loops] of Object.entries(TAPES)) {
    assert.ok(existsSync(new URL(`../assets/sound/engine_${name}.mp3`, import.meta.url)), name);
    loops.forEach(([rpm, at, cycles], i) => {
      assert.ok(cycles >= 3 && Number.isInteger(cycles), `${name} ${rpm}`);
      if (!i) return;
      const [was, start, n] = loops[i - 1];
      assert.ok(rpm > was && at >= start + n * 120 / was, `${name}: ${rpm} begins before ${was} ends`);
    });
  }
});

test('an engine plays its recordings at the speed of the car, without a jump, and quieter with the foot off', () => {
  // A recording of one clean note: two waves in every cycle of four strokes, so one in every turn.
  const rate = 48000, loops = [[1000, 100, 8], [2000, 50000, 16], [4000, 100000, 32]], data = new Float32Array(150000);
  for (const [rpm, at, n] of loops) { const cycle = rate * 120 / rpm; for (let i = -60; i < n * cycle + 60; i++) data[Math.round(at + i)] = 0.2 * Math.sin(i / cycle * 4 * Math.PI); }
  loaded.test = { data, rate, loops };
  const loud = {};
  for (const rpm of [900, 1400, 2500, 3900, 5200]) for (const load of [0, 1]) {
    const e = new Engine({ tape: 'test', fires: [0], pipe: 100, rough: 0, deep: 0 }, rate), out = new Float32Array(rate);
    for (let i = 0; i < rate; i += 128) e.fill(out.subarray(i, Math.min(i + 128, rate)), rpm, load);
    const late = out.subarray(rate / 2);
    let turns = 0, step = 0, sum = 0;
    for (let i = 1; i < late.length; i++) { turns += late[i - 1] < 0 && late[i] >= 0; step = Math.max(step, Math.abs(late[i] - late[i - 1])); sum += late[i] ** 2; }
    assert.ok(Math.abs(turns - rpm / 120) <= 1, `${rpm}: ${turns * 120} turns a minute`);
    assert.ok(step < 0.02, `${rpm}: a jump of ${step}`);
    loud[`${rpm} ${load}`] = Math.sqrt(sum / late.length);
  }
  for (const rpm of [900, 2500, 5200]) assert.ok(loud[`${rpm} 1`] > loud[`${rpm} 0`] * 1.5, JSON.stringify(loud));
  delete loaded.test;
});
