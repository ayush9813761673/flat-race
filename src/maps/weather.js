// Weather and time of day: they turn a map into another version of itself. No three.js, no page.
import { TIMES, WEATHERS } from '../../shared/catalog.js';
import { weather } from '../physics/surface.js';

export const WEATHER_NAMES = { usual: 'Usual', clear: 'Clear', rain: 'Rain', fog: 'Fog', snow: 'Snow' };
export const TIME_NAMES = { usual: 'Usual', day: 'Day', sunset: 'Sunset', night: 'Night' };

// How the sky looks at a time of day. `gray` is the same time under clouds: rain, fog and snow use it.
const SKIES = {
  day: {
    open: { photo: 'kloofendal_48d_partly_cloudy_puresky', up: 38, lamp: '#fff3de', power: 4.5, view: 0.55, light: 0.36, near: [1, 0.97, 0.9], haze: 0.0002, paint: [[0.62, 0.74, 0.86], [0.95, 0.9, 0.8], [0.1, 0.3, 0.7]], fog: 0.05 },
    gray: { photo: 'kloofendal_overcast_puresky', up: 42, lamp: '#dfe8f2', power: 1.1, view: 0.4, light: 0.42, near: [1, 1, 1], haze: 0.0016, paint: [[0.42, 0.46, 0.5], [0.46, 0.49, 0.52], [0.34, 0.38, 0.43]], fog: 0.12 },
  },
  sunset: {
    open: { photo: 'belfast_sunset_puresky', up: 11, lamp: '#ff9f55', power: 6.6, view: 0.28, light: 0.24, near: [1, 0.8, 0.58], haze: 0.0004, paint: [[0.36, 0.44, 0.58], [1, 0.62, 0.36], [0.07, 0.17, 0.38]], fog: 0.16 },
    gray: { photo: 'kloofendal_overcast_puresky', up: 20, lamp: '#ffbf90', power: 1.4, view: 0.32, light: 0.34, near: [1.25, 0.96, 0.78], haze: 0.0018, paint: [[0.25, 0.25, 0.3], [0.42, 0.3, 0.24], [0.16, 0.18, 0.24]], fog: 0.2 },
  },
  night: {
    open: { photo: 'qwantani_night_puresky', up: 38, lamp: '#9db8ff', power: 1.0, view: 0.06, light: 0.14, near: [1, 1, 1], haze: 0.0006, paint: [[0.045, 0.05, 0.1], [0.08, 0.06, 0.12], [0.006, 0.01, 0.03]], fog: 0.4 },
    gray: { photo: null, up: 40, lamp: '#9db8ff', power: 0.55, view: 0.05, light: 0.9, near: [1, 1, 1], haze: 0.002, paint: [[0.06, 0.07, 0.105], [0.07, 0.078, 0.11], [0.035, 0.043, 0.07]], fog: 0.6 },
  },
};
const usual = (m) => m.night ? 'night' : m.sky.up < 16 ? 'sunset' : 'day';

/** This map in that weather and at that time. 'usual' leaves it as it was drawn. */
export function dressed(m, sort = 'usual', time = 'usual') {
  if (!WEATHERS.includes(sort)) sort = 'usual';
  if (!TIMES.includes(time)) time = 'usual';
  const look = `${sort}:${time}`;
  if (look === 'usual:usual') return { ...m, look, fall: null, cover: 0 };
  const at = time === 'usual' ? usual(m) : time, gray = ['rain', 'fog', 'snow'].includes(sort), night = at === 'night';
  const sky = gray || time !== 'usual' ? { ...m.sky, ...SKIES[at][gray ? 'gray' : 'open'] } : { ...m.sky };
  if (sort === 'fog') Object.assign(sky, { haze: night ? 0.011 : 0.014, fog: 1.1 });
  if (sort === 'rain') sky.haze *= 1.5;
  if (sort === 'snow') sky.haze *= 2;
  return {
    ...m, look, sky, night, fall: sort === 'rain' || sort === 'snow' ? sort : null,
    wet: sort === 'rain' || !!m.wet && sort !== 'snow', cover: sort === 'snow' && !m.snow ? 0.8 : 0,
    grip: m.grip * (sort === 'rain' && !m.wet ? 0.8 : sort === 'snow' && !m.snow ? 0.66 : 1),
    neon: night ? Math.max(m.neon, 1.5) : gray || at === 'sunset' ? Math.max(Math.min(m.neon, 1.1), 0.8) : Math.min(m.neon, 0.3),
    beams: night ? 1 : gray ? 0.8 : at === 'sunset' ? Math.max(m.beams, 0.4) : Math.min(m.beams, 0.1),
  };
}
/** Tells the tires what falls from the sky. */
export function setWeather(m) {
  weather.wet = m.fall === 'rain' ? 1 : 0;
  weather.snowy = m.cover;
}
