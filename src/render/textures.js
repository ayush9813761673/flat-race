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
/** Leaves, needles, a palm frond and grass on one sheet of 1024 points: four pictures of 512, white where the colour of the plant goes. */
export const leafPic = (() => {
  const N = 1024, H = N / 2, c = document.createElement('canvas'), dice = (() => { let a = 7; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
  c.width = c.height = N;
  const pen = c.getContext('2d', { willReadFrequently: true }), gray = (v) => `rgb(${v * 255 | 0},${v * 255 | 0},${v * 255 | 0})`;
  const part = (x, y, draw) => { pen.save(); pen.beginPath(); pen.rect(x * H, y * H, H, H); pen.clip(); pen.translate(x * H, y * H); draw(); pen.restore(); };
  const leaf = (x, y, l, w, a, v) => { pen.save(); pen.translate(x, y); pen.rotate(a); pen.fillStyle = gray(v); pen.beginPath(); pen.moveTo(0, 0); pen.quadraticCurveTo(l * 0.4, -w, l, 0); pen.quadraticCurveTo(l * 0.4, w, 0, 0); pen.fill(); pen.strokeStyle = gray(v * 0.8); pen.lineWidth = 1.2; pen.beginPath(); pen.moveTo(0, 0); pen.lineTo(l * 0.9, 0); pen.stroke(); pen.restore(); };
  const twig = (x0, y0, x1, y1, w) => { pen.strokeStyle = gray(0.45); pen.lineWidth = w; pen.lineCap = 'round'; pen.beginPath(); pen.moveTo(x0, y0); pen.lineTo(x1, y1); pen.stroke(); };
  // A bunch of leaves.
  part(0, 0, () => {
    for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI + 0.3; twig(256, 256, 256 + sin(a) * 170, 256 + sin(a + PI / 2) * 170, 4); }
    for (let i = 0; i < 230; i++) { const a = dice() * 2 * PI, r = Math.sqrt(dice()) * 195; leaf(256 + sin(a) * r, 256 + sin(a + PI / 2) * r, 34 + dice() * 24, 13 + dice() * 5, dice() * 2 * PI, 0.55 + 0.45 * dice()); }
  });
  // A branch with needles, from the left (at the trunk) to the right.
  part(1, 0, () => {
    const branch = (x, y, l, a, w) => {
      const ex = x + Math.cos(a) * l, ey = y + sin(a) * l; twig(x, y, ex, ey, w);
      for (let t = 0.04; t < 1; t += 5.5 / l) for (const e of [-1, 1]) { const px = x + (ex - x) * t, py = y + (ey - y) * t, b = a + e * (0.75 + dice() * 0.35), n = (26 + dice() * 14) * (1 - t * 0.45); pen.strokeStyle = gray(0.5 + 0.5 * dice()); pen.lineWidth = 3.6; pen.beginPath(); pen.moveTo(px, py); pen.lineTo(px + Math.cos(b) * n, py + sin(b) * n); pen.stroke(); }
    };
    branch(4, 256, 490, 0, 9);
    for (let i = 0; i < 8; i++) for (const e of [-1, 1]) branch(30 + i * 52, 256, (225 - i * 23) * (0.85 + 0.25 * dice()), e * (0.72 - i * 0.02), 5);
  });
  // A palm frond, from the left to the right.
  part(0, 1, () => {
    twig(0, 256, 505, 256, 8);
    for (let i = 0; i < 62; i++) for (const e of [-1, 1]) { const t = i / 62, l = 235 * sin(PI * min_(0.16 + t * 0.86, 1)) ** 0.6 * (0.88 + 0.2 * dice()); leaf(6 + t * 480, 256, max(l, 30), 7.5, e * (0.95 - 0.35 * t), 0.6 + 0.4 * dice()); }
  });
  // Grass, growing from the lower edge.
  part(1, 1, () => {
    for (let i = 0; i < 95; i++) { const x = 60 + dice() * 392, h = 200 + dice() * 290, bend = (dice() - 0.5) * 230, w = 5 + dice() * 5, v = 0.5 + 0.5 * dice(); pen.fillStyle = gray(v); pen.beginPath(); pen.moveTo(x - w, 512); pen.quadraticCurveTo(x - w * 0.5, 512 - h * 0.6, x + bend, 512 - h); pen.quadraticCurveTo(x + w * 0.9, 512 - h * 0.55, x + w, 512); pen.fill(); }
  });
  // A small white square in a corner for wood: its colour comes from the shape.
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, 24, 24);
  // Without colour the empty places would be black, and every leaf would get a dark edge.
  const px = pen.getImageData(0, 0, N, N).data, out = new Uint8Array(px.length);
  for (let i = 0; i < px.length; i += 4) { const v = px[i + 3] > 8 ? px[i] : 190; out[i] = out[i + 1] = out[i + 2] = v; out[i + 3] = px[i + 3]; }
  const t = new THREE.DataTexture(out, N, N);
  t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return t;
})();
function min_(a, b) { return a < b ? a : b; }
