import { CROUCH_H, MAP_HALF, MAP_HX, MAP_HZ, STAND_H, STEP_H } from '../../shared/constants';
import type { ColliderWorld, Ground } from '../../shared/colliders';
import { QUIET, quietTracks, type Quiet } from '../../shared/map/dhaka/quiet';

/**
 * Walkability built from the collision world: half-metre cells, any number of floors per cell.
 *
 * The map is cut into 8 m tiles. A tile owns one page of 16 x 16 slots per floor, and a node is simply `page * 256 + slot`, so
 * a neighbour is almost always the next number and nothing has to be stored about where a node is. Nodes are grouped into
 * regions (connected patches inside a tile). Long routes are searched over regions, short legs over nodes, so no search is
 * ever large. Everything is built once from the solids, strip by strip, and pages nobody can get out of are thrown away.
 */
export const NC = 0.5;
const TS = 16, TM = TS * NC; // cells and metres in the side of a tile
const TNX = Math.ceil((MAP_HX * 2) / TM), TNZ = Math.ceil((MAP_HZ * 2) / TM), TN = TNX * TNZ;
const CW = TNX * TS, CH = Math.floor((MAP_HZ * 2) / NC); // cells across the map
const RIM = 4; // cells along the edge of the map that nobody uses
const NONE = -32768; // height of an empty slot
const RAD = 0.31; // a little under the body radius: movement slides past the last centimetres
const FOOT = 0.2; // ColliderWorld.ground() foot circle
const WADE = -1.0; // deepest ground a fighter walks through
const JUMP_UP = 1.12;
const DROP_MAX = 3.4;
const LIFT_MAX = 1.05; // highest thing hopped over
const STEP = Math.round(STEP_H * 100) - 1, STEP_RAMP = 72; // cm between neighbouring cells

// directions: E S W N, then SE SW NW NE. Opposite of d is d ^ 2.
const DX = [1, 0, -1, 0, 1, -1, -1, 1];
const DZ = [0, 1, 0, -1, 1, 1, -1, -1];
const DLEN = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];
/** Per direction and slot: the slot next door, and how far away its tile is. */
const NL = new Uint8Array(8 * 256), NT = new Int32Array(8 * 256);
for (let d = 0; d < 8; d++) for (let l = 0; l < 256; l++) {
  const x = (l & 15) + DX[d], z = (l >> 4) + DZ[d];
  NL[(d << 8) | l] = ((z & 15) << 4) | (x & 15);
  NT[(d << 8) | l] = (z >> 4) * TNX + (x >> 4);
}
/** Walk edges of a slot when its whole tile is one flat floor (edges leaving the tile are added later). */
const FULL = new Uint8Array(256);
for (let l = 0; l < 256; l++) for (let d = 0; d < 8; d++) if (NT[(d << 8) | l] === 0) FULL[l] |= 1 << d;

export const F_RAMP = 1, F_PATH = 2, F_WET = 4, F_UPPER = 8, F_TIGHT = 16, F_LINK = 32, F_OK = 64, F_INDOOR = 128;
export const F_LOW = 256; // only crouched
export const F_STREET = 512; // carriageway: crossed, not walked along
const F_PEN = 1024; // somebody got stuck here
export const F_RAIL = 2048; // a train will come by
const KC = 3071; // the bits that decide what a step costs

/** Walking cost of a cell by its flags: footpaths are cheap, traffic lanes, water and ledges are not. */
const COST = new Float32Array(4096);
for (let f = 0; f < 4096; f++) COST[f] = (f & F_RAIL ? 14 : 0) + (f & F_PATH ? 1 : f & F_STREET ? 1.4 : 1.12) + (f & F_TIGHT ? (f & F_UPPER ? 0.9 : 0.45) : 0) + (f & F_WET ? 0.8 : 0) + (f & F_LOW ? 2.4 : 0);

export interface NavStats { pages: number; nodes: number; regions: number; links: number; okNodes: number; upperOk: number; mb: number }

/** The solids of one strip of tiles: per cell a list of everything that reaches into it. */
class Strip {
  head = new Int32Array(TNX * 256);
  has = new Uint8Array(TNX);
  next = new Int32Array(1 << 15); top = new Float32Array(1 << 15); bot = new Float32Array(1 << 15); fl = new Uint8Array(1 << 15);
  n = 0;
  clear() { this.head.fill(-1); this.has.fill(0); this.n = 0; }
  room(k: number) {
    let cap = this.next.length;
    if (this.n + k <= cap) return;
    while (this.n + k > cap) cap *= 2;
    const a = new Int32Array(cap); a.set(this.next); this.next = a;
    const b = new Float32Array(cap); b.set(this.top); this.top = b;
    const c = new Float32Array(cap); c.set(this.bot); this.bot = c;
    const d = new Uint8Array(cap); d.set(this.fl); this.fl = d;
  }
}
type City = Ground & Record<'road' | 'foot' | 'walk' | 'water', Int8Array>;
type Island = Ground & { h: Float32Array; road: Float32Array };

const NO_I = new Int32Array(0), NO_F = new Float32Array(0), NO_S = new Int16Array(0), NO_B = new Uint8Array(0);
/** Pages one node search may touch. */
const SLOTS = 640;

export class Nav {
  // ---- tiles and pages
  /** First page of each tile (pages of a tile follow each other, lowest floor first). */
  readonly tile0 = new Int32Array(TN + 1);
  pageTile: Int32Array = NO_I;
  private pageCX: Int16Array = NO_S; private pageCZ: Int16Array = NO_S; // cell of a page's first slot
  pages = 0;
  // ---- slots
  /** Height in centimetres, NONE when nobody can stand there. */
  Y: Int16Array = NO_S;
  flags: Uint16Array = new Uint16Array(0);
  mask: Uint8Array = NO_B;
  private reg: Uint8Array = NO_B;
  private readonly tileReg = new Int32Array(TN + 1);
  /** Extra cost learnt from fighters getting stuck there (cells flagged F_PEN). */
  private pen = new Map<number, number>();

  // ---- links (jump up, drop down, through a window), sorted by source
  private linkFrom: Int32Array = NO_I; private linkTo: Int32Array = NO_I;

  // ---- region graph
  regions = 0;
  regRep: Int32Array = NO_I;
  regX: Float32Array = NO_F; regZ: Float32Array = NO_F; // in cells
  regSize: Int32Array = NO_I;
  private regMul: Float32Array = NO_F;
  adjStart: Int32Array = NO_I; adjTo: Int32Array = NO_I; adjCost: Float32Array = NO_F;

  // ---- search scratch: pages get a slot when a search first touches them
  private slot: Int32Array; private slotAt: Int32Array;
  private g = new Float32Array(SLOTS * 256); private par = new Int32Array(SLOTS * 256); private st = new Uint8Array(SLOTS * 256);
  private stN = 0; private slotN = 0;
  private heap = new Heap();
  /** Result of the last search. */
  readonly out = new Int32Array(1024);
  outN = 0;
  /** Nodes expanded by the last search (for budgeting). */
  work = 0;

  constructor(readonly col: ColliderWorld, saved?: NavData) {
    if (QUIET.length) quietTracks(); // the real city: there are none on the island
    if (saved) { Object.assign(this, saved); this.slot = new Int32Array(this.pages); this.slotAt = new Int32Array(this.pages); return; }
    // one method per pass: each hot loop is then compiled on its own, which halves a cold start
    this.prepare();
    for (let tz = 0; tz < TNZ; tz++) {
      this.ground(tz);
      this.raster(tz);
      this.surfaces(tz);
      this.inner(tz);
      this.seams(tz);
      if (tz) this.links(tz - 1);
    }
    this.links(TNZ - 1);
    this.corners();
    this.centres();
    this.graph();
    this.prune(this.reachable());
    this.b = null;
    this.slot = new Int32Array(this.pages); this.slotAt = new Int32Array(this.pages);
  }

  /** Everything the build found out, for navFrom(). A field that is filled while building and read later belongs in here. */
  save(): NavData {
    const n = this.pages, slots = n * 256, cut = <T extends Int16Array | Uint16Array | Uint8Array | Int32Array>(a: T, k: number) => a.slice(0, k) as T;
    return {
      pages: n, regions: this.regions, tile0: this.tile0, tileReg: this.tileReg, pageTile: cut(this.pageTile, n), pageCX: this.pageCX, pageCZ: this.pageCZ, Y: cut(this.Y, slots), flags: cut(this.flags, slots), mask: cut(this.mask, slots), reg: cut(this.reg, slots),
      linkFrom: this.linkFrom, linkTo: this.linkTo, regRep: this.regRep, regX: this.regX, regZ: this.regZ, regSize: this.regSize, regMul: this.regMul, adjStart: this.adjStart, adjTo: this.adjTo, adjCost: this.adjCost,
    };
  }

