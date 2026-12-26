/**
 * Where the people of Dhaka walk, stand and sit. Everything is a pure function of the map, and where somebody is right now is a pure function
 * of (person, world time): every player sees the same woman at the same corner without a byte of network traffic.
 *
 * 1. runs    both sides of every road with a footpath, the edge of lanes, park walks: samples 1 m apart, each with the free width between
 *            colliders (read from the collision world, so stalls, poles, parked cars and booths are all avoided), broken where nobody fits
 * 2. links   from run to run: round corners, across the mouth of a lane, over a zebra
 * 3. people  each run has its own: walkers with a route there and back of 40 to 130 m and stops on the way, pairs, a parent with a child,
 *            groups that stand and talk, people on benches. Routes are laid the first time a camera comes near.
 */
import { clamp, lerp, mulberry32 } from '../../math';
import { CITY_AREAS } from './areas';
import type { City } from './city';
import { KERB, MAP_HX, MAP_HZ, STREET_Y } from './frame';
import { FOOTPATH } from './ground';
import type { Road, RoadClass } from './plan';

/** Half the distance between a parent and the child at the hand. */
export const HAND = 0.29;
const LAND = STREET_Y + KERB, BODY = 0.27, STEP = 0.3, KMAX = 4, HASH = 16;
type Rnd = () => number;
export interface Run { id: number; c: RoadClass; n: number; x: Float32Array; z: Float32Array; /** unit vector away from the road */ nx: Float32Array; nz: Float32Array; /** free way across, metres along n */ lo: Float32Array; hi: Float32Array; links: Link[] }
export interface Link { a: number; ia: number; b: number; ib: number; kind: 'corner' | 'mouth' | 'zebra'; /** points between the two runs */ via: [number, number][] }
export const enum Act { Walk, Stand, Phone, Call, Talk, Listen, Clasp, Sit, SitPhone, SitTalk }
/** alone, two friends, parent and child, a standing group, on a bench, at a stall */
export type Kind = 'one' | 'two' | 'child' | 'group' | 'bench' | 'stall';
interface Leg { t: number; d: number; s0: number; s1: number; act: Act; turn: number }
export interface Person {
  id: number; seed: number; kind: Kind; /** place in the company: 0 leads */ role: number; mates: number; /** same for the whole company */ company: number; /** -1 slow and old, 0, 1 brisk */ pace: number; area: number;
  /** circle around everything this person ever does */ x: number; z: number; r: number;
  /** x, y, z every `gap` metres, going out and coming back */ out: Float32Array; back: Float32Array; n: number; gap: number; legs: Leg[]; period: number; t0: number;
  /** for those who stay */ yaw: number; /** sells here */ sells?: boolean;
}
export interface Place { x: number; y: number; z: number; yaw: number; /** m/s */ v: number; act: Act; /** seconds in this act */ since: number; /** and to go */ left: number }
export const newPlace = (): Place => ({ x: 0, y: 0, z: 0, yaw: 0, v: 0, act: Act.Walk, since: 0, left: 0 });

/** People to a metre of footpath, by road class; busy places have more. */
const CROWD: Record<RoadClass, number> = { 0: 0.07, 1: 0.075, 2: 0.066, 3: 0.034, 4: 0, 5: 0.02 };
const BUSY: Record<string, number> = { shahbagh: 2.6, tsc: 2.4, paltan: 2.8, fakirapool: 2.8, motijheel: 2.8, baitul: 2.3, stadium: 1.8, secretariat: 1.5, shaheedminar: 1.3, kolabhaban: 1.5, ramna: 0.7, udyan: 0.8 };

/** Where people buy: [how far in front of the middle the goods end, how far behind it, half the width]. Buyers stand at +Z (see street-things.ts). */
const STALLS: Record<string, [number, number, number]> = { 'street-tong': [0.53, 0.53, 1.1], 'street-fuchka': [0.36, 0.36, 0.8], 'street-jhalmuri': [0.28, 0.28, 0.45], 'street-pitha': [0.31, 0.31, 0.7], 'street-cane': [0.36, 0.36, 0.75], 'street-news': [0.48, 0.55, 0.9], 'street-books': [0.73, 0.5, 1], 'street-clothes': [0.83, 0.5, 1.1], 'street-flowers': [0.42, 0.45, 0.85], 'street-keys': [0.22, 0.27, 0.45], 'street-cobbler': [0.44, 0.42, 0.65], 'parks-tong': [0.88, 0.8, 1.1], stall: [1.12, 1.1, 1.1], cart: [0.5, 0.5, 0.9] };

/** Stalls with a closed or high back: who sells there stands beside it. */
const CLOSED = new Set(['street-tong', 'street-books', 'street-news', 'street-clothes', 'parks-tong']);

const angle = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const ACC = 1.1; // m/s2, setting off and stopping
/** Seconds for a way of d metres from rest to rest at cruising speed v. */
const legTime = (d: number, v: number) => (d > (v * v) / ACC ? d / v + v / ACC : 2 * Math.sqrt(d / ACC));
/** Way after t seconds of such a leg. */
function legWay(t: number, d: number, v: number): number {
  const T = legTime(d, v), ta = Math.min(v / ACC, T / 2), top = ta * ACC; if (t <= 0) return 0; if (t >= T) return d;
  return t < ta ? (ACC * t * t) / 2 : t > T - ta ? d - (ACC * (T - t) ** 2) / 2 : (top * ta) / 2 + top * (t - ta);
}
const legSpeed = (t: number, d: number, v: number) => { const T = legTime(d, v), ta = Math.min(v / ACC, T / 2); return ACC * Math.max(0, Math.min(t, ta, T - t)); };
export const cruise = (p: Person) => 0.78 + p.pace * 0.17 + ((p.company * 0.618034) % 1) * 0.2 + (p.kind === 'one' && p.pace >= 0 ? 0.24 : 0);

interface Seg { ax: number; az: number; dx: number; dz: number; l: number; w: number; r: number; c: number }
export class PeoplePaths {
  readonly runs: Run[] = []; readonly zebras: [number, number, number, number, number][] = [];
  /** True when runs and links are there; people are laid run by run after that. */
  ready = false;
  private segs = new Map<number, Seg[]>(); private grid = new Map<number, number[]>(); private tips = new Map<number, number[]>(); private people = new Map<number, Person[]>(); private laying: { id: number; g: Generator<void, Person[]> } | null = null; private work: Generator<void>; private solids: number[] = []; private cells = new Map<number, number[]>(); private bigs = new Map<number, Seg[]>(); private benches: Person[] | null = null;
  constructor(readonly city: City) { this.work = this.build(); }

  /** Goes on with the preparations for about `ms` milliseconds. */
  prepare(ms: number): boolean { if (this.ready) return true; const t = performance.now(); do if (this.work.next().done) { this.ready = true; break; } while (performance.now() - t < ms); return this.ready; }

