/** Look at the buildings alone. ?q=mid&cam=x,y,z&at=x,y,z (world) or ?area=bazar&d=30&h=1.6&a=45 (orbit round an area). &man=x,z puts a 1.78 m capsule. */
import * as THREE from 'three';
import { harness, num, params } from './harness';
import '../src/ui/ui.css'; // the letters of the game
import { preload } from '../src/assets';
import { getMap } from '../shared/map';
import { AREAS, CELL, GRID_N } from '../shared/map/terrain';
import { MAP_HALF } from '../shared/constants';
import { createStructures, STRUCTURE_ASSETS } from '../src/render/structures';
import { applyLook, createLights, ENV_INTENSITY } from '../src/render/look';

const { q, renderer, scene, camera, loop } = harness({ lights: false, far: 900 });
await preload(STRUCTURE_ASSETS);
const map = getMap(), T = map.terrain;
applyLook(renderer, scene, params.has('far') ? num('far', 460) : q.viewDist);
camera.far = q.viewDist; camera.near = 0.1; camera.updateProjectionMatrix();
const { sun, hemi } = createLights(); scene.add(sun, sun.target, hemi);
const A = AREAS.find((a) => a.id === params.get('area'));
if (A) { const d = num('d', 34), a = (num('a', 45) * Math.PI) / 180, ox = A.x + num('ox', 0), oz = A.z + num('oz', 0); const x = ox + Math.cos(a) * d, z = oz + Math.sin(a) * d; camera.position.set(x, Math.max(T.height(x, z), 0) + num('h', 1.6), z); camera.lookAt(ox, A.h + num('ty', 3), oz); }
if (q.shadows) {
  sun.castShadow = true; sun.shadow.mapSize.set(q.shadowMap, q.shadowMap); const r = num('sr', q.shadowRange), c = sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 260; sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0004;
  const f = new THREE.Vector3(); camera.getWorldDirection(f); const t = camera.position.clone().addScaledVector(f, Math.min(r * 0.6, camera.position.distanceTo(new THREE.Vector3(A?.x ?? 0, A?.h ?? 0, A?.z ?? 0)))); sun.target.position.copy(t); sun.position.copy(t).addScaledVector(sun.position.clone().normalize(), 130);
}
// neutral sky for reflections
{ const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(); s.background = new THREE.Color(0.55, 0.62, 0.62); const g = new THREE.Mesh(new THREE.SphereGeometry(50), new THREE.MeshBasicMaterial({ color: 0x6b5a3c, side: THREE.BackSide })); g.position.y = -48; s.add(g); scene.environment = pm.fromScene(s).texture; scene.environmentIntensity = ENV_INTENSITY; }
// terrain and water
{ const g = new THREE.BufferGeometry(), p = new Float32Array(GRID_N * GRID_N * 3), c = new Float32Array(GRID_N * GRID_N * 3), idx: number[] = [], col = new THREE.Color();
  for (let j = 0; j < GRID_N; j++) for (let i = 0; i < GRID_N; i++) { const k = j * GRID_N + i, x = i * CELL - MAP_HALF, z = j * CELL - MAP_HALF; p.set([x, T.h[k], z], k * 3); col.set(0x6f7d45); col.lerp(new THREE.Color(0x9a7f58), Math.max(T.pad[k], T.road[k] < 3 ? 1 : 0) * 0.9); if (T.h[k] < 1.3) col.lerp(new THREE.Color(0xc2ab7d), 0.8); c.set([col.r, col.g, col.b], k * 3); if (i < GRID_N - 1 && j < GRID_N - 1) idx.push(k, k + GRID_N, k + GRID_N + 1, k, k + GRID_N + 1, k + 1); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; scene.add(m);
  const w = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ color: 0x3f6a6b, roughness: 0.25 })); w.rotation.x = -Math.PI / 2; scene.add(w); }
const t0 = performance.now(), api = createStructures(scene, map, q), ms = performance.now() - t0;
if (params.has('man')) for (const s of params.get('man')!.split(';')) { const [x, z, y] = s.split(',').map(Number); const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.22, 4, 10), new THREE.MeshStandardMaterial({ color: 0xff5a2a })); m.position.set(x, (y ?? map.col.ground(x, z, T.height(x, z) + 1)) + 0.89, z); m.castShadow = true; scene.add(m); }
const own = () => { let calls = 0, tris = 0; scene.getObjectByName('structures')!.traverse((o) => { const m = o as THREE.Mesh, b = o as unknown as { isBatchedMesh?: boolean; _multiDrawCounts: Int32Array; _multiDrawCount: number }; if (!m.isMesh || !m.visible) return; calls++; if (b.isBatchedMesh) { for (let i = 0; i < b._multiDrawCount; i++) tris += b._multiDrawCounts[i] / 3; } else tris += m.geometry.index!.count / 3; }); return { calls, tris }; };
let frames = 0; loop(() => { api.update(camera.position); if (++frames === 12) (globalThis as Record<string, unknown>).__ready = true; });
setTimeout(() => { Object.defineProperty(globalThis, '__stats', { get: () => ({ q: q.name, structures: own(), buildMs: Math.round(ms), total: renderer.info.render, tex: renderer.info.memory.textures }), set() {}, configurable: true }); }, 100);
(globalThis as Record<string, unknown>).__dbg = { renderer, scene, camera, THREE };