  // ================================================================ building
  private b: {
    H: Float32Array; K: Uint16Array; ring: Strip[]; order: Int32Array; at: number; active: number[]; row1: Int32Array; tx0: number; tx1: number; tz0: number; tz1: number;
    co: Float64Array; si: Float64Array; ex: Float64Array; ez: Float64Array; col: Int32Array; flat: Uint8Array;
    // region edges and links while they are being collected
    first: number[]; ea: number[]; eb: number[]; ex2: number[]; ez2: number[]; ec: number[]; ek: number[]; next: number[];
    lfirst: number[]; lto: number[]; lnext: number[]; lcount: number[]; llast: number[]; from: number[]; to: number[];
  } | null = null;

  /** Sort the solids by the strip they start in; find out which part of the plane has land at all. */
  private prepare() {
    const list = this.col.list, n = list.length;
    const co = new Float64Array(n), si = new Float64Array(n), ex = new Float64Array(n), ez = new Float64Array(n), row0 = new Int32Array(n), row1 = new Int32Array(n);
    const count = new Int32Array(TNZ + 1);
    for (let i = 0; i < n; i++) {
      const c = list[i], a = (co[i] = Math.cos(c.rot)), b = (si[i] = Math.sin(c.rot)), cyl = c.t === 'cyl';
      ex[i] = (cyl ? c.hx : Math.abs(c.hx * a) + Math.abs(c.hz * b)) + RAD;
      ez[i] = (cyl ? c.hx : Math.abs(c.hx * b) + Math.abs(c.hz * a)) + RAD;
      row0[i] = Math.max(RIM, Math.ceil((c.z - ez[i] + MAP_HZ) / NC - 0.5)); row1[i] = Math.min(CH - RIM - 1, Math.floor((c.z + ez[i] + MAP_HZ) / NC - 0.5));
      if (row1[i] >= row0[i]) count[(row0[i] >> 4) + 1]++;
    }
    for (let t = 0; t < TNZ; t++) count[t + 1] += count[t];
    const order = new Int32Array(count[TNZ]);
    for (let i = 0; i < n; i++) if (row1[i] >= row0[i]) order[count[row0[i] >> 4]++] = i;
    const colIdx = new Int32Array(CW);
    for (let i = 0; i < CW; i++) colIdx[i] = ((i >> 4) << 8) | (i & 15);
    const isl = this.island ? MAP_HALF : 0;
    this.b = {
      H: new Float32Array(TNX * 256), K: new Uint16Array(TNX * 256), ring: [new Strip(), new Strip(), new Strip()], order, at: 0, active: [], row1, co, si, ex, ez, col: colIdx, flat: new Uint8Array(TN),
      tx0: isl ? Math.floor((MAP_HX - isl) / TM) : 0, tx1: isl ? Math.ceil((MAP_HX + isl) / TM) : TNX, tz0: isl ? Math.floor((MAP_HZ - isl) / TM) : 0, tz1: isl ? Math.ceil((MAP_HZ + isl) / TM) : TNZ,
      first: [], ea: [], eb: [], ex2: [], ez2: [], ec: [], ek: [], next: [], lfirst: [], lto: [], lnext: [], lcount: [], llast: [], from: [], to: [],
    };
    this.grow(Math.round(TN * 1.03 + order.length * 0.42)); // about what a built-up city takes
  }
  private get island(): Island | null { const t = this.col.terrain as Partial<Island>; return t.h instanceof Float32Array ? (t as Island) : null; }
  private grow(cap: number) {
    const y = new Int16Array(cap * 256).fill(NONE); y.set(this.Y); this.Y = y;
    const f = new Uint16Array(cap * 256); f.set(this.flags); this.flags = f;
    const m = new Uint8Array(cap * 256); m.set(this.mask); this.mask = m;
    const r = new Uint8Array(cap * 256); r.set(this.reg); this.reg = r;
    const t = new Int32Array(cap); t.set(this.pageTile); this.pageTile = t;
  }

  /** Height and kind of the bare ground for one strip of cells. */
  private ground(tz: number) {
    const { H, K, tx0, tx1, tz0, tz1 } = this.b!, T = this.col.terrain;
    if (tz < tz0 || tz >= tz1) return;
    const c = T as City, isl = this.island;
    if (c.road instanceof Int8Array && c.foot instanceof Int8Array) { this.cityGround(c, tz); return; }
    const side = isl ? Math.round(Math.sqrt(isl.h.length)) : 0, cs = isl ? (MAP_HALF * 2) / (side - 1) : 1;
    for (let tx = tx0; tx < tx1; tx++) for (let l = 0; l < 256; l++) {
      const x = (tx * TS + (l & 15) + 0.5) * NC - MAP_HX, z = (tz * TS + (l >> 4) + 0.5) * NC - MAP_HZ, i = (tx << 8) | l;
      const h = (H[i] = isl && (Math.abs(x) > MAP_HALF - 2 || Math.abs(z) > MAP_HALF - 2) ? -9 : T.height(x, z));
      const road = isl && h > WADE && isl.road[Math.round((z + MAP_HALF) / cs) * side + Math.round((x + MAP_HALF) / cs)] < 2.6;
      K[i] = (h < -0.05 ? F_WET : 0) | (road ? F_PATH : 0);
    }
  }
  /** The city keeps signed distances (decimetres) on a 1 m grid: four cells share a square, and most squares are plain. */
  private cityGround(g: City, tz: number) {
    const { H, K } = this.b!, W = MAP_HX * 2 + 1, { road, foot, walk, water } = g;
    const street = g.height(this.somewhere(road, -1), this.somewhereZ), land = Math.round((street + 0.15) * 100) / 100;
    for (let r = 0; r < 8; r++) {
      const j = tz * 8 + r, rows = r << 5;
      if (j >= MAP_HZ * 2) { for (let tx = 0; tx < TNX; tx++) for (let l = rows; l < rows + 32; l++) H[(tx << 8) | l] = -9; continue; }
      for (let i = 0, k = j * W; i < MAP_HX * 2; i++, k++) {
        const o = ((i >> 3) << 8) | rows | ((i & 7) << 1), a = road[k], b = road[k + 1], c = road[k + W], d = road[k + W + 1];
        let y = land, f = -1;
        if (a < 0 && b < 0 && c < 0 && d < 0) { y = street; f = F_STREET; }
        else if (a > 5 && b > 5 && c > 5 && d > 5 && water[k] > 3 && water[k + 1] > 3 && water[k + W] > 3 && water[k + W + 1] > 3) {
          const p = foot[k], q = foot[k + 1], u = foot[k + W], v = foot[k + W + 1], p2 = walk[k], q2 = walk[k + 1], u2 = walk[k + W], v2 = walk[k + W + 1];
          if ((p < 0 && q < 0 && u < 0 && v < 0) || (p2 < 0 && q2 < 0 && u2 < 0 && v2 < 0)) f = F_PATH;
          else if (p > 0 && q > 0 && u > 0 && v > 0 && p2 > 0 && q2 > 0 && u2 > 0 && v2 > 0) f = 0;
        }
        if (f >= 0) { H[o] = H[o + 1] = H[o + 16] = H[o + 17] = y; K[o] = K[o + 1] = K[o + 16] = K[o + 17] = f; continue; }
        this.square(g, k, o, i, j, street, land);
      }
    }
  }
  /** One square metre with an edge running through it. */
  private square(g: City, k: number, o: number, i: number, j: number, street: number, land: number) {
    const { H, K } = this.b!, W = MAP_HX * 2 + 1, { road, foot, walk, water } = g;
    for (let q = 0; q < 4; q++) {
      const u = q & 1 ? 3 : 1, v = q & 2 ? 3 : 1, p = o + (q & 1) + (q & 2) * 8, s0 = (4 - u) * (4 - v), s1 = u * (4 - v), s2 = (4 - u) * v, s3 = u * v; // sixteenths
      const rd = road[k] * s0 + road[k + 1] * s1 + road[k + W] * s2 + road[k + W + 1] * s3;
      if (rd < 0) { H[p] = street; K[p] = F_STREET; continue; }
      const wt = water[k] * s0 + water[k + 1] * s1 + water[k + W] * s2 + water[k + W + 1] * s3;
      const h = rd >= 20 && (rd < 80 || wt >= 64) ? land : g.height(i + u / 4 - MAP_HX, j + v / 4 - MAP_HZ);
      H[p] = h;
      K[p] = h < -0.05 ? F_WET : h < land - 0.3 ? 0
        : foot[k] * s0 + foot[k + 1] * s1 + foot[k + W] * s2 + foot[k + W + 1] * s3 < 0 || walk[k] * s0 + walk[k + 1] * s1 + walk[k + W] * s2 + walk[k + W + 1] * s3 < 0 ? F_PATH : 0;
    }
  }
  /** x (and z in somewhereZ) of a grid point well inside something, to read its level from the ground itself. */
  private somewhereZ = 0;
  private somewhere(G: Int8Array, below: number): number {
    const W = MAP_HX * 2 + 1;
    let k = G.length >> 1;
    for (let i = 0; i < G.length && G[k] >= below; i++) k = (k + 1) % G.length;
    this.somewhereZ = Math.floor(k / W) - MAP_HZ;
    return (k % W) - MAP_HX;
  }

