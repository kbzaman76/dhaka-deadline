/** Road paint (lane dashes, zebras, stop lines), manhole covers and tree pits as one mesh of flat quads. */
import * as THREE from 'three';
import { mulberry32 } from '../../../shared/math';
import type { City } from '../../../shared/map/dhaka/city';
import { KERB, MAP_HX, MAP_HZ, STREET_Y } from '../../../shared/map/dhaka/frame';
import type { Road } from '../../../shared/map/dhaka/plan';

const C = 16;
interface Seg { ax: number; az: number; dx: number; dz: number; l: number; w: number; r: number; c: number }

export function markGeometry(city: City): THREE.BufferGeometry {
  const pl = city.plan, g = city.ground, hash = new Map<number, Seg[]>(), key = (x: number, z: number) => (Math.floor(x / C) + 500) * 1000 + Math.floor(z / C) + 500;
  pl.roads.forEach((r, ri) => { if (r.c > 4) return; for (let s = 0; s < r.p.length - 1; s++) { const [ax, az] = r.p[s], l = Math.hypot(r.p[s + 1][0] - ax, r.p[s + 1][1] - az); if (l < 0.05) continue; const e: Seg = { ax, az, dx: (r.p[s + 1][0] - ax) / l, dz: (r.p[s + 1][1] - az) / l, l, w: r.w, r: ri, c: r.c }, seen = new Set<number>(); for (let t = 0; ; t += 4) { const u = Math.min(t, l); seen.add(key(ax + e.dx * u, az + e.dz * u)); if (t >= l) break; } for (const k of seen) { const a = hash.get(k); if (a) a.push(e); else hash.set(k, [e]); } } });
  /** Distance to the edge of the nearest road that crosses this direction. */
  const cross = (x: number, z: number, dx: number, dz: number, own: number) => {
    let b = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const e of hash.get(key(x + i * C, z + j * C)) ?? []) { if (e.r === own || e.c > 2 || Math.abs(e.dx * dx + e.dz * dz) > 0.9) continue; const u = Math.max(0, Math.min(e.l, (x - e.ax) * e.dx + (z - e.az) * e.dz)); b = Math.min(b, Math.hypot(e.ax + e.dx * u - x, e.az + e.dz * u - z) - e.w / 2); }
    return b;
  };
  const P: number[] = [], N: number[] = [], M: number[] = [], I: number[] = [], rnd = mulberry32(31);
  /** Centre, unit direction, half length, half width, height, kind, marks coordinates. */
  const quad = (x: number, z: number, dx: number, dz: number, L: number, W: number, y: number, kind: number, u: (a: number, b: number) => [number, number]) => {
    const b = P.length / 3; for (const [i, j] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) { const px = x + dx * L * i - dz * W * j, pz = z + dz * L * i + dx * W * j, q = u(i, j); P.push(px, y, pz); N.push(0, 1, 0); M.push(q[0], q[1], kind, 0); } I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  const Y = STREET_Y + 0.004, walk = (r: Road, f: (x: number, z: number, dx: number, dz: number) => void, step: number, start: number) => { let t = start; for (let s = 0; s < r.p.length - 1; s++) { const [ax, az] = r.p[s], [bx, bz] = r.p[s + 1], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / (l || 1), dz = (bz - az) / (l || 1); for (; t < l; t += step) f(ax + dx * t, az + dz * t, dx, dz); t -= l; } };
  const zebras: [number, number, number, number][] = [], inMap = (x: number, z: number) => Math.abs(x) < MAP_HX + 3 && Math.abs(z) < MAP_HZ + 3;

  pl.roads.forEach((r, ri) => {
    if (r.c > 2) return;
    walk(r, (x, z, dx, dz) => { if (inMap(x, z) && cross(x, z, dx, dz, ri) > 4.2) quad(x, z, dx, dz, 0.95, 0.065, Y, 0, (i, j) => [i, j]); }, 5.2, 1.5);
    // zebra and stop line at both ends, where a real junction is
    let len = 0; for (let s = 0; s < r.p.length - 1; s++) len += Math.hypot(r.p[s + 1][0] - r.p[s][0], r.p[s + 1][1] - r.p[s][1]);
    if (len < 9) return;
    for (const back of [false, true]) {
      const p = back ? r.p.slice().reverse() : r.p; let hit = false, done = false, t = 0;
      for (let s = 0; s < p.length - 1 && !done; s++) {
        const [ax, az] = p[s], [bx, bz] = p[s + 1], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / (l || 1), dz = (bz - az) / (l || 1);
        for (let q = 0; q < l; q += 0.5, t += 0.5) {
          const x = ax + dx * q, z = az + dz * q, c = cross(x, z, dx, dz, ri); if (t < 1.2 && c < 0.5) hit = true; if (t >= 1.2 && !hit) { done = true; break; }
          if (!hit || c < 2.0) { if (t > 16) { done = true; break; } continue; }
          done = true; if (!inMap(x, z) || t > len * 0.45 || zebras.some((k) => Math.hypot(k[0] - x, k[1] - z) < 12 && Math.abs(k[2] * dx + k[3] * dz) > 0.85 && Math.abs((k[0] - x) * dx + (k[1] - z) * dz) > 1.2)) break;
          zebras.push([x, z, dx, dz]);
          const w = r.w / 2 - 0.25, o = -x * dz + z * dx; quad(x + dx * 1.1, z + dz * 1.1, dx, dz, 1.35, w, Y + 0.002, 1, (i, j) => [o + j * w, i]);
          if (r.one) { const into = back ? r.one > 0 : r.one < 0; if (into) quad(x + dx * 3.5, z + dz * 3.5, dx, dz, 0.16, w, Y, 0, (i, j) => [i, j]); } else quad(x + dx * 3.5 + dz * (w / 2), z + dz * 3.5 - dx * (w / 2), dx, dz, 0.16, w / 2, Y, 0, (i, j) => [i, j]);
          break;
        }
      }
    }
  });
  pl.roads.forEach((r) => { if (r.c > 3) return; walk(r, (x, z, dx, dz) => { if (!inMap(x, z) || rnd() < 0.55) return; const o = (rnd() - 0.5) * r.w * 0.55, X = x - dz * o, Z = z + dx * o; quad(X, Z, dx, dz, 0.36, 0.36, Y, 2, (i, j) => [i, j]); }, 34, rnd() * 30); });
  for (const v of city.veg) { // street trees stand in a square of earth cut out of the paving
    if (v.k !== 'rain' && v.k !== 'krishna' && v.k !== 'mahogany' && v.k !== 'debdaru' && v.k !== 'mango' && v.k !== 'palm') continue;
    if (g.sd(g.foot, v.x, v.z) > 0 || g.sd(g.road, v.x, v.z) < 0.3) continue;
    let a = 0, b = 1e9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const e of hash.get(key(v.x + i * C, v.z + j * C)) ?? []) { const u = Math.max(0, Math.min(e.l, (v.x - e.ax) * e.dx + (v.z - e.az) * e.dz)), d = Math.hypot(e.ax + e.dx * u - v.x, e.az + e.dz * u - v.z) - e.w / 2; if (d < b) { b = d; a = Math.atan2(e.dz, e.dx); } }
    const h = Math.min(v.k === 'rain' ? 0.95 : 0.62, g.sd(g.road, v.x, v.z) - 0.2); quad(v.x, v.z, Math.cos(a), Math.sin(a), v.k === 'rain' ? 0.95 : 0.62, h, STREET_Y + KERB + 0.005, 3, (i, j) => [i, j]);
  }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('aMk', new THREE.Float32BufferAttribute(M, 4)); q.setIndex(I);
  return q;
}
