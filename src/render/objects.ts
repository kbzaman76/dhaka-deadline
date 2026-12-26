/**
 * Loot, grenades, airdrops, the time rift and the king's crown. Every solid thing lives in one BatchedMesh and every glow
 * in one sprite buffer: three draw calls in all (one more for shadows on high).
 */
import * as THREE from 'three';
import { AIRDROP_FALL } from '../../shared/constants';
import { WEAPONS, type LootKind, type WeaponId } from '../../shared/items';
import type { GroundItem, ObjectsApi, V3 } from '../contracts';
import type { Quality } from '../quality';
import { DIGIT, GLOW, POP, SMOKE, STREAK } from './fx/atlas';
import { Sprites } from './fx/sprites';
import { islandGround, type GroundFn } from './fx';
import { bakedGeometry, bakedMaterial } from './objects/mesh';
import { Rift } from './objects/rift';
import { weaponGeometry } from './weapons';

const FILE = 'models/items.glb';
export const OBJECT_ASSETS: string[] = [FILE];

type RGB = readonly [number, number, number];
/** Rarity colours, display space: white, blue, violet, gold. */
export const TIER_RGB: Record<number, RGB> = { 1: [0.88, 0.93, 0.95], 2: [0.22, 0.58, 1], 3: [0.5, 0.2, 1], 4: [1, 0.72, 0.16] };
const TIME: RGB = [0.224, 1, 0.533];
const TIER: Record<string, number> = { ammo: 1, med: 2, vest1: 1, vest2: 2, vest3: 3, helmet: 2, frag: 1, smoke: 1, adren: 3 };
const SCALE: Record<string, number> = { ammo: 1.25, med: 1.15, vest1: 1.15, vest2: 1.15, vest3: 1.15, helmet: 1.15, frag: 2.3, smoke: 1.9, adren: 1.05, time: 1.15 };
const BLACK: RGB = [0, 0, 0], FUSE: RGB = [1, 0.2, 0.08], PALE: RGB = [0.8, 0.9, 0.95], STROBE: RGB = [1, 0.32, 0.14];
/** Light shaft per tier: height, width, strength. */
const SH = [0, 0.75, 1.3, 2.7, 4.4], SW = [0, 0.13, 0.17, 0.22, 0.28], SA = [0, 0.3, 0.6, 0.8, 0.9];
const HIDE = 70, HIDE_RARE = 120, NEAR = 11;
const PLANE_SPEED = 46, PLANE_H = 105, CHUTE_AT = 0.9;

