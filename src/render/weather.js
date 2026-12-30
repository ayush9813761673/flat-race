// Rain and snow in the air: a box of drops that always stands around the camera.
import * as THREE from 'three';
import { phone } from '../env.js';
import { M } from '../maps/course.js';
import { camera, light, scene } from './renderer.js';
import { me } from '../cars/cars.js';
import { spray } from './spray.js';

const MANY = phone ? 1400 : 4200, seeds = new Float32Array(MANY * 4);
for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
const geometry = new THREE.InstancedBufferGeometry();
geometry.setIndex([0, 1, 2, 2, 1, 3]);
geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
geometry.instanceCount = MANY;
const uniforms = { uTime: { value: 0 }, uSnow: { value: 0 }, uFly: { value: new THREE.Vector3() }, uTint: { value: new THREE.Color() } };
export const falling = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
  uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: /* glsl */`
    attribute vec4 seed; uniform float uTime, uSnow; uniform vec3 uFly; varying vec2 vAt; varying float vThick;
    void main() {
      vec3 box = mix(vec3(34.0, 18.0, 34.0), vec3(30.0, 14.0, 30.0), uSnow);
      vec3 fall = mix(vec3(1.2, -11.0 - 3.0 * seed.w, 0.6), vec3(1.0, -1.3 - 0.8 * seed.w, 0.5), uSnow);
      vec3 p = seed.xyz * box + fall * uTime;
      p.xz += uSnow * vec2(sin(uTime * 1.3 + seed.w * 40.0), cos(uTime * 1.1 + seed.z * 40.0)) * 0.5;
      p = mod(p - cameraPosition + box * 0.5, box) - box * 0.5;                     // always around the camera
      vec3 way = (fall - uFly) * mix(0.016, 0.010, uSnow);                             // the streak: how far it moves while the picture is taken
      float away = length(p), wide = mix(0.006, 0.014 + 0.012 * seed.w, uSnow) + away * 0.0004;
      vec3 side = normalize(cross(way, p) + 1e-5), along = way * 0.5 + normalize(way) * wide;
      vec3 w = cameraPosition + p + side * position.x * wide + along * position.y;
      vAt = position.xy; vThick = smoothstep(0.7, 2.5, away) * smoothstep(17.0, 9.0, away) * mix(0.85, 1.0, uSnow) / (1.0 + length(way) * mix(1.0, 3.0, uSnow));
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uTint; uniform float uSnow; varying vec2 vAt; varying float vThick;
    void main() { float a = vThick * mix(smoothstep(1.0, 0.4, abs(vAt.x)) * smoothstep(1.0, 0.6, abs(vAt.y)), smoothstep(1.0, 0.35, length(vAt)), uSnow); if (a < 0.004) discard; gl_FragColor = vec4(uTint, a); }`,
}));
falling.frustumCulled = false; falling.visible = false; falling.renderOrder = 5;
scene.add(falling);

/** Moves the rain or the snow with the camera. */
export function letFall() {
  falling.visible = !!M.fall && spray.on && light.evening;
  if (!falling.visible) return;
  uniforms.uTime.value = spray.time; uniforms.uSnow.value = +(M.fall === 'snow');
  const a = me.root.rotation.y;
  uniforms.uFly.value.set(-Math.sin(a) * me.u, 0, -Math.cos(a) * me.u);
  uniforms.uTint.value.set(M.fall === 'snow' ? '#f4f8ff' : '#c4d2e2').multiplyScalar(M.night ? 0.16 : M.sky.up < 25 ? 0.5 : 0.8);
}