  // ---------------------------------------------------------------- what is where
  private key(x: number, z: number, c = HASH) { return (Math.floor(x / c) + 500) * 1000 + Math.floor(z / c) + 500; }
  /** Distance to the edge of the nearest road with a footpath; own and along: leave out this road and those along its direction. */
  private big(x: number, z: number, own = -1, dx = 0, dz = 0, max = 9): number {
    let b = max; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = this.segs.get(this.key(x + i * HASH, z + j * HASH)); if (a) for (const e of a) { if (e.r === own || e.c > 2 || Math.abs(e.dx * dx + e.dz * dz) > 0.9) continue; const u = clamp((x - e.ax) * e.dx + (z - e.az) * e.dz, 0, e.l), d = Math.hypot(e.ax + e.dx * u - x, e.az + e.dz * u - z) - e.w / 2; if (d < b) b = d; } } return b;
  }
  /** Everything solid between shin and head, by cells of 4 m, so that one look into one cell tells whether a body fits. */
  private *solidify(): Generator<void> {
    const list = this.city.col.list, C = 4, pad = 0.32; let n = 0;
    for (const c of list) {
      if (++n % 400 === 0) yield; if (c.y + c.hy <= LAND + 0.3 || c.y - c.hy >= LAND + 1.9) continue; const cyl = c.t === 'cyl', co = Math.cos(c.rot), si = Math.sin(c.rot), ex = (cyl ? c.hx : Math.abs(c.hx * co) + Math.abs(c.hz * si)) + pad, ez = (cyl ? c.hx : Math.abs(c.hx * si) + Math.abs(c.hz * co)) + pad, k = this.solids.length / 7;
      this.solids.push(c.x, c.z, c.hx, cyl ? -1 : c.hz, co, si, 0); const j1 = Math.floor((c.z + ez) / C), i1 = Math.floor((c.x + ex) / C);
      for (let j = Math.floor((c.z - ez) / C); j <= j1; j++) for (let i = Math.floor((c.x - ex) / C); i <= i1; i++) { const q = (i + 500) * 1000 + j + 500, a = this.cells.get(q); if (a) a.push(k); else this.cells.set(q, [k]); }
    }
  }
  /** Does a body with radius r (at most 0.32) fit here? */
  private fits(x: number, z: number, r: number): boolean {
    const a = this.cells.get((Math.floor(x / 4) + 500) * 1000 + Math.floor(z / 4) + 500), s = this.solids; if (!a) return true;
    for (let n = 0; n < a.length; n++) { const k = a[n] * 7, dx = x - s[k], dz = z - s[k + 1], hz = s[k + 3]; if (hz < 0) { const q = s[k + 2] + r; if (dx * dx + dz * dz < q * q) return false; continue; } const co = s[k + 4], si = s[k + 5], qx = Math.max(0, Math.abs(dx * co - dz * si) - s[k + 2]), qz = Math.max(0, Math.abs(dx * si + dz * co) - hz); if (qx * qx + qz * qz < r * r) return false; }
    return true;
  }
  /** More than m (at most 1) metres from the edge of every big road? */
  private off(x: number, z: number, m: number): boolean {
    if (this.city.ground.sd(this.city.ground.road, x, z) > m + 0.3) return true; const a = this.bigs.get((Math.floor(x / 8) + 500) * 1000 + Math.floor(z / 8) + 500); if (!a) return true;
    for (const e of a) { const u = clamp((x - e.ax) * e.dx + (z - e.az) * e.dz, 0, e.l), dx = e.ax + e.dx * u - x, dz = e.az + e.dz * u - z, q = e.w / 2 + m; if (dx * dx + dz * dz <= q * q) return false; } return true;
  }
  clear(x: number, z: number, r = BODY): boolean { return this.fits(x, z, r); }
  /** Pavement, lane edge or park walk: anywhere a walker may be without crossing a big road. */
  paved(x: number, z: number): boolean { const g = this.city.ground; return this.off(x, z, 0.12) && g.sd(g.water, x, z) > 0.3; }

  private *build(): Generator<void> {
    const roads = this.city.plan.roads;
    roads.forEach((r, ri) => { if (r.c === 5) return; for (let s = 0; s < r.p.length - 1; s++) { const [ax, az] = r.p[s], l = Math.hypot(r.p[s + 1][0] - ax, r.p[s + 1][1] - az); if (l < 0.05) continue; const e: Seg = { ax, az, dx: (r.p[s + 1][0] - ax) / l, dz: (r.p[s + 1][1] - az) / l, l, w: r.w, r: ri, c: r.c }, seen = new Set<number>(); for (let t = 0; ; t += 4) { const u = Math.min(t, l); seen.add(this.key(ax + e.dx * u, az + e.dz * u)); if (t >= l) break; } for (const k of seen) { const a = this.segs.get(k); if (a) a.push(e); else this.segs.set(k, [e]); } if (r.c <= 2) { const q = r.w / 2 + 1.1, x1 = Math.floor((Math.max(ax, ax + e.dx * l) + q) / 8), z1 = Math.floor((Math.max(az, az + e.dz * l) + q) / 8); for (let i = Math.floor((Math.min(ax, ax + e.dx * l) - q) / 8); i <= x1; i++) for (let j = Math.floor((Math.min(az, az + e.dz * l) - q) / 8); j <= z1; j++) { const k = (i + 500) * 1000 + j + 500, a = this.bigs.get(k); if (a) a.push(e); else this.bigs.set(k, [e]); } } } });
    yield; yield* this.solidify(); let q = 0; for (let i = 0; i < roads.length; i++) if (roads[i].c <= 2) { this.zebraOf(roads[i], i); if (++q % 12 === 0) yield; }
    for (let i = 0; i < roads.length; i++) { const r = roads[i]; if (r.c === 4) continue; if (r.c === 5) this.side(r, i, 0); else if (r.c === 3) this.side(r, i, i % 2 ? 1 : -1); else { this.side(r, i, 1); this.side(r, i, -1); } yield; }
    { let k = 0; for (const r of this.runs) { if (r.c <= 2 && this.isle(r)) continue; r.id = k; this.runs[k++] = r; if (k % 200 === 0) yield; } this.runs.length = k; }
    for (const r of this.runs) for (let i = 0; i < r.n; i++) { const k = this.key(r.x[i], r.z[i], 4), a = this.grid.get(k), v = r.id * 4096 + i; if (a) a.push(v); else this.grid.set(k, [v]); if (i < 2 || i > r.n - 3) { const k = this.key(r.x[i], r.z[i], 12), a = this.tips.get(k); if (a) a.push(v); else this.tips.set(k, [v]); } }
    yield; yield* this.stalls(); for (const r of this.runs) { this.join(r); yield; } for (const z of this.zebras) { this.crossing(z); yield; }
  }
  private land = new Map<number, boolean>();
  /** Does this run go round a traffic island (less than 420 m2 within big roads: fountains, statues, flower beds)? Nobody walks there. */
  private isle(r: Run): boolean {
    const C = 1.5, m = r.n >> 1, i0 = Math.floor((r.x[m] + r.nx[m] * 0.8) / C), j0 = Math.floor((r.z[m] + r.nz[m] * 0.8) / C), seen = new Set<number>(), todo = [i0, j0]; let big = false;
    while (todo.length) {
      const j = todo.pop()!, i = todo.pop()!, k = (i + 2000) * 4000 + j + 2000; if (seen.has(k)) continue; const known = this.land.get(k); if (known !== undefined) { big = known; break; }
      if (seen.size && !this.off((i + 0.5) * C, (j + 0.5) * C, 0.2)) continue; seen.add(k); if (seen.size > 186) { big = true; break; } todo.push(i + 1, j, i - 1, j, i, j + 1, i, j - 1);
    }
    for (const k of seen) this.land.set(k, big); return !big;
  }
  /** The same rule as the painted zebras in src/render/city/env-marks.ts: near both ends, just before the crossing road. */
  private zebraOf(r: Road, ri: number) {
    let len = 0; for (let s = 0; s < r.p.length - 1; s++) len += Math.hypot(r.p[s + 1][0] - r.p[s][0], r.p[s + 1][1] - r.p[s][1]); if (len < 9) return;
    for (const back of [false, true]) {
      const p = back ? r.p.slice().reverse() : r.p; let hit = false, done = false, t = 0;
      for (let s = 0; s < p.length - 1 && !done; s++) {
        const [ax, az] = p[s], [bx, bz] = p[s + 1], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / (l || 1), dz = (bz - az) / (l || 1);
        for (let q = 0; q < l; q += 0.5, t += 0.5) {
          const x = ax + dx * q, z = az + dz * q, c = this.big(x, z, ri, dx, dz); if (t < 1.2 && c < 0.5) hit = true; if (t >= 1.2 && !hit) { done = true; break; } if (!hit || c < 2.0) { if (t > 16) { done = true; break; } continue; }
          done = true; if (Math.abs(x) > MAP_HX || Math.abs(z) > MAP_HZ || t > len * 0.45 || this.zebras.some((k) => Math.hypot(k[0] - k[2] * 1.1 - x, k[1] - k[3] * 1.1 - z) < 12 && Math.abs(k[2] * dx + k[3] * dz) > 0.85 && Math.abs((k[0] - k[2] * 1.1 - x) * dx + (k[1] - k[3] * 1.1 - z) * dz) > 1.2)) break;
          this.zebras.push([x + dx * 1.1, z + dz * 1.1, dx, dz, r.w]); break;
        }
      }
    }
  }

  // ---------------------------------------------------------------- runs
  private side(r: Road, ri: number, sd: number) {
    const F = FOOTPATH[r.c], off = r.c <= 2 ? r.w / 2 + F / 2 : r.c === 3 ? r.w / 2 - 0.62 : 0, half = r.c <= 2 ? F / 2 - 0.27 : r.c === 3 ? 0.35 : r.w / 2 - 0.35, g = this.city.ground, X: number[] = [], Z: number[] = [], NX: number[] = [], NZ: number[] = [], free: number[] = [];
    const pts: [number, number][] = []; let t = 0; for (let s = 0; s < r.p.length - 1; s++) { const [ax, az] = r.p[s], [bx, bz] = r.p[s + 1], l = Math.hypot(bx - ax, bz - az); for (; t < l; t += 1) pts.push([ax + ((bx - ax) * t) / l, az + ((bz - az) * t) / l]); t -= l; } pts.push(r.p[r.p.length - 1]);
    const flush = () => { if (X.length >= 4) this.channel(r.c, X, Z, NX, NZ, free); X.length = Z.length = NX.length = NZ.length = free.length = 0; };
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = ((b[1] - a[1]) / l) * (sd || 1), nz = (-(b[0] - a[0]) / l) * (sd || 1), x = pts[i][0] + nx * off, z = pts[i][1] + nz * off;
      let ok = Math.abs(x) < MAP_HX - 3 && Math.abs(z) < MAP_HZ - 3 && g.sd(g.water, x, z) > 0.8, m = 0;
      if (ok && r.c <= 2) ok = g.sd(g.road, x, z) > 0.45 && (g.sd(g.road, x + nx * (F / 2 + 0.7), z + nz * (F / 2 + 0.7)) > 0.4 || this.big(x + nx * (F / 2 + 0.7), z + nz * (F / 2 + 0.7), ri) > 0.4); // not across a road, not on a median
      else if (ok) ok = g.sd(g.foot, x, z) > 0.1;
      if (ok) { for (let k = -KMAX; k <= KMAX; k++) { const e = k * STEP; if (Math.abs(e) > half + 0.01) continue; const px = x + nx * e, pz = z + nz * e; if (r.c <= 2 && k < 0 && g.sd(g.road, px, pz) < 0.24) continue; if (this.fits(px, pz, BODY)) m |= 1 << (k + KMAX); } }
      if (!m) { flush(); continue; } X.push(x); Z.push(z); NX.push(nx); NZ.push(nz); free.push(m);
    }
    flush();
  }
  /** The best way through the free places, and how wide it is. Where there is no way the run ends and another begins. */
  private channel(c: RoadClass, X: number[], Z: number[], NX: number[], NZ: number[], free: number[]) {
    const K = KMAX * 2 + 1, n = X.length, cost = new Float32Array(n * K).fill(1e9), from = new Int8Array(n * K); let start = 0;
    const cut = (a: number, b: number) => {
      if (b - a < 4) return; let k = 0; for (let q = 1; q < K; q++) if (cost[(b - 1) * K + q] < cost[(b - 1) * K + k]) k = q;
      const m = b - a, r: Run = { id: this.runs.length, c, n: m, x: Float32Array.from(X.slice(a, b)), z: Float32Array.from(Z.slice(a, b)), nx: Float32Array.from(NX.slice(a, b)), nz: Float32Array.from(NZ.slice(a, b)), lo: new Float32Array(m), hi: new Float32Array(m), links: [] };
      for (let i = b - 1; i >= a; i--) { let l = k, h = k; while (l > 0 && free[i] & (1 << (l - 1))) l--; while (h < K - 1 && free[i] & (1 << (h + 1))) h++; r.lo[i - a] = (l - KMAX) * STEP; r.hi[i - a] = (h - KMAX) * STEP; k = from[i * K + k]; }
      this.runs.push(r);
    };
    for (let i = 0; i < n; i++) {
      let any = false; for (let k = 0; k < K; k++) { if (!(free[i] & (1 << k))) continue; const own = Math.abs(k - KMAX) * 0.12 + (free[i] & (1 << (k - 1)) ? 0 : 0.5) + (free[i] & (1 << (k + 1)) ? 0 : 0.5); let b = 1e9, f = k; if (i === start) b = 0; else for (let d = -2; d <= 2; d++) { const q = k + d; if (q < 0 || q >= K) continue; const v = cost[(i - 1) * K + q] + d * d * 0.55; if (v < b) { b = v; f = q; } } if (b < 1e8) { cost[i * K + k] = b + own; from[i * K + k] = f; any = true; } }
      if (!any) { cut(start, i); start = i; i--; if (free[start] === 0) break; for (let k = 0; k < K; k++) cost[start * K + k] = 1e9; }
    }
    cut(start, n);
  }

  // ---------------------------------------------------------------- at the stalls
  private traders: Person[] = [];
  /** Keeps the walkers half a metre away from somebody who stands here; false when that would close the footpath. */
  private claim(x: number, z: number): boolean {
    const by = new Map<Run, [number, number][]>(); this.nearest(x, z, 1.35, -1, (r, i) => { const dx = x - r.x[i], dz = z - r.z[i], e = dx * r.nx[i] + dz * r.nz[i], a = Math.abs(dx * r.nz[i] - dz * r.nx[i]); if (a > 0.85 || e + 0.5 <= r.lo[i] || e - 0.5 >= r.hi[i]) return; const l = by.get(r); if (l) l.push([i, e]); else by.set(r, [[i, e]]); });
    const cut: [Run, [number, number][], boolean][] = []; for (const [r, l] of by) { const below = Math.min(...l.map(([i, e]) => e - 0.5 - r.lo[i])), above = Math.min(...l.map(([i, e]) => r.hi[i] - e - 0.5)); if (Math.max(below, above) < 0.15) return false; cut.push([r, l, below >= above]); }
    for (const [r, l, below] of cut) for (const [i, e] of l) if (below) r.hi[i] = Math.min(r.hi[i], e - 0.5); else r.lo[i] = Math.max(r.lo[i], e + 0.5); return true;
  }
  private *stalls(): Generator<void> {
    let k = 0; const g = this.city.ground, ok = (x: number, z: number) => this.fits(x, z, 0.24) && g.sd(g.road, x, z) > 0.4 && g.sd(g.water, x, z) > 0.5 && !this.traders.some((q) => Math.abs(q.x - x) < 0.72 && Math.hypot(q.x - x, q.z - z) < 0.72); for (const p of this.city.props) {
      const goods = p.k === 'street-goods' && (p.a?.[0] === 2 || p.a?.[0] === 4), d = goods ? [0.4, 0.4, 0.8] : STALLS[p.k]; if (!d || p.y > LAND + 0.4) continue; if (++k % 12 === 0) yield;
      const rnd = mulberry32(((Math.round(p.x * 10) * 73856093) ^ (Math.round(p.z * 10) * 19349663) ^ 0x51ed) >>> 0), [f, area] = this.busy(p.x, p.z), u = rnd() * (f < 1 ? 0.75 : 1) + (f > 2 ? 0.1 : 0), n = u < 0.22 ? 0 : u < 0.58 ? 1 : u < 0.86 ? 2 : 3, c = 8000000 + k * 8, rot = p.rot ?? 0, co = Math.cos(rot), si = Math.sin(rot), at = (x: number, z: number): [number, number] => [p.x + x * co + z * si, p.z - x * si + z * co], who: [number, number, number, boolean][] = [], x0 = (rnd() - 0.5) * 0.5;
      for (let i = 0; i < n; i++) { const e = clamp(x0 + (i - (n - 1) / 2) * 0.62, -d[2] - 0.1, d[2] + 0.1); for (const z of [0.36, 0.6]) { const q = at(e, d[0] + z + rnd() * 0.12); if (ok(q[0], q[1]) && this.claim(q[0], q[1])) { who.push([q[0], q[1], rot + (rnd() - 0.5) * 0.5 + e * 0.35, false]); break; } } }
      const side = rnd() < 0.5 ? -1 : 1, back = (rnd() - 0.5) * 0.6; for (const [x, z] of [[back, -d[1] - 0.36], [side * (d[2] + 0.38), 0.1], [-side * (d[2] + 0.38), 0.1]].slice(CLOSED.has(p.k) ? 1 : 0)) { const q = at(x, z); if (!ok(q[0], q[1]) || !this.claim(q[0], q[1])) continue; who.push([q[0], q[1], rot + Math.PI + (Math.abs(x) > 0.5 ? Math.sign(x) * 0.5 : 0), true]); break; }
      who.forEach(([x, z, yaw, sells], i) => { const q = this.still(c + i, Math.floor(rnd() * 1e9), 'stall', i, who.length, c, area, x, this.floor(x, z), z, yaw); if (sells) q.sells = true; this.traders.push(q); });
    }
  }

  // ---------------------------------------------------------------- links
  private nearest(x: number, z: number, r: number, skip: number, fn: (run: Run, i: number, d: number) => void, g = this.grid, C = 4) { for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j++) for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) { const a = g.get((i + 500) * 1000 + j + 500); if (a) for (const v of a) { const q = this.runs[Math.floor(v / 4096)], k = v % 4096; if (q.id === skip) continue; const dx = q.x[k] - x, dz = q.z[k] - z, d = dx * dx + dz * dz; if (d < r * r) fn(q, k, Math.sqrt(d)); } } }
  private mid(r: Run, i: number): [number, number] { const e = (r.lo[i] + r.hi[i]) / 2; return [r.x[i] + r.nx[i] * e, r.z[i] + r.nz[i] * e]; }
  /** Can somebody walk straight from a to b? zebra: may cross the big road. */
  private open(a: [number, number], b: [number, number], zebra = false): boolean { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 0.5)); for (let i = 1; i < n; i++) { const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n; if (!this.fits(x, z, 0.3) || (!zebra && !this.paved(x, z))) return false; } return true; }
  private link(a: Run, ia: number, b: Run, ib: number, kind: Link['kind'], via: [number, number][]) { if (a.links.some((l) => (l.a === a.id ? l.b : l.a) === b.id && Math.abs((l.a === a.id ? l.ia : l.ib) - ia) < 6)) return; const l: Link = { a: a.id, ia, b: b.id, ib, kind, via }; a.links.push(l); b.links.push(l); }
  private join(r: Run) {
    for (const end of [0, 1]) {
      const best = new Map<number, [number, number, number]>(), last = end ? r.n - 1 : 0, dir = end ? 1 : -1;
      for (let k = 0; k < 4; k++) { const i = last - dir * k; if (i < 0 || i >= r.n) break; const [x, z] = this.mid(r, i); this.nearest(x, z, r.c === 3 ? 4.2 : 2.3, r.id, (q, j, d) => { const b = best.get(q.id), v = d + k * 0.2; if (!b || v < b[2]) best.set(q.id, [i, j, v]); }); }
      for (const [id, [i, j]] of best) { const q = this.runs[id]; if (!r.links.some((l) => (l.a === r.id ? l.b : l.a) === id) && this.open(this.mid(r, i), this.mid(q, j))) this.link(r, i, q, j, 'corner', []); }
      const p = this.mid(r, last), o = this.mid(r, last - dir * Math.min(2, r.n - 1)), l = Math.hypot(p[0] - o[0], p[1] - o[1]) || 1, dx = (p[0] - o[0]) / l, dz = (p[1] - o[1]) / l; let bd = 11, bq: Run | null = null, bj = 0;
      this.nearest(p[0], p[1], 11, r.id, (q, j, d) => { if (d < 1 || best.has(q.id) || d >= bd) return; const m = this.mid(q, j); if (((m[0] - p[0]) * dx + (m[1] - p[1]) * dz) / d < 0.86) return; bd = d; bq = q; bj = j; }, this.tips, 12);
      if (bq && this.open(p, this.mid(bq, bj))) this.link(r, last, bq, bj, 'mouth', []);
    }
  }
  private crossing(z: [number, number, number, number, number]) {
    const nx = -z[3], nz = z[2], ends: { r: Run; i: number; via: [number, number][] }[] = [];
    for (const s of [1, -1]) {
      const via: [number, number][] = []; let c = z, found: Run | null = null, fi = 0;
      for (let hop = 0; hop < 4 && !found; hop++) {
        const h = c[4] / 2; via.push([c[0] + nx * s * (h - 0.3), c[1] + nz * s * (h - 0.3)]); const px = c[0] + nx * s * (h + 1.2), pz = c[1] + nz * s * (h + 1.2); let b = 2.6;
        this.nearest(px, pz, 2.6, -1, (r, i, d) => { if (r.c <= 2 && d < b) { b = d; found = r; fi = i; } }); if (found) break;
        let nd = 26, nz2: typeof z | null = null; for (const k of this.zebras) { if (k === c || Math.abs(k[2] * z[2] + k[3] * z[3]) < 0.8) continue; const f = ((k[0] - c[0]) * nx + (k[1] - c[1]) * nz) * s, a = Math.abs((k[0] - c[0]) * z[2] + (k[1] - c[1]) * z[3]); if (f > h && f < nd && a < 5) { nd = f; nz2 = k; } } if (!nz2) break; c = nz2; via.push([c[0] - nx * s * (c[4] / 2 - 0.3), c[1] - nz * s * (c[4] / 2 - 0.3)]);
      }
      if (!found) return; ends.push({ r: found, i: fi, via });
    }
    const [A, B] = ends; if (A.r === B.r) return; const way: [number, number][] = [this.mid(A.r, A.i), ...A.via.slice().reverse(), ...B.via, this.mid(B.r, B.i)]; for (let i = 0; i + 1 < way.length; i++) if (!this.open(way[i], way[i + 1], true)) return; this.link(A.r, A.i, B.r, B.i, 'zebra', way.slice(1, -1));
  }

  // ---------------------------------------------------------------- people
  private busy(x: number, z: number): [number, number] { let f = 1, a = -1, b = 1e9; CITY_AREAS.forEach((q, i) => { const d = Math.hypot(q.x - x, q.z - z); if (d < b) { b = d; a = i; } const k = BUSY[q.id] ?? 1, w = 1 - clamp((d - q.r - 25) / 55, 0, 1); f *= 1 + (k - 1) * w; }); return [Math.min(3, f), a]; }
  /** Everybody who lives on a run. */
  of(run: Run): Person[] { while (!this.lay(run, 1e9)); return this.people.get(run.id)!; }
  /** Goes on laying the routes of a run until the clock says `end`; true when they are all there. The result does not depend on the pauses. */
  private lay(run: Run, end: number): boolean {
    if (this.people.has(run.id)) return true; if (this.laying?.id !== run.id) this.laying = { id: run.id, g: this.settle(run) };
    for (;;) { const r = this.laying.g.next(); if (r.done) { this.people.set(run.id, r.value); this.laying = null; return true; } if (performance.now() > end) return false; }
  }
  has(run: Run): boolean { return this.people.has(run.id); }
  private *settle(run: Run): Generator<void, Person[]> {
    const rnd = mulberry32(run.id * 7919 + 13), out: Person[] = [], [f, area] = this.busy(run.x[run.n >> 1], run.z[run.n >> 1]); let want = run.n * CROWD[run.c] * f; want = Math.floor(want) + (rnd() < want % 1 ? 1 : 0);
    let c = 0; const id = () => run.id * 64 + out.length, comp = () => run.id * 64 + 48 + c++; const taken: [number, number][] = [];
    while (want > 0 && c < 15 && out.length < 44) {
      yield;
      const u = rnd(), i = Math.floor(rnd() * run.n), seed = Math.floor(rnd() * 1e9);
      if (u < 0.3 && run.c <= 2 && f > 0.9) { const n = want > 2 && rnd() < 0.45 ? 3 : want > 1 ? 2 : 1; const g = this.group(run, i, n, rnd, taken); if (g) { const cc = comp(); g.forEach((q, k) => out.push({ ...this.still(id(), seed + k * 7, n === 1 ? 'one' : 'group', k, n, cc, area, q[0], q[1], q[2], q[3]) })); want -= n; continue; } }
      const kind: Kind = want > 1 && u < 0.5 ? (rnd() < 0.42 ? 'child' : 'two') : 'one', wide = kind === 'one' ? 0 : kind === 'child' ? HAND : 0.33, way = this.route(run, i, 20 + rnd() * 45, 20 + rnd() * 45, wide, kind === 'child', rnd); if (!way) { want -= 0.5; continue; }
      const cc = comp(), pace = kind === 'one' ? (rnd() < 0.16 ? -1 : rnd() < 0.4 ? 1 : 0) : 0, n = kind === 'one' ? 1 : 2, plan = this.plan(way.len, way.safe, rnd, n, 0.78 + pace * 0.17 + ((cc * 0.618034) % 1) * 0.2 + (n === 1 && pace >= 0 ? 0.24 : 0)), t0 = rnd() * plan.period;
      for (let k = 0; k < n; k++) { const o = way.lay(k), b = way.lay(k, true); out.push({ id: id(), seed: seed + k * 7, kind, role: k, mates: n, company: cc, pace, area, x: way.x, z: way.z, r: way.r, out: o, back: b, n: o.length / 3, gap: way.gap, legs: plan.legs, period: plan.period, t0, yaw: 0 }); } want -= n;
    }
    return out;
  }
  private still(id: number, seed: number, kind: Kind, role: number, mates: number, company: number, area: number, x: number, y: number, z: number, yaw: number): Person { const o = Float32Array.of(x, y, z); return { id, seed, kind, role, mates, company, pace: 0, area, x, z, r: 0.5, out: o, back: o, n: 1, gap: 1, legs: [], period: 0, t0: (seed % 1000) / 10, yaw }; }
  private floor(x: number, z: number) { return this.city.col.ground(x, z, LAND + 0.32, 0.1); }
  /** One, two or three who stand on the inner side of the footpath, leaving room to pass. */
  private group(run: Run, i: number, n: number, rnd: Rnd, taken: [number, number][]): [number, number, number, number][] | null {
    if (i < 3 || i > run.n - 4 || run.hi[i] - run.lo[i] < 1.4 || taken.some((q) => Math.abs(q[0] - i) < 5)) return null;
    const e = run.hi[i] - 0.02, x = run.x[i] + run.nx[i] * e, z = run.z[i] + run.nz[i] * e, tx = -run.nz[i], tz = run.nx[i], at: [number, number][] = n === 1 ? [[0, 0]] : n === 2 ? [[-0.42 - rnd() * 0.08, 0.04 * rnd()], [0.42, 0]] : [[-0.52, 0.02], [0.5, 0], [0.02, -0.46]], q = at.map(([a, b]) => [x + tx * a + run.nx[i] * b, z + tz * a + run.nz[i] * b]), g = this.city.ground;
    if (q.some(([a, b]) => !this.clear(a, b, BODY) || g.sd(g.road, a, b) < 0.5)) return null; taken.push([i, 1]); const mx = q.reduce((s, v) => s + v[0], 0) / n, mz = q.reduce((s, v) => s + v[1], 0) / n;
    return q.map(([a, b]) => { const dx = n === 1 ? -run.nx[i] + tx * (rnd() - 0.5) * 2 : mx - a, dz = n === 1 ? -run.nz[i] + tz * (rnd() - 0.5) * 2 : mz - b; return [a, this.floor(a, b), b, Math.atan2(-dx, -dz) + (rnd() - 0.5) * 0.4]; });
  }
  /** A way through runs and links from sample i of a run: `ahead` metres one way, `behind` the other. */
  private route(run: Run, i0: number, ahead: number, behind: number, wide: number, hand: boolean, rnd: Rnd) {
    type W = { x: number; z: number; rx: number; rz: number; lo: number; hi: number }; const need = wide * 2 + 0.02, used = new Set<number>([run.id]);
    if (run.hi[i0] - run.lo[i0] < need) return null;
    const go = (first: number, len: number): W[] => {
      const o: W[] = []; let r = run, i = i0, d = first, left = len, since = 0;
      for (let guard = 0; guard < 400 && left > 0; guard++) {
        const last = d > 0 ? r.n - 1 : 0, togo = Math.abs(last - i); let took = false;
        if (since > 2) for (const l of r.links) {
          const here = l.a === r.id, li = here ? l.ia : l.ib, q = this.runs[here ? l.b : l.a], j = here ? l.ib : l.ia; if (li !== i || used.has(q.id) || q.hi[j] - q.lo[j] < need) continue; if (togo > 4 && rnd() > (l.kind === 'zebra' ? 0.3 : 0.35)) continue;
          const via = here ? l.via : l.via.slice().reverse(), p = this.mid(r, i); let [cx, cz] = p; for (const v of via) { const w = Math.hypot(v[0] - cx, v[1] - cz), m = Math.max(1, Math.round(w)), dx = (v[0] - cx) / (w || 1), dz = (v[1] - cz) / (w || 1); for (let k = 1; k <= m; k++) o.push({ x: cx + ((v[0] - cx) * k) / m, z: cz + ((v[1] - cz) * k) / m, rx: -dz, rz: dx, lo: -Math.max(0.35, wide), hi: Math.max(0.35, wide) }); left -= w; [cx, cz] = v; }
          if (!via.length) { const m = this.mid(q, j), w = Math.hypot(m[0] - cx, m[1] - cz), c = Math.floor(w); for (let k = 1; k < c; k++) o.push({ x: cx + ((m[0] - cx) * k) / c, z: cz + ((m[1] - cz) * k) / c, rx: -(m[1] - cz) / w, rz: (m[0] - cx) / w, lo: -Math.max(0.2, wide), hi: Math.max(0.2, wide) }); left -= w; }
          // go on along the longer or the straighter way
          const t = Math.max(0, j - 1), u = Math.min(q.n - 1, j + 1), ax = o.length ? p[0] - (o[Math.max(0, o.length - 4)]?.x ?? p[0]) : 0, az = o.length ? p[1] - (o[Math.max(0, o.length - 4)]?.z ?? p[1]) : 0, along = (q.x[u] - q.x[t]) * ax + (q.z[u] - q.z[t]) * az, room = j / q.n; used.add(q.id); r = q; i = j; d = room < 0.12 ? 1 : room > 0.88 ? -1 : l.kind !== 'zebra' && Math.abs(along) > 0.5 ? (along > 0 ? 1 : -1) : rnd() < 0.5 ? 1 : -1; since = 0; took = true; break;
        }
        if (!took) { if (i === last) break; i += d; since++; left--; }
        if (r.hi[i] - r.lo[i] < need) break; const tx = (r.x[Math.min(r.n - 1, i + 1)] - r.x[Math.max(0, i - 1)]) * d, tz = (r.z[Math.min(r.n - 1, i + 1)] - r.z[Math.max(0, i - 1)]) * d, right = -tz * r.nx[i] + tx * r.nz[i] > 0; // is "away from the road" on the right hand?
        o.push({ x: r.x[i], z: r.z[i], rx: right ? r.nx[i] : -r.nx[i], rz: right ? r.nz[i] : -r.nz[i], lo: right ? r.lo[i] : -r.hi[i], hi: right ? r.hi[i] : -r.lo[i] });
      }
      return o;
    };
    const turn = (w: W): W => ({ x: w.x, z: w.z, rx: -w.rx, rz: -w.rz, lo: -w.hi, hi: -w.lo }), A = go(1, ahead), B = go(-1, behind), all = [...B.reverse().map(turn), ...A], base: W[] = []; let home = 1;
    // no zigzag where two runs meet: go straight to the furthest of the next points that is hardly further away
    const pos = (w: W) => { const e = (w.lo + w.hi) / 2; return [w.x + w.rx * e, w.z + w.rz * e]; }; for (let i = 0; i < all.length; ) { if (i <= B.length) home = base.length; base.push(all[i]); const p = pos(all[i]); let k = Math.min(7, all.length - 1 - i); for (; k > 1; k--) { const q = pos(all[i + k]); if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.5 * k) break; } i += Math.max(1, k); }
    if (base.length < 16) return null;
    /** The line of somebody who keeps to his side, e metres right of the middle, smooth and clear of everything. */
    const line = (ways: W[], pref: number, off: number): [number, number][] => {
      const n = ways.length, L = new Float32Array(n), H = new Float32Array(n), E = new Float32Array(n), P: [number, number][] = [];
      for (let i = 0; i < n; i++) { let l = -9, h = 9; for (let k = Math.max(0, i - 2); k <= Math.min(n - 1, i + 2); k++) { l = Math.max(l, ways[k].lo); h = Math.min(h, ways[k].hi); } if (l + wide > h - wide) { l = ways[i].lo; h = ways[i].hi; } L[i] = l + wide; H[i] = h - wide; const p = pref * smooth(Math.min(i, n - 1 - i) / 4); E[i] = L[i] > H[i] ? (L[i] + H[i]) / 2 : clamp(p, L[i], H[i]); }
      for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = -2; k <= 2; k++) { const j = i + k; if (j >= 0 && j < n) { s += E[j]; c++; } } const e = s / c + off, w = ways[i]; P.push([w.x + w.rx * e, w.z + w.rz * e]); }
      return P;
    };
    /** Rounds off what is still sharper than some 35 degrees. */
    const bend = (P: [number, number][]) => { for (let pass = 0; pass < 10; pass++) { let any = false; for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], p = P[i], b = P[i + 1], ux = p[0] - a[0], uz = p[1] - a[1], vx = b[0] - p[0], vz = b[1] - p[1]; if (ux * vx + uz * vz > 0.8 * Math.hypot(ux, uz) * Math.hypot(vx, vz)) continue; any = true; P[i] = [p[0] * 0.4 + (a[0] + b[0]) * 0.3, p[1] * 0.4 + (a[1] + b[1]) * 0.3]; } if (!any) break; } return P; };
    const soft = (P: [number, number][]) => P.map((p, i): [number, number] => { if (!i || i === P.length - 1) return p; const a = P[i - 1], b = P[i + 1]; return [(a[0] + b[0] + 2 * p[0]) / 4, (a[1] + b[1] + 2 * p[1]) / 4]; });
    const keep = -0.2 - rnd() * 0.45, lines: [number, number][][] = [], back = base.slice().reverse().map(turn), m = wide ? 2 : 1;
    for (let k = 0; k < m; k++) lines.push(bend(soft(line(base, keep, wide ? (k ? -wide : wide) : 0))), bend(soft(line(back, keep, wide ? (k === (hand ? 1 : 0) ? -wide : wide) : 0))).reverse()); // friends keep their side of the path; a child stays at the left hand, so the two turn round together
    // whatever still touches something, or steps off the kerb where there is no crossing, ends the way there
    const n = base.length; home = clamp(home, 1, n - 2); let a = 0, b = n - 1; const g = this.city.ground;
    const way3 = (p: [number, number], q: [number, number]) => { const c = Math.max(3, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.25)); for (let k = 0; k < c; k++) if (!this.fits(p[0] + ((q[0] - p[0]) * k) / c, p[1] + ((q[1] - p[1]) * k) / c, 0.225)) return false; return true; }; // steps short enough that no corner slips in between
    /** Turns back on itself between i - w and i + w? */
    const folds = (P: [number, number][], i: number, w: number, c: number) => { const p = P[i], o = P[Math.max(0, i - w)], r = P[Math.min(n - 1, i + w)], ux = p[0] - o[0], uz = p[1] - o[1], vx = r[0] - p[0], vz = r[1] - p[1]; return ux * vx + uz * vz < -c * Math.hypot(ux, uz) * Math.hypot(vx, vz); }, far = (P: [number, number][], i: number) => Math.hypot(P[Math.min(n - 1, i + 1)][0] - P[i][0], P[Math.min(n - 1, i + 1)][1] - P[i][1]);
    const good = (i: number) => (m === 1 || [0, 1].every((d) => { const j = Math.min(n - 1, i + 1), A = lines[d], B = lines[d + 2], c = Math.hypot(A[j][0] + B[j][0] - A[i][0] - B[i][0], A[j][1] + B[j][1] - A[i][1] - B[i][1]) / 2; return Math.max(far(A, i), far(B, i)) < c * 1.7 + 0.03; })) && lines.every((P) => { const p = P[i]; if (folds(P, i, 1, 0.1) || folds(P, i, 2, 0.4)) return false; return way3(p, P[Math.min(n - 1, i + 1)]) && (this.off(p[0], p[1], 0.1) || this.striped(p[0], p[1])) && g.sd(g.water, p[0], p[1]) > 0.3; });
    for (let i = home; i < n; i++) if (!good(i)) { b = i - 1; break; } for (let i = home; i >= 0; i--) if (!good(i)) { a = i + 1; break; }
    // nobody ends his way, or stops, on a crossing
    const dry = (i: number) => lines.every((P) => this.off(P[i][0], P[i][1], 0.35)); while (b > home && !dry(b)) b--; while (a < home && !dry(a)) a++; if (b - a < 12) return null;
    // both lines meet where he turns round
    const M = 5, near = (i: number, P: [number, number][]) => way3(P[i], P[Math.min(P.length - 1, i + 1)]), centre = (L: [number, number][][], d: number, i: number): [number, number] => (m > 1 ? [(L[d][i][0] + L[d + 2][i][0]) / 2, (L[d][i][1] + L[d + 2][i][1]) / 2] : L[d][i]);
    let cut: [number, number][][] = []; for (let tries = 0; ; tries++) {
      if (b - a < 12 || tries > 8) return null; const N = b - a; cut = lines.map((P) => P.slice(a, b + 1)); const src = cut.map((P) => P.slice()); let head = true, tail = true;
      for (const [i0, st] of [[0, 1], [N, -1]]) { for (let k = 0; k < cut.length; k++) { const o = hand ? centre(src, 0, i0) : src[k & 2][i0], r = hand ? centre(src, 1, i0) : src[k | 1][i0], g = k & 1 ? -0.5 : 0.5, hx = (r[0] - o[0]) * g, hz = (r[1] - o[1]) * g; for (let j = 0; j < M; j++) { const w = smooth(1 - j / M), i = i0 + st * j; cut[k][i] = [src[k][i][0] + hx * w, src[k][i][1] + hz * w]; } } for (let j = 0; j <= M; j++) if (!cut.every((P) => near(i0 + st * j, P) && (j > 1 || this.off(P[i0 + st * j][0], P[i0 + st * j][1], 0.25)))) { if (st > 0) head = false; else tail = false; } }
      if (head && tail) break; if (!head) a++; if (!tail) b--;
    }
    // points evenly spaced along the middle of the company, so that two who walk together stay side by side in the corners
    const sums = [0, 1].map((d) => { const o = [0]; for (let i = 1; i <= b - a; i++) { const p = centre(cut, d, i - 1), q = centre(cut, d, i); o.push(o[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); } return o; }), len = (sums[0][b - a] + sums[1][b - a]) / 2, N = Math.max(8, Math.round(len / 0.7)) + 1, gap = len / (N - 1);
    const even = (P: [number, number][], S: number[]) => { const o = new Float32Array(N * 3), L = S[S.length - 1]; let i = 1; for (let k = 0; k < N; k++) { const at = (L * k) / (N - 1); while (at > S[i] && i < P.length - 1) i++; const f = clamp((at - S[i - 1]) / (S[i] - S[i - 1] || 1), 0, 1), x = P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, z = P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f; o[k * 3] = x; o[k * 3 + 1] = this.floor(x, z); o[k * 3 + 2] = z; } for (let k = 1; k < N - 1; k++) o[k * 3 + 1] = (o[k * 3 - 2] + 2 * o[k * 3 + 1] + o[k * 3 + 4]) / 4; return o; };
    const laid = cut.map((P, k) => even(P, sums[k & 1])); // and a last look: no fold, nobody hurries through a corner
    for (const a of laid) for (let i = 3; i + 3 < a.length; i += 3) { const ux = a[i] - a[i - 3], uz = a[i + 2] - a[i - 1], vx = a[i + 3] - a[i], vz = a[i + 5] - a[i + 2], u = Math.hypot(ux, uz), v = Math.hypot(vx, vz); if (u > gap * 1.8 || v > gap * 1.8 || ux * vx + uz * vz < -0.15 * u * v) return null; }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of cut[0]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const safe = (s: number) => { const i = a + Math.round((s / len) * (b - a)); for (let k = -2; k <= 2; k++) if (!dry(clamp(i + k, a, b))) return false; return true; };
    return { len, gap, safe, x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2 + 1, lay: (k: number, back = false) => laid[k * 2 + (back ? 1 : 0)] };
  }
  /** On the white bars, or on the median between two of them. */
  private striped(x: number, z: number): boolean { return this.zebras.some((k) => { const dx = x - k[0], dz = z - k[1]; return Math.abs(dx * k[2] + dz * k[3]) < 3.4 && Math.abs(-dx * k[3] + dz * k[2]) < k[4] / 2 + 1.5; }); }
  /** What happens on the way: stand a while at both ends, perhaps once between. */
  private plan(len: number, safe: (s: number) => boolean, rnd: Rnd, n: number, v: number): { legs: Leg[]; period: number } {
    const legs: Leg[] = []; let t = 0; const stop = (s: number, min: number, max: number) => { const d = min + rnd() * (max - min), u = rnd(), act = n > 1 ? Act.Talk : u < 0.4 ? Act.Phone : u < 0.55 ? Act.Call : u < 0.7 ? Act.Clasp : Act.Stand; legs.push({ t, d, s0: s, s1: s, act, turn: (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 1.6) }); t += d; }, walk = (a: number, b: number) => { const d = legTime(Math.abs(b - a), v); legs.push({ t, d, s0: a, s1: b, act: Act.Walk, turn: 0 }); t += d; };
    for (const back of [false, true]) { const a = back ? len : 0, b = back ? 0 : len; stop(a, 5, 22); const m = len * (0.3 + rnd() * 0.4); if (len > 34 && rnd() < 0.45 && safe(m)) { walk(a, m); stop(m, 5, 16); walk(m, b); } else walk(a, b); } return { legs, period: t };
  }

  /** People on the benches of the parks and squares. */
  private seats(): Person[] {
    if (this.benches) return this.benches; const out: Person[] = []; let k = 0;
    for (const p of this.city.props) { if (p.k !== 'parks-bench' && p.k !== 'street-bench') continue; const street = p.k === 'street-bench', low = street ? 0.035 : 0, room = (a: number) => this.fits(p.x - Math.sin(a) * 0.62, p.z - Math.cos(a) * 0.62, 0.2); let turn = Math.PI; if (street) { const a = Math.round(p.x * 7) & 1 && !p.a?.[1] ? 0 : Math.PI, b = Math.PI - a; if (room((p.rot ?? 0) + a)) turn = a; else if (!p.a?.[1] && room((p.rot ?? 0) + b)) turn = b; else continue; } const rnd = mulberry32(((Math.round(p.x * 10) * 73856093) ^ (Math.round(p.z * 10) * 19349663)) >>> 0); k++; if (rnd() < 0.45) continue; const n = rnd() < 0.5 ? 2 : 1, w = p.a?.[0] ?? 1.6, yaw = (p.rot ?? 0) + turn, area = this.busy(p.x, p.z)[1], c = 9000000 + k * 4; for (let i = 0; i < n; i++) { const e = n > 1 ? (i ? 0.36 : -0.36) : (rnd() - 0.5) * Math.max(0, w - 0.8); out.push(this.still(c * 4 + i, Math.floor(rnd() * 1e9), 'bench', i, n, c, area, p.x + Math.cos(yaw) * e, p.y - low, p.z - Math.sin(yaw) * e, yaw + (n > 1 ? (i ? 1 : -1) * 0.14 : 0))); } }
    return (this.benches = out);
  }
  private hood = { x: 1e9, z: 1e9, r: 0, seen: [] as number[], todo: [] as number[] };
  /** Calls fn for everybody who may be within r of (x, z). Lays new routes for at most `ms`, the nearest first; returns false when some are still to come. */
  around(x: number, z: number, r: number, ms: number, fn: ((p: Person) => void) | null): boolean {
    if (!this.ready) return false; const h = this.hood, end = performance.now() + ms;
    if (h.x !== x || h.z !== z || h.r !== r) {
      h.x = x; h.z = z; h.r = r; const R = r + 70, seen = new Set<number>();
      for (let j = Math.floor((z - R) / 4); j <= Math.floor((z + R) / 4); j++) for (let i = Math.floor((x - R) / 4); i <= Math.floor((x + R) / 4); i++) { const a = this.grid.get(this.key(i * 4 + 1, j * 4 + 1, 4)); if (a) for (const v of a) seen.add(Math.floor(v / 4096)); }
      h.seen = [...seen]; h.todo = h.seen.filter((id) => !this.people.has(id)).map((id): [number, number] => [this.away(id, x, z), id]).sort((a, b) => b[0] - a[0]).map((v) => v[1]);
    }
    while (h.todo.length && this.lay(this.runs[h.todo[h.todo.length - 1]], end)) { h.todo.pop(); if (performance.now() > end) break; }
    if (fn) { for (const id of h.seen) { const ps = this.people.get(id); if (ps) for (const p of ps) if (Math.hypot(p.x - x, p.z - z) < p.r + r) fn(p); } for (const l of [this.seats(), this.traders]) for (const p of l) if (Math.hypot(p.x - x, p.z - z) < r) fn(p); }
    return !h.todo.length;
  }
  private away(id: number, x: number, z: number) { const r = this.runs[id], m = r.n >> 1; return Math.min(Math.hypot(r.x[0] - x, r.z[0] - z), Math.hypot(r.x[m] - x, r.z[m] - z), Math.hypot(r.x[r.n - 1] - x, r.z[r.n - 1] - z)); }
}

