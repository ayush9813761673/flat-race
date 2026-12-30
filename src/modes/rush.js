// Checkpoint rush: every gate gives you a little more time, and every time a little less.
import * as THREE from 'three';
import { floor, max, PI } from '../util/math.js';
import { LOOP, M, road } from '../maps/course.js';
import { place } from '../maps/place.js';
import { race } from '../state.js';
import { me, racers } from '../cars/cars.js';
import { speedPlan } from '../race/ai.js';
import { endFor, nth, placeOf, tellMe } from '../race/rules.js';
import { scene } from '../render/renderer.js';
import { medalFor } from './medals.js';

const state = { left: 0, gate: 0, step: 400 };
/** The seconds a good driver needs from one place to another. */
export function par(id, from, to) { const v = speedPlan(id); let t = 0; for (let s = Math.round(from); s < to; s++) t += 1 / max(v[((s % LOOP) + LOOP) % LOOP] * 0.93, 8); return t; }
/** How generous gate number n is. */
export const kind = (n) => max(1.3 - 0.018 * n, 0.8);
// Two glowing arches that jump ahead: the next gate and the one after it.
const glow = new THREE.MeshStandardMaterial({ color: '#0b2a1c', emissive: '#2dffa0', emissiveIntensity: 2.2 }), faint = new THREE.MeshStandardMaterial({ color: '#0b2a1c', emissive: '#2dffa0', emissiveIntensity: 0.5 });
const arches = [glow, faint].map((m) => {
  const g = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 3; i++) g.add(new THREE.Mesh(box, m));
  g.visible = false; scene.add(g);
  return g;
});
function show() {
  arches.forEach((g, i) => {
    const s = (state.gate + 1 + i) * state.step, wide = M.wall + 0.7, [a, b, c] = g.children;
    g.visible = true;
    place(0, s, 0, g.position); g.rotation.y = -road(s).a;
    a.position.set(-wide, 2.3, 0); b.position.set(wide, 2.3, 0); a.scale.set(0.22, 5, 0.22); b.scale.set(0.22, 5, 0.22);
    c.position.set(0, 4.8, 0); c.scale.set(wide * 2 + 0.22, 0.3, 0.3);
  });
}
export const rush = {
  name: 'Checkpoint rush', about: 'Reach the next gate before the time is up', alone: true, endless: true, medals: [8, 16, 26],
  begin() {
    state.step = LOOP / Math.round(LOOP / 380); state.gate = 0;
    state.left = 6 + par(me.spec.id, 0, state.step) * 1.3;
    show();
  },
  step(dt) {
    if (me.done) return;
    state.left -= dt;
    if (me.s >= (state.gate + 1) * state.step) {
      const n = ++state.gate, more = par(me.spec.id, n * state.step, (n + 1) * state.step) * kind(n);
      state.left += more; tellMe(`+${more.toFixed(1)} s`); show();
    }
    if (state.left <= 0) { state.left = 0; me.reached = me.s; me.score = Math.round(max(me.s, 0)); endFor(me); }
  },
  end() { for (const g of arches) g.visible = false; },
  rank: (c) => c.done ? c.reached ?? c.s : c.s,
  hud: () => [state.left.toFixed(1), `Gate ${state.gate + 1}`, racers().length > 1 ? nth(placeOf(me)) : `${(max(me.s, 0) / 1000).toFixed(1)} km`],
  note: (c) => c.done ? `${((c.reached ?? c.s) / 1000).toFixed(2)} km` : 'still going',
  verdict: () => `You reached ${state.gate} gate${state.gate === 1 ? '' : 's'} in ${floor(me.done)} seconds.${racers().length > 1 ? ` That is ${nth(placeOf(me))}.` : medalFor('rush', state.gate)}`,
  score: () => state.gate,
};
