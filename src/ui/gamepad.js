// Gamepads: left stick steers, triggers are the pedals, and the pad shakes with the car.
import { abs, clamp, sign } from '../util/math.js';
import { settings } from '../state.js';

export const pad = { on: false, gas: 0, brake: 0, hand: 0, steer: 0, look: false, nitro: false, horn: false, asks: {} };
const NAMES = { 0: 'hand', 1: 'up', 2: 'down', 3: 'view', 4: 'down', 5: 'up', 8: 'view', 9: 'menu', 11: 'look' };
let was = [];
/** Reads the pad once for every picture. `asks` are buttons that were just pressed. */
export function readPad() {
  const p = [...navigator.getGamepads?.() ?? []].find((g) => g?.connected && g.mapping === 'standard');
  pad.asks = {};
  if (!p) { if (pad.on) Object.assign(pad, { on: false, gas: 0, brake: 0, hand: 0, steer: 0, look: false, nitro: false, horn: false }); return; }
  const down = p.buttons.map((b) => b.pressed), x = p.axes[0], dead = 0.09, to = clamp((abs(x) - dead) / (1 - dead), 0, 1);
  if (!pad.on && (down.includes(true) || to)) pad.on = true;
  down.forEach((v, i) => { if (v && !was[i] && NAMES[i]) pad.asks[NAMES[i]] = true; });
  if (down[0] && !was[0]) pad.asks.go = true;
  was = down;
  pad.steer = sign(x) * to ** 1.5;                        // fine near the middle
  pad.gas = p.buttons[7]?.value ?? 0; pad.brake = p.buttons[6]?.value ?? 0; pad.hand = +down[0];
  pad.look = !!down[11]; pad.horn = !!down[10]; pad.nitro = !!down[settings.gears === 'manual' ? 12 : 1];       // B, or up on the cross when B changes gears
  pad.device = p;
}
let quiet = 0;
/** Shakes the pad: `deep` for bumps and hits, `fine` for sliding tires, from 0 to 1. */
export function rumble(deep, fine) {
  const now = performance.now();
  if (!pad.on || settings.rumble === false || now < quiet || deep < 0.03 && fine < 0.03) return;
  quiet = now + 80;
  pad.device.vibrationActuator?.playEffect?.('dual-rumble', { duration: 110, strongMagnitude: clamp(deep, 0, 1), weakMagnitude: clamp(fine, 0, 1) }).catch(() => {});
}
