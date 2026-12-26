/**
 * The three-wheelers on a small lit stage.
 * ?view=row   both kinds and all paints side by side   ?view=lod  near, middle and far shape   ?view=seat  people in every seat   ?view=run  a driver running away
 * ?view=harm  smoke, flames, wreck    &cam=x,y,z&at=x,y,z&fov=  &q=low|mid|high   &steer=  &roll=
 */
import * as THREE from 'three';
import { harness, num, params } from './harness';
import { preload } from '../src/assets';
import type { CharPose } from '../src/contracts';
import { CHAR_ASSETS, createCharacter } from '../src/render/characters';
import { applyLook, createLights } from '../src/render/look';
import { createVehicles, vehTilt, type Runner, type VehView } from '../src/render/vehicles';
import '../src/ui/ui.css';
import { VEH, seatPos, type VehKind } from '../shared/vehicle';

const view = params.get('view') ?? 'row', { renderer, scene, camera, q, loop } = harness({ lights: false, far: 900 }) as ReturnType<typeof harness> & { loop: (f: (dt: number, t: number) => void) => void };
document.body.style.background = '#999';
await preload(CHAR_ASSETS); await document.fonts.load('700 20px "Deadline Bangla"', 'ঢাকা');
applyLook(renderer, scene, q.viewDist); const L = createLights(); scene.add(L.hemi, L.sun, L.sun.target);
if (q.shadows) { L.sun.castShadow = true; L.sun.shadow.mapSize.set(2048, 2048); const c = L.sun.shadow.camera; c.left = c.bottom = -14; c.right = c.top = 14; c.layers.enable(1); L.sun.shadow.normalBias = 0.02; }
const gr = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x66635c })); gr.receiveShadow = true; scene.add(gr);
const api = createVehicles(scene, q, 8), list: VehView[] = [], runners: Runner[] = [];
const car = (k: VehKind, x: number, z: number, yaw: number, id: number, o: Partial<VehView> = {}) => { const v: VehView = { id, k, x, y: 0, z, yaw, slope: 0, roll: num('roll', 0), bob: 0, steer: num('steer', 0.25), spin: 0.4, brake: false, burn: false, wreck: false, hp: 1, civ: false, ...o }; list.push(v); return v; };
const riders: { ch: ReturnType<typeof createCharacter>; v: VehView; n: number; yaw: number; ads: boolean }[] = [];
const sit = (v: VehView, n: number, skin: number, w: number, look: number, ads = false) => { const ch = createCharacter(skin, q); ch.setWeapon(w as never); ch.setArmor(1, false); scene.add(ch.root); riders.push({ ch, v, n, yaw: v.yaw + look, ads }); };
if (view === 'row') { const a = num('yaw', 0.7); car(0, -3.3, 0, a, 30); car(1, -1, 0, a, 31); car(1, 1.3, 0, a, 32); car(1, 3.6, 0, a, 33); car(0, 5.9, 0, a, 34, { civ: true }); }
else if (view === 'one') { car(num('k', 0) as VehKind, 0, 0, num('yaw', 0.7), num('id', 30), { civ: params.has('civ') }); }
else if (view === 'lod') { const d = q.name === 'mid' ? [4, 40, 90] : [4, 60, 120]; d.forEach((z, i) => { car(0, (-1.6 + i * 0.01) * (1 + z * 0.02), 3 - z, 0.7, 30 + i * 3); car(1, (1.4) * (1 + z * 0.02), 3 - z, 0.7, 31 + i * 3); }); }
else if (view === 'seat') { const a = car(0, -1.7, 0, num('yaw', 0.7), 30), b = car(1, 1.7, 0, num('yaw', 0.7), 31); sit(a, 0, 1, 4, 0); sit(a, 1, 3, 4, 1.4, true); sit(a, 2, 8, 2, -1.2, params.has('ads')); sit(b, 0, 7, 4, 0); sit(b, 1, 9, 1, 0.9, true); sit(b, 2, 11, 4, -0.6); sit(b, 3, 4, 4, 2.8, params.has('ads')); }
else if (view === 'harm') { car(0, -3.4, 0, 0.7, 30, { hp: 0.4 }); car(1, -1.1, 0, 0.7, 31, { hp: 0.15 }); car(0, 1.3, 0, 0.7, 34, { hp: 0, burn: true }); car(1, 3.7, 0, 0.7, 33, { wreck: true }); }
else if (view === 'run') { for (let i = 0; i < 5; i++) runners.push({ x: -2.4 + i * 1.2, y: 0, z: 0, yaw: num('yaw', 0.9), phase: i * 1.2, tint: i }); car(0, 0, -3, 1.2, 30, { civ: true }); }
if (!params.has('cam')) { camera.position.set(view === 'lod' ? 0 : 0.6, view === 'lod' ? 3 : 2.1, 8.2); camera.lookAt(0.6, 0.9, 0); }
const Q = new THREE.Quaternion();
let n = 0;
loop((dt) => {
  if (view === 'run' && params.has('go')) for (const r of runners) r.phase += dt * 9;
  api.update(dt, camera.position, list, runners);
  for (const r of riders) {
    const e = VEH[r.v.k].seats[r.n]; seatPos(r.v.k, r.v, r.n, r.ch.root.position, r.v.slope); r.ch.root.quaternion.copy(vehTilt(r.v, Q));
    const p: CharPose = { yaw: r.yaw, pitch: 0, vx: 0, vy: 0, vz: 0, grounded: true, crouch: true, sprint: false, ads: r.ads, swim: false, para: false, reload: -1, heal: -1, dead: false, dist: 3, ride: { yaw: r.v.yaw + (e.back ? Math.PI : 0), kind: r.v.k, drive: r.n === 0, steer: r.v.steer } };
    r.ch.update(dt, p);
  }
  if (++n === 90) Object.assign(globalThis, { __ready: true });
});
Object.assign(globalThis, { api });
