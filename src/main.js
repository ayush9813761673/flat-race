// Starts the game and keeps it running.
import * as THREE from 'three';
import { max, clamp } from './util/math.js';
import { $ } from './env.js';
import { mapOf, MAPS } from './maps/data.js';
import { icy, ground, lines, road, M } from './maps/course.js';
import { CARS } from './cars/specs.js';
import { picked, online, race, auto, cam, setAuto, settings, sky_ } from './state.js';
import { dressed } from './maps/weather.js';
import { place } from './maps/place.js';
import { renderer, chip, scene, camera, light } from './render/renderer.js';
import { skies } from './render/sky.js';
import { buildMap, snow } from './maps/build.js';
import { landAt } from './maps/land.js';
import { toGrid, cars, me } from './cars/cars.js';
import { playSound } from './audio/sound.js';
import { playMusic } from './audio/music.js';
import { nextView } from './render/camera.js';
import { draw, warmUp, pic, shadePass, beamPass, join, grade } from './render/passes.js';
import { touch, horn, readButtons, pedal, shakePad } from './ui/input.js';
import { readMouse } from './ui/mouse.js';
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
import { openTitle } from './ui/feel.js';
import { measuring, countPicture } from './ui/stats.js';
import { photo, photoCamera } from './modes/photo.js';
import * as modes from './modes/index.js';
import { career } from './modes/career.js';
import { tuned } from './modes/garage.js';
import { places } from './modes/roam.js';
import { play, replay } from './modes/replay.js';
import { setUpEffects, WORDS, setWord, keepPace, pace, quality } from './ui/effects.js';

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
warmUp();
openTitle();
let paused = false, last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = clamp((now - last) / 1000, 0, 0.25);
  last = now;
  if (paused) return;
  if (measuring) countPicture(dt); else keepPace(dt, race.state === 'ready' || race.state === 'done');
  readButtons(); readMouse(dt); me.horn = horn();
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
  quality, pace, chip, warmUp, draw, landAt, places, lines, detail: (p) => snow.detail(p),
  /** Free drive: puts your car somewhere on the map. */
  put(x, z, yaw) { Object.assign(me, { d: x, s: -z, psi: yaw, u: 0, w: 0, sim: null, truth: null, trail: null, on: null }); cam.jump = true; },
  run(seconds) { for (let t = 0; t < seconds - 1e-6; t += 1 / 60) advance(1 / 60); show(); draw(); },
};
