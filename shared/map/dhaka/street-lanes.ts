/** Bookkeeping for whoever puts things in a street: the roads as long lines, what already stands where, and the two promises: a free lane of 3 m on every road and a free strip of 1.1 m on every footpath. */
import type { CityGround } from './ground';
import { FOOTPATH } from './ground';
import type { Plan, RoadClass } from './plan';

export type Free = (x: number, z: number, r: number) => boolean;
export const LANE = 3.1, STRIP = 0.59;
/** Several roads joined where nothing branches off. One-way lines run with the traffic. */
export interface Line { id: number; c: RoadClass; w: number; one: boolean; name: string; p: number[]; cum: number[]; len: number; /** node at the start and at the end */ a: number; b: number; blocks: Block[]; /** ends where other roads meet: how much to stay away from them */ za: number; zb: number; /** middle and reach of the whole line, and the piece at() used last */ mx: number; mz: number; hx: number; hz: number; k: number; /** what the world left free, asked once: see Lanes.open */ world: Map<number, boolean> }
/** Something on the carriageway: along s0..s1, across u0..u1 (u is positive on the left). */
interface Block { s0: number; s1: number; u0: number; u1: number }
export interface At { x: number; z: number; dx: number; dz: number }
interface Obb { x: number; z: number; hx: number; hz: number; c: number; s: number; r: number; k: number }
interface Seg { l: Line; ax: number; az: number; dx: number; dz: number; len: number; s: number }
const C = 12, key = (i: number, j: number) => (i + 200) * 4096 + j + 200;

const SX = [-1, 1, 1, -1, 0, 0, 1, -1], SZ = [-1, -1, 1, 1, 1, -1, 0, 0];