  /** Write every solid that reaches into this strip into the lists of the cells it covers. */
  private raster(tz: number) {
    const b = this.b!, { H, order, active, row1, co, si, ex, ez, col } = b, s = b.ring[tz % 3], list = this.col.list;
    s.clear();
    const j0 = tz * TS, j1 = j0 + TS - 1;
    while (b.at < order.length && Math.ceil((list[order[b.at]].z - ez[order[b.at]] + MAP_HZ) / NC - 0.5) <= j1) active.push(order[b.at++]);
    let keep = 0;
    for (let q = 0; q < active.length; q++) {
      const i = active[q], c = list[i], cyl = c.t === 'cyl', ramp = c.t === 'ramp';
      const ja = Math.max(j0, RIM, Math.ceil((c.z - ez[i] + MAP_HZ) / NC - 0.5)), jb = Math.min(j1, row1[i]);
      if (row1[i] > j1) active[keep++] = i;
      const flat = c.y + c.hy, bot = c.y - c.hy, C = co[i], S = si[i], R = c.hx + RAD, F = c.hx + FOOT, A = c.hx + RAD, B = c.hz + RAD, fa = c.hx + FOOT, fb = c.hz + FOOT;
      s.room((jb - ja + 1) * (Math.floor((2 * ex[i]) / NC) + 2));
      const { head, has, next, top, bot: pb, fl } = s;
      let n = s.n;
      for (let j = ja; j <= jb; j++) {
        const dz = (j + 0.5) * NC - MAP_HZ - c.z;
        // the stretch of this row that lies inside the grown shape
        let lo: number, hi: number;
        if (cyl) { const q2 = R * R - dz * dz; if (q2 <= 0) continue; hi = Math.sqrt(q2); lo = -hi; }
        else {
          lo = -1e9; hi = 1e9;
          const p = dz * S, r = dz * C;
          if (Math.abs(C) > 1e-6) { const u = (p - A) / C, v = (p + A) / C; lo = Math.min(u, v); hi = Math.max(u, v); } else if (Math.abs(p) >= A) continue;
          if (Math.abs(S) > 1e-6) { const u = (-B - r) / S, v = (B - r) / S; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v)); } else if (Math.abs(r) >= B) continue;
        }
        const i0 = Math.max(RIM, Math.ceil((c.x + lo + MAP_HX) / NC - 0.5)), i1 = Math.min(CW - RIM - 1, Math.floor((c.x + hi + MAP_HX) / NC - 0.5)), row = (j - j0) << 4;
        for (let k = i0; k <= i1; k++) {
          const cell = col[k] | row, dx = (k + 0.5) * NC - MAP_HX - c.x;
          if (flat <= H[cell] + 0.02) continue;
          let t = flat, f: number;
          if (cyl) f = dx * dx + dz * dz <= F * F ? 1 : 0;
          else {
            const lz = dx * S + dz * C, ax = Math.abs(dx * C - dz * S), az = Math.abs(lz);
            f = ax <= fa && az <= fb ? 1 : 0;
            if (!f && ax > c.hx && az > c.hz && (ax - c.hx) ** 2 + (az - c.hz) ** 2 >= RAD * RAD) continue;
            if (ramp) {
              const v = (lz + c.hz) / (2 * c.hz);
              t = bot + (v < 0 ? 0 : v > 1 ? 1 : v) * 2 * c.hy;
              if (t <= H[cell] + 0.02) continue;
              f |= 2;
            }
          }
          top[n] = t; pb[n] = bot; fl[n] = f; next[n] = head[cell]; head[cell] = n++;
          has[k >> 4] = 1;
        }
      }
      s.n = n;
    }
    active.length = keep;
  }

  private page(tile: number, k: number): number {
    const p = this.tile0[tile] + k;
    if (p < this.pages) return p;
    if ((p + 1) * 256 > this.Y.length) this.grow(Math.ceil(p * 1.25) + 64);
    this.pageTile[p] = tile; this.pages = p + 1;
    return p;
  }

  /** Everything one can stand on, cell by cell, lowest first. */
  private surfaces(tz: number) {
    const b = this.b!, { H, K, tx0, tx1, flat } = b, s = b.ring[tz % 3], { head, next, top, bot, fl } = s;
    const mid = (tz * TS + 8) * NC - MAP_HZ;
    this.calmRow = QUIET.filter((q) => Math.abs(q.z - mid) < q.hx + q.hz + 6);
    const surf = new Float64Array(32), sfl = new Uint16Array(32), loY = new Int32Array(16), hiY = new Int32Array(16), mixed = new Uint8Array(16);
    for (let tx = 0; tx < TNX; tx++) {
      const tile = tz * TNX + tx;
      this.tile0[tile] = this.pages;
      if (tx < tx0 || tx >= tx1 || tz < b.tz0 || tz >= b.tz1) continue;
      const edge = tx === 0 || tz === 0 || tx === TNX - 1 || tz >= TNZ - 2, z0 = tz * TS, x0 = tx * TS;
      if (!edge && !s.has[tx]) {
        // nothing solid here: copy the ground
        const base = tx << 8, n = this.page(tile, 0) << 8, { Y, flags } = this, h0 = H[base], k0 = K[base];
        let same = true, lo = 1e9, hi = -1e9, cells = 0;
        for (let l = 0; l < 256; l++) if (H[base | l] !== h0 || K[base | l] !== k0) { same = false; break; }
        if (same && h0 > WADE) { Y.fill(Math.round(h0 * 100), n, n + 256); flags.fill(k0, n, n + 256); flat[tile] = 3; }
        else {
          for (let l = 0; l < 256; l++) { const h = H[base | l]; if (h <= WADE) continue; const c = Math.round(h * 100); Y[n | l] = c; flags[n | l] = K[base | l]; if (c < lo) lo = c; if (c > hi) hi = c; cells++; }
          flat[tile] = hi - lo <= STEP ? (cells === 256 ? 2 : 1) : 0;
          if (!cells) this.pages--; // open water
        }
        if (this.calmRow.length && this.hush(tile, tx * TS, tz * TS)) flat[tile] = Math.min(1, flat[tile]);
        continue;
      }
      // The first page is the ground. The next ones hold level floors (cells of one page differ by less than a step), so that a
      // whole floor can be handled at once; whatever slopes, and small tops in excess of that, share mixed pages.
      const ground = this.page(tile, 0) << 8;
      let L = 1, level = 1;
      loY[0] = 1e9; hiY[0] = -1e9; mixed[0] = 0;
      const put = (l: number, y: number, f: number) => {
        const c = Math.round(y * 100), first = this.tile0[tile];
        let k = 0;
        if (f & F_UPPER) {
          for (k = 1; k < L; k++) if (!mixed[k] && !(f & F_RAMP) && c >= hiY[k] - STEP && c <= loY[k] + STEP && this.Y[((first + k) << 8) | l] === NONE) break;
          const own = !(f & F_RAMP) && level < 4;
          if (k === L && !own) for (k = 1; k < L; k++) if (mixed[k] && this.Y[((first + k) << 8) | l] === NONE) break;
          if (k === L) {
            if (L === 15) return;
            this.page(tile, k); mixed[k] = own ? 0 : 1; loY[k] = hiY[k] = c; L++;
            if (own) level++;
          }
        } else if (f & F_RAMP) mixed[0] = 1;
        const n = ((first + k) << 8) | l;
        this.Y[n] = c; this.flags[n] = f;
        if (c < loY[k]) loY[k] = c; if (c > hiY[k]) hiY[k] = c;
      };
      let gl = 1e9, gh = -1e9;
      for (let l = 0; l < 256; l++) {
        if (edge) { const i = x0 + (l & 15), j = z0 + (l >> 4); if (i < RIM || j < RIM || i >= CW - RIM || j >= CH - RIM) continue; }
        const cell = (tx << 8) | l, h = H[cell], p0 = head[cell];
        if (p0 < 0) {
          if (h <= WADE) continue;
          const c = Math.round(h * 100);
          this.Y[ground | l] = c; this.flags[ground | l] = K[cell];
          if (c < gl) gl = c; if (c > gh) gh = c;
          continue;
        }
        let ns = 0;
        if (h > WADE) { surf[0] = h; sfl[0] = K[cell]; ns = 1; }
        for (let p = p0; p >= 0 && ns < 32; p = next[p]) if (fl[p] & 1 && top[p] > WADE) {
          // insertion keeps the list sorted, equal heights collapse
          const t = top[p];
          let k = ns;
          while (k > 0 && surf[k - 1] > t + 0.02) k--;
          if (k > 0 && Math.abs(surf[k - 1] - t) <= 0.02) { if (fl[p] & 2) sfl[k - 1] |= F_RAMP; continue; }
          for (let m = ns; m > k; m--) { surf[m] = surf[m - 1]; sfl[m] = sfl[m - 1]; }
          surf[k] = t; sfl[k] = F_UPPER | (fl[p] & 2 ? F_RAMP : 0); ns++;
        }
        for (let k = 0, kept = 0; k < ns && kept < 12; k++) {
          const y = surf[k];
          let ok = true, roof = false, low = false;
          for (let p = p0; p >= 0; p = next[p]) {
            const t = top[p], u = bot[p];
            if (t > y + STEP_H - 0.02) { if (u < y + CROUCH_H + 0.03) { ok = false; break; } if (u < y + STAND_H) low = true; if (u < y + 6) roof = true; }
            else if (fl[p] & 1 && t > y + 0.021) { ok = false; break; } // the foot rests on that instead
          }
          if (!ok) continue;
          let f = sfl[k];
          if (f & F_UPPER && y < h + 0.6 && !(f & F_RAMP)) { f &= ~F_UPPER; if (y < h + 0.25) f |= K[cell] & (F_PATH | F_STREET); } // a floor slab is ground, not a roof
          if (roof) f |= F_INDOOR;
          if (low) f |= F_LOW;
          put(l, y, f); kept++;
        }
      }
      if (this.calmRow.length) this.hush(tile, x0, z0);
      // floors that never meet can be handled one by one
      loY[0] = Math.min(loY[0], gl); hiY[0] = Math.max(hiY[0], gh);
      let apart = hiY[0] - loY[0] <= STEP ? 1 : 0;
      for (let k = 0; k < L; k++) { if (mixed[k]) apart = 0; for (let q = 0; q < k; q++) if (loY[k] - hiY[q] <= STEP_RAMP && loY[q] - hiY[k] <= STEP_RAMP) apart = 0; }
      flat[tile] = apart;
    }
    this.tile0[(tz + 1) * TNX] = this.pages;
  }
  /** The quiet places that touch the strip being read. */
  private calmRow: Quiet[] = [];
  /** Take the cells of quiet places out. Returns how many there were. */
  private hush(tile: number, x0: number, z0: number): number {
    const cx = (x0 + 8) * NC - MAP_HX, cz = (z0 + 8) * NC - MAP_HZ;
    let gone = 0;
    for (const q of this.calmRow) {
      const R = q.hx + q.hz + 6;
      if ((q.x - cx) ** 2 + (q.z - cz) ** 2 > R * R) continue;
      const c = Math.cos(q.rot), s = Math.sin(q.rot);
      for (let n = this.tile0[tile] << 8; n < this.pages << 8; n++) {
        const y = this.Y[n] / 100;
        if (this.Y[n] === NONE || y < q.y0 || y > q.y1) continue;
        const dx = (x0 + (n & 15) + 0.5) * NC - MAP_HX - q.x, dz = (z0 + ((n >> 4) & 15) + 0.5) * NC - MAP_HZ - q.z;
        if (Math.abs(dx * c - dz * s) <= q.hx && Math.abs(dx * s + dz * c) <= q.hz) { if (q.rail) this.flags[n] |= F_RAIL; else { this.Y[n] = NONE; gone++; } }
      }
    }
    return gone;
  }

  /** Walk edges E S W N inside each tile of a strip, and its regions. */
  private inner(tz: number) {
    const { flat } = this.b!, { Y, flags, mask, reg, tile0, tileReg } = this, rows = new Int32Array(18), stack = new Int32Array(256 * 13);
    for (let tx = 0; tx < TNX; tx++) {
      const tile = tz * TNX + tx, a = tile0[tile] << 8, e = tile0[tile + 1] << 8;
      tileReg[tile] = this.regions;
      if (a === e) continue;
      if (flat[tile] >= 2) { mask.set(FULL, a); reg.fill(0, a, e); this.regions++; continue; } // one bare floor
      if (flat[tile] === 1) {
        for (let q = a; q < e; q += 256) {
        // a level floor with holes: sixteen cells at a time
        for (let z = 0; z < 16; z++) { let r = 0; for (let x = 0; x < 16; x++) if (Y[q | (z << 4) | x] !== NONE) r |= 1 << x; rows[z + 1] = r; }
        for (let z = 0; z < 16; z++) {
          const r = rows[z + 1], up = rows[z], dn = rows[z + 2], E = r & (r >> 1), W = r & (r << 1), S = r & dn, N = r & up;
          const dnE = dn & (dn >> 1), dnW = dn & (dn << 1), upE = up & (up >> 1), upW = up & (up << 1);
          const se = E & S & dnE & (dn >> 1), sw = W & S & dnW, nw = W & N & upW, ne = E & N & upE;
          for (let x = 0, n = q | (z << 4); x < 16; x++, n++) if ((r >> x) & 1)
            mask[n] = ((E >> x) & 1) | (((S >> x) & 1) << 1) | (((W >> x) & 1) << 2) | (((N >> x) & 1) << 3) | (((se >> x) & 1) << 4) | (((sw >> x) & 1) << 5) | (((nw >> x) & 1) << 6) | (((ne >> x) & 1) << 7);
        }
        this.regions += this.patches(q, rows, this.regions - tileReg[tile]);
        }
        continue;
      }
      for (let n = a; n < e; n++) {
        const y = Y[n];
        if (y === NONE) continue;
        const r = flags[n] & F_RAMP;
        for (let d = 0; d < 2; d++) {
          if (d ? (n & 240) === 240 : (n & 15) === 15) continue;
          let best = -1, bd = 999;
          for (let k = a | ((n & 255) + (d ? 16 : 1)); k < e; k += 256) {
            const dy = Math.abs(Y[k] - y);
            if (dy < bd && dy <= (r && flags[k] & F_RAMP ? STEP_RAMP : STEP)) { bd = dy; best = k; }
          }
          if (best >= 0) { mask[n] |= 1 << d; mask[best] |= 1 << (d ^ 2); }
        }
      }
      // connected patches
      reg.fill(255, a, e);
      let rn = 0;
      for (let n = a; n < e; n++) {
        if (reg[n] !== 255 || Y[n] === NONE) continue;
        const id = Math.min(rn, 254);
        let sp = 0;
        stack[sp++] = n; reg[n] = id;
        while (sp > 0) {
          const q = stack[--sp], m = mask[q], l = q & 255;
          for (let d = 0; d < 4; d++) {
            if (!((m >> d) & 1) || NT[(d << 8) | l]) continue;
            const k = this.step(q, d);
            if (reg[k] === 255) { reg[k] = id; stack[sp++] = k; }
          }
        }
        rn++;
      }
      this.regions += Math.min(rn, 255);
    }
    tileReg[(tz + 1) * TNX] = this.regions;
    const { first, lfirst } = this.b!;
    while (first.length < this.regions) { first.push(-1); lfirst.push(-1); }
  }

  /** Connected patches of a single flat floor, a row of cells at a time. `rows` (1..16) is used up. */
  private patches(a: number, rows: Int32Array, id0: number): number {
    const { reg } = this, got = this.got;
    let rn = 0;
    for (let z0 = 1; z0 <= 16; z0++) while (rows[z0]) {
      got.fill(0);
      got[z0] = rows[z0] & -rows[z0];
      for (let more = true; more;) {
        more = false;
        for (let k = 0; k < 32; k++) {
          const z = k < 16 ? k + 1 : 32 - k, r = rows[z], was = got[z];
          let v = (was | got[z - 1] | got[z + 1]) & r;
          if (!v) continue;
          for (let q = 0; q !== v;) { q = v; v |= ((v << 1) | (v >> 1)) & r; }
          if (v !== was) { got[z] = v; more = true; }
        }
      }
      const id = Math.min(id0 + rn++, 254);
      for (let z = z0; z <= 16; z++) {
        const v = got[z], n = a | ((z - 1) << 4);
        if (!v) continue;
        rows[z] &= ~v;
        for (let x = 0; x < 16; x++) if ((v >> x) & 1) reg[n | x] = id;
      }
    }
    return Math.min(rn, 255 - Math.min(255, id0));
  }
  private readonly got = new Int32Array(18);

  /** Walk edges across the west and north sides of each tile of a strip. */
  private seams(tz: number) {
    const { Y, flags, mask, tile0 } = this;
    for (let tx = 0; tx < TNX; tx++) {
      const tile = tz * TNX + tx;
      if (tile0[tile] === tile0[tile + 1]) continue;
      for (let d = 0; d < 2; d++) {
        if (d ? tz === 0 : tx === 0) continue;
        const other = tile - (d ? TNX : 1), a = tile0[tile] << 8, e = tile0[tile + 1] << 8;
        for (let p = tile0[other]; p < tile0[other + 1]; p++) for (let q = 0; q < 16; q++) {
          const n = (p << 8) | (d ? 240 | q : (q << 4) | 15), y = Y[n];
          if (y === NONE) continue;
          const r = flags[n] & F_RAMP;
          let best = -1, bd = 999;
          for (let k = a | (d ? q : q << 4); k < e; k += 256) {
            const dy = Math.abs(Y[k] - y);
            if (dy < bd && dy <= (r && flags[k] & F_RAMP ? STEP_RAMP : STEP)) { bd = dy; best = k; }
          }
          if (best < 0) continue;
          mask[n] |= 1 << d; mask[best] |= 1 << (d ^ 2);
        }
      }
    }
  }

  private edge(a: number, b2: number): number {
    // a region has a handful of neighbours: a short chain per region beats any hash table
    const b = this.b!;
    for (let e = b.first[a]; e >= 0; e = b.next[e]) if (b.eb[e] === b2) return e;
    const e = b.ea.length;
    b.ea.push(a); b.eb.push(b2); b.ex2.push(0); b.ez2.push(0); b.ec.push(0); b.ek.push(9); b.next.push(b.first[a]); b.first[a] = e;
    return e;
  }
  private addEdge(a: number, b2: number, x: number, z: number, kind: number) {
    const b = this.b!, e = this.edge(a, b2);
    b.ex2[e] += x; b.ez2[e] += z; b.ec[e]++;
    if (kind < b.ek[e]) b.ek[e] = kind;
  }

  /** Hops up, over and through, and drops, from the cells of a strip whose walk edges are incomplete. */
  private links(tz: number) {
    const { ring } = this.b!, { Y, flags, mask, tile0 } = this;
    const near = (tx: number) => { for (let z = Math.max(0, tz - 1); z <= Math.min(TNZ - 1, tz + 1); z++) for (let x = Math.max(0, tx - 1); x <= Math.min(TNX - 1, tx + 1); x++) if (ring[z % 3].has[x]) return true; return false; };
    for (let tx = 0; tx < TNX; tx++) {
      const tile = tz * TNX + tx;
      if (tile0[tile] === tile0[tile + 1] || !near(tx)) continue; // bare hillsides and shores are handled by the walk edges
      for (let n = tile0[tile] << 8, end = tile0[tile + 1] << 8; n < end; n++) {
        if (Y[n] === NONE || (mask[n] & 15) === 15) continue;
        const yc = Y[n], y = yc / 100, i = tx * TS + (n & 15), j = tz * TS + ((n >> 4) & 15);
        for (let d = 0; d < 4; d++) {
          if ((mask[n] >> d) & 1) continue;
          for (let k = 1, solid = false; k <= 3; k++) {
            const i2 = i + DX[d] * k, j2 = j + DZ[d] * k;
            if (i2 < RIM || j2 < RIM || i2 >= CW - RIM || j2 >= CH - RIM) break;
            const s = ring[(j2 >> 4) % 3], l = ((j2 & 15) << 4) | (i2 & 15), t = (j2 >> 4) * TNX + (i2 >> 4);
            let wall = false, m = -1;
            for (let p = s.head[((i2 >> 4) << 8) | l]; p >= 0; p = s.next[p]) { if (k === 1) solid = true; if (s.top[p] > y + 1.3 && s.bot[p] < y + 0.9) { wall = true; break; } }
            if (wall) break; // too high to get over
            // the highest floor within reach
            for (let q = (tile0[t] << 8) | l, e = tile0[t + 1] << 8; q < e; q += 256) {
              const v = Y[q] - yc;
              if (v < -DROP_MAX * 100 || v > JUMP_UP * 100 || (v > 40 ? k > 2 : v >= -40 && k < 2)) continue;
              if (!((flags[n] | flags[q]) & F_UPPER) && (k === 1 || !solid)) continue;
              if (m < 0 || Y[q] > Y[m]) m = q;
            }
            if (m < 0) continue;
            if (Y[m] < yc - 40) {
              // room for the whole body all the way down? A gap beside a stair is not a way
              const lo = Y[m] / 100 + STEP_H;
              let shut = false;
              for (let p = s.head[((i2 >> 4) << 8) | l]; p >= 0; p = s.next[p]) if (s.top[p] > lo && s.bot[p] < y) { shut = true; break; }
              if (shut) continue;
            }
            this.link(n, m, i, j, d, k);
            break;
          }
        }
      }
    }
  }
  /** Can a body get from n to m, k cells away in direction d? Keeps a few of these per pair of regions. */
  private link(n: number, m: number, i: number, j: number, d: number, k: number) {
    const b = this.b!, { ring, lfirst, lto, lnext, lcount, llast } = b, { Y, flags } = this, ra = this.region(n), rb = this.region(m);
    if (ra === rb) return;
    let l = lfirst[ra];
    while (l >= 0 && lto[l] !== rb) l = lnext[l];
    if (l >= 0) { if (lcount[l] >= 4) return; const c = llast[l]; if (Math.abs(this.cx(c) - i) + Math.abs(this.cz(c) - j) < 4) return; }
    const dy = (Y[m] - Y[n]) / 100, hi = Math.max(Y[n], Y[m]) / 100, body = (flags[n] | flags[m]) & F_LOW ? CROUCH_H : STAND_H; // through a window one goes crouched
    let lift = 0; // a low wall or rail in between
    if (dy <= 0.4) for (let q = 1; q < k; q++) {
      const jq = j + DZ[d] * q, s = ring[(jq >> 4) % 3];
      for (let p = s.head[b.col[i + DX[d] * q] | ((jq & 15) << 4)]; p >= 0; p = s.next[p]) if (s.top[p] - hi < 1.25 && s.bot[p] < hi + 0.5) lift = Math.max(lift, s.top[p] - hi);
    }
    if (lift > LIFT_MAX) return;
    const from = hi + Math.max(0.05, lift), to = hi + lift + body;
    for (let q = 0; q <= k; q++) {
      const jq = j + DZ[d] * q, s = ring[(jq >> 4) % 3];
      for (let p = s.head[b.col[i + DX[d] * q] | ((jq & 15) << 4)]; p >= 0; p = s.next[p]) if (s.bot[p] < to && s.top[p] > from) return;
    }
    if (l < 0) { l = lto.length; lto.push(rb); lnext.push(lfirst[ra]); lfirst[ra] = l; lcount.push(0); llast.push(n); }
    lcount[l]++; llast[l] = n;
    b.from.push(n); b.to.push(m);
    flags[n] |= F_LINK;
    this.addEdge(ra, rb, i + (DX[d] * k) / 2, j + (DZ[d] * k) / 2, dy < -0.4 && lift < 0.3 ? 1 : 2);
  }

  /** Diagonals that do not cut corners, where a tile alone could not tell; then the cells beside something. */
  private corners() {
    const { Y, mask, flags, tile0 } = this, { flat } = this.b!;
    // border first, then a middle whose rim is known
    const bare = (t: number) => flat[t] >= 2;
    for (let t = 0; t < TN; t++) for (let p = tile0[t]; p < tile0[t + 1]; p++) {
      if (flat[t] >= 2 && t >= TNX + 1 && t < TN - TNX - 1 && bare(t - 1) && bare(t + 1) && bare(t - TNX) && bare(t + TNX) && bare(t - TNX - 1) && bare(t - TNX + 1) && bare(t + TNX - 1) && bare(t + TNX + 1) && this.joined(p)) { mask.fill(255, p << 8, (p + 1) << 8); continue; }
      const whole = flat[t] === 0;
      for (let l = 0; l < 256; l++) {
        if (!whole && l > 15 && l < 240 && (l & 15) !== 0 && (l & 15) !== 15) { l += 13 - ((l & 15) - 1); continue; } // inside is done
        const n = (p << 8) | l;
        if (Y[n] === NONE) continue;
        const m = mask[n];
        if (!(m & 2)) continue;
        const s = this.step(n, 1);
        if (m & 1 && mask[s] & 1 && mask[this.step(n, 0)] & 2) { mask[n] |= 16; mask[this.step(s, 0)] |= 64; }
        if (m & 4 && mask[s] & 4 && mask[this.step(n, 2)] & 2) { mask[n] |= 32; mask[this.step(s, 2)] |= 128; }
      }
    }
    for (let t = 0; t < TN; t++) for (let p = tile0[t]; p < tile0[t + 1]; p++) {
      const rim = flat[t] >= 2;
      for (let n = p << 8, e = n + 256; n < e; n++) {
        if (mask[n] !== 255 && Y[n] !== NONE) flags[n] |= F_TIGHT;
        if (rim && (n & 15) === 0 && (n & 240) !== 0 && (n & 240) !== 240) n += 14;
      }
    }
  }

  /** All four sides of a page are open. */
  private joined(p: number): boolean {
    const { mask } = this, a = p << 8;
    for (let q = 0; q < 16; q++) if (!(mask[a | q] & 8) || !(mask[a | 240 | q] & 2) || !(mask[a | (q << 4)] & 4) || !(mask[a | (q << 4) | 15] & 1)) return false;
    return true;
  }

  /** Where each region is, and one good node in it: on the footpath when there is one, else in the middle. */
  private centres() {
    const { Y, flags, reg, tile0, tileReg, regions: rn } = this, { flat } = this.b!;
    const sx = new Float64Array(rn), sz = new Float64Array(rn), cnt = new Int32Array(rn), px = new Float64Array(rn), pz = new Float64Array(rn), pc = new Int32Array(rn), wet = new Int32Array(rn), street = new Int32Array(rn);
    const X = (this.regX = new Float32Array(rn)), Z = (this.regZ = new Float32Array(rn)), rep = (this.regRep = new Int32Array(rn).fill(-1)), bestD = new Float32Array(rn).fill(1e9);
    this.regSize = cnt; this.regMul = new Float32Array(rn);
    this.pageCX = new Int16Array(this.pages); this.pageCZ = new Int16Array(this.pages);
    for (let t = 0; t < TN; t++) {
      const x0 = (t % TNX) * TS, z0 = Math.floor(t / TNX) * TS, r0 = tileReg[t], a = tile0[t] << 8, e = tile0[t + 1] << 8;
      for (let p = tile0[t]; p < tile0[t + 1]; p++) { this.pageCX[p] = x0; this.pageCZ[p] = z0; }
      if (flat[t] === 3) { // one bare floor of one kind
        const f = flags[a | 119];
        X[r0] = x0 + 7.5; Z[r0] = z0 + 7.5; cnt[r0] = 256; rep[r0] = a | 119;
        this.regMul[r0] = f & F_PATH ? 1 : f & F_STREET ? 1.5 : f & F_WET ? 2.25 : 1.35;
        continue;
      }
      const hop = flat[t] && tileReg[t + 1] - r0 === 1 ? 3 : 1; // one patch: every third cell tells enough
      for (let n = a; n < e; n += hop) {
        if (Y[n] === NONE) continue;
        const r = r0 + reg[n], f = flags[n], x = n & 15, z = (n >> 4) & 15;
        sx[r] += x; sz[r] += z; cnt[r]++;
        if (f & F_PATH) { px[r] += x; pz[r] += z; pc[r]++; }
        else if (f & F_STREET) street[r]++;
        if (f & F_WET) wet[r]++;
      }
      for (let r = r0; r < tileReg[t + 1]; r++) {
        const path = pc[r] * hop > 12, c = cnt[r] || 1;
        X[r] = path ? px[r] / pc[r] : sx[r] / c; Z[r] = path ? pz[r] / pc[r] : sz[r] / c;
        this.regMul[r] = path ? 1 : (street[r] > c * 0.6 ? 1.5 : 1.35) + (wet[r] / c) * 0.9;
      }
      for (let n = a; n < e; n += hop) {
        if (Y[n] === NONE) continue;
        const r = r0 + reg[n], f = flags[n], dx = (n & 15) - X[r], dz = ((n >> 4) & 15) - Z[r], d = dx * dx + dz * dz + (f & (F_TIGHT | F_LOW) ? 6 : 0) + (pc[r] * hop > 12 && !(f & F_PATH) ? 30 : 0);
        if (d < bestD[r]) { bestD[r] = d; rep[r] = n; }
      }
      for (let r = r0; r < tileReg[t + 1]; r++) { X[r] += x0; Z[r] += z0; cnt[r] *= hop; if (rep[r] >= 0 && flags[rep[r]] & F_RAIL) this.regMul[r] = 14; }
    }
  }

  /** Which regions touch and what it costs to cross. */
  private graph() {
    const b = this.b!, { Y, mask, tile0, regX, regZ, regMul, regions: rn } = this, { ea, eb, ex2, ez2, ec, ek } = b;
    for (let t = 0; t < TN; t++) for (let p = tile0[t]; p < tile0[t + 1]; p++) for (let q = 0; q < 32; q++) {
      const d = q >> 4, n = (p << 8) | (d ? 240 | (q & 15) : (q << 4) | 15);
      if (Y[n] === NONE || !((mask[n] >> d) & 1)) continue;
      const ra = this.region(n), rb = this.region(this.step(n, d)), x = this.cx(n) + DX[d] / 2, z = this.cz(n) + DZ[d] / 2;
      this.addEdge(ra, rb, x, z, 0); this.addEdge(rb, ra, x, z, 0);
    }
    const E = ea.length, start = (this.adjStart = new Int32Array(rn + 1));
    for (let e = 0; e < E; e++) start[ea[e] + 1]++;
    for (let r = 0; r < rn; r++) start[r + 1] += start[r];
    const fill = start.slice(0, rn);
    this.adjTo = new Int32Array(E); this.adjCost = new Float32Array(E);
    for (let e = 0; e < E; e++) {
      const a = ea[e], c = eb[e], mx = ex2[e] / ec[e], mz = ez2[e] / ec[e], k = fill[a]++;
      this.adjTo[k] = c;
      this.adjCost[k] = Math.hypot(mx - regX[a], mz - regZ[a]) * regMul[a] + Math.hypot(regX[c] - mx, regZ[c] - mz) * regMul[c]
        + (ek[e] === 0 ? 0 : (ek[e] === 1 ? 8 : 18) + (regMul[c] > 9 ? 40 : 0)) + (ec[e] < 2 ? 4 : 0);
    }
  }

  /** Marks what can be reached from the biggest land mass and left again. Returns, per region, whether one can get from it to there. */
  private reachable(): Uint8Array {
    const { adjStart, adjTo, regSize: cnt, regions: rn, tileReg, tile0, reg, flags, Y } = this, E = adjTo.length;
    const comp = new Int32Array(rn).fill(-1), q: number[] = [];
    let main = 0, bestN = 0;
    for (let r = 0; r < rn; r++) {
      if (comp[r] >= 0) continue;
      let tot = 0;
      q.push(r); comp[r] = r;
      while (q.length) { const a = q.pop()!; tot += cnt[a]; for (let k = adjStart[a]; k < adjStart[a + 1]; k++) { const b = adjTo[k]; if (comp[b] < 0) { comp[b] = r; q.push(b); } } }
      if (tot > bestN) { bestN = tot; main = r; }
    }
    // the biggest single region of that component is a safe root
    for (let r = 0, c = comp[main]; r < rn; r++) if (comp[r] === c && cnt[r] > cnt[main]) main = r;
    const walk = (start: Int32Array, to: Int32Array) => {
      const seen = new Uint8Array(rn);
      seen[main] = 1; q.push(main);
      while (q.length) { const a = q.pop()!; for (let k = start[a]; k < start[a + 1]; k++) if (!seen[to[k]]) { seen[to[k]] = 1; q.push(to[k]); } }
      return seen;
    };
    const rs = new Int32Array(rn + 1), rt = new Int32Array(E);
    for (let k = 0; k < E; k++) rs[adjTo[k] + 1]++;
    for (let r = 0; r < rn; r++) rs[r + 1] += rs[r];
    const rf = rs.slice(0, rn);
    for (let a = 0; a < rn; a++) for (let k = adjStart[a]; k < adjStart[a + 1]; k++) rt[rf[adjTo[k]]++] = a;
    const fwd = walk(adjStart, adjTo), bwd = walk(rs, rt);
    for (let t = 0; t < TN; t++) for (let n = tile0[t] << 8, e = tile0[t + 1] << 8, r0 = tileReg[t]; n < e; n++) if (Y[n] !== NONE && fwd[r0 + reg[n]] & bwd[r0 + reg[n]]) flags[n] |= F_OK;
    return bwd;
  }

  /** Roofs and closed rooms nobody can get out of are dropped, pages close ranks, links are sorted. */
  private prune(leads: Uint8Array) {
    const { Y, flags, mask, reg, pageTile, pageCX, pageCZ, tile0, tileReg } = this, move = new Int32Array(this.pages).fill(-1), { from, to } = this.b!;
    let w = 0;
    for (let t = 0; t < TN; t++) {
      const a = tile0[t], e = tile0[t + 1], r0 = tileReg[t];
      tile0[t] = w;
      for (let p = a; p < e; p++) {
        let any = false;
        for (let n = p << 8, q = n + 256; n < q; n++) if (Y[n] !== NONE) { if (leads[r0 + reg[n]]) any = true; else Y[n] = NONE; }
        if (!any) continue;
        if (w !== p) { Y.copyWithin(w << 8, p << 8, (p + 1) << 8); flags.copyWithin(w << 8, p << 8, (p + 1) << 8); mask.copyWithin(w << 8, p << 8, (p + 1) << 8); reg.copyWithin(w << 8, p << 8, (p + 1) << 8); }
        pageTile[w] = t; pageCX[w] = pageCX[p]; pageCZ[w] = pageCZ[p];
        move[p] = w++;
      }
    }
    tile0[TN] = w;
    this.pages = w;
    const cut = w << 8;
    // a copy costs time and, for a moment, twice the room: only when a good part of the buffers is unused
    if (cut < Y.length * 0.8) { this.Y = Y.slice(0, cut); this.flags = flags.slice(0, cut); this.mask = mask.slice(0, cut); this.reg = reg.slice(0, cut); }
    else Y.fill(NONE, cut);
    this.pageTile = pageTile.slice(0, w); this.pageCX = pageCX.slice(0, w); this.pageCZ = pageCZ.slice(0, w);
    const at = (n: number) => { const p = move[n >> 8], m = (p << 8) | (n & 255); return p < 0 || this.Y[m] === NONE ? -1 : m; };
    for (let r = 0; r < this.regions; r++) if (this.regRep[r] >= 0) this.regRep[r] = at(this.regRep[r]);
    const key = new Float64Array(from.length);
    let k = 0;
    for (let i = 0; i < from.length; i++) { const a = at(from[i]), c = at(to[i]); if (a >= 0 && c >= 0) key[k++] = a * 2 ** 26 + c; }
    const s = key.subarray(0, k).sort();
    this.linkFrom = new Int32Array(k); this.linkTo = new Int32Array(k);
    for (let i = 0; i < k; i++) { this.linkFrom[i] = Math.floor(s[i] / 2 ** 26); this.linkTo[i] = s[i] % 2 ** 26; }
  }

  stats(): NavStats {
    let ok = 0, up = 0, all = 0, bytes = 0;
    for (let n = 0; n < this.Y.length; n++) if (this.Y[n] !== NONE) { all++; if (this.flags[n] & F_OK) { ok++; if (this.flags[n] & F_UPPER) up++; } }
    for (const v of Object.values(this)) if (ArrayBuffer.isView(v)) bytes += v.byteLength;
    return { pages: this.pages, nodes: all, regions: this.regions, links: this.linkTo.length, okNodes: ok, upperOk: up, mb: Math.round(bytes / 1e5) / 10 };
  }

  // ================================================================ node queries
  has(n: number) { return this.Y[n] !== NONE; }
  /** Cell coordinates. */
  cx(n: number) { return (this.pageTile[n >> 8] % TNX) * TS + (n & 15); }
  cz(n: number) { return Math.floor(this.pageTile[n >> 8] / TNX) * TS + ((n >> 4) & 15); }
  x(n: number) { return (this.pageCX[n >> 8] + (n & 15) + 0.5) * NC - MAP_HX; }
  z(n: number) { return (this.pageCZ[n >> 8] + ((n >> 4) & 15) + 0.5) * NC - MAP_HZ; }
  y(n: number) { return this.Y[n] / 100; }
  ok(n: number) { return (this.flags[n] & F_OK) !== 0; }
  /** One can get from here to the main land, even if not back. Floors for which that is not so are not kept at all. */
  leads(n: number) { return this.Y[n] !== NONE; }
  region(n: number) { return this.tileReg[this.pageTile[n >> 8]] + this.reg[n]; }

  /** Walk neighbour in direction d. Only valid when the mask bit is set. */
  step(n: number, d: number): number {
    const k = (d << 8) | (n & 255), t = this.pageTile[n >> 8] + NT[k], p = this.tile0[t], e = this.tile0[t + 1], Y = this.Y;
    let a = (p << 8) | NL[k];
    if (e - p <= 1) return a;
    const y = Y[n];
    let best = a, bd = Math.abs(Y[a] - y);
    for (let q = p + 1; q < e; q++) { a += 256; const v = Math.abs(Y[a] - y); if (v < bd) { bd = v; best = a; } }
    return best;
  }

  /** Node under a body at feet (x,y,z), or -1. */
  at(x: number, y: number, z: number, tol = 0.7): number {
    const i = ((x + MAP_HX) / NC) | 0, j = ((z + MAP_HZ) / NC) | 0;
    if (i < RIM || j < RIM || i >= CW - RIM || j >= CH - RIM) return -1;
    const t = (j >> 4) * TNX + (i >> 4), yc = y * 100;
    let best = -1, bd = tol * 100;
    for (let n = (this.tile0[t] << 8) | ((j & 15) << 4) | (i & 15), e = this.tile0[t + 1] << 8; n < e; n += 256) { const v = Math.abs(this.Y[n] - yc); if (v < bd) { bd = v; best = n; } }
    return best;
  }

  /** Closest usable node around a point, searching outwards in rings. `not` = flags it must not have. */
  nearest(x: number, y: number, z: number, maxR: number, needOk = true, not = 0): number {
    const ci = Math.floor((x + MAP_HX) / NC), cj = Math.floor((z + MAP_HZ) / NC), R = Math.ceil(maxR / NC), yc = y * 100, { Y, flags, tile0 } = this;
    let best = -1, bs = Infinity;
    for (let r = 0; r <= R; r++) {
      if (bs <= (r - 1) * NC) break;
      for (let j = cj - r; j <= cj + r; j++) {
        if (j < RIM || j >= CH - RIM) continue;
        const edge = j === cj - r || j === cj + r, stp = edge || r === 0 ? 1 : 2 * r;
        for (let i = ci - r; i <= ci + r; i += stp) {
          if (i < RIM || i >= CW - RIM) continue;
          const t = (j >> 4) * TNX + (i >> 4);
          for (let n = (tile0[t] << 8) | ((j & 15) << 4) | (i & 15), e = tile0[t + 1] << 8; n < e; n += 256) {
            if (Y[n] === NONE || flags[n] & not || (needOk && !(flags[n] & F_OK))) continue;
            const s = Math.hypot((i + 0.5) * NC - MAP_HX - x, (j + 0.5) * NC - MAP_HZ - z) + Math.abs(Y[n] - yc) * 0.014;
            if (s < bs) { bs = s; best = n; }
          }
        }
      }
    }
    return best;
  }

  /** Open ground on every side. */
  open(x: number, y: number, z: number): boolean {
    const n = this.at(x, y, z);
    return n >= 0 && !(this.flags[n] & (F_TIGHT | F_INDOOR | F_UPPER | F_WET));
  }

  cost(n: number): number { const f = this.flags[n]; return f & F_PEN ? COST[f & KC] + this.pen.get(n)! * 0.7 : COST[f & KC]; }
  /** Somebody could not get through here: everyone tries elsewhere for a while. */
  blame(n: number, by: number) {
    const v = this.pen.get(n) ?? 0;
    if (v >= 12) return;
    this.pen.set(n, v + by); this.flags[n] |= F_PEN;
  }

  /**
   * True when a straight walk between two nodes stays on connected ground. A limit keeps it off costlier cells, and off
   * cells beside walls unless the walk follows the grid exactly (a skewed one would brush the corner).
   */
  line(a: number, b: number, limit = 9): boolean {
    let x = this.cx(a), z = this.cz(a);
    const x1 = this.cx(b), z1 = this.cz(b);
    const dx = Math.abs(x1 - x), dz = Math.abs(z1 - z), sx = x1 > x ? 1 : -1, sz = z1 > z ? 1 : -1;
    const shy = limit < 9 && dx !== 0 && dz !== 0 && dx !== dz;
    let err = dx - dz, n = a;
    while (x !== x1 || z !== z1) {
      const e2 = err * 2;
      let mx = 0, mz = 0;
      if (e2 > -dz) { err -= dz; mx = sx; }
      if (e2 < dx) { err += dx; mz = sz; }
      const d = mx ? (mz ? (mx > 0 ? (mz > 0 ? 4 : 7) : mz > 0 ? 5 : 6) : mx > 0 ? 0 : 2) : mz > 0 ? 1 : 3;
      if (!((this.mask[n] >> d) & 1)) return false;
      n = this.step(n, d);
      if (limit < 9 && n !== b && ((shy && this.flags[n] & F_TIGHT) || this.cost(n) > limit)) return false;
      x += mx; z += mz;
    }
    return n === b;
  }

  /** How far (m) one can walk from node a along a direction before something blocks, up to max. */
  reach(a: number, dx: number, dz: number, max: number): number {
    let n = a;
    const l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    let px = this.x(a), pz = this.z(a), cx = this.cx(a), cz = this.cz(a);
    for (let t = 0; t < max; t += NC * 0.7) {
      px += ux * NC * 0.7; pz += uz * NC * 0.7;
      const ix = Math.floor((px + MAP_HX) / NC), iz = Math.floor((pz + MAP_HZ) / NC);
      const mx = ix - cx, mz = iz - cz;
      if (!mx && !mz) continue;
      const d = mx ? (mz ? (mx > 0 ? (mz > 0 ? 4 : 7) : mz > 0 ? 5 : 6) : mx > 0 ? 0 : 2) : mz > 0 ? 1 : 3;
      if (!((this.mask[n] >> d) & 1)) return t;
      n = this.step(n, d); cx = ix; cz = iz;
    }
    return max;
  }

  private link0(n: number): number {
    const L = this.linkFrom;
    let a = 0, b = L.length;
    while (a < b) { const m = (a + b) >> 1; if (L[m] < n) a = m + 1; else b = m; }
    return a;
  }
  isLink(a: number, b: number): boolean {
    if (!(this.flags[a] & F_LINK)) return false;
    for (let l = this.link0(a); l < this.linkFrom.length && this.linkFrom[l] === a; l++) if (this.linkTo[l] === b) return true;
    return false;
  }
  /** Every hop and drop, for tests. */
  get hops(): { from: Int32Array; to: Int32Array } { return { from: this.linkFrom, to: this.linkTo }; }

  /** Scratch index of a node in the running search, giving its page room on first touch. -1 when the search is too wide. */
  private seat(p: number): number {
    if (this.slotN >= SLOTS) return -1;
    const s = this.slotN++;
    this.slotAt[p] = this.stN; this.slot[p] = s;
    this.st.fill(0, s << 8, (s + 1) << 8);
    return s;
  }

  private corr = new Int32Array(0);
  private corrN = 0;
  /** The next search with `inside` stays in these regions: up a stairwell it no longer looks for the goal in the street below. */
  corridor(route: Int32Array, from: number, to: number) {
    if (this.corr.length !== this.regions) this.corr = new Int32Array(this.regions);
    this.corrN++;
    for (let i = from; i <= to; i++) this.corr[route[i]] = this.corrN;
  }
  /**
   * Node-level A* from a to b, at most maxWork expansions. Fills `out` (a..b). Returns 2 when b was reached,
   * 1 for a partial path towards it, 0 for nothing useful.
   */
  search(a: number, b: number, maxWork: number, inside = false): 0 | 1 | 2 {
    const corr = inside ? this.corr : null, corrN = this.corrN;
    const { mask, tile0, pageTile, Y, flags, g, par, st, slot, slotAt, heap, linkFrom, linkTo } = this;
    const gen = ++this.stN;
    this.slotN = 0;
    const bx = this.cx(b), bz = this.cz(b), by = Y[b], cxOf = this.pageCX, czOf = this.pageCZ;
    const hOf = (n: number) => {
      const dx = Math.abs(cxOf[n >> 8] + (n & 15) - bx), dz = Math.abs(czOf[n >> 8] + ((n >> 4) & 15) - bz);
      return ((dx > dz ? dx + dz * 0.4142 : dz + dx * 0.4142) + Math.abs(Y[n] - by) * 0.008) * 1.25;
    };
    heap.n = 0; this.work = 0;
    const sa = (this.seat(a >> 8) << 8) | (a & 255), h0 = hOf(a);
    g[sa] = 0; par[sa] = -1; st[sa] = 1;
    let bestN = a, bestH = h0, found = false;
    heap.push(h0, a);
    while (heap.n > 0) {
      const n = heap.pop(), sn = (slot[n >> 8] << 8) | (n & 255);
      if (st[sn] === 2) continue; // closed
      st[sn] = 2;
      if (n === b) { found = true; break; }
      if (++this.work > maxWork) break;
      const gn = g[sn], m = mask[n], y = Y[n], t = pageTile[n >> 8], l = n & 255;
      for (let d = 0; d < 8; d++) {
        if (!((m >> d) & 1)) continue;
        const q = (d << 8) | l, t2 = t + NT[q], p0 = tile0[t2], p1 = tile0[t2 + 1];
        let k = (p0 << 8) | NL[q];
        if (p1 - p0 > 1) { let bd = Math.abs(Y[k] - y); for (let v = k + 256, e = p1 << 8; v < e; v += 256) { const w = Math.abs(Y[v] - y); if (w < bd) { bd = w; k = v; } } }
        if (corr && corr[this.region(k)] !== corrN) continue;
        const pk = k >> 8;
        let s = slot[pk];
        if (slotAt[pk] !== gen && (s = this.seat(pk)) < 0) continue;
        const sk = (s << 8) | (k & 255);
        if (st[sk] === 2) continue;
        const f = flags[k], ng = gn + DLEN[d] * (f & F_PEN ? this.cost(k) : COST[f & KC]);
        if (st[sk] === 1 && ng >= g[sk]) continue;
        st[sk] = 1; g[sk] = ng; par[sk] = n;
        const h = hOf(k);
        if (h < bestH) { bestH = h; bestN = k; }
        heap.push(ng + h, k);
      }
      if (flags[n] & F_LINK)
        for (let i = this.link0(n); i < linkFrom.length && linkFrom[i] === n; i++) {
          const k = linkTo[i], pk = k >> 8;
          if (corr && corr[this.region(k)] !== corrN) continue;
          let s = slot[pk];
          if (slotAt[pk] !== gen && (s = this.seat(pk)) < 0) continue;
          const sk = (s << 8) | (k & 255);
          if (st[sk] === 2) continue;
          const ng = gn + (Y[k] > y - 40 ? 14 : 7) + (flags[k] & F_LOW ? 5 : 0) + (flags[k] & F_RAIL ? 40 : 0) + (flags[k] & F_PEN ? this.pen.get(k)! * 2 : 0);
          if (st[sk] === 1 && ng >= g[sk]) continue;
          st[sk] = 1; g[sk] = ng; par[sk] = n;
          heap.push(ng + hOf(k), k);
        }
    }
    const end = found ? b : bestN, up = (n: number) => par[(slot[n >> 8] << 8) | (n & 255)];
    if (!found && bestH > h0 - 4) { this.outN = 0; return 0; }
    let len = 0;
    for (let n = end; n >= 0; n = up(n)) len++;
    let skip = Math.max(0, len - this.out.length);
    this.outN = Math.min(len, this.out.length);
    let w = this.outN - 1;
    for (let n = end; n >= 0; n = up(n)) { if (skip > 0) { skip--; continue; } this.out[w--] = n; }
    return found ? 2 : 1;
  }
}

