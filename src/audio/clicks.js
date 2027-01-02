// The sounds of the menus and of what happens in a race: clicks, sweeps, lights, places won and lost. All made in code, like every other sound.
import { volume } from '../state.js';
import { sound } from './sound.js';

const LOUD = 0.5, last = {};
/** Where these sounds go: past the volume of the race, so that they are also heard in the menus. */
function desk() {
  const x = sound.ctx;
  if (!x || !sound.on || document.hidden) return null;
  if (x.state !== 'running') { if (x.state === 'suspended') x.resume(); }          // right after the first press: the clock starts in a moment
  if (!sound.desk) {
    sound.desk = x.createGain(); sound.desk.connect(x.destination);
    // A short room around them.
    const n = x.sampleRate * 0.9 | 0, b = x.createBuffer(2, n, x.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.5; }
    const room = x.createConvolver(), wet = x.createGain(); room.buffer = b; wet.gain.value = 0.28; room.connect(wet); wet.connect(sound.desk); sound.room = room;
  }
  sound.desk.gain.value = LOUD * volume('sfx');
  return x;
}
/** One note: from a pitch to another, with a sharp start and a soft end. */
function tone(x, { f, to = f, at = 0, long = 0.1, loud = 0.3, type = 'sine', cut = 0, room = true }) {
  const t = x.currentTime + at, o = x.createOscillator(), g = x.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + long);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
  let end = o;
  if (cut) { const b = x.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = cut; o.connect(b); end = b; }
  end.connect(g); g.connect(sound.desk); if (room) g.connect(sound.room);
  o.start(t); o.stop(t + long + 0.02);
}
/** One breath of noise that sweeps from a pitch to another. */
function air(x, { f, to = f, at = 0, long = 0.15, loud = 0.3, q = 0.8, type = 'bandpass', swell = 0.1, room = true }) {
  const t = x.currentTime + at, n = x.createBufferSource(), b = x.createBiquadFilter(), g = x.createGain();
  n.buffer = sound.noise; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + long);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + Math.max(long * swell, 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
  n.connect(b); b.connect(g); g.connect(sound.desk); if (room) g.connect(sound.room);
  n.start(t, Math.random()); n.stop(t + long + 0.02);
}
const chord = (x, notes, o) => notes.forEach((f, i) => tone(x, { ...o, f, to: f, at: (o.at ?? 0) + i * (o.apart ?? 0) }));
const CLICKS = {
  over: (x) => { air(x, { f: 5200, to: 7200, long: 0.03, loud: 0.07, room: false }); tone(x, { f: 1900, long: 0.022, loud: 0.022, room: false }); },
  press: (x) => { tone(x, { f: 210, to: 90, long: 0.08, loud: 0.34, type: 'triangle' }); air(x, { f: 3200, to: 1800, long: 0.035, loud: 0.28, room: false }); tone(x, { f: 980, to: 1320, at: 0.012, long: 0.07, loud: 0.06 }); },
  next: (x) => { air(x, { f: 900, to: 4200, long: 0.13, loud: 0.2, swell: 0.5 }); tone(x, { f: 520, to: 780, long: 0.08, loud: 0.09, type: 'triangle' }); },
  prev: (x) => { air(x, { f: 4200, to: 900, long: 0.13, loud: 0.2, swell: 0.4 }); tone(x, { f: 780, to: 520, long: 0.08, loud: 0.09, type: 'triangle' }); },
  pick: (x) => { tone(x, { f: 660, long: 0.05, loud: 0.11, type: 'triangle' }); tone(x, { f: 990, at: 0.04, long: 0.09, loud: 0.1, type: 'triangle' }); air(x, { f: 2600, long: 0.02, loud: 0.16, room: false }); },
  back: (x) => { tone(x, { f: 620, to: 310, long: 0.12, loud: 0.14, type: 'triangle' }); air(x, { f: 2400, to: 700, long: 0.12, loud: 0.12 }); },
  open: (x) => { air(x, { f: 400, to: 3600, long: 0.26, loud: 0.2, swell: 0.6 }); tone(x, { f: 330, to: 495, at: 0.03, long: 0.16, loud: 0.1, type: 'triangle' }); },
  // Into the race: a deep hit, and the air rushes past.
  launch: (x) => { tone(x, { f: 130, to: 34, long: 0.7, loud: 0.7 }); air(x, { f: 300, to: 7000, long: 0.55, loud: 0.34, swell: 0.75 }); air(x, { f: 6000, to: 500, at: 0.5, long: 0.6, loud: 0.2 }); chord(x, [220, 330, 440], { long: 0.5, loud: 0.06, type: 'sawtooth', cut: 2400, apart: 0.02 }); },
  lamp: (x) => { tone(x, { f: 392, long: 0.3, loud: 0.3, type: 'triangle' }); tone(x, { f: 98, to: 62, long: 0.22, loud: 0.5 }); air(x, { f: 2400, long: 0.025, loud: 0.25 }); },
  green: (x) => { chord(x, [784, 1175, 1568], { long: 0.7, loud: 0.15, type: 'triangle' }); tone(x, { f: 160, to: 40, long: 0.6, loud: 0.65 }); air(x, { f: 800, to: 6000, long: 0.5, loud: 0.26, swell: 0.3 }); },
  up: (x) => chord(x, [587, 880], { long: 0.13, loud: 0.14, type: 'triangle', apart: 0.065 }),
  down: (x) => chord(x, [440, 311], { long: 0.14, loud: 0.11, type: 'triangle', apart: 0.07 }),
  lap: (x) => { chord(x, [659, 988, 1319], { long: 0.32, loud: 0.13, type: 'triangle', apart: 0.07 }); air(x, { f: 1200, to: 6000, long: 0.3, loud: 0.1, swell: 0.6 }); },
  best: (x) => chord(x, [659, 831, 988, 1319, 1661], { long: 0.42, loud: 0.13, type: 'triangle', apart: 0.06 }),
  win: (x) => { chord(x, [523, 659, 784, 1047], { long: 0.9, loud: 0.15, type: 'sawtooth', cut: 3200, apart: 0.11 }); chord(x, [1047, 1319, 1568], { at: 0.5, long: 1.5, loud: 0.1, type: 'triangle' }); tone(x, { f: 120, to: 40, at: 0.5, long: 0.9, loud: 0.6 }); air(x, { f: 7000, to: 3000, at: 0.5, long: 1.5, loud: 0.14, type: 'highpass' }); },
  end: (x) => { chord(x, [392, 523, 659], { long: 0.7, loud: 0.12, type: 'triangle', apart: 0.12 }); tone(x, { f: 100, to: 45, long: 0.6, loud: 0.45 }); },
  nitro: (x) => { tone(x, { f: 90, to: 38, long: 0.5, loud: 0.7 }); air(x, { f: 500, to: 5200, long: 0.45, loud: 0.42, swell: 0.12 }); },
  shift: (x) => { tone(x, { f: 150, to: 70, long: 0.06, loud: 0.3, type: 'triangle', room: false }); air(x, { f: 1500, to: 600, long: 0.05, loud: 0.2, room: false }); },
  pop: (x) => { for (let i = 0, t = 0; i < 2 + Math.random() * 3; i++, t += 0.03 + Math.random() * 0.06) { air(x, { f: 700 + Math.random() * 900, to: 240, at: t, long: 0.045, loud: 0.3 + Math.random() * 0.25, q: 0.6 }); tone(x, { f: 130, to: 60, at: t, long: 0.04, loud: 0.25, room: false }); } },
  blow: (x) => air(x, { f: 5200, to: 1700, long: 0.24, loud: 0.13, q: 1.6, swell: 0.08 }),
  glass: (x) => { for (let i = 0; i < 9; i++) tone(x, { f: 2200 + Math.random() * 5200, at: Math.random() * 0.22, long: 0.05 + Math.random() * 0.12, loud: 0.05 }); air(x, { f: 5600, long: 0.2, loud: 0.2, type: 'highpass' }); },
  scrape: (x) => air(x, { f: 1500 + Math.random() * 1400, to: 900, long: 0.12, loud: 0.22, q: 5, room: false }),
  cheer: (x) => { for (const [f, loud] of [[650, 0.34], [1150, 0.3], [2300, 0.12]]) air(x, { f, to: f * 1.25, long: 3.6, loud, q: 1.1, swell: 0.16 }); for (let i = 0; i < 7; i++) tone(x, { f: 1500 + Math.random() * 900, to: 2300 + Math.random() * 700, at: 0.2 + Math.random() * 1.8, long: 0.3, loud: 0.018 }); },
  tell: (x) => { tone(x, { f: 1046, long: 0.06, loud: 0.09 }); tone(x, { f: 1568, at: 0.06, long: 0.1, loud: 0.08 }); },
};
/** Plays one of them. The same one does not come again within `gap` seconds. */
export function click(name, gap = 0.03) {
  const x = desk();
  if (!x || x.currentTime - (last[name] ?? -9) < gap) return;
  last[name] = x.currentTime;
  CLICKS[name](x);
}
export const clickNames = Object.keys(CLICKS);
