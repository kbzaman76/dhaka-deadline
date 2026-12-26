/**
 * Contact sheet, one row per effect, one column per moment (time is stepped, so pictures repeat exactly).
 *   ?fx=explosion,smoke&t=0.05,0.2,0.6,1.5   default moments per effect when t is missing
 *   &d=12 camera distance  &q=low|mid|high  &live=1 one effect looping in real time
 */
import * as THREE from 'three';
import { harness, params, num } from './harness';
import { preload } from '../src/assets';
import { GUN_ASSETS, createWeapon } from '../src/render/weapons';
import { createFx } from '../src/render/fx';
import { applyLook, createLights } from '../src/render/look';
import { WEAPONS, type WeaponId } from '../shared/items';
import type { FxApi } from '../src/contracts';
import type { Surface } from '../shared/colliders';

let seed = 12345;
const seeded = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
await preload(GUN_ASSETS);
const { renderer, q } = harness({ lights: false });
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

interface Def { t: number[]; d: number; h?: number; look?: THREE.Vector3; fov?: number; az?: number; wall?: number; run(fx: FxApi, scene: THREE.Scene): void; during?(fx: FxApi, t: number): void; figs?: [number, number, number?][] }
const wallFx = (s: Surface): Def => ({ t: [0.02, 0.07, 0.16, 0.35, 0.8], d: 3.2, h: 1.5, az: 0.55, look: V(0, 1.25, 0), wall: { brick: 0x9a4a32, concrete: 0x9a968c, metal: 0x6d7a80, wood: 0x8a6440 }[s as 'brick'] ?? 0x888888, run: (fx) => fx.impact(V(0, 1.3, 0), V(0, 0, 1), s) });
const groundFx = (s: Surface): Def => ({ t: [0.02, 0.08, 0.2, 0.4, 0.8], d: 3.6, h: 1.3, look: V(0, 0.4, 0), run: (fx) => fx.impact(V(0, 0, 0), V(0, 1, 0), s) });
const flash = (w: number): Def => ({ t: [0.008, 0.024, 0.045, 0.12, 0.4], d: 3.5, h: 1.9, az: 0.55, look: V(0, 1.25, -0.4), run: (fx, scene) => {
  const g = createWeapon(w as WeaponId); g.position.set(0, 1.25, 0); scene.add(g); const m = g.userData.muzzle.clone().add(g.position); fx.muzzle(m, V(0, 0, -1), w as WeaponId, true); fx.shell(m, 0, w as WeaponId); fx.tracer(m, V(0, 1.5, -60), w as WeaponId, true); } });
const steal = (d: number, s: number): Def => ({ t: [0.12, 0.35, 0.6, 0.85, 1.1, 1.45], d, h: 1.9, az: 0.0, look: V(0, 1.7, -4), figs: [[0.6, d - 3.6], [-1.5, -7, 1]], run: (fx) => fx.timeSteal(V(-1.5, 1.1, -7), () => V(0.35, 1.2, d - 3.9), s) });
const DEFS: Record<string, Def> = {
  explosion: { t: [0.03, 0.09, 0.2, 0.45, 1, 2], d: 17, h: 3, look: V(0, 2.4, 0), figs: [[4, 0]], run: (fx) => fx.explosion(V(0, 0, 0)) },
  smoke: { t: [0.25, 0.7, 1.6, 6, 12.6, 13.6], d: 16, h: 2.4, look: V(0, 2, 0), figs: [[-1.5, 0], [6.6, 0], [0, -8]], run: (fx) => fx.smoke(V(0, 0, 0), 14) },
  smokein: { t: [2, 5, 8], d: 1.5, h: 1.7, look: V(0, 1.7, -10), figs: [[0, -8], [-3, -9]], run: (fx) => fx.smoke(V(0, 0, 0), 14) },
  steal: steal(8, 214), steal30: { ...steal(8, 45) }, stealfar: { t: [0.12, 0.45, 0.8, 1.1, 1.45], d: 60, h: 6, look: V(0, 2, 0), fov: 60, figs: [[-9, 0], [9, 0]], run: (fx) => fx.timeSteal(V(-9, 1.1, 0), () => V(9, 1.2, 0), 214) },
  brick: wallFx('brick'), concrete: wallFx('concrete'), metal: wallFx('metal'), wood: wallFx('wood'),
  grass: groundFx('grass'), dirt: groundFx('dirt'), sand: groundFx('sand'), road: groundFx('road'), water: { ...groundFx('water'), t: [0.05, 0.15, 0.3, 0.5, 0.9] },
  blood: { t: [0.02, 0.07, 0.15, 0.3, 0.45], d: 4, h: 1.6, look: V(0, 1.3, 0), figs: [[0, 0]], run: (fx) => fx.blood(V(0.05, 1.35, 0.22), V(0.3, 0.1, 1).normalize(), false) },
  bloodhead: { t: [0.02, 0.07, 0.15, 0.3, 0.45], d: 4, h: 1.6, look: V(0, 1.3, 0), figs: [[0, 0]], run: (fx) => fx.blood(V(0.05, 1.68, 0.18), V(0.3, 0.1, 1).normalize(), true) },
  land: { t: [0.04, 0.12, 0.3, 0.55, 0.8], d: 5, h: 1.8, look: V(0, 0.6, 0), figs: [[0, 0]], run: (fx) => fx.puff(V(0, 0, 0), 'dirt', 1.3) },
  step: { t: [0.04, 0.12, 0.3, 0.5, 0.7], d: 4, h: 1.6, look: V(0, 0.6, 0), figs: [[0, 0]], run: (fx) => { fx.puff(V(0.5, 0, 0.3), 'grass', 0.35); fx.puff(V(-0.6, 0, 0.3), 'dirt', 0.35); } },
  splash: { t: [0.05, 0.2, 0.35, 0.6, 0.95], d: 6, h: 1.8, look: V(0, 0.6, 0), figs: [[0, -0.6]], run: (fx) => fx.puff(V(0, 0, 0), 'water', 1.5) },
  tracers: { t: [0.03, 0.06, 0.1, 0.14, 0.2], d: 3.5, h: 1.9, az: 0.02, look: V(0, 1.6, -20), figs: [[-0.55, 0], [6, -40, 1]], run: (fx) => { fx.tracer(V(-0.2, 1.4, -0.8), V(6, 1.2, -40), 4, true); fx.tracer(V(6, 1.4, -40), V(-1.8, 1.9, 6), 4, false); fx.muzzle(V(6, 1.4, -40), V(-0.1, 0, 1), 4, false); fx.tracer(V(-14, 1.4, -45), V(20, 1.4, -30), 7, false); fx.tracer(V(18, 1.4, -70), V(-20, 3, -30), 6, false); } },
  crowd: { t: [0.05, 0.3, 0.8, 1.6], d: 30, h: 5, look: V(0, 1, 0), run: (fx) => { for (let i = 0; i < 4; i++) fx.smoke(V(i * 9 - 14, 0, -6), 14); fx.explosion(V(3, 0, 3)); fx.explosion(V(-5, 0, 5)); fx.timeSteal(V(-9, 1, 8), () => V(9, 1, 12), 300); }, during: (fx) => { for (let i = 0; i < 3; i++) { fx.tracer(V(-10, 1, 10), V(20, 1, -10), 4, false); fx.impact(V(seeded() * 10, 0, 12), V(0, 1, 0), 'dirt'); } } },
};
for (let w = 1; w <= 7; w++) DEFS['flash' + w] = flash(w);

