// Free drive on the festival map: roads, traffic, and places to drive to. The best at every place is kept on this device as stars.
import * as THREE from 'three';
import { abs, cos, floor, hypot, sin } from '../util/math.js';
import { $, phone } from '../env.js';
import { lines, M, use } from '../maps/course.js';
import { PLACES, PLAZAS, starsFor } from '../maps/festival.js';
import { land, landAt } from '../maps/land.js';
import { findRoad } from '../maps/roads.js';
import { beside } from '../maps/festivalScenery.js';
import { cam, inUnits, online, race, settings, store } from '../state.js';
import { cars, me, racers } from '../cars/cars.js';
import { say, seatOf } from '../net/cars.js';
import { repair } from '../cars/damage.js';
import { start, tellMe } from '../race/rules.js';
import { scene } from '../render/renderer.js';
import { seaTime } from '../render/propMaterials.js';
import { simOf } from '../physics/world.js';
import { toRoad } from '../physics/roam.js';
import { pointsFor } from './drift.js';

const best = () => store.get('festival') ?? {};
export const stars = () => { const b = best(); return PLACES.reduce((n, p) => n + starsFor(p, b[p.id]), 0); };
const dots = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
const COLORS = { race: '#ff4a3a', trap: '#35c9ff', jump: '#ffb224', drift: '#d65bff' };
const state = { on: false, places: null, here: null, last: null, jump: null, slide: { points: 0, time: 0, rest: 0 }, road: '', wait: 0, back: null };
export const roaming = () => state.on;

/** Where every place is, once the roads are laid. */
export function places() {
  if (state.places) return state.places;
  if (!lines.ring) return [];
  return state.places = PLACES.map((p) => {
    if (p.line) { const o = beside(lines[p.line], p.s, p.d ?? 0), l = lines[p.line], a = l.A[((p.s % l.L) + l.L) % l.L]; return { r: 7, ...p, x: o.d, z: -o.s, a }; }
    const spur = land.spurs.find((o) => o.id === p.id);
    if (spur) return { r: 6, ...p, x: spur.x, z: spur.z, a: spur.a, spur };
    const plaza = PLAZAS[0]; return { ...p, x: plaza.x, z: plaza.z, r: plaza.r + 2, a: 0 };
  });
}
/** Saves a result if it is the best, and says so. */
export function result(id, value, text, lower = false) {
  const p = PLACES.find((o) => o.id === id), all = best(), old = all[id], better = !old || (lower ? value < old : value > old), was = starsFor(p, old), now = starsFor(p, better ? value : old);
  if (better) { all[id] = Math.round(value * 10) / 10; store.set('festival', all); }
  tellMe(`${text}${now > was ? '  ' + dots(now) : better && old ? '  your best' : ''}`);
  return now;
}

// A column of light at every place, seen from far away.
const pillars = new THREE.Group(); pillars.visible = false; scene.add(pillars);
function raise() {
  if (pillars.children.length) return;
  const tube = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0);
  for (const p of places()) {
    const high = p.kind === 'race' ? 26 : 16, wide = p.kind === 'drift' ? 3 : p.kind === 'trap' ? 5.4 : p.r;
    const m = new THREE.Mesh(tube, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { uTime: seaTime, uColor: { value: new THREE.Color(COLORS[p.kind]) } },
      vertexShader: 'varying float vUp; varying float vFar; void main() { vUp = position.y; vec4 v = modelViewMatrix * vec4(position, 1.0); vFar = -v.z; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'uniform float uTime; uniform vec3 uColor; varying float vUp, vFar; void main() { float ring = smoothstep(0.03, 0.0, abs(fract(vUp * 2.0 - uTime * 0.35) - 0.5) - 0.02) * 0.5; gl_FragColor = vec4(uColor * (pow(1.0 - vUp, 2.2) + ring * (1.0 - vUp)) * 0.34 * smoothstep(9.0, 34.0, vFar), 0.0); }',
    }));
    m.position.set(p.x, landAt(p.x, p.z) - 0.4, p.z); m.scale.set(wide, high, wide);
    pillars.add(m);
  }
}

