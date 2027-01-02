// Trees, bushes and grass: which kinds grow on a map, and which of their two shapes is drawn. The shapes themselves are in render/foliage.js.
import * as THREE from 'three';
import { dice, floor, hypot, mix } from '../util/math.js';
import { phone } from '../env.js';
import { M, pieceOf, road, TILE } from './course.js';
import { reach } from './reach.js';
import { plantMesh, shadowOnly } from '../render/foliage.js';
import { country, countryAt } from '../render/country.js';

// What a map calls a plant, and the real ones that stand for it. Each stretch of road gets one of them, so that they stand in groups, as in a real wood.
const KINDS = {
  spruce: { winter: ['spruce', 'spruce2'], himal: ['pine', 'spruce', 'pine', 'spruce2'], any: ['spruce', 'pine', 'spruce2'] },
  leafy: { coast: ['olive', 'leafy2'], city: ['leafy2'], himal: ['leafy'], any: ['leafy', 'leafy2', 'leafy'] },
  palm: { any: ['palm'] }, quiver: { any: ['quiver'] },
  bush: { desert: ['shrub', 'bush'], winter: ['bush'], any: ['bush', 'bush', 'shrub'] },
  stone: { desert: ['rock_b', 'rock_c', 'rock_a'], any: ['rock_m1', 'rock_m2', 'rock_m4'] },
  grass: { desert: ['grass'], alps: ['grass', 'meadow'], himal: ['grass', 'meadow'], any: ['meadow', 'grass'] },
};
const kindOf = (name, k) => { const list = KINDS[name][M.id] ?? KINDS[name].any; return list[Math.abs(k * 7 + (k >> 2)) % list.length]; };
let groups = [];
export const isPlant = (name) => name in KINDS;
const blocks = new Map();
export function clearPlants() { groups = []; blocks.clear(); small.length = 0; }
/** Small things of an open map: { mesh, x, z, reach }. Further away than that nobody sees them, so they are not drawn. */
export const small = [];
const LONG = 100, GRASS_LONG = 40;
/** Puts plants into pieces of road; every piece has a near and a far mesh, and one of them shows. */
export function growPlants(name, all, add) {
  const parts = new Map(), long = name === 'grass' ? GRASS_LONG : LONG;
  for (const o of all) { const k = pieceOf(o, long); if (!parts.has(k)) parts.set(k, []); parts.get(k).push(o); }
  for (const [k, list] of parts) {
    const mid = M.open ? { x: (floor(k / 100) + 0.5) * TILE - 1200, z: 1200 - (k % 100 + 0.5) * TILE } : road((k + 0.5) * long), pair = {};
    const kind = kindOf(name, k);
    for (const way of ['near', 'far']) {
      if (way === 'far' && name === 'grass') continue;
      const mesh = pair[way] = plantMesh(kind, way, list.length);
      if (list[0].color) list.forEach((o, i) => mesh.setColorAt(i, o.color));
      mesh.castShadow = name !== 'grass' && (way === 'far' || name === 'stone'); mesh.receiveShadow = true; mesh.visible = way === 'far';
      add(mesh, list);
    }
    const block = M.open && name !== 'bush' && name !== 'stone' ? blockOf(k, name, kind) : null;
    if (block) block.list.push(...list);
    groups.push({ block, ...pair, x: mid.x, z: mid.z, name, half: M.open ? TILE * 0.7 : long / 2 });
  }
  if (M.open) buildBlocks(name, add);
}
/** Open maps: far away, nine squares of trees are drawn as one block. */
const BLOCK = 480;
function blockOf(k, name, kind) {
  const i = floor(floor(k / 100) / 3), j = floor(k % 100 / 3), key = `${kind} ${i} ${j}`;
  let b = blocks.get(key);
  if (!b) blocks.set(key, b = { kind, name, list: [], x: (i + 0.5) * BLOCK - 1200, z: 1200 - (j + 0.5) * BLOCK, far: false, mesh: null });
  return b;
}
function buildBlocks(name, add) {
  for (const b of blocks.values()) {
    if (b.mesh || b.name !== name) continue;
    b.mesh = plantMesh(b.kind, 'far', b.list.length);
    b.list.forEach((o, i) => b.mesh.setColorAt(i, o.color));
    b.mesh.receiveShadow = true; b.mesh.visible = false;
    add(b.mesh, b.list);
  }
}
/** Shows the near or the far shape of every piece, seen from a place. */
export function detailPlants(p) {
  for (const o of small) o.mesh.visible = hypot(o.x - p.x, o.z - p.z) < o.reach;
  for (const b of blocks.values()) b.mesh.visible = b.far = hypot(Math.max(Math.abs(b.x - p.x) - BLOCK / 2, 0), Math.max(Math.abs(b.z - p.z) - BLOCK / 2, 0)) > 190;
  for (const g of groups) {
    if (g.block?.far) { g.near.visible = g.far.visible = false; continue; }
    const away = hypot(g.x - p.x, g.z - p.z) - g.half;
    if (g.name === 'grass') g.near.visible = away < reach.grass;
    else { const near = away < reach.near + (g.near.visible ? 8 : 0); g.near.visible = near; if (g.name !== 'stone') { g.far.visible = true; shadowOnly(g.far, near); if (near) continue; } g.far.visible = !near && !(M.open && (g.name === 'bush' || g.name === 'stone') && away > (g.name === 'stone' ? 420 : 260)); }
  }
}

