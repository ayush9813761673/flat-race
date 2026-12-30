// Makes assets/car.glb out of the "Car Concept" model (see CREDITS.md). Only needed when the model changes:
//   npm i --no-save @gltf-transform/core @gltf-transform/extensions meshoptimizer
//   node tools/car.mjs CarConcept.glb assets/car.glb
// It keeps the shape and drops every texture, logo and part nobody sees, merges what has the same material, and thins it out twice:
// "near" for your own car, "far" for the others. The game turns z up into y up and gives it paint.
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';

const [from, to] = process.argv.slice(2);
// part: [names that start with..., triangles near, triangles far]
const PARTS = {
  paint: [/^Body(RearPanelsColor1|Pillars|Hood$|Door.Color1|Door.MirrorColor1)/, 13000, 3600],
  second: [/^Body(PanelsColor2|HoodTopgrill|HoodUnder|Door.Color2|Door.Handle|Door.MirrorColor2)/, 5200, 1300],
  roof: [/^BodyRoofPanel/, 500, 120],
  glass: [/^Body(Windshield$|Rearwindow|WindowsRearSides|Door.Window$)/, 2600, 700],
  dark: [/^(Body(WindshieldGasket|Door.WindowGasket|HoodInterior|TaillightsPanels|Underside)|InteriorRear(Hatch|Panels))/, 3400, 900],
  headlight: [/^BodyHeadlights/, 288, 90], taillight: [/^BodyTaillights$/, 224, 80], signal: [/^BodyTurnsignals/, 152, 40], mirror: [/^BodyDoor.Mirror$/, 200, 40],
  seats: [/^InteriorSeats(Color|Frame1)/, 2200, 300], cabin: [/^Interior(Dash|Mid|Cage|Floor$|Door.0[12]|SteeringDash$)/, 2600, 500],
};
const WHEEL = { rim: [/^WheelFrontLRim/, 4200, 700], tire: [null, 504, 504], disc: [/^WheelFrontLBrakeDisc/, 160, 0], pad: [/^WheelFrontLBrakePad/, 260, 0] };

await MeshoptSimplifier.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(from), out = new Document(), buffer = out.createBuffer(), scene = out.createScene('car');
out.createExtension(KHRMeshQuantization).setRequired(true);
/** Every triangle of the nodes that fit, in one list, in world space. */
function gather(fits) {
  const pos = [], nor = [], idx = [];
  for (const node of doc.getRoot().listNodes()) {
    if (!node.getMesh() || !fits(node)) continue;
    const m = node.getWorldMatrix();
    for (const p of node.getMesh().listPrimitives()) {
      const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), I = p.getIndices(), at = pos.length / 3, v = [], flip = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]) < 0;
      for (let i = 0; i < P.getCount(); i++) {
        P.getElement(i, v); pos.push(m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]);
        N.getElement(i, v); const n = [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]], l = Math.hypot(...n) || 1; nor.push(...n.map((x) => x / l));
      }
      for (let i = 0; i < I.getCount(); i += 3) { const t = [0, 1, 2].map((k) => I.getScalar(i + k) + at); if (flip) t.reverse(); idx.push(...t); }
    }
  }
  return { pos, nor, idx };
}
/** Points at the same place with the same normal become one, so that thinning out has whole surfaces to work with. */
function weld({ pos, nor, idx }) {
  const seen = new Map(), P = [], N = [], map = [];
  for (let i = 0; i < pos.length / 3; i++) {
    const key = [0, 1, 2].map((k) => Math.round(pos[i * 3 + k] * 5000)).join() + '|' + [0, 1, 2].map((k) => Math.round(nor[i * 3 + k] * 12)).join();
    if (!seen.has(key)) { seen.set(key, P.length / 3); P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); N.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); }
    map.push(seen.get(key));
  }
  const I = [];
  for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [map[idx[i]], map[idx[i + 1]], map[idx[i + 2]]]; if (a !== b && b !== c && a !== c) I.push(a, b, c); }
  return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I) };
}
function add(name, mesh, want, scale, mid = [0, 0, 0]) {
  let { P, N, I } = mesh, error = 0;
  if (I.length / 3 > want) [I, error] = MeshoptSimplifier.simplifyWithAttributes(I, P, 3, N, 3, [0.35, 0.35, 0.35], null, want * 3, 0.06, []);
  const map = new Map(), pos = [], nor = [], idx = [];
  for (const i of I) { if (!map.has(i)) { map.set(i, map.size); for (let k = 0; k < 3; k++) { pos.push(Math.round((P[i * 3 + k] - mid[k]) / scale * 32767)); nor.push(Math.round(N[i * 3 + k] * 127)); } pos.push(0); nor.push(0); } idx.push(map.get(i)); }
  const strip = (list, T, n) => { const a = new T(list.length / 4 * 3); for (let i = 0, j = 0; i < list.length; i++) if (i % 4 < 3) a[j++] = list[i]; return a; };
  const prim = out.createPrimitive().setAttribute('POSITION', out.createAccessor().setType('VEC3').setArray(strip(pos, Int16Array)).setNormalized(true).setBuffer(buffer)).setAttribute('NORMAL', out.createAccessor().setType('VEC3').setArray(strip(nor, Int8Array)).setNormalized(true).setBuffer(buffer)).setIndices(out.createAccessor().setType('SCALAR').setArray(new Uint16Array(idx)).setBuffer(buffer));
  scene.addChild(out.createNode(name).setMesh(out.createMesh(name).addPrimitive(prim)).setScale([scale, scale, scale]));
  console.log(name.padEnd(16), (mesh.I.length / 3 | 0) + ' -> ' + idx.length / 3, 'triangles', map.size, 'points, off by', error.toFixed(4));
}
for (const [part, [names, near, far]] of Object.entries(PARTS)) { const m = weld(gather((n) => names.test(n.getName()))); add(part + '_near', m, near, 3); add(part + '_far', m, far, 3); }
const wheel = doc.getRoot().listNodes().find((n) => n.getName() === 'WheelFrontL'), kids = wheel.listChildren(), tireOf = (n) => kids.includes(n) && !/Rim|Brake/.test(n.getName());
const t = gather(tireOf), mid = [0, 1, 2].map((k) => { let a = 9, b = -9; for (let i = k; i < t.pos.length; i += 3) { a = Math.min(a, t.pos[i]); b = Math.max(b, t.pos[i]); } return (a + b) / 2; });
console.log('front left wheel sits at', mid.map((x) => x.toFixed(3)).join(' '));
for (const [part, [names, near, far]] of Object.entries(WHEEL)) { const m = weld(names ? gather((n) => names.test(n.getName())) : t); add(`wheel_${part}_near`, m, near, 0.5, mid); if (far) add(`wheel_${part}_far`, m, far, 0.5, mid); }
await new NodeIO().registerExtensions([KHRMeshQuantization]).write(to, out);
