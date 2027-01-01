// Plants made from scans of real ones (see tools/plants.html): near you a trunk and some hundred cards, each a photo of a piece of the real plant;
// far away one photo of the whole plant, out of eight, that turns to you. Every photo also knows which way each leaf faces.
import * as THREE from 'three';
import { phone } from '../env.js';
import { sunUniform } from './sky.js';
import { powder, seaTime } from './propMaterials.js';
import { snowUniforms } from './groundShader.js';
import { reach } from '../maps/reach.js';

const loader = new THREE.TextureLoader(), sharp = phone ? 2 : 8;
const picture = (file, colour) => loader.loadAsync(`/assets/plants/${file}.webp`).then((t) => { t.flipY = false; t.anisotropy = sharp; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; });
/** Stands in until a plant has arrived, and draws nothing. */
const NOTHING = new THREE.BufferGeometry(); NOTHING.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
const WAITING = new THREE.MeshBasicMaterial({ visible: false, fog: false });

const NOISE = `float dot3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5); }
      float blobs(vec3 p) {
        vec3 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
        return mix(mix(mix(dot3(i), dot3(i + e.yxx), f.x), mix(dot3(i + e.xyx), dot3(i + e.yyx), f.x), f.y), mix(mix(dot3(i + e.xxy), dot3(i + e.yxy), f.x), mix(dot3(i + e.xyy), dot3(i + e.yyy), f.x), f.y), f.z);
      }`;
// A flat picture that turns to the camera (or to the sun, when it draws its shadow) and shows the side one would see from there.
const TURN = /* glsl */`{
        vec3 base = instanceMatrix[3].xyz, eye = -(transpose(mat3(viewMatrix)) * viewMatrix[3].xyz), X = normalize(instanceMatrix[0].xyz), Z = normalize(instanceMatrix[2].xyz);
        vec2 to = normalize(eye.xz - base.xz + 1e-4); vec3 right = vec3(to.y, 0.0, -to.x);
        float side = mod(floor(atan(dot(vec3(to.x, 0.0, to.y), X), dot(vec3(to.x, 0.0, to.y), Z)) / 6.2831853 * 8.0 + 0.5), 8.0);
        vec2 at = vec2((mod(side, 4.0) + position.x * 0.5 + 0.5) / 4.0, (floor(side / 4.0) + 1.0 - position.y) / 2.0);
        vMapUv = at;
        vec3 away = right * position.x * uSize.x * length(instanceMatrix[0].xyz);
        transformed = vec3(dot(away, X) / length(instanceMatrix[0].xyz), position.y * uSize.y, dot(away, Z) / length(instanceMatrix[2].xyz));
      }`;
const SWAY = /* glsl */`{
        // The wind comes in gusts that travel over the land. It bends the tree and shakes its leaves.
        vec2 who = instanceMatrix[3].xz; float gust = 0.55 + 0.45 * sin(uTime * 0.7 + who.x * 0.021 + who.y * 0.017) * sin(uTime * 0.31 + who.y * 0.033), tall = max(position.y, 0.0);
        transformed.xz += vec2(sin(uTime * 1.1 + who.x), cos(uTime * 0.9 + who.y)) * 0.0022 * tall * tall * gust / (1.0 + tall * 0.12);
        float leaf_ = 1.0 - rind.z; transformed += leaf_ * gust * vec3(sin(uTime * 3.1 + position.x * 2.3 + position.y * 1.7 + who.x), sin(uTime * 4.3 + position.z * 2.9 + who.y) * 0.6, cos(uTime * 3.7 + position.z * 2.1 + position.y * 1.3 + who.y)) * 0.02 * min(tall, 1.5);
      }`;

