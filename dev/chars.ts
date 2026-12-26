/**
 * Fighters under the game's light.
 *   ?view=line            all outfits side by side (&from=front|back|side, &a=0&b=12, &vest=0..3, &helmet=1, &w=4)
 *   ?view=game            the real third-person camera, live        (&state=jog&skin=0&w=4&back=6&vest=2&yawspin=0)
 *   ?view=sheet           frozen contact sheet: rows = states, columns = moments
 *                         (&states=jog,sprint &n=8 &span=cycle seconds &t0=1.2 &from=side|front|back|game|iso &w=4 &skin=0)
 *   ?view=cast            every outfit in the same frozen states: rows = state@second (&states=jog@0.2,crouch,swim &a=0&b=12 &from=)
 *   ?view=one             one frozen fighter (&state= &t= &cam= &at=)
 *   ?view=slip            prints foot slip in centimetres for every moving state
 *   ?view=crowd           25 fighters, for cost                      (&dist=20)
 *   ?view=clock           the life clock as players see it: the game's own camera behind the right shoulder, other fighters at any
 *                         distance, seconds won and lost. Driven by window.stage(), see dev/chars-clock.mjs
 */
import * as THREE from 'three';
import { harness, num, params } from './harness';
import { preload } from '../src/assets';
import { CHAR_ASSETS, SKINS, createCharacter } from '../src/render/characters';
import { SUN_COLOR, SUN_DIR, SUN_INTENSITY, HEMI_GROUND, HEMI_INTENSITY, HEMI_SKY, EXPOSURE } from '../src/render/look';
import type { CharPose, CharacterApi } from '../src/contracts';
import type { WeaponId } from '../shared/items';

