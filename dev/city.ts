/**
 * The city without the game: /dev/city.html?q=low|mid|high & cam=x,y,z & at=x,y,z   or   & area=tsc & a=45 (degrees) & d=40 & h=1.7 & ty=4
 * & clock=40 makes the time booths call, & hand=<booth id> shows one at work.
 * or & lm=<landmark id> & a= & d= & h= & ty=. Switch parts off with &off=env,blocks,structures, the haze with &nofog. &man=x,z puts a 1.78 m capsule. window.__stats has the cost, window.__ready is true when drawn.
 */
import * as THREE from 'three';
import { harness, num, params } from './harness';
import '../src/ui/ui.css'; // the letters of the game
import { preload } from '../src/assets';
import { AREAS, getMap } from '../shared/map';
import { LAND_Y, LANDMARKS } from '../shared/map/dhaka/city';
import { BLOCK_ASSETS, createBlocks } from '../src/render/city/blocks';
import { CITY_ENV_ASSETS, createCityEnvironment } from '../src/render/city/env';
import { createBooths } from '../src/render/booths';
import { STRUCTURE_ASSETS, createStructures } from '../src/render/structures';

const off = new Set((params.get('off') ?? '').split(','));
const { q, renderer, scene, camera, loop } = harness({ lights: false, far: 900 });
await preload([...CITY_ENV_ASSETS, ...BLOCK_ASSETS, ...STRUCTURE_ASSETS]);
const t0 = performance.now(), map = getMap(), t1 = performance.now(), city = map.city!;
camera.near = 0.1; camera.far = num('far', q.viewDist * 2.2); camera.updateProjectionMatrix();
const spot = AREAS.find((a) => a.id === params.get('area')) ?? LANDMARKS.find((l) => l.id === params.get('lm'));
if (spot) { const d = num('d', 40), a = (num('a', 45) * Math.PI) / 180, x = spot.x + Math.cos(a) * d, z = spot.z + Math.sin(a) * d; camera.position.set(x, LAND_Y + num('h', 1.7), z); camera.lookAt(spot.x, LAND_Y + num('ty', 4), spot.z); }
const env = off.has('env') ? null : createCityEnvironment(scene, renderer, map, q);
if (!env) scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 2.4));
const blocks = off.has('blocks') ? null : createBlocks(scene, city, q);
const st = off.has('structures') || !map.parts.length ? null : createStructures(scene, map, q);
if (params.has('man')) for (const s of params.get('man')!.split(';')) { const [x, z, y] = s.split(',').map(Number); const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.22, 4, 10), new THREE.MeshStandardMaterial({ color: 0xff5a2a })); m.position.set(x, (y ?? map.col.ground(x, z, LAND_Y + 1)) + 0.89, z); m.castShadow = true; scene.add(m); }
if (params.has('nofog')) scene.fog = null;
const booths = createBooths(scene, city.booths, q), clockS = num('clock', 300), handOn = num('hand', 0);
const focus = new THREE.Vector3(); let n = 0;
console.log(`city data ${(t1 - t0).toFixed(0)} ms, meshes ${(performance.now() - t1).toFixed(0)} ms, blocks ${city.blocks.length}, parts ${map.parts.length}, solids ${map.col.list.length}, trees ${map.veg.length}, loot ${map.loot.length}`);
loop((dt) => { camera.getWorldDirection(focus).multiplyScalar(6).add(camera.position); focus.y = map.col.ground(focus.x, focus.z, focus.y + 1); env?.update(dt, focus, camera); blocks?.update(camera.position); booths.update(dt, camera.position, clockS, new Map(), handOn, 0.6); st?.update(camera.position); if (++n === 12) (globalThis as Record<string, unknown>).__ready = true; });
(globalThis as Record<string, unknown>).__dbg = { renderer, scene, camera, THREE, map };
