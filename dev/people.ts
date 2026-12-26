/**
 * The people of Dhaka.
 *   /dev/people.html?q=mid&cam=x,y,z&at=x,y,z            the city with its crowd (also &area=tsc&d=&a=&h=&ty= as in city.ts, &off=blocks,structures,crowd)
 *   &t=100 fixes world time, &run=0 stops it, &scare=x,z,t sets off a shot at t seconds after loading, &me=x,z puts the player there, &walk=vx,vz lets him walk
 *   ?stage=stand&clip=4 (or all) &look=office,sari       a line-up on a plain floor; ?stage=walk lets them walk past; &lod=0|1|2 is not needed: move the camera away
 * window.__stats has the cost of the frame, __people the crowd; __ready is true when it can be photographed.
 */
import * as THREE from 'three';
import { harness, num, params } from './harness';
import { preload } from '../src/assets';
import { AREAS, getMap } from '../shared/map';
import { Act, newPlace, placeAt, type Person } from '../shared/map/dhaka/people-path';
import { LAND_Y } from '../shared/map/dhaka/city';
import { BLOCK_ASSETS, createBlocks } from '../src/render/city/blocks';
import { CITY_ENV_ASSETS, createCityEnvironment } from '../src/render/city/env';
import { castOf } from '../src/render/city/people-cast';
import { createPeople, PEOPLE_ASSETS, type PeopleApi, type Stage } from '../src/render/city/people';
import { EXTRAS, type LookId } from '../src/render/city/people-rig';
import { applyLook, createLights } from '../src/render/look';
import { STRUCTURE_ASSETS, createStructures } from '../src/render/structures';

const G = globalThis as Record<string, unknown>, stage = params.get('stage'), off = new Set((params.get('off') ?? '').split(','));
const { q, renderer, scene, camera, loop } = harness({ lights: false, far: 900 });
let people: PeopleApi | null = null; const me = { x: 1e6, y: 0, z: 1e6 }; let now = num('t', 100), clock = 0, n = 0; const runs = num('run', 1), speed = num('speed', 1);
const report = () => { const s = G.__stats as Record<string, unknown> | undefined; if (s && people) Object.assign(s, { js: +people.stats.ms.toFixed(3), people: people.stats.active, near: people.stats.near, load: `${people.stats.load.mesh.toFixed(0)}+${people.stats.load.bake.toFixed(0)} ms` }); };

