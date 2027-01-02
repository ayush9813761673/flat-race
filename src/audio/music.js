// Music, made in code while you drive: drums, a bass, chords and a melody. Nothing is recorded and nothing is borrowed.
import { clamp, dice, floor, min } from '../util/math.js';
import { race, store, volume } from '../state.js';
import { me } from '../cars/cars.js';
import { sound } from './sound.js';
import { SCALES, SONGS } from './songs.js';
import { nextOwn, ownName, ownPlays, playOwn } from './own.js';

const TRIAD = { min: [0, 3, 7], maj: [0, 4, 7] }, SCALE = [0, 3, 5, 7, 10], HUM = [0, 2, 4, 7, 9], hz = (n) => 440 * 2 ** ((n - 69) / 12);
/** After so many bars comes the next song. */
const LONG = 64;

/** A player of songs for one audio context. `noise` is a buffer of hiss. */
export function band(x, out, noise) {
  const level = (v, to) => { const g = x.createGain(); g.gain.value = v; g.connect(to); return g; };
  const side = (v, to) => { const p = x.createStereoPanner(); p.pan.value = v; p.connect(to); return p; };
  // The lid opens the faster you are: in the menu the music plays as if from the next room.
  const lid = x.createBiquadFilter(); lid.type = 'lowpass'; lid.frequency.value = 9000; lid.Q.value = 0.5; lid.connect(out);
  const all = level(1, lid), duck = level(1, all), echo = x.createDelay(1), back = level(0.38, echo), wet = level(0.3, all), left = side(-0.55, all), right = side(0.55, all); echo.connect(back); echo.connect(wet);
  // A hall around pads, claps and melody.
  const hall = x.createConvolver(), n_ = x.sampleRate * 1.9 | 0, tail = x.createBuffer(2, n_, x.sampleRate);
  for (let c = 0; c < 2; c++) { const d = tail.getChannelData(c); let low = 0; for (let i = 0; i < n_; i++) { low += (Math.random() * 2 - 1 - low) * (0.75 - 0.6 * i / n_); d[i] = low * (1 - i / n_) ** 3; } }
  hall.buffer = tail; hall.connect(level(0.34, all));
  const note = (type, f, at, long, loud, to, { cut = 0, q = 0.7, bend = 1, hold = 0, off = 0 } = {}) => {
    const o = x.createOscillator(), g = x.createGain();
    o.type = type; o.detune.value = off; o.frequency.setValueAtTime(f * bend, at); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f, at + 0.05);
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(loud, at + 0.006); if (hold) g.gain.setValueAtTime(loud, at + hold); g.gain.exponentialRampToValueAtTime(0.0008, at + long);
    if (cut) { const b = x.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = q; b.frequency.setValueAtTime(cut, at); b.frequency.exponentialRampToValueAtTime(Math.max(cut * 0.25, 90), at + long); o.connect(b); b.connect(g); } else o.connect(g);
    for (const t of [to].flat()) g.connect(t);
    o.start(at); o.stop(at + long + 0.02);
  };
  const hiss = (type, f, at, long, loud, to = all, rise = 0) => {
    const n = x.createBufferSource(), b = x.createBiquadFilter(), g = x.createGain(); n.buffer = noise; n.loop = true; b.type = type; b.frequency.setValueAtTime(f, at);
    if (rise) { b.frequency.exponentialRampToValueAtTime(f * rise, at + long); g.gain.setValueAtTime(0.0008, at); g.gain.exponentialRampToValueAtTime(loud, at + long * 0.96); g.gain.linearRampToValueAtTime(0, at + long); }
    else { g.gain.setValueAtTime(loud, at); g.gain.exponentialRampToValueAtTime(0.0008, at + long); }
    n.connect(b); b.connect(g); for (const t of [to].flat()) g.connect(t); n.start(at, (at * 7.3) % 1); n.stop(at + long + 0.02);
  };
  const pad = (f, at, long, loud) => { for (const k of [0.995, 1.005]) { const o = x.createOscillator(), b = x.createBiquadFilter(), g = x.createGain(); o.type = 'sawtooth'; o.frequency.value = f * k; b.type = 'lowpass'; b.frequency.setValueAtTime(600, at); b.frequency.linearRampToValueAtTime(2100, at + long * 0.6); b.frequency.linearRampToValueAtTime(700, at + long); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(loud, at + 0.12); g.gain.setValueAtTime(loud, at + long * 0.85); g.gain.linearRampToValueAtTime(0.0001, at + long + 0.08); o.connect(b); b.connect(g); g.connect(duck); g.connect(hall); o.start(at); o.stop(at + long + 0.1); } };
  // For the hard songs: what is too loud is bent flat, so a deep bass buzzes and is heard on small speakers too.
  const bend_ = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 3.2)), crush = (loud, to, cut) => { const s = x.createWaveShaper(), b = x.createBiquadFilter(); s.curve = bend_; s.oversample = '2x'; b.type = 'lowpass'; b.frequency.value = cut; s.connect(b); b.connect(level(loud, to)); return s; };
  let grit = null, rage = null;
  /** A bass note of a hard song. `slide`: it glides up an octave on its way. */
  const boom = (f, at, long, loud, slide) => {
    const o = x.createOscillator(), g = x.createGain();
    o.frequency.setValueAtTime(f * 2.6, at); o.frequency.exponentialRampToValueAtTime(f, at + 0.045);
    if (slide) { o.frequency.setValueAtTime(f, at + long * 0.35); o.frequency.exponentialRampToValueAtTime(f * 2, at + long * 0.6); }
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(loud, at + 0.004); g.gain.setValueAtTime(loud, at + long * 0.55); g.gain.exponentialRampToValueAtTime(0.0008, at + long);
    o.connect(g); g.connect(grit); o.start(at); o.stop(at + long + 0.02);
  };
  /** A short shout from the back, made of a buzz and the three places where a mouth rings. */
  const shout = (at, loud, pan) => {
    const o = x.createOscillator(), g = x.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(178, at); o.frequency.linearRampToValueAtTime(140, at + 0.17);
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(loud, at + 0.02); g.gain.setValueAtTime(loud, at + 0.07); g.gain.exponentialRampToValueAtTime(0.0008, at + 0.19);
    for (const [f, k] of [[620, 1], [1250, 0.7], [2500, 0.3]]) { const b = x.createBiquadFilter(), v = level(k, g); b.type = 'bandpass'; b.Q.value = 7; b.frequency.value = f; o.connect(b); b.connect(v); }
    g.connect(pan); g.connect(hall); o.start(at); o.stop(at + 0.22);
  };
  /** One note of the tune of a hard song. */
  const sing = (wave, f, at, long, loud) => {
    const to = [all, echo, hall];
    if (wave === 'bell') { note('sine', f * 2, at, long * 5, loud, to); note('sine', f * 5.52, at, long * 1.6, loud * 0.32, to); note('triangle', f, at, long * 3, loud * 0.5, to); }
    else if (wave === 'pluck') for (const off of [-7, 7]) note('square', f * 2, at, long * 2.2, loud * 0.55, to, { cut: 3400, q: 3, off });
    else if (wave === 'choir') for (const off of [-14, 3, 11]) { note('sawtooth', f, at, long * 7, loud * 0.5, [hall, echo, all], { cut: 1500, q: 1.5, hold: long * 3, off }); }
    else for (const off of [-12, 12]) note('sawtooth', f, at, long * 2, loud * 2.2, rage, { cut: 5200, q: 1, hold: long * 1.2, off });
  };
  const has = (line, i) => ({ x: 1, o: 0.4 }[line[i]] ?? 0);
  /** One sixteenth of a bar. `calm`: a soft beat, for the menu. */
  const step = (song, n, at, calm) => {
    if (song.hard) return hardStep(song, n, at, calm);
    const long = 60 / song.bpm / 4, i = n % 16, bar = floor(n / 16), part = floor(bar / 8) % 4, [up, kind] = song.chords[bar % song.chords.length], root = song.root + up;
    // Four parts of eight bars: it builds up, goes all out, takes a breath, and goes all out again.
    const last = bar % 8 === 7, next = (part + 1) % 4, drums = !calm && part !== 2 || !calm && bar % 8 > 5, full = !calm && (part === 1 || part === 3), fill = last && i > 11;
    if (i === 0) { echo.delayTime.setValueAtTime(long * 3, at); for (const k of TRIAD[kind]) pad(hz(root + 12 + k), at, long * 16, full ? 0.03 : 0.036); }
    if (!calm && bar % 8 === 0 && i === 0 && (full || n === 0)) { hiss('highpass', 5200, at, 1.7, 0.2, [all, hall]); note('sine', 38, at, 0.9, 0.6, all, { bend: 2.6 }); }      // a cymbal where a part begins
    if (!calm && last && i === 0 && (next === 1 || next === 3)) hiss('bandpass', 420, at, long * 16, 0.16, [all, hall], 14);                                                    // and a wind before it
    if (drums && has(song.kick, i) && !(fill && full)) { note('sine', 47, at, 0.32, 0.95, all, { bend: 3.6 }); hiss('highpass', 3200, at, 0.012, 0.3); duck.gain.cancelScheduledValues(at); duck.gain.setValueAtTime(0.28, at); duck.gain.linearRampToValueAtTime(1, at + long * 3); }
    if (calm && i % 8 === 0) note('sine', 46, at, 0.26, 0.42, all, { bend: 2.6 });
    const clap = has(song.snare, i) || fill && 0.4 + (i - 12) * 0.16; if (drums && clap) { hiss('bandpass', 1900, at, 0.17, 0.4 * clap, [all, hall]); note('triangle', 190, at, 0.1, 0.3 * clap, all, { bend: 1.5 }); }
    if (fill && full) note('sine', [180, 150, 120, 90][i - 12], at, 0.22, 0.5, [all, hall], { bend: 1.6 });
    if (has(song.hat, i) && (drums || part === 2 || calm)) hiss('highpass', 8200, at, i % 4 === 2 ? 0.1 : 0.035, calm ? 0.035 : 0.11, i % 4 === 2 ? right : left);
    if (!calm && full && i % 2) hiss('highpass', 10500, at, 0.02, 0.05, right);
    if (part !== 2 && has(song.bass, i)) { const f = hz(root - 12 + (i === 14 && !calm ? 12 : 0)), loud = calm ? 0.1 : 0.25; note('sawtooth', f, at, long * 1.7, loud, duck, { cut: calm ? 320 : full ? 950 : 620, q: 5 }); note('sine', f > 52 ? f / 2 : f, at, long * 1.8, loud * 1.25, duck); }
    // Small notes that run up and down the chord.
    if (song.run && (full || calm) && (i % (calm ? 4 : 2)) === 0) { const t = TRIAD[kind], j = (floor(i / 2) + bar) % 6, k = j < 3 ? t[j] : t[5 - j] + 12; note(song.run, hz(root + 24 + k), at, long * 1.5, calm ? 0.02 : 0.034, [i % 4 ? left : right, echo], { cut: 3800, q: 3 }); }
    // The melody comes back every two bars, so that one can hum along.
    const luck = dice(song.seed * 1000 + (bar % 2) * 16 + i), plays = luck() < (calm ? song.lead * 0.45 : song.lead) * (i % 2 ? 0.6 : 1.2), tones = kind === 'maj' && song.chords[0][1] === 'maj' ? HUM : SCALE, k = tones[floor(luck() * 5)] + (luck() > 0.72 ? 12 : 0);
    if (plays && (full || calm || part === 2)) {
      const f = hz(song.root + 24 + k), loud = calm ? 0.045 : 0.07, to = [all, echo, hall];
      if (song.wave === 'bell') { note('square', f, at, 0.16, loud * 0.8, to, { cut: 3200 }); note('square', f * 1.48, at, 0.12, loud * 0.5, to, { cut: 3600 }); }
      else for (const off of full ? [-9, 9] : [0]) note(song.wave, f, at, long * 2.4, full ? loud * 0.7 : loud, to, { cut: song.wave === 'triangle' ? 0 : 3000, q: 2, hold: long, off });
    }
    return long;
  };
  /** The same for a hard song: half as many beats, twice the weight. */
  const hardStep = (song, n, at, calm) => {
    grit ??= crush(0.22, duck, 3400); rage ??= crush(0.13, all, 6500); if (!rage.sent) { rage.sent = true; rage.connect(level(0.05, hall)); }
    const long = 60 / song.bpm / 4, i = n % 16, bar = floor(n / 16), part = floor(bar / 8) % 4, [up, kind] = song.chords[bar % song.chords.length], root = song.root + up, scale = SCALES[song.scale];
    // It begins with the tune and a little hat, drops, opens up, and drops again. The last beats before a drop are empty.
    const last = bar % 8 === 7, drop = part === 1 || part === 3, hole = last && !drop && i > 11, drums = !calm && !hole && (drop || part === 0 && bar % 8 > 3), chord = TRIAD[kind];
    if (i === 0) { echo.delayTime.setValueAtTime(long * 3, at); if (!drop || calm) for (const k of chord) pad(hz(root + 12 + k), at, long * 16, part === 2 && !calm ? 0.05 : 0.03); }
    if (!calm && i === 0 && bar % 8 === 0 && (drop || n === 0)) { hiss('highpass', 4800, at, 1.9, 0.2, [all, hall]); note('sine', 34, at, 1.1, 0.6, all, { bend: 3 }); }
    if (!calm && last && !drop && i === 0) hiss('bandpass', 380, at, long * 12, 0.17, [all, hall], 16);
    if (drums && has(song.kick, i)) { note('sine', 50, at, 0.22, 0.85, all, { bend: 4.5 }); hiss('highpass', 2600, at, 0.014, 0.34); duck.gain.cancelScheduledValues(at); duck.gain.setValueAtTime(0.45, at); duck.gain.linearRampToValueAtTime(1, at + 0.09); }
    if (calm && i % 8 === 0) note('sine', 46, at, 0.26, 0.4, all, { bend: 2.6 });
    const clap = has(song.snare, i) || (drop && last && i > 11 ? 0.3 + (i - 12) * 0.15 : 0);
    if (drums && clap) { for (const late of [0, 0.011]) hiss('bandpass', 1500, at + late, 0.15, 0.55 * clap, [all, hall]); hiss('highpass', 5200, at, 0.09, 0.34 * clap); note('triangle', 205, at, 0.09, 0.3 * clap, all, { bend: 1.7 }); }
    else if (!calm && part === 2 && i === 8) hiss('bandpass', 1700, at, 0.1, 0.16, [all, hall]);
    if (song.hat[i] !== '.' && !hole) {
      const loud = calm ? 0.03 : drop ? 0.17 : 0.1, roll = song.hat[i] === 'o' && !calm ? 3 : 1;
      for (let j = 0; j < roll; j++) hiss('highpass', 8800, at + j * long / roll, 0.03, loud * (roll > 1 ? 0.55 + 0.2 * j : i % 4 ? 0.75 : 1), i % 8 > 3 ? right : left);
    }
    if (!calm && drop && i === 14 && bar % 2) hiss('highpass', 7200, at, 0.2, 0.09, right);
    if (!hole && (calm || drums) && song.bass[i] !== '.') {
      // A bass note rings until the next one.
      let to = 1; while (i + to < 16 && song.bass[i + to] === '.') to++;
      boom(hz(root - 12), at, long * min(to, 7) * 0.98, calm ? 0.1 : 0.72, song.bass[i] === 'o' && !calm);
    }
    if (!calm && drop && has(song.shout, i) && bar % 2) shout(at, 0.5, i % 8 > 3 ? left : right);
    const k = song.tune[bar % (drop ? song.tune.length : 2)][i];
    if (k !== '.' && !hole) { sing(song.wave, hz(song.root + 24 + scale[+k]), at, long, calm ? 0.05 : part === 2 ? 0.17 : 0.13); if (drop && part === 3) note('triangle', hz(song.root + 36 + scale[+k]), at, long * 1.6, 0.05, [right, echo]); }
    return long;
  };
  /** How wide the lid is open, 0 to 1. */
  const heat = (v, t) => lid.frequency.setTargetAtTime(900 * 20 ** clamp(v, 0, 1), t, 0.35);
  return { step, heat, all };
}

