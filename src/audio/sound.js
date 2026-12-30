// All sound.
import { abs, clamp, min, smooth, sin } from '../util/math.js';
import { M, apart, ROAD } from '../maps/course.js';
import { race } from '../state.js';
import { me } from '../cars/cars.js';

// Made in code: an engine from three oscillators, wind and rolling snow from noise. M turns it off.
export const sound = { on: true, ctx: null, gear: 1 };
export function wakeSound() {
  if (sound.ctx || !window.AudioContext) return;
  const x = sound.ctx = new AudioContext(), gain = (v, to) => { const g = x.createGain(); g.gain.value = v; g.connect(to); return g; };
  sound.master = gain(0, x.destination);
  sound.tone = x.createBiquadFilter(); sound.tone.type = 'lowpass'; sound.tone.connect(sound.engine = gain(0.16, sound.master));
  sound.osc = [['sawtooth', 1, 0.6], ['square', 0.5, 0.45], ['sawtooth', 1.507, 0.2]].map(([type, times, v]) => {
    const o = x.createOscillator(); o.type = type; o.connect(gain(v, sound.tone)); o.start(); return [o, times];
  });
  const buf = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const hiss = (type, f, q) => { const n = x.createBufferSource(), b = x.createBiquadFilter(); n.buffer = buf; n.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; n.connect(b); const g = gain(0, sound.master); b.connect(g); n.start(); return g; };
  sound.wind = hiss('bandpass', 520, 0.4);
  sound.snow = hiss('highpass', 2400, 0.3);
  sound.crowd = hiss('bandpass', 950, 0.9);
}
export function playSound() {
  if (!sound.ctx) return;
  const t = sound.ctx.currentTime, to = (p, v) => p.setTargetAtTime(v, t, 0.06), v = abs(me.u), top = me.spec.top, gears = [0, 0.2, 0.36, 0.54, 0.75, 9].map((x) => x * top), [low, rev] = me.spec.tone;
  const running = race.state === 'count' || race.state === 'go';
  while (v > gears[sound.gear]) sound.gear++;
  while (sound.gear > 1 && v < gears[sound.gear - 1] - 3) sound.gear--;
  const lo = gears[sound.gear - 1] * 0.55, turn = clamp((v - lo) / (min(gears[sound.gear], top) - lo), 0, 1), f = me.spec.hum ? low + 5 * v : low + 88 * rev * turn;
  for (const [o, times] of sound.osc) to(o.frequency, f * times);
  to(sound.tone.frequency, 260 + 900 * rev * turn + (me.dip > 0.005 ? 500 : 0));
  to(sound.wind.gain, min((v / 60) ** 2, 2) * 0.35);
  const fans_ = M.id === 'gp' ? smooth(420, 300, abs(apart(me.s, 120))) : smooth(120, 20, abs(apart(me.s, 25)));
  to(sound.crowd.gain, 0.02 * (M.id === 'gp') + 0.16 * fans_ * (0.75 + 0.25 * sin(t * 1.7)));
  to(sound.snow.gain, min(v / 60, 1) * (M.snow ? 0.05 : 0.02) + min(abs(me.w) / 6, 1) * 0.12 + (abs(me.d) > ROAD ? min(v / 25, 1) * 0.14 : 0));
  to(sound.master.gain, sound.on && running ? 0.7 : 0);
}
