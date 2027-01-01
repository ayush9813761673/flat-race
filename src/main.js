// Starts the game and keeps it running.
import * as THREE from 'three';
import { max, clamp, sqrt } from './util/math.js';
import { $ } from './env.js';
import { mapOf, MAPS } from './maps/data.js';
import { icy, ground, lines, road, M } from './maps/course.js';
import { CARS } from './cars/specs.js';
import { picked, online, race, auto, cam, setAuto, settings, sky_ } from './state.js';
import { dressed } from './maps/weather.js';
import { place } from './maps/place.js';
import { sharp, setSharp, renderer, scene, camera, light } from './render/renderer.js';
import { skies } from './render/sky.js';
import { buildMap, snow } from './maps/build.js';
import { landAt } from './maps/land.js';
import { reach } from './maps/plants.js';
import { toGrid, cars, me } from './cars/cars.js';
import { playSound } from './audio/sound.js';
import { playMusic } from './audio/music.js';
import { nextView } from './render/camera.js';
import { draw, pic, shadePass, beamPass, join, grade } from './render/passes.js';
import { touch, horn, readButtons, pedal, shakePad } from './ui/input.js';
import './ui/settings.js';
import './ui/looks.js';
import './modes/clip.js';
import { lineUp, start, setMap } from './race/rules.js';
import { advance } from './race/advance.js';
import { moveTo } from './physics/world.js';
import { view, HOME } from './ui/card.js';
import { findServer } from './net/room.js';
import { pick, showPick } from './ui/menu.js';
import { drawPlan, show } from './ui/hud.js';
import { measuring, countPicture } from './ui/stats.js';
import { photo, photoCamera } from './modes/photo.js';
import * as modes from './modes/index.js';
import { career } from './modes/career.js';
import { tuned } from './modes/garage.js';
import { places } from './modes/roam.js';
import { play, replay } from './modes/replay.js';
import { setUpEffects, WORDS, setWord, quality } from './ui/effects.js';

buildMap(dressed(mapOf(picked.map), ...sky_()));
lineUp();
toGrid();
drawPlan();
setUpEffects();
findServer();

advance(0);
view('home', HOME);

$('go').disabled = false;
showPick();
let paused = false, last = performance.now(), slow = 0, seen = 0, late = 0, pauses = 0;
/** When pictures come slower than about 45 a second: first fewer points, then the two dearest steps go off, one at a time. */
function keepUp(dt) {
  if (dt >= 0.12) { if (++pauses < 4) return; } else pauses = 0;       // one is a pause, several in a row are a slow picture
  slow += dt;
  if (++seen < 60 && slow < 1.2) return;     // very slow: do not wait for 60 pictures
  const each = slow / seen, behind = each > 0.022;
  slow = seen = 0;
  if (!behind) late = 0;
  else if (settings.quality === 'ultra') return;      // asked for everything
  else if (sharp > 0.9 && reach.near > 40) { reach.near *= 0.6; reach.grass *= 0.6; setSharp(max(0.9, sharp * clamp(sqrt(0.017 / each), 0.55, 0.9))); }
  else if (sharp > 0.6) { setSharp(max(0.6, sharp * clamp(sqrt(0.017 / each), 0.6, 0.9))); }
  else if (++late % 2 === 0) { const w = ['Volumetric light', 'Ambient occlusion', 'Planar reflection', 'Motion blur'].map((n) => WORDS.find((x) => x.name === n)).find((x) => x.on && !x.picked); if (w) setWord(w, false); }
}
renderer.setAnimationLoop((now) => {
  const dt = clamp((now - last) / 1000, 0, 0.25);
  last = now;
  if (paused) return;
  if (measuring) countPicture(dt); else keepUp(dt);
  readButtons(); me.horn = horn();
  if (photo.on) { photoCamera(); draw(); return; }
  advance(dt);
  if (online.room && race.state === 'go') race.clock = max(race.clock, (now - race.zero) / 1000);   // everyone shares real time
  show();
  playSound(dt, pedal());
  playMusic();
  shakePad();
  draw();
});
if (auto && picked.mode !== 'career') start();

/** For tests and pictures, from the console: game.pause(), game.run(10) drives ten seconds and draws. */
window.game = {
  modes, photo, replay, play, tuned, get career() { return career; },
  THREE, scene, camera, renderer, cars, skies, light, icy, passes: { pic, shadePass, beamPass, join, grade }, get me() { return me; }, online, race, WORDS, setWord, start, ground, place, road, MAPS, CARS, WORDS_: WORDS, cam, picked, settings, setMap, lineUp, toGrid, get M() { return M; }, touch, view, pick, nextView,
  auto(on = true) { setAuto(on); },
  jump(by) { for (const c of cars) moveTo(c, c.s + by); },
  pause(on = true) { paused = on; },
  drive(seconds) { for (let t = 0; t < seconds - 1e-6; t += 1 / 60) advance(1 / 60); },
  draw, landAt, places, lines, detail: (p) => snow.detail(p),
  /** Free drive: puts your car somewhere on the map. */
  put(x, z, yaw) { Object.assign(me, { d: x, s: -z, psi: yaw, u: 0, w: 0, sim: null, truth: null, trail: null, on: null }); cam.jump = true; },
  run(seconds) { for (let t = 0; t < seconds - 1e-6; t += 1 / 60) advance(1 / 60); show(); draw(); },
};
