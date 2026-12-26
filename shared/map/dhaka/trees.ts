/**
 * The planting plan of the city: mapped trees and tree rows, avenue trees, the groves of Ramna and Suhrawardy Udyan, hall gardens,
 * and what stands on the road medians. Deterministic and free of three.js: the server runs it too, because trunks and medians are cover.
 */
import { DECK_HALF, metroNear, PLAT_HALF, STATIONS } from './train-path';
import type { ColliderWorld } from '../../colliders';
import { clamp, fbm, mulberry32, noise2, TAU } from '../../math';
import type { Veg, VegKind } from '../types';
import { KERB, MAP_HX, MAP_HZ, STREET_Y } from './frame';
import { GRID, type CityGround } from './ground';
import { getPlan, type Pt } from './plan';

type Kind = Extract<VegKind, 'rain' | 'krishna' | 'debdaru' | 'mahogany' | 'mango' | 'banyan' | 'palm' | 'bush' | 'hedge' | 'bougain' | 'flower'>;
/** Free radius (two of them add up), trunk radius, crown radius, all at scale 1. */
const SPACE: Record<Kind, [number, number, number]> = {
  rain: [4.6, 0.62, 8.2], krishna: [2.7, 0.36, 4.6], debdaru: [0.95, 0.24, 1], mahogany: [2.0, 0.4, 3.1], mango: [2.6, 0.43, 3.8], banyan: [5.4, 1.15, 6.6], palm: [1.5, 0.3, 2.2],
  bush: [0.75, 0.5, 0.9], hedge: [0.9, 0.35, 1], bougain: [0.9, 0.5, 1.1], flower: [0.8, 0.5, 0.8],
};
const LOW: Partial<Record<Kind, 1>> = { bush: 1, hedge: 1, bougain: 1, flower: 1 };
/** Height and half width of a median kerb. A 'median' item lies along its local X; its scale is its half length in metres. */
export const MEDIAN = { h: 0.3, w: 0.32 } as const;
const RAIL_H = 1.0;

export interface Island { x: number; z: number; cells: number; r: number }
let isl: { list: Island[]; id: Uint8Array } | null = null;
/** Traffic islands: small pieces of land shut in by main roads. id[k] = 1 + index into list on the ground grid. */
export function trafficIslands(g: CityGround): { list: Island[]; id: Uint8Array } {
  if (isl) return isl;
  const { w: W, h: H } = GRID, seen = new Uint8Array(W * H), id = new Uint8Array(W * H), list: Island[] = [], q = new Int32Array(W * H), main = mainRoadGrid();
  for (const b of getPlan().buildings) { const i = Math.round(b.x + MAP_HX), j = Math.round(b.z + MAP_HZ); if (i >= 0 && j >= 0 && i < W && j < H) id[j * W + i] = 255; }
  for (let k0 = 0; k0 < W * H; k0++) {
    if (seen[k0] || g.road[k0] <= 0) continue;
    let n = 0, a = 0, ok = true, sx = 0, sz = 0, m = 0; q[n++] = k0; seen[k0] = 1;
    while (a < n) {
      const k = q[a++], i = k % W, j = (k / W) | 0; sx += i; sz += j; m = Math.max(m, g.road[k]);
      if (id[k] === 255 || i < 3 || j < 3 || i > W - 4 || j > H - 4) ok = false;
      for (let d = 0; d < 4; d++) { const e = d === 0 ? k - 1 : d === 1 ? k + 1 : d === 2 ? k - W : k + W; if (e < 0 || e >= W * H || (d < 2 && ((e / W) | 0) !== j) || seen[e]) continue; if (g.road[e] <= 0) { if (!main[e]) ok = false; continue; } seen[e] = 1; q[n++] = e; }
    }
    if (!ok || n > 330 || m < 9 || m > 75 || list.length > 200) continue;
    list.push({ x: sx / n - MAP_HX, z: sz / n - MAP_HZ, cells: n, r: m / 10 }); for (let i = 0; i < n; i++) id[q[i]] = list.length;
  }
  for (let k = 0; k < W * H; k++) if (id[k] === 255) id[k] = 0;
  return (isl = { list, id });
}
let mg: Uint8Array | null = null;
/** 1 on and just around avenues, main roads and streets. */
function mainRoadGrid(): Uint8Array {
  if (mg) return mg;
  const { w: W, h: H } = GRID; mg = new Uint8Array(W * H);
  for (const r of getPlan().roads) if (r.c <= 2) for (let s = 0; s < r.p.length - 1; s++) {
    const [ax, az] = r.p[s], [bx, bz] = r.p[s + 1], l = Math.hypot(bx - ax, bz - az), m = r.w / 2 + 0.9;
    for (let t = 0; t <= l; t += 1) { const x = ax + ((bx - ax) * t) / (l || 1) + MAP_HX, z = az + ((bz - az) * t) / (l || 1) + MAP_HZ; for (let j = Math.max(0, Math.ceil(z - m)); j <= Math.min(H - 1, z + m); j++) for (let i = Math.max(0, Math.ceil(x - m)); i <= Math.min(W - 1, x + m); i++) mg[j * W + i] = 1; }
  }
  return mg;
}
export function inside(p: Pt[], x: number, z: number): boolean {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  return c;
}

