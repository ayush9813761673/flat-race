// What the page and the server both need to know. A new map or car is added here first.
/** The maps, with the length of one lap in metres. */
export const MAPS = { winter: 3000, desert: 3400, coast: 3600, city: 3200, alps: 3400, gp: 3600 };
export const CARS = ['rally', 'coupe', 'muscle', 'super', 'hyper', 'electric', 'formula'];
export const LAPS = [1, 2, 3, 5];
/** The kinds of handling a race can have. Everybody in a room has the same. */
export const HANDLING = ['new', 'classic'];
/** What the host can pick for a race: 'usual' is how the map was made. */
export const WEATHERS = ['usual', 'clear', 'rain', 'fog', 'snow'];
export const TIMES = ['usual', 'day', 'sunset', 'night'];
