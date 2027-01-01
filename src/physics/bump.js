// Cars that touch.
import { abs, sign, mix } from '../util/math.js';
import { apart } from '../maps/course.js';
import { racers } from '../cars/cars.js';
import { mine } from '../net/cars.js';
import { note } from './dents.js';

/** Cars push each other apart, along the side where they overlap least. */
export function bump() {
  const all = racers(), hold = all.map((c) => mine(c) ? null : [c.d, c.s, c.u]);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], ds = apart(b.s, a.s), dd = b.d - a.d, os = 4.4 - abs(ds), od = 1.95 - abs(dd);
    if (os <= 0 || od <= 0) continue;
    const v = abs(a.u - b.u), front = ds > 0 ? a : b, back = ds > 0 ? b : a;
    if (od >= os) { note(front, 0, 0.5, -2.1, 0, 0, 1, v, 0); note(back, 0, 0.5, 2.1, 0, 0, -1, v, 0); } else if (v > 4) { const e = sign(dd) || 1; note(a, e * 0.9, 0.5, -ds / 2, -e, 0, 0, 1, v); note(b, -e * 0.9, 0.5, ds / 2, e, 0, 0, 1, v); }
    if (od < os) { const m = (sign(dd) || 1) * od / 2; a.d -= m; b.d += m; }
    else {
      const m = (sign(ds) || 1) * os / 2, v = (a.u + b.u) / 2;
      a.s -= m; b.s += m;
      if ((a.u - b.u) * ds > 0) { a.u = mix(a.u, v, 0.8); b.u = mix(b.u, v, 0.8); }
    }
  }
  hold.forEach((h, i) => { if (h) [all[i].d, all[i].s, all[i].u] = h; });   // friends move their own cars
}