const near = { s: 0, u: 0 };
const frac = (rot: number) => ((rot * 9301.7) % 1 + 1) % 1;
export interface MedianPiece { x: number; z: number; rot: number; half: number }
/** Medians between two one-way carriageways that run side by side, in straight pieces with gaps to walk through, clear of junctions. */
let med: MedianPiece[] | null = null;
export const medians = (): MedianPiece[] => (med ??= findMedians()); // the street furniture and the trees both ask
function findMedians(): MedianPiece[] {
  const pl = getPlan(), C = 16, H = new Map<number, { ax: number; az: number; dx: number; dz: number; l: number; one: number; c: number; w: number; r: number }[]>(), key = (x: number, z: number) => (Math.floor(x / C) + 500) * 1000 + Math.floor(z / C) + 500;
  pl.roads.forEach((r, ri) => { if (r.c > 4) return; for (let s = 0; s < r.p.length - 1; s++) { const [ax, az] = r.p[s], l = Math.hypot(r.p[s + 1][0] - ax, r.p[s + 1][1] - az); if (l < 0.05) continue; const e = { ax, az, dx: (r.p[s + 1][0] - ax) / l, dz: (r.p[s + 1][1] - az) / l, l, one: r.one, c: r.c, w: r.w, r: ri }, seen = new Set<number>(); for (let t = 0; t <= l + 3; t += 3) seen.add(key(ax + e.dx * Math.min(t, l), az + e.dz * Math.min(t, l))); for (const k of seen) { const a = H.get(k); if (a) a.push(e); else H.set(k, [e]); } } });
  const near = (x: number, z: number, f: (e: { ax: number; az: number; dx: number; dz: number; l: number; one: number; c: number; w: number; r: number }) => void) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const e of H.get(key(x + i * C, z + j * C)) ?? []) f(e); };
  const used = new Map<number, Pt[]>(), out: MedianPiece[] = [], ST = 1.5;
  const taken = (x: number, z: number) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const u of used.get(key(x + i * C, z + j * C)) ?? []) if (Math.hypot(u[0] - x, u[1] - z) < 2.6) return true; return false; };
  const mid = (x: number, z: number, dx: number, dz: number): Pt | null => {
    let bd = 10.5, mx = 0, mz = 0;
    near(x, z, (e) => { if (!e.one || e.c > 1 || (e.dx * dx + e.dz * dz) * e.one > -0.94) return; const u = clamp((x - e.ax) * e.dx + (z - e.az) * e.dz, 0, e.l), qx = e.ax + e.dx * u, qz = e.az + e.dz * u, d = Math.hypot(qx - x, qz - z), along = (qx - x) * dx + (qz - z) * dz; if (Math.abs(along) > 0.9 || d >= bd) return; bd = d; mx = (x + qx) / 2; mz = (z + qz) / 2; });
    if (bd < 3.5 || bd > 10) return null;
    let ok = true;
    near(mx, mz, (e) => { const u = clamp((mx - e.ax) * e.dx + (mz - e.az) * e.dz, 0, e.l), d = Math.hypot(e.ax + e.dx * u - mx, e.az + e.dz * u - mz), par = Math.abs(e.dx * dx + e.dz * dz); if (par < 0.93 ? d < e.w / 2 + 2.2 : d < 1.65) ok = false; })
    return ok ? [mx, mz] : null;
  };
  pl.roads.forEach((r) => {
    if (!r.one || r.c > 1) return;
    let run: Pt[] = [];
    const end = () => {
      const L = (run.length - 1) * ST;
      if (L >= 3) { // cut the run into straight pieces of up to 12 m with 2.2 m gaps
        let i = 0;
        while (i < run.length - 1) {
          let j = i + 1; const a = run[i], d0 = Math.atan2(run[i + 1][1] - a[1], run[i + 1][0] - a[0]);
          while (j < run.length - 1 && j - i < 8) { const d = Math.atan2(run[j + 1][1] - run[j][1], run[j + 1][0] - run[j][0]); if (Math.abs(Math.atan2(Math.sin(d - d0), Math.cos(d - d0))) > 0.07) break; j++; }
          const b = run[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]), gap = j - i >= 8 ? 1.1 : 0.1; if (l > 1.4) out.push({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, rot: -Math.atan2(b[1] - a[1], b[0] - a[0]), half: l / 2 - gap }); i = j;
        }
        for (const q of run) { const k = key(q[0], q[1]), u = used.get(k); if (u) u.push(q); else used.set(k, [q]); }
      }
      run = [];
    };
    let carry = 0;
    for (let s = 0; s < r.p.length - 1; s++) {
      const [ax, az] = r.p[s], [bx, bz] = r.p[s + 1], l = Math.hypot(bx - ax, bz - az), dx = ((bx - ax) / (l || 1)) * r.one, dz = ((bz - az) / (l || 1)) * r.one;
      let t = carry; for (; t <= l; t += ST) { const m = mid(ax + ((bx - ax) * t) / l, az + ((bz - az) * t) / l, dx, dz); if (!m || Math.abs(m[0]) > MAP_HX - 3 || Math.abs(m[1]) > MAP_HZ - 3 || taken(m[0], m[1])) { end(); continue; } const p = run[run.length - 1]; if (p && Math.hypot(p[0] - m[0], p[1] - m[1]) > ST * 1.9) end(); run.push(m); } carry = t - l;
    }
    end();
  });
  return out;
}

