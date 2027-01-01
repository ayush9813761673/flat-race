// Streaks of air that rush past while you drive in the slipstream of another car.
import * as THREE from 'three';
import { max, min, mix, PI } from '../util/math.js';
import { phone } from '../env.js';
import { scene } from './renderer.js';
import { me } from '../cars/cars.js';
import { spray } from './spray.js';
import { race, cam } from '../state.js';

const N = phone ? 26 : 54, air = { at: 0, show: 0 };
const g = new THREE.InstancedBufferGeometry();
g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 0, 1, -1, 0, 0, 1, 0, 1, -1, 0, 1], 3));
// Each streak: its place around the car, where on its way it starts, how long it is.
g.setAttribute('way', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: N }, (_, i) => [PI * (0.02 + 0.96 * ((i * 0.618) % 1)), (i * 0.381) % 1, 0.7 + ((i * 0.733) % 1) * 1.6, (i * 0.271) % 1]).flat()), 4));
g.instanceCount = N;
const uniforms = { uAt: { value: 0 }, uLong: { value: 20 }, uShow: { value: 0 } };
const streaks = new THREE.Mesh(g, new THREE.ShaderMaterial({
  uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: /* glsl */`
    attribute vec4 way; uniform float uAt, uLong; varying float vFade, vAcross;
    void main() {
      float k = fract(way.y + uAt / uLong * (0.8 + 0.4 * way.w)), z = mix(-uLong, 4.5, k) + position.z * way.z;      // from the car ahead to behind yours
      vec2 out_ = vec2(cos(way.x) * (1.25 + 0.5 * way.w), 0.25 + sin(way.x) * (1.1 + 0.45 * way.w));
      vec4 v = modelViewMatrix * vec4(out_, z, 1.0), w = modelViewMatrix * vec4(out_, z + 0.5, 1.0);
      vec2 side = normalize(vec2(-(w.y / w.z - v.y / v.z), w.x / w.z - v.x / v.z) + 1e-6);
      v.xy += side * position.x * (0.006 + 0.0007 * -v.z);
      vFade = smoothstep(0.0, 0.2, k) * smoothstep(1.0, 0.75, k) * smoothstep(0.0, 0.3, position.z) * smoothstep(0.8, 3.0, -v.z); vAcross = position.x;
      gl_Position = projectionMatrix * v;
    }`,
  fragmentShader: 'uniform float uShow; varying float vFade, vAcross; void main() { gl_FragColor = vec4(vec3(0.85, 0.93, 1.0), uShow * vFade * (1.0 - vAcross * vAcross) * 0.34); }',
}));
streaks.frustumCulled = false; streaks.visible = false; scene.add(streaks);
/** Once for every picture. */
export function moveAir(dt) {
  const tow = race.state === 'go' && spray.on ? me.tow ?? 0 : 0;
  air.show = mix(air.show, tow, 1 - Math.exp(-6 * dt));
  streaks.visible = air.show > 0.03;
  if (!streaks.visible) return;
  air.at = (air.at + me.u * dt) % 1e4;
  uniforms.uAt.value = air.at; uniforms.uShow.value = air.show * (cam.view === 3 ? 0.7 : 1);
  uniforms.uLong.value = min(30, max(10, me.ahead ? me.root.position.distanceTo(me.ahead.root.position) : 20));
  streaks.position.copy(me.root.position); streaks.quaternion.copy(me.root.quaternion);
}
