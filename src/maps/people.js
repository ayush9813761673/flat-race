// Who stands where beside the road, and which of their three shapes is drawn. The shapes are in render/people.js.
import * as THREE from 'three';
import { clamp, exp, floor, hypot, max, smooth } from '../util/math.js';
import { phone } from '../env.js';
import { M } from './course.js';
import { reach } from './reach.js';
import { CALM, CHEER, LODS, WARM, fetchPeople, sight } from '../render/people.js';
import { racers } from '../cars/cars.js';
import { race } from '../state.js';

const NEAR = phone ? 6 : 11, MID = phone ? 22 : 44, FAR = phone ? 260 : 420, CELL = 40;
let crowd = [], cells = new Map(), meshes = {}, group = null, stale = true, turn = 0;
const last = { x: 0, z: 0, fx: 0, fz: 0 };

export function clearPeople() {
  for (const byLod of Object.values(meshes)) for (const m of Object.values(byLod)) m.dispose();
  crowd = []; cells.clear(); meshes = {}; group = null;
}
/** Adds people. Gives back something that takes the place of each one, like a mesh of many copies. */
export function addPeople(name, list) {
  const kinds = M.snow ? WARM : name === 'fan' ? CHEER : CALM, first = crowd.length;
  list.forEach((o, i) => crowd.push({ kind: kinds[(i * 7 + floor(i / 5) * 3 + floor(i / 11)) % kinds.length], color: o.color, matrix: new Float32Array(16), cell: null }));
  return {
    material: null, instanceMatrix: {},
    setMatrixAt(i, m) { m.toArray(crowd[first + i].matrix); },
    computeBoundingSphere() {                     // all of them have been put down
      cells.clear(); stale = true;
      for (const p of crowd) { const x = floor(p.matrix[12] / CELL), z = floor(p.matrix[14] / CELL), key = `${x} ${z}`; if (!cells.has(key)) cells.set(key, { x: (x + 0.5) * CELL, z: (z + 0.5) * CELL, list: [] }); cells.get(key).list.push(p); }
    },
  };
}
/** Everybody on this map, for tests. */
export const everybody = () => crowd;
/** Brings the meshes once everybody has been counted. They come a little later than the map, like the plants. */
export function buildPeople(world) {
  if (!crowd.length) return;
  const mine = group = new THREE.Group(), many = {};
  world.add(mine);
  for (const p of crowd) many[p.kind] = (many[p.kind] ?? 0) + 1;
  fetchPeople().then((kinds) => {
    if (group !== mine) return;                   // another map by now
    for (const [kind, n] of Object.entries(many)) {
      meshes[kind] = {};
      for (const lod of LODS) {
        const m = meshes[kind][lod] = new THREE.InstancedMesh(kinds[kind][lod], kinds[kind].material, lod === 'far' ? n : Math.min(n, lod === 'near' ? 120 : 700));
        m.setColorAt(0, new THREE.Color()); m.customDepthMaterial = kinds[kind].depth; m.castShadow = lod !== 'far'; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false;
        mine.add(m);
      }
    }
    stale = true;
  }).catch(() => {});
}
/** Tells everybody where the cars are, and whether there is something for all of them to cheer at: the start and the end of a race. */
export function showCars() {
  const list = racers();
  sight.cars.value.forEach((v, i) => { const c = list[i], m = c?.root.matrixWorld.elements; if (m) v.set(m[12], m[14], -m[8] * c.u, -m[10] * c.u); else v.set(1e4, 1e4, 0, 0); });
  sight.joy.value = race.state === 'count' ? (race.count < 1.2 ? 1 : 0.45) : race.state === 'done' || race.state === 'go' && race.clock < 5 ? 1 : 0;
  sight.wave.value = +(M.id === 'gp');
}
/** What one hears of the crowd at a place: how loud it is, how much it cheers, and its direction as x and z. */
export function hearPeople(x, z) {
  let loud = 0, joy = 0, dx = 0, dz = 0;
  for (const c of cells.values()) {
    const cx = c.x - x, cz = c.z - z, d = hypot(cx, cz); if (d > 220) continue;
    const n = c.list.length / (1 + (d / 20) ** 2);
    let mine = sight.joy.value;
    for (const v of sight.cars.value) { const fast = hypot(v.z, v.w), ax = c.x - v.x, az = c.z - v.y, t = clamp((ax * v.z + az * v.w) / max(fast * fast, 1), -2.4, 1.6); mine = max(mine, smooth(75, 22, hypot(ax - v.z * t, az - v.w * t)) * smooth(2, 14, fast)); }
    loud += n; joy += n * mine; dx += n * cx / (d + 6); dz += n * cz / (d + 6);
  }
  return loud ? { loud: 1 - exp(-loud / 30), joy: joy / loud, x: dx / loud, z: dz / loud } : { loud: 0, joy: 0, x: 0, z: 0 };
}
const look = new THREE.Vector3();
/** Gives each person near the camera the shape for its distance. Nobody is drawn far behind the camera. */
export function detailPeople(camera) {
  if (!group?.children.length) return;
  const { x, y, z } = camera.position; camera.getWorldDirection(look);
  const l = hypot(look.x, look.z) || 1, fx = look.x / l, fz = look.z / l;
  if (!stale && hypot(x - last.x, z - last.z) < 2.5 && fx * last.fx + fz * last.fz > 0.995 && ++turn % 20) return;
  stale = false; Object.assign(last, { x, z, fx, fz });
  const close = NEAR * reach.people, middle = MID * reach.people;
  const level = hypot(look.x, look.z) > 0.5;      // looking steeply down one sees to all sides
  for (const byLod of Object.values(meshes)) for (const m of Object.values(byLod)) m.count = 0;
  for (const c of cells.values()) {
    const cx = c.x - x, cz = c.z - z, away = hypot(cx, cz);
    if (away > FAR + CELL || (level && away > CELL * 1.5 && cx * fx + cz * fz < away * 0.25 - CELL)) continue;
    for (const p of c.list) {
      const a = p.matrix, dx = a[12] - x, dz = a[14] - z, d = hypot(dx, a[13] - y, dz);
      if (d > FAR || (level && d > 28 && dx * fx + dz * fz < d * 0.3)) continue;
      const of = meshes[p.kind]; let m = d < close ? of.near : d < middle ? of.mid : of.far;
      if (m.count >= m.instanceMatrix.count) m = m === of.near && of.mid.count < of.mid.instanceMatrix.count ? of.mid : of.far;
      if (m.count >= m.instanceMatrix.count) continue;
      m.instanceMatrix.array.set(a, m.count * 16); p.color.toArray(m.instanceColor.array, m.count * 3); m.count++;
    }
  }
  for (const byLod of Object.values(meshes)) for (const m of Object.values(byLod)) {
    m.visible = m.count > 0; if (!m.count) continue;
    for (const [b, n] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { b.clearUpdateRanges(); b.addUpdateRange(0, m.count * n); b.needsUpdate = true; }
  }
}
