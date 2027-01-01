// The sea and the plain far away, which travel with the camera.
import * as THREE from 'three';
import { PI } from '../util/math.js';
import { M } from '../maps/course.js';
import { scene } from './renderer.js';
import { country, layCountry } from './country.js';
import { sky } from './sky.js';
import { mat, col } from './materials.js';
import { grainPic } from './textures.js';
import { seaTime } from './propMaterials.js';


export const far = new THREE.Group();
far.add(sky);
scene.add(far, country.group);
const plain = new THREE.Mesh(new THREE.CircleGeometry(3200, 64).rotateX(-PI / 2));
plain.position.y = -0.6;
far.add(plain);
mat.sea.onBeforeCompile = (sh) => {
  sh.uniforms.uGrain = { value: grainPic }; sh.uniforms.uTime = seaTime;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vXz;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvXz = (modelMatrix * vec4(position, 1.0)).xz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain; uniform float uTime; varying vec2 vXz;')
    .replace('#include <normal_fragment_maps>', /* glsl */`{
      vec2 a = texture2D(uGrain, vXz / 21.0 + uTime * vec2(0.021, 0.012)).rg + texture2D(uGrain, vXz / 47.0 - uTime * vec2(0.008, 0.013)).rg + texture2D(uGrain, vXz / 160.0 + uTime * 0.004).rg - 1.5;
      float away = length(vViewPosition);
      normal = normalize((viewMatrix * vec4(normalize(vec3(a.x, 2.4 + away * 0.02, a.y)), 0.0)).xyz);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.7, smoothstep(0.1, 0.5, a.x + a.y));
    }`);
};
/** The mountains, and what lies under them. */
export function raiseMountains(then) {
  plain.material = M.sea ? mat.sea : mat.plain;
  plain.position.y = M.sea || !M.land ? -0.6 : -12;
  mat.plain.color.set(M.field[0]).lerp(col(M.field[1]), 0.5);
  plain.receiveShadow = false;
  layCountry(then);
}
