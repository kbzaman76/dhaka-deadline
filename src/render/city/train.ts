/**
 * The trains of MRT Line 6. Where they are comes from shared/map/dhaka/train-path.ts (pure, from world time), this file only draws them: at most three draw calls
 * (cab cars, middle cars, far cars) for all trains together. No colliders: what a train does to people is trainDamage() on the server.
 */
import * as THREE from 'three';
import { CARS, CAR_HALF, CAR_LEN, CAR_PITCH, METRO_LEN, RAIL_Y, TRAINS, TRAIN_HALF, metroAt, metroNear, trackU, trainsAt, type MetroAt, type TrainPos } from '../../../shared/map/dhaka/train-path';
import type { City } from '../../../shared/map/dhaka/city';
import type { Quality } from '../../quality';

export interface TrainApi {
  /** now = world time in seconds, the same clock the server uses for trainDamage(). */
  update(now: number, camPos: { x: number; y: number; z: number }): void;
  /** Nearest point of the nearest train after the last update: for rail noise (speed), brakes (slowing) and the horn. dist is Infinity when there is no train. */
  readonly near: { x: number; y: number; z: number; dist: number; speed: number; slowing: boolean };
  dispose(): void;
}
type V = [number, number, number];
const SILVER = 0xaab1b2, SILVER_LO = 0x8f9798, GREEN = 0x14694a, RED = 0xc23a33, WHITE = 0xeef0ec, GLASS = 0x11181b, DARK = 0x24282a, ROOF = 0xa3aaa9;
/** Glow codes: head and tail lamps depend on the direction of travel, 3 = lit saloon behind the glass, 4 = destination display. */
const HEAD = 1, TAIL = 2, SALOON = 3, LED = 4;

class Geo {
  p: number[] = []; n: number[] = []; c: number[] = []; g: number[] = []; ix: number[] = []; private col = new THREE.Color();
  /** Corners counter-clockwise seen from outside; hexHi and glowHi colour the last two corners. */
  quad(a: V, b: V, c: V, d: V, hex: number, glow = 0, hexHi = hex, glowHi = glow) {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const i = this.p.length / 3; [a, b, c, d].forEach((v, k) => { this.p.push(...v); this.n.push(nx, ny, nz); this.col.setHex(k < 2 ? hex : hexHi); this.c.push(this.col.r, this.col.g, this.col.b); this.g.push(k < 2 ? glow : glowHi); }); this.ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** Box between two corners; skip lists faces left out: x X y Y z Z. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, hex: number, skip = '') {
    if (!skip.includes('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], hex); if (!skip.includes('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], hex);
    if (!skip.includes('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], hex); if (!skip.includes('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], hex);
    if (!skip.includes('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], hex); if (!skip.includes('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], hex);
  }
  /** Wall panel on both sides of the car, x0..x1, y0..y1, w0 and w1 = half width at the bottom and top. */
  side(x0: number, x1: number, y0: number, y1: number, w0: number, hex: number, w1 = w0, glow = 0, hexHi = hex, glowHi = glow) { this.quad([x0, y0, w0], [x1, y0, w0], [x1, y1, w1], [x0, y1, w1], hex, glow, hexHi, glowHi); this.quad([x1, y0, -w0], [x0, y0, -w0], [x0, y1, -w1], [x1, y1, -w1], hex, glow, hexHi, glowHi); }
  /** Disc facing +X. */
  disc(x: number, y: number, z: number, r: number, hex: number, glow: number, n = 10) { const i = this.p.length / 3; this.col.setHex(hex); for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; this.p.push(x, y + Math.sin(a) * r, z - Math.cos(a) * r); this.n.push(1, 0, 0); this.c.push(this.col.r, this.col.g, this.col.b); this.g.push(glow); if (k > 1) this.ix.push(i, i + k - 1, i + k); } }
  build(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(this.g, 1)); g.setIndex(this.ix); return g; }
}
// Car frame: x forward (the cab of an end car looks along +x), y from the top of the rail, z to the right. Body 15.1 x 2.54 m, floor level with the platform, roof at 3.8 m.
const W = CAR_HALF, H0 = 0.62, SILL = 1.92, HEAD_Y = 2.92, BAND = 3.28, HL = CAR_LEN / 2;
const roofOf = (g: Geo, x0: number, x1: number, fine: boolean) => { const pr: [number, number][] = fine ? [[W, BAND], [W - 0.12, 3.52], [W - 0.42, 3.7], [0, 3.8]] : [[W, BAND], [W - 0.35, 3.72], [0, 3.8]]; for (let i = 0; i + 1 < pr.length; i++) g.side(x0, x1, pr[i][1], pr[i + 1][1], pr[i][0], i ? ROOF : SILVER, pr[i + 1][0]); };