/** Smallest first. */
class Heap {
  n = 0;
  private F = new Float32Array(8192); private V = new Int32Array(8192);
  push(f: number, v: number) {
    let i = this.n++;
    if (i >= this.V.length) {
      const a = new Float32Array(this.F.length * 2); a.set(this.F); this.F = a;
      const b = new Int32Array(this.V.length * 2); b.set(this.V); this.V = b;
    }
    const { F, V } = this;
    while (i > 0) { const p = (i - 1) >> 1; if (F[p] <= f) break; F[i] = F[p]; V[i] = V[p]; i = p; }
    F[i] = f; V[i] = v;
  }
  pop(): number {
    const { F, V } = this, top = V[0], n = --this.n;
    if (n > 0) {
      const f = F[n], v = V[n];
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && F[c + 1] < F[c]) c++;
        if (F[c] >= f) break;
        F[i] = F[c]; V[i] = V[c]; i = c;
      }
      F[i] = f; V[i] = v;
    }
    return top;
  }
}

/** A long route over regions. It keeps its place, so a trip across the whole city is searched over several ticks. */
export class Router {
  private g: Float32Array; private par: Int32Array; private st: Int32Array;
  private s = 0; private rb = -1; private bx = 0; private bz = 0; private salt = 0;
  private heap = new Heap();
  readonly out = new Int32Array(512);
  outN = 0;
  /** False when `out` was too short for all of it. */
  whole = true;
  work = 0;
  constructor(readonly nav: Nav) { const n = nav.regions; this.g = new Float32Array(n); this.par = new Int32Array(n); this.st = new Int32Array(n); }

