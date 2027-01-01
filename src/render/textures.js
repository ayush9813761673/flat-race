// Pictures for the ground, made in code.
import * as THREE from 'three';
import { noise, sin, PI, abs, smooth, max } from '../util/math.js';

/** Paints a picture on a canvas from a height in metres: slopes in red and green, `more` in blue. It repeats without a seam. */
function slopePicture(w, h, wide, long, height, steep, more = (x, y, v) => v) {
  const H = new Float32Array(w * h), c = document.createElement('canvas');
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) H[i] = height(x / w, y / h);
  c.width = w; c.height = h;
  const pen = c.getContext('2d'), img = pen.createImageData(w, h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const at = (a, b) => H[((y + b + h) % h) * w + (x + a + w) % w];
    img.data[i] = 127.5 + (at(1, 0) - at(-1, 0)) / (2 * wide / w) / steep * 127.5;
    img.data[i + 1] = 127.5 + (at(0, 1) - at(0, -1)) / (2 * long / h) / steep * 127.5;
    img.data[i + 2] = more(x / w, y / h, at(0, 0)) * 255;
    img.data[i + 3] = 255;
  }
  pen.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 16;
  return t;
}
const layers = (x, y, first, last, fade = 0.55) => { let v = 0, a = 1, sum = 0; for (let p = first; p <= last; p *= 2, a *= fade) { v += a * noise(x * p, y * p, p); sum += a; } return v / sum; };
/** Plain noise, for colours and patches. */
export const grainPic = slopePicture(256, 256, 1, 1, (x, y) => layers(x, y, 8, 128), 9);
/** Snow, 2.5 m: wind ripples and grains. */
export const snowPic = slopePicture(512, 512, 2.5, 2.5, (x, y) => {
  const wave = sin(2 * PI * (11 * y + 2 * x + 1.3 * noise(x * 4, y * 4, 4) + 0.5 * noise(x * 16 + 5, y * 16, 16)));
  return 0.0065 * (1 - abs(wave)) * noise(x * 4 + 9, y * 8 + 3, 4) + 0.012 * layers(x, y, 8, 32) + 0.0035 * noise(x * 128, y * 128, 128);
}, 0.8);
/** The road, 6.4 by 9.6 m: two worn tire tracks 1.6 m apart with a tread of slanted blocks. Blue is how much the snow is pressed. */
const tireAt = (x, y) => {
  let press = 0, tread = 0, rim = 0;
  for (const [shift, half, k, n] of [[0, 0.13, 1, 116], [0.09, 0.11, 0.55, 108]]) for (const side of [-0.8, 0.8]) {
    const u = (x - 0.5) * 6.4 - side - shift * (2 * noise(y * 4 + side * 5, 7 + shift * 90, 4) - 1) * 1.6, a = abs(u), on = k * smooth(half + 0.03, half - 0.02, a);
    if (on > press) { press = on; tread = on * smooth(-0.3, 0.3, sin(2 * PI * (n * y + (a / half) * 0.6 * (u < 0 ? 1 : 1)))) * (a < 0.014 ? 0 : 1); }
    rim = max(rim, k * smooth(half, half + 0.05, a) * smooth(half + 0.16, half + 0.06, a));
  }
  return [press, tread, rim];
};
export const roadPic = slopePicture(512, 768, 6.4, 9.6, (x, y) => {
  const [press, tread, rim] = tireAt(x, y);
  return 0.016 * rim - 0.03 * press + 0.012 * tread + 0.014 * layers(x, y, 8, 64) * (1 - press * 0.8);
}, 1.2, (x, y) => { const [press, tread] = tireAt(x, y); return press * (1 - 0.35 * tread); });
/** Rock, from noise. */
export const rockPic = slopePicture(256, 256, 1.6, 1.6, (x, y) => 0.16 * layers(x, y, 4, 64) - 0.05 * abs(2 * layers(x, y, 8, 32) - 1), 1.6);
/** The ice patches or puddles, unrolled along the road, so the shader and the wheels agree. */
export const ICE_W = 14;
export const icePic = new THREE.DataTexture(new Uint8Array(2 * 128 * 2048), 128, 2048, THREE.RGFormat);
icePic.minFilter = THREE.LinearMipmapLinearFilter; icePic.magFilter = THREE.LinearFilter; icePic.generateMipmaps = true; icePic.anisotropy = 16;
