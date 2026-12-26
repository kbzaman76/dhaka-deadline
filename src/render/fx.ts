/** All combat effects. Four draw calls at most: sprites, decals, shells, chips. */
import * as THREE from 'three';
import type { Surface } from '../../shared/colliders';
import { getMap } from '../../shared/map';
import { NADE_RADIUS, SMOKE_RADIUS, WEAPONS, type WeaponId } from '../../shared/items';
import type { FxApi, V3 } from '../contracts';
import type { Quality } from '../quality';
import { CLODS, DROP, FIRE, FLAME, FX_ATLAS, GLINT, GLOW, HOLE_DIRT, HOLE_METAL, HOLE_STONE, HOLE_WOOD, RIPPLE, SCORCH, SHEET, SHOCK, SMOKE, SPAT, STAR, STREAK } from './fx/atlas';
import { Decals } from './fx/decals';
import { Bits, chipGeometry, shellGeometry } from './fx/solids';
import { Sprites } from './fx/sprites';
import { Darts, Steals } from './fx/steal';
import { weaponAnchors } from './weapons';

export const FX_ASSETS: string[] = [FX_ATLAS];
/** The small sister of timeSteal, for every bullet that hits: a few glowing digits from the wound into the shooter's wrist. Pass a closure that stays the same (Fighter.toWrist), nothing is allocated then. */
export interface HitFx { timeHit(from: V3, to: () => V3, seconds: number): void }

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(a: T[]) => a[(Math.random() * a.length) | 0];
type RGB = readonly [number, number, number];
/** Linear albedo of the dust and the chips each surface throws. */
const DUST: Record<Surface, RGB> = {
  grass: [0.27, 0.225, 0.145], dirt: [0.36, 0.26, 0.165], sand: [0.68, 0.56, 0.38], road: [0.34, 0.32, 0.29], concrete: [0.66, 0.64, 0.59],
  brick: [0.62, 0.3, 0.19], metal: [0.2, 0.2, 0.2], wood: [0.56, 0.42, 0.27], water: [0.8, 0.92, 0.98], flesh: [0.13, 0.008, 0.006],
};
const CHIP: Partial<Record<Surface, RGB>> = { brick: [0.42, 0.13, 0.07], concrete: [0.42, 0.41, 0.38], road: [0.13, 0.125, 0.115], wood: [0.5, 0.32, 0.16], dirt: [0.13, 0.08, 0.045], grass: [0.09, 0.065, 0.035] };
/** star size, side vents, brass size [radius, half length] */
const FLASH: Record<number, { s: number; vent: number; n: number; shell: [number, number]; red?: boolean }> = {
  1: { s: 0.34, vent: 0, n: 0, shell: [0.0052, 0.011] }, 2: { s: 0.36, vent: 0.2, n: 2, shell: [0.0052, 0.011] }, 3: { s: 0.78, vent: 0.3, n: 3, shell: [0.0105, 0.031], red: true },
  4: { s: 0.56, vent: 0.36, n: 2, shell: [0.006, 0.02] }, 5: { s: 0.5, vent: 0.48, n: 4, shell: [0.006, 0.024] }, 6: { s: 0.86, vent: 0.95, n: 4, shell: [0.0105, 0.05] }, 7: { s: 0.62, vent: 0.38, n: 3, shell: [0.006, 0.022] },
};

class Tracer { on = false; t = 0; ax = 0; ay = 0; az = 0; dx = 0; dy = 0; dz = 1; len = 1; speed = 300; tail = 6; w = 0.03; r = 1; g = 0.8; b = 0.4; a = 1 }
class Screen { on = false; x = 0; y = 0; z = 0; left = 0; acc = 0 }

/** Height of the ground (or floor) under a point, at most `top`. Defaults to the island; previews pass their own. */
export type GroundFn = (x: number, z: number, top: number) => number;
export const islandGround: GroundFn = (x, z, top) => getMap().col.ground(x, z, top, 0.05);

