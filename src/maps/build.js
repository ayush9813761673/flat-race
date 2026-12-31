// Clears the old map and builds a new one.
import * as THREE from 'three';
import { setCourse, M } from './course.js';
import { scene } from '../render/renderer.js';
import { paintSky } from '../render/sky.js';
import { marks } from '../render/marks.js';
import { dressGround } from '../render/groundShader.js';
import { buildGround } from '../render/groundStrip.js';
import { buildOpenGround } from '../render/openGround.js';
import { buildLake } from '../render/lake.js';
import { neonPower, seaTime } from '../render/propMaterials.js';
import { props, furnish, gate } from './scenery.js';
import { raiseMountains } from '../render/horizon.js';
import { setWeather } from './weather.js';
import { beamPass } from '../render/passes.js';

export let world = new THREE.Group(), snow = null, lake = null;
/** Clears the old map and builds a new one. */
export function buildMap(m) {
  scene.remove(world);
  snow?.free?.();
  world.traverse((o) => { if (o.isInstancedMesh) { o.dispose(); } else if (o.isMesh) { o.geometry.dispose(); for (const x of [o.material].flat()) if (x.map) { x.map.dispose(); x.dispose(); } } });
  props.length = 0;
  setCourse(m);
  setWeather(m);
  scene.add(world = new THREE.Group());
  world.add(snow = M.open ? buildOpenGround() : buildGround());
  lake = m.lake ? buildLake() : null;
  if (lake) world.add(lake);
  furnish();
  if (M.finish) { gate('START'); gate('FINISH', M.finish); } else gate('START  ·  FINISH');
  raiseMountains();
  dressGround();
  paintSky();
  marks.wipe = true; marks.todo.length = 0;
  neonPower.value = M.neon; seaTime.value = 0;
  beamPass.fit();
}