/** Every tree, bush, hedge and median of the city. `free(x,z,r)`: nothing built and no water within r. */
export function cityTrees(g: CityGround, free: (x: number, z: number, r: number) => boolean): Veg[] {
  const pl = getPlan(), out: Veg[] = [], r = mulberry32(2025), C = 9, NX = Math.ceil((MAP_HX * 2) / C) + 1, NZ = Math.ceil((MAP_HZ * 2) / C) + 1, cells: number[][] = Array.from({ length: NX * NZ }, () => []);
  const poly = (n: string) => pl.green.find((q) => q.n === n)!.p, RAMNA = poly('Ramna Park'), UDYAN = poly('Suhrawardy Udyan');
  const cx = (v: number) => clamp(Math.floor((v + MAP_HX) / C), 0, NX - 1), cz = (v: number) => clamp(Math.floor((v + MAP_HZ) / C), 0, NZ - 1);
  /** Free width beside the viaduct (or beside the wall of a station) at this place. */
  const metro = (x: number, z: number) => { const m = metroNear(x, z, near); let w = 0; for (const t of STATIONS) if (Math.abs(m.s - t.s) < PLAT_HALF + 5) w = t.w - DECK_HALF; return Math.abs(m.u) - w; };
  const roomy = (k: Kind, x: number, z: number, s: number) => {
    const [sp] = SPACE[k], rad = sp * s, c = Math.ceil((rad + 6) / C), X = cx(x), Z = cz(z), low = !!LOW[k];
    for (let j = Math.max(0, Z - c); j <= Math.min(NZ - 1, Z + c); j++) for (let i = Math.max(0, X - c); i <= Math.min(NX - 1, X + c); i++) for (const n of cells[j * NX + i]) {
      const v = out[n], q = SPACE[v.k as Kind], lo = !!LOW[v.k as Kind], d = low !== lo ? (low ? SPACE[k][1] * s + q[1] * v.s : rad * 0.2 + q[1] * v.s) + 0.35 : rad + q[0] * v.s; // bushes may stand under a crown
      if ((v.x - x) ** 2 + (v.z - z) ** 2 < d * d) return false;
    }
    return true;
  };
  /** Plants if the trunk keeps clear of carriageway, walking lane, buildings and the metro. */
  const add = (k: Kind, x: number, z: number, s = 0.88 + r() * 0.24, rot = r() * TAU, y = 0): boolean => {
    const [, tr, cr] = SPACE[k], t = tr * s, low = !!LOW[k], rd = g.sd(g.road, x, z); if (rd < t + (low ? 0.35 : 0.3)) return false;
    if (g.sd(g.foot, x, z) < t + 0.1 && rd > t + 0.62) return false; // the walking half of a footpath
    if (g.sd(g.walk, x, z) < t + 0.25) return false;
    if (!low && metro(x, z) < DECK_HALF + 0.9 + cr * s * 0.85) return false;
    if (!roomy(k, x, z, s) || !free(x, z, low ? t + 0.25 : Math.max(t + 0.75, k === 'debdaru' ? 1.65 : cr * s * 0.42))) return false;
    while (k === 'palm' && frac(rot) >= 0.62) rot = r() * TAU; // the straight palm: vegVariant() and the model agree
    out.push({ k, x, y: g.height(x, z) + y, z, rot, s }); cells[cz(z) * NX + cx(x)].push(out.length - 1);
    return true;
  };
  const campus = (x: number, z: number) => x < -120 && !(x < -470 && z < -235); // university, both parks, High Court
  const wild = (x: number, z: number) => inside(RAMNA, x, z) || inside(UDYAN, x, z);

  // ---- medians first: kerb, then planting by district
  const beds: MedianPiece[] = [];
  for (const m of medians()) {
    if (m.half < 1.1) continue;
    const c = Math.cos(m.rot), s = -Math.sin(m.rot); let ok = true; for (let t = -m.half; t <= m.half && ok; t += 1.2) if (!free(m.x + c * t, m.z + s * t, 0.45)) ok = false;
    if (!ok) continue;
    out.push({ k: 'median', x: m.x, y: 1.2, z: m.z, rot: m.rot, s: m.half }); beds.push(m);
  }
  beds.forEach((m) => {
    const c = Math.cos(m.rot), s = -Math.sin(m.rot), green = campus(m.x, m.z), h = noise2(m.x * 0.012, m.z * 0.012, 31), kind = green ? (h < 0.5 ? 0 : 1) : h < 0.46 ? 1 : 2; // 0 hedge, 1 bougainvillea and flowers, 2 railing
    const L = kind === 2 ? 2.4 : 2.06, n = Math.floor((m.half * 2 - 0.3) / L);
    for (let i = 0; i < n; i++) {
      const t = (i - (n - 1) / 2) * L, x = m.x + c * t, z = m.z + s * t;
      const k: VegKind = kind === 2 ? 'rail' : kind === 0 ? 'hedge' : i % 3 === 1 ? 'flower' : 'bougain';
      out.push({ k, x, y: 1.2 + MEDIAN.h - 0.03, z, rot: m.rot + (k === 'rail' || k === 'hedge' ? 0 : r() < 0.5 ? Math.PI : 0), s: k === 'hedge' ? 0.94 : k === 'bougain' ? 0.6 + r() * 0.12 : k === 'flower' ? 0.62 : 1 });
    }
  });

  // ---- old landmark trees first: they need the most room
  for (const [k, x, z, s] of [['banyan', -238, -222, 1.12], ['banyan', -588, -44, 0.9], ['banyan', -485, -147, 0.85], ['banyan', -485, -21, 0.85], ['banyan', -300, -20, 1.05], ['banyan', -196, -160, 1], ['banyan', -352, 60, 1], ['rain', -418, 210, 1], ['rain', -520, -100, 1], ['rain', -440, -70, 1.05]] as [Kind, number, number, number][])
    for (let i = 0; i < 90; i++) { const a = i * 2.39996, d = Math.sqrt(i) * 1.5; if (add(k, x + Math.cos(a) * d, z + Math.sin(a) * d, s)) break; }

  // ---- avenue trees at the kerb. Rain trees roof over the campus roads; the business quarter has few and small ones
  const avenue = (cls: (c: number) => boolean, first: boolean) => {
    for (const rd of pl.roads) {
      if (!cls(rd.c) || rd.c > 4) continue;
      for (const side of [-1, 1]) for (let s = 0; s < rd.p.length - 1; s++) {
        const [ax, az] = rd.p[s], [bx, bz] = rd.p[s + 1], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / (l || 1), dz = (bz - az) / (l || 1);
        for (let t = r() * 3; t < l; ) {
          const X = ax + dx * t, Z = az + dz * t, gr = campus(X, Z), big = gr && rd.c <= 2 && noise2(X * 0.02, Z * 0.02, 12) > 0.3;
          const want = first ? (gr ? 0.95 : 0.0) : gr ? 0.8 : rd.c <= 1 ? 0.36 : rd.c === 2 ? 0.4 : 0.12;
          t += first ? 8 + r() * 4 : gr ? 6.5 + r() * 7 : 7 + r() * 9;
          if (r() > want || (first && !big)) continue;
          const o = rd.w / 2; let q = o; while (q < o + 5 && g.sd(g.road, X - dz * side * q, Z + dx * side * q) < 0.2) q += 0.5;
          const h = r(), k: Kind = first ? 'rain' : gr ? (h < 0.36 ? 'mahogany' : h < 0.62 ? 'krishna' : h < 0.8 ? 'debdaru' : 'mango') : h < 0.42 ? 'debdaru' : h < 0.72 ? 'mahogany' : h < 0.88 ? 'krishna' : 'mango', sc = 0.86 + r() * 0.24, base = SPACE[k][1] * sc + 0.36;
          for (const off of [base, base + 0.18, 2.9, 3.6]) { const e = q + off, x = X - dz * side * e, z = Z + dx * side * e; if (add(k, x, z, sc)) break; }
        }
      }
    }
  };
  avenue((c) => c <= 2, true);

  const grove = (x: number, z: number) => { const v = fbm(x * 0.018 + 4, z * 0.018 + 9, 2, 44); return v > 0.53 ? 1 : v > 0.45 ? 0.35 : 0.03; };
  const lawn = (x: number, z: number) => grove(x, z) < 0.1;

  // ---- trees that are on the map: the kind follows how much room the neighbours leave
  for (const [x, z] of pl.trees) {
    if (Math.abs(x) > MAP_HX - 5 || Math.abs(z) > MAP_HZ - 5) continue;
    const h = r(), park = wild(x, z); if (park && lawn(x, z) && r() < 0.72) continue; // clearings
    const s = 0.84 + r() * 0.28, list: Kind[] = h < 0.2 ? ['rain', 'mahogany', 'debdaru'] : h < 0.5 ? ['mahogany', 'debdaru'] : h < 0.68 ? ['krishna', 'mahogany'] : h < 0.86 ? ['mango', 'mahogany'] : park ? ['mahogany', 'palm'] : ['palm', 'debdaru'];
    for (const k of list) if (add(k, x, z, s) || add(k, x + (r() - 0.5) * 2.4, z + (r() - 0.5) * 2.4, s)) break;
  }
  for (const row of pl.rows) { const k: Kind = r() < 0.6 ? 'debdaru' : 'mahogany', st = k === 'debdaru' ? 2.4 : 4.4; let c = 0; for (let i = 0; i < row.length - 1; i++) { const [ax, az] = row[i], [bx, bz] = row[i + 1], l = Math.hypot(bx - ax, bz - az); let t = c; for (; t < l; t += st) add(k, ax + ((bx - ax) * t) / l, az + ((bz - az) * t) / l, 0.92 + r() * 0.12); c = t - l; } }
  avenue((c) => c <= 4, false);

  // ---- the two parks: groves with clearings between them. Trunks give cover, lawns keep long sight lines
  const sow = (p: Pt[], n: number, pick: (h: number) => Kind, dens: (x: number, z: number) => number, s0 = 0.86, s1 = 1.14) => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    for (let i = 0, k = 0; i < n && k < n * 9; k++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (!inside(p, x, z) || r() > dens(x, z)) continue; if (add(pick(r()), x, z, s0 + r() * (s1 - s0))) i++; }
  };
  sow(RAMNA, 120, (h) => (h < 0.14 ? 'rain' : h < 0.48 ? 'mahogany' : h < 0.62 ? 'mango' : h < 0.74 ? 'krishna' : h < 0.9 ? 'debdaru' : 'palm'), grove);
  sow(UDYAN, 100, (h) => (h < 0.16 ? 'rain' : h < 0.62 ? 'mahogany' : h < 0.78 ? 'krishna' : h < 0.92 ? 'mango' : 'palm'), grove);
  sow(RAMNA, 150, (h) => (h < 0.75 ? 'bush' : 'bougain'), (x, z) => (lawn(x, z) ? 0.12 : 0.8), 0.8, 1.35);
  sow(UDYAN, 90, (h) => (h < 0.85 ? 'bush' : 'bougain'), (x, z) => (lawn(x, z) ? 0.1 : 0.7), 0.8, 1.35);

  sow(poly('Osmani Uddan'), 110, (h) => (h < 0.1 ? 'rain' : h < 0.4 ? 'mahogany' : h < 0.55 ? 'mango' : h < 0.7 ? 'krishna' : h < 0.85 ? 'debdaru' : 'palm'), (x, z) => grove(x, z) + 0.15);

  // ---- hedges and flower beds along the park walks
  for (const rd of pl.roads) {
    if (rd.c !== 5) continue;
    for (const side of [-1, 1]) for (let s = 0; s < rd.p.length - 1; s++) {
      const [ax, az] = rd.p[s], [bx, bz] = rd.p[s + 1], l = Math.hypot(bx - ax, bz - az); if (l < 3) continue;
      const dx = (bx - ax) / l, dz = (bz - az) / l, o = side * (rd.w / 2 + 0.85), mx = (ax + bx) / 2, mz = (az + bz) / 2; if (g.sd(g.green, mx, mz) > 0) continue;
      const h = noise2(mx * 0.03, mz * 0.03, 52); if (h > (wild(mx, mz) ? 0.33 : 0.3)) continue;
      for (let t = 1.3; t < l - 1; t += 2.02) { if (Math.floor(t / 2.02) % 6 === 5) continue; const x = ax + dx * t - dz * o, z = az + dz * t + dx * o, k: Kind = h < 0.12 ? 'flower' : 'hedge'; add(k, x, z, k === 'hedge' ? 0.98 : 0.9, -Math.atan2(dz, dx)); }
    }
  }

  // ---- traffic islands: a ring of flowers and clipped hedge, palms on the large ones. What stands in the middle is a landmark's business
  for (const i of trafficIslands(g).list) {
    if (i.r < 1.6) continue;
    const n = Math.floor((TAU * i.r) / 2.1); for (let a = 0; a < n; a++) { const w = (a / n) * TAU, d = i.r * 0.55; add(a % 3 ? 'flower' : 'bush', i.x + Math.cos(w) * d, i.z + Math.sin(w) * d, 0.8 + r() * 0.2, -w + Math.PI / 2); }
  }

  // ---- gardens, hall lawns, playgrounds: trees round the edge, ornament inside gardens
  for (const p of pl.green) {
    if (p.p === RAMNA || p.p === UDYAN) continue;
    let A = 0, X = 0, Z = 0; for (let i = 0; i < p.p.length; i++) { const a = p.p[i], b = p.p[(i + 1) % p.p.length]; A += a[0] * b[1] - b[0] * a[1]; X += a[0]; Z += a[1]; } A = Math.abs(A) / 2; if (A < 30 || Math.abs(X / p.p.length) > MAP_HX || Math.abs(Z / p.p.length) > MAP_HZ) continue;
    const pitch = /play|field|ground|court|stadium|tennis|eidgah/i.test(p.n) || A > 1500, gr = campus(X / p.p.length, Z / p.p.length);
    for (let i = 0; i < p.p.length; i++) { const [ax, az] = p.p[i], [bx, bz] = p.p[(i + 1) % p.p.length], l = Math.hypot(bx - ax, bz - az); for (let t = r() * 5; t < l; t += (gr ? 4.6 : 8) + r() * 6) { const h = r(); add(h < 0.3 ? 'mahogany' : h < 0.5 ? 'debdaru' : h < 0.68 ? 'krishna' : h < 0.84 ? 'mango' : 'palm', ax + ((bx - ax) * t) / l + (r() - 0.5) * 1.4, az + ((bz - az) * t) / l + (r() - 0.5) * 1.4); } }
    if (!pitch) sow(p.p, Math.min(14, Math.ceil(A / 60)), (h) => (h < 0.4 ? 'bush' : h < 0.6 ? 'bougain' : h < 0.8 ? 'flower' : h < 0.92 ? 'palm' : 'mango'), () => 1, 0.8, 1.15);
  }

  // ---- compounds: yards of the university and the High Court are green, the rest has a tree where one found room
  const n = [400, 250];
  for (const gr of [true, false]) for (let i = 0, k = 0; i < n[gr ? 0 : 1] && k < 9000; k++) {
    const x = (r() * 2 - 1) * (MAP_HX - 6), z = (r() * 2 - 1) * (MAP_HZ - 6); if (campus(x, z) !== gr || wild(x, z) || g.sd(g.foot, x, z) < 1.2 || g.sd(g.road, x, z) < 0.9 || g.sd(g.green, x, z) < 1) continue;
    const h = r(), v = noise2(x * 0.03, z * 0.03, 61); if (v < (gr ? 0.36 : 0.45)) continue;
    const kd: Kind = gr ? (h < 0.1 ? 'rain' : h < 0.28 ? 'mahogany' : h < 0.42 ? 'mango' : h < 0.54 ? 'debdaru' : h < 0.64 ? 'krishna' : h < 0.74 ? 'palm' : h < 0.93 ? 'bush' : 'bougain') : h < 0.26 ? 'palm' : h < 0.45 ? 'mango' : h < 0.6 ? 'mahogany' : h < 0.72 ? 'debdaru' : 'bush';
    if (add(kd, x, z)) i++;
  }
  // ---- the old banyan of Ramna Batamul, on its round platform. Last, so that every other tree keeps its place
  const old = { k: 'banyan' as const, x: -243.6, z: -205, s: 1.5 };
  for (let i = out.length - 1; i >= 0; i--) { const v = out[i], q = SPACE[v.k as Kind]; if (q && !LOW[v.k as Kind] && Math.hypot(v.x - old.x, v.z - old.z) < SPACE.banyan[0] * old.s + q[0] * v.s) out.splice(i, 1); }
  out.push({ ...old, y: STREET_Y + KERB + 0.9, rot: 0.6 });
  return out;
}