/** Grass: takes the colour of the ground it stands on, and sinks into it far away. */
const GRASSY = new Set(['grass', 'meadow']), grassReach = { get value() { return Math.max(reach.grass, 20); } };
const SINK = 'transformed.y *= smoothstep(uReach, uReach * 0.62, distance(instanceMatrix[3].xyz, cameraPosition));';
const GROUND = /* glsl */`{
          float a = texture2D(uGrain, vSpot.xz / 2.7).b, b = texture2D(uGrain, vSpot.xz / 23.0).b, c = texture2D(uGrain, vSpot.zx / 190.0).b, d = texture2D(uGrain, vSpot.xz / 71.0).b;
          vec3 field = mix(uSnow, uField, smoothstep(0.35, 0.65, b * 0.7 + a * 0.3)) * (0.82 + 0.36 * a) * (0.72 + 0.56 * c) * (0.84 + 0.32 * d), leaf = mix(field, vColor.rgb, 0.3);
          float l = dot(photo.rgb, vec3(0.2126, 0.7152, 0.0722)) / max(uMean, 0.105);
          diffuseColor.rgb = mix(field * 0.9, leaf * mix(vec3(l), photo.rgb / max(dot(photo.rgb, vec3(0.2126, 0.7152, 0.0722)), 1e-3) * l, 0.3) * mix(0.8, 1.08, smoothstep(0.2, 0.9, vTall)), smoothstep(0.0, 0.3, vTall));
        }`;
