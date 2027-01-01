// Music, made in code while you drive: drums, a bass, chords and a melody. Nothing is recorded and nothing is borrowed.
import { clamp, dice, floor } from '../util/math.js';
import { race, settings, store } from '../state.js';
import { sound } from './sound.js';
import { SONGS } from './songs.js';

const TRIAD = { min: [0, 3, 7], maj: [0, 4, 7] }, SCALE = [0, 3, 5, 7, 10], HUM = [0, 2, 4, 7, 9], hz = (n) => 440 * 2 ** ((n - 69) / 12);
const VOLUME = { off: 0, quiet: 0.16, loud: 0.36 };

/** A player of songs for one audio context. `noise` is a buffer of hiss. */
export function band(x, out, noise) {
  const level = (v, to) => { const g = x.createGain(); g.gain.value = v; g.connect(to); return g; };
  const all = level(1, out), duck = level(1, all), echo = x.createDelay(1), back = level(0.34, echo), wet = level(0.3, all); echo.connect(back); echo.connect(wet);
  const note = (type, f, at, long, loud, to, cut = 0, q = 0.7, bend = 1) => {
    const o = x.createOscillator(), g = x.createGain();
    o.type = type; o.frequency.setValueAtTime(f * bend, at); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f, at + 0.05);
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(loud, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, at + long);
    if (cut) { const b = x.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = q; b.frequency.setValueAtTime(cut, at); b.frequency.exponentialRampToValueAtTime(Math.max(cut * 0.25, 90), at + long); o.connect(b); b.connect(g); } else o.connect(g);
    for (const t of [to].flat()) g.connect(t);
    o.start(at); o.stop(at + long + 0.02);
  };
  const hiss = (type, f, at, long, loud) => { const n = x.createBufferSource(), b = x.createBiquadFilter(), g = x.createGain(); n.buffer = noise; b.type = type; b.frequency.value = f; g.gain.setValueAtTime(loud, at); g.gain.exponentialRampToValueAtTime(0.0008, at + long); n.connect(b); b.connect(g); g.connect(all); n.start(at, (at * 7.3) % 1); n.stop(at + long + 0.02); };
  const pad = (f, at, long) => { for (const k of [0.996, 1.004]) { const o = x.createOscillator(), b = x.createBiquadFilter(), g = x.createGain(); o.type = 'sawtooth'; o.frequency.value = f * k; b.type = 'lowpass'; b.frequency.setValueAtTime(500, at); b.frequency.linearRampToValueAtTime(1500, at + long * 0.6); b.frequency.linearRampToValueAtTime(600, at + long); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.034, at + 0.12); g.gain.setValueAtTime(0.034, at + long * 0.85); g.gain.linearRampToValueAtTime(0.0001, at + long + 0.08); o.connect(b); b.connect(g); g.connect(duck); o.start(at); o.stop(at + long + 0.1); } };
  const has = (line, i) => ({ x: 1, o: 0.4 }[line[i]] ?? 0);
  /** One sixteenth of a bar. `calm`: no drums, for the menu. */
  const step = (song, n, at, calm) => {
    const long = 60 / song.bpm / 4, i = n % 16, bar = floor(n / 16), part = floor(bar / 8) % 4, [up, kind] = song.chords[bar % song.chords.length], root = song.root + up;
    // Four parts of eight bars: it builds up, goes all out, takes a breath, and goes all out again.
    const drums = !calm && part !== 2 || !calm && bar % 8 > 5, full = !calm && (part === 1 || part === 3), fill = bar % 8 === 7 && i > 11;
    if (i === 0) { echo.delayTime.setValueAtTime(long * 3, at); for (const k of TRIAD[kind]) pad(hz(root + 12 + k), at, long * 16); }
    if (drums && has(song.kick, i)) { note('sine', 46, at, 0.3, 0.85, all, 0, 0, 3.4); duck.gain.cancelScheduledValues(at); duck.gain.setValueAtTime(0.35, at); duck.gain.linearRampToValueAtTime(1, at + long * 3); }
    const clap = has(song.snare, i) || fill && 0.5; if (drums && clap) { hiss('bandpass', 1900, at, 0.16, 0.36 * clap); note('triangle', 185, at, 0.09, 0.22 * clap, all); }
    if (!calm && has(song.hat, i) && (drums || part === 2)) hiss('highpass', 8200, at, i % 4 === 2 ? 0.09 : 0.035, 0.1);
    if (!calm && part !== 2 && has(song.bass, i)) note('sawtooth', hz(root - 12 + (i === 14 ? 12 : 0)), at, long * 1.7, 0.24, duck, 620, 4);
    // The melody comes back every two bars, so that one can hum along.
    const luck = dice(song.seed * 1000 + (bar % 2) * 16 + i), plays = luck() < (calm ? song.lead * 0.45 : song.lead) * (i % 2 ? 0.6 : 1.2), tones = kind === 'maj' && song.chords[0][1] === 'maj' ? HUM : SCALE, k = tones[floor(luck() * 5)] + (luck() > 0.72 ? 12 : 0);
    if (plays && (full || calm || part === 2)) {
      const f = hz(song.root + 24 + k), loud = calm ? 0.05 : 0.075, to = [all, echo];
      if (song.wave === 'bell') { note('square', f * 1.0, at, 0.16, loud * 0.8, to, 3200); note('square', f * 1.48, at, 0.12, loud * 0.5, to, 3600); } else note(song.wave, f, at, long * 2.2, loud, to, song.wave === 'triangle' ? 0 : 2600, 2);
    }
    return long;
  };
  return { step, all };
}

const now = { n: 0, at: 0, song: null, player: null, volume: null };
const pickSong = () => SONGS[clamp(floor(+store.get('song') || 0), 0, SONGS.length - 1)];
/** The name of the song that plays. */
export const songName = () => pickSong().name;
/** On to the next song. */
export function nextSong() { store.set('song', (SONGS.indexOf(pickSong()) + 1) % SONGS.length); now.n = 0; now.at = 0; return songName(); }
/** Once for every picture: writes the next moments of the song down for the audio clock. */
export function playMusic() {
  const x = sound.ctx;
  if (!x || x.state !== 'running') return;
  if (!now.player) { now.volume = x.createGain(); now.volume.gain.value = 0; now.volume.connect(x.destination); now.player = band(x, now.volume, sound.noise); sound.music = now.volume; }
  const loud = sound.on && !document.hidden ? VOLUME[settings.music] ?? 0 : 0, t = x.currentTime;
  now.volume.gain.setTargetAtTime(loud, t, 0.15);
  if (!loud) { now.at = 0; return; }
  if (now.at < t - 0.05) now.at = t + 0.06;                   // after a pause
  const calm = race.state === 'ready' || race.state === 'done';
  while (now.at < t + 0.25) now.at += now.player.step(pickSong(), now.n++, now.at, calm);
}
