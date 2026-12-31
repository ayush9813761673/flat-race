// What moves or glows beside the road: snow on trees, neon, windows, water and the crowd.
import { mat } from './materials.js';
import * as THREE from 'three';
import { rockPic } from './textures.js';
import { sunUniform } from './sky.js';

/** The clock of everything that moves beside the road. */
export const seaTime = { value: 0 };
/** Snow that lies on everything that looks up. */
export const powder = { value: 0 }, rockBump = { value: 0 };
for (const m of [mat.tree, mat.rock, mat.leaf]) m.onBeforeCompile = (sh) => {
  const rock = m === mat.rock, leaf = m === mat.leaf;
  Object.assign(sh.uniforms, { uPowder: powder, uRockBump: rockBump, uRockPic: { value: rockPic } });
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = (instanceMatrix * vec4(position, 1.0)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uPowder, uRockBump; uniform sampler2D uRockPic; varying vec3 vSpot;
      float dot3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5); }
      float blobs(vec3 p) {
        vec3 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f);
        vec2 e = vec2(0.0, 1.0);
        return mix(mix(mix(dot3(i), dot3(i + e.yxx), f.x), mix(dot3(i + e.xyx), dot3(i + e.yyx), f.x), f.y),
                   mix(mix(dot3(i + e.xxy), dot3(i + e.yxy), f.x), mix(dot3(i + e.xyy), dot3(i + e.yyy), f.x), f.y), f.z);
      }`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      ${rock ? `{
        // The rock picture, read from three sides so that it does not stretch.
        vec3 nW = inverseTransformDirection(normal, viewMatrix), w = pow(abs(nW), vec3(4.0)); w /= w.x + w.y + w.z;
        vec2 x = texture2D(uRockPic, vSpot.zy / 1.6).rg * 2.0 - 1.0, y = texture2D(uRockPic, vSpot.xz / 1.6).rg * 2.0 - 1.0, z = texture2D(uRockPic, vSpot.xy / 1.6).rg * 2.0 - 1.0;
        nW -= (vec3(0.0, x.y, x.x) * w.x + vec3(y.x, 0.0, y.y) * w.y + vec3(z.xy, 0.0) * w.z) * 1.5 * uRockBump;
        normal = normalize((viewMatrix * vec4(normalize(nW), 0.0)).xyz);
      }` : ''}
      if (uPowder > 0.0) {
        float up = inverseTransformDirection(normal, viewMatrix).y;
        float clump = blobs(vSpot * 1.3) * 0.6 + blobs(vSpot * 4.1) * 0.4;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 0.97), uPowder * ${leaf ? '0.8 * smoothstep(1.12, 1.42, up + clump + (diffuseColor.g - 0.08) * 0.5)' : '0.92 * smoothstep(0.92, 1.12, up + clump)'});
      }`);
  if (!leaf) return;
  // Leaves: both sides are lit the same, they sway, stay thick far away and let the sun through.
  Object.assign(sh.uniforms, { uTime: seaTime, uSun: sunUniform });
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      { float free_ = max(position.y - 0.15, 0.0), who = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.4;
        transformed.x += sin(uTime * 1.7 + who + position.z * 1.3) * free_ * 0.012; transformed.z += cos(uTime * 1.3 + who + position.x * 1.1) * free_ * 0.010; }`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSun;')
    .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
    .replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 dx = dFdx(vMapUv * 1024.0), dy = dFdy(vMapUv * 1024.0); diffuseColor.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))) * 0.3; }`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { vec3 look = (vec4(-geometryViewDir, 0.0) * viewMatrix).xyz; float into = pow(max(dot(look, uSun), 0.0), 2.0);
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.1, 1.15, 0.6) * directionalLights[0].color * into * 0.16; }
      #endif`);
};
mat.rock.customProgramCacheKey = () => 'rock'; mat.leaf.customProgramCacheKey = () => 'leaf';
/** Things that shine by themselves: lamps and neon, in the colour of each one. */
export const neonPower = { value: 0 };
mat.neon.onBeforeCompile = (sh) => { sh.uniforms.uNeon = neonPower; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNeon;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor.rgb * uNeon;'); };
/** The crowd: shirts in the colour of each person, skin in many tones, and they jump. */
export const cheer = { value: 1 };
mat.crowd.onBeforeCompile = (sh) => {
  sh.uniforms.uTime = seaTime; sh.uniforms.uCheer = cheer;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uCheer;')
    .replace('#include <color_vertex>', `float who = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
      vColor = vec4(color.g > 0.99 && color.b > 0.99 ? instanceColor : color.r > 0.99 && color.g < 0.01 ? mix(vec3(0.75, 0.46, 0.31), vec3(0.17, 0.085, 0.05), who * who) : color, 1.0);`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      float who_ = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
      transformed.y += uCheer * step(0.45, who_) * max(sin(uTime * (6.0 + 3.0 * who_) + who_ * 60.0), 0.0) * 0.2;
      transformed.x += uCheer * sin(uTime * 2.0 + who_ * 40.0) * 0.05 * position.y;`);
};
/** Houses at night: windows in a grid, some of them lit. */
mat.tower.onBeforeCompile = (sh) => {
  sh.uniforms.uNeon = neonPower;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot; varying vec3 vSide; varying float vWho;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = (instanceMatrix * vec4(position, 1.0)).xyz; vSide = normalize(mat3(instanceMatrix) * normal / vec3(1.0)); vWho = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.71;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNeon; varying vec3 vSpot, vSide; varying float vWho;\nfloat luck(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }')
    .replace('#include <emissivemap_fragment>', /* glsl */`{
      vec3 n = normalize(vSide); float wall = 1.0 - step(0.5, abs(n.y));
      vec2 at = vec2(dot(vSpot, normalize(vec3(-n.z, 0.0001, n.x))) / 2.4, vSpot.y / 3.2), id = floor(at), f = fract(at);
      vec2 soft = fwidth(at); float blur = clamp(max(soft.x, soft.y) * 1.2, 0.0, 1.0);
      float pane = smoothstep(0.12, 0.12 + soft.x + 0.02, f.x) * smoothstep(0.88, 0.88 - soft.x - 0.02, f.x) * smoothstep(0.2, 0.2 + soft.y + 0.02, f.y) * smoothstep(0.82, 0.82 - soft.y - 0.02, f.y);
      float who = floor(vWho), dice_ = luck(vec3(id, who)), lit = step(0.62, dice_) * (0.4 + 0.6 * luck(vec3(id, who + 3.0)));
      vec3 warm = mix(vec3(1.0, 0.72, 0.38), vec3(0.62, 0.80, 1.0), step(0.55, luck(vec3(who, 1.0, 2.0)) * 0.6 + dice_ * 0.4 - 0.1));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.07, 0.10), pane * wall * (1.0 - blur * 0.5));
      totalEmissiveRadiance += warm * wall * mix(pane * lit, 0.16, blur) * uNeon * 0.32;
    }`);
};
