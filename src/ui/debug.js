// The numbers of your car for tuning: F3 or the key below Escape. Load, slip angle and slip ratio of every wheel, gear and rpm.
import { me } from '../cars/cars.js';
import { settings } from '../state.js';
import { SURFACES } from '../physics/surface.js';

let box = null;
const KEYS = ['F3', 'Backquote'];
addEventListener('keydown', (e) => {
  if (!KEYS.includes(e.code) || e.repeat || e.target instanceof HTMLInputElement) return;
  e.preventDefault();
  if (box) { box.remove(); box = null; return; }
  box = document.createElement('pre'); box.id = 'debug'; document.body.append(box);
});
const pad = (v, n, w) => v.toFixed(n).padStart(w);
export function showDebug() {
  if (!box) return;
  const b = me.sim;
  if (!b) { box.textContent = 'The classic handling has no wheels to show,\nor the race has not begun.'; return; }
  const name = (w) => Object.entries(SURFACES).find(([, v]) => v === w.surface)?.[0] ?? '';
  box.textContent = [`gear ${b.gear < 0 ? 'R' : b.gear}  ${Math.round(b.rpm)} rpm  ${settings.gears}   ${pad(b.speed * 3.6, 0, 3)} km/h`,
    `sideways ${pad(b.w, 1, 5)} m/s   turning ${pad(b.yawRate, 2, 5)} rad/s   air ${pad(b.air, 1, 3)} s`,
    'wheel   load N   angle °   ratio   use   spring mm   ground',
    ...b.wheels.map((w, i) => `${['fl', 'fr', 'rl', 'rr'][i]}    ${pad(w.load, 0, 7)}   ${pad(w.slipAngle * 57.3, 1, 6)}  ${pad(w.ratio, 2, 6)} ${pad(w.slip, 2, 5)}   ${pad(w.travel * 1000, 0, 6)}      ${name(w)}`)].join('\n');
}
