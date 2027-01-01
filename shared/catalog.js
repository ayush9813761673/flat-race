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
