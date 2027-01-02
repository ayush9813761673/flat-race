// Puts trees, houses, lamps and people beside the road.
import * as THREE from 'three';
import { floor, dice, mix, noise, abs, sin, cos, sign, PI } from '../util/math.js';
import { phone } from '../env.js';
import { ground, road, wrap, LOOP, ROAD, roomAt, lakeAt, LAKE, pieceOf, plainly, seaside, TILE, M, path } from './course.js';
import { place } from './place.js';
import { mat, col, matte } from '../render/materials.js';
import { shape, cube } from './shapes.js';
import { world } from './build.js';
import { clearPlants, growPlants, isPlant, small } from './plants.js';
import { addPeople, buildPeople, clearPeople } from './people.js';
import { cutNear, cuts, HALF, ramps } from './tricks.js';
import { furnishFestival } from './festivalScenery.js';

export const props = [];     // { mesh, list: [{ d, s, up, turn, size: [x, y, z] }] }
/** Puts every tree, rock and pole on the ground. Call it again when ground() changes. */
export function seatProps() { plainly(seat); }
function seat() {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), z = new THREE.Vector3(), v = new THREE.Vector3(), r = new THREE.Quaternion(), material = (o) => o.material;
  for (const { mesh, list } of props) {
    list.forEach((o, i) => {
      if (o.between) {                                      // from one place to another
        const [d0, s0, d1, s1] = o.between, a = place(d0, s0, 0, p), b = place(d1, s1, 0, v);
        q.setFromUnitVectors(z.set(0, 0, 1), v.sub(a).normalize());
        p.addScaledVector(v, 25 * o.size[2]);
        return mesh.setMatrixAt(i, m.compose(p, q, z.fromArray(o.size)));
      }
      q.setFromEuler(e.set(o.tilt ?? 0, o.along ? o.turn - road(o.s).a : o.turn, 0, 'YXZ'));
      if (o.on) {                                            // stands on something else
        const b = o.on;
        r.setFromEuler(e.set(0, b.turn - road(b.s).a, 0));
        place(b.d, b.s, b.up, p).add(v.fromArray(o.at).multiply(z.fromArray(b.size)).applyQuaternion(r));
        q.setFromEuler(e.set(0, o.turn, 0)).premultiply(r);
        z.fromArray(o.size);
        if (material(mesh) === mat.neon) z.multiply(v.fromArray(b.size));
        return mesh.setMatrixAt(i, m.compose(p, q, z));
      }
      place(o.d, o.s, o.up, p);
      if (o.level !== undefined) p.y = o.level;
      mesh.setMatrixAt(i, m.compose(p, q, z.fromArray(o.size)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
}
// Open maps: how many metres away these are still drawn.
const SEEN = { stick: 260, stone: 420, hay: 480, flag: 480, lantern: 480, parked: 520, tires: 480, rampside: 560, stall: 700, tent: 700, board: 700, tower: 800, cabin: 1000, house: 1100 };
const LOW = new Set(['fence', 'parapet', 'barrier', 'rail', 'drywall', 'stick', 'tower', 'grass']), BIG = new Set(['house', 'adobe', 'gas', 'chapel', 'stonehouse', 'cabin', 'stand', 'tent', 'tank']);
/** Adds a list of things, in pieces of 250 m so that only the ones in the picture are drawn. */
export function addProps(name, material, all, quiet) {
  const parts = new Map(), group = new THREE.Group();
  // Nothing stands on a shortcut: houses and rocks stay further away than fences.
  if (cuts.length) all = all.filter((o) => { const q = o.on ?? o, r = road(q.s), near = cutNear(q.s, r.x + cos(r.a) * q.d, r.z + sin(r.a) * q.d, 30); return !near || abs(near.e) > HALF + (LOW.has(name) ? 0.6 : 2 + 1.6 * Math.max(q.size[0], q.size[2]) * (isPlant(name) ? 1 : BIG.has(name) ? 4 : 1)); });
  if (ramps.length && (isPlant(name) || name === 'stone')) all = all.filter((o) => { const r = road(o.s), x = r.x + cos(r.a) * o.d, z = r.z + sin(r.a) * o.d; return !ramps.some((q) => { const dx = x - q.x, dz = z - q.z, t = dx * q.fx + dz * q.fz; return t > -5 && t < 17 && abs(dz * q.fx - dx * q.fz) < 3.6; }); });
  if (!all.length) return group;
  if (isPlant(name)) { growPlants(name, all, (mesh, list) => { props.push({ mesh, list }); group.add(mesh); }); world.add(group); return group; }
  for (const o of all) { const k = pieceOf(o.on ?? o, 250); if (!parts.has(k)) parts.set(k, []); parts.get(k).push(o); }
  for (const [k, list] of parts) {
    const mesh = new THREE.InstancedMesh(shape(name), material, list.length);
    if (list[0].color) list.forEach((o, i) => mesh.setColorAt(i, o.color));
    mesh.castShadow = !quiet; mesh.receiveShadow = true;
    props.push({ mesh, list });
    if (M.open && SEEN[name]) small.push({ mesh, reach: SEEN[name], x: (floor(k / 100) + 0.5) * TILE - 1200, z: 1200 - (k % 100 + 0.5) * TILE });
    group.add(mesh);
  }
  world.add(group);
  return group;
}

/** The people of this map: calm ones and ones who cheer. */
export function crowdOf(people, fans) {
  for (const [name, list] of [['person', people], ['fan', fans]]) if (list.length) props.push({ mesh: addPeople(name, list), list });
  buildPeople(world);
}

/** Everything that stands beside the road of this map. */
export function furnish() {
  clearPeople();
  if (M.open) { props.lumps = null; clearPlants(); return plainly(furnishFestival); }
  const rnd = dice(42), many = phone ? 0.5 : 1, either = () => (rnd() < 0.5 ? -1 : 1), gray = (v) => new THREE.Color().setScalar(v), pick = (list) => list[floor(rnd() * list.length)];
  /** n things between two distances from the road, as long as there is ground. `make` gets the place and returns the thing. */
  const scatter = (n, from, to, power, make, test = () => true) => {
    const out = [];
    for (let i = 0; i < n * many; i++) {
      const s = rnd() * LOOP, d = either() * mix(from, to, rnd() ** power), o = { d, s, up: 0, turn: rnd() * 6.28, size: [1, 1, 1] };
      if (abs(d) < roomAt(d, s) - 3 && test(d, s)) out.push(Object.assign(o, make(o)));
    }
    return out;
  };
  const even = (step, d, more) => { const out = []; for (let s = step / 2; s < LOOP; s += step) for (const e of [-1, 1]) out.push({ d: e * d, s, up: 0, turn: 0, along: true, size: [1, 1, 1], ...more?.(e, s) }); return out; };
  const tree = (o, lo, hi, color) => { const h = mix(lo, hi, rnd()); return { up: -0.15, size: [h * mix(0.85, 1.1, rnd()), h, h * mix(0.85, 1.1, rnd())], color }; };
  const stones = (n, from, to, big) => scatter(n, from, to, 2, () => { const r = mix(0.35, big, rnd() ** 2); return { up: r * 0.15, tilt: rnd(), size: [r * 1.3, r * 0.8, r] }; }, (d, s) => lakeAt(d, s) > 1.1);
  const land = (d, s) => !seaside(d) || abs(d) < 28;
  const forest = (o) => rnd() < 0.42 + 0.4 * sin(o.s / 62 + sign(o.d) * 2) + 0.25 * sin(o.s / 23 + o.d / 19);
  props.lumps = null; clearPlants();

  if (M.id === 'winter') {
    // The forest comes in groups: a slow wave along the road decides how thick it is.
    const trees = scatter(5000, 11, 136, 1.5, (o) => tree(o, 0.75, 1.75, gray(mix(0.8, 1.15, rnd()))), (d, s) => lakeAt(d, s) > 1.25).filter(forest);
    const row = (from, to, step, d0, d1, side, lo, hi, v0, v1) => { for (let s = from; s < to; s += mix(...step, rnd())) { const d = side() * mix(d0, d1, rnd()), h = mix(lo, hi, rnd()); if (lakeAt(d, s) > 1.45) trees.push({ d, s, up: -0.15, turn: rnd() * 6.28, size: [h * 0.9, h, h * 0.9], color: gray(mix(v0, v1, rnd())) }); } };
    row(10, LOOP - 60, [7, 34], 9.5, 14, () => 1, 0.9, 1.6, 0.8, 1.1);
    row(14, 165, [5, 11], 8.2, 11.5, () => 1, 1, 1.6, 0.8, 1.05);          // so long shadows lie across the road after the start
    row(220, 420, [0.3, 0.9], 7.6, 34, either, 1.1, 2, 0.45, 0.7);           // the dark forest
    addProps('spruce', mat.tree, trees);
    addProps('stone', mat.rock, stones(260, 8.5, 68, 1.5));
    addProps('stick', mat.pole, even(25, 5.1, () => ({ up: 0.6 })));
    // Lumps of snow the plough left on the banks.
    props.lumps = addProps('lump', mat.lump, scatter(9000, 4.25, 6.85, 1.3, () => { const r = mix(0.03, 0.12, rnd() ** 3); return { up: -r * 0.1, tilt: rnd() * 0.5, size: [r * mix(0.8, 1.8, rnd()), r * mix(0.45, 0.8, rnd()), r] }; }, (d, s) => lakeAt(d, s) > 1.15), true);
  }
  if (M.id === 'desert') {
    addProps('mesa', mat.cliff, scatter(130, 45, 140, 0.8, () => { const r = mix(8, 24, rnd()); return { up: -1.5, size: [r, r * mix(0.8, 1.7, rnd()), r * mix(0.8, 1.2, rnd())], color: gray(mix(0.8, 1.1, rnd())) }; }, (d, s) => abs(d) < roomAt(d, s) - 25 && s > 90));
    addProps('mesa', mat.cliff, scatter(46, 19, 27, 1, () => { const r = mix(2.5, 5, rnd()); return { up: -0.6, size: [r, r * mix(1.2, 2.6, rnd()), r], color: gray(mix(0.85, 1.15, rnd())) }; }, (d, s) => s > 130 && s < LOOP - 40));
    addProps('cactus', mat.tree, scatter(420, 12.5, 90, 1.6, (o) => tree(o, 0.7, 1.7, gray(mix(0.8, 1.2, rnd())))));
    addProps('quiver', null, scatter(260, 13, 80, 1.3, (o) => tree(o, 0.8, 1.7, gray(mix(0.85, 1.15, rnd())))));
    addProps('bush', mat.tree, scatter(1500, 11.8, 110, 1.6, () => { const r = mix(0.4, 1.2, rnd()); return { size: [r, r, r], color: pick([col('#8d7a45'), col('#a28a52'), col('#6f7340')]) }; }));
    addProps('stone', mat.rock, stones(520, 12, 90, 2.4));
    addProps('fence', mat.tree, even(4, M.wall + 1.2));
  }
  if (M.id === 'coast') {
    addProps('palm', mat.tree, scatter(900, 11, 90, 1.8, (o) => tree(o, 0.85, 1.5, gray(mix(0.85, 1.15, rnd()))), land));
    addProps('palm', mat.tree, even(23, 10.6, (e) => ({ along: false, turn: rnd() * 6.28, size: Array(3).fill(mix(1.05, 1.35, rnd())), up: -0.1, color: gray(mix(0.9, 1.1, rnd())) })));
    addProps('leafy', mat.tree, scatter(900, 16, 120, 1.1, (o) => tree(o, 0.8, 1.5, pick([col('#5f8a3c'), col('#4c7a38'), col('#79984a')])), (d) => !seaside(d)));
    addProps('bush', mat.tree, scatter(1800, 10.6, 100, 1.5, () => { const r = mix(0.5, 1.4, rnd()); return { size: [r, r, r], color: pick([col('#5d8a3a'), col('#7a9a48'), col('#c2557a'), col('#4f7a3a')]) }; }, land));
    addProps('house', mat.tree, scatter(150, 24, 95, 0.9, () => { const w = mix(6, 11, rnd()); return { along: true, turn: floor(rnd() * 4) * PI / 2, size: [w, mix(3.6, 7, rnd()), w * mix(0.8, 1.2, rnd())], color: pick([col('#fff8ea'), col('#f6d9b8'), col('#f3e2c7'), col('#e9b48c'), col('#dfe8ea')]) }; }, (d) => !seaside(d)));
    addProps('stone', mat.rock, stones(420, 12, 60, 2.2));
    addProps('parapet', mat.tree, even(4, M.wall + 1.2));
  }
  if (M.id === 'city') {
    const towers = [], neon = [], hues = ['#ff2e7e', '#21d4fd', '#ffb224', '#8b5bff', '#2dffa0', '#ff4b2e'].map(col);
    const house = (d, s, w, h, l) => {
      if (abs(d) + l / 2 > roomAt(d, s) - 2) return;
      towers.push({ d, s, up: -1, turn: 0, along: true, size: [l, h, w], color: pick(['#3c4250', '#4a4650', '#38424a', '#544c4a', '#2f3440'].map(col)) });
      if (rnd() < 0.45) { const c = pick(hues), front = d - sign(d) * (l / 2 + 0.12); if (rnd() < 0.5) neon.push({ d: front, s: s + (rnd() - 0.5) * w * 0.7, up: mix(5, 9, rnd()), turn: 0, along: true, size: [0.25, mix(4, 9, rnd()), 0.8], color: c }); else neon.push({ d: front, s, up: h - 1.9, turn: 0, along: true, size: [0.25, 0.4, w], color: c }); }
    };
    for (const e of [-1, 1]) for (let s = 6; s < LOOP - 8;) { const w = mix(11, 20, rnd()), l = mix(12, 20, rnd()); house(e * (15 + l / 2 + rnd() * 3), s + w / 2, w, mix(9, 34, rnd() ** 1.6), l); s += w * (1 + abs(path.K[floor(wrap(s))]) * (path.K[floor(wrap(s))] * e > 0 ? 34 : 0)) + (rnd() < 0.15 ? 14 : 1.5); }
    for (const o of scatter(230 / many, 52, 118, 1, () => ({}))) house(o.d, o.s, mix(16, 30, rnd()), mix(30, 95, rnd() ** 1.5), mix(16, 28, rnd()));
    addProps('tower', mat.tower, towers);
    addProps('tower', mat.neon, neon, true);
    const posts = []; for (let i = 0; i * 40 < LOOP; i++) posts.push({ d: (i % 2 ? -1 : 1) * (M.wall + 2.3), s: i * 40, up: 0, turn: i % 2 ? PI : 0, along: true, size: [1, 1, 1] });
    addProps('street', mat.tree, posts);
    addProps('tower', mat.neon, posts.map((o) => ({ ...o, d: o.d - sign(o.d) * 1.8, up: 6.72, size: [0.9, 0.1, 0.28], color: col('#ffc98a') })), true);
    addProps('barrier', mat.tree, even(4, M.wall + 1.2));
    addProps('tower', mat.neon, even(16, M.wall + 1.02, (e, s) => ({ up: 0.62, size: [0.04, 0.12, 0.6], color: e > 0 ? col('#ff5a3c') : col('#ffd28a') })), true);
  }
  if (M.id === 'alps') {
    const reds = ['#d8742a', '#c8501f', '#e0a030', '#b5391f', '#d9b13a', '#8a8a3a'].map(col);
    addProps('leafy', mat.tree, scatter(3600, 11.5, 130, 1.5, (o) => tree(o, 0.8, 1.9, pick(reds).clone().multiplyScalar(mix(0.8, 1.15, rnd())))).filter(() => rnd() < 0.8));
    addProps('spruce', mat.tree, scatter(1500, 12, 130, 1.2, (o) => tree(o, 1, 2, gray(mix(0.7, 1, rnd())))));
    addProps('bush', mat.tree, scatter(1300, 10.4, 60, 1.5, () => { const r = mix(0.35, 0.9, rnd()); return { size: [r, r, r], color: pick(reds) }; }));
    addProps('stone', mat.rock, stones(700, 10.6, 80, 2.8));
    addProps('rail', mat.tree, even(4, M.wall + 1.2, (e) => ({ turn: e > 0 ? 0 : PI })));
  }
  // Grass and small plants along the road.
  const GRASS = { coast: ['#7f9c4a', '#a9ab5c', 48000, 1.4, 1.2], alps: ['#8e8d4a', '#b08a48', 48000, 0.9, 1.3], gp: ['#6f9a45', '#86a552', 26000, 7.6, 0.7], himal: ['#8a9148', '#b09a55', 62000, 0.8, 1.2], desert: ['#a8935a', '#8d8450', 5200, 5.6, 1] }[M.id];
  if (GRASS && !phone) {
    const [a, b, n, from, high] = GRASS, A = col(a), B = col(b), tufts = [];
    for (let i = 0; i < n; i++) { const s = rnd() * LOOP, d = either() * (ROAD + from + 13 * rnd() ** 1.7), h = high * mix(0.45, 1.2, rnd()) * mix(0.6, 1.25, noise(s / 9 + 7, d / 3 + 50)); if (!seaside(d) || abs(d) < 15) tufts.push({ d, s, up: 0, turn: rnd() * 6.28, size: [mix(0.5, 1, rnd()), h, mix(0.5, 1, rnd())], color: A.clone().lerp(B, rnd()).multiplyScalar(mix(0.8, 1.15, rnd())) }); }
    addProps('grass', null, tufts, true);
  }
  // ── What every place has near its start: lamps, flags and people behind the barrier ──
  const SHIRTS = ['#d8382b', '#2467b8', '#f0b323', '#2f8f5b', '#ffffff', '#e86aa6', '#20262e', '#f07a2a', '#58b4e0', '#8a5bd0', '#c9d64a'].map(col);
  const people = [], fans = [], glowing = [], out_ = M.wall + 2;
  const someone = (o) => { (rnd() < 0.42 ? fans : people).push({ up: 0, turn: 0, along: true, ...o, size: Array(3).fill(mix(0.9, 1.08, rnd())), color: pick(SHIRTS) }); };
  /** People in loose rows along the road, looking at it. */
  const crowd = (from, to, sides, thick) => { for (const e of sides) for (let s = from; s < to; s += 0.62 / (thick * many)) if (rnd() < 0.86) someone({ d: e * (out_ + 0.4 + rnd() * 2.8), s, turn: (rnd() - 0.5) * 0.8 + PI / 2 * e }); };
  /** Something that shines, fixed to another thing: `at` is measured from that thing. */
  const lit = (o, at, size, hex) => glowing.push({ s: o.s, on: o, at, turn: 0, size, color: col(hex) });
  const flags = (from, to, step) => addProps('flag', mat.tree, Array.from({ length: floor((to - from) / step) * 2 }, (_, i) => ({ d: (i % 2 ? 1 : -1) * (out_ + 4.2), s: from + (i >> 1) * step, up: 0, turn: 0.4, along: true, size: [1, 1, 1], color: pick(SHIRTS) })));
  const lamps = (step, name, test = () => true) => { const list = []; for (let i = 0; i * step < LOOP; i++) { const e = i % 2 ? -1 : 1, s = i * step + step / 2, d = e * (M.wall + 2.6); if (test(d, s)) list.push({ d, s, up: 0, turn: 0, along: true, size: [1, 1, 1] }); } addProps(name, mat.tree, list); return list; };
  const boards = (list) => addProps('board', mat.tree, list.map(([d, s, hex]) => ({ d, s, up: 0, turn: d > 0 ? 0 : PI, along: true, size: [1, 1, 1], color: col(hex) })));

  if (M.id === 'winter') {
    const huts = [[-17, 30], [18, 62], [-19, 96], [-24, 560], [22, 640], [-21, 700], [30, 1010], [-26, 1650], [24, 1720], [-30, 2100], [23, 2180], [-22, 2540], [21, 2850], [-20, 2930], [19, 2965]]
      .map(([d, s]) => ({ d, s, up: 0.2, turn: d > 0 ? 0.15 : PI - 0.2, along: true, size: Array(3).fill(mix(1, 1.35, rnd())) }));
    addProps('cabin', mat.tree, huts);
    for (const h of huts) for (const z of [0.7, -2.0 + 0.1]) if (z > 0) { lit(h, [-3.07, 1.3, z], [0.1, 0.9, 0.9], '#ffb45a'); lit(h, [0.6, 1.3, -2.55], [1, 0.9, 0.1], '#ffb45a'); lit(h, [-1.4, 1.3, 2.55], [1, 0.9, 0.1], '#ffb45a'); }
    for (const l of lamps(75, 'lantern', (d, s) => lakeAt(d, s) > 1.3)) lit(l, [0, 4.07, 0], [0.26, 0.42, 0.26], '#ffc070');
    addProps('snowman', mat.tree, huts.slice(0, 9).map((h) => ({ d: h.d - sign(h.d) * 6, s: h.s + 6, up: 0.1, turn: h.turn, along: true, size: [1, 1, 1] })));
    crowd(-6, 46, [-1, 1], 0.8); crowd(610, 640, [1], 0.5); crowd(2890, 2960, [-1], 0.5); flags(-30, 50, 10);
  }
  if (M.id === 'desert') {
    const poles = []; for (let s = 25; s < LOOP - 20; s += 50) poles.push({ d: 21, s, up: 0, turn: 0, along: true, size: [1, 1, 1] });
    addProps('pylon', mat.tree, poles);
    const p = [new THREE.Vector3(), new THREE.Vector3()];                                          // wires hang from pole to pole
    addProps('wire', mat.tree, poles.slice(0, -1).map((o) => { place(o.d, o.s, 0, p[0]); place(o.d, o.s + 50, 0, p[1]); return { d: o.d, s: o.s, between: [o.d, o.s, o.d, o.s + 50], up: 0, turn: 0, size: [1, 1, p[0].distanceTo(p[1]) / 50] }; }), true);
    addProps('adobe', mat.tree, [[-22, 40], [27, 70], [-26, 88], [-24, 800], [28, 845], [-30, 880], [27, 1980], [-25, 2030], [-24, 2700], [30, 2740], [-23, 3330], [28, 3300]].map(([d, s]) => ({ d, s, up: 0, turn: d > 0 ? 0 : PI, along: true, size: Array(3).fill(mix(0.9, 1.25, rnd())), color: pick([col('#d9a878'), col('#e2bd94'), col('#c98f63')]) })));
    const pumps = [[24, 20], [-24, 1700]].map(([d, s]) => ({ d, s, up: 0, turn: d > 0 ? 0 : PI, along: true, size: [1, 1, 1] }));
    addProps('gas', mat.tree, pumps);
    for (const g of pumps) for (const z of [-3, 3]) lit(g, [-2, 4.68, z], [4, 0.08, 1.2], '#fff0d0');
    addProps('tank', mat.tree, [[33, 48], [-36, 1730], [35, 2720]].map(([d, s]) => ({ d, s, up: 0, turn: rnd(), size: [1, 1, 1] })));
    boards([[17, 330, '#f0b323'], [-17, 1080, '#2f8f8b'], [17, 1500, '#d8382b'], [-17, 2350, '#e8dcc0'], [17, 3050, '#2467b8']]);
    addProps('parked', mat.tree, [[16, 34], [16, 6], [-17, 1690], [-18, 60], [17, 2735]].map(([d, s]) => ({ d, s, up: 0, turn: rnd() * 0.4, along: true, size: [1, 1, 1], color: pick(SHIRTS) })));
    crowd(-6, 50, [-1, 1], 0.8); crowd(810, 850, [-1], 0.5); crowd(1950, 1990, [1], 0.5); flags(-30, 60, 10);
  }
  if (M.id === 'coast') {
    const sea = -sign(path.turn), beach = [];
    for (let i = 0; i < 260 * many; i++) beach.push({ d: sea * mix(24, 38, rnd()), s: rnd() * LOOP, up: 0, turn: rnd() * 6.28, size: [1, 1, 1], color: pick(SHIRTS) });
    addProps('parasol', mat.tree, beach);
    for (const o of beach) if (rnd() < 0.7) someone({ d: o.d + rnd() * 4 - 2, s: o.s + rnd() * 4 - 2, turn: rnd() * 6.28 });
    addProps('boat', mat.tree, Array.from({ length: 34 }, () => ({ d: sea * mix(78, 146, rnd()), s: rnd() * LOOP, level: -0.55, up: 0, turn: rnd() * 6.28, size: Array(3).fill(mix(0.9, 1.7, rnd())) })));
    addProps('lighthouse', mat.tree, [1330, 2560].map((s) => ({ d: sea * 47, s, up: -0.5, turn: 0, size: [1.2, 1.2, 1.2] })));
    for (const l of lamps(45, 'lantern')) lit(l, [0, 4.07, 0], [0.28, 0.42, 0.28], '#ffe2b0');
    boards([[-sea * 16, 200, '#58b4e0'], [-sea * 16, 1290, '#f07a2a'], [-sea * 16, 2300, '#e86aa6'], [-sea * 16, 3250, '#f0b323']]);
    addProps('parked', mat.tree, Array.from({ length: 26 }, () => ({ d: -sea * mix(13, 15, rnd()), s: rnd() * LOOP, up: 0, turn: rnd() < 0.5 ? 0 : PI, along: true, size: [1, 1, 1], color: pick(SHIRTS) })));
    crowd(-6, 60, [-1, 1], 1); crowd(1240, 1300, [-sea], 0.6); crowd(2500, 2560, [sea], 0.6); flags(-30, 70, 10);
  }
  if (M.id === 'city') {
    const walk = [];
    addProps('leafy', mat.tree, even(27, 12.6, (e, s) => ({ along: false, turn: rnd() * 6.28, up: 0, size: Array(3).fill(mix(0.7, 0.95, rnd())), color: pick([col('#3f6d45'), col('#4d7a4a'), col('#8a5a7a')]) })));
    addProps('bin', mat.tree, even(54, 11.4, (e, s) => ({ s: (s + 9) % LOOP })));
    for (let i = 0; i < 700 * many; i++) walk.push({ d: either() * mix(10.8, 13.6, rnd()), s: rnd() * LOOP });
    for (const o of walk) someone({ ...o, turn: rnd() * 6.28 });
    const lights_ = [395, 790, 1060, 1450, 1960, 2225, 2620, 3095].flatMap((s) => [1, -1].map((e) => ({ d: e * (M.wall + 1.9), s: s - 14, up: 0, turn: e > 0 ? 0 : PI, along: true, size: [1, 1, 1] })));
    addProps('signal', mat.tree, lights_);
    for (const l of lights_) lit(l, [-3.1, 4.65, 0.17 * (l.d > 0 ? 1 : -1)], [0.18, 0.18, 0.06], '#30ff70');
    crowd(-10, 90, [-1, 1], 1.5); crowd(1440, 1480, [1], 0.9); crowd(2600, 2640, [-1], 0.9); flags(-30, 90, 12);
  }
  if (M.id === 'alps') {
    const huts = [[-20, 28], [21, 58], [-22, 92], [26, 470], [-24, 520], [24, 1150], [-27, 1190], [23, 1230], [-24, 2060], [25, 2110], [-22, 2700], [24, 2760], [22, 3330], [-21, 3350]].map(([d, s]) => ({ d, s, up: 0, turn: d > 0 ? 0.1 : PI + 0.1, along: true, size: Array(3).fill(mix(1.1, 1.5, rnd())) }));
    addProps('cabin', mat.tree, huts);
    for (const h of huts) { lit(h, [-3.07, 1.3, 0.7], [0.1, 0.9, 0.9], '#ffc77a'); lit(h, [0.6, 1.3, -2.55], [1, 0.9, 0.1], '#ffc77a'); }
    addProps('chapel', mat.tree, [[-36, 60], [38, 1190], [-36, 2730]].map(([d, s]) => ({ d, s, up: -0.4, turn: 0.3, along: true, size: [1, 1, 1] })));
    addProps('hay', mat.tree, scatter(420, 14, 75, 1, () => ({ size: Array(3).fill(mix(0.9, 1.3, rnd())) })));
    for (const l of lamps(60, 'lantern')) lit(l, [0, 4.07, 0], [0.26, 0.42, 0.26], '#ffd090');
    boards([[16, 360, '#2f8f5b'], [-16, 1500, '#f0b323'], [16, 2450, '#d8382b']]);
    crowd(-6, 60, [-1, 1], 0.9); crowd(1150, 1200, [1], 0.7); crowd(2070, 2110, [-1], 0.7); crowd(2700, 2740, [1], 0.7); flags(-30, 60, 10);
  }
  if (M.id === 'himal') {
    const reds = ['#b5303f', '#c8485a', '#5c7a3c', '#6d8a44', '#8a8a44'].map(col), high = (s) => 0.5 - 0.5 * cos((s / LOOP) * 2 * PI);       // 0 in the valley, 1 on the pass
    addProps('spruce', mat.tree, scatter(6200, 11, 135, 1.35, (o) => tree(o, 0.9, 2.1, gray(mix(0.75, 1.1, rnd()))), (d, s) => rnd() > high(s) * 0.85).filter(forest));
    addProps('leafy', mat.tree, scatter(900, 12, 90, 1.4, (o) => tree(o, 0.6, 1.2, pick(reds)), (d, s) => rnd() > high(s)));
    addProps('bush', mat.tree, scatter(2200, 9.6, 80, 1.6, () => { const r = mix(0.3, 1, rnd()); return { size: [r, r, r], color: pick(reds) }; }));
    addProps('stone', mat.rock, stones(1900, 9.4, 100, 3.6));
    addProps('stone', mat.rock, scatter(150, 22, 90, 1, () => { const r = mix(3, 8, rnd()); return { up: -0.2 * r, tilt: rnd() * 0.5, size: [r * 1.2, r, r] }; }, (d, s) => rnd() < 0.25 + high(s) && abs(d) < roomAt(d, s) - 14));
    // Low walls of stones along the drops, and wooden fences in the valley.
    addProps('drywall', mat.tree, even(4, M.wall + 1.0).filter((o) => high(o.s) > 0.32));
    addProps('fence', mat.tree, even(4, M.wall + 1.1).filter((o) => high(o.s) <= 0.32));
    const homes = [[-19, 30], [18, 58], [-21, 84], [25, 100], [-19, 470], [20, 1470], [-22, 1500], [19, 1520], [-20, 2640], [22, 2700], [-21, 3080], [20, 3110], [-19, 3830], [20, 4640], [-21, 4720], [19, 4760], [-20, 4830], [22, 4850], [-24, 4880]]
      .map(([d, s]) => ({ d, s, up: -0.1, turn: d > 0 ? 0.1 : PI - 0.12, along: true, size: Array(3).fill(mix(1, 1.3, rnd())), color: pick([col('#e9e0cf'), col('#d8cbb4'), col('#cfd4d6')]) }));
    addProps('stonehouse', mat.tree, homes);
    for (const h of homes) for (const z of [-1.7, 1.7]) lit(h, [-3.53, 3.5, z], [0.06, 0.7, 0.6], '#ffc77a');
    // Lines of small flags from side to side, over the road and between the houses.
    const colours = ['#2d6fc0', '#f4f4f0', '#c93434', '#2f8f4e', '#eab52c'].map(col), strings = [];
    for (const s of [60, 100, 460, 1440, 1510, 2150, 2560, 2600, 2650, 3090, 3750, 4640, 4745, 4840]) { const n = 34; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * 2 - 1; strings.push({ d: t * 12, s: s + t * 3, up: 5.4 + 2.6 * t * t - ground(t * 12, s + t * 3) + ground(0, s), turn: 0, along: true, size: [0.52, 0.42, 0.02], color: colours[i % 5].clone().multiplyScalar(0.7) }); } }
    addProps('tower', mat.neon, strings, true);                   // cloth lets the light through, so they are never dark
    addProps('pole', mat.tree, [60, 100, 460, 1440, 1510, 2150, 2560, 2600, 2650, 3090, 3750, 4640, 4745, 4840].flatMap((s) => [-1, 1].map((e) => ({ d: e * 12, s: s + e * 3, up: ground(0, s) - ground(e * 12, s + e * 3), turn: 0, along: true, size: [1, 1, 1] }))));
    // People wait where the cars fly, and at the finish.
    for (const [at] of M.jumps) { crowd(at - 6, at + 46, [-1, 1], 0.7); }
    crowd(-8, 60, [-1, 1], 0.9); crowd(M.finish - 60, M.finish + 40, [-1, 1], 1.1); crowd(1300, 1330, [1], 0.6); crowd(4010, 4040, [-1], 0.6);
    addProps('tent', mat.tree, [[-24, 8], [26, 20], [-25, -14], [26, -8], [25, 4800], [-27, 4790], [26, 4900]].map(([d, s]) => ({ d, s: wrap(s), up: 0, turn: 0, along: true, size: [1, 1, 1], color: pick(SHIRTS) })));
    addProps('hay', mat.tree, scatter(260, 14, 60, 1, () => ({ size: Array(3).fill(mix(0.9, 1.2, rnd())) }), (d, s) => high(s) < 0.3));
    for (const l of lamps(150, 'lantern', (d, s) => high(s) < 0.3)) lit(l, [0, 4.07, 0], [0.26, 0.42, 0.26], '#ffd090');
    boards([[14, 180, '#d8382b'], [-14, 2350, '#2467b8'], [14, 4560, '#f0b323']]);
    flags(-30, 60, 10); flags(M.finish - 60, M.finish + 40, 10);
    addProps('parked', mat.tree, Array.from({ length: 16 }, (_, i) => ({ d: (i % 2 ? 1 : -1) * 32, s: wrap(-20 + (i >> 1) * 6), up: 0, turn: PI / 2, along: true, size: [1, 1, 1], color: pick(SHIRTS) })));
  }
  if (M.id === 'park') {
    // Stacks of containers, cranes behind them, and light masts.
    const boxes = [], hues = ['#b4432f', '#2f6d9c', '#3d7f5a', '#c9892b', '#8a8f96', '#6a4a7a', '#d2d4d2'].map(col);
    const stack = (d, s, high, turn) => { for (let y = 0; y < high; y++) boxes.push({ d, s, up: 0.02 + y * 2.62, turn: turn + (rnd() - 0.5) * 0.02, along: true, size: [1, 1, 1], color: pick(hues) }); };
    for (const e of [-1, 1]) for (let s = 4; s < LOOP - 6; s += 12.9) for (const [d, chance] of [[18.5, 0.6], [21.2, 0.7], [29, 0.8], [31.7, 0.8], [41, 0.8], [43.7, 0.7], [60, 0.7], [62.7, 0.7]]) if (d < roomAt(e * d, s) - 5 && rnd() < chance && !(d < 24 && (s < 120 || s > LOOP - 60))) stack(e * d, s, 1 + floor(rnd() * (d < 24 ? 2.4 : 4.6)), 0);
    addProps('container', mat.tree, boxes);
    addProps('crane', mat.tree, [[-88, 60], [-88, 180], [92, 880], [-90, 1420], [-90, 1560]].filter(([d, s]) => abs(d) < roomAt(d, s) - 12).map(([d, s]) => ({ d, s, up: 0, turn: 0, along: true, size: [1, 1, 1], color: pick([col('#d8582b'), col('#e0a52b')]) })));
    addProps('barrier', mat.tree, even(4, M.wall + 1.2));
    const bends = []; for (let s = 0; s < LOOP; s += 4.2) { const k = path.K[floor(s)]; if (abs(k) > 1 / 90) bends.push({ d: -sign(k) * (M.wall + 0.55), s, up: 0, turn: 0, along: true, size: [1, 1, 1] }); }
    addProps('tires', mat.tree, bends);
    const masts = []; for (let i = 0; i * 85 < LOOP; i++) masts.push({ d: (i % 2 ? 1 : -1) * (M.wall + 3.4), s: i * 85 + 20, up: 0, turn: i % 2 ? 0 : PI, along: true, size: [1, 0.72, 1] });
    addProps('mast', mat.tree, masts);
    for (const m of masts) for (let z = 0; z < 4; z++) lit(m, [-0.3, 13.6, (z - 1.5) * 1], [0.12, 0.9, 0.72], '#fff1d8');
    // Coloured light along the barrier in the bends.
    addProps('tower', mat.neon, even(8, M.wall + 0.98, (e, s) => ({ up: 0.78, size: [0.05, 0.1, 7.4], color: [col('#ff2e7e'), col('#21d4fd')][+(e > 0)] })).filter((o) => abs(path.K[floor(wrap(o.s))]) > 1 / 120), true);
    crowd(-10, 90, [-1, 1], 1.3); for (let s = 150; s < LOOP - 60; s += 40) if (abs(path.K[s]) > 1 / 70) crowd(s, s + 26, [-sign(path.K[s])], 1);
    addProps('tent', mat.tree, [[-20, 14], [-20, 24], [-20, 34], [21, 50], [21, 60]].map(([d, s]) => ({ d, s, up: 0, turn: 0, along: true, size: [1, 1, 1], color: pick(SHIRTS) })));
    addProps('parked', mat.tree, Array.from({ length: 26 }, (_, i) => ({ d: (i % 2 ? 1 : -1) * 27, s: wrap(-50 + (i >> 1) * 11), up: 0, turn: PI / 2 + 0.3, along: true, size: [1, 1, 1], color: pick(SHIRTS) })).filter((o) => !boxes.some((b) => abs(b.d - o.d) < 5 && abs(b.s - o.s) < 9)));
    boards([[17, 110, '#ff2e7e'], [-17, 1640, '#21d4fd']]); flags(-40, 100, 12);
  }
  if (M.id === 'gp') {
    const stands = [], put = (from, to, e) => { for (let s = from + 12; s <= to - 12; s += 24.6) stands.push({ d: e * (M.wall + 5), s, up: 0, turn: e > 0 ? 0 : PI, along: true, size: [1, 1, 1] }); };
    const inner = sign(path.turn);
    put(-60, 160, -inner); put(210, 330, -inner);                                                    // the start straight
    for (const [s, n] of [[590, 2], [770, 2], [1010, 2], [1220, 3], [1560, 3], [1850, 3], [2360, 2], [2560, 2], [2720, 2], [3000, 3], [3300, 3]]) { const e = path.K[wrap(s + n * 12)] > 0 ? -1 : 1; put(s, s + n * 24.6, e); }
    addProps('stand', mat.tree, stands);
    for (const o of stands) for (let row = 0; row < 10; row++) for (let z = -11.2; z < 11.3; z += 0.62) if (rnd() < 0.8 * (phone ? 0.4 : 1)) someone({ d: o.d, s: o.s, on: o, at: [row * 0.9 - 0.15, 0.9 + row * 0.5, z + (rnd() - 0.5) * 0.2], turn: PI / 2 });
    addProps('pits', mat.tree, [{ d: inner * (M.wall + 11), s: 20, up: 0, turn: inner > 0 ? 0 : PI, along: true, size: [1, 1, 1] }, { d: inner * (M.wall + 11), s: 84, up: 0, turn: inner > 0 ? 0 : PI, along: true, size: [1, 1, 1] }]);
    const masts = []; for (let i = 0; i * 90 < LOOP; i++) { const e = i % 2 ? 1 : -1; masts.push({ d: e * (M.wall + (i * 90 < 340 || i * 90 > LOOP - 70 ? 20 : 18)), s: i * 90, up: 0, turn: e > 0 ? 0 : PI, along: true, size: [1, 1, 1] }); }
    addProps('mast', mat.tree, masts);
    for (const m of masts) for (let y = 0; y < 2; y++) for (let z = 0; z < 4; z++) lit(m, [-0.3, 18.45 + y * 1.1, (z - 1.5) * 1], [0.12, 0.8, 0.72], '#fff1d8');
    // Barriers with sponsor colours, tires where cars fly off.
    addProps('barrier', mat.tree, even(4, M.wall + 1.2));
    const bends = [], ads = []; for (let s = 0; s < LOOP; s += 4.2) { const k = path.K[floor(s)]; if (abs(k) > 1 / 130) bends.push({ d: -sign(k) * (M.wall + 0.55), s, up: 0, turn: 0, along: true, size: [1, 1, 1] }); }
    addProps('tires', mat.tree, bends);
    for (const e of [-1, 1]) for (let s = 6; s < LOOP - 6; s += 12.4) if (abs(path.K[floor(s)]) < 1 / 200) ads.push({ d: e * (M.wall + 1.0), s, up: 0.5, turn: 0, along: true, size: [0.07, 0.75, 11], color: pick(['#d8382b', '#2467b8', '#f0b323', '#ffffff', '#2f8f5b', '#14181e'].map(col)) });
    addProps('tower', mat.tree, ads);
    addProps('tent', mat.tree, scatter(130 / many, 34, 70, 1, () => ({ along: true, turn: 0, color: pick(SHIRTS) }), (d, s) => s > 400 || sign(d) === inner && abs(d) > 40));
    for (let i = 0; i < 900 * many; i++) { const s = rnd() * LOOP, d = either() * mix(26, 50, rnd()); if (abs(d) > 32 || s > 360 && s < LOOP - 80) someone({ d, s, turn: rnd() * 6.28 }); }
    addProps('balloon', mat.tree, [[-90, 260, 48], [70, 520, 60], [-80, 1100, 42], [85, 1700, 66], [-70, 2300, 52], [80, 2900, 45], [-95, 3300, 70]].map(([d, s, up]) => ({ d, s, up, turn: 0, size: [1, 1, 1], color: pick(SHIRTS) })));
    addProps('leafy', mat.tree, scatter(1500, 36, 130, 0.9, (o) => tree(o, 0.9, 1.8, pick([col('#5f8a3c'), col('#4c7a38'), col('#6d9244')])), (d, s) => abs(d) > 52 || rnd() < 0.3));
    addProps('spruce', mat.tree, scatter(700, 60, 130, 1, (o) => tree(o, 1, 2, gray(mix(0.8, 1.05, rnd())))));
    addProps('parked', mat.tree, scatter(330, 40, 90, 1, () => ({ along: true, turn: PI / 2, color: pick(SHIRTS) }), (d, s) => (s % 600) < 170 && sign(d) === inner));
    const screens = [[-inner * (M.wall + 9), 182], [M.wall + 12, 1480], [-(M.wall + 12), 2200]].map(([d, s]) => ({ d, s, up: 1.5, turn: d > 0 ? 0 : PI, along: true, size: [1.4, 1.9, 1.4], color: col('#1a1f26') }));
    addProps('board', mat.tree, screens);
    for (const o of screens) lit(o, [-0.16, 4.75, 0], [0.06, 2.1, 7.2], '#4a7dc8');
    flags(-50, 330, 14); flags(1500, 1640, 12);
  }
  // Groups on the outside of the corners, where there is something to see.
  if (M.id !== 'city') for (let from = 170; from < LOOP - 200; from += 230) {
    let s = from; for (let k = from; k < from + 200; k += 4) if (abs(path.K[k]) > abs(path.K[s])) s = k;
    if (abs(path.K[s]) > 1 / 150 && !(M.lake && abs(s - LAKE.s) < LAKE.rs + 25) && !(M.jumps ?? []).some(([at]) => abs(at - s) < 60)) crowd(s - 13, s + 13, [-sign(path.K[s])], 0.8);
  }
  crowdOf(people, fans);
  addProps('tower', mat.neon, glowing, true);
  if (!M.snow) addProps('stick', mat.pole, even(50, M.wall + 0.95, () => ({ up: 0.5 })));
}

/** The gate over the start and finish line. */
export function gate(word, s = 0) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#d8382b'; x.fillRect(0, 0, 1024, 128);
  x.fillStyle = '#fff'; x.font = '700 92px "Avenir Next", "Segoe UI", sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(word, 512, 68);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const g = new THREE.Group(), wide = M.wall + 1.9, red = matte('#d8382b'), print = matte('#ffffff', { map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: M.night ? 1.2 : 0.12 });
  for (const d of [-wide, wide]) { const m = new THREE.Mesh(cube(0.3, 7, 0.3), red); m.position.set(d, 3, 0); g.add(m); }
  const beam = new THREE.Mesh(cube(wide * 2 + 0.3, 1.6, 0.3), [red, red, red, red, print, print]);
  beam.position.y = 6;
  g.add(beam);
  if (M.open) {                                            // the line itself, over whatever road this is
    const p = document.createElement('canvas'), y = p.getContext('2d'); p.width = 32; p.height = 4;
    for (let i = 0; i < 128; i++) { y.fillStyle = (i % 32 + (i >> 5)) % 2 ? '#e8e8e4' : '#1a1c1f'; y.fillRect(i % 32, i >> 5, 1, 1); }
    const pic = new THREE.CanvasTexture(p); pic.colorSpace = THREE.SRGBColorSpace; pic.magFilter = THREE.NearestFilter; pic.anisotropy = 8;
    const line = new THREE.Mesh(new THREE.PlaneGeometry(2 * ROAD - 0.6, 1.4).rotateX(-PI / 2).translate(0, 0.075, 0), matte('#ffffff', { map: pic, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -20 }));
    line.receiveShadow = true; g.add(line);
  }
  place(0, s + 1, 0, g.position);
  g.rotation.y = -road(s + 1).a;
  g.traverse((o) => { o.castShadow = true; });
  world.add(g);
  return g;
}
