/**
 * The metro with running trains: /dev/metro.html?q=mid & cam=x,y,z & at=x,y,z & t=<world seconds, stands still> & speed=1 (runs). Same switches as city.html: &off=env,blocks,structures &nofog.
 * window.__stats has the cost of the whole picture; the console says how many triangles one car has.
 */
import * as THREE from 'three';
import { harness, num, params } from './harness';
import { preload } from '../src/assets';
import { getMap } from '../shared/map';
import { BLOCK_ASSETS, createBlocks } from '../src/render/city/blocks';
import { CITY_ENV_ASSETS, createCityEnvironment } from '../src/render/city/env';
import { STRUCTURE_ASSETS, createStructures } from '../src/render/structures';
import { createTrain } from '../src/render/city/train';
const off = new Set((params.get('off') ?? '').split(',')), { q, renderer, scene, camera, loop } = harness({ lights: false, far: 900 });
await preload([...CITY_ENV_ASSETS, ...BLOCK_ASSETS, ...STRUCTURE_ASSETS]);
const map = getMap(), city = map.city!; camera.near = 0.1; camera.far = q.viewDist * 2.2; camera.updateProjectionMatrix();
const env = off.has('env') ? null : createCityEnvironment(scene, renderer, map, q); if (!env) scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 2.4));
const blocks = off.has('blocks') ? null : createBlocks(scene, city, q), st = off.has('structures') ? null : createStructures(scene, map, q), train = createTrain(scene, city, q);
if (params.has('nofog')) scene.fog = null;
const focus = new THREE.Vector3(), speed = num('speed', 0); let n = 0, now = num('t', 0);
const cost: Record<string, number> = {}; scene.traverse((o) => { if (o.name.startsWith('train-')) cost[o.name] = (o as THREE.InstancedMesh).geometry.index!.count / 3; }); console.warn('triangles per car', JSON.stringify(cost));
loop((dt) => { now += dt * speed; camera.getWorldDirection(focus).multiplyScalar(6).add(camera.position); focus.y = map.col.ground(focus.x, focus.z, focus.y + 1); env?.update(dt, focus, camera); blocks?.update(camera.position); st?.update(camera.position); train.update(now, camera.position); if (++n === 90) { (globalThis as Record<string, unknown>).__ready = true; console.warn('train', JSON.stringify(scene.children.filter((o) => o.name.startsWith('train-') && o.visible).map((o) => [o.name, (o as THREE.InstancedMesh).count])), JSON.stringify(train.near)); } });
(globalThis as Record<string, unknown>).__dbg = { renderer, scene, camera, THREE, map, train };
