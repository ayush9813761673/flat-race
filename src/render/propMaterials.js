// What moves or glows beside the road: snow on trees, neon, windows, water and the crowd.
import { mat } from './materials.js';
import { rockPic } from './textures.js';

/** The clock of everything that moves beside the road. */
export const seaTime = { value: 0 };
/** Snow that lies on everything that looks up. */
export const powder = { value: 0 }, rockBump = { value: 0 };
for (const m of [mat.tree, mat.rock]) m.onBeforeCompile = (sh) => {
  const rock = m === mat.rock;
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
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 0.97), uPowder * 0.92 * smoothstep(0.92, 1.12, up + clump));
      }`);
};
mat.rock.customProgramCacheKey = () => 'rock';
/** Things that shine by themselves: lamps and neon, in the colour of each one. */
export const neonPower = { value: 0 };
mat.neon.onBeforeCompile = (sh) => { sh.uniforms.uNeon = neonPower; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNeon;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor.rgb * uNeon;'); };
/** The crowd: shirts in the colour of each person, skin in many tones, and they jump. */
export const cheer = { value: 1 };
mat.crowd.onBeforeCompile = (sh) => {
  sh.uniforms.uTime = seaTime; sh.uniforms.uCheer = cheer;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uCheer;')
    .replace('#include <color_vertex>', `float who = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453), who2 = fract(who * 37.17);
      vColor = vec4(color.g > 0.99 && color.b > 0.99 ? mix(vec3(dot(instanceColor, vec3(0.3, 0.6, 0.1))), instanceColor, 0.72) * 0.8 : color.r > 0.99 && color.g < 0.01 ? mix(vec3(0.75, 0.46, 0.31), vec3(0.17, 0.085, 0.05), who * who)
        : color.g > 0.99 && color.r < 0.01 ? (who2 < 0.45 ? vec3(0.03, 0.05, 0.11) : who2 < 0.7 ? vec3(0.02) : who2 < 0.88 ? vec3(0.32, 0.25, 0.16) : vec3(0.16, 0.17, 0.18)) * (0.7 + 0.6 * who)
        : color.b > 0.99 && color.r < 0.01 ? mix(vec3(0.012, 0.008, 0.006), who2 < 0.75 ? vec3(0.05, 0.025, 0.012) : vec3(0.32, 0.2, 0.08), who) : color, 1.0);`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      float who_ = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
      transformed *= vec3(0.9 + 0.24 * fract(who_ * 91.7), 0.9 + 0.17 * fract(who_ * 53.3), 1.0);
      transformed.y += uCheer * step(0.45, who_) * max(sin(uTime * (6.0 + 3.0 * who_) + who_ * 60.0), 0.0) * 0.2;
      transformed.x += uCheer * sin(uTime * 2.0 + who_ * 40.0) * 0.05 * position.y;`);
};
/** Houses of a city: brick, concrete or glass. Behind every window is a room that one looks into from the side it is seen from; at the street there are shops. */
mat.tower.onBeforeCompile = (sh) => {
  sh.uniforms.uNeon = neonPower;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot, vOff, vSide; varying vec2 vDim; varying float vWho;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vSpot = (instanceMatrix * vec4(position, 1.0)).xyz; vOff = vSpot - instanceMatrix[3].xyz; vSide = normalize(mat3(instanceMatrix) * normal);
      vDim = vec2(abs(normal.x) > 0.5 ? length(instanceMatrix[2].xyz) : length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz)); vWho = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.71;`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uNeon; varying vec3 vSpot, vOff, vSide; varying vec2 vDim; varying float vWho;
      float luck(vec3 p) { return fract(sin(dot(mod(p, 289.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float bar(float x, float a, float b, float soft) { return smoothstep(a - soft, a + soft, x) * smoothstep(b + soft, b - soft, x); }`)
    .replace('#include <emissivemap_fragment>', /* glsl */`{
      vec3 n = normalize(vSide), T = vec3(-n.z, 0.0, n.x), V = normalize(vSpot - cameraPosition); float wall = 1.0 - step(0.5, abs(n.y)), who = floor(vWho), kind = luck(vec3(who, 1.0, 5.0));
      float brick = step(kind, 0.42), glass = step(0.74, kind), shop = step(vOff.y, 5.2);
      // Whole windows from corner to corner.
      float want = shop > 0.5 ? 4.6 : brick > 0.5 ? 2.7 : glass > 0.5 ? 1.7 : 3.3, many = max(floor(vDim.x / want), 1.0), wide = vDim.x / many, tall = shop > 0.5 ? 4.2 : 3.3;
      vec2 at = vec2(dot(vOff, T) / wide + many * 0.5, shop > 0.5 ? (vOff.y - 1.0) / tall : (vOff.y - 5.2) / tall), id = floor(at), f = fract(at), soft = max(fwidth(vec2(dot(vOff, T) / wide, vOff.y / tall)), 1e-4);
      float blur = clamp(max(soft.x, soft.y) * 1.6 - 0.25, 0.0, 1.0);
      vec4 edge = shop > 0.5 ? vec4(0.05, 0.95, 0.06, 0.74) : brick > 0.5 ? vec4(0.24, 0.76, 0.26, 0.82) : glass > 0.5 ? vec4(0.03, 0.97, 0.05, 0.95) : vec4(0.04, 0.96, 0.3, 0.84);
      float full = step(vOff.y, vDim.y - 1.2) * wall, pane = bar(f.x, edge.x, edge.y, soft.x) * bar(f.y, edge.z, edge.w, soft.y) * full, frame = bar(f.x, edge.x - 0.045, edge.y + 0.045, soft.x) * bar(f.y, edge.z - 0.05, edge.w + 0.03, soft.y) * full - pane;
      float cross_ = brick * (1.0 - shop) * max(bar(f.x, 0.49, 0.51, soft.x), bar(f.y, 0.6, 0.62, soft.y)); pane *= 1.0 - cross_ * 0.9;
      // Is somebody at home? In an office whole floors are lit, in a house single rooms.
      float d1 = luck(vec3(id, who)), d2 = luck(vec3(id.yx, who + 3.0)), home = step(0.55, d1), work = step(0.46, luck(vec3(id.y, who, 7.0))) * step(0.22, d1), lit = shop > 0.5 ? step(0.25, d1) : brick > 0.5 ? home : work;
      lit *= 0.45 + 0.55 * d2;
      vec3 light = mix(vec3(1.0, 0.66, 0.34), vec3(0.72, 0.86, 1.0), shop > 0.5 ? step(0.6, d2) : brick > 0.5 ? step(0.86, d2) : step(0.35, luck(vec3(who, 1.0, 2.0))));
      // The room: a box 5 m deep. The view meets one of its walls.
      vec3 d = vec3(dot(V, T), V.y, max(-dot(V, n), 0.02)), p = vec3(f.x * wide, f.y * tall, 0.0), size = vec3(wide, tall, 5.0);
      vec3 far_ = (step(0.0, d) * size - p) / (d + vec3(equal(d, vec3(0.0))) * 1e-4); float t = min(far_.x, min(far_.y, far_.z)); vec3 hit = (p + d * t) / size;
      float back = step(far_.z, t + 1e-4), up = step(far_.y, t + 1e-4) * step(0.0, d.y), down = step(far_.y, t + 1e-4) * step(d.y, 0.0);
      vec3 room = mix(vec3(0.62, 0.56, 0.48), vec3(0.55, 0.62, 0.66), d2) * (0.5 + 0.5 * hit.y) * (1.0 - 0.35 * hit.z);
      room *= mix(1.0, 0.35 + 0.65 * step(0.34 + 0.2 * luck(vec3(floor(hit.x * 4.0), id)), hit.y), max(back, 0.6 * step(hit.y, 0.5)));
      room = mix(room, vec3(0.2, 0.16, 0.13), down); room = mix(room, vec3(0.9) + 2.2 * bar(hit.x, 0.38, 0.62, 0.02) * bar(hit.z, 0.2, 0.75, 0.02), up);
      float drawn = brick * (1.0 - shop) * step(0.45, d2) * max(step(f.x, edge.x + 0.16), step(edge.y - 0.16, f.x)) + step(0.82, d2) * step(0.55, f.y) * (1.0 - shop); room = mix(room, vec3(0.6, 0.5, 0.42) * (0.8 + 0.2 * sin(f.x * 90.0)), min(drawn, 1.0));
      // The wall: bricks or slabs, dirt that runs down, a ledge at every floor.
      vec2 m = vec2(dot(vOff, T), vOff.y), q = brick > 0.5 ? vec2(m.x / 0.25 + 0.5 * mod(floor(m.y / 0.085), 2.0), m.y / 0.085) : vec2(m.x / wide, m.y / tall + 0.42); vec2 g = fract(q), w = fwidth(q);
      float seam = 1.0 - bar(g.x, brick > 0.5 ? 0.05 : 0.006, brick > 0.5 ? 0.95 : 0.994, w.x) * bar(g.y, brick > 0.5 ? 0.1 : 0.01, brick > 0.5 ? 0.9 : 0.99, w.y), one = luck(vec3(floor(q), who)), near_ = clamp(1.0 - max(w.x, w.y) * 1.5, 0.0, 1.0);
      vec3 stone = diffuseColor.rgb * (brick > 0.5 ? mix(vec3(2.3, 1.15, 0.85), vec3(1.9, 1.6, 1.35), luck(vec3(who, 9.0, 9.0))) : vec3(1.9));
      stone *= mix(1.0, (0.78 + 0.44 * one) * (1.0 - 0.45 * seam), near_ * (brick > 0.5 ? 1.0 : 0.6)); stone *= 0.8 + 0.2 * luck(vec3(floor(m.x * 1.7), who, 4.0)) * (1.0 - f.y) + 0.1 * f.y;
      stone = mix(stone, stone * 1.5, max(frame, step(vDim.y - 1.2, vOff.y) * bar(fract((vDim.y - vOff.y) / 1.2), 0.1, 0.5, 0.05)));
      diffuseColor.rgb = mix(diffuseColor.rgb * 0.8, mix(stone, vec3(0.02, 0.028, 0.035), pane), wall);
      roughnessFactor = mix(0.9, 0.07, pane * (1.0 - blur * 0.6));
      vec3 glow = room * light * lit * pane * 1.05;
      // Above the shops runs a band with their sign.
      float sign_ = shop * full * bar(f.y, 0.8, 0.93, soft.y) * bar(f.x, 0.12, 0.88, soft.x) * step(0.35, d2);
      glow += sign_ * (0.35 + 0.65 * step(0.4, luck(vec3(floor(f.x * 26.0), id.x, who)))) * (0.5 + 0.5 * cos(6.2831853 * (d1 + vec3(0.0, 0.33, 0.67)))) * 0.9;
      float some = shop > 0.5 ? 0.45 : brick > 0.5 ? 0.14 : 0.3;
      totalEmissiveRadiance += wall * (mix(glow, light * some * 0.5 * full, blur) * uNeon * 0.55 + stone * vec3(1.0, 0.66, 0.38) * exp(-max(vOff.y - 1.0, 0.0) / 5.0) * 0.3 * uNeon * (1.0 - pane));
    }`);
};