// ------------------------------------------------------------------ now
const at = (p: Person, a: Float32Array, s: number, o: { x: number; y: number; z: number }) => { const u = clamp(s / p.gap, 0, p.n - 1.0001), i = u | 0, f = u - i, k = i * 3; o.x = a[k] + (a[k + 3] - a[k]) * f; o.y = a[k + 1] + (a[k + 4] - a[k + 1]) * f; o.z = a[k + 2] + (a[k + 5] - a[k + 2]) * f; };
const P0 = { x: 0, y: 0, z: 0 }, P1 = { x: 0, y: 0, z: 0 };
/** Which way the path runs at s, seen by somebody who goes toward larger s. */
const heading = (p: Person, a: Float32Array, s: number) => { const l = p.gap * (p.n - 1); at(p, a, clamp(s - 0.55, 0, l - 0.6), P0); at(p, a, clamp(s + 0.55, 0.6, l), P1); return Math.atan2(-(P1.x - P0.x), -(P1.z - P0.z)); };
const blend = (a: number, b: number, t: number) => a + angle(b - a) * t;
/** Point and heading of a walker `s` metres along his way. The client uses it for people who run from shots. */
export function along(p: Person, s: number, back: boolean, o: Place): Place { const a = back ? p.back : p.out; at(p, a, s, o); o.yaw = heading(p, a, s) + (back ? Math.PI : 0); return o; }
/** Metres along his way at world time t, and on which of the two lines: 0 going out, 1 coming back. */
export function wayAt(p: Person, t: number, o: { s: number; back: number }): void {
  let q = (t + p.t0) % p.period; if (q < 0) q += p.period; let i = 0; while (i < p.legs.length - 1 && q >= p.legs[i].t + p.legs[i].d) i++; const l = p.legs[i]; if (l.act === Act.Walk) { o.back = l.s1 < l.s0 ? 1 : 0; o.s = l.s0 + (o.back ? -1 : 1) * legWay(q - l.t, Math.abs(l.s1 - l.s0), cruise(p)); return; }
  const v = p.legs[(i + p.legs.length - 1) % p.legs.length]; o.back = v.s1 < v.s0 ? 1 : 0; o.s = l.s0;
}
/** Speaker of a company, changes every few seconds. */
const speaker = (p: Person, t: number) => { const k = Math.floor(t / 5.6 + p.company * 0.37); return Math.floor((((k * 0.754877 + p.company * 0.569840) % 1) + 1) % 1 * p.mates); };

