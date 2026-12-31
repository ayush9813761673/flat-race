// Trees, houses and the festival itself, on an open map. Everything here stands at plain x and z (d = x, s = -z).
import * as THREE from 'three';
import { abs, cos, dice, fbm, floor, hypot, max, mix, PI, sin, smooth } from '../util/math.js';
import { phone } from '../env.js';
import { lines, M } from './course.js';
import { PLAZAS, SITE, STAGE, WHEEL } from './festival.js';
import { addSolid, awayAt, clearSolids, land, landAt } from './land.js';
import { col, mat } from '../render/materials.js';
import { seaTime } from '../render/propMaterials.js';
import { shape } from './shapes.js';
import { addProps } from './scenery.js';
import { world } from './build.js';

const gray = (v) => new THREE.Color().setScalar(v);
const SHIRTS = ['#d8382b', '#2467b8', '#f0b323', '#2f8f5b', '#ffffff', '#e86aa6', '#20262e', '#f07a2a', '#58b4e0', '#8a5bd0', '#c9d64a'].map(col);
/** A place beside a road: d metres to the right of its middle. `turn` makes the +x of a thing point away from the road. */
export function beside(line, s, d) {
  const i = ((floor(s) % line.L) + line.L) % line.L, a = line.A[i], x = line.X[i] + cos(a) * d, z = line.Z[i] + sin(a) * d;
  return { d: x, s: -z, up: 0, turn: (d > 0 ? 0 : PI) - a, size: [1, 1, 1] };
}
export function furnishFestival() {
  const rnd = dice(77), many = phone ? 0.5 : 1, pick = (list) => list[floor(rnd() * list.length)], at = (x, z, more) => ({ d: x, s: -z, up: 0, turn: 0, size: [1, 1, 1], ...more });
  clearSolids();
  const solid = (o, r, high) => { addSolid(o.d, -o.s, r, landAt(o.d, -o.s) + high); return o; };
  /** A house or a stage: posts along its longer side. w goes with x, l with z of the thing. */
  const box = (o, w, l, high) => { const r = Math.min(w, l) / 2, n = max(1, Math.ceil((max(w, l) - 2 * r) / r)), long = (max(w, l) - 2 * r) / 2; for (let i = 0; i <= n; i++) { const t = mix(-long, long, i / n), x = w > l ? t : 0, z = w > l ? 0 : t; addSolid(o.d + cos(o.turn) * x + sin(o.turn) * z, -o.s - sin(o.turn) * x + cos(o.turn) * z, r, landAt(o.d, -o.s) + high); } return o; };
  // Where nothing may grow: the festival, the ramps and what lies behind them.
  const clear = (x, z) => hypot(x - SITE.x, z - SITE.z) < SITE.r + 12 || land.spurs.some((o) => { const dx = x - o.x, dz = z - o.z, t = dx * sin(o.a) - dz * cos(o.a), e = abs(dx * cos(o.a) + dz * sin(o.a)); return t > -45 && t < o.L + 45 && e < 24; });
  const taken = [], room = (x, z, r) => !taken.some((t) => hypot(t[0] - x, t[1] - z) < t[2] + r), take = (x, z, r) => { taken.push([x, z, r]); };
  const people = [], fans = [], glowing = [];
  const someone = (x, z, turn, o = {}) => { (rnd() < 0.5 ? fans : people).push(at(x, z, { turn, ...o, size: Array(3).fill(mix(0.9, 1.08, rnd())), color: pick(SHIRTS) })); };
  const lit = (o, place, size, hex) => glowing.push({ s: o.s, on: o, at: place, turn: 0, size, color: col(hex) });

  // ── Villages: houses in loose rows along some stretches of road ──
  const houses = [], cabins = [], chapels = [], parked = [];
  const village = (line, from, to, kind) => { for (let s = from; s < to; s += mix(17, 27, rnd())) for (const e of [-1, 1]) {
    if (rnd() < 0.25) continue;
    const o = beside(line, s, e * mix(20, 27, rnd())), x = o.d, z = -o.s;
    if (awayAt(x, z) < 17 || clear(x, z) || !room(x, z, 9)) continue;
    take(x, z, 9);
    if (kind === 'cabin') { cabins.push(box({ ...o, up: 0.1, size: Array(3).fill(mix(1, 1.3, rnd())) }, 7.4, 6, 5)); continue; }
    const w = mix(7, 11, rnd()), l = w * mix(0.8, 1.2, rnd());
    houses.push(box({ ...o, up: -0.1, size: [w, mix(3.8, 6, rnd()), l], color: pick(['#fff8ea', '#f6d9b8', '#f3e2c7', '#e9b48c', '#dfe8ea'].map(col)) }, w, l, 6));
    if (rnd() < 0.5) { const p = beside(line, s + 9, e * 11.5); if (awayAt(p.d, -p.s) > 10) parked.push(solid({ ...p, color: pick(SHIRTS) }, 1.1, 1.6)); }
  } };
  village(lines.street, 1180, 1420); village(lines.street, 2280, 2480); village(lines.ring, 1120, 1300); village(lines.ring, 2880, 3060, 'cabin'); village(lines.hill, 2480, 2660); village(lines.hill, 1330, 1480, 'cabin'); village(lines.forest, 1420, 1560, 'cabin'); village(lines.forest, 2560, 2690, 'cabin');
  for (const [l, s, d] of [['street', 1300, 40], ['street', 2380, -42], ['hill', 2570, 40]]) { const o = beside(lines[l], s, d); if (room(o.d, -o.s, 9) && awayAt(o.d, -o.s) > 24) { take(o.d, -o.s, 9); chapels.push(box({ ...o, up: -0.4 }, 7, 13, 12)); } }
  addProps('house', mat.tree, houses); addProps('cabin', mat.tree, cabins); addProps('chapel', mat.tree, chapels);
  for (const h of cabins) { lit(h, [-3.07, 1.3, 0.7], [0.1, 0.9, 0.9], '#ffc77a'); lit(h, [0.6, 1.3, -2.55], [1, 0.9, 0.1], '#ffc77a'); }
  for (const h of houses) for (const z of [-0.28, 0.28]) lit(h, [-0.51, 0.42, z], [0.02, 0.2, 0.14], '#ffc77a');

  // ── Woods, groves and single trees. Slow noise says where the woods are ──
  const spruces = [], leafy = [], bushes = [], stones = [], greens = ['#5f8a3c', '#4c7a38', '#79984a', '#6d9244'].map(col), autumn = ['#d8742a', '#e0a030', '#c8501f'].map(col);
  for (let i = 0; i < 46000 * many; i++) {
    const x = mix(-1120, 1120, rnd()), z = mix(-1120, 1120, rnd()), out = max(abs(x), abs(z)), wood = fbm(x / 150 + 20, z / 150 + 90) + 0.1 * smooth(350, 700, z) + 0.06 * smooth(-300, -700, z) + 0.6 * smooth(960, 1010, out), luck = rnd();
    if (luck > smooth(0.48, 0.6, wood) * 0.9 + 0.03) continue;
    const away = awayAt(x, z), h = mix(0.8, 1.7, rnd());
    if (away < 13 + 2 * h || out < 1000 && clear(x, z) || !room(x, z, 5)) continue;
    const dark = z > 420 || x < -420 && z < -300 || out > 985, o = at(x, z, { up: -0.15, turn: rnd() * 6.28, size: [h * mix(0.85, 1.1, rnd()), h, h] });
    if (out < 1010) solid(o, 0.3 * h, 4 * h);
    if (dark ? rnd() < 0.85 : rnd() < 0.12) spruces.push({ ...o, color: gray(mix(0.75, 1.1, rnd())) }); else leafy.push({ ...o, color: (rnd() < 0.08 ? pick(autumn) : pick(greens)).clone().multiplyScalar(mix(0.85, 1.12, rnd())) });
  }
  for (let i = 0; i < 5200 * many; i++) {
    const x = mix(-1000, 1000, rnd()), z = mix(-1000, 1000, rnd()), away = awayAt(x, z), r = mix(0.4, 1.2, rnd());
    if (away < 9.5 || clear(x, z)) continue;
    if (rnd() < 0.72) bushes.push(at(x, z, { turn: rnd() * 6.28, size: [r, r, r], color: pick(greens) }));
    else { const big = mix(0.3, 2.2, rnd() ** 3); if (away > 11 + big) stones.push(at(x, z, { up: big * 0.15, tilt: rnd(), turn: rnd() * 6.28, size: [big * 1.3, big * 0.8, big] })); if (big > 0.9) solid(stones.at(-1), big, big); }
  }
  addProps('spruce', mat.tree, spruces); addProps('leafy', mat.tree, leafy); addProps('bush', mat.tree, bushes); addProps('stone', mat.rock, stones);
  // Hay on the meadows, balloons over them.
  const hay = []; for (let i = 0; i < 700 * many; i++) { const x = mix(-900, 900, rnd()), z = mix(-600, 420, rnd()); if (awayAt(x, z) > 20 && !clear(x, z) && fbm(x / 150 + 20, z / 150 + 90) < 0.42 && room(x, z, 4)) hay.push(solid(at(x, z, { turn: rnd() * 6.28, size: Array(3).fill(mix(1, 1.4, rnd())) }), 0.8, 1.6)); }
  addProps('hay', mat.tree, hay);
  addProps('balloon', mat.tree, [[-190, -210, 62], [230, 210, 74], [380, -200, 58], [-420, 60, 80], [90, -300, 95], [-260, 260, 68], [650, 420, 84]].map(([x, z, up], i) => at(x, z, { up, color: SHIRTS[i] })));

  // ── The festival ──
  const stage = box(at(STAGE.x, STAGE.z, { turn: STAGE.turn }), 13, 38, 12);
  addProps('stage', mat.tree, [stage]);
  // The stage looks along its -x, turned half round: towards the east, to Main street.
  for (const z of [-11, -7.5, -4, 0, 4, 7.5, 11]) lit(stage, [-7.5, 11.5, z], [0.3, 0.45, 0.9], z % 2 ? '#ff2e7e' : '#21d4fd');
  lit(stage, [-6.05, 1.32, 0], [0.12, 0.16, 26], '#ffb224');
  const crowdAt = (n, x0, x1, z0, z1, turn) => { for (let i = 0; i < n * many; i++) someone(mix(x0, x1, rnd() ** 0.8), mix(z0, z1, rnd()), turn + (rnd() - 0.5) * 0.5); };
  crowdAt(620, STAGE.x + 13, STAGE.x + 52, STAGE.z - 24, STAGE.z + 24, -PI / 2);
  // Stalls and tents on both sides of Main street, behind a row of lamps.
  const stalls = [], tents = [], flags = [], lamps = [];
  const { street } = lines, near = (l) => { const out = []; for (let s = 0; s < l.L; s += 1) if (hypot(l.X[s] - SITE.x, l.Z[s] - SITE.z) < SITE.r) out.push(s); return out; };
  for (const s of near(street)) for (const e of [-1, 1]) {
    const o = beside(street, s, e * 15), x = o.d, z = -o.s;
    if (hypot(x - PLAZAS[0].x, z - PLAZAS[0].z) < PLAZAS[0].r + 9 || awayAt(x, z) < 12) continue;
    if (s % 9 === 0 && room(x, z, 3)) { take(x, z, 3); stalls.push(box({ ...o, color: pick(SHIRTS) }, 3.4, 5.4, 3)); lit(o, [-1.6, 2.72, 0], [0.08, 0.14, 5], pick(['#ffd28a', '#ffb224', '#ff5a3c'])); for (let i = 0; i < 3 * many; i++) someone(...((p) => [p.d, -p.s])(beside(street, s + rnd() * 7 - 3, e * mix(10.5, 12.5, rnd()))), rnd() * 6.28); }
    if (s % 24 === 5) { const l = beside(street, s, e * 9.2); lamps.push(solid(l, 0.2, 4)); }
    if (s % 24 === 17) flags.push({ ...beside(street, s, e * 9.6), color: pick(SHIRTS) });
  }
  addProps('stall', mat.tree, stalls); addProps('lantern', mat.tree, lamps);
  for (const l of lamps) lit(l, [0, 4.07, 0], [0.28, 0.42, 0.28], '#ffe2b0');
  for (const [x0, z0, nx, nz] of [[-60, 78, 3, 2], [-150, 60, 4, 3], [-62, -110, 3, 2], [30, 52, 4, 2]]) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = x0 + i * 9, z = z0 + j * 9; if (awayAt(x, z) > 11 && room(x, z, 3)) { take(x, z, 3); tents.push(box(at(x, z, { color: pick(SHIRTS) }), 4.4, 4.4, 3)); } }
  addProps('tent', mat.tree, tents);
  // The drift plaza: light masts, tires round its far side, people behind them.
  const { x: px, z: pz, r: pr } = PLAZAS[0], tires = [], masts = [];
  for (let i = 0; i < 74; i++) { const a = i / 74 * 2 * PI, x = px + cos(a) * (pr + 1.8), z = pz + sin(a) * (pr + 1.8); if (awayAt(x, z) < 6.4 || abs(Math.atan2(sin(a - PI), cos(a - PI))) < 0.62) continue; tires.push(box(at(x, z, { turn: -a }), 0.8, 4.1, 1)); if (rnd() < 0.8) for (let k = 0; k < 5 * many; k++) someone(px + cos(a + rnd() * 0.08) * (pr + mix(4, 8, rnd())), pz + sin(a + rnd() * 0.08) * (pr + mix(4, 8, rnd())), -a - PI / 2); }
  addProps('tires', mat.tree, tires);
  for (const a of [-1.2, -0.35, 0.5, 1.35]) masts.push(solid(at(px + cos(a) * (pr + 11), pz + sin(a) * (pr + 11), { turn: -a, size: [1, 0.8, 1] }), 0.5, 15));
  addProps('mast', mat.tree, masts);
  for (const m of masts) for (let z = 0; z < 4; z++) lit(m, [-0.3, 18.6, (z - 1.5) * 1], [0.12, 0.9, 0.72], '#fff1d8');
  for (const i of [-1, 0, 1]) glowing.push(at(px + i * 24, pz, { up: 0.12, size: [0.5, 0.24, 0.5], color: col('#ff5a3c') }));
  // The car park, with cars of the visitors.
  for (let i = 0; i < 3; i++) for (let j = 0; j < 12; j++) if (rnd() < 0.85) { const x = -92 + i * 11, z = 112 + j * 3 - i * 4; if (awayAt(x, z) > 10 && room(x, z, 2)) parked.push(solid(at(x, z, { turn: PI / 2 + (rnd() - 0.5) * 0.1, color: pick(SHIRTS) }), 1.2, 1.6)); }
  addProps('parked', mat.tree, parked);
  // Ramps: boards at their sides, people where the cars land.
  const sides = [];
  for (const o of land.spurs) for (const [top] of o.jumps) for (const e of [-1, 1]) {
    for (let i = 0; i < 9; i++) { const t = top - 17 + i * 2, q = beside(o, t, e * 6.1); sides.push({ ...q, up: -0.7, turn: -o.a, size: [1, 1.5, 2], color: col(i % 2 ? '#ffffff' : '#d8382b') }); }
    for (const t of [top, top - 18, 30]) flags.push({ ...beside(o, t, e * 8), color: pick(SHIRTS) });
    for (let i = 0; i < 26 * many; i++) { const q = beside(o, top + 8 + rnd() * 60, e * mix(12, 16, rnd())); someone(q.d, -q.s, q.turn - PI / 2); }
  }
  addProps('rampside', mat.tree, sides);
  // Where roads cross: a sign and flags. Along the roads: people here and there.
  const boards = [], hues = ['#f0b323', '#2467b8', '#d8382b', '#2f8f5b', '#58b4e0'];
  land.crossings.forEach((c, i) => { const [id, s] = c.roads[0], o = beside(lines[id], s - 34, 15); if (awayAt(o.d, -o.s) > 11 && hypot(o.d - SITE.x, -o.s - SITE.z) > SITE.r) boards.push(box({ ...o, color: col(hues[i % 5]) }, 0.6, 8, 6)); for (const [t, e] of [[-22, 1], [22, -1], [-22, -1], [22, 1]]) { const q = beside(lines[id], s + t, e * 10); if (awayAt(q.d, -q.s) > 7) flags.push({ ...q, color: pick(SHIRTS) }); } });
  addProps('board', mat.tree, boards); addProps('flag', mat.tree, flags);
  for (const l of Object.values(lines)) for (const [from, n] of [[0, 46], [l.L >> 1, 20], [l.L - 40, 26]]) for (let i = 0; i < n * many; i++) for (const e of [-1, 1]) { const q = beside(l, from + rnd() * 38, e * mix(11.4, 14, rnd())); if (awayAt(q.d, -q.s) > 9.5 && room(q.d, -q.s, 1)) someone(q.d, -q.s, q.turn - PI / 2); }
  addProps('person', mat.crowd, people, true); addProps('fan', mat.crowd, fans, true);
  addProps('tower', mat.neon, glowing, true);
  // Reflector posts along the roads, not where roads meet.
  const sticks = []; for (const l of Object.values(lines)) for (let s = 25; s < l.L; s += 50) for (const e of [-1, 1]) { const q = beside(l, s, e * 6.9); if (awayAt(q.d, -q.s) > 6.6) sticks.push({ ...q, up: 0.5 }); }
  addProps('stick', mat.pole, sticks);
  show();
}