export type CityVegVariant = 'rainA' | 'rainB' | 'krishna' | 'debdaru' | 'mahogany' | 'mangoA' | 'mangoB' | 'banyan' | 'palmA' | 'bush' | 'hedge' | 'bougain' | 'flower' | 'rail' | 'median';
/** Which model of city-trees.glb draws an item. */
export function cityVariant(v: Veg): CityVegVariant {
  const h = frac(v.rot);
  return v.k === 'rain' ? (h < 0.6 ? 'rainA' : 'rainB') : v.k === 'mango' ? (h < 0.55 ? 'mangoA' : 'mangoB') : v.k === 'palm' ? 'palmA' : (v.k as CityVegVariant);
}
/** Trunks and median kerbs stop bodies and bullets; a railing stops bodies only; leaves only hide you. */
export function addCityVegCollider(v: Veg, col: ColliderWorld) {
  const s = v.s, cyl = (rad: number, h: number) => col.add({ t: 'cyl', x: v.x, y: v.y + (h / 2 - 0.2) * s, z: v.z, hx: rad * s, hy: (h / 2 + 0.2) * s, hz: rad * s, rot: 0, surf: 'wood' });
  switch (v.k) {
    case 'rain': cyl(0.56, 2.6); break;
    case 'krishna': cyl(0.32, 2.3); break;
    case 'debdaru': cyl(0.2, 2.4); break;
    case 'mahogany': cyl(0.34, 3.4); break;
    case 'median': col.add({ t: 'box', x: v.x, y: v.y + MEDIAN.h / 2 - 0.1, z: v.z, hx: s, hy: MEDIAN.h / 2 + 0.1, hz: MEDIAN.w, rot: v.rot, surf: 'concrete' }); break;
    case 'rail': col.add({ t: 'box', x: v.x, y: v.y + RAIL_H / 2, z: v.z, hx: 1.2, hy: RAIL_H / 2, hz: 0.05, rot: v.rot, surf: 'metal', soft: true }); break;
  }
}
