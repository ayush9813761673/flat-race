// The driver: two gloves that hold a real steering wheel, sleeves that follow them, and the whole person for the cars one looks at from outside (see tools/people/driver.py).
import * as THREE from 'three';
import { phone } from '../env.js';
import { settings } from '../state.js';
import { sunUniform } from '../render/sky.js';

const loader = new THREE.TextureLoader();
const picture = (file, colour) => loader.loadAsync(`/assets/people/${file}.webp`).then((t) => { t.flipY = false; t.anisotropy = phone ? 2 : 8; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; });
/** Cloth, leather and metal are in one picture. Each corner says how rough and how metallic it is. */
function look(map, normalMap) {
  const m = new THREE.MeshStandardMaterial({ map, normalMap, roughness: 1, metalness: 1, normalScale: new THREE.Vector2(1.2, 1.2) });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 kind; varying vec2 vKind;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvKind = kind.xy; transformed *= 1.2;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vKind;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vKind.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vKind.y;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.0;');
  };
  m.customProgramCacheKey = () => 'driver';
  return m;
}
/** Skins, as what they make of the one in the picture. */
const SKINS = { light: [1.42, 1.72, 1.95], tan: [1, 1, 1], brown: [0.58, 0.5, 0.45], dark: [0.24, 0.17, 0.14] }, tone = { value: new THREE.Color() };
/** Skin: nails shine more than the rest, and at the edge of the shade light that went through the skin comes out red. */
function skin(map, normalMap) {
  const m = new THREE.MeshStandardMaterial({ map, normalMap, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.15, 1.15) });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTone: tone, uSun: sunUniform });
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed *= 1.2;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTone, uSun;')
      .replace('#include <map_fragment>', `vec4 photo = texture2D(map, vMapUv); float nail = smoothstep(0.42, 0.3, photo.a);
        diffuseColor.rgb = photo.rgb * mix(uTone, mix(vec3(1.0), uTone, 0.25), nail * 0.8);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = photo.a;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float side = dot(normal, normalize((viewMatrix * vec4(uSun, 0.0)).xyz)), edge = smoothstep(-0.45, 0.05, side) * (1.0 - smoothstep(0.05, 0.5, side));
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.34, 0.07, 0.03) * edge * (length(reflectedLight.indirectDiffuse) + 0.15); }`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.0;');
  };
  m.customProgramCacheKey = () => 'skin';
  return m;
}
/** The same hand for the other side. */
function mirrored(g) {
  const o = g.clone(), i = o.index.array;
  for (const key of ['position', 'normal']) { const a = o.attributes[key]; for (let n = 0; n < a.array.length; n += a.itemSize) a.array[n] = -a.array[n]; }
  for (let n = 0; n < i.length; n += 3) [i[n], i[n + 1]] = [i[n + 1], i[n]];
  o.boundingSphere = g.boundingSphere;
  return o;
}
const dressers = new Set();
/** Gloves or bare hands, and the colour of the skin: as the settings say. */
export function dressHands() {
  tone.value.setRGB(...(SKINS[settings.skin] ?? SKINS.tan));
  for (const f of dressers) f();
}
dressHands();
let bare;
/** Only fetched by who wants to see them. */
const fetchBare = (d) => bare ??= Promise.all([picture('bare', true), picture('bare_bump')]).then(([map, bump]) => ({ material: skin(map, bump), shapes: [d.shapes.handL, mirrored(d.shapes.handL)] })).catch((e) => { bare = null; throw e; });
let asked;
const fetchDriver = () => asked ??= Promise.all([fetch('/assets/people/driver.bin').then((r) => { if (!r.ok) throw new Error('driver'); return r.arrayBuffer(); }), picture('cab', true), picture('cab_bump'), picture('man', true), picture('man_bump')]).then(([data, cab, cabBump, man, manBump]) => {
  const size = new DataView(data).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))), base = 4 + size, shapes = {};
  for (const [name, h] of Object.entries(head.shapes)) {
    const g = shapes[name] = new THREE.BufferGeometry(), put = (key, Kind, n) => g.setAttribute(key, new THREE.BufferAttribute(new Kind(data, base + h[key], h.points * n), n, true));
    put('position', Int16Array, 4); put('normal', Int8Array, 4); put('uv', Uint16Array, 2); put('kind', Uint8Array, 4);
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(data, base + h.index, h.corners), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.3);
  }
  return { shapes, wrist: head.wrist.map((w) => new THREE.Vector3(...w)), cab: look(cab, cabBump), man: look(man, manBump) };
}).catch((e) => { asked = null; throw e; });

const RIM = 0.15, _to = new THREE.Vector3(), _at = new THREE.Vector3();
/**
 * Puts a driver into a car. `shell` is what the others see, `inside` what the driver sees, `rim` turns with the wheel, `wheelAt` holds it.
 * `head` is the middle of the helmet, `r` is how big the wheel is. Gives back a function that lets the arms follow the hands. They come a little later than the car.
 */
export function seatDriver({ shell, inside, rim, wheelAt, head, r }) {
  const arms = [], gloves = [], hands = [];
  let here = null, piece_ = null;
  const dress = () => {
    if (!here) return;
    const naked = settings.hands === 'bare';
    if (naked && !hands.length) return fetchBare(here).then((b) => {
      if (!hands.length) for (const [i, e] of [-1, 1].entries()) { const o = piece_('handL', b.material, rim); o.geometry = b.shapes[i]; o.position.x = e * (r - RIM); o.receiveShadow = true; hands.push(o); }
      dress();
    }).catch(() => {});
    for (const o of gloves) o.visible = !naked;
    for (const o of hands) o.visible = naked;
  };
  dressers.add(dress);
  fetchDriver().then((d) => {
    const piece = (name, material, to) => { const o = new THREE.Mesh(d.shapes[name], material); o.userData.shared = true; o.userData.stays = true; to.add(o); return o; };
    const man = piece('man', d.man, shell); man.position.set(head[0], head[1] - 0.05, head[2] - 0.08); man.scale.setScalar(0.94); man.castShadow = true; man.receiveShadow = true;
    piece('wheel', d.cab, rim).scale.setScalar(r / RIM);
    for (const [i, e] of [-1, 1].entries()) {
      const hand = piece(i ? 'gloveR' : 'gloveL', d.cab, rim), x = e * (r - RIM), sleeve = piece('sleeve', d.cab, inside);
      hand.position.x = x; gloves.push(hand);
      arms.push({ sleeve, wrist: d.wrist[i].clone().add(_at.set(e * RIM + x, 0, 0)), elbow: new THREE.Vector3(e * (r + 0.13), -0.23, 0.3).add(wheelAt.position) });
    }
    here = d; piece_ = piece; dress();
    for (const o of [...rim.children, ...arms.map((a) => a.sleeve)]) { o.castShadow = false; o.receiveShadow = true; }
    follow();
  }).catch(() => {});
  /** The wrists go round with the wheel, the elbows stay about where they are. */
  function follow() {
    if (!inside.visible && arms.done) return;
    arms.done = arms.length > 0;
    for (const a of arms) {
      _at.copy(a.wrist).applyEuler(rim.rotation).applyEuler(wheelAt.rotation).add(wheelAt.position);
      a.sleeve.position.copy(_at);
      a.sleeve.up.set(0, 1, 0); _to.copy(a.elbow).sub(_at).normalize();
      a.sleeve.quaternion.setFromRotationMatrix(_m.makeBasis(_x.crossVectors(a.sleeve.up, _to).normalize(), _y.crossVectors(_to, _x), _to));
    }
  }
  return Object.assign(follow, { forget() { dressers.delete(dress); } });
}
const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3();