export function createFx(scene: THREE.Scene, q: Quality, ground: GroundFn = islandGround): FxApi & HitFx {
  const K = q.fx;
  const S = new Sprites(Math.round(420 + 900 * K), Math.round(260 + 260 * K));
  const decals = new Decals(q.name === 'low' ? 40 : q.name === 'mid' ? 80 : 140);
  const brass = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.35 });
  const shells = new Bits(shellGeometry(), brass, q.name === 'low' ? 14 : 40, 0.42, false);
  const chips = new Bits(chipGeometry(), new THREE.MeshLambertMaterial({ color: 0xffffff }), Math.round(130 * K), 0.3, q.name === 'high');
  const steals = new Steals(S, K), darts = new Darts(S, K);
  scene.add(decals.mesh, shells.mesh, chips.mesh, S.mesh);
  const tracers: Tracer[] = []; for (let i = 0; i < 72; i++) tracers.push(new Tracer());
  const screens: Screen[] = []; for (let i = 0; i < 8; i++) screens.push(new Screen());
  const cam = new THREE.Vector3(0, 1e6, 0), N = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3();
  let nextTracer = 0;

  /** Particle budget at a distance: fewer beyond 35 m, at least one. */
  const cnt = (n: number, d: number) => Math.max(1, Math.round(n * K * (d < 35 ? 1 : d < 80 ? 0.6 : 0.35)));
  const basis = (n: V3) => { N.copy(n); if (N.lengthSq() < 0.01) N.copy(UP); N.normalize(); T.crossVectors(Math.abs(N.y) > 0.95 ? B.set(1, 0, 0) : UP, N).normalize(); B.crossVectors(N, T); };
  /** Unit-ish direction in a cone about N into D; spread 0 = straight, 1 = hemisphere. */
  const cone = (spread: number) => { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * spread; return D.copy(N).multiplyScalar(1 - r * 0.6).addScaledVector(T, Math.cos(a) * r).addScaledVector(B, Math.sin(a) * r); };
  const dust = (x: number, y: number, z: number, c: RGB, s0: number, s1: number, a: number, life: number) => {
    const p = S.spawn().at(x, y, z).sz(s0, s1, 2.6).rgb(c[0], c[1], c[2]);
    p.tile = pick(SMOKE); p.lit = 0.55; p.a = a; p.life = life; p.rot = Math.random() * 6.283; p.spin = rnd(-0.7, 0.7); p.drag = 3; p.hold = 0.12; p.bias = 0.12; p.fadeIn = 0.02; return p;
  };
  const spark = (x: number, y: number, z: number, v: number, w: number, life: number, r = 1, g = 0.72, b = 0.32) => {
    const p = S.spawn().at(x, y, z).vel(D.x * v, D.y * v, D.z * v).sz(w, w * 0.4).rgb(r, g, b).to(1, 0.32, 0.08);
    p.tile = STREAK; p.stretch = 0.028; p.minLen = w * 2.5; p.grav = 9; p.drag = 1.4; p.life = life; p.add = 1; p.minAng = 0.0013; p.hold = 0.5; p.bias = 0.05; return p;
  };

  const splash = (x: number, y: number, z: number, k: number, d: number) => {
    const c = DUST.water, crown = k > 0.6 ? 6 : 2;
    // a central jet and a crown of sheets leaning outwards
    for (let i = 0; i <= crown; i++) {
      const jet = i === crown, a = (i / crown) * 6.283 + Math.random() * 0.5, o = jet ? 0 : rnd(0.55, 0.95), up2 = jet ? 1 : rnd(0.75, 1.05), h = (jet ? 1.15 : rnd(0.6, 0.85)) * k;
      const p = S.spawn().at(x + Math.cos(a) * o * h * 0.42, y + up2 * h * 0.42, z + Math.sin(a) * o * h * 0.42).vel(Math.cos(a) * o * 1.6 * k, up2 * 1.7 * k, Math.sin(a) * o * 1.6 * k).sz(0.24 * k, (jet ? 0.5 : 0.62) * k, 2).rgb(c[0], c[1], c[2]);
      p.tile = SHEET; p.lit = 0.4; p.stretch = 0.02; p.minLen = h; p.grav = 5.5; p.life = 0.38 + 0.12 * k; p.a = 0.8; p.hold = 0.2; p.ground = y - 0.02; p.soft = 0.1;
    }
    for (let i = 0, n = cnt(16 * k, d); i < n; i++) { const a = Math.random() * 6.283, v = rnd(0.5, 1.7) * Math.sqrt(k); const p = S.spawn().at(x, y + 0.05, z).vel(Math.cos(a) * v, rnd(1.8, 4.2) * Math.sqrt(k), Math.sin(a) * v).sz(rnd(0.03, 0.07) * Math.sqrt(k), 0.02).rgb(0.8, 0.9, 0.93); p.tile = DROP; p.lit = 0.5; p.grav = 11; p.life = rnd(0.4, 0.7); p.a = 0.85; p.hold = 0.6; p.minAng = 0.0012; p.ground = y - 0.02; p.soft = 0.03; p.stretch = 0.02; }
    for (let i = 0; i < 2; i++) { const p = S.spawn().at(x, y + 0.03, z).sz(0.15 * k, (1.3 + i * 0.7) * k, 2).rgb(0.85, 0.95, 1); p.tile = RIPPLE; p.flat = true; p.t = -i * 0.16; p.life = 0.9; p.a = 0.5; p.add = 0.55; p.bias = 0.1; }
    const m = dust(x, y + 0.15 * k, z, [0.75, 0.84, 0.87], 0.2 * k, 0.8 * k, 0.4, 0.5); m.ground = y - 0.03;
  };

  const api: FxApi & HitFx = {
    tracer(from, to, w, self) {
      const t = tracers[nextTracer]; nextTracer = (nextTracer + 1) % tracers.length;
      const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, len = Math.hypot(dx, dy, dz); if (len < 1.5) return;
      const cls = WEAPONS[w]?.cls, big = cls === 'sniper' ? 1.8 : cls === 'dmr' ? 1.25 : cls === 'shotgun' ? 0.62 : cls === 'pistol' || cls === 'smg' ? 0.85 : 1;
      t.on = true; t.ax = from.x; t.ay = from.y; t.az = from.z; t.dx = dx / len; t.dy = dy / len; t.dz = dz / len; t.len = len;
      t.speed = cls === 'sniper' ? 420 : cls === 'shotgun' ? 190 : 290; t.tail = (cls === 'shotgun' ? 2.2 : cls === 'sniper' ? 16 : 6.5) * (self ? 1 : 1.25); t.w = 0.03 * big; t.t = Math.random() * 0.006;
      if (self) { t.r = 1; t.g = 0.82; t.b = 0.42; t.a = 0.85; } else { t.r = 1; t.g = 0.52; t.b = 0.14; t.a = 1; }
      if (cls === 'sniper') { // vapour trail that hangs for a moment
        const p = S.spawn().at(from.x + dx / 2, from.y + dy / 2, from.z + dz / 2).vel(t.dx * 0.001, t.dy * 0.001, t.dz * 0.001).sz(0.035, 0.16).rgb(0.85, 0.88, 0.9); p.tile = GLOW; p.stretch = 1; p.minLen = len * 1.25; p.a = 0.26; p.life = 0.75; p.add = 0.7; p.minAng = 0.0016;
      }
    },
    muzzle(pos, dir, w, self) {
      const f = FLASH[w] ?? FLASH[4], d = cam.distanceTo(pos), far = self ? 1 : 1 + Math.min(1.1, d * 0.018), s = f.s * far;
      const { x, y, z } = pos;
      let p = S.spawn().at(x + dir.x * s * 0.12, y + dir.y * s * 0.12, z + dir.z * s * 0.12).sz(s * 1.25, s * 0.95).rgb(1, 0.66, 0.24); p.tile = STAR; p.rot = Math.random() * 6.283; p.life = 0.05; p.add = 0.9; p.fadePow = 0.6; p.bias = 0.12; p.minAng = 0.006;
      p = S.spawn().at(x, y, z).sz(s * 2.6, s * 3.2).rgb(1, 0.52, 0.16); p.tile = GLOW; p.life = 0.075; p.a = self ? 0.34 : 0.5; p.add = 1; p.bias = 0.2;
      // forward tongue
      const L = s * (f.n ? 1.25 : 0.9); p = S.spawn().at(x + dir.x * L * 0.46, y + dir.y * L * 0.46, z + dir.z * L * 0.46).vel(dir.x * 0.01, dir.y * 0.01, dir.z * 0.01).sz(s * 0.62, s * 0.5).rgb(1, 0.58, 0.18); p.tile = FLAME; p.stretch = 1; p.minLen = L; p.life = 0.045; p.add = 0.85; p.bias = 0.1;
      if (f.vent) { // side vents, swept slightly forward
        basis(dir);
        for (let i = 0; i < f.n; i++) {
          const a = f.n === 2 ? (i ? Math.PI : 0) : f.n === 3 ? [0.4, Math.PI - 0.4, Math.PI / 2][i] : (i >> 1) * Math.PI + (i & 1 ? 0.42 : -0.42), v = f.vent * far * rnd(0.8, 1.15);
          D.copy(T).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)).addScaledVector(N, 0.42).normalize();
          p = S.spawn().at(x + D.x * v * 0.5, y + D.y * v * 0.5, z + D.z * v * 0.5).vel(D.x * 0.01, D.y * 0.01, D.z * 0.01).sz(v * 0.42, v * 0.34).rgb(1, 0.55, 0.16); p.tile = FLAME; p.stretch = 1; p.minLen = v; p.life = 0.045; p.add = 0.85; p.bias = 0.1;
        }
      }
      if (d < 45) { // a breath of smoke
        for (let i = 0, n = w === 3 || w === 6 ? 3 : 1; i < n; i++) { const v = rnd(0.8, 2) * (n > 1 ? 1.8 : 1); const m = dust(x + dir.x * 0.1, y + dir.y * 0.1, z + dir.z * 0.1, [0.55, 0.54, 0.52], 0.06, (n > 1 ? 0.7 : 0.34) * rnd(0.8, 1.2), n > 1 ? 0.24 : 0.13, rnd(0.35, 0.6)); m.vel(dir.x * v + rnd(-0.2, 0.2), dir.y * v + 0.35, dir.z * v + rnd(-0.2, 0.2)); m.t = -0.02; }
        if (w === 3 || w === 6) { N.copy(dir); basis(dir); for (let i = 0, n = cnt(7, d); i < n; i++) { cone(0.35); spark(x, y, z, rnd(6, 13), 0.018, rnd(0.08, 0.2)); } }
      }
    },
    shell(pos, yaw, w) {
      if (!w || cam.distanceTo(pos) > 28) return;
      // pos is the muzzle: step back along the barrel to the ejection port
      const a = weaponAnchors(w), back = a.eject.z - a.muzzle.z, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw), f = FLASH[w];
      const x = pos.x - fx * back + rx * 0.03, y = pos.y + a.eject.y - a.muzzle.y, z = pos.z - fz * back + rz * 0.03, v = rnd(1.5, 2.3), b = rnd(-0.7, 0.1);
      const c: RGB = f.red ? [0.62, 0.07, 0.05] : [0.95, 0.62, 0.24];
      // slightly larger than life so the brass reads from the shoulder camera
      shells.add(x, y, z, rx * v + fx * b, rnd(1.7, 2.5), rz * v + fz * b, f.shell[0] * 1.45, f.shell[1] / f.shell[0], ground(x, z, y), w === 6 ? 2.4 : 1.5, c[0], c[1], c[2], 26);
    },
    impact(pos, normal, surf) {
      const d = cam.distanceTo(pos), { x, y, z } = pos; basis(normal);
      const up = N.y > 0.5, g = up ? y - 0.02 : -9999, c = DUST[surf];
      if (surf === 'water') { splash(x, y, z, 0.8, d); return; }
      if (surf === 'flesh') { api.blood(pos, normal, false); return; }
      if (surf === 'metal') {
        let p = S.spawn().at(x + N.x * 0.03, y + N.y * 0.03, z + N.z * 0.03).sz(0.34, 0.1).rgb(1, 0.8, 0.45); p.tile = GLINT; p.rot = Math.random() * 3; p.life = 0.08; p.add = 1; p.minAng = 0.006;
        p = S.spawn().at(x, y, z).sz(0.4, 0.55).rgb(1, 0.55, 0.2); p.tile = GLOW; p.life = 0.1; p.a = 0.55; p.add = 1;
        for (let i = 0, n = cnt(16, d); i < n; i++) { cone(0.95); spark(x, y, z, rnd(2.5, 10), rnd(0.018, 0.032), rnd(0.18, 0.55)); }
        const m = dust(x + N.x * 0.05, y + N.y * 0.05, z + N.z * 0.05, [0.4, 0.4, 0.4], 0.05, 0.3, 0.25, 0.4); m.vel(N.x * 0.7, N.y * 0.7 + 0.3, N.z * 0.7);
        decals.add(pos, N, rnd(0.085, 0.11), HOLE_METAL, 0.42, 0.42, 0.42, 14);
        return;
      }
      const soft = surf === 'grass' || surf === 'dirt' || surf === 'sand', wood = surf === 'wood', k = soft ? 1.15 : 1;
      // a quick jet out of the hole, then a slower cloud
      for (let i = 0, n = soft ? 3 : 2; i < n; i++) {
        const v = (soft ? rnd(2.2, 4) : rnd(1.8, 3.2)) * (1 - i * 0.22); cone(0.22);
        const p = S.spawn().at(x + D.x * 0.06, y + D.y * 0.06, z + D.z * 0.06).vel(D.x * v, D.y * v, D.z * v).sz(0.09 * k, (soft ? 0.46 : 0.42) * k, 2).rgb(c[0], c[1], c[2]);
        p.tile = pick(SMOKE); p.lit = 0.55; p.stretch = 0.05; p.minLen = 0.5 * k; p.drag = 5; p.grav = 2; p.life = rnd(0.28, 0.42); p.a = wood ? 0.6 : 0.92; p.ground = g; p.soft = 0.08; p.bias = 0.1;
      }
      for (let i = 0, n = cnt(wood ? 2 : 4, d); i < n; i++) { cone(0.7); const m = dust(x + D.x * 0.12, y + D.y * 0.12, z + D.z * 0.12, c, 0.14, rnd(0.7, 1.15) * (surf === 'sand' ? 1.25 : 1) * k, wood ? 0.4 : 0.62, rnd(0.7, 1.2)); m.vel(D.x * 2.2, D.y * 2.2 + 0.25, D.z * 2.2); m.ground = g; m.soft = 0.15; }
      if (soft) { // clods
        const p = S.spawn().at(x, y + 0.08, z).vel(N.x * 2.2, N.y * 2.2 + 1.2, N.z * 2.2).sz(0.16, 0.5).rgb(c[0] * 0.6, c[1] * 0.6, c[2] * 0.6); p.tile = CLODS; p.lit = 1; p.rot = Math.random() * 6; p.grav = 9; p.life = 0.42; p.hold = 0.5; p.ground = g; p.soft = 0.05;
      }
      const cc = CHIP[surf];
      const fl = up ? y : cc && d < 40 ? ground(x + N.x * 0.6, z + N.z * 0.6, y) : 0;
      if (cc && d < 40) for (let i = 0, n = cnt(soft ? 3 : wood ? 5 : 6, d); i < n; i++) {
        cone(0.8); const v = rnd(1.4, 4.2), j = rnd(0.75, 1.2);
        chips.add(x + N.x * 0.02, y + N.y * 0.02, z + N.z * 0.02, D.x * v, D.y * v + 1, D.z * v, wood ? rnd(0.008, 0.013) : rnd(0.013, 0.032), wood ? rnd(4, 9) : 1, fl, rnd(0.6, 1.1), cc[0] * j, cc[1] * j, cc[2] * j, 16);
      }
      if (surf === 'brick' || surf === 'concrete' || surf === 'road') decals.add(pos, N, rnd(0.13, 0.19), HOLE_STONE, c[0] * 1.5, c[1] * 1.5, c[2] * 1.5, 14);
      else if (wood) decals.add(pos, N, rnd(0.1, 0.14), HOLE_WOOD, 0.62, 0.44, 0.27, 14);
      else decals.add(pos, N, rnd(0.16, 0.24), HOLE_DIRT, c[0], c[1], c[2], 9);
    },
    blood(pos, dir, head) {
      const d = cam.distanceTo(pos), { x, y, z } = pos, k = head ? 1.3 : 1, c = DUST.flesh; basis(dir);
      for (let i = 0, n = cnt(head ? 5 : 4, d) + 1; i < n; i++) {
        cone(0.7); const v = rnd(0.5, 2.4) * (i % 3 ? 1 : -0.35);
        const m = dust(x, y, z, c, 0.05 * k, rnd(0.2, 0.42) * k, 0.8, rnd(0.28, 0.5)); m.vel(D.x * v, D.y * v + 0.25, D.z * v); m.grav = 1.2; m.drag = 5; m.minAng = 0.004; m.hold = 0.05;
      }
      const p = S.spawn().at(x + dir.x * 0.08, y + dir.y * 0.08, z + dir.z * 0.08).vel(dir.x * 0.8, dir.y * 0.8 - 0.2, dir.z * 0.8).sz(0.1 * k, 0.42 * k, 2.4).rgb(c[0] * 1.2, c[1], c[2]); p.tile = SPAT; p.lit = 1; p.rot = Math.random() * 6; p.life = 0.22; p.a = 0.9; p.bias = 0.15;
      for (let i = 0, n = cnt(head ? 7 : 4, d); i < n; i++) { cone(0.85); const v = rnd(1.2, 3.6) * k; const b = S.spawn().at(x, y, z).vel(D.x * v, D.y * v + 0.8, D.z * v).sz(rnd(0.014, 0.028), 0.01).rgb(c[0], c[1], c[2]); b.tile = DROP; b.lit = 1; b.stretch = 0.03; b.grav = 10; b.life = rnd(0.25, 0.5); b.hold = 0.6; b.bias = 0.05; }
    },
    explosion(pos) {
      const { x, y, z } = pos, d = cam.distanceTo(pos), g = y - 0.05, R = NADE_RADIUS;
      // flash
      let p = S.spawn().at(x, y + 0.7, z).sz(5, 11).rgb(1, 0.82, 0.5); p.tile = GLOW; p.life = 0.13; p.add = 1; p.bias = 1.5;
      p = S.spawn().at(x, y + 0.6, z).sz(3.4, 5.2).rgb(1, 0.8, 0.42); p.tile = STAR; p.rot = Math.random() * 6; p.life = 0.1; p.add = 0.9; p.bias = 1;
      // shock ring on the ground and one thin sphere edge in the air
      p = S.spawn().at(x, y + 0.12, z).sz(1.2, R * 2.1, 2.6).rgb(0.95, 0.88, 0.78); p.tile = SHOCK; p.flat = true; p.life = 0.3; p.a = 0.4; p.add = 0.75; p.white = 0.2; p.bias = 0.8;
      // fireball: hot core billows that cool into soot
      for (let i = 0, n = Math.round(6 + 6 * K); i < n; i++) {
        const a = i * 2.399 + Math.random(), e = Math.random(), v = rnd(2.2, 5.6), h = i / n;
        p = S.spawn().at(x + Math.cos(a) * 0.35, y + 0.35 + e * 0.5, z + Math.sin(a) * 0.35).vel(Math.cos(a) * v * (1 - e * 0.55), 1.4 + e * 4.4, Math.sin(a) * v * (1 - e * 0.55)).sz(0.9, rnd(2.3, 3.3), 3).rgb(1, 0.6 + 0.16 * h, 0.2).to(0.55, 0.1, 0.02); p.white = 0.6;
        p.tile = pick(FIRE); p.rot = Math.random() * 6.283; p.spin = rnd(-1.4, 1.4); p.drag = 4.2; p.grav = -1.6; p.life = rnd(0.4, 0.78); p.add = 0.35; p.hold = 0.25; p.ground = g; p.soft = 0.3; p.bias = 0.7;
      }
      // soot column
      for (let i = 0, n = Math.round(7 + 9 * K); i < n; i++) {
        const a = i * 2.399, h = Math.pow(i / n, 1.5), r = 1.3 * (1 - h) + 0.2, t = 0.09 + 0.07 * Math.random();
        p = S.spawn().at(x + Math.cos(a) * r, y + 0.4 + h * 1.4, z + Math.sin(a) * r).vel(Math.cos(a) * 1.9 * (1 - h), 0.3 + h * 5.6, Math.sin(a) * 1.9 * (1 - h)).sz(1.3, rnd(2.3, 3.3) + h * 0.8, 2.4).rgb(t, t * 0.9, t * 0.8).to(t * 2.1, t * 2, t * 1.9);
        p.tile = SMOKE[i & 3]; p.lit = 0.8; p.t = -0.16 - Math.random() * 0.14; p.rot = Math.random() * 6.283; p.spin = rnd(-0.35, 0.35); p.drag = 1.7; p.grav = -0.55 * h; p.life = rnd(1.9, 3.2); p.a = 0.9; p.fadeIn = 0.3; p.hold = 0.2; p.ground = g - 0.3; p.soft = 0.7; p.bias = 0.5;
      }
      // stem: keeps the middle of the column filled as the cap rises away from the skirt
      for (let i = 0, n = Math.round(3 + 3 * K); i < n; i++) {
        const h = (i + 0.5) / n, t = 0.1 + 0.06 * Math.random();
        p = S.spawn().at(x + rnd(-0.3, 0.3), y + 0.5 + h * 1.1, z + rnd(-0.3, 0.3)).vel(rnd(-0.35, 0.35), 0.5 + h * 2.6, rnd(-0.35, 0.35)).sz(1.5, rnd(2.4, 3), 2.2).rgb(t, t * 0.9, t * 0.8).to(t * 2.1, t * 2, t * 1.9);
        p.tile = SMOKE[(i + 1) & 3]; p.lit = 0.8; p.t = -0.2 - Math.random() * 0.1; p.rot = Math.random() * 6.283; p.spin = rnd(-0.3, 0.3); p.drag = 1.5; p.life = rnd(2, 3); p.a = 0.85; p.fadeIn = 0.3; p.hold = 0.2; p.ground = g - 0.3; p.soft = 0.7; p.bias = 0.45;
      }
      // dust skirt running out along the ground
      for (let i = 0, n = Math.round(9 + 9 * K); i < n; i++) {
        const a = (i / n) * 6.283 + Math.random() * 0.3, v = rnd(6, 11); const m = dust(x + Math.cos(a) * 0.6, y + 0.3, z + Math.sin(a) * 0.6, DUST.dirt, 0.6, rnd(1.7, 2.6), 0.6, rnd(0.7, 1.3)); m.vel(Math.cos(a) * v, rnd(0.2, 1), Math.sin(a) * v); m.drag = 3.4; m.ground = g; m.soft = 0.5; m.bias = 0.4;
      }
      N.copy(UP); basis(UP);
      for (let i = 0, n = cnt(26, d); i < n; i++) { cone(1.05); const s = spark(x, y + 0.3, z, rnd(7, 19), rnd(0.035, 0.07), rnd(0.35, 0.9), 1, 0.78, 0.36); s.drag = 1.8; s.stretch = 0.035; s.minAng = 0.002; }
      for (let i = 0, n = Math.round(22 * K); i < n; i++) { cone(0.85); const v = rnd(5, 12); chips.add(x, y + 0.2, z, D.x * v, D.y * v, D.z * v, rnd(0.03, 0.085), 1, y, rnd(1.2, 2.2), 0.1, 0.075, 0.05, 12); }
      for (let i = 0; i < 3; i++) { cone(0.6); p = S.spawn().at(x, y + 0.4, z).vel(D.x * 6, D.y * 6 + 1, D.z * 6).sz(0.8, 2.4).rgb(0.2, 0.14, 0.085); p.tile = CLODS; p.lit = 1; p.rot = Math.random() * 6; p.grav = 10; p.life = 0.8; p.hold = 0.5; p.ground = g; }
      // lay the scorch along the slope
      const e = 1.4, h = (a: number, b: number) => { const v = ground(a, b, y + 1); return Math.abs(v - y) > 1.6 ? y : v; };
      N.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize();
      decals.add(T.set(x, h(x, z) + 0.03, z), N, 5.2, SCORCH, 0.16, 0.13, 0.1, 26);
    },
    smoke(pos, seconds) {
      if (seconds <= 0.2) return;
      let s = screens.find((q2) => !q2.on); if (!s) { s = screens[0]; for (const o of screens) if (o.left < s.left) s = o; }
      s.on = true; s.x = pos.x; s.y = pos.y; s.z = pos.z; s.left = seconds; s.acc = 0;
      // Every puff glides from the canister to its own place in the dome, so the cloud covers SMOKE_RADIUS in ~1.5 s and
      // holds. Two layers: a shell that gives the lit, lumpy outline and a dense core that no gap shows through.
      const n = q.name === 'low' ? 34 : q.name === 'mid' ? 44 : 56, R = SMOKE_RADIUS;
      for (let i = 0; i < n; i++) {
        const core = i < n * 0.3, k = (i + 0.5) / n, h = core ? Math.random() * 0.55 : Math.pow(k, 0.9) * 0.98, a = i * 2.399, ring = Math.sqrt(1 - h * h) * (core ? 0.45 : 0.78);
        const p = S.spawn().at(pos.x, pos.y + 0.2, pos.z), late = Math.random() * 0.35;
        p.tx = pos.x + Math.cos(a) * ring * R; p.tz = pos.z + Math.sin(a) * ring * R; p.ty = pos.y + 0.5 + h * R * 0.68; p.seek = rnd(1.7, 2.6);
        p.vel(rnd(-0.05, 0.09), rnd(0, 0.035), rnd(-0.05, 0.05)); p.sz(0.8, rnd(4.6, 5.8) * (core ? 1.1 : 1), 26);
        const t = rnd(0.5, 0.56) + h * 0.16; p.rgb(t * 0.97, t, t * 1.03);
        p.tile = SMOKE[i & 3]; p.lit = 0.6; p.t = -late; p.life = Math.max(0.6, seconds - Math.random() * 1.4); p.fadeIn = 0.3; p.hold = Math.max(0, 1 - 2.6 / p.life); p.a = 0.97; p.rot = Math.random() * 6.283; p.spin = rnd(-0.13, 0.13); p.ground = pos.y - 0.5; p.soft = 1.3; p.bias = 0.5;
      }
    },
    timeSteal(from, to, seconds) { steals.start(from, to, seconds); },
    timeHit(from, to, seconds) { darts.start(from, to, seconds); },
    puff(pos, surf, size) {
      const d = cam.distanceTo(pos); if (d > 70) return;
      if (surf === 'water') { splash(pos.x, pos.y, pos.z, Math.max(0.35, size), d); return; }
      const c = DUST[surf], hard = surf === 'metal' || surf === 'wood' || surf === 'concrete' || surf === 'brick', big = size > 0.6, n = big ? cnt(9 * size, d) : cnt(2, d);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + Math.random(), v = (big ? rnd(1.2, 2.4) : rnd(0.15, 0.5)) * size;
        const m = dust(pos.x + Math.cos(a) * 0.12, pos.y + 0.07, pos.z + Math.sin(a) * 0.12, c, 0.12 * size + 0.05, rnd(0.55, 0.9) * (0.35 + size * 0.75), (hard ? 0.22 : 0.42) * (big ? 1 : 0.75), rnd(0.45, 0.85)); m.vel(Math.cos(a) * v, rnd(0.15, 0.5) * size, Math.sin(a) * v); m.ground = pos.y - 0.02; m.soft = 0.14;
      }
      if (big && !hard) { const p = S.spawn().at(pos.x, pos.y + 0.1, pos.z).vel(0, 1.6, 0).sz(0.4, 0.9).rgb(c[0] * 0.6, c[1] * 0.6, c[2] * 0.6); p.tile = CLODS; p.lit = 1; p.grav = 8; p.life = 0.38; p.hold = 0.4; p.ground = pos.y; p.soft = 0.05; }
    },
    update(dt, camera) {
      camera.getWorldPosition(cam);
      S.step(dt); decals.update(dt); shells.update(dt); chips.update(dt); steals.update(dt, camera); darts.update(dt);
      for (const t of tracers) {
        if (!t.on) continue;
        t.t += dt; const h = t.t * t.speed, head = Math.min(t.len, h), tail = Math.max(0, h - t.tail);
        if (tail >= t.len - 0.05) { t.on = false; continue; }
        const L = Math.max(0.3, head - tail), m = (head + tail) / 2, x = t.ax + t.dx * m, y = t.ay + t.dy * m, z = t.az + t.dz * m, fade = t.a * (0.55 + 0.45 * Math.min(1, L / t.tail));
        let p = S.now().at(x, y, z).vel(t.dx, t.dy, t.dz).rgb(t.r, t.g, t.b); p.tile = STREAK; p.stretch = 0.01; p.minLen = L; p.size = t.w; p.minAng = 0.0026; p.alpha = fade; p.add = 0.35; p.white = 0.7; p.bias = 0.05;
        p = S.now().at(x, y, z).vel(t.dx, t.dy, t.dz).rgb(t.r, t.g * 0.7, t.b * 0.5); p.tile = STREAK; p.stretch = 0.01; p.minLen = L * 1.05; p.size = t.w * 4.5; p.minAng = 0.007; p.alpha = fade * 0.42; p.add = 0.55; p.white = 0; p.bias = 0.02;
      }
      for (const s of screens) if (s.on && (s.left -= dt) <= 0) s.on = false;
      S.draw(camera);
    },
  };
  return api;
}