function material(kind, far, maps, head) {
  const grassy = GRASSY.has(kind);
  const m = new THREE.MeshStandardMaterial({ map: maps.color, side: THREE.DoubleSide, alphaTest: 0.45, roughness: 0.78, metalness: 0 }), size = { value: new THREE.Vector2(head[4], head[5]) };
  const mean = 0.2126 * head[6] + 0.7152 * head[7] + 0.0722 * head[8];
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uBumps: { value: maps.bump }, uBark: { value: maps.bark }, uPowder: powder, uSun: sunUniform, uTime: seaTime, uSize: size, uMean: { value: mean }, uSheet: { value: maps.color.image.width } });
    if (grassy) Object.assign(sh.uniforms, { uGrain: snowUniforms.uGrain, uSnow: snowUniforms.uSnow, uField: snowUniforms.uField, uReach: grassReach });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${far ? 'uniform vec2 uSize;' : 'attribute vec3 rind; uniform float uTime;'} varying vec3 vRind, vSpot; varying vec2 vYaw; ${grassy ? 'varying float vTall; uniform float uReach;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${far ? TURN + '\nvRind = vec3(0.0);' : SWAY + '\nvRind = rind;' + (grassy ? 'vTall = position.y / 0.4;' + SINK : '')}
        vYaw = normalize(instanceMatrix[0].xz); vSpot = (instanceMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uBumps, uBark; uniform float uPowder, uMean, uSheet; uniform vec3 uSun; varying vec3 vRind, vSpot; varying vec2 vYaw;
      ${grassy ? 'varying float vTall; uniform sampler2D uGrain; uniform vec3 uSnow, uField;' : ''}
      ${NOISE}`)
      .replace('#include <map_fragment>', /* glsl */`
        vec4 photo = texture2D(map, vMapUv);
        // Small copies of the picture lose thin leaves, so they count for more there.
        { vec2 dx = dFdx(vMapUv * uSheet), dy = dFdy(vMapUv * uSheet); photo.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))) * 0.35; }
        float wood = ${far ? '0.0' : 'step(0.5, vRind.z)'};
        ${maps.bark && !far ? 'if (wood > 0.5) photo = vec4(texture2D(uBark, vRind.xy).rgb * (0.55 + 0.45 * smoothstep(0.0, 1.2, vSpot.y * 0.0 + 1.0)), 1.0);' : ''}
        photo.rgb *= mix(max(1.0, 0.105 / uMean), 1.0, wood);
        diffuseColor.rgb = photo.rgb; diffuseColor.a = photo.a;`)
      .replace('#include <color_fragment>', grassy ? GROUND : /* glsl */`
        #ifdef USE_COLOR
        {
          // A grey tint makes a plant lighter or darker. A real colour dyes its leaves, and leaves its wood alone.
          float most = max(vColor.r, max(vColor.g, vColor.b)), least = min(vColor.r, min(vColor.g, vColor.b)), dyed = smoothstep(0.08, 0.3, (most - least) / max(most, 1e-3)), green = smoothstep(-0.02, 0.06, (photo.g - photo.r) / max(photo.g, 1e-3) + 0.05) * (1.0 - wood);
          float l = dot(photo.rgb, vec3(0.2126, 0.7152, 0.0722)) / max(uMean, 0.105);
          diffuseColor.rgb = mix(photo.rgb * mix(vColor.rgb, vec3(1.0), dyed), vColor.rgb * l * 1.05, dyed * green * 0.82);
        }
        #endif`)
      .replace('#include <normal_fragment_begin>', /* glsl */`
        float faceDirection = gl_FrontFacing ? 1.0 : -1.0;
        vec3 nW = texture2D(uBumps, vMapUv).xyz * 2.0 - 1.0; nW = normalize(vec3(vYaw.x * nW.x - vYaw.y * nW.z, nW.y, vYaw.y * nW.x + vYaw.x * nW.z));
        ${grassy ? 'nW = normalize(mix(vec3(0.0, 1.0, 0.0), nW, 0.3));' : ''}
        vec3 normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
        if (wood > 0.5) { normal = normalize(vNormal); nW = inverseTransformDirection(normal, viewMatrix); }
        vec3 nonPerturbedNormal = normal;
        if (uPowder > 0.0) {
          float clump = blobs(vSpot * 1.3) * 0.5 + blobs(vSpot * 4.7) * 0.5;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 0.97), uPowder * 0.93 * smoothstep(${far ? '0.86, 1.2' : '0.5, 0.95'}, ${far ? 'nW.y' : 'abs(nW.y)'} + clump * 0.9) * (1.0 - wood * 0.5));
        }`)
      .replace('#include <normal_fragment_maps>', '')
      .replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        { vec3 look = (vec4(-geometryViewDir, 0.0) * viewMatrix).xyz; float into = pow(max(dot(look, uSun), 0.0), 2.0) * 0.5 + 0.12 * max(-dot(nW, uSun), 0.0);
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.15, 1.15, 0.6) * directionalLights[0].color * into * ${grassy ? '0.12' : '0.34'} * (1.0 - wood); }
        reflectedLight.indirectSpecular *= 0.35; reflectedLight.directSpecular *= 0.6;
        #endif`);
  };
  m.customProgramCacheKey = () => `plant ${far} ${!!maps.bark} ${grassy}`;
  if (!far) return { material: m };
  const depth = new THREE.MeshDepthMaterial({ map: maps.color, alphaTest: 0.45, side: THREE.DoubleSide });
  depth.onBeforeCompile = (sh) => { sh.uniforms.uSize = size; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uSize;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${TURN}`); };
  depth.customProgramCacheKey = () => 'plant far';
  return { material: m, depth, ghost: ghostOf(maps.color) };
}
/** Reads the near shape out of its file: eleven numbers, then the corners, then the triangles. */
function shapeOf(file) {
  const head = new Float32Array(file, 0, 12), [n, count, size, stretch] = head, view = new DataView(file, 48), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Uint16Array(n * 2), rind = new Float32Array(n * 3);
  for (let i = 0, b = 0; i < n; i++, b += 20) {
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = view.getInt16(b + k * 2, true) / 32767 * size; nor[i * 4 + k] = view.getInt8(b + 8 + k); }
    for (let k = 0; k < 2; k++) { uv[i * 2 + k] = view.getUint16(b + 12 + k * 2, true); rind[i * 3 + k] = view.getUint16(b + 16 + k * 2, true) / 65535 * stretch; }
    rind[i * 3 + 2] = view.getInt16(b + 6, true) > 0 ? 1 : 0;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setAttribute('rind', new THREE.BufferAttribute(rind, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(file.slice(48 + n * 20, 48 + n * 20 + count * 2)), 1));
  g.computeBoundingSphere();
  return { g, head };
}
const sheetOf = ([, , , , half, tall]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, tall / 2, 0), Math.hypot(half, tall / 2));
  return g;
};
const BARKLESS = new Set(['bush', 'shrub', 'grass', 'meadow', 'fern']), FARLESS = new Set(['grass', 'meadow', 'fern']), kinds = {};
/** Scanned rocks: two shapes with the same pictures. Kinds of one scan share them. */
const rockLooks = {}, SHEET = { rock_m1: 'rock_m', rock_m2: 'rock_m', rock_m4: 'rock_m' };
function rockLook(sheet) {
  return rockLooks[sheet] ??= Promise.all([picture(sheet, true), picture(`${sheet}_bump`)]).then(([map, normalMap]) => {
    for (const t of [map, normalMap]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ color: sheet === 'rock_m' ? new THREE.Color(1.75, 1.75, 1.8) : '#ffffff', map, normalMap, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.9 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uPowder = powder;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = (instanceMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uPowder; varying vec3 vSpot;\n${NOISE}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float up = inverseTransformDirection(normal, viewMatrix).y, clump = blobs(vSpot * 1.3) * 0.6 + blobs(vSpot * 4.1) * 0.4;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 0.97), uPowder * 0.95 * smoothstep(0.85, 1.1, up + clump)); }`);
    };
    m.customProgramCacheKey = () => 'scanned rock';
    return m;
  }).catch((e) => { delete rockLooks[sheet]; throw e; });
}
const file = (name) => fetch(`/assets/plants/${name}.bin`).then((r) => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); });
const fetchRock = (kind) => Promise.all([file(kind), file(`${kind}_far`), rockLook(SHEET[kind] ?? kind)]).then(([near, far, material]) => ({ near: { geometry: shapeOf(near).g, material }, far: { geometry: shapeOf(far).g, material } }));
const fetchKind = (kind) => kinds[kind] ??= (kind.startsWith('rock') ? fetchRock(kind) : fetchPlant(kind)).catch((e) => { delete kinds[kind]; throw e; });
const fetchPlant = (kind) => Promise.all([
  file(kind), picture(`${kind}_near`, true), picture(`${kind}_near_bump`),
  BARKLESS.has(kind) ? null : picture(`${kind}_bark`, true).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }), FARLESS.has(kind) ? null : picture(`${kind}_far`, true), FARLESS.has(kind) ? null : picture(`${kind}_far_bump`),
]).then(([shape, near, bump, bark, far, farBump]) => {
  const { g, head } = shapeOf(shape);
  return { near: { geometry: g, ...material(kind, false, { color: near, bump, bark }, head) }, far: far && { geometry: sheetOf(head), ...material(kind, true, { color: far, bump: farBump }, head) } };
});
/** Draws nothing for the eye. A far mesh wears it where the near one shows, and then only throws the shadow: the picture's shadow looks the same, and costs next to nothing. */
function ghostOf(map) {
  // The shadow takes the picture and its mask from here.
  const ghost = new THREE.MeshBasicMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, colorWrite: false, depthWrite: false, fog: false });
  ghost.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position = vec4(2.0, 2.0, 2.0, 1.0);'); };
  ghost.customProgramCacheKey = () => 'ghost';
  return ghost;
}
/** Makes a far mesh throw only its shadow, or be seen again. */
export function shadowOnly(mesh, only) { mesh.ghost = only; if (mesh.own) mesh.material = only ? mesh.shade : mesh.own; }
/** A mesh for many plants of one kind, near or far. It is empty until the plant has arrived. */
export function plantMesh(kind, way, count) {
  const mesh = new THREE.InstancedMesh(NOTHING, WAITING, count);
  mesh.shares = true;
  fetchKind(kind).then((k) => { const { geometry, material: m, depth, ghost } = k[way]; mesh.geometry = geometry; mesh.own = m; mesh.shade = ghost ?? m; mesh.material = mesh.ghost ? mesh.shade : m; if (depth) mesh.customDepthMaterial = depth; mesh.computeBoundingSphere(); }).catch(() => {});
  return mesh;
}