interface Item { id: number; kind: LootKind; x: number; y: number; z: number; q: THREE.Quaternion; n: THREE.Vector3; s: number; tier: number; inst: number; ring: number; near: number; far: number; state: 0 | 1 | 2; k: number; ph: number }
interface Nade { id: number; inst: number; frag: boolean; x: number; y: number; z: number; px: number; py: number; pz: number; q: THREE.Quaternion; fresh: boolean; t: number }
interface Drop { id: number; x: number; y: number; z: number; t: number; opened: boolean; crate: number; chute: number; plane: number; head: number; acc: number; landed: boolean; n: THREE.Quaternion; seen: boolean }

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), A = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function createObjects(scene: THREE.Scene, q: Quality, ground: GroundFn = islandGround): ObjectsApi {
  // ------------------------------------------------------------ one batch for everything solid
  const parts: [string, THREE.BufferGeometry][] = [];
  for (let i = 1; i <= 7; i++) parts.push(['w' + i, weaponGeometry(i as WeaponId)], [`w${i}_lod`, weaponGeometry(i as WeaponId, true)]);
  for (const k of ['ammo', 'med', 'vest1', 'vest2', 'vest3', 'helmet', 'frag', 'smoke', 'adren', 'time', 'ring', 'crate', 'crate_open', 'chute', 'plane', 'crown', 'gear']) parts.push([k, bakedGeometry(FILE, k)]);
  let vtx = 0, idx = 0; for (const [, g] of parts) { vtx += g.attributes.position.count; idx += g.index!.count; }
  let cap = 384;
  const batch = new THREE.BatchedMesh(cap, vtx, idx, bakedMaterial());
  batch.name = 'objects'; batch.frustumCulled = false; batch.castShadow = q.name === 'high'; batch.receiveShadow = q.shadows; batch.sortObjects = false;
  const geo: Record<string, number> = {}; for (const [k, g] of parts) geo[k] = batch.addGeometry(g);
  let used = 0;
  const alloc = (g: string) => { if (used >= cap) { cap = Math.round(cap * 1.6); batch.setInstanceCount(cap); } used++; const i = batch.addInstance(geo[g]); batch.setVisibleAt(i, false); return i; };
  const free = (i: number) => { batch.deleteInstance(i); used--; };
  const glow = new Sprites(q.name === 'low' ? 140 : 280, q.name === 'low' ? 320 : 520);
  glow.mesh.renderOrder = 28; glow.mesh.name = 'object-glow';
  const rift = new Rift(ground);
  scene.add(batch, rift.mesh, glow.mesh);

  const crown = alloc('crown'), gears: number[] = []; for (let i = 0; i < (q.name === 'low' ? 5 : 9); i++) gears.push(alloc('gear'));
  const items = new Map<number, Item>(), nades = new Map<number, Nade>(), drops = new Map<number, Drop>();
  const cam = new THREE.Vector3(), king = new THREE.Vector3(); let kingOn = false, kingK = 0, time = 0, riftDef: { x: number; y: number; z: number; radius: number; active: boolean } | null = null, moteAcc = 0;

  // resting pose of each gun: rolled onto its side, right side up, muzzle a little high; centre and lowest point measured once
  const pose: Record<string, { q: THREE.Quaternion; o: THREE.Vector3 }> = {};
  for (let i = 1; i <= 7; i++) {
    const g = weaponGeometry(i as WeaponId, true).attributes.position, r = new THREE.Quaternion().setFromAxisAngle(X, 0.05).multiply(new THREE.Quaternion().setFromAxisAngle(Z, i === 1 ? 1.2 : 1.02)), b = new THREE.Box3();
    for (let k = 0; k < g.count; k++) b.expandByPoint(P.fromBufferAttribute(g, k).applyQuaternion(r));
    const c = b.getCenter(new THREE.Vector3()); pose['w' + i] = { q: r, o: new THREE.Vector3(-c.x, -b.min.y, -c.z) };
  }
  const slope = (x: number, y: number, z: number, out: THREE.Vector3) => {
    const e = 0.45, h = (a: number, b: number) => { const v = ground(a, b, y + 0.5); return Math.abs(v - y) > 0.5 ? y : v; };
    return out.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize();
  };
  const place = (inst: number, x: number, y: number, z: number, r: THREE.Quaternion, s: number, sy = s) => batch.setMatrixAt(inst, M.compose(P.set(x, y, z), r, S.set(s, sy, s)));
  /** Glow helper: flat disc, shaft or ball for this frame. */
  const flat = (tile: typeof GLOW, x: number, y: number, z: number, n: V3 | null, size: number, c: RGB, a: number, add: number, white = 0.3) => { const p = glow.now().at(x, y, z).rgb(c[0], c[1], c[2]); p.tile = tile; p.flat = true; if (n) { p.nx = n.x; p.ny = n.y; p.nz = n.z; } p.size = size; p.alpha = a; p.add = add; p.white = white; p.bias = 0.12; return p; };
  const shaft = (x: number, y: number, z: number, h: number, w: number, c: RGB, a: number, minAng = 0.0022, white = 0.3) => { const p = glow.now().at(x, y + h * 0.47, z).vel(0, -1, 0).rgb(c[0], c[1], c[2]); p.tile = STREAK; p.stretch = 0.01; p.minLen = h; p.size = w; p.minAng = minAng; p.alpha = a; p.add = 0.3; p.white = white; p.bias = 0.05; return p; };
  const ball = (x: number, y: number, z: number, size: number, c: RGB, a: number, minAng = 0) => { const p = glow.now().at(x, y, z).rgb(c[0], c[1], c[2]); p.tile = GLOW; p.size = size; p.alpha = a; p.add = 0.8; p.white = 0.4; p.minAng = minAng; return p; };

  const layItem = (it: Item) => {
    const g = pose[it.kind], s = it.s * it.k;
    if (g) { Q.copy(it.q).multiply(g.q); P.copy(g.o).multiplyScalar(s).applyQuaternion(it.q); batch.setMatrixAt(it.inst, M.compose(P.set(it.x + P.x, it.y + P.y + 0.005, it.z + P.z), Q, S.setScalar(s))); }
    else place(it.inst, it.x, it.y + 0.005, it.z, it.q, s);
  };

  const updateItems = () => {
    for (const it of items.values()) {
      const dx = it.x - cam.x, dy = it.y - cam.y, dz = it.z - cam.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), rare = it.tier >= 3 || it.kind === 'time';
      const want = d > HIDE ? 0 : d > NEAR ? 1 : 2;
      // far loot is drawn a little larger, in small steps, so it can still be recognised at 25 m and beyond
      const grow = d < 12 ? 1 : 1 + Math.min(9, Math.floor((d - 12) / 3.2)) * 0.085;
      if (want !== it.state || (want && grow !== it.k)) {
        it.state = want; it.k = grow; batch.setVisibleAt(it.inst, want > 0); if (it.ring >= 0) batch.setVisibleAt(it.ring, want > 0);
        if (want) { batch.setGeometryIdAt(it.inst, want === 2 ? it.near : it.far); if (it.kind !== 'time') layItem(it); }
      }
      if (d > (rare ? HIDE_RARE : HIDE)) continue;
      const fade = Math.min(1, ((rare ? HIDE_RARE : HIDE) - d) / 12), pulse = 0.85 + 0.15 * Math.sin(time * 2.4 + it.ph);
      if (it.kind === 'time') {
        const y = it.y + 0.62 * (0.7 + 0.3 * grow) + Math.sin(time * 1.7 + it.ph) * 0.06, s = it.s * grow;
        if (want) {
          place(it.inst, it.x, y, it.z, Q.setFromAxisAngle(UP, time * 1.1 + it.ph), s);
          Q2.setFromAxisAngle(A.set(0.8, 0, 0.6), 0.42); place(it.ring, it.x, y, it.z, Q2.multiply(Q.setFromAxisAngle(UP, -time * 1.6)), s * 1.25);
          flat(GLOW, it.x, it.y + 0.03, it.z, it.n, 1.2, BLACK, 0.4 * fade, 0, 0);
          flat(POP, it.x, it.y + 0.05, it.z, it.n, 1.15 + 0.1 * pulse, TIME, 0.75 * fade, 0.4);
          if (d < 28) for (let i = 0; i < 3; i++) { const a = time * 0.9 + i * 2.094 + it.ph, p = glow.now().at(it.x + Math.cos(a) * 0.52, y + Math.sin(a * 1.3) * 0.22, it.z + Math.sin(a) * 0.52).rgb(TIME[0], TIME[1], TIME[2]); p.tile = DIGIT[(((time * 3 + i * 3.3) | 0) + it.id) % 10]; p.size = 0.17; p.alpha = 0.95 * Math.min(1, (28 - d) / 8); p.add = 0.3; p.white = 0.45; }
        }
        ball(it.x, y, it.z, 1.25, TIME, 0.34 * fade * pulse, 0.008); shaft(it.x, it.y, it.z, 3.4, 0.3, TIME, 0.62 * fade);
        continue;
      }
      const c = TIER_RGB[it.tier], gun = it.near !== it.far, sz = (gun ? (it.kind === 'w1' ? 0.72 : 1.15) : 0.8) * grow;
      if (want) {
        flat(GLOW, it.x, it.y + 0.02, it.z, it.n, sz * 1.35, BLACK, (q.name === 'high' ? 0.32 : 0.5) * fade, 0, 0);
        flat(POP, it.x, it.y + 0.045, it.z, it.n, sz * 1.18, c, (it.tier === 1 ? 0.6 : 0.95) * fade * pulse, 0.3, 0.3);
      }
      const T = it.tier; shaft(it.x, it.y, it.z, SH[T] * grow, SW[T], c, SA[T] * fade * pulse, T >= 3 ? 0.0028 : 0.0021);
    }
  };

  const updateNades = (dt: number) => {
    for (const n of nades.values()) {
      const dx = n.x - n.px, dy = n.y - n.py, dz = n.z - n.pz, v = Math.sqrt(dx * dx + dy * dy + dz * dz); n.t += dt;
      if (v > 1e-4 && !n.fresh) { A.set(dz, 0, -dx); if (A.lengthSq() < 1e-9) A.set(1, 0, 0); n.q.premultiply(Q.setFromAxisAngle(A.normalize(), Math.min(0.6, v * 3.2))); }
      n.fresh = false; const s = n.frag ? 1.55 : 1.45, h = n.frag ? 0.05 : 0.075;
      A.set(0, -h * s, 0).applyQuaternion(n.q); place(n.inst, n.x + A.x, n.y + A.y + 0.03, n.z + A.z, n.q, s);
      const d = Math.hypot(n.x - cam.x, n.y - cam.y, n.z - cam.z);
      if (n.frag) { const b = 0.5 + 0.5 * Math.sin(n.t * (9 + n.t * 7)); ball(n.x, n.y + 0.06, n.z, 0.34, FUSE, 0.35 + 0.55 * b, 0.011); } else ball(n.x, n.y + 0.06, n.z, 0.25, PALE, 0.25, 0.006);
      if (v / Math.max(dt, 1e-3) > 2 && d < 90) { const p = glow.now().at(n.x - dx * 1.5, n.y + 0.05 - dy * 1.5, n.z - dz * 1.5).vel(dx, dy, dz).rgb(n.frag ? 1 : 0.85, n.frag ? 0.5 : 0.9, n.frag ? 0.25 : 0.95); p.tile = STREAK; p.stretch = 0.01; p.minLen = Math.min(1.6, v * 6); p.size = 0.07; p.minAng = 0.002; p.alpha = 0.4; p.add = 0.7; p.white = 0.2; }
      n.px = n.x; n.py = n.y; n.pz = n.z;
    }
  };

  const puff = (x: number, y: number, z: number, vx: number, vy: number, vz: number, c: RGB, s0: number, s1: number, a: number, life: number, g: number) => { const p = glow.spawn().at(x, y, z).vel(vx, vy, vz).sz(s0, s1, 1.8).rgb(c[0], c[1], c[2]); p.tile = SMOKE[(Math.random() * 4) | 0]; p.lit = 0.6; p.a = a; p.life = life; p.fadeIn = 0.25; p.hold = 0.25; p.rot = rnd(0, 6.28); p.spin = rnd(-0.3, 0.3); p.ground = g; p.soft = 0.4; p.bias = 0.2; return p; };
  const SIGNAL: RGB = [0.78, 0.075, 0.03], EARTH: RGB = [0.36, 0.27, 0.18];
  const updateDrops = (dt: number) => {
    for (const o of drops.values()) {
      const t = o.t, d = Math.hypot(o.x - cam.x, o.z - cam.z);
      // plane: overhead at t = 0
      const flying = !o.opened && t > -7 && t < 9; batch.setVisibleAt(o.plane, flying);
      if (flying) { const k = t * PLANE_SPEED, dx = -Math.sin(o.head), dz = -Math.cos(o.head); Q.setFromAxisAngle(UP, o.head).multiply(Q2.setFromAxisAngle(Z, Math.sin(time * 0.7) * 0.025)); place(o.plane, o.x + dx * k, o.y + PLANE_H + Math.sin(time * 0.9) * 0.4, o.z + dz * k, Q, 1); }
      batch.setGeometryIdAt(o.crate, geo[o.opened ? 'crate_open' : 'crate']);
      batch.setVisibleAt(o.crate, t > 0 && d < 420);
      if (t <= 0) { batch.setVisibleAt(o.chute, false); continue; }
      const land = AIRDROP_FALL, fall = Math.min(1, t / land), H = PLANE_H - 3, h = o.opened ? 0 : H * ((1 - fall) * 0.87 + 0.13 * Math.pow(1 - fall, 7));
      const open = t < CHUTE_AT ? 0 : Math.min(1, (t - CHUTE_AT) / 0.7), sw = (1 - fall) * open, drift = o.head + 1.2;
      // swing under the canopy
      const sx = Math.sin(t * 1.35) * 0.13 * sw, sz2 = Math.cos(t * 1.1) * 0.1 * sw, px = o.x + Math.sin(sx) * 2.2, pz = o.z + Math.sin(sz2) * 2.2, py = o.y + h;
      Q.setFromAxisAngle(UP, o.head + t * 0.1 * (h > 0 ? 1 : 0) + (h > 0 ? 0 : land * 0.1)); if (h > 0) Q.multiply(Q2.setFromAxisAngle(Z, sx)).multiply(Q2.setFromAxisAngle(X, sz2)); else Q.premultiply(o.n);
      if (d < 420) place(o.crate, px, py, pz, Q, 1);
      const col = Math.max(0, t - land), chuteOn = open > 0 && col < 2.6 && !o.opened && d < 420; batch.setVisibleAt(o.chute, chuteOn);
      if (chuteOn) {
        const pop = open < 1 ? open * open * (3 - 2 * open) * (1 + Math.sin(open * Math.PI) * 0.18) : 1, sag = Math.min(1, col / 1.5), breathe = 1 + Math.sin(t * 5) * 0.012;
        const wide = (0.25 + 0.75 * pop) * breathe * (1 + sag * 0.12) * (1 - Math.max(0, col - 1.8) / 0.8), tall = (1.25 - 0.25 * pop) * (1 - sag * 0.86), off = sag * 3.4;
        Q.premultiply(Q2.setFromAxisAngle(A.set(Math.cos(drift), 0, -Math.sin(drift)), sag * 0.25));
        P.set(0, 4.58 * (1 - sag * 0.88), 0); if (h > 0) P.applyQuaternion(Q);
        batch.setMatrixAt(o.chute, M.compose(P.set(px + P.x + Math.sin(drift) * off, py + P.y, pz + P.z + Math.cos(drift) * off), Q, S.set(wide, tall, wide)));
      }
      if (h > 0) { // landing marker and a strobe so the crate can be followed down
        flat(POP, o.x, o.y + 0.1, o.z, null, 4.2 + Math.sin(t * 4) * 0.3, TIER_RGB[4], 0.55 * Math.min(1, t), 0.4);
        if ((t * 1.6) % 1 < 0.16) ball(px, py + 0.2, pz, 1.4, STROBE, 0.9, 0.012);
      } else if (!o.landed) {
        o.landed = true;
        if (col < 1.5 && d < 200) for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, v = rnd(2.5, 4.5); const p = puff(o.x + Math.cos(a) * 0.8, o.y + 0.25, o.z + Math.sin(a) * 0.8, Math.cos(a) * v, rnd(0.3, 0.9), Math.sin(a) * v, EARTH, 0.5, rnd(1.4, 2.2), 0.55, rnd(0.8, 1.4), o.y - 0.05); p.drag = 2.6; }
      }
      if (!o.opened && d < 330) { // red signal smoke, leaning with the wind
        const falling = h > 0; o.acc += dt * (falling ? (q.name === 'low' ? 7 : 13) : q.name === 'low' ? 4.5 : 8);
        while (o.acc > 1) { o.acc -= 1; const far = 1 + d / 170; const p = puff(px + rnd(-0.12, 0.12), py + (falling ? 6.3 : 1.05), pz + rnd(-0.12, 0.12), Math.sin(drift) * 0.55 + rnd(-0.12, 0.12), falling ? 0.3 : rnd(2.1, 2.7), Math.cos(drift) * 0.55 + rnd(-0.12, 0.12), SIGNAL, (falling ? 0.5 : 0.42) * far, (falling ? 1.7 : rnd(2.4, 3.4)) * far, falling ? 0.5 : 0.85, (falling ? 2.2 : rnd(4, 5.4)), -9999); p.drag = 0.16; p.fadeIn = falling ? 0.1 : 0.16; p.hold = 0.06; p.fadePow = 1.3; }
        if (!falling) { ball(px, py + 1.15, pz, 0.7, STROBE, 0.55 + 0.35 * Math.sin(time * 9), 0.004); flat(POP, o.x, o.y + 0.08, o.z, null, 3 + Math.sin(time * 2) * 0.12, TIER_RGB[4], 0.6, 0.4); }
      }
    }
  };

  const updateRift = (dt: number) => {
    rift.update(dt, !!riftDef, !!riftDef?.active);
    const k = rift.strength, c = rift.u.uC.value, R = rift.u.uR.value, show = rift.u.uShow.value > 0.02, d = Math.hypot(c.x - cam.x, c.z - cam.z);
    for (let i = 0; i < gears.length; i++) {
      const g = gears[i], vis = show && d < 190; batch.setVisibleAt(g, vis); if (!vis) continue;
      const a = time * (0.1 + 0.05 * (i % 3)) * (i & 1 ? 1 : -1) + i * 2.399, r = R * (0.3 + 0.62 * ((i * 0.618) % 1)), y = 1.4 + ((i * 0.37) % 1) * 4.6 + Math.sin(time * 0.6 + i) * 0.35, s = (0.7 + 0.75 * ((i * 0.73) % 1)) * (0.35 + 0.65 * k) * rift.u.uShow.value;
      Q.setFromAxisAngle(A.set(Math.sin(i * 1.7), 0.7, Math.cos(i * 2.3)).normalize(), time * 0.35 + i).multiply(Q2.setFromAxisAngle(Z, time * (i & 1 ? 0.9 : -0.7)));
      place(g, c.x + Math.cos(a) * r, c.y + y * (0.4 + 0.6 * k), c.z + Math.sin(a) * r, Q, s);
      if (k > 0.1 && d < 90) ball(c.x + Math.cos(a) * r, c.y + y * (0.4 + 0.6 * k), c.z + Math.sin(a) * r, s * 0.9, TIME, 0.28 * k);
    }
    if (k > 0.5 && d < 130) { // digits rising like embers
      moteAcc += dt * (q.name === 'low' ? 7 : 15);
      while (moteAcc > 1) {
        moteAcc -= 1; const a = rnd(0, 6.283), r = R * Math.sqrt(Math.random()), x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, dig = Math.random() < 0.6;
        const p = glow.spawn().at(x, c.y + rnd(0, 0.8), z).vel(rnd(-0.15, 0.15), rnd(0.9, 2.1), rnd(-0.15, 0.15)).sz(dig ? rnd(0.18, 0.34) : 0.07, dig ? 0.12 : 0.03).rgb(TIME[0], TIME[1], TIME[2]); p.tile = dig ? DIGIT[(Math.random() * 11) | 0] : GLOW; p.life = rnd(1.8, 3.2); p.a = 0.85; p.add = 0.45; p.white = 0.4; p.fadeIn = 0.4; p.hold = 0.4; p.minAng = dig ? 0.004 : 0.0016;
      }
    } else moteAcc = 0;
  };

  const updateKing = (dt: number) => {
    kingK += ((kingOn ? 1 : 0) - kingK) * Math.min(1, dt * 6); const vis = kingK > 0.03; batch.setVisibleAt(crown, vis); if (!vis) return;
    const d = king.distanceTo(cam), s = Math.min(3.4, Math.max(1, d / 22)) * kingK, y = king.y + 2.12 + 0.16 * s + Math.sin(time * 2) * 0.04;
    place(crown, king.x, y, king.z, Q.setFromAxisAngle(UP, time * 0.9), s);
    ball(king.x, y + 0.12 * s, king.z, 0.95 * s, TIER_RGB[4], 0.3 * kingK); shaft(king.x, y + 0.2 * s, king.z, 16, 0.32, TIER_RGB[4], 0.42 * kingK, 0.003, 0.3);
  };

  const api: ObjectsApi = {
    addItem(i: GroundItem) {
      if (items.has(i.id)) api.removeItem(i.id);
      const gun = /^w[1-7]$/.test(i.kind), n = slope(i.x, i.y, i.z, new THREE.Vector3()), r = new THREE.Quaternion().setFromUnitVectors(UP, n).multiply(Q.setFromAxisAngle(UP, ((i.id * 2.399) % 6.283) - 3.1416));
      const near = geo[i.kind], far = gun ? geo[i.kind + '_lod'] : near;
      items.set(i.id, { id: i.id, kind: i.kind, x: i.x, y: i.y, z: i.z, q: r, n, k: 1, s: gun ? (i.kind === 'w1' ? 1.55 : i.kind === 'w2' ? 1.35 : 1.18) : SCALE[i.kind] ?? 1, tier: gun ? WEAPONS[+i.kind[1]].tier : TIER[i.kind] ?? 1, inst: alloc(i.kind), ring: i.kind === 'time' ? alloc('ring') : -1, near, far, state: 0, ph: i.id * 1.7 });
    },
    removeItem(id) { const it = items.get(id); if (!it) return; free(it.inst); if (it.ring >= 0) free(it.ring); items.delete(id); },
    clearItems() { for (const id of [...items.keys()]) api.removeItem(id); },
    addNade(id, kind) { api.removeNade(id); const inst = alloc(kind); nades.set(id, { id, inst, frag: kind === 'frag', x: 0, y: -999, z: 0, px: 0, py: 0, pz: 0, q: new THREE.Quaternion().setFromAxisAngle(X, 0.5), fresh: true, t: 0 }); },
    moveNade(id, x, y, z) { const n = nades.get(id); if (!n) return; if (n.y === -999) { n.px = x; n.py = y; n.pz = z; batch.setVisibleAt(n.inst, true); } n.x = x; n.y = y; n.z = z; },
    removeNade(id) { const n = nades.get(id); if (!n) return; free(n.inst); nades.delete(id); },
    setDrop(id, x, y, z, t, opened) {
      let o = drops.get(id);
      if (!o) { o = { id, x, y, z, t, opened, crate: alloc('crate'), chute: alloc('chute'), plane: alloc('plane'), head: (id * 2.399) % 6.283, acc: 0, landed: t > AIRDROP_FALL + 1.5, n: new THREE.Quaternion().setFromUnitVectors(UP, slope(x, y, z, A)), seen: false }; drops.set(id, o); }
      o.x = x; o.y = y; o.z = z; o.t = t; o.opened = opened;
    },
    removeDrop(id) { const o = drops.get(id); if (!o) return; free(o.crate); free(o.chute); free(o.plane); drops.delete(id); },
    setRift(r) { if (r) { if (!riftDef) riftDef = { x: 0, y: 0, z: 0, radius: 0, active: false }; riftDef.x = r.x; riftDef.y = r.y; riftDef.z = r.z; riftDef.radius = r.radius; riftDef.active = r.active; rift.set(riftDef); } else riftDef = null; },
    setKing(p) { kingOn = !!p; if (p) king.copy(p); },
    update(dt, camera) {
      time += dt; camera.getWorldPosition(cam);
      glow.step(dt);
      updateItems(); updateNades(dt); updateDrops(dt); updateRift(dt); updateKing(dt);
      glow.draw(camera);
    },
  };
  return api;
}
