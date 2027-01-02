// The sound of every place: birds and leaves in the woods, waves and gulls at the sea, bells in the high pass, the city at night, and the people beside the road.
// The recordings are made by tools/sound/make.py. Only those of this map are fetched, after the first press of a key.
import { abs, clamp, exp, min, smooth } from '../util/math.js';
import { M } from '../maps/course.js';
import { hearPeople } from '../maps/people.js';
import { camera } from '../render/renderer.js';
import { me } from '../cars/cars.js';
import { cam, race, volume } from '../state.js';

const MORE = 0.1;           // what a loop has more at each end
/** Loops and how loud, then calls from somewhere around: how loud, and how many seconds lie between them. */
const PLACES = {
  winter: { day: { winter: 1 }, night: { winter: 1 }, calls: { raven: [0.5, 17] }, dark: { owl: [0.6, 15] } },
  desert: { day: { desert: 1 }, night: { desert: 0.7, crickets: 0.7 }, calls: { raven: [0.28, 30] }, dark: {} },
  coast: { day: { sea: 1 }, night: { sea: 0.9, crickets: 0.45 }, calls: { gull: [0.5, 14] }, dark: {} },
  city: { day: { city: 1 }, night: { city: 1 }, calls: { siren: [0.5, 34] }, dark: { siren: [0.5, 34] } },
  alps: { day: { woods: 1 }, night: { crickets: 0.9, woods: 0.12 }, calls: { crow: [0.45, 19] }, dark: { owl: [0.7, 13] } },
  himal: { day: { bells: 1 }, night: { bells: 0.5, crickets: 0.5 }, calls: { raven: [0.4, 24] }, dark: { owl: [0.5, 20] } },
  gp: { day: { woods: 0.5 }, night: { crickets: 0.6 }, calls: {}, dark: {} },
  park: { day: { docks: 1 }, night: { docks: 1 }, calls: { horn: [0.7, 27], gull: [0.45, 16] }, dark: { horn: [0.7, 27] } },
  festival: { day: { woods: 0.9 }, night: { crickets: 0.9 }, calls: { crow: [0.35, 26] }, dark: { owl: [0.5, 20] } },
};
/** What is heard here with this weather and at this time. */
export function soundsOf(m) {
  const p = PLACES[m.open ? 'festival' : m.id] ?? PLACES.festival, loops = { ...m.night ? p.night : p.day }; let calls = { ...m.night ? p.dark : p.calls };
  if (m.fall === 'rain') { for (const n in loops) loops[n] *= 0.35; loops.rain = 1.1; calls = { thunder: [0.8, 22] }; }       // the animals hide
  if (m.cover) { for (const n in loops) loops[n] *= n === 'sea' || n === 'city' || n === 'docks' ? 0.7 : 0.15; loops.winter = 0.9; }
  return { loops, calls };
}
export const places = { look: null, loops: {}, gain: null, ready: new Set(), loud: 0, joy: 0, shouts: 0, calls: 0 };
const files = new Map(), next = {};
const fetched = (x, name) => { if (!files.has(name)) files.set(name, fetch(`assets/sound/${name}.mp3`).then((r) => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); }).then((b) => x.decodeAudioData(b)).then((b) => { places.ready.add(name); return b; }).catch(() => { files.delete(name); return null; })); return files.get(name); };
/** A loop that is quiet until somebody turns it up. */
function loop(x, name) {
  const g = x.createGain(), side = x.createStereoPanner(), l = { gain: g.gain, pan: side.pan, want: 0, node: null, gone: false };
  g.gain.value = 0; g.connect(side); side.connect(places.gain);
  fetched(x, name).then((b) => { if (!b || l.gone) return; const n = l.node = x.createBufferSource(); n.buffer = b; n.loop = true; n.loopStart = MORE; n.loopEnd = b.duration - MORE; n.connect(g); n.start(0, MORE + Math.random() * (b.duration - 3 * MORE)); });
  l.stop = () => { l.gone = true; g.gain.setTargetAtTime(0, x.currentTime, 0.4); setTimeout(() => { l.node?.stop(); side.disconnect(); }, 2500); };
  return l;
}
/** One call or shout from a side, near or far. */
function once(x, name, loud, pan, dull = 16000) {
  fetched(x, name).then((b) => {
    if (!b || x.state !== 'running') return;
    const n = x.createBufferSource(), g = x.createGain(), side = x.createStereoPanner(), f = x.createBiquadFilter();
    n.buffer = b; n.playbackRate.value = 0.94 + Math.random() * 0.12; f.type = 'lowpass'; f.frequency.value = dull; g.gain.value = loud; side.pan.value = pan;
    n.connect(f); f.connect(g); g.connect(side); side.connect(places.gain); n.start(); n.onended = () => side.disconnect();
  });
}
let shoutAt = 0, hitsWere = 0;
/** Once for every picture, also in the menu. `out` is where all sound goes. */
export function playPlaces(x, out, on, dt) {
  if (!places.gain) { places.gain = x.createGain(); places.gain.gain.value = 0; places.gain.connect(out); }
  const t = x.currentTime, to = (p, v, slow = 0.25) => p.setTargetAtTime(v, t, slow);
  to(places.gain.gain, on ? volume('around') : 0, 0.1);
  if (!on) return;
  const look = `${M.id} ${M.look ?? ''}`;
  if (places.look !== look) {
    const { loops, calls } = soundsOf(M); places.look = look; places.calls = calls;
    for (const l of Object.values(places.loops)) l.stop();
    places.loops = Object.fromEntries([...Object.entries(loops), ['crowd', 0], ['roar', 0]].map(([name, loud]) => { const l = loop(x, name); l.want = loud; return [name, l]; }));
    for (const name in calls) next[name] = t + 3 + Math.random() * calls[name][1] * 0.6;
  }
  const driving = race.state === 'go' || race.state === 'replay', v = driving ? abs(me.u) : 0, inside = driving && cam.view === 3 ? 0.55 : 1, quiet = (1 - 0.45 * smooth(8, 60, v)) * inside * (race.state === 'ready' ? 0.62 : 1);
  for (const [name, l] of Object.entries(places.loops)) if (name !== 'crowd' && name !== 'roar') to(l.gain, l.want * quiet);
  for (const name in places.calls) if (t > next[name]) { const [loud, every] = places.calls[name]; next[name] = t + every * (0.5 + Math.random()); once(x, name, loud * quiet * (0.55 + 0.45 * Math.random()), Math.random() * 1.6 - 0.8, 2500 + Math.random() * 9000); }
  // The people: they talk while they wait, and roar when somebody comes.
  const p = camera.position, h = hearPeople(p.x, p.z), m = camera.matrixWorld.elements, pan = clamp(h.x * m[0] + h.z * m[2], -0.8, 0.8), k = 1 - exp(-dt * (h.joy > places.joy ? 5 : 1.1));
  const was = places.joy; places.joy += (h.joy - places.joy) * k; places.loud = h.loud;
  const { crowd, roar } = places.loops, walls = inside * (race.state === 'ready' ? 0.5 : 1);
  to(crowd.gain, 1.1 * h.loud * (1 - 0.6 * places.joy) * walls, 0.1); to(roar.gain, 0.85 * h.loud ** 0.8 * places.joy ** 1.4 * walls * (0.9 + 0.1 * Math.sin(t * 1.7)), 0.09); to(crowd.pan, pan * 0.7, 0.1); to(roar.pan, pan, 0.1);
  const hits = me.hits?.length ?? 0, crash = hits > hitsWere; hitsWere = hits;
  if (h.loud > 0.12 && t > shoutAt && (crash || places.joy > 0.35 && places.joy > was)) { shoutAt = t + 1.6 + Math.random() * 3; places.shouts++; once(x, `shout${1 + Math.floor(Math.random() * 4)}`, 0.75 * min(1.2, 0.3 + h.loud) * walls, clamp(pan + Math.random() * 0.6 - 0.3, -1, 1)); }
}