/** Puts a car down on a road, d metres to the right of its middle. */
function putOn(c, line, s, d) {
  const o = beside(line, s, d), i = ((floor(s) % line.L) + line.L) % line.L, a = line.A[i];
  Object.assign(c, { d: o.d, s: o.s, psi: Math.atan2(sin(a), cos(a)), u: 0, w: 0, sim: null, truth: null, trail: null, shown: null, on: null, cruise: null, turning: 0, wait: 0, think: 0, stuck: 0 });
}
const TRAFFIC = [['ring', 0, 380], ['street', 1, 700], ['hill', 0, 900]];
export const roam = {
  name: 'Free drive', about: 'Drive where you like: jumps, speed traps, drift and races to find', endless: true, free: true,
  /** With friends only people drive here. Alone, three cars of the computer are on the roads. */
  get alone() { return !!online.room; },
  begin() {
    use(null);
    Object.assign(state, { on: true, here: null, last: null, jump: null, road: '', wait: 0 }); Object.assign(state.slide, { points: 0, time: 0, rest: 0 });
    // On Main street, next to the stage. Friends stand behind each other.
    for (const c of racers()) putOn(c, lines.street, 60 - seatOf(c) * 9, 2.6);
    if (!online.room) {
      if (state.back) { putOn(me, state.back.line, state.back.s, 2.6); state.back = null; }
      TRAFFIC.forEach(([id, back, s], i) => { const c = cars[i + 1], line = back ? lines[id].back : lines[id]; putOn(c, line, s, 2.8); Object.assign(c, { on: line, onS: s, cruise: 21 + i * 2.5 }); });
    }
    cam.jump = true;
    raise(); pillars.visible = true;
    document.body.classList.add('roam');
    state.hint = 'Follow the lights';
  },
  end() {
    state.on = false; pillars.visible = false; race.assist = null;
    for (const c of cars) Object.assign(c, { on: null, cruise: null, turning: 0 });
    document.body.classList.remove('roam', 'atlas');
    $('visit').hidden = true;
    if (M.open) use(lines[M.route]);
  },
  step(dt) {
    const b = me.sim; if (!b || race.state !== 'go') return;
    const { x, z } = b, was = state.last ?? { x, z };
    state.last = { x, z };
    if (hypot(x - was.x, z - was.z) > 8) return;             // it was put somewhere else
    for (const p of places()) {
      if (p.kind === 'trap') {
        const f = (o) => (o.x - p.x) * sin(p.a) - (o.z - p.z) * cos(p.a), side = abs((x - p.x) * cos(p.a) + (z - p.z) * sin(p.a));
        if (f(was) * f({ x, z }) <= 0 && f(was) !== f({ x, z }) && side < 7.5) { const v = hypot(b.vx, b.vz); result(p.id, v * 3.6, `${Math.round(inUnits(v))} ${settings.units}`); }
      } else if (p.kind === 'jump') {
        const { spur } = p, [top] = spur.jumps[0], t = (x - spur.x) * sin(spur.a) - (z - spur.z) * cos(spur.a), side = abs((x - spur.x) * cos(spur.a) + (z - spur.z) * sin(spur.a));
        if (!state.jump && b.air > 0.05 && side < 7 && t > top - 8 && t < top + 12) state.jump = { id: p.id, x, z, air: 0 };
      } else if (p.kind === 'drift') slide(p, b, hypot(x - p.x, z - p.z) < p.r, dt);
    }
    const j = state.jump;
    if (j) { j.air = Math.max(j.air, b.air); if (b.air === 0 && j.air > 0.05) { state.jump = null; const far = hypot(x - j.x, z - j.z); if (j.air > 0.3 && far > 5) result(j.id, far, `Jump of ${Math.round(far)} m`); } }
  },
  /** Once a picture: which place and which road are we at? */
  picture(dt) {
    if (!state.on || !me.sim) return;
    if ((state.wait -= dt) > 0) return;
    state.wait = 0.15;
    if (state.hint && race.clock > 1) { tellMe(phone ? 'Tap the small map to see where the lights are' : 'Tab: big map, R: back to the road'); race.news.until += 3; state.hint = ''; }
    const { x, z } = me.sim, f = findRoad(x, z, null, 12, 9), stored = best();
    state.road = hypot(x - PLAZAS[0].x, z - PLAZAS[0].z) < PLAZAS[0].r ? PLAZAS[0].name : f ? M_NAMES[f.on.id] : land.spurs.some((o) => hypot(o.x - x, o.z - z) < 200 && abs((x - o.x) * cos(o.a) + (z - o.z) * sin(o.a)) < 9) ? 'Gravel strip' : 'Open country';
    let near = null, least = 60;
    for (const p of places()) { const e = hypot(p.x - x, p.z - z) - p.r; if (e < least) { least = e; near = p; } }
    const e = $('visit'); state.here = near && near.kind === 'race' && least < 3 && me.sim.speed < 9 ? near : null;
    e.hidden = !near || race.state !== 'go';
    if (!near) return;
    const old = stored[near.id], tell = !old ? '' : near.kind === 'race' ? `best ${old}${['st', 'nd', 'rd', 'th'][old - 1]}` : near.kind === 'trap' ? `best ${Math.round(inUnits(old / 3.6))} ${settings.units}` : near.kind === 'jump' ? `best ${Math.round(old)} m` : `best ${Math.round(old).toLocaleString('en')} points`;
    const line = near.kind !== 'race' ? tell : online.room ? 'Races with friends start in the lobby' : state.here ? phone ? 'Tap here to race' : 'Enter: start the race' : tell || 'Stop in the light to race';
    const text = `${near.name}\n${dots(starsFor(near, old))}  ${line}`;
    if (e.textContent !== text) e.textContent = text;
    e.classList.toggle('ready', !!state.here && !online.room);
  },
  hud: () => { const s = state.slide; return [state.road, `${stars()} of ${PLACES.length * 3} stars`, s.points >= 1 ? `${Math.round(s.points).toLocaleString('en')} points` : online.room ? `${racers().length} driving` : '']; },
  note: () => 'driving',
};
const M_NAMES = { ring: 'Festival ring', street: 'Main street', hill: 'Hill climb', forest: 'Forest rally' };
/** Points for slides on the plaza. The chain counts until you drive straight for a moment. There the help that stops slides is off. */
function slide(p, b, inside, dt) {
  const s = state.slide, speed = hypot(b.u, b.w), now = inside && b.u > 0 ? pointsFor(Math.atan2(abs(b.w), b.u), speed) : 0;
  if (inside && !race.assist) race.assist = { ...settings, stability: false, traction: false, road: false, braking: false }; else if (!inside && race.assist) race.assist = null;
  if (b.hit > 0.25 && s.points) { Object.assign(s, { points: 0, time: 0, rest: 0 }); tellMe('Chain lost'); }
  if (now) { s.points += now * dt * Math.min(1 + floor(s.time / 2), 5); s.time += dt; s.rest = 0; }
  else if (s.points) { s.rest += dt; if (s.rest > 1.4) { if (s.points > 150) result(p.id, s.points, `${Math.round(s.points).toLocaleString('en')} points`); Object.assign(s, { points: 0, time: 0, rest: 0 }); } }
}
/** Starts the race of the place we stand at. */
export function visit() {
  const p = state.here;
  if (!state.on || !p || online.room || race.state !== 'go') return false;
  const line = lines[p.line];
  race.visit = { id: p.id, map: p.line };
  start();
  state.back = { line, s: p.s };
  return true;
}
/** Back on the nearest road, with the dents taken out. */
export function backToRoad() { if (!state.on || race.state !== 'go') return; toRoad(simOf(me)); repair(me); if (online.room) say({ t: 'mend', seat: seatOf(me) }); Object.assign(me, { on: null, wait: 0, truth: null, trail: null }); const b = me.sim; Object.assign(me, { d: b.d, s: b.s, psi: b.psi, u: 0, w: 0 }); state.last = state.jump = null; cam.jump = true; }
/** After a race from the festival: stars for the place, and what to say. */
export function settleVisit(place) { const now = result(race.visit.id, place, '', true); race.news = null; return `${dots(now)}`; }
