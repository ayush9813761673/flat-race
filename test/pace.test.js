// The automatic picture: does it find the right step on computers of every kind?
import test from 'node:test';
import assert from 'node:assert/strict';
import { LAST, guess, makePace } from '../src/render/pace.js';

/** A computer that needs `work[step]` seconds for a picture, on a screen with `hz`. Gives the steps it went through. */
function run(pace, work, seconds, { hz = 60, calm = () => false, wobble = 0 } = {}) {
  const went = [pace.step];
  for (let t = 0, i = 0; t < seconds; i++) {
    const dt = Math.max(1 / hz, work(pace.step) * (1 + wobble * Math.sin(i * 1.7))), step = pace.tick(dt, calm(t));
    t += dt;
    if (step !== null) went.push(step);
  }
  return went;
}
const weak = (base) => (step) => base * [1, 0.72, 0.5, 0.36, 0.27, 0.19, 0.13][step];

test('the first guess fits the graphics chip', () => {
  const of = (chip, phone) => guess(chip, phone);
  assert.equal(of('ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)'), 0);
  assert.equal(of('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Laptop GPU (0x00002520) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 1);
  assert.equal(of('ANGLE (NVIDIA, NVIDIA GeForce MX150 (0x00001D10) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 3);
  assert.equal(of('ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 4);
  assert.equal(of('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 3);
  assert.equal(of('ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 4);
  assert.equal(of('ANGLE (AMD, AMD Radeon RX 6600 (0x000073FF) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 1);
  assert.equal(of('ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)'), LAST);
  assert.equal(of('Mali-G78', true), 3);
  assert.equal(of(''), 2); assert.equal(of(undefined), 2);
});
test('a fast computer keeps everything', () => assert.deepEqual(run(makePace(0), weak(0.012), 120, { wobble: 0.2 }), [0]));
test('a slow laptop is smooth within four seconds and stays there', () => {
  const pace = makePace(0), went = run(pace, weak(0.06), 4); const at = pace.step;
  assert.ok(weak(0.06)(at) <= 1 / 50, went.join());
  assert.equal(run(pace, weak(0.06), 120).length, 1);
});
test('a very slow one gets the lightest picture, and no step flickers', () => {
  const pace = makePace(4), went = run(pace, weak(0.4), 60, { calm: () => true });
  assert.equal(pace.step, LAST); assert.ok(went.length <= 3, went.join());
});
test('a guess that was too careful is corrected in the menu, never in a race', () => {
  const pace = makePace(4);
  assert.deepEqual(run(pace, weak(0.014), 30), [4]);
  run(pace, weak(0.014), 60, { calm: () => true });
  assert.equal(pace.step, 0);
});
test('a step that was too much is not tried again', () => {
  const pace = makePace(3), went = run(pace, weak(0.03), 300, { calm: () => true });      // step 2 is smooth, step 1 is not
  assert.deepEqual(went, [3, 2, 1, 2]);
});
test('when a saving mode holds the screen at 30, the picture stays good', () => {
  const pace = makePace(1); run(pace, () => 0.008, 60, { hz: 30 });
  assert.equal(pace.step, 1);
});
test('one pause is not a slow computer', () => {
  const pace = makePace(1);
  for (let i = 0; i < 2000; i++) assert.equal(pace.tick(i % 90 ? 1 / 60 : 0.25, false), null);
});