/** Where a person is at world time t. Pure. */
export function placeAt(p: Person, t: number, o: Place): Place {
  if (!p.period) {
    o.x = p.out[0]; o.y = p.out[1]; o.z = p.out[2]; o.yaw = p.yaw; o.v = 0; const k = (t + p.t0) / 23, c = Math.floor(k), u = ((c * 0.6180339 + (p.seed % 977) / 977) % 1 + 1) % 1; o.since = (k - c) * 23; o.left = 23 - o.since;
    if (p.kind === 'bench') { o.act = p.mates > 1 && u < 0.75 ? (speaker(p, t) === p.role ? Act.SitTalk : Act.Sit) : u < 0.5 ? Act.Sit : Act.SitPhone; return o; }
    if (p.mates > 1) { o.act = speaker(p, t) === p.role ? Act.Talk : p.kind === 'stall' && u < 0.22 ? Act.Phone : p.kind === 'stall' && u < 0.45 ? Act.Stand : p.seed & 1 ? Act.Listen : Act.Clasp; return o; } o.act = u < 0.45 ? Act.Phone : u < 0.6 ? Act.Call : u < 0.75 ? Act.Clasp : Act.Stand; return o;
  }
  let q = (t + p.t0) % p.period; if (q < 0) q += p.period; let i = 0; while (i < p.legs.length - 1 && q >= p.legs[i].t + p.legs[i].d) i++; const l = p.legs[i], n = p.legs.length; q -= l.t; o.since = q; o.left = l.d - q;
  if (l.act === Act.Walk) { const d = Math.abs(l.s1 - l.s0), v = cruise(p), back = l.s1 < l.s0; along(p, l.s0 + (back ? -1 : 1) * legWay(q, d, v), back, o); o.v = legSpeed(q, d, v); o.act = Act.Walk; return o; }
  // standing: turn to one side, and in time turn to the way on
  const prev = p.legs[(i + n - 1) % n], next = p.legs[(i + 1) % n], pb = prev.s1 < prev.s0, nb = next.s1 < next.s0; along(p, l.s0, pb, o); const from = o.yaw, to = heading(p, nb ? p.back : p.out, l.s0) + (nb ? Math.PI : 0), face = p.mates > 1 && p.kind !== 'child' ? from + (p.role ? -1.35 : 1.35) * (pb ? -1 : 1) : from + l.turn, h = Math.min(l.d / 3, p.kind === 'child' ? 2.2 : 1.3);
  const yawAt = (q: number) => (q < h ? blend(from, face, smooth(q / h)) : l.d - q < h ? blend(face, to, smooth(1 - (l.d - q) / h)) : face); o.yaw = yawAt(q); o.v = 0;
  if (p.kind === 'child') { // hand in hand round the point between them
    const w = p.role ? -HAND : HAND, u = smooth(q / l.d), y = blend(o.yaw, yawAt(Math.min(l.d, q + 0.05)), 1) - o.yaw; at(p, nb ? p.back : p.out, l.s0, P1); o.x += (P1.x - o.x) * u + w * (Math.cos(o.yaw) - lerp(Math.cos(from), Math.cos(to), u)); o.z += (P1.z - o.z) * u - w * (Math.sin(o.yaw) - lerp(Math.sin(from), Math.sin(to), u)); o.v = Math.abs(y / 0.05) * HAND;
    o.act = o.v > 0.3 ? Act.Walk : Act.Stand; return o;
  }
 o.act = p.mates > 1 ? (speaker(p, t) === p.role ? Act.Talk : Act.Clasp) : l.act; return o;
}