/** The parts that move: the big wheel, the wall of light behind the stage and its beams. */
function show() {
  const group = new THREE.Group(), y = landAt(WHEEL.x, WHEEL.z), one = (name) => { const m = new THREE.InstancedMesh(shape(name), mat.tree, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m); return m; };
  const ring = one('wheelring'), foot = one('wheelfoot');
  for (const m of [ring, foot]) { m.position.set(WHEEL.x, y, WHEEL.z); m.rotation.y = 0.9; }
  ring.position.y += 23.4;
  addSolid(WHEEL.x, WHEEL.z, 6, y + 5); for (const e of [-9, 9]) addSolid(WHEEL.x + cos(0.9) * e, WHEEL.z - sin(0.9) * e, 4, y + 5);
  // Bulbs on the wheel.
  const N = 64, bulbs = new THREE.InstancedMesh(shape('tower'), mat.neon, N), m4 = new THREE.Matrix4(), hues = ['#ff2e7e', '#21d4fd', '#ffb224', '#2dffa0'].map(col);
  for (let i = 0; i < N; i++) { const a = i / N * 2 * PI; bulbs.setMatrixAt(i, m4.makeRotationZ(a).setPosition(20 * cos(a), 20 * sin(a), 2.75).scale(new THREE.Vector3(0.4, 0.4, 0.25))); bulbs.setColorAt(i, hues[floor(i / 4) % 4]); }
  bulbs.frustumCulled = false; ring.add(bulbs);
  ring.onBeforeRender = () => { ring.rotation.z = seaTime.value * 0.1; };
  // The wall of light. It faces the crowd.
  const quiet = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(22, 8.4), new THREE.ShaderMaterial({
    uniforms: { uTime: seaTime, uPower: { value: M.night ? 1.5 : 1.1 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uPower; varying vec2 vAt;
      vec3 hue(float h) { return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
      void main() {
        vec2 cell = vec2(44.0, 17.0), id = floor(vAt * cell), f = fract(vAt * cell) - 0.5; vec2 at = (id + 0.5) / cell;
        float part = floor(uTime / 8.0), kind = mod(part, 3.0), beat = pow(1.0 - fract(uTime * 2.1), 2.0), v;
        if (kind < 0.5) v = step(at.y, 0.12 + 0.8 * abs(sin(at.x * 19.0 + uTime * 2.3) * sin(at.x * 7.0 - uTime * 3.1)) * (0.6 + 0.4 * beat));
        else if (kind < 1.5) v = smoothstep(0.25, 0.0, abs(fract(length((at - 0.5) * vec2(2.6, 1.0)) * 1.6 - uTime * 0.8) - 0.5));
        else v = smoothstep(0.1, 0.0, abs(fract(at.x * 2.0 + abs(at.y - 0.5) - uTime * 0.7) - 0.5) - 0.12);
        vec3 c = mix(hue(fract(part * 0.37 + at.x * 0.25)), vec3(1.0), 0.15) * v * (0.55 + 0.45 * beat) + vec3(0.01, 0.015, 0.03);
        gl_FragColor = vec4(c * uPower * smoothstep(0.75, 0.35, length(f)), 1.0);
      }`,
  }));
  const stage = new THREE.Group(); stage.position.set(STAGE.x, landAt(STAGE.x, STAGE.z), STAGE.z); stage.rotation.y = STAGE.turn;
  wall.position.set(5.7, 6.9, 0); wall.rotation.y = -PI / 2; stage.add(wall);
  // Beams from the roof: cones that swing.
  const cones = []; for (let i = 0; i < 8; i++) cones.push(i);
  const shape_ = new THREE.CylinderGeometry(0.14, 2.6, 40, 14, 1, true).translate(0, -20, 0), pos = shape_.attributes.position, g = new THREE.InstancedBufferGeometry();
  g.index = shape_.index; g.setAttribute('position', pos); g.setAttribute('normal', shape_.attributes.normal); g.setAttribute('who', new THREE.InstancedBufferAttribute(Float32Array.from(cones), 1)); g.instanceCount = cones.length;
  const beams = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, ...quiet, uniforms: { uTime: seaTime, uPower: { value: M.night ? 0.16 : 0.028 } },
    vertexShader: `attribute float who; uniform float uTime; varying float vDown, vWho; varying vec3 vN, vE;
      void main() {
        float a = 2.45 + 0.42 * sin(uTime * 0.9 + who * 0.8), b = 0.5 * sin(uTime * 0.6 + who * 1.7); vec3 p = position, n = normal; vDown = -p.y / 40.0; vWho = who;
        mat3 r = mat3(cos(a), sin(a), 0.0, -sin(a), cos(a), 0.0, 0.0, 0.0, 1.0) * mat3(1.0, 0.0, 0.0, 0.0, cos(b), sin(b), 0.0, -sin(b), cos(b));
        vec4 v = modelViewMatrix * vec4(r * p + vec3(-7.0, 11.8, (who - 3.5) * 3.4), 1.0); vN = normalMatrix * (r * n); vE = -v.xyz; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `uniform float uTime, uPower; varying float vDown, vWho; varying vec3 vN, vE;
      void main() { vec3 c = mod(vWho, 3.0) < 0.5 ? vec3(1.0, 0.2, 0.55) : mod(vWho, 3.0) < 1.5 ? vec3(0.15, 0.8, 1.0) : vec3(1.0, 0.75, 0.3);
        float edge = pow(abs(dot(normalize(vN), normalize(vE))), 1.6); gl_FragColor = vec4(c * edge * pow(1.0 - vDown, 1.5) * uPower * (0.7 + 0.3 * sin(uTime * 13.0 + vWho * 2.0)), 0.0); }`,
  }));
  beams.frustumCulled = false; stage.add(beams);
  group.add(stage);
  world.add(group);
}