// The woods on the hills beyond the course: photos of trees on the country, in squares, thinner with the distance.
const WOODS = {
  winter: [['spruce', 'spruce2'], ['#b8c0c0', '#e2e6e4']], alps: [['leafy', 'spruce', 'leafy'], ['#d8742a', '#c8501f', '#e0a030', '#b5391f', '#d9b13a', '#8a8a3a']], himal: [['pine', 'spruce'], ['#c4c8b8', '#ffffff']],
  gp: [['leafy2', 'leafy'], ['#54803a', '#486f36', '#6d8a44']], park: [['leafy2'], ['#54803a', '#486f36']], festival: [['spruce', 'leafy', 'pine'], ['#4f7a38', '#466c34', '#66843e']],
};
const woods = new THREE.Group(), SQUARE = 400;
/** Plants the woods. Call it again when the mountains have arrived. */
export function growWoods(world) {
  for (const m of woods.children) m.dispose();
  woods.clear(); world.add(woods);
  const plan = WOODS[M.open ? 'festival' : M.id];
  if (!plan || !country.high) return;
  const [sorts, hues] = plan, rnd = dice(77), squares = new Map(), [cx, cz] = country.middle, colours = hues.map((h) => new THREE.Color(h)), wide = M.open ? 2300 : 2000;
  for (let i = 0; i < (phone ? 9000 : 42000); i++) {
    const x = cx + (rnd() - 0.5) * 2 * wide, z = cz + (rnd() - 0.5) * 2 * wide, away = countryAt(x, z, country.away), luck = rnd();
    if (away < 158 || away > 1200 || luck > mix(1, 0.25, away / 1200)) continue;
    const thick = countryAt(x, z, country.wood); if (thick < 0.36 + 0.3 * rnd()) continue;
    const a = floor(x / SQUARE), b = floor(z / SQUARE), sort = sorts[Math.abs(a * 3 + b * 5 + (rnd() < 0.2 ? 1 : 0)) % sorts.length], key = `${sort} ${a} ${b}`;
    if (!squares.has(key)) squares.set(key, { sort, list: [] });
    squares.get(key).list.push([x, countryAt(x, z) - 0.6, z, mix(1.1, 2.2, rnd()), rnd() * 6.28, rnd()]);
  }
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  for (const { sort, list } of squares.values()) {
    const mesh = plantMesh(sort, 'far', list.length), dyed = sort.startsWith('leafy') || M.id === 'winter';
    list.forEach(([x, y, z, h, turn, v], i) => { mesh.setMatrixAt(i, m.compose(p.set(x, y, z), q.setFromAxisAngle(up, turn), s.set(h, h, h))); mesh.setColorAt(i, dyed ? c.copy(colours[floor(v * colours.length)]) : c.setScalar(mix(0.8, 1.2, v))); });
    mesh.computeBoundingSphere(); mesh.userData.all = list.length; woods.add(mesh);
  }
  thinWoods();
}
/** Leaves trees on the hills out. They were planted in random order, so the woods get thinner everywhere. */
export function thinWoods() { for (const m of woods.children) m.count = Math.ceil(m.userData.all * reach.woods); }
