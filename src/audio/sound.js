// The sound of driving, made in code, all but the engines, which were recorded (engine.js, tapes.js): tires, wind, the ground and hits. Places and people are in places.js. M turns it all off.
import { abs, clamp, exp, hypot, max, min, mix } from '../util/math.js';
import { M, ROAD } from '../maps/course.js';
import { race, cam, volume } from '../state.js';
import { me, racers } from '../cars/cars.js';
import { camera } from '../render/renderer.js';
import { SURFACES, surfaceAt } from '../physics/surface.js';
import { VOICES } from './voices.js';
import { TAPES } from './tapes.js';
import { click } from './clicks.js';
import { playPlaces } from './places.js';

export const sound = { on: true, ctx: null, hit: 0 };
const gain = (v, to) => { const g = sound.ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
export function wakeSound() {
  if (sound.ctx) { if (sound.ctx.state === 'suspended') sound.ctx.resume(); return; }
  if (!window.AudioContext) return;
  const x = sound.ctx = new AudioContext({ latencyHint: 'interactive' });
  // A limiter at the end: many loud things at once stay clean.
  const out = x.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 8; out.attack.value = 0.004; out.release.value = 0.16; out.connect(x.destination); sound.out = out;
  sound.master = gain(0, out);
  const buf = sound.noise = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const hiss = (type, f, q) => { const n = x.createBufferSource(), b = x.createBiquadFilter(); n.buffer = buf; n.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; n.connect(b); const g = gain(0, sound.master); b.connect(g); n.start(); return { gain: g.gain, at: b.frequency }; };
  sound.wind = hiss('bandpass', 520, 0.4);
  sound.road = hiss('lowpass', 180, 0.6);
  sound.loose = hiss('bandpass', 2600, 0.35);
  sound.rough = hiss('bandpass', 900, 6);
  sound.jet = hiss('bandpass', 1500, 0.5);
  // The horn: two notes, a third apart.
  sound.horn = gain(0, sound.master);
  for (const f of [392, 494]) { const o = x.createOscillator(), b = x.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; b.type = 'lowpass'; b.frequency.value = 2200; o.connect(b); b.connect(sound.horn); o.start(); }
  // The squeal of a tire: rubber that sticks and lets go, a rough tone and not a clean one.
  sound.squeal = gain(0, sound.master);
  sound.tones = [1, 1.013, 1.52].map((k) => { const o = x.createOscillator(), b = x.createBiquadFilter(); o.type = 'triangle'; b.type = 'bandpass'; b.frequency.value = 900 * k; b.Q.value = 3; o.connect(b); b.connect(gain(0.5, sound.squeal)); o.start(); return [o, k]; });
  sound.engines = []; sound.tapes = {};
  x.audioWorklet?.addModule(new URL('./engine.js', import.meta.url)).then(() => { sound.ready = true; }).catch(() => {});
}
/** Fetches the recording of an engine and hands it to the sound thread, which keeps it for every car. */
function bring(name, node) {
  if (!name || sound.tapes[name]) return;
  sound.tapes[name] = 'coming';
  fetch(new URL(`../../assets/sound/engine_${name}.mp3`, import.meta.url)).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then((b) => sound.ctx.decodeAudioData(b)).then((b) => {
    const data = b.getChannelData(0).slice(), { sampleRate: rate } = b;
    let click = 0;                                             // every decoder begins with its own short silence
    for (let i = 1; i < 0.12 * rate; i++) if (abs(data[i]) > abs(data[click])) click = i;
    node.port.postMessage({ tape: name, data, rate, loops: TAPES[name].map(([rpm, at, cycles]) => [rpm, click + at * rate, cycles]) }, [data.buffer]);
    sound.tapes[name] = 'here';
  }).catch(() => { sound.tapes[name] = null; });
}
/** One engine: its own voice, how far away it is, and on which side. */
function engine(i, id) {
  const x = sound.ctx, e = sound.engines[i] ??= {};
  if (e.id === id) return e;
  e.id = id;
  if (e.node) { e.node.port.postMessage(VOICES[id]); bring(VOICES[id].tape, e.node); return e; }
  e.node = new AudioWorkletNode(x, 'engine', { numberOfInputs: 0, outputChannelCount: [1], processorOptions: VOICES[id] });
  e.dull = x.createBiquadFilter(); e.dull.type = 'lowpass'; e.dull.frequency.value = 9000;
  e.side = x.createStereoPanner(); e.gain = gain(0, sound.master);
  e.node.connect(e.dull); e.dull.connect(e.side); e.side.connect(e.gain);
  bring(VOICES[id].tape, e.node);
  e.rpm = e.node.parameters.get('rpm'); e.load = e.node.parameters.get('load');
  return e;
}
/** One short sound: a thump and a crash of noise. */
function crash(hard, deep = 90, bright = 1400) {
  const x = sound.ctx, t = x.currentTime, o = x.createOscillator(), g = gain(0, sound.master), n = x.createBufferSource(), b = x.createBiquadFilter(), h = gain(0, sound.master);
  o.frequency.setValueAtTime(deep * 1.6, t); o.frequency.exponentialRampToValueAtTime(deep * 0.5, t + 0.18); o.connect(g);
  g.gain.setValueAtTime(0.9 * hard, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
  n.buffer = sound.noise; b.type = 'bandpass'; b.frequency.value = bright; b.Q.value = 0.6; n.connect(b); b.connect(h);
  h.gain.setValueAtTime(0.7 * hard, t); h.gain.exponentialRampToValueAtTime(0.001, t + 0.12 + 0.3 * hard);
  o.start(t); n.start(t, Math.random()); o.stop(t + 0.3); n.stop(t + 0.5);
}
const TURBO = ['rally', 'tanuki', 'kaido'];                    // they sigh when the gas is let go
const ears = { x: 0, z: 0, vx: 0, vz: 0, at: 0 };
export function playSound(dt = 1 / 60, gas = 0) {
  const x = sound.ctx;
  if (!x) return;
  const t = x.currentTime, to = (p, v, slow = 0.05) => p.setTargetAtTime(v, t, slow), v = abs(me.u), b = me.sim, running = race.state === 'count' || race.state === 'go', loud = sound.on && running && !document.hidden;
  to(sound.master.gain, loud ? 0.75 * volume('sfx') : 0);
  playPlaces(x, sound.out, sound.on && !document.hidden, dt);
  if (!loud) return;
  const inside = cam.view === 3, p = camera.position, m = camera.matrixWorld.elements;
  if (dt > 0) { const k = 1 - exp(-8 * dt); ears.vx = mix(ears.vx, clamp((p.x - ears.x) / dt, -130, 130), k); ears.vz = mix(ears.vz, clamp((p.z - ears.z) / dt, -130, 130), k); ears.x = p.x; ears.z = p.z; }
  if (sound.ready) racers().forEach((c, i) => {
    const e = engine(i, c.spec.id), q = c.root.position, dx = q.x - p.x, dz = q.z - p.z, far = max(hypot(dx, dz), 1), mine = c === me;
    let { rpm, load } = c.ear;
    if (race.state === 'count') { c.rev = mix(c.rev ?? 0, mine ? gas : +(Math.sin(t * 3 + i * 2) > 0.6), 0.12); rpm += c.rev * 3800 * (VOICES[c.spec.id].fires.length > 0); load = c.rev; }
    // A car that comes nearer sounds higher, one that leaves sounds lower.
    let shift = 1;
    if (!mine) { const cx = c.wasAt ? (q.x - c.wasAt[0]) / max(dt, 1e-3) : 0, cz = c.wasAt ? (q.z - c.wasAt[1]) / max(dt, 1e-3) : 0; c.wasAt = [q.x, q.z]; const apart_ = ((cx - ears.vx) * dx + (cz - ears.vz) * dz) / far; if (abs(apart_) < 140) c.shiftTo = 343 / (343 + apart_); shift = c.shift = mix(c.shift ?? 1, c.shiftTo ?? 1, 0.25); }
    to(e.rpm, max(rpm, 1) * shift, 0.02); to(e.load, load, 0.04);
    to(e.gain.gain, mine ? (inside ? 0.7 : 0.58) : far > 220 ? 0 : 0.8 / (1 + (far / 9) ** 1.35), 0.06);
    to(e.dull.frequency, mine ? (inside ? 1500 : 7000) : 9000 / (1 + far / 45));
    to(e.side.pan, mine ? 0 : clamp((dx * m[0] + dz * m[2]) / far, -1, 1) * 0.8);
  });
  // Tires and ground.
  const ground = b ? b.wheels[2].surface ?? SURFACES.tarmac : surfaceAt(me.d, me.s), slide = b ? me.slip : min(abs(me.w) * 1.2, 9), touch = !b || !b.air, kerb = ground === SURFACES.kerb, hard = !ground.loose;
  const cry = touch && hard ? clamp((slide - 1.6) / 6, 0, 1) * (ground === SURFACES.tarmac || kerb ? 1 : 0.35) : 0, pitch = 620 + 26 * min(v, 40) - 14 * min(slide, 14);
  to(sound.squeal.gain, cry * 0.26, 0.05); to(sound.rough.gain, cry * 0.3); to(sound.rough.at, pitch * 1.2);
  for (const [o, k] of sound.tones) to(o.frequency, pitch * k + 18 * Math.random());
  to(sound.road.gain, touch ? min(v / 45, 1.3) * (kerb ? 0.9 : hard ? 0.34 : 0.6) : 0, 0.03); to(sound.road.at, (hard ? 150 : 260) + 5 * v);
  to(sound.loose.gain, touch ? hard ? (ground === SURFACES.wet || ground === SURFACES.puddle ? min(v / 40, 1) * 0.12 : 0) : min(v / 45, 1) * 0.07 + clamp(slide / 9, 0, 1) * 0.16 : 0);
  to(sound.loose.at, M.snow ? 2900 : hard ? 4200 : 1700);
  to(sound.wind.gain, min((v / 62) ** 2, 2) * (inside ? 0.12 : 0.24) * (1 - 0.6 * (me.tow ?? 0))); to(sound.wind.at, 380 + 7 * v);
  to(sound.jet.gain, b?.nitro ? 0.2 : 0, 0.06);
  to(sound.horn.gain, racers().reduce((v, c) => c.horn ? max(v, c === me ? 0.16 : 0.2 / (1 + (hypot(c.root.position.x - p.x, c.root.position.z - p.z) / 14) ** 1.3)) : v, 0), 0.015);
  // Hits and landings.
  if (b) {
    if (b.hit > 0.12 && b.hit > sound.hit + 0.08) crash(clamp(b.hit, 0.15, 1), 80, M.snow && abs(me.d) > ROAD ? 500 : 1500);
    if (b.landed > 0.15 && !sound.landed) crash(clamp(b.landed, 0.2, 0.8), 60, 420);
    sound.hit = b.hit; sound.landed = b.landed > 0.02;
  }
  // What the driver does: nitro, another gear, and the exhaust when the foot comes off the gas.
  const { gear, rpm } = me.ear, fires = VOICES[me.spec.id].fires.length > 0, was = sound.was;
  if (was && race.state === 'go' && was.car === me.spec.id) {
    if (b?.nitro && !was.nitro) click('nitro', 0.4);
    if (fires && gear !== was.gear && gear > 0) { click('shift', 0.08); if (gear > was.gear && rpm > 4500 && Math.random() < 0.5) click('pop', 0.3); }
    if (fires && was.gas > 0.5 && gas < 0.2 && rpm > 4200) { click('pop', 0.5); if (TURBO.includes(me.spec.id)) click('blow', 0.3); }
  }
  sound.was = { car: me.spec.id, nitro: !!b?.nitro, gear, gas };
}