if (stage) {
  await preload(PEOPLE_ASSETS); applyLook(renderer, scene, q.viewDist); const { sun, hemi } = createLights(); scene.add(sun, hemi); sun.castShadow = q.shadows; sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = c.bottom = -14; c.right = c.top = 14; sun.shadow.normalBias = 0.03; if (params.has('sun')) { const [x, y, z] = params.get('sun')!.split(',').map(Number); sun.position.set(x, y, z).multiplyScalar(40); }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8d8578, roughness: 1 })); floor.receiveShadow = true; scene.add(floor);
  if (stage === 'walk') { const g = new THREE.GridHelper(40, 80, 0x333333, 0x666666); g.position.y = 0.002; scene.add(g); }
  const looks = (params.get('look')?.split(',') ?? Object.keys(EXTRAS)) as LookId[], per = num('per', 1), gap = num('gap', 0.95), list: Person[] = [], casts = new Map<number, ReturnType<typeof castOf>>(), clip = params.get('clip');
  looks.forEach((l, i) => { for (let k = 0; k < per; k++) {
    const id = i * 100 + k, x = (i - (looks.length - 1) / 2) * gap, z = -k * 1.1; let p!: Person;
    for (let seed = num('seed', 1) + k * 1000 + i * 37, found = 0; !found && seed < 1e6; seed++) for (const kind of ['one', 'child'] as const) { const t = { id, seed, kind, role: l === 'pupil' || l === 'schoolgirl' ? 1 : 0, mates: 1, company: seed, pace: params.has('old') ? -1 : 0, area: seed % 14, x, z, r: 9, out: Float32Array.of(x, 0, z), back: Float32Array.of(x, 0, z), n: 1, gap: 1, legs: [], period: 0, t0: 0, yaw: num('yaw', 0) * Math.PI / 180 } satisfies Person; const c = castOf(t); if (c.look === l) { p = t; casts.set(id, c); found = 1; break; } }
    const c = casts.get(id)!; if (params.has('ex')) c.mask = +params.get('ex')!; if (clip) { c.stand = +clip; c.free = false; c.walk = +clip; }
    if (stage === 'walk') { const W = 24, a = new Float32Array(75), b = new Float32Array(75); for (let j = 0; j < 25; j++) { a[j * 3] = b[j * 3] = x; a[j * 3 + 2] = b[j * 3 + 2] = z + 12 - j; } Object.assign(p, { out: a, back: b, n: 25, period: 60, legs: [{ t: 0, d: 30, s0: 0, s1: W, act: Act.Walk, turn: 0 }, { t: 30, d: 30, s0: W, s1: 0, act: Act.Walk, turn: 0 }] }); }
    list.push(p);
  } });
  const st: Stage = { paths: { prepare: () => true, clear: () => true, around: (_x, _z, _r, _ms, fn) => { if (fn) list.forEach(fn); return true; } }, cast: (p) => casts.get(p.id)! }; people = createPeople(scene, null, q, st); if (params.has('follow')) { const P = newPlace(), at = camera.position.clone(); G.__follow = () => { placeAt(list[0], now, P); camera.position.set(at.x + P.x, at.y, at.z + P.z); }; }
} else {
  await preload([...CITY_ENV_ASSETS, ...BLOCK_ASSETS, ...STRUCTURE_ASSETS, ...PEOPLE_ASSETS]); const map = getMap(), city = map.city!; camera.near = 0.1; camera.far = q.viewDist * 2.2; camera.updateProjectionMatrix();
  const spot = AREAS.find((a) => a.id === params.get('area')); if (spot) { const d = num('d', 40), a = (num('a', 45) * Math.PI) / 180, x = spot.x + num('dx', 0) + Math.cos(a) * d, z = spot.z + num('dz', 0) + Math.sin(a) * d; camera.position.set(x, LAND_Y + num('h', 1.7), z); camera.lookAt(spot.x + num('dx', 0), LAND_Y + num('ty', 1.5), spot.z + num('dz', 0)); }
  const env = createCityEnvironment(scene, renderer, map, q), blocks = off.has('blocks') ? null : createBlocks(scene, city, q), st = off.has('structures') ? null : createStructures(scene, map, q), focus = new THREE.Vector3(); if (!off.has('crowd')) people = createPeople(scene, map, q); G.__map = map;
  G.__env = (dt: number) => { camera.getWorldDirection(focus).multiplyScalar(6).add(camera.position); focus.y = map.col.ground(focus.x, focus.z, focus.y + 1); env.update(dt, focus, camera); blocks?.update(camera.position); st?.update(camera.position); };
}
if (params.has('me')) { const [x, z] = params.get('me')!.split(',').map(Number); Object.assign(me, { x, y: LAND_Y, z }); }
const [wx, wz] = (params.get('walk') ?? '0,0').split(',').map(Number), shot = params.get('scare')?.split(',').map(Number); let fired = false; const ahead = new THREE.Vector3();
if (params.has('me') && params.has('showme')) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.2, 4, 10), new THREE.MeshStandardMaterial({ color: 0xff5a2a })); m.castShadow = true; scene.add(m); G.__me = m; }
const step = (dt: number) => { (G.__env as ((dt: number) => void) | undefined)?.(dt); now += dt * runs * speed; clock += dt; me.x += wx * dt; me.z += wz * dt; (G.__me as THREE.Mesh | undefined)?.position.set(me.x, me.y + 0.9, me.z); if (!params.has('me')) { camera.getWorldDirection(ahead); me.x = camera.position.x + ahead.x * 4; me.z = camera.position.z + ahead.z * 4; me.y = -99; } if (shot && !fired && clock > (shot[2] ?? 1)) { fired = true; people?.scare(shot[0], LAND_Y, shot[1]); } (G.__follow as (() => void) | undefined)?.(); people?.update(dt * speed, now, camera.position, me); };
loop((dt) => { if (!G.__hold) step(dt); report(); if (++n > 20 && (!people || people.stats.ready) && n > 60) G.__ready = true; });
Object.assign(G, { __dbg: { renderer, scene, camera, THREE }, __people: people, __player: me, __step: step, __now: () => now });
