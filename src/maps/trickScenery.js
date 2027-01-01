// What one sees of the shortcuts and ramps: wedges of wood with arrows, signs, and bales of hay along the lanes.
import * as THREE from 'three';
import { abs, cos, PI, sign, sin } from '../util/math.js';
import { ground, M, road } from './course.js';
import { cuts, HALF, RAMP, rampAt, ramps } from './tricks.js';
import { landAt } from './land.js';
import { matte } from '../render/materials.js';
import { shape } from './shapes.js';
import { mat } from '../render/materials.js';

/** A picture painted on a canvas. */
function painted(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'));
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return map;
}
const planks = () => painted(256, 1024, (x) => {
  for (let i = 0; i < 32; i++) { const v = 148 + (i * 37 % 29); x.fillStyle = `rgb(${v},${v * 0.76 | 0},${v * 0.52 | 0})`; x.fillRect(0, i * 32, 256, 30); x.fillStyle = '#4a3624'; x.fillRect(0, i * 32 + 30, 256, 2); }
  x.lineWidth = 34; x.strokeStyle = '#d8382b';
  for (let i = 0; i < 5; i++) { const y = 130 + i * 200; x.beginPath(); x.moveTo(48, y + 70); x.lineTo(128, y); x.lineTo(208, y + 70); x.stroke(); }
  x.fillStyle = '#f0b323'; x.fillRect(0, 0, 256, 26);
});
const sign_ = () => painted(512, 192, (x) => {
  x.fillStyle = '#f0b323'; x.fillRect(0, 0, 512, 192); x.strokeStyle = '#15181b'; x.lineWidth = 12; x.strokeRect(10, 10, 492, 172);
  x.fillStyle = '#15181b'; x.font = '700 76px "Avenir Next", "Segoe UI", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SHORTCUT', 256, 100);
});
/** One wedge, laid over the ground it stands on. */
function wedge(r, material) {
  const { long, half, side, back } = RAMP, across = [-half - side, -half, 0, half, half + side], along = [...Array.from({ length: 12 }, (_, i) => 0.02 + (long - 0.02) * i / 11), long + back], n = across.length, pos = [], uv = [], idx = [];
  along.forEach((t, j) => across.forEach((e, i) => {
    const x = r.x + r.fx * t - r.fz * e, z = r.z + r.fz * t + r.fx * e;
    pos.push(x, (M.open ? landAt(x, z) : ground(r.d + e, r.s + t)) + rampAt(x, z) + (abs(e) > half || t > long ? -0.06 : 0.015), z); uv.push(0.5 + e / (half + side) / 2, Math.min(t / long, 1));
    if (i && j) { const a = (j - 1) * n + i - 1, b = a + 1, c = a + n, d = c + 1; idx.push(a, b, c, b, d, c); }
  }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true;
  return m;
}
/** Puts all of it on the map. */
export function buildTricks(world) {
  if (ramps.length) { const wood = matte('#ffffff', { map: planks(), roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); for (const r of ramps) world.add(wedge(r, wood)); }
  if (!cuts.length) return;
  const bales = [], print = matte('#ffffff', { map: sign_(), side: THREE.DoubleSide }), post = matte('#3b3f45');
  for (const c of cuts) {
    let told = false;
    c.at.forEach((d, i) => {
      const r = road(c.a + i), away = abs(d);
      if (away < M.wall + 1) return;
      const x = r.x + cos(r.a) * d, z = r.z + sin(r.a) * d;
      if (!told) {
        // The sign stands on the far side of the lane, where it leaves the road, and looks at who comes.
        told = true;
        const e = (HALF + 1.6) * sign(d) * sign(cos(r.a) * -c.fz + sin(r.a) * c.fx), sx = x - c.fz * e, sz = z + c.fx * e, g = new THREE.Group(), board = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.6), print);
        board.position.y = 2.6; g.add(board);
        for (const q of [-1.7, 1.7]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.4, 0.12), post); p.position.set(q, 1.2, -0.08); g.add(p); }
        g.position.set(sx, ground(d + sign(d) * 8, c.a + i), sz); g.rotation.y = -c.turn; g.traverse((o) => { o.castShadow = true; }); world.add(g);
      }
      if (i % 7) return;
      const tilt = Math.max(0.5, abs(cos(r.a) * -c.fz + sin(r.a) * c.fx));
      for (const e of [-1, 1]) { const o = d + e * (HALF + 0.8) / tilt; if (abs(o) > M.wall + 1.6) bales.push([r.x + cos(r.a) * o, ground(o, c.a + i), r.z + sin(r.a) * o, c.turn + PI / 2 * (i % 2)]); }
    });
  }
  const m = new THREE.InstancedMesh(shape('hay'), mat.tree, bales.length), at = new THREE.Matrix4();
  bales.forEach(([x, y, z, a], i) => m.setMatrixAt(i, at.makeRotationY(-a).setPosition(x, y, z)));
  m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); world.add(m);
}