const now = { n: 0, at: 0, song: null, player: null, volume: null };
const pickSong = () => SONGS[clamp(floor(+store.get('song') || 0), 0, SONGS.length - 1)];
/** The name of the song that plays. */
export const songName = () => ownPlays() ? ownName() : pickSong().name;
/** On to the next song, or back to the one before with -1. */
export function nextSong(by = 1) { if (ownPlays()) nextOwn(by); else { store.set('song', (SONGS.indexOf(pickSong()) + by + SONGS.length) % SONGS.length); now.n = 0; now.at = 0; } return songName(); }
/** Once for every picture: writes the next moments of the song down for the audio clock. */
export function playMusic() {
  const x = sound.ctx;
  if (!x || x.state !== 'running') return;
  if (!now.player) {
    now.volume = x.createGain(); now.volume.gain.value = 0;
    const soft = x.createDynamicsCompressor(); soft.threshold.value = -16; soft.ratio.value = 5; soft.attack.value = 0.005; soft.release.value = 0.18; soft.connect(now.volume); now.volume.connect(x.destination);
    now.player = band(x, soft, sound.noise); sound.music = now.volume;
  }
  const on = sound.on && !document.hidden, loud = on && !ownPlays() ? 0.3 * volume('tunes') : 0, t = x.currentTime, calm = race.state === 'ready' || race.state === 'done';
  now.volume.gain.setTargetAtTime(loud * (calm ? 0.8 : 1), t, 0.15);
  playOwn(on);
  if (!loud) { now.at = 0; return; }
  now.player.heat(calm ? 0.62 : race.state === 'count' ? 0.45 : me.sim?.nitro ? 1 : 0.66 + 0.3 * min(Math.abs(me.u) / 65, 1), t);
  if (now.at < t - 0.05) now.at = t + 0.06;                   // after a pause
  if (now.calm && !calm) now.n = 0;                           // a race begins with the song
  now.calm = calm;
  if (now.n >= LONG * 16) nextSong(), now.at = t + 0.06;
  while (now.at < t + 0.25) now.at += now.player.step(pickSong(), now.n++, now.at, calm);
}