const names = (params.get('fx') ?? 'explosion').split(',');
function stage(def: Def) {
  const scene = new THREE.Scene(); applyLook(renderer, scene, q.viewDist); const L = createLights(); scene.add(L.sun, L.sun.target, L.hemi);
  const water = names.length === 1 && /water|splash/.test(names[0]);
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: water ? 0x3e6a6a : 0x68733f })); scene.add(gr);
  if (def.wall) { const w = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 0.3), new THREE.MeshLambertMaterial({ color: def.wall })); w.position.set(0, 1.5, -0.15); scene.add(w); }
  for (const [x, z, enemy] of def.figs ?? []) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.3, 6, 14), new THREE.MeshLambertMaterial({ color: enemy ? 0x884433 : 0x4a5a6a })); m.position.set(x, 0.89, z); scene.add(m); }
  const d = num('d', def.d), az = num('az', def.az ?? 0), cam = new THREE.PerspectiveCamera(def.fov ?? 50, 1, 0.05, 900), look = def.look ?? V(0, 1, 0);
  cam.position.set(look.x + Math.sin(az) * d, def.h ?? 1.7, (def.look && def.look.z < -5 ? 0 : look.z) + Math.cos(az) * d); cam.lookAt(look); cam.updateMatrixWorld();
  for (const c of scene.children) c.userData.stage = true;
  return { scene, cam };
}
if (params.has('live')) {
  const def = DEFS[names[0]], { scene, cam } = stage(def), fx = createFx(scene, q, () => 0); let t = 99, last = performance.now(), acc = 0, n = 0, worst = 0; const end = def.t[def.t.length - 1] + 0.4;
  renderer.setAnimationLoop(() => { const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; if (t > end) { t = 0; def.run(fx, scene); } const a = performance.now(); def.during?.(fx, t); fx.update(dt, cam); const c = performance.now() - a; acc += c; n++; worst = Math.max(worst, c); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); renderer.render(scene, cam); (globalThis as Record<string, unknown>).__stats = { cpuMs: +(acc / n).toFixed(3), worst: +worst.toFixed(2), calls: renderer.info.render.calls }; });
} else {
  Math.random = seeded;
  renderer.setScissorTest(true); renderer.info.autoReset = false;
  const rows = names.length, stats: string[] = [];
  names.forEach((name, row) => {
    const def = DEFS[name], ts = params.has('t') ? params.get('t')!.split(',').map(Number) : def.t, w = Math.floor(innerWidth / ts.length), h = Math.floor(innerHeight / rows);
    ts.forEach((T, col) => {
      seed = 777 + row; const { scene, cam } = stage(def), fx = createFx(scene, q, () => 0), own = scene.children.filter((c) => c.userData.stage !== true);
      fx.update(0.001, cam); def.run(fx, scene);
      const step = 1 / 120; for (let t = 0; t < T - 1e-6; t += step) { def.during?.(fx, t); fx.update(Math.min(step, T - t), cam); }
      cam.aspect = w / h; cam.updateProjectionMatrix(); const y = innerHeight - (row + 1) * h;
      renderer.setViewport(col * w, y, w - 2, h - 2); renderer.setScissor(col * w, y, w - 2, h - 2); // draw calls of the effects alone: the same view with and without them
      const vis = own.map((c) => c.visible); own.forEach((c) => { c.visible = false; }); renderer.info.reset(); renderer.render(scene, cam); const base = renderer.info.render.calls; own.forEach((c, i) => { c.visible = vis[i]; });
      renderer.info.reset(); renderer.render(scene, cam); stats.push(`${name}@${T}: ${renderer.info.render.calls - base}`);
      const e = document.createElement('div'); e.textContent = `${name} ${T}s`; e.style.cssText = `position:absolute;left:${col * w + 6}px;top:${row * h + 4}px;font:bold 12px sans-serif;color:#fff;text-shadow:0 0 3px #000`; document.body.append(e);
    });
  });
  (globalThis as Record<string, unknown>).__stats = { calls: stats };
}
void WEAPONS;
