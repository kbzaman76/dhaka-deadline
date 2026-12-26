/**
 * ?view=close          every item 1.6 m apart, seen from 4 m
 * ?view=range          one row each at 5, 25 and 60 m, first-person height
 * ?view=drop&t=1,4,..  airdrop moments      ?view=rift  inactive | active, near and far     ?view=king
 * ?view=perf           250 items, a rift, a drop and a king: CPU time of update()
 * ?view=models         all item models large   &q=low|mid|high
 */
import * as THREE from 'three';
import { harness, params, num } from './harness';
import { preload } from '../src/assets';
import { GUN_ASSETS } from '../src/render/weapons';
import { OBJECT_ASSETS, createObjects } from '../src/render/objects';
import { applyLook, createLights } from '../src/render/look';
import { bakedGeometry, bakedMaterial } from '../src/render/objects/mesh';
import type { LootKind } from '../shared/items';
import type { ObjectsApi } from '../src/contracts';

await preload([...GUN_ASSETS, ...OBJECT_ASSETS]);
const { renderer, q } = harness({ lights: false });
const KINDS: LootKind[] = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'ammo', 'med', 'vest1', 'vest2', 'vest3', 'helmet', 'frag', 'smoke', 'adren', 'time'];
const view = params.get('view') ?? 'close';
interface Cell { cam: THREE.PerspectiveCamera; scene: THREE.Scene; label: string; calls?: number }
const bump = params.has('hills') ? (x: number, z: number) => Math.sin(x * 0.16) * 1.1 + Math.cos(z * 0.13) * 0.9 : () => 0;
function stage() {
  const scene = new THREE.Scene(); applyLook(renderer, scene, q.viewDist); const L = createLights(); if (q.shadows) { L.sun.castShadow = true; L.sun.shadow.mapSize.set(2048, 2048); const c = L.sun.shadow.camera; c.left = c.bottom = -22; c.right = c.top = 22; c.far = 300; L.sun.shadow.normalBias = 0.03; } scene.add(L.sun, L.sun.target, L.hemi);
  const g = new THREE.PlaneGeometry(900, 900, 180, 180).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, bump(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  const gr = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x5f6f38 })); gr.receiveShadow = q.shadows; scene.add(gr);
  return scene;
}
const camAt = (x: number, y: number, z: number, tx: number, ty: number, tz: number, fov = 50) => { const c = new THREE.PerspectiveCamera(fov, 1, 0.05, q.viewDist * 2.2); c.position.set(x, y, z); c.lookAt(tx, ty, tz); c.updateMatrixWorld(); return c; };
const man = (s: THREE.Scene, x: number, z: number) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.3, 6, 14), new THREE.MeshLambertMaterial({ color: 0x7a5a48 })); m.position.set(x, bump(x, z) + 0.89, z); m.castShadow = true; s.add(m); };
const run = (o: ObjectsApi, c: THREE.Camera, sec: number, each?: (t: number) => void) => { for (let t = 0; t < sec; t += 1 / 60) { each?.(t); o.update(1 / 60, c); } };
const cells: Cell[] = []; let cols = 1;
if (view === 'models') {
  const s = stage(); ['ammo', 'med', 'vest1', 'vest2', 'vest3', 'helmet', 'frag', 'smoke', 'adren', 'time', 'crown', 'gear', 'crate', 'crate_open'].forEach((k) => {
    const sc = stage(), m = new THREE.Mesh(bakedGeometry('models/items.glb', k), bakedMaterial()), b = m.geometry.boundingBox!, c = b.getCenter(new THREE.Vector3()), r = m.geometry.boundingSphere!.radius; m.position.y = -b.min.y; m.castShadow = true; m.receiveShadow = true; sc.add(m);
    cells.push({ scene: sc, cam: camAt(c.x - r * 1.1, c.y - b.min.y + r * 1.5, c.z + r * 2.3, c.x, c.y - b.min.y, c.z, 40), label: k });
  }); void s; cols = 5;
} else if (view === 'close') {
  const s = stage(), o = createObjects(s, q, bump); KINDS.forEach((k, i) => { const x = (i % 6) * 1.7 - 4.25, z = -Math.floor(i / 6) * 2.1; o.addItem({ id: i + 1, kind: k, x, y: bump(x, z), z, amount: 1 }); });
  const c = camAt(0, 3.4, 4.6, 0, 0.15, -1.6, 55); run(o, c, 1); cells.push({ scene: s, cam: c, label: 'close' });
} else if (view === 'range') {
  for (const d of params.has('d') ? [num('d', 25)] : [5, 25, 60]) { const s = stage(), o = createObjects(s, q, bump), w = d === 5 ? 0.9 : d === 25 ? 1.8 : 4; KINDS.forEach((k, i) => { const x = (i - 8) * w, z = -(i % 2) * 1.2; o.addItem({ id: i + 1, kind: k, x, y: bump(x, z), z, amount: 1 }); }); man(s, 1 * w * 0.5, -1.5); const c = camAt(0, 1.9, d, 0, 0.7, 0, 60); run(o, c, 1); cells.push({ scene: s, cam: c, label: d + ' m' }); }
} else if (view === 'drop') {
  const ts = (params.get('t') ?? '0.3,1.6,6,13,14.6,24').split(',').map(Number);
  for (const T of ts) { const s = stage(), o = createObjects(s, q, bump), up = T < 9, c = camAt(num('d', up ? 70 : 24), up ? 3 : 4, num('d', up ? 70 : 24), 0, T < 1 ? 80 : T < 3 ? 84 : T < 9 ? 52 : T < 13.5 ? 7 : 5, 0, 60); man(s, 3, 2); const from = Math.max(-2, T - 9); run(o, c, T - from, (t) => o.setDrop(3, 0, bump(0, 0), 0, from + t, false)); cells.push({ scene: s, cam: c, label: `drop ${T}s` }); }
  const s = stage(), o = createObjects(s, q, bump), c = camAt(3, 2.6, 4.2, 0, 0.5, 0, 50); run(o, c, 0.5, () => o.setDrop(3, 0, bump(0, 0), 0, 60, true)); cells.push({ scene: s, cam: c, label: 'opened' });
  const s2 = stage(), o2 = createObjects(s2, q, bump), c2 = camAt(3.4, 2.4, 4.4, 0, 1, 0, 50); run(o2, c2, 6, (t) => o2.setDrop(3, 0, bump(0, 0), 0, 60 + t, false)); cells.push({ scene: s2, cam: c2, label: 'landed, near' }); cols = 4;
} else if (view === 'rift') {
  for (const [active, x, y, z] of [[false, 0, 9, 30], [true, 0, 9, 30], [true, 0, 2.4, 13], [true, 0, 30, 24], [false, 0, 3, 150], [true, 0, 3, 200]] as [boolean, number, number, number][]) { const s = stage(), o = createObjects(s, q, bump), c = camAt(x, y + bump(x, z), z, 0, z > 100 ? 25 : 1, 0, 60); man(s, 5, 3); man(s, -6, -4); run(o, c, 5, () => o.setRift({ x: 0, y: bump(0, 0), z: 0, radius: 16, active })); cells.push({ scene: s, cam: c, label: `rift ${active ? 'active' : 'upcoming'} ${z} m` }); } cols = 3;
} else if (view === 'king') {
  for (const d of [6, 30, 80]) { const s = stage(), o = createObjects(s, q, bump), c = camAt(0, 2.2, d, 0, 2, 0, 50); man(s, 0, 0); run(o, c, 1.5, () => o.setKing(new THREE.Vector3(0, bump(0, 0), 0))); if (d < 30) { o.addNade(1, 'frag'); o.addNade(2, 'smoke'); run(o, c, 0.3, (t) => { o.moveNade(1, -1.6 + t * 2, 1.2 + t, 1); o.moveNade(2, 1.2 + t * 2, 1.2 + t, 1); }); } cells.push({ scene: s, cam: c, label: `king ${d} m` }); } cols = 3;
}
let perf = '';
if (view === 'perf') {
  const s = stage(), o = createObjects(s, q, bump), c = camAt(0, 12, 60, 0, 0, 0, 60), K = new THREE.Vector3(3, 0, 3);
  for (let i = 0; i < 250; i++) { const a = i * 2.399, r = Math.sqrt(i / 250) * 150; o.addItem({ id: i + 1, kind: KINDS[i % KINDS.length], x: Math.cos(a) * r, y: bump(Math.cos(a) * r, Math.sin(a) * r), z: Math.sin(a) * r, amount: 1 }); }
  const rf = { x: 20, y: bump(20, 0), z: 0, radius: 16, active: true }; let sum = 0, worst = 0;
  for (let i = 0; i < 900; i++) { const a = performance.now(); o.setRift(rf); o.setKing(K); o.setDrop(1, -15, 0, 10, i / 60, false); o.update(1 / 60, c); const d = performance.now() - a; if (i > 120) { sum += d; worst = Math.max(worst, d); } }
  perf = `update ${(sum / 779).toFixed(3)} ms, worst ${worst.toFixed(2)} ms`; cells.push({ scene: s, cam: c, label: 'perf' });
}
const rows = Math.ceil(cells.length / cols); renderer.setScissorTest(true); renderer.info.autoReset = false; const st: string[] = [];
cells.forEach((k, i) => { const w = Math.floor(innerWidth / cols), h = Math.floor(innerHeight / rows), x = (i % cols) * w, y = innerHeight - (Math.floor(i / cols) + 1) * h; k.cam.aspect = w / h; k.cam.updateProjectionMatrix(); renderer.setViewport(x, y, w - 2, h - 2); renderer.setScissor(x, y, w - 2, h - 2); renderer.info.reset(); renderer.render(k.scene, k.cam); st.push(`${k.label}: ${renderer.info.render.calls} calls ${renderer.info.render.triangles} tris`); const e = document.createElement('div'); e.textContent = k.label; e.style.cssText = `position:absolute;left:${x + 6}px;top:${Math.floor(i / cols) * h + 4}px;font:bold 13px sans-serif;color:#fff;text-shadow:0 0 3px #000`; document.body.append(e); });
(globalThis as Record<string, unknown>).__stats = perf ? [perf, ...st] : st;
