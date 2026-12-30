// Time trial: your best lap drives along as a ghost. It is kept on this device.
import * as THREE from 'three';
import { abs, clamp, floor, mix } from '../util/math.js';
import { LOOP } from '../maps/course.js';
import { race, store, auto } from '../state.js';
import { cars, giveCar, me } from '../cars/cars.js';
import { pose } from '../cars/pose.js';
import { bestKey, clockText } from '../race/rules.js';
import { M } from '../maps/course.js';

const EVERY = 0.1, N = 5, state = { now: [], best: null, gap: null, at: 0 };
const key = () => `ghost:${bestKey(M.id)}`;
const clear = new THREE.MeshStandardMaterial({
  color: '#7fd4ff', emissive: '#2a8cc8', emissiveIntensity: 0.5, roughness: 0.3, transparent: true, depthWrite: false,
  blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendAlpha: 0.3, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
});
const ghost = () => cars[1];
function dress() {
  const g = ghost(), { best } = state;
  g.root.visible = false;
  if (!best) return;
  if (g.clear !== best.car) g.renew = true;                 // it may still have its own paint
  giveCar(g, best.car);
  if (!g.clear) { g.clear = g.spec.id; g.root.traverse((o) => { if (o.isMesh) { o.material = clear; o.castShadow = false; } }); }
  Object.assign(g, { sim: null, shown: null, trail: null, roll: 0, dip: 0, w: 0, steer: 0, u: 0 });
}
/** The numbers of the ghost, t seconds into its lap. */
export function ghostAt(best, t) {
  const n = best.p.length / N, f = clamp(t / EVERY, 0, n - 1), i = floor(f), j = Math.min(i + 1, n - 1), k = f - i, v = (x) => mix(best.p[i * N + x], best.p[j * N + x], k) / 1000;
  return { d: v(0), s: v(1), psi: v(2), steer: v(3), lift: v(4) };
}
export const time = {
  name: 'Time trial', about: 'Alone against your best lap, which drives along as a ghost', alone: true,
  begin() { Object.assign(state, { now: [], best: store.get(key()), gap: null, at: 0 }); dress(); },
  step() {
    const t = race.clock - me.lapAt;
    if (!me.done && t >= state.now.length / N * EVERY) { const s = me.s - me.laps * LOOP; state.now.push(...[me.d, s, me.psi, me.steer, me.lift].map((x) => Math.round(x * 1000))); }
  },
  /** After a lap: is it the new ghost? */
  lap(c, seconds) {
    if (c !== me) return;
    if (!auto && (!state.best || seconds < state.best.time)) { state.best = { time: seconds, car: me.spec.id, p: state.now }; store.set(key(), state.best); state.fresh = true; }
    state.now = [];
  },
  /** Once a picture: puts the ghost where it was. */
  picture(dt) {
    const g = ghost(), { best } = state;
    if (state.fresh) { state.fresh = false; dress(); }
    if (!best || me.done || race.state !== 'go') { g.root.visible = false; return; }
    const t = race.clock - me.lapAt, q = ghostAt(best, t), before = g.s;
    Object.assign(g, q, { s: q.s + me.laps * LOOP, u: dt > 0 ? clamp((q.s + me.laps * LOOP - before) / dt, 0, 110) : 0 });
    g.trail = null;
    pose(g, dt);
    g.root.visible = t < best.time && abs(g.s - me.s) > 0.5;
    // How far behind or ahead: when was the ghost where I am now?
    const mine = (me.s - me.laps * LOOP) * 1000, n = best.p.length / N;
    if (state.at >= n || best.p[state.at * N + 1] > mine + 5000) state.at = 0;
    while (state.at < n - 1 && best.p[(state.at + 1) * N + 1] <= mine) state.at++;
    const a = best.p[state.at * N + 1], b = best.p[Math.min(state.at + 1, n - 1) * N + 1];
    state.gap = t - (state.at + (b > a ? clamp((mine - a) / (b - a), 0, 1) : 0)) * EVERY;
  },
  end() { const g = ghost(); g.root.visible = false; if (g.clear) g.renew = true; },
  hud: (lap) => [clockText(me.done || race.clock), lap, state.best && state.gap !== null && !me.done ? `${state.gap < 0 ? '−' : '+'}${abs(state.gap).toFixed(1)} to your ghost` : me.best ? `Best lap ${clockText(me.best)}` : ''],
};
