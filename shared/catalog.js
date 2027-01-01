// What the page and the server both need to know. A new map or car is added here first.
/** The maps, with the length of one lap in metres. */
export const MAPS = { winter: 3000, desert: 3400, coast: 3600, city: 3200, alps: 3400, gp: 3600, himal: 5200, park: 1700, ring: 4206, street: 4148, hill: 3392, forest: 4101 };
/** These four are roads through one piece of land, the festival. One can leave them, and drive freely there. */
export const OPEN = ['ring', 'street', 'hill', 'forest'];
/** Maps that go from one place to another: where the finish is. The rest of the round is the way back. */
export const FINISH = { himal: 4800 };
export const CARS = ['rally', 'coupe', 'muscle', 'tanuki', 'ashdown', 'kaido', 'heckmann', 'sternberg', 'super', 'hyper', 'vespera', 'zefiro', 'colosse', 'merlin', 'electric', 'formula'];
export const LAPS = [1, 2, 3, 5];
/** The kinds of handling a race can have. Everybody in a room has the same. */
export const HANDLING = ['new', 'classic'];
/** What the host can pick for a race: 'usual' is how the map was made. */
export const WEATHERS = ['usual', 'clear', 'rain', 'fog', 'snow'];
export const TIMES = ['usual', 'day', 'sunset', 'night'];
/** Kinds of race. A room can play the ones in ROOM_MODES. ENDLESS ones do not count laps. */
export const MODES = ['race', 'roam', 'cup', 'time', 'knockout', 'drift', 'rush', 'career'];
export const ROOM_MODES = ['race', 'roam', 'knockout', 'drift', 'rush'];
export const ENDLESS = ['roam', 'knockout', 'rush'];
/** How a player's car can look: paint and stripes in any colour, one of nine patterns (0 is none), rims, and a wing. */
export const PATTERNS = 9, RIMS = ['silver', 'black', 'copper', 'white', 'red', 'gold', 'blue'], WINGS = ['none', 'lip', 'track', 'double'];
const COLOR = /^#[0-9a-f]{6}$/;
/** Keeps what is right in a look and drops the rest. null: as the car was made. */
export function cleanLook(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, color = (v) => typeof v === 'string' && COLOR.test(v) ? v : null;
  const look = { paint: color(r.paint), pattern: Number.isInteger(r.pattern) && r.pattern >= 0 && r.pattern < PATTERNS ? r.pattern : null, band: color(r.band), rims: RIMS.includes(r.rims) ? r.rims : null, wing: WINGS.includes(r.wing) ? r.wing : null };
  return Object.values(look).some((v) => v !== null) ? look : null;
}
/** A line of chat: one line, no control characters, at most CHAT letters. */
export const CHAT = 120;
export const cleanChat = (v) => typeof v === 'string' ? [...v.replace(/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, CHAT).join('') : '';