function nearCar(cab: boolean): THREE.BufferGeometry {
  const g = new Geo(), front = cab ? HL - 1.15 : HL, P = CAR_PITCH / 4;
  // ---- sides: panels tiled side by side, so nothing lies on top of anything
  const cols: [number, number, 'wall' | 'win' | 'red' | 'leaf' | 'seam'][] = []; let x = -HL;
  for (let i = 0; i < 4; i++) { const d = (i - 1.5) * P, a = d - 0.78; if (a - x > 1.9) cols.push([x, x + 0.3, 'wall'], [x + 0.3, a - 0.3, 'win'], [a - 0.3, a, 'wall']); else cols.push([x, a, 'wall']); cols.push([a, a + 0.08, 'red'], [a + 0.08, d - 0.015, 'leaf'], [d - 0.015, d + 0.015, 'seam'], [d + 0.015, d + 0.7, 'leaf'], [d + 0.7, d + 0.78, 'red']); x = d + 0.78; }
  cols.push([x, front, 'wall']);
  for (const [a, b, k] of cols) {
    const door = k === 'leaf' || k === 'red' || k === 'seam', w = door ? W - 0.035 : W, body = k === 'red' ? RED : k === 'seam' ? DARK : SILVER;
    g.side(a, b, door ? 1.14 : H0, SILL, w, door ? body : SILVER_LO, w, 0, body); if (door) g.side(a, b, H0, 1.14, W, SILVER_LO);
    if (k === 'win') g.side(a, b, SILL, HEAD_Y, w, GLASS, w, 0, 0x2b3230, SALOON);
    else if (k === 'leaf') { const m = 0.12; g.side(a, a + m, SILL, HEAD_Y, w, SILVER); g.side(b - m, b, SILL, HEAD_Y, w, SILVER); g.side(a + m, b - m, SILL, HEAD_Y, w, GLASS, w, 0, 0x2b3230, SALOON); } else g.side(a, b, SILL, HEAD_Y, w, body);
  }
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const d = (i - 1.5) * P, zo = s * W, zi = s * (W - 0.035), J = (X: number, e: number) => (e * s > 0 ? g.quad([X, 1.14, zi], [X, 1.14, zo], [X, HEAD_Y, zo], [X, HEAD_Y, zi], DARK) : g.quad([X, 1.14, zo], [X, 1.14, zi], [X, HEAD_Y, zi], [X, HEAD_Y, zo], DARK)); J(d - 0.78, -1); J(d + 0.78, 1); if (s > 0) g.quad([d - 0.78, 1.14, zo], [d + 0.78, 1.14, zo], [d + 0.78, 1.14, zi], [d - 0.78, 1.14, zi], DARK); else g.quad([d + 0.78, 1.14, zo], [d - 0.78, 1.14, zo], [d - 0.78, 1.14, zi], [d + 0.78, 1.14, zi], DARK); } // recessed doors
  g.side(-HL, front, HEAD_Y, BAND, W, GREEN); g.side(-HL, front, 1.0, 1.035, W + 0.004, 0x7d8586); g.side(-HL, front, 0.86, 0.895, W + 0.004, 0x7d8586); roofOf(g, -HL, front, true);
  // ---- roof: two air conditioners, pantograph on the middle cars
  for (const q of [-3.6, 3.6]) { g.box(q - 1.35, 3.66, -0.72, q + 1.35, 3.98, 0.72, 0xc4c9c7, 'yY'); g.box(q - 1.35, 3.97, -0.72, q + 1.35, 3.98, 0.72, 0xb4bab8, 'xXyzZ'); for (const e of [-0.65, 0.65]) g.box(q + e - 0.42, 3.98, -0.42, q + e + 0.42, 4.01, 0.42, 0x4b5152, 'y'); }
  if (!cab) {
    const bar = (a: V, b: V, r = 0.03) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ex = (-dy / l) * r, ey = (dx / l) * r, q = (s: number, t: number, v: V): V => [v[0] + ex * s, v[1] + ey * s, v[2] + r * t]; g.quad(q(-1, 1, a), q(-1, 1, b), q(1, 1, b), q(1, 1, a), DARK); g.quad(q(-1, -1, b), q(-1, -1, a), q(1, -1, a), q(1, -1, b), DARK); g.quad(q(1, 1, a), q(1, 1, b), q(1, -1, b), q(1, -1, a), DARK); };
    for (const s of [-0.42, 0.42]) { bar([-0.9, 3.84, s], [0.35, 4.12, s * 0.8]); bar([-0.15, 4.4, s * 0.8], [0.35, 4.12, s * 0.8]); } g.box(-0.24, 4.4, -0.85, -0.06, 4.44, 0.85, 0x3c4143); g.box(-1, 3.8, -0.55, -0.8, 3.88, 0.55, DARK);
  }
  // ---- below the floor
  g.box(-2.6, 0.3, -1.05, 2.6, H0, 1.05, DARK, 'Yy'); for (const q of [-5.2, 5.2]) { g.box(q - 1.15, 0.28, -0.98, q + 1.15, H0, 0.98, 0x33393b, 'yY'); for (const e of [-0.8, 0.8]) for (const s of [-1, 1]) { const n = 8, v = (k: number): V => { const a = (k / n) * Math.PI * 2 * s; return [q + e + Math.cos(a) * 0.42, 0.42 + Math.sin(a) * 0.42, s * 1.0]; }; for (let i = 1; i < n - 1; i += 2) g.quad(v(0), v(i), v(i + 1), v(i + 2), 0x5b6062); } }
  // ---- ends: wall and half of the gangway to the next car
  const end = (s: 1 | -1) => { const X = s * HL, f = (z: number, y0: number, y1: number, zt: number) => (s > 0 ? g.quad([X, y0, z], [X, y0, -z], [X, y1, -zt], [X, y1, zt], SILVER_LO) : g.quad([X, y0, -z], [X, y0, z], [X, y1, zt], [X, y1, -zt], SILVER_LO)); f(W, H0, BAND, W); f(W, BAND, 3.72, W - 0.42); const e = s * (CAR_PITCH / 2); g.box(Math.min(X, e), 1.0, -0.78, Math.max(X, e), 3.15, 0.78, 0x2b2f31, 'xX'); };
  end(-1); if (!cab) end(1);
  else { // ---- cab: the sides draw in, a black screen leans back under a green brow
    const X = HL, a = front, w1 = W - 0.17, y1 = 1.62, y2 = 2.98, top = 3.55, x2 = X - 0.22, x3 = X - 0.62;
    const cheek = (y0: number, y3: number, xa: number, xb: number, hex: number) => { g.quad([a, y0, W], [xa, y0, w1], [xb, y3, w1], [a, y3, W], hex); g.quad([xa, y0, -w1], [a, y0, -W], [a, y3, -W], [xb, y3, -w1], hex); };
    cheek(H0 - 0.2, y1, X, X, WHITE); cheek(y1, y2, X, x2, GREEN); cheek(y2, BAND, x2, x3 + 0.18, GREEN);
    /** Strip of the front from height y0 (at xa, half width za..zb) to y3 (at xb, z3..z4). */
    const F = (y0: number, y3: number, xa: number, xb: number, za: number, zb: number, z3: number, z4: number, hex: number, hi = hex, glow = 0) => g.quad([xa, y0, zb], [xa, y0, za], [xb, y3, z3], [xb, y3, z4], hex, glow, hi, glow);
    F(0.4, y1 - 0.28, X, X, -w1, w1, -w1, w1, WHITE); F(y1 - 0.28, y1, X, X, -w1, w1, -w1, w1, GREEN);
    F(y1, y2, X, x2, -w1, -w1 + 0.1, -w1, -w1 + 0.2, GREEN); F(y1, y2, X, x2, w1 - 0.1, w1, w1 - 0.2, w1, GREEN); F(y1, y2, X, x2, -w1 + 0.1, w1 - 0.1, -w1 + 0.2, w1 - 0.2, 0x0a0e10, 0x222a2a);
    const slope = (x2 - X) / (y2 - y1), at = (y: number) => X + (y - y1) * slope + 0.012; for (let i = 0; i < 9; i++) if (i !== 4) { const z = (i - 4) * 0.11; F(y2 - 0.24, y2 - 0.1, at(y2 - 0.24), at(y2 - 0.1), z - 0.035, z + 0.035, z - 0.035, z + 0.035, 0xffa53a, 0xffa53a, LED); }
    F(y2, BAND, x2, x3 + 0.18, -w1, w1, -w1, w1, GREEN); F(BAND, top, x3 + 0.18, x3 - 0.2, -w1, w1, -W + 0.42, W - 0.42, GREEN); g.quad([a, 3.7, W - 0.42], [x3 - 0.2, top, W - 0.42], [x3 - 0.2, top, -W + 0.42], [a, 3.7, -W + 0.42], ROOF); g.quad([a, 3.7, W - 0.42], [a, 3.7, -W + 0.42], [a, 3.8, 0], [a, 3.8, 0], ROOF);
    for (const s of [-1, 1]) {
      const p1: V = [a, BAND, s * W], p2: V = [x3 + 0.18, BAND, s * w1], p3: V = [x3 - 0.2, top, s * (W - 0.42)], p4: V = [a, 3.7, s * (W - 0.42)]; if (s > 0) g.quad(p1, p2, p3, p4, GREEN); else g.quad(p2, p1, p4, p3, GREEN);
      g.disc(X + 0.012, 1.08, s * 0.74, 0.18, 0x2a3032, 0, 12); g.disc(X + 0.024, 1.08, s * 0.74, 0.135, 0xf7f4e6, HEAD, 12); g.disc(X + 0.018, 1.08, s * 0.42, 0.075, 0x8c1f1c, TAIL, 8);
    }
    F(0.7, 0.78, X + 0.01, X + 0.01, -w1 + 0.06, w1 - 0.06, -w1 + 0.06, w1 - 0.06, RED); g.box(X - 0.05, 0.36, -0.2, X + 0.28, 0.62, 0.2, DARK, 'x');
  }
  return g.build();
}
/** Stand-in for distance: right outline, colour bands. */
function farCar(): THREE.BufferGeometry {
  const g = new Geo(); g.side(-HL, HL, 0.32, SILL, W, SILVER_LO); g.side(-HL, HL, SILL, HEAD_Y, W, 0x39474a); g.side(-HL, HL, HEAD_Y, BAND, W, GREEN); roofOf(g, -HL, HL, false);
  for (const s of [-1, 1]) { const X = s * HL, f = (y0: number, y1: number, h: number) => (s > 0 ? g.quad([X, y0, W], [X, y0, -W], [X, y1, -W], [X, y1, W], h) : g.quad([X, y0, -W], [X, y0, W], [X, y1, W], [X, y1, -W], h)); f(0.32, 1.6, WHITE); f(1.6, 2.95, GLASS); f(2.95, 3.6, GREEN); }
  for (const q of [-3.6, 3.6]) g.box(q - 1.35, 3.66, -0.72, q + 1.35, 3.98, 0.72, 0xc4c9c7, 'y');
  return g.build();
}