  /** `salt` gives everyone his own taste in streets. */
  begin(a: number, b: number, salt = 0) {
    const nav = this.nav, ra = nav.region(a);
    this.rb = nav.region(b); this.salt = salt;
    this.s++; this.heap.n = 0; this.outN = 0;
    this.bx = nav.regX[this.rb]; this.bz = nav.regZ[this.rb];
    this.g[ra] = 0; this.par[ra] = -1; this.st[ra] = this.s;
    this.heap.push(0, ra);
  }
  /** 0 = not finished, 1 = route in `out` (region ids), 2 = there is none. */
  run(maxWork: number): 0 | 1 | 2 {
    const { nav, g, par, st, s, rb, bx, bz, heap, salt } = this, { regX, regZ, adjStart, adjTo, adjCost } = nav;
    this.work = 0;
    while (heap.n > 0) {
      if (this.work >= maxWork) return 0;
      const r = heap.pop();
      if (st[r] === -s) continue;
      st[r] = -s;
      if (r === rb) return this.finish();
      this.work++;
      for (let k = adjStart[r]; k < adjStart[r + 1]; k++) {
        const q = adjTo[k];
        if (st[q] === -s) continue;
        const ng = g[r] + adjCost[k] * (1 + (((Math.imul((q >> 3) ^ salt, 0x9e3779b1) >>> 24) & 255) / 255) * 0.3);
        if (st[q] === s && ng >= g[q]) continue;
        st[q] = s; g[q] = ng; par[q] = r;
        heap.push(ng + Math.hypot(regX[q] - bx, regZ[q] - bz) * 1.2, q);
      }
    }
    return 2;
  }
  private finish(): 1 | 2 {
    let len = 0;
    for (let r = this.rb; r >= 0; r = this.par[r]) len++;
    // too long for the list: keep the first part, the rest is asked for again on the way
    let skip = Math.max(0, len - this.out.length);
    this.outN = len - skip; this.whole = skip === 0;
    for (let r = this.rb, w = this.outN - 1; r >= 0; r = this.par[r]) { if (skip > 0) { skip--; continue; } this.out[w--] = r; }
    return 1;
  }
}

const cache = new WeakMap<ColliderWorld, Nav>();
/** What Nav.save() gives and the constructor takes instead of building. */
export type NavData = Record<string, number | Int8Array | Uint8Array | Int16Array | Uint16Array | Int32Array | Float32Array>;
/** The nav of these solids has been worked out before (tools/snapshot-make.ts). */
export function navFrom(col: ColliderWorld, d: NavData) { cache.set(col, new Nav(col, d)); }
/** One Nav per map, shared by every world of the process. */
export function navFor(col: ColliderWorld): Nav {
  let n = cache.get(col);
  if (!n) cache.set(col, (n = new Nav(col)));
  return n;
}