export class Lanes {
  lines: Line[] = [];
  private segs = new Map<number, Seg[]>();
  private boxes = new Map<number, Obb[]>();
  constructor(readonly plan: Plan, readonly g: CityGround, readonly free: Free) {
    const ends: { r: number; end: 0 | 1 }[][] = plan.nodes.map(() => []), deg = plan.nodes.map(() => 0), wide = plan.nodes.map(() => 0);
    plan.roads.forEach((r, i) => { if (r.c > 4) return; for (const n of [r.a, r.b]) { deg[n]++; wide[n] = Math.max(wide[n], r.w); } if (r.c <= 3) { ends[r.a].push({ r: i, end: 0 }); ends[r.b].push({ r: i, end: 1 }); } });
    const used = new Uint8Array(plan.roads.length), joins = (n: number) => deg[n] === 2 && ends[n].length === 2;
    plan.roads.forEach((r0, i0) => {
      if (r0.c > 3 || used[i0]) return; used[i0] = 1; const fwd = r0.one >= 0;
      let p = (fwd ? r0.p : [...r0.p].reverse()).flat(), a = fwd ? r0.a : r0.b, b = fwd ? r0.b : r0.a;
      const more = (n: number, head: boolean): boolean => { // the only other road at node n, if it goes on in the same way
        if (!joins(n)) return false; const e = ends[n].find((q) => !used[q.r]); if (!e) return false; const r = plan.roads[e.r]; if (r.c !== r0.c || Math.abs(r.w - r0.w) > 0.1 || (r.one === 0) !== (r0.one === 0)) return false;
        const startsHere = e.end === 0, along = head ? !startsHere : startsHere; if (r.one !== 0 && (r.one > 0) !== along) return false; // a one-way street must keep its sense
        used[e.r] = 1; const q = (along ? r.p : [...r.p].reverse()).flat(); if (head) { p = [...q.slice(0, -2), ...p]; a = startsHere ? r.b : r.a; } else { p = [...p, ...q.slice(2)]; b = startsHere ? r.b : r.a; } return true;
      };
      while (more(b, false)); while (more(a, true));
      const o: number[] = [p[0], p[1]]; for (let k = 2; k < p.length; k += 2) if (Math.hypot(p[k] - o[o.length - 2], p[k + 1] - o[o.length - 1]) > 0.05) o.push(p[k], p[k + 1]);
      if (o.length < 4) return; const cum = [0]; for (let k = 2; k < o.length; k += 2) cum.push(cum[cum.length - 1] + Math.hypot(o[k] - o[k - 2], o[k + 1] - o[k - 1]));
      const zone = (n: number) => (deg[n] > 2 ? wide[n] / 2 + 2.6 : 0.5);
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < o.length; k += 2) { x0 = Math.min(x0, o[k]); x1 = Math.max(x1, o[k]); z0 = Math.min(z0, o[k + 1]); z1 = Math.max(z1, o[k + 1]); }
      this.lines.push({ mx: (x0 + x1) / 2, mz: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, k: 1, world: new Map(), id: this.lines.length, c: r0.c, w: r0.w, one: r0.one !== 0, name: r0.name, p: o, cum, len: cum[cum.length - 1], a, b, blocks: [], za: zone(a), zb: zone(b) });
    });
    for (const l of this.lines) for (let i = 0; i + 3 < l.p.length; i += 2) { const [ax, az, bx, bz] = [l.p[i], l.p[i + 1], l.p[i + 2], l.p[i + 3]], R = 8, len = l.cum[i / 2 + 1] - l.cum[i / 2], seg: Seg = { l, ax, az, dx: (bx - ax) / len, dz: (bz - az) / len, len, s: l.cum[i / 2] }; for (let q = Math.floor((Math.min(ax, bx) - R) / C); q <= Math.floor((Math.max(ax, bx) + R) / C); q++) for (let w = Math.floor((Math.min(az, bz) - R) / C); w <= Math.floor((Math.max(az, bz) + R) / C); w++) { const k = key(q, w), e = this.segs.get(k); if (e) e.push(seg); else this.segs.set(k, [seg]); } }
    // crossings stay open: nothing solid in the middle of them
    plan.nodes.forEach(([x, z], n) => { if (deg[n] > 2 && ends[n].length) { const q = wide[n] / 2 + 1.5; this.crossings.push([x, z, q]); } });
    for (const v of this.crossings) { const ci = Math.floor(v[0] / C), cj = Math.floor(v[1] / C); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = key(ci + i, cj + j), e = this.cross.get(k); if (e) e.push(v); else this.cross.set(k, [v]); } }
  }
  crossings: [number, number, number][] = [];
  private cross = new Map<number, [number, number, number][]>();

  at(l: Line, s: number, o: At = { x: 0, z: 0, dx: 0, dz: 1 }): At {
    let i = l.cum[l.k - 1] < s ? l.k : 1; while (i < l.cum.length - 1 && l.cum[i] < s) i++; l.k = i;
    const k = i * 2, dx = l.p[k] - l.p[k - 2], dz = l.p[k + 1] - l.p[k - 1], d = l.cum[i] - l.cum[i - 1], t = Math.max(0, Math.min(d, s - l.cum[i - 1]));
    o.dx = dx / d; o.dz = dz / d; o.x = l.p[k - 2] + o.dx * t; o.z = l.p[k - 1] + o.dz * t; return o;
  }
  /** The lines that may come within R of a spot, in their order. */
  near(x: number, z: number, R: number) { return this.lines.filter((l) => Math.abs(l.mx - x) <= l.hx + R && Math.abs(l.mz - z) <= l.hz + R); }
  /** Is the line straight enough around s for something of this length? */
  straight(l: Line, s: number, half: number) { if (s - half < 0 || s + half > l.len) return false; const a = this.at(l, s - half), b = this.at(l, s + half); return a.dx * b.dx + a.dz * b.dz > 0.985; }

  // ---- what stands where
  /** kind 0 thing, 1 room that must stay empty (doors, stairs, medians) */
  mark(x: number, z: number, hx: number, hz: number, rot: number, kind = 0) {
    const b: Obb = { x, z, hx, hz, c: Math.cos(rot), s: Math.sin(rot), r: Math.hypot(hx, hz), k: kind };
    for (let i = Math.floor((x - b.r) / C); i <= Math.floor((x + b.r) / C); i++) for (let j = Math.floor((z - b.r) / C); j <= Math.floor((z + b.r) / C); j++) { const k = key(i, j), e = this.boxes.get(k); if (e) e.push(b); else this.boxes.set(k, [b]); }
  }
  /** Does an upright box touch something marked? */
  hits(x: number, z: number, hx: number, hz: number, rot: number, gap: number) {
    const c = Math.cos(rot), s = Math.sin(rot), r = Math.hypot(hx, hz) + gap;
    for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j++) for (const b of this.boxes.get(key(i, j)) ?? []) {
      const g = b.k ? 0 : gap, dx = b.x - x, dz = b.z - z; if (Math.hypot(dx, dz) > r + b.r) continue;
      const cc = Math.abs(c * b.c + s * b.s), cs = Math.abs(c * b.s - s * b.c); // axes: X = (cos, -sin), Z = (sin, cos)
      if (Math.abs(dx * c - dz * s) > hx + g + b.hx * cc + b.hz * cs || Math.abs(dx * s + dz * c) > hz + g + b.hx * cs + b.hz * cc || Math.abs(dx * b.c - dz * b.s) > b.hx + g + hx * cc + hz * cs || Math.abs(dx * b.s + dz * b.c) > b.hz + g + hx * cs + hz * cc) continue;
      return true;
    }
    return false;
  }
  /** Can a person of radius r stand here? Marked rooms do not count. */
  stand(x: number, z: number, r: number) {
    for (const b of this.boxes.get(key(Math.floor(x / C), Math.floor(z / C))) ?? []) { if (b.k) continue; const dx = x - b.x, dz = z - b.z, a = Math.max(0, Math.abs(dx * b.c - dz * b.s) - b.hx), e = Math.max(0, Math.abs(dx * b.s + dz * b.c) - b.hz); if (a * a + e * e < r * r) return false; }
    return this.free(x, z, r);
  }
  /** Nothing of the world inside a rectangle. */
  clear(x: number, z: number, hx: number, hz: number, rot: number, pad = 0.04) {
    const c = Math.cos(rot), s = Math.sin(rot), long = hx > hz, h = Math.min(hx, hz), L = Math.max(hx, hz) - h, n = Math.max(1, Math.ceil(L / (h * 0.8)));
    for (let i = 0; i <= (L < 0.05 ? 0 : n); i++) { const t = L < 0.05 ? 0 : -L + (2 * L * i) / n, a = long ? t : 0, b = long ? 0 : t; if (!this.free(x + a * c + b * s, z - a * s + b * c, h + pad)) return false; }
    for (const a of [-hx, hx]) for (const b of [-hz, hz]) if (!this.free(x + a * c + b * s, z - a * s + b * c, 0.08)) return false;
    return true;
  }
  /** Where a rectangle lies on the roads around it. */
  private onRoads(x: number, z: number, hx: number, hz: number, rot: number) {
    const c = Math.cos(rot), s = Math.sin(rot), R = Math.hypot(hx, hz), out = new Map<Line, Block>(), all = this.segs.get(key(Math.floor(x / C), Math.floor(z / C))); if (!all) return out;
    let seen: Line[] | null = null; for (const g of all) { const t = Math.max(0, Math.min(g.len, (x - g.ax) * g.dx + (z - g.az) * g.dz)), ex = x - g.ax - g.dx * t, ez = z - g.az - g.dz * t, w = g.l.w / 2 + R; if (ex * ex + ez * ez < w * w && !(seen ??= []).includes(g.l)) seen.push(g.l); }
    if (seen) for (const l of seen) {
      let s0 = 1e9, s1 = -1e9, u0 = 1e9, u1 = -1e9, near = false;
      for (let q = 0; q < 8; q++) { // corners and the middles of the sides
        const a = SX[q] * hx, e = SZ[q] * hz, X = x + a * c + e * s, Z = z - a * s + e * c; let bd = 1e9, bs = 0, side = 1;
        for (const g of all) { if (g.l !== l) continue; const t = Math.max(0, Math.min(g.len, (X - g.ax) * g.dx + (Z - g.az) * g.dz)), ex = X - g.ax - g.dx * t, ez = Z - g.az - g.dz * t, d = ex * ex + ez * ez; if (d < bd) { bd = d; bs = g.s + t; side = ex * g.dz - ez * g.dx < 0 ? -1 : 1; } }
        const d = Math.sqrt(bd), u = side * d; if (d < l.w / 2 - 0.02) near = true; if (bs < s0) s0 = bs; if (bs > s1) s1 = bs; if (u < u0) u0 = u; if (u > u1) u1 = u;
      }
      if (near || (u0 < 0 !== u1 < 0 && Math.min(Math.abs(u0), Math.abs(u1)) < l.w / 2)) out.set(l, { s0, s1, u0, u1 });
    }
    return out;
  }
  /** Something that is built later (a median): it takes its share of the road, nothing else. */
  taken(x: number, z: number, hx: number, hz: number, rot: number) { for (const [l, b] of this.onRoads(x, z, hx, hz, rot)) l.blocks.push(b); }
  /** Is a lane of 3 m free of houses, trees and piers at s = i * 0.8 and u = j cm? The world does not change while the street is laid out, so every answer is kept. */
  private open(l: Line, i: number, j: number) { const k = i * 4096 + j + 2048; let v = l.world.get(k); if (v === undefined) { const o = this.at(l, Math.min(l.len, i * 0.8), this.spot), u = j / 100; l.world.set(k, (v = this.free(o.x + o.dz * u, o.z - o.dx * u, LANE / 2 - 0.03))); } return v; }
  private spot: At = { x: 0, z: 0, dx: 0, dz: 1 };
  /** Room for a lane of 3 m beside everything that stands within 7 m, this one included; it must really be free. */
  private lane(l: Line, b: Block): boolean {
    if (l.w - (b.u1 - b.u0) < LANE - 0.2) return false;
    const p = this.at(l, Math.max(0, b.s0 - 1.6)), n = this.at(l, Math.min(l.len, b.s1 + 1.6)); if (p.dx * n.dx + p.dz * n.dz < 0.93) return false; // nothing in a sharp bend
    const all: [number, number][] = [[Math.max(-l.w / 2, b.u0), Math.min(l.w / 2, b.u1)]]; for (const q of l.blocks) if (q.s0 < b.s1 + 7 && q.s1 > b.s0 - 7) all.push([Math.max(-l.w / 2, q.u0), Math.min(l.w / 2, q.u1)]); all.sort((p, q) => p[0] - q[0]);
    const gaps: [number, number][] = []; let at = -l.w / 2; for (const [u0, u1] of all) { if (u0 - at >= LANE - 0.01) gaps.push([at, u0]); at = Math.max(at, u1); } if (l.w / 2 - at >= LANE - 0.01) gaps.push([at, l.w / 2]);
    return gaps.some(([g0, g1]) => { const want = l.one ? 0.3 : 0; let u = Math.max(g0 + LANE / 2, Math.min(g1 - LANE / 2, want)); for (let k = 0; k < 2; k++, u = (g0 + g1) / 2) { let ok = true; for (let i = Math.max(0, Math.floor((b.s0 - 1.5) / 0.8)), e = Math.ceil(Math.min(l.len, b.s1 + 1.5) / 0.8); ok && i <= e; i++) ok = this.open(l, i, Math.round(u * 100)); if (ok) return true; } return false; });
  }
  /** Try to put a solid rectangle down; on success it is remembered. */
  put(x: number, z: number, hx: number, hz: number, rot: number, o: { gap?: number; foot?: { l: Line; s: number; side: number; half: number }; strict?: boolean } = {}): boolean {
    if (this.hits(x, z, hx, hz, rot, o.gap ?? 0.3)) return false;
    const c = Math.cos(rot), s = Math.sin(rot), cr = this.cross.get(key(Math.floor(x / C), Math.floor(z / C)));
    if (cr) for (const v of cr) { const r = v[2], dx = v[0] - x, dz = v[1] - z, a = Math.max(0, Math.abs(dx * c - dz * s) - hx), e = Math.max(0, Math.abs(dx * s + dz * c) - hz); if (a * a + e * e < r * r) return false; }
    const on = this.onRoads(x, z, hx, hz, rot); if (o.strict && on.size) return false;
    for (const [l, b] of on) if (!this.lane(l, b)) return false;
    if (!this.clear(x, z, hx, hz, rot)) return false;
    if (o.foot && !this.strip(o.foot.l, o.foot.s, o.foot.side, o.foot.half, x, z, hx, hz, c, s)) return false;
    for (const [l, b] of on) l.blocks.push(b); this.mark(x, z, hx, hz, rot); return true;
  }
  /** A walking strip on the footpath past the new rectangle. */
  private strip(l: Line, s: number, side: number, half: number, x: number, z: number, hx: number, hz: number, c: number, sn: number) {
    const F = FOOTPATH[l.c], o = { x: 0, z: 0, dx: 0, dz: 1 }; if (!F) return true;
    for (let u = l.w / 2 + F - STRIP; u >= l.w / 2 + STRIP - 0.02; u -= 0.12) { let ok = true; for (let q = s - half - 1.2; ok; q += 0.5) { const e = Math.min(q, s + half + 1.2); if (e < 0 || e > l.len) { if (q >= s + half + 1.2) break; continue; } this.at(l, e, o); const X = o.x + o.dz * u * side, Z = o.z - o.dx * u * side, dx = X - x, dz = Z - z, a = Math.max(0, Math.abs(dx * c - dz * sn) - hx), b = Math.max(0, Math.abs(dx * sn + dz * c) - hz); if (a * a + b * b < STRIP * STRIP || !this.stand(X, Z, STRIP)) ok = false; if (q >= s + half + 1.2) break; } if (ok) return true; }
    return false;
  }
}