await preload(CHAR_ASSETS);
const { q, renderer, scene, camera, loop } = harness({ lights: false, sky: 0x9db4b8 });
renderer.toneMappingExposure = EXPOSURE;
if (!params.has('rnd')) { let r = 1; Math.random = () => ((r = (r * 16807) % 2147483647) / 2147483647); } // repeatable pictures
const view = params.get('view') ?? 'line', from = params.get('from') ?? 'back';
scene.add(new THREE.HemisphereLight(HEMI_SKY, HEMI_GROUND, HEMI_INTENSITY));
const sun = new THREE.DirectionalLight(SUN_COLOR, SUN_INTENSITY); sun.position.copy(SUN_DIR).multiplyScalar(30);
if (params.has('front')) sun.position.set(-10, 14, -22);
sun.castShadow = q.shadows; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera, ext = num('shadow', view === 'line' || view === 'sheet' ? 9 : 5); sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.near = 5; sc.far = 60; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x7c7a55 })); ground.receiveShadow = true;
{ const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; x.fillStyle = '#d6d2bb'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#c6c1a5'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(200, 200); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; (ground.material as THREE.MeshLambertMaterial).map = t; }
scene.add(ground);

const base: CharPose = { yaw: 0, pitch: num('pitch', 0), vx: 0, vy: 0, vz: 0, grounded: true, crouch: false, sprint: false, ads: params.has('ads'), swim: false, para: false, reload: -1, heal: -1, dead: false, dist: num('far', 3), touch: -1 };
interface Sim { p: CharPose; x: number; y: number; z: number; fired?: boolean; thrown?: boolean }
/** t = seconds since the action began (the warm-up before it is t < 0). */
const STATES: Record<string, (t: number, c: CharacterApi, s: Sim) => void> = {
  idle: () => {}, ads: (_t, _c, s) => { s.p.ads = true; }, adsup: (_t, _c, s) => { s.p.ads = true; s.p.pitch = 0.7; }, adsdown: (_t, _c, s) => { s.p.ads = true; s.p.pitch = -0.7; },
  up: (_t, _c, s) => { s.p.pitch = 0.6; }, down: (_t, _c, s) => { s.p.pitch = -0.6; },
  jog: (_t, _c, s) => { s.p.vz = -5; }, walk: (_t, _c, s) => { s.p.vz = -1.6; }, sprint: (_t, _c, s) => { s.p.vz = -7; s.p.sprint = true; },
  left: (_t, _c, s) => { s.p.vx = -5; }, right: (_t, _c, s) => { s.p.vx = 5; }, back: (_t, _c, s) => { s.p.vz = 5; },
  fl: (_t, _c, s) => { s.p.vz = -3.54; s.p.vx = -3.54; }, fr: (_t, _c, s) => { s.p.vz = -3.54; s.p.vx = 3.54; }, bl: (_t, _c, s) => { s.p.vz = 3.54; s.p.vx = -3.54; }, br: (_t, _c, s) => { s.p.vz = 3.54; s.p.vx = 3.54; },
  adswalk: (_t, _c, s) => { s.p.vz = -3; s.p.ads = true; }, adsleft: (_t, _c, s) => { s.p.vx = -3; s.p.ads = true; }, adsright: (_t, _c, s) => { s.p.vx = 3; s.p.ads = true; }, adsback: (_t, _c, s) => { s.p.vz = 3; s.p.ads = true; },
  crouch: (_t, _c, s) => { s.p.crouch = true; }, crouchads: (_t, _c, s) => { s.p.crouch = true; s.p.ads = true; }, crouchwalk: (_t, _c, s) => { s.p.crouch = true; s.p.vz = -2.5; }, crouchleft: (_t, _c, s) => { s.p.crouch = true; s.p.vx = -2.5; }, crouchback: (_t, _c, s) => { s.p.crouch = true; s.p.vz = 2.5; },
  ride: (_t, _c, s) => { s.p.ride = { yaw: 0, kind: 1, drive: false, steer: 0 }; }, drive: (_t, _c, s) => { s.p.ride = { yaw: 0, kind: 1, drive: true, steer: 0 }; },
  reload: (t, _c, s) => { s.p.reload = t < 0 || t > 2 ? -1 : t / 2; }, jogreload: (t, _c, s) => { s.p.vz = -5; s.p.reload = t < 0 || t > 2 ? -1 : t / 2; }, heal: (t, _c, s) => { s.p.heal = t < 0 || t > 3.2 ? -1 : t / 3.2; },
  booth: (t, _c, s) => { s.p.touch = t < 0 || t > 5 ? -1 : t / 5; if (s.p.touch >= 0) s.p.reload = s.p.heal = s.p.touch; }, boothout: (t, _c, s) => { s.p.touch = t < 0 ? 0.9 : -1; },
  nade: (t, c, s) => { if (t >= 0 && !s.thrown) { s.thrown = true; c.throwNade(); } },
  fire: (t, c, s) => { if (t >= 0) { const n = Math.floor(t * 10); if ((s as { n?: number }).n !== n) { (s as { n?: number }).n = n; c.fire(); } } }, jogfire: (t, c, s) => { s.p.vz = -5; STATES.fire(t, c, s); }, hurt: (t, c, s) => { if (t >= 0 && !s.fired) { s.fired = true; c.hurt(); } },
  jump: (t, _c, s) => { s.p.vz = -5; if (t >= 0) { const y = 6.4 * t - 9 * t * t; s.p.vy = 6.4 - 18 * t; s.p.grounded = y < 0; s.y = Math.max(0, y); if (y < 0) s.p.vy = 0; } }, hop: (t, _c, s) => { STATES.jump(t, _c, s); s.p.vz = 0; },
  swim: (_t, _c, s) => { s.p.swim = true; s.p.vz = -2.8; }, tread: (_t, _c, s) => { s.p.swim = true; }, para: (_t, _c, s) => { s.p.para = true; s.p.vy = -8.5; s.p.vz = -9; s.p.grounded = false; }, paraturn: (_t, _c, s) => { STATES.para(0, _c, s); s.p.vx = 9; s.p.vz = -4; },
  open: (t, _c, s) => { s.p.grounded = false; s.p.vy = -9; if (t >= 0) s.p.para = true; }, landpara: (t, _c, s) => { s.p.para = t < 0; s.p.grounded = t >= 0; if (t < 0) { s.p.vz = -7; s.p.vy = -6; } }, death: (t, _c, s) => { if (t < 0) s.p.vz = params.has('rundie') ? -5 : 0; s.p.dead = t >= 0; }, turn: (t, _c, s) => { s.p.yaw = t < 0 ? 0 : Math.min(1, t / 0.4) * 1.6; }, turnads: (t, _c, s) => { s.p.ads = true; STATES.turn(t, _c, s); }, stop: (t, _c, s) => { s.p.vz = t < 0 ? -5 : 0; }, go: (t, _c, s) => { s.p.vz = t < 0 ? 0 : -5; }, flip: (t, _c, s) => { s.p.vx = t < 0 ? 5 : -5; }, revers: (t, _c, s) => { s.p.vz = t < 0 ? -5 : 5; },
};
const WARM = 1.2;
/** Velocity damping rate of shared/physics.ts stepMove. */
const acc = (p: CharPose) => (p.para ? 1.6 : p.grounded || p.swim ? 14 : 2.6);
/** Pretend the renderer drew it, or it drops to the off-screen update rate. */
const seen = (c: CharacterApi) => (c as unknown as { skel: { update(): void } }).skel.update();
function dress(c: CharacterApi) { c.setWeapon(num('w', 4) as WeaponId); c.setBack(num('back', 0) as WeaponId); c.setArmor(num('vest', 0), params.has('helmet')); c.setTime(num('time', 272)); }
function simulate(c: CharacterApi, state: string, t: number): Sim {
  const s: Sim = { p: { ...base }, x: 0, y: 0, z: 0 }, dt = 1 / 60; let u = -WARM;
  while (u < t - 1e-6) { Object.assign(s.p, base); s.y = 0; STATES[state](u, c, s); s.x += s.p.vx * dt; s.z += s.p.vz * dt; c.root.position.set(s.x, s.y, s.z); seen(c); c.update(dt, s.p); u += dt; }
  return s;
}
/** Uniform camera distance so sheets read like an orthographic plate. */
function plate(w: number, h: number, cy: number, dir: THREE.Vector3) { camera.fov = 12; camera.aspect = innerWidth / innerHeight; const d = Math.max(h, w / camera.aspect) / 2 / Math.tan((camera.fov * Math.PI) / 360); camera.position.set(0, cy, 0).addScaledVector(dir.normalize(), d); camera.lookAt(0, cy, 0); camera.far = d * 3; camera.near = 1; camera.updateProjectionMatrix(); }
const DIRS: Record<string, [number, number, number]> = { front: [0.12, 0.08, -1], back: [0.1, 0.16, 1], side: [1, 0.06, 0.02], lside: [-1, 0.06, 0.02], iso: [0.75, 0.35, 0.9], fiso: [0.7, 0.3, -0.9], lfiso: [-0.7, 0.3, -0.9], game: [0.19, 0.3, 1], top: [0.02, 1, 0.05] };

if (view === 'line') {
  const a = num('a', 0), b = num('b', 12), gap = num('gap', 0.95);
  for (let i = a; i < b; i++) { const c = createCharacter(i, q); dress(c); simulate(c, params.get('state') ?? 'idle', num('t', 0.1 + i * 0.2)); c.root.position.set((i - (a + b - 1) / 2) * gap * (from === 'front' ? -1 : 1), 0, 0); scene.add(c.root); }
  plate((b - a) * gap + 0.2, 2.15, 0.95, new THREE.Vector3(...DIRS[from])); ground.receiveShadow = true; loop(() => {});
} else if (view === 'sheet') {
  const states = (params.get('states') ?? 'jog').split(','), n = num('n', 8), span = num('span', 0.62), t0 = num('t0', 0), gx = num('gx', 1.3), gy = num('gy', 2.15), dir = new THREE.Vector3(...DIRS[from]).normalize();
  ground.visible = false; const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
  states.forEach((st, r) => { for (let k = 0; k < n; k++) { const c = createCharacter(num('skin', 0), q); dress(c); simulate(c, st, t0 + (span * k) / n); const y = -r * gy, col = (k - (n - 1) / 2) * gx; const lift = params.has('lift') ? c.root.position.y : 0; c.root.position.copy(right).multiplyScalar(col); c.root.position.y = y + lift; scene.add(c.root); const f = new THREE.Mesh(new THREE.PlaneGeometry(gx * 0.96, 1.6).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x8b8866 })); f.position.copy(right).multiplyScalar(col); f.position.y = y - 0.002; f.rotation.y = Math.atan2(dir.x, dir.z); f.receiveShadow = true; scene.add(f); } });
  plate(n * gx, states.length * gy, 0.95 - ((states.length - 1) * gy) / 2 + num('cy', 0), dir); loop(() => {});
} else if (view === 'cast') {
  const states = (params.get('states') ?? 'idle').split(','), a = num('a', 0), n = num('b', SKINS.length) - a, gx = num('gx', 1.3), gy = num('gy', 2.15), dir = new THREE.Vector3(...DIRS[from]).normalize(), right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize(); ground.visible = false;
  states.forEach((st, r) => { for (let k = 0; k < n; k++) { const [name, t] = st.split('@'), c = createCharacter(a + k, q); dress(c); simulate(c, name, +(t ?? 0.3)); const y = -r * gy, lift = params.has('lift') ? c.root.position.y : 0; c.root.position.copy(right).multiplyScalar((k - (n - 1) / 2) * gx); c.root.position.y = y + lift; scene.add(c.root); } });
  plate(n * gx, states.length * gy, 0.95 - ((states.length - 1) * gy) / 2 + num('cy', 0), dir); loop(() => {});
} else if (view === 'one') {
  const c = createCharacter(num('skin', 0), q); dress(c); simulate(c, params.get('state') ?? 'idle', num('t', 0.3)); const y = params.has('lift') ? c.root.position.y : 0; c.root.position.set(0, y, 0); c.root.rotation.y = num('ry', 0); scene.add(c.root); loop(() => {});
  { const an = (c as unknown as { anim: { foreQ(): THREE.Quaternion } }).anim, cam = new THREE.Vector3(0.6, 1.9, 3.2).sub(c.wrist(new THREE.Vector3())).normalize(), d = cam.clone().applyQuaternion(an.foreQ().clone().invert()); (globalThis as Record<string, unknown>).fore = { w: c.wrist(new THREE.Vector3()).toArray().map((x) => +x.toFixed(3)), d: d.toArray().map((x) => +x.toFixed(2)), phi: +(Math.atan2(d.y, -d.z) * 57.3).toFixed(0), tilt: +(Math.atan2(d.x, Math.hypot(d.y, d.z)) * 57.3).toFixed(0) }; }
  { // hand joints and hand surface in gun space
    const an = (c as unknown as { anim: { mats: Float32Array; gunP: THREE.Vector3; gunQ: THREE.Quaternion; rig: { rest: THREE.Vector3[] } } }).anim, iq = an.gunQ.clone().invert(), out: Record<string, string> = {}, m = new THREE.Matrix4();
    const at = (j: number) => { m.fromArray(an.mats, j * 16); return an.rig.rest[j].clone().multiplyScalar(1 / 2.048).applyMatrix4(m).sub(an.gunP).applyQuaternion(iq).toArray().map((x) => (x * 100).toFixed(1)).join(','); };
    for (const [n, j] of [['wrL', 10], ['fiL', 11], ['tiL', 12], ['thL', 13], ['ttL', 14], ['wrR', 19], ['fiR', 20], ['tiR', 21], ['thR', 22], ['ttR', 23], ['ixR', 24]] as [string, number][]) out[n] = at(j);
    (globalThis as Record<string, unknown>).hand = out;
  }
  if (params.has('mark')) { const w = c.wrist(new THREE.Vector3()), m = c.muzzle(new THREE.Vector3()); for (const v of [w, m]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.02), new THREE.MeshBasicMaterial({ color: 0xff00ff, depthTest: false })); s.position.copy(v); s.renderOrder = 9; scene.add(s); } }
} else if (view === 'gunfit') {
  // surfaces the hands have to meet, by raycast, centimetres in gun space
  const { createWeapon } = await import('../src/render/weapons'), out: string[] = [], rc = new THREE.Raycaster(), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (let w = 1; w <= 7; w++) {
    const g = createWeapon(w as WeaponId); g.updateMatrixWorld(true); const f = g.userData.fore as THREE.Vector3, cast = (o: THREE.Vector3, d: THREE.Vector3, k: 'x' | 'y' | 'z') => { rc.set(o, d); const h = rc.intersectObject(g, true)[0]; return h ? (h.point[k] * 100).toFixed(1) : '-'; };
    let s = `${w} fore ${f.toArray().map((x) => (x * 100).toFixed(1))} | under guard z:y`; for (let z = -0.05; z > -0.6; z -= 0.05) s += ` ${(z * 100).toFixed(0)}:${cast(V(0.004, -0.5, z), V(0, 1, 0), 'y')}`;
    s += ` | guard half x at fore ${[-0.02, 0, 0.02].map((d) => cast(V(0.5, f.y + d, f.z), V(-1, 0, 0), 'x'))}`;
    s += ` | grip y:back/halfx`; for (const y of [0.02, 0, -0.02, -0.04, -0.06, -0.08, -0.1]) s += ` ${(y * 100).toFixed(0)}:${cast(V(0.001, y, 0.2), V(0, 0, -1), 'z')}/${cast(V(0.5, y, 0.012), V(-1, 0, 0), 'x')}`;
    s += ` | mag z:y`; for (const z of [0.0, -0.03, -0.06, -0.09, -0.12, -0.15, -0.18, -0.21]) s += ` ${(z * 100).toFixed(0)}:${cast(V(0.001, -0.5, z), V(0, 1, 0), 'y')}`; out.push(s);
  }
  (globalThis as Record<string, unknown>).fit = out; loop(() => {});
} else if (view === 'reach') {
  // how far each palm ends up from where the gun wants it, every gun in every hold
  const out: Record<string, string> = {};
  for (const sk of [0, 7]) for (let w = 1; w <= 7; w++) for (const st of ['idle', 'jog', 'sprint', 'ads', 'adsup', 'adsdown', 'crouchads']) {
    const c = createCharacter(sk, q); dress(c); c.setWeapon(w as WeaponId); simulate(c, st, 0.3); const e = (c as unknown as { anim: { palmMiss: number[] } }).anim.palmMiss, k = `${sk ? 'f' : 'm'}${w}`; out[k] = (out[k] ?? '') + ` ${st} ${(e[0] * 100).toFixed(1)}/${(e[1] * 100).toFixed(1)}`;
  }
  (globalThis as Record<string, unknown>).reach = out; loop(() => {});
} else if (view === 'pops') {
  // largest single-frame jump of any joint in model space (cm at 60 Hz) through every change of state, and when
  const out: Record<string, string> = {}, names = ['Hips', 'Abd', 'Torso', 'Chest', 'Neck', 'Head', 'ShL', 'UAL', 'LAL', 'TwL', 'WrL', 'FiL', 'TiL', 'ThL', 'TtL', 'ShR', 'UAR', 'LAR', 'TwR', 'WrR', 'FiR', 'TiR', 'ThR', 'TtR', 'IxR', 'ItR', 'ULL', 'LLL', 'FoL', 'ULR', 'LLR', 'FoR'];
  for (const st of (params.get('states') ?? 'stop,go,flip,revers,turn,turnads,reload,jogreload,heal,nade,fire,jogfire,hurt,jump,hop,open,landpara,death,adsin,adsout,sprintin,sprintout,crouchin,crouchout,swimin,swimout,swap').split(',')) {
    const m = new THREE.Matrix4(); let best = 0, at = 0, who = '', gb = 0, ga = 0, bp = 0; const every: string[] = [];
    // the stride phase at the moment of change matters, so every state is played from eight fixed phases and the worst is reported
    for (let ph = 0; ph < 8; ph++) { let mine = 0, vx = 0, vz = 0;
    const c = createCharacter(num('skin', 0), q); dress(c); const s: Sim = { p: { ...base }, x: 0, y: 0, z: 0 }, an = (c as unknown as { anim: { mats: Float32Array; rig: { rest: THREE.Vector3[] }; gunP: THREE.Vector3; phase: number; idleT: number } }).anim, prev: THREE.Vector3[] = [], g = new THREE.Vector3(); an.phase = ph / 8; an.idleT = ph * 0.6;
    const pair: Record<string, [string, string]> = { adsin: ['idle', 'ads'], adsout: ['ads', 'idle'], sprintin: ['jog', 'sprint'], sprintout: ['sprint', 'ads'], crouchin: ['idle', 'crouch'], crouchout: ['crouchwalk', 'jog'], swimin: ['jog', 'swim'], swimout: ['swim', 'jog'], swap: ['jog', 'jog'] };
    for (let i = -90; i < 200; i++) { const t = i / 60; Object.assign(s.p, base); s.y = 0; if (pair[st]) { if (st === 'swap' && i === 0) c.setWeapon(1); STATES[pair[st][t < 0 ? 0 : 1]](t, c, s); } else STATES[st](t, c, s);
      if (!params.has('raw')) { const e = 1 - Math.exp(-acc(s.p) / 60); vx += (s.p.vx - vx) * e; vz += (s.p.vz - vz) * e; s.p.vx = vx; s.p.vz = vz; } // the game damps velocity (shared/physics.ts); &raw changes it at once
      s.x += s.p.vx / 60; s.z += s.p.vz / 60; c.root.position.set(s.x, s.y, s.z); seen(c); c.update(1 / 60, s.p);
      for (let j = 0; j < 32; j++) { m.fromArray(an.mats, j * 16); const v = an.rig.rest[j].clone().multiplyScalar(1 / 2.048).applyMatrix4(m); if (prev[j] && i > -30) { const d = v.distanceTo(prev[j]) * 100; mine = Math.max(mine, d); if (d > best) { best = d; at = t; who = names[j]; bp = ph; } } prev[j] = v; }
      if (i > -30) { const d = g.distanceTo(an.gunP) * 100; if (d > gb) { gb = d; ga = t; } } g.copy(an.gunP); }
    every.push(mine.toFixed(0)); }
    if (params.has('trace')) { const lo = +params.get('trace')!, o: string[] = []; const d = createCharacter(num('skin', 0), q); dress(d); const z: Sim = { p: { ...base }, x: 0, y: 0, z: 0 }, a2 = (d as unknown as { anim: { mats: Float32Array; rig: { rest: THREE.Vector3[] }; phase: number; idleT: number } }).anim; a2.phase = num('ph', 0) / 8; a2.idleT = num('ph', 0) * 0.6; for (let i = -90; i < (lo + 0.12) * 60; i++) { const t = i / 60; Object.assign(z.p, base); z.y = 0; STATES[st](t, d, z); z.x += z.p.vx / 60; z.z += z.p.vz / 60; d.root.position.set(z.x, z.y, z.z); seen(d); d.update(1 / 60, z.p); if (t >= lo - 0.001) o.push(t.toFixed(2) + ' ' + (params.get('joints') ?? '7,8,10,11,14,20').split(',').map(Number).map((j) => { m.fromArray(a2.mats, j * 16); return names[j] + ' ' + a2.rig.rest[j].clone().multiplyScalar(1 / 2.048).applyMatrix4(m).toArray().map((x) => (x * 100).toFixed(0)).join(','); }).join('  ')); } (globalThis as Record<string, unknown>).trace = o; }
    out[st] = `${best.toFixed(1)} ${who} @${at.toFixed(2)} ph${bp}  gun ${gb.toFixed(1)} @${ga.toFixed(2)}  [${every.join(' ')}]`;
  }
  (globalThis as Record<string, unknown>).pops = out; loop(() => {});
} else if (view === 'slip') {
  const out: Record<string, string> = {};
  for (const st of ['walk', 'jog', 'sprint', 'left', 'right', 'back', 'fl', 'fr', 'bl', 'br', 'adswalk', 'adsleft', 'adsback', 'crouchwalk', 'crouchleft', 'crouchback']) {
    const c = createCharacter(num('skin', 0), q) as unknown as CharacterApi & { slip: number }, s: Sim = { p: { ...base }, x: 0, y: 0, z: 0 }; let mx = 0, sum = 0, n = 0;
    for (let i = 0; i < 240; i++) { Object.assign(s.p, base); STATES[st](0, c, s); s.x += s.p.vx / 60; s.z += s.p.vz / 60; c.root.position.set(s.x, 0, s.z); seen(c); c.update(1 / 60, s.p); if (i > 100) { mx = Math.max(mx, c.slip); sum += c.slip; n++; } }
    out[st] = `${((sum / n) * 100 * 60).toFixed(0)} cm/s correction, peak ${(mx * 100).toFixed(1)} cm`;
  }
  (globalThis as Record<string, unknown>).slip = out; loop(() => {});
} else if (view === 'crowd') {
  const d = num('dist', 12), list: { c: CharacterApi; s: Sim; st: string }[] = [], pick = ['jog', 'sprint', 'idle', 'left', 'ads', 'back', 'crouchwalk'];
  for (let i = 0; i < 25; i++) { const c = createCharacter(i % 12, q); c.setWeapon(((i % 7) + 1) as WeaponId); c.setBack((((i + 3) % 7) + 1) as WeaponId); c.setArmor(i % 4, i % 3 === 0); c.setTime(20 + i * 22); c.root.position.set(((i % 5) - 2) * 2.2, 0, -Math.floor(i / 5) * 2.2); scene.add(c.root); list.push({ c, s: { p: { ...base }, x: 0, y: 0, z: 0 }, st: pick[i % pick.length] }); }
  camera.position.set(0, 3, d); camera.lookAt(0, 0.8, -4); let ms = 0, k = 0;
  loop((dt) => { const t = performance.now(); for (const o of list) { STATES[o.st](0, o.c, o.s); o.s.p.dist = o.c.root.position.distanceTo(camera.position); o.c.update(dt, o.s.p); } ms += performance.now() - t; k++; (globalThis as Record<string, unknown>).cost = +(ms / k).toFixed(3); });
} else if (view === 'clock') {
  const { createFx } = await import('../src/render/fx');
  type Ev = { at: number; who: number; gain?: number; lose?: number; hit?: number; kill?: number };
  interface Who { skin?: number; w?: number; state?: string; time?: number; pitch?: number; vest?: number; helmet?: boolean; back?: number; d?: number; a?: number; face?: string | number; aimed?: boolean }
  interface Opts { me?: Who | null; others?: Who[]; t?: number; ev?: Ev[]; wall?: number; ground?: number; sky?: number; cam?: 'game' | 'near'; scoped?: boolean; live?: boolean; fovk?: number; /** a time booth, its middle so far ahead of me */ booth?: number; /** a smoke grenade so far ahead, thrown at the start */ smoke?: number }
  type Life = ReturnType<typeof createCharacter>; const { createBooths } = await import('../src/render/booths'), kiosk = createBooths(scene, [{ id: 1, x: 0, y: 0, z: 0, yaw: Math.PI }], q), kiosks = scene.getObjectByName('booths')!, got = new Map<number, number>();
  const mat = ground.material as THREE.MeshLambertMaterial, FACE: Record<string, number> = { front: Math.PI, back: 0, left: -Math.PI / 2, right: Math.PI / 2 };
  const fx = createFx(scene, q, () => 0), wall = new THREE.Mesh(new THREE.BoxGeometry(8, 4, 0.25), new THREE.MeshLambertMaterial({ color: 0x9a7f66 })); wall.position.y = 2; scene.add(wall);
  let cast: { c: Life; s: Sim; o: Who; yaw: number; x: number; z: number; time: number }[] = [], T = 0, opt: Opts = {}, fired = 0;
  const EYE = [1.58, 1.05], tick = (dt: number) => {
    for (const e of (opt.ev ?? []).slice(fired)) { if (e.at > T) break; fired++; const k = cast[e.who], from = new THREE.Vector3(), to = cast[e.who ? 0 : Math.min(1, cast.length - 1)];
      if (e.gain) { k.time += e.gain; k.c.gain(e.gain); k.c.setTime(k.time); } if (e.lose) { k.time = Math.max(0, k.time - e.lose); k.c.lose(e.lose); k.c.setTime(k.time); }
      from.copy(k.c.root.position).setY(k.c.root.position.y + 1.2);
      if (e.hit) { k.c.hurt(); fx.timeHit(from, to.c.toWrist, e.hit); } if (e.kill) { k.o.state = 'death'; k.s.p.dead = true; fx.timeSteal(from, to.c.toWrist, e.kill); } }
    if (cast[0]?.o.state === 'booth' && T > 0 && T < 5) { const v = (cast[0].o.time ?? 40) + Math.round(T * 18); if (v !== cast[0].time) cast[0].c.setTime((cast[0].time = v)); } kiosks.visible = opt.booth !== undefined; kiosks.position.z = -(opt.booth ?? 0); kiosk.update(dt, camera.position, cast[0]?.time ?? 300, got, T > 0 && T < 5 ? 1 : 0, T / 5);
    for (const k of cast) { Object.assign(k.s.p, base); const p = k.s.p, st = k.o.state ?? 'idle'; k.s.y = 0; STATES[st](k.o.state === 'death' ? 1 : T, k.c, k.s); const vx = p.vx, vz = p.vz, c = Math.cos(k.yaw), s = Math.sin(k.yaw); p.vx = vx * c + vz * s; p.vz = -vx * s + vz * c; p.yaw += k.yaw; p.pitch += k.o.pitch ?? 0;
      k.c.root.position.set(k.x, k.s.y, k.z); p.dist = k.o.d === undefined ? 3 : k.c.root.position.distanceTo(camera.position); seen(k.c); k.c.update(dt, p); }
    // src/game.ts camera(), standing still at the origin
    const me = cast[0]?.s.p ?? base, ads = opt.scoped ? 1 : me.ads ? 1 : 0, w = cast[0]?.o.w ?? 4, zoom = [1, 1.25, 1.3, 1.2, 1.55, 3, 5.5, 1.5][w], side = ads ? 0.48 : 0.62, up = ads ? 0.1 : 0.28, want = me.para ? 6.2 : ads ? 1.25 : 2.75, eye = EYE[me.crouch ? 1 : 0] + (me.para ? 0.4 : 0), pi = me.pitch;
    if (opt.scoped) camera.position.set(0, eye, -0.1); else camera.position.set(side, eye + up - Math.sin(pi) * want, Math.cos(pi) * want);
    camera.rotation.set(pi, 0, 0, 'YXZ'); let fov = opt.scoped ? 62 / zoom : ads ? 62 / Math.min(zoom, 1.6) : 62 + (Math.hypot(me.vx, me.vz) > 6 ? 5 : 0); const asp = innerWidth / innerHeight; if (asp > 2.05) fov *= (2.05 / asp) * 0.5 + 0.5;
    camera.fov = fov * (opt.fovk ?? 1); camera.aspect = asp; camera.near = 0.06; camera.far = 460; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); fx.update(dt, camera); T += dt;
  };
  const stage = (o: Opts) => {
    for (const k of cast) k.c.dispose(); opt = o; T = -WARM; fired = 0; mat.color.set(o.ground ?? 0x6f7048); scene.background = new THREE.Color(o.sky ?? 0x9db4b8); wall.visible = o.wall !== undefined; wall.position.z = -(o.wall ?? 0);
    cast = [o.me === null ? { d: undefined } : o.me ?? {}, ...(o.others ?? [])].map((w, i) => { const c = createCharacter(w.skin ?? i, q); c.setWeapon((w.w ?? 4) as WeaponId); c.setBack((w.back ?? 0) as WeaponId); c.setArmor(w.vest ?? 0, !!w.helmet); c.setTime(w.time ?? 272); scene.add(c.root); const a = ((w.a ?? 0) * Math.PI) / 180, d = w.d ?? 0; if (i === 0 && (o.me === null || o.scoped)) c.setVisible(false);
      return { c, s: { p: { ...base }, x: 0, y: 0, z: 0 }, o: { ...w }, yaw: typeof w.face === 'number' ? w.face : i === 0 ? 0 : FACE[w.face ?? 'front'], x: d ? 0.62 + Math.sin(a) * d : 0, z: d ? 2.75 - Math.cos(a) * d : 0, time: w.time ?? 272 }; });
    const end = o.t ?? 0.3; if (o.smoke) fx.smoke(new THREE.Vector3(0.62, 0, 2.75 - o.smoke), 12); camera.position.set(0.62, 1.86, 2.75); camera.updateMatrixWorld(); while (T < end - 1e-6) { tick(1 / 60); if (T > end - 0.2 || (T * 60) % 6 < 1) renderer.render(scene, camera); }
    sun.position.copy(SUN_DIR).multiplyScalar(30); renderer.render(scene, camera); renderer.render(scene, camera); return renderer.info.render.calls;
  };
  sun.shadow.camera.left = sun.shadow.camera.bottom = -14; sun.shadow.camera.right = sun.shadow.camera.top = 14;
  (globalThis as Record<string, unknown>).stage = stage;
  // where the camera stands as seen from a left forearm: phi = angle round the arm (0 front of the T-pose, 90 up), tilt = 90 when it looks along the arm, dir = the way to the hand on screen
  (globalThis as Record<string, unknown>).forearm = () => cast.map((k) => { const an = (k.c as unknown as { anim: { foreQ(): THREE.Quaternion } }).anim, Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), k.s.p.yaw).multiply(an.foreQ()), d = camera.position.clone().sub(k.c.wrist(new THREE.Vector3())).normalize().applyQuaternion(Q.clone().invert()), h = new THREE.Vector3(-1, 0, 0).applyQuaternion(Q).transformDirection(camera.matrixWorldInverse), u = new THREE.Vector3(0, 1, 0).applyQuaternion(Q); return { phi: Math.round(Math.atan2(d.y, -d.z) * 57.3), tilt: Math.round(Math.asin(d.x) * 57.3), hand: [h.x, h.y, h.z].map((x) => +x.toFixed(2)), up: Math.round(Math.atan2(u.y, new THREE.Vector3(0, 0, -1).applyQuaternion(Q).y) * 57.3) }; }); (globalThis as Record<string, unknown>).step = (n: number) => { for (let i = 0; i < n; i++) tick(1 / 60); renderer.render(scene, camera); };
  (globalThis as Record<string, unknown>).look = (c: number[], at = [-0.15, 1.2, -0.25], f = 40) => { camera.position.set(c[0], c[1], c[2]); camera.lookAt(at[0], at[1], at[2]); camera.fov = f; camera.updateProjectionMatrix(); };
  // cost of the clocks alone: n people from 4 to 90 m, half of them being hit all the time; ms per frame for the whole update and for the clocks
  (globalThis as Record<string, unknown>).bench = async (n = 39, frames = 600, fire = true) => {
    const { clocks } = await import('../src/render/char/hologram'), { LifeClock } = await import('../src/render/char/lifeclock');
    stage({ others: Array.from({ length: n }, (_, i) => ({ d: 4 + (i / n) ** 1.6 * 86, a: -28 + ((i * 17) % 56), skin: i % 12, w: (i % 7) + 1, time: 20 + i * 9, face: i })), t: 0.2 });
    const mesh = clocks().mesh, proto = LifeClock.prototype as unknown as { update(d: number, w: unknown): boolean }, real = proto.update; let own = 0, pack = 0, all = 0;
    proto.update = function (d, w) { const t = performance.now(), r = real.call(this, d, w); own += performance.now() - t; return r; };
    for (let f = 0; f < frames; f++) { if (fire && f % 4 === 0) for (let i = 1; i <= n; i += 2) { cast[i].c.lose(3); cast[0].c.gain(3); fx.timeHit(cast[i].c.root.position, cast[0].c.toWrist, 3); } let t = performance.now(); tick(1 / 60); all += performance.now() - t; t = performance.now(); mesh.updateMatrixWorld(); pack += performance.now() - t; if (f % 60 === 0) { renderer.render(scene, camera); await new Promise((r) => setTimeout(r)); } }
    proto.update = real; renderer.render(scene, camera); const calls = renderer.info.render.calls; mesh.visible = false; renderer.render(scene, camera); const without = renderer.info.render.calls; mesh.visible = true;
    return { people: n + 1, allMs: +(all / frames).toFixed(3), clockMs: +((own + pack) / frames).toFixed(3), packMs: +(pack / frames).toFixed(3), calls, without, instances: (mesh.geometry as THREE.InstancedBufferGeometry).instanceCount };
  };
  stage({}); let on = params.has('live'); loop((dt) => { if (on) tick(dt); }); void on;
} else {
  // the camera players really have: 3.2 m behind, 0.6 m right, 1.9 m high
  const c = createCharacter(num('skin', 0), q); dress(c); scene.add(c.root); const s = simulate(c, params.get('state') ?? 'jog', num('t', 0.3)), st = params.get('state') ?? 'jog'; let t = num('t', 0.3);
  camera.fov = num('fov', 58); camera.zoom = num('zoom', 1); camera.updateProjectionMatrix(); const live = params.has('live'), ox = num('ox', 0.6), oy = num('oy', 1.9), oz = num('oz', 3.2);
  loop((dt) => { if (live) { t += dt; Object.assign(s.p, base); STATES[st](t, c, s); s.x += s.p.vx * dt; s.z += s.p.vz * dt; c.root.position.set(s.x, s.y, s.z); c.update(dt, s.p); } const r = c.root.position; camera.position.set(r.x + ox, r.y + oy, r.z + oz); if (params.has('zoom')) camera.lookAt(r.x + 0.1, r.y + 1.05, r.z); else camera.lookAt(r.x + ox * 0.9, r.y + oy - 0.42 + base.pitch * 3, r.z - 3); sun.position.copy(r).addScaledVector(SUN_DIR, 30); sun.target.position.copy(r); });
}
document.title = SKINS[num('skin', 0)].name;
(globalThis as Record<string, unknown>).ready = true;
