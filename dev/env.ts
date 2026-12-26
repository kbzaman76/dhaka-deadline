/** Environment viewer: ?cam=x,y,z&at=x,y,z&q=mid. y prefixed with ~ is metres above ground (cam=10,~1.7,4). &people=x,z;x,z adds scale figures. */
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { harness, num, params } from './harness';
import { preload } from '../src/assets';
import { createEnvironment, ENV_ASSETS } from '../src/render/environment';
import { getMap } from '../shared/map';

const { THREE, q, renderer, scene, camera } = harness({ lights: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, q.maxDpr));
renderer.setSize(innerWidth, innerHeight);
const t0 = performance.now();
await preload(ENV_ASSETS);
const t1 = performance.now(), map = getMap(), t2 = performance.now(), env = createEnvironment(scene, renderer, map, q), t3 = performance.now();
let structs: { update(p: import('three').Vector3): void } | null = null;
if (params.has('st')) { const m = await import('../src/render/structures') as Record<string, unknown>; const list = Object.entries(m).find(([k]) => k.endsWith('_ASSETS'))?.[1] as string[] | undefined; if (list) await preload(list); structs = (m.createStructures as (s: typeof scene, mm: typeof map, qq: typeof q) => typeof structs)(scene, map, q); }
const pt = (k: string, d: string) => { const [x, y, z] = (params.get(k) ?? d).split(','); return new THREE.Vector3(+x, y.startsWith('~') ? Math.max(0, map.terrain.height(+x, +z)) + +y.slice(1) : +y, +z); };
camera.fov = num('fov', 60); camera.near = 0.1; camera.far = q.viewDist; camera.updateProjectionMatrix();
camera.position.copy(pt('cam', '-20,~1.9,70')); camera.lookAt(pt('at', '0,~1.5,40'));
const parts: BufferGeometry[] = [];
{ // plain figure, 1.78 m, for scale and readability: one draw each, so the counters stay honest
  const add = (g: BufferGeometry, col: number, x: number, y: number) => { const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.translate(x, y, 0); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); };
  const cloth = 0x5b5a4c, skin = 0x9a6a48, leg = 0x4d3f30;
  add(new THREE.CapsuleGeometry(0.2, 0.36, 4, 10), cloth, 0, 1.18); add(new THREE.SphereGeometry(0.115, 12, 10), skin, 0, 1.66);
  for (const s of [-1, 1]) { add(new THREE.CapsuleGeometry(0.085, 0.68, 4, 8), leg, s * 0.11, 0.43); add(new THREE.CapsuleGeometry(0.055, 0.5, 4, 8), cloth, s * 0.28, 1.14); }
}
const body = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true })); body.castShadow = body.receiveShadow = true; body.name = 'figure';
const people = (params.get('people') ?? '').split(';').filter(Boolean).map((s) => s.split(',').map(Number));
if (!people.length) { const d = new THREE.Vector3(); camera.getWorldDirection(d); d.y = 0; d.normalize(); people.push([camera.position.x + d.x * 5 + d.z * -0.9, camera.position.z + d.z * 5 + d.x * 0.9]); for (const [k, s] of [[25, 3], [60, -6], [150, 9]]) people.push([camera.position.x + d.x * k - d.z * s, camera.position.z + d.z * k + d.x * s]); }
for (const [x, z] of people) { const b = body.clone(); b.position.set(x, map.col.ground(x, z, 200), z); b.rotation.y = x; scene.add(b); }
const focus = camera.position.clone(); if (focus.y - map.terrain.height(focus.x, focus.z) < 12) { const d = new THREE.Vector3(); camera.getWorldDirection(d); focus.addScaledVector(d, 4); }
let last = performance.now(), frames = 0, acc = 0;
const step = (dt: number) => { env.update(dt, focus, camera); structs?.update(camera.position); renderer.render(scene, camera); };
// calls and tris include the shadow pass
const stats = (fps: number) => ({ q: q.name, fps, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, load: Math.round(t1 - t0), map: Math.round(t2 - t1), create: Math.round(t3 - t2), veg: map.veg.length });
step(num('t', 3));
renderer.setAnimationLoop(() => {
  const n = performance.now(), dt = Math.min(0.05, (n - last) / 1000); last = n; frames++; acc += (dt || 0.001);
  step(params.has('spin') ? (camera.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), dt * 0.6), dt) : dt);
  if (acc > 0.5) { (globalThis as Record<string, unknown>).__stats = stats(Math.round(frames / acc)); frames = 0; acc = 0; }
});
/** Uncapped frame time in ms, GPU included. */
(globalThis as Record<string, unknown>).bench = (n = 120) => { const gl = renderer.getContext(), px = new Uint8Array(4), up = new THREE.Vector3(0, 1, 0); const a = performance.now(); for (let i = 0; i < n; i++) { camera.rotateOnWorldAxis(up, 0.02); step(0.016); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return +((performance.now() - a) / n).toFixed(2); };
Object.assign(globalThis, { env, camera, scene, renderer, THREE, map });