export function createTrain(scene: THREE.Scene, city: City, q: Quality): TrainApi {
  void city; const low = q.name === 'low', nearR = low ? 60 : q.name === 'mid' ? 110 : 170, farR = q.viewDist * 1.15;
  const mat = low ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.42 });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; attribute float aLead; varying vec4 vGlow;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vGlow = vec4( 0.0 );
      if ( aGlow > 3.5 ) vGlow = vec4( 1.0, 0.45, 0.1, 1.6 );
      else if ( aGlow > 2.5 ) vGlow = vec4( 1.0, 0.86, 0.62, 0.045 );
      else if ( aGlow > 1.5 ) vGlow = vec4( 1.0, 0.08, 0.05, aLead < 0.0 ? 2.6 : 0.0 );
      else if ( aGlow > 0.5 ) vGlow = vec4( 1.0, 0.95, 0.82, aLead > 0.0 ? 3.2 : 0.0 );`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow.rgb * vGlow.a;');
  };
  mat.customProgramCacheKey = () => 'metro-train';
  const MAX = TRAINS * CARS, make = (geo: THREE.BufferGeometry, name: string) => { const lead = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1); lead.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aLead', lead); const m = new THREE.InstancedMesh(geo, mat, MAX); m.name = name; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false; m.receiveShadow = q.shadows; m.castShadow = q.name === 'high'; m.matrixAutoUpdate = false; scene.add(m); return { m, lead, n: 0 }; };
  const cab = make(nearCar(true), 'train-cab'), mid = make(nearCar(false), 'train-mid'), far = make(farCar(), 'train-far'), sets = [cab, mid, far];
  const list: TrainPos[] = [], a: MetroAt = { x: 0, z: 0, tx: 1, tz: 0 }, b: MetroAt = { x: 0, z: 0, tx: 1, tz: 0 }, me = { s: 0, u: 0 }, near = { x: 0, y: RAIL_Y, z: 0, dist: Infinity, speed: 0, slowing: false }, BOGIE = 5.2, lastV = new Map<number, number>();
  return {
    near,
    update(now, cam) {
      for (const t of sets) t.n = 0; near.dist = Infinity; const n = trainsAt(now, list); metroNear(cam.x, cam.z, me); if (lastV.size > 40) lastV.clear();
      for (let i = 0; i < n; i++) {
        const t = list[i], sn = Math.min(t.s + TRAIN_HALF, Math.max(t.s - TRAIN_HALF, me.s)); metroAt(sn, a); const u0 = trackU(sn, t.dir), nx = a.x - a.tz * u0, nz = a.z + a.tx * u0, d = Math.hypot(nx - cam.x, RAIL_Y + 1.5 - cam.y, nz - cam.z), v = Math.abs(t.v);
        if (d < near.dist) { near.x = nx; near.z = nz; near.dist = d; near.speed = v; near.slowing = v < (lastV.get(t.id) ?? 0) - 1e-4; } lastV.set(t.id, v);
        if (d > farR) continue;
        for (let c = 0; c < CARS; c++) {
          const s = t.s + (c - (CARS - 1) / 2) * CAR_PITCH; if (s < 8 || s > METRO_LEN - 8) continue;
          const ua = trackU(s + BOGIE, t.dir), ub = trackU(s - BOGIE, t.dir); metroAt(s + BOGIE, a); metroAt(s - BOGIE, b);
          const ax = a.x - a.tz * ua, az = a.z + a.tx * ua, bx = b.x - b.tz * ub, bz = b.z + b.tx * ub, x = (ax + bx) / 2, z = (az + bz) / 2, l = Math.hypot(ax - bx, az - bz), last = c === CARS - 1, turn = c === 0 ? -1 : 1, fx = ((ax - bx) / l) * turn, fz = ((az - bz) / l) * turn;
          const set = Math.hypot(x - cam.x, RAIL_Y - cam.y, z - cam.z) > nearR ? far : c === 0 || last ? cab : mid; if (set.n >= MAX) continue;
          const e = set.m.instanceMatrix.array as Float32Array, o = set.n * 16; // columns: forward, up, right, place
          e[o] = fx; e[o + 1] = 0; e[o + 2] = fz; e[o + 3] = 0; e[o + 4] = 0; e[o + 5] = 1; e[o + 6] = 0; e[o + 7] = 0; e[o + 8] = -fz; e[o + 9] = 0; e[o + 10] = fx; e[o + 11] = 0; e[o + 12] = x; e[o + 13] = RAIL_Y; e[o + 14] = z; e[o + 15] = 1;
          (set.lead.array as Float32Array)[set.n++] = last === t.dir > 0 ? 1 : -1;
        }
      }
      for (const t of sets) { t.m.count = t.n; t.m.visible = t.n > 0; if (t.n) { t.m.instanceMatrix.needsUpdate = true; t.lead.needsUpdate = true; } }
    },
    dispose() { for (const t of sets) { scene.remove(t.m); t.m.geometry.dispose(); t.m.dispose(); } mat.dispose(); },
  };
}
