// Trees, bushes and grass out of cards with leaves on them. Each has a near and a far shape.
import * as THREE from 'three';
import { PI, cos, sin, dice, floor, hypot, mix } from '../util/math.js';
import { phone } from '../env.js';
import { M, pieceOf, road, TILE } from './course.js';

/** Collects corners: place, the way they face (for the light), place on the leaf sheet and colour. */
class Cards {
  p = []; n = []; t = []; c = []; ink = new THREE.Color();
  quad(at, facing, tile, hex, [u0, v0, u1, v1] = [0, 0, 1, 1]) {
    this.ink.set(hex);
    const uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.p.push(...at[i].toArray()); this.n.push(...(Array.isArray(facing) ? facing[i] : facing).toArray());
      this.t.push((tile[0] + 0.004 + uv[i][0] * 0.992) / 2, (tile[1] + 0.004 + uv[i][1] * 0.992) / 2); this.c.push(this.ink.r, this.ink.g, this.ink.b);
    }
  }
  /** A trunk or a branch. */
  wood(points, radii, hex, sides = 6) {
    this.ink.set(hex);
    for (let k = 0; k < points.length - 1; k++) {
      const way = points[k + 1].clone().sub(points[k]).normalize(), x = new THREE.Vector3(0, 0, 1).cross(way).normalize(), y = way.clone().cross(x);
      const ring = (j, i) => { const a = i / sides * 2 * PI, out = x.clone().multiplyScalar(cos(a)).addScaledVector(y, sin(a)); return [points[j].clone().addScaledVector(out, radii[j]), out]; };
      for (let i = 0; i < sides; i++) for (const [j, q] of [[k, i], [k, i + 1], [k + 1, i + 1], [k, i], [k + 1, i + 1], [k + 1, i]]) { const [at, out] = ring(j, q); this.p.push(...at.toArray()); this.n.push(...out.toArray()); this.t.push(0.01, 0.01); this.c.push(this.ink.r, this.ink.g, this.ink.b); }
    }
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z), LEAVES = [0, 0], NEEDLES = [1, 0], FROND = [0, 1], GRASS = [1, 1];
/** Bunches of leaves on the outside of a few balls. */
function crown(cards, balls, many, size, rnd, light, dark) {
  const weight = balls.reduce((a, b) => a + b[3] ** 2, 0), low = Math.min(...balls.map((b) => b[1] - b[3])), high = Math.max(...balls.map((b) => b[1] + b[3]));
  for (const [x, y, z, r] of balls) for (let i = 0; i < Math.round(many * r * r / weight); i++) {
    const u = rnd() * 2 - 1, a = rnd() * 2 * PI, k = Math.sqrt(1 - u * u), out = V(k * cos(a), u, k * sin(a)), mid = V(x, y, z).addScaledVector(out, r * mix(0.62, 0.95, rnd()));
    const e1 = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(out).normalize(), e2 = out.clone().cross(e1).normalize().addScaledVector(out, (rnd() - 0.5) * 1.1).normalize(), s = size * mix(0.75, 1.2, rnd()) / 2;
    const face = out.clone().multiplyScalar(0.8).add(V(0, 0.35, 0)).normalize(), h = (mid.y - low) / (high - low), ink = new THREE.Color(dark).lerp(new THREE.Color(light), mix(0.15, 1, h) * mix(0.7, 1, rnd()));
    cards.quad([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => mid.clone().addScaledVector(e1, p * s).addScaledVector(e2, q * s)), face, LEAVES, ink);
  }
}
const BALLS = [[0, 3.0, 0, 1.35], [0.85, 3.7, 0.3, 1.05], [-0.75, 3.6, -0.45, 1.05], [0.1, 4.45, 0.1, 0.95], [-0.2, 2.9, 0.9, 0.85]];
function spruce(tiers, around, long, seed) {
  const cards = new Cards(), rnd = dice(seed);
  cards.wood([V(0, -0.2, 0), V(0, 5.6, 0)], [0.2, 0.03], '#54402f', 5);
  for (let i = 0; i < tiers; i++) {
    const h = i / (tiers - 1), y = mix(0.85, 5.55, h ** 0.92), r = mix(1.85, 0.3, h ** 0.9) * long, n = Math.max(3, Math.round(around * mix(1, 0.6, h))), turn = rnd() * 6.28;
    for (let j = 0; j < n; j++) {
      const a = turn + (j + rnd() * 0.35) / n * 2 * PI, l = r * mix(0.85, 1.12, rnd()), out = V(cos(a), 0, sin(a)), side = V(-sin(a), 0, cos(a)), drop = mix(0.42, 0.2, h) * l, w = l * 0.6, root = V(0, y + 0.1, 0), tip = out.clone().multiplyScalar(l).setY(y - drop);
      const ink = new THREE.Color('#2c5341').lerp(new THREE.Color('#4a7d5e'), h * 0.6 + rnd() * 0.35), up = out.clone().multiplyScalar(0.75).add(V(0, 0.75, 0)).normalize(), tilt = V(0, (rnd() - 0.5) * 0.35 * w, 0);
      cards.quad([root.clone().addScaledVector(side, -w).add(tilt), tip.clone().addScaledVector(side, -w).add(tilt), tip.clone().addScaledVector(side, w).sub(tilt), root.clone().addScaledVector(side, w).sub(tilt)], up, NEEDLES, ink);
    }
  }
  // The top: two upright cards.
  for (const a of [0, PI / 2]) { const e = V(cos(a) * 0.5, 0, sin(a) * 0.5); cards.quad([V(0, 4.9, 0).sub(e), V(0, 6.15, 0).sub(e), V(0, 6.15, 0).add(e), V(0, 4.9, 0).add(e)], V(0, 1, 0), NEEDLES, '#4a7d5e'); }
  return cards.done();
}
const NEAR = {
  spruce: () => spruce(14, 8, 1.08, 3),
  leafy: () => {
    const cards = new Cards(), rnd = dice(5), bark = '#5a4a3c';
    cards.wood([V(0, -0.2, 0), V(0.03, 1.1, 0.02), V(-0.02, 2.4, 0)], [0.24, 0.16, 0.11], bark, 7);
    for (const [x, y, z] of BALLS) cards.wood([V(0, 1.5, 0), V(x * 0.5, y * 0.8, z * 0.5), V(x, y + 0.3, z)], [0.09, 0.06, 0.02], bark, 4);
    crown(cards, BALLS, 84, 1.35, rnd, '#ffffff', '#8f8f80');
    return cards.done();
  },
  palm: () => {
    const cards = new Cards(), rnd = dice(9), at = Array.from({ length: 9 }, (_, i) => V(0.0085 * i * i, i * 0.71 - 0.2, 0));
    cards.wood(at, at.map((_, i) => (i ? 0.155 - i * 0.008 : 0.24) + (i % 2) * 0.012), '#8d7a60', 7);
    const top = at.at(-1);
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4 + rnd() * 0.3, lift = mix(0.95, -0.35, i / 16), long = mix(2.5, 3.1, rnd()), out = V(cos(a), 0, sin(a)), side = V(-sin(a), 0, cos(a)), line = [];
      for (let j = 0; j <= 4; j++) { const t = j / 4; line.push(top.clone().addScaledVector(out, long * t * mix(1, 0.8, t)).add(V(0, long * (lift * t - 0.75 * t * t), 0))); }
      const ink = new THREE.Color(i > 13 ? '#8a7a45' : '#4a7a34').lerp(new THREE.Color('#79a24a'), rnd() * 0.5);
      for (let j = 0; j < 4; j++) for (const e of [-1, 1]) {
        const w = 0.72, fold = 0.28, edge = (q) => q.clone().addScaledVector(side, e * w).add(V(0, -fold, 0)), v = e > 0 ? 1 : 0;
        cards.quad([line[j], line[j + 1], edge(line[j + 1]), edge(line[j])], out.clone().multiplyScalar(0.3).add(V(0, 1, 0)).addScaledVector(side, e * 0.3).normalize(), FROND, ink, [j / 4, 0.5, (j + 1) / 4, v]);
      }
    }
    for (let i = 0; i < 4; i++) { const a = i * 1.6, r = 0.14, m = top.clone().add(V(cos(a) * 0.17, -0.16, sin(a) * 0.17)); cards.wood([m.clone().add(V(0, r, 0)), m, m.clone().add(V(0, -r, 0))], [0.04, r * 0.8, 0.03], '#6b5a35', 5); }
    return cards.done();
  },
  bush: () => { const cards = new Cards(); crown(cards, [[0, 0.3, 0, 0.55], [0.45, 0.22, 0.2, 0.4], [-0.4, 0.24, -0.25, 0.4]], 22, 0.8, dice(6), '#ffffff', '#85856f'); return cards.done(); },
  grass: () => { const cards = new Cards(), rnd = dice(8); for (let i = 0; i < 4; i++) { const a = i / 4 * PI + rnd() * 0.4, e = V(cos(a) * 0.42, 0, sin(a) * 0.42), m = V((rnd() - 0.5) * 0.35, -0.05, (rnd() - 0.5) * 0.35), h = V((rnd() - 0.5) * 0.15, 0.5, (rnd() - 0.5) * 0.15); cards.quad([m.clone().sub(e), m.clone().add(e), m.clone().add(e).add(h), m.clone().sub(e).add(h)], V(0, 1, 0), GRASS, '#ffffff', [0, 1, 1, 0]); } return cards.done(); },
};
const FAR = {
  spruce: () => spruce(8, 5, 1.2, 4),
  leafy: () => { const cards = new Cards(); cards.wood([V(0, -0.2, 0), V(0, 2.6, 0)], [0.22, 0.1], '#5a4a3c', 4); crown(cards, BALLS, 24, 2.2, dice(15), '#ffffff', '#8f8f80'); return cards.done(); },
  palm: () => {
    const cards = new Cards(); cards.wood([V(0, -0.2, 0), V(0.14, 2.6, 0), V(0.54, 5.5, 0)], [0.2, 0.13, 0.1], '#8d7a60', 4);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, out = V(cos(a), 0, sin(a)), side = V(-sin(a) * 0.72, 0, cos(a) * 0.72), top = V(0.54, 5.5, 0), mid = top.clone().addScaledVector(out, 1.4).add(V(0, mix(0.7, -0.4, i / 8), 0)), end = top.clone().addScaledVector(out, 2.5).add(V(0, mix(0.3, -1.6, i / 8), 0)); const up = V(0, 1, 0); cards.quad([top.clone().sub(side), mid.clone().sub(side), mid.clone().add(side), top.clone().add(side)], up, FROND, '#5b8a3d', [0, 0, 0.5, 1]); cards.quad([mid.clone().sub(side), end.clone().sub(side), end.clone().add(side), mid.clone().add(side)], up, FROND, '#5b8a3d', [0.5, 0, 1, 1]); }
    return cards.done();
  },
  bush: () => { const cards = new Cards(); crown(cards, [[0, 0.28, 0, 0.6]], 7, 1.25, dice(16), '#ffffff', '#85856f'); return cards.done(); },
};
const made = {};
const make = (list, name) => made[(list === NEAR ? 'near ' : 'far ') + name] ??= list[name]();
/** How far away the near shapes and the grass go. The picture's quality sets it. */
export const reach = { near: phone ? 28 : 75, grass: phone ? 0 : 58 };
let groups = [];
export const grassShape = () => make(NEAR, 'grass');
export const isPlant = (name) => name in FAR;
const blocks = new Map();
export function clearPlants() { groups = []; blocks.clear(); small.length = 0; }
/** Small things of an open map: { mesh, x, z, reach }. Further away than that nobody sees them, so they are not drawn. */
export const small = [];
const LONG = 100, GRASS_LONG = 40;
/** Puts plants into pieces of road; every piece has a near and a far mesh, and one of them shows. */
export function growPlants(name, material, all, add) {
  const parts = new Map(), long = name === 'grass' ? GRASS_LONG : LONG;
  for (const o of all) { const k = pieceOf(o, long); if (!parts.has(k)) parts.set(k, []); parts.get(k).push(o); }
  for (const [k, list] of parts) {
    const mid = M.open ? { x: (floor(k / 100) + 0.5) * TILE - 1200, z: 1200 - (k % 100 + 0.5) * TILE } : road((k + 0.5) * long), pair = {};
    for (const [way, shapes] of [['near', NEAR], ['far', FAR]]) {
      if (!shapes[name]) continue;
      const mesh = pair[way] = new THREE.InstancedMesh(make(shapes, name), material, list.length);
      if (list[0].color) list.forEach((o, i) => mesh.setColorAt(i, o.color));
      mesh.castShadow = name !== 'grass'; mesh.receiveShadow = true; mesh.visible = way === 'far'; mesh.shares = true;
      add(mesh, list);
    }
    const block = M.open && name !== 'bush' ? blockOf(k, name) : null;
    if (block) block.list.push(...list);
    groups.push({ block, ...pair, x: mid.x, z: mid.z, name, half: M.open ? TILE * 0.7 : long / 2 });
  }
  if (M.open) buildBlocks(name, material, add);
}
/** Open maps: far away, nine squares of trees are drawn as one block. */
const BLOCK = 480;
function blockOf(k, name) {
  const i = floor(floor(k / 100) / 3), j = floor(k % 100 / 3), key = `${name} ${i} ${j}`;
  let b = blocks.get(key);
  if (!b) blocks.set(key, b = { list: [], x: (i + 0.5) * BLOCK - 1200, z: 1200 - (j + 0.5) * BLOCK, far: false, mesh: null });
  return b;
}
function buildBlocks(name, material, add) {
  for (const [key, b] of blocks) {
    if (b.mesh || !key.startsWith(name)) continue;
    b.mesh = new THREE.InstancedMesh(make(FAR, name), material, b.list.length);
    b.list.forEach((o, i) => b.mesh.setColorAt(i, o.color));
    b.mesh.receiveShadow = true; b.mesh.visible = false; b.mesh.shares = true;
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
    else { const near = away < reach.near + (g.near.visible ? 8 : 0); g.near.visible = near; g.far.visible = !near && !(M.open && g.name === 'bush' && away > 260); }
  }
}
