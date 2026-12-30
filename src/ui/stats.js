// ?stats shows how fast the pictures come. The game then keeps its quality as it is, so two runs can be compared.
import { asked } from '../env.js';
import { renderer, sharp } from '../render/renderer.js';

export const measuring = asked.has('stats');
const times = [];
let box = null, until = 0;
/** Call it once for every picture with the time since the last one, in seconds. */
export function countPicture(dt) {
  if (!measuring) return;
  if (dt > 0 && dt < 0.2) times.push(dt);
  if (times.length > 600) times.shift();
  if ((until -= dt) > 0 || !times.length) return;
  until = 0.5;
  if (!box) { box = document.createElement('div'); box.id = 'stats'; box.className = 'num'; document.body.append(box); }
  const last = times.slice(-120), mean = last.reduce((a, b) => a + b) / last.length, slowest = [...times].sort((a, b) => b - a).slice(0, Math.ceil(times.length / 100)), low = slowest.reduce((a, b) => a + b) / slowest.length;
  box.textContent = `${Math.round(1 / mean)} FPS   worst 1%: ${Math.round(1 / low)}   ${renderer.domElement.width} x ${renderer.domElement.height} (${sharp.toFixed(2)})`;
}
