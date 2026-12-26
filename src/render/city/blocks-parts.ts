/**
 * Everything that sticks out of the boxes: balconies, sunshades, AC units, awnings, signs, fins, washing, wires, tanks on the roofs.
 * All of it is worked out once into compact lists, sorted by wall. Near the camera the lists are copied into a few instance buffers.
 */
import type { Quality } from '../../quality';
import { LAND_Y, STOREY, rnd, roofItems, surf, tileAt, type House, type Wall } from './blocks-plan';
import { SIGN_ASPECT, SignPicker, type SignShape, type Trade } from './blocks-signs';
import { up } from './blocks-tiles';
import { bumpOf } from './blocks-walls';

/** Small things, things of a hand's reach, big things, roof silhouettes. */
export const RANGES = { low: [18, 28, 70, 130], mid: [30, 46, 104, 200], high: [44, 84, 190, 340] } as const;
export const CAPS = { low: [2600, 400, 260], mid: [5200, 900, 460], high: [15000, 3200, 1300] } as const;
export const BOX = 0, CUT = 1, TANK = 2;
type RGB = readonly [number, number, number];
const hx = (h: number): RGB => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const IRON = [0x4a3a30, 0x5a5e5c, 0x3f5a4a, 0x8a8a80, 0x6a3a2c].map(hx), CLOTH = [0xb5402f, 0x2f6a96, 0xd29a35, 0x3f7d5a, 0x8f8a7c, 0xa9b2b0].map(hx), AC: RGB = [226, 222, 208], CONC: RGB = [172, 166, 152], WHITE: RGB = [255, 255, 255];

/** Growable list of parts for one kind and one range, with a run per wall. */
class List {
  n = 0; a = new Float32Array(8192); b = new Float32Array(8192); c = new Uint8Array(8192); d = new Uint8Array(8192);
  // runs: x, y, z, nx, nz, half length, half height
  rn = 0; run = new Float32Array(7 * 1024); at = new Uint32Array(1025);
  add(x: number, y: number, z: number, sl: number, sx: number, sy: number, sz: number, yaw: number, col: RGB, ao: number, tile: number, mode: number, range: number, bits: number) {
    let i = this.n * 4; if (i + 4 > this.a.length) { const f = (o: Float32Array) => { const n = new Float32Array(o.length * 2); n.set(o); return n; }, u = (o: Uint8Array) => { const n = new Uint8Array(o.length * 2); n.set(o); return n; }; this.a = f(this.a); this.b = f(this.b); this.c = u(this.c); this.d = u(this.d); }
    const { a, b, c, d } = this; a[i] = x; b[i] = sx; c[i] = col[0]; d[i++] = tile; a[i] = y; b[i] = sy; c[i] = col[1]; d[i++] = mode; a[i] = z; b[i] = sz; c[i] = col[2]; d[i++] = range / 2; a[i] = sl; b[i] = yaw; c[i] = Math.max(0, Math.min(1, ao)) * 255; d[i] = bits; this.n++;
  }
  close(x: number, y: number, z: number, nx: number, nz: number, hl: number, hh: number) {
    if (this.n === this.at[this.rn]) return; if ((this.rn + 1) * 7 > this.run.length) { const n = new Float32Array(this.run.length * 2); n.set(this.run); this.run = n; const m = new Uint32Array(this.run.length / 7 + 1); m.set(this.at); this.at = m; }
    this.run.set([x, y, z, nx, nz, hl, hh], this.rn * 7); this.at[++this.rn] = this.n;
  }
  /** Gives back what was allocated ahead. */
  trim() { const n = this.n * 4; this.a = this.a.slice(0, n); this.b = this.b.slice(0, n); this.c = this.c.slice(0, n); this.d = this.d.slice(0, n); this.run = this.run.slice(0, this.rn * 7); this.at = this.at.slice(0, this.rn + 1); }
}

export interface PartLists { lists: List[]; count: number }
/** The arrays of the lists, for handing them to another thread. */
export const partBuffers = (p: PartLists) => p.lists.flatMap((l) => [l.a.buffer, l.b.buffer, l.c.buffer, l.d.buffer, l.run.buffer, l.at.buffer]);
export function buildParts(houses: House[], q: Quality): PartLists {
  const R = RANGES[q.name], lists = Array.from({ length: 12 }, () => new List()), signs = new SignPicker();
  // spatial order, so that signs handed out one after another land next to each other and all differ
  const order = houses.map((h, i) => [Math.floor(h.b.x / 40) * 1000 + (Math.floor(h.b.x / 40) & 1 ? h.b.z : -h.b.z), i]).sort((a, b) => a[0] - b[0]);
  for (const [, hi] of order) {
    const h = houses[hi];
    for (const w of h.walls) {
      if (w.gap < 1.3 || h.type === 'pray') continue;
      signs.move(w.x, w.z); wallParts(w, h, lists, R, signs);
      for (const l of lists) l.close(w.x, LAND_Y + w.h / 2, w.z, w.nx, w.nz, w.w / 2, w.h / 2);
    }
    roofParts(h, lists, R); for (const l of lists) l.close(h.b.x, LAND_Y + h.h, h.b.z, 0, 0, Math.max(h.b.hx, h.b.hz), 1);
  }
  return { lists, count: lists.reduce((n, l) => n + l.n, 0) };
}

function wallParts(w: Wall, h: House, lists: List[], R: readonly number[], signs: SignPicker) {
  const yaw = Math.atan2(w.nx, w.nz), tx = w.nz, tz = -w.nx, bw = w.w / w.bays, bump = bumpOf(w), r = (a: number, b: number) => rnd(w.seed + a * 37, b, 71), ex = h.inset;
  /** kind, range class, metres right of the middle, foot height, metres out, size, look */
  const put = (kind: number, cls: number, lx: number, y: number, out: number, sx: number, sy: number, sz: number, col: RGB, tile: number, mode: number, bits = 0, sl = 0) => {
    const ao = w.ao0 + (w.ao1 - w.ao0) * Math.pow(Math.min(1, Math.max(0, (y + sy * 0.5) / w.h)), 1.35), o = out - ex;
    lists[kind * 4 + cls].add(w.x + tx * lx + w.nx * o, LAND_Y + y, w.z + tz * lx + w.nz * o, sl, sx, sy, sz, yaw, col, ao, tile, mode, R[cls], bits);
  };
  const mid = (c: number) => (c + 0.5) * bw - w.w / 2, wallMat = w.frame ? surf('concrete') : w.mat, wallCol: RGB = (w.frame ? CONC : w.tint).map((v) => v * 0.93) as unknown as RGB, iron = IRON[(r(0, 1) * IRON.length) | 0], top = w.lvl * STOREY;
  const com = w.type === 'com', off = w.type === 'office', street = w.front > 0, acShare = off ? 0.3 : com ? 0.42 : 0.17, open = w.dep >= 0.4;
  let egg = 0, fins = 0, rib = 0, ver = 0, con = 0;
  for (let f = 1; f < w.lvl; f++) for (let c = 0; c < w.bays; c++) {
    if (bw < 2.25) break; const t = tileAt(w, c, f); if (t === 'blank') continue;
    const x = mid(c), y = f * STOREY, o = bump && c >= bump[0] && c < bump[1] ? bump[2] : 0, dep = w.dep - o, u = r(f * 16 + c, 2), v = r(f * 16 + c, 3); let win = false;
    switch (t) {
      case 'egg': egg++; break; case 'fins': fins++; break; case 'ribbon': rib++; break; case 'veranda': ver++; break; case 'constr': con++; break;
      case 'win2': case 'shut': win = true; if (dep >= 0.4) put(BOX, 1, x, y + 2.38, o, 1.84, 0.08, 0.42, wallCol, wallMat, 0); break;
      case 'win3': win = true; if (dep >= 0.4) put(BOX, 1, x, y + 2.43, o, 2.3, 0.08, 0.42, wallCol, wallMat, 0); break;
      case 'offwin': case 'offac': win = true; if (dep >= 0.4) put(BOX, 1, x, y + 2.58, o, Math.min(bw, 2.7), 0.09, 0.5, wallCol, wallMat, 0); break;
      case 'poster': win = true; if (dep >= 0.4) put(BOX, 1, x, y + 2.63, o, Math.min(bw, 3), 0.08, 0.34, wallCol, wallMat, 0); break;
      case 'louvre': win = true; if (dep >= 0.4) put(BOX, 1, x, y + 2.62, o, 2, 0.1, Math.min(dep, 0.62), wallCol, wallMat, 0); break;
      case 'cage': if (dep >= 0.4) { put(CUT, 1, x, y + 0.74, o, 1.86, 1.6, 0.42, iron, up('cgrill'), 0); put(BOX, 1, x, y + 2.36, o, 1.96, 0.05, 0.46, iron, 0, 4); put(BOX, 1, x, y + 0.7, o, 1.86, 0.05, 0.42, iron, 0, 4); } break;
      case 'bdoor': if (dep >= 0.4) {
        const d = Math.min(1, dep), bx = bw - 0.2; put(BOX, 1, x, y - 0.03, o, bx, 0.15, d, wallCol, wallMat, 0);
        if (w.rail === 1) put(BOX, 1, x, y + 0.1, o, bx, 0.92, 0.1, u < 0.75 ? wallCol : (w.acc as unknown as RGB), wallMat, 0, 8, d - 0.1);
        else put(CUT, 1, x, y + 0.12, o, bx - 0.06, w.rail === 2 ? STOREY - 0.2 : 0.95, d - 0.04, iron, up(w.rail === 2 ? 'cgrill' : 'cbars'), 0);
        if (u < 0.34) put(CUT, 0, x + (v - 0.5) * 0.5, y + (w.rail === 2 ? 1 : 0.62), o, Math.min(2.3, bx - 0.3), 1.05, 0, WHITE, up('cwash'), 0, 4, d - 0.16);
        else if (u > 0.8) put(CUT, 0, x + (v - 0.5) * 1.4, y + 0.55, o, 0.85, 0.9, 0, WHITE, up('cplant'), 0, 4, d - 0.02);
        if (f === w.lvl - 1) put(BOX, 1, x, y + STOREY - 0.05, o, bx + 0.1, 0.12, d, wallCol, wallMat, 0);
      } break;
    }
    if (win && v < acShare && dep >= 0.4) { const s = u < 0.5 ? -1 : 1; put(BOX, 0, x + s * Math.min(0.62, bw / 2 - 0.5), y + 0.12, o, 0.84, 0.58, 0.34, AC, up('ac'), 1); put(BOX, 0, x + s * Math.min(0.62, bw / 2 - 0.5), y + 0.06, o, 0.7, 0.05, 0.36, [70, 66, 60], 0, 4); }
  }
  if (open) {
    const hh = top - STOREY, d = Math.min(0.5, w.dep);
    if (egg) { for (let c = 0; c <= w.bays; c++) put(BOX, 2, Math.min(w.w / 2 - 0.11, Math.max(-w.w / 2 + 0.11, c * bw - w.w / 2)), STOREY, 0, 0.22, hh + 0.5, d, wallCol, wallMat, 0); for (let c = 0; c < w.bays; c++) put(BOX, 1, mid(c), STOREY + 0.4, 0, 0.09, hh - 0.4, d * 0.8, wallCol, wallMat, 0); for (let f = 1; f <= w.lvl; f++) put(BOX, 2, 0, f * STOREY + 0.27, 0, w.w, 0.14, d + 0.04, wallCol, wallMat, 0); }
    if (fins) { const n = w.bays * 2; for (let c = 0; c <= n; c++) put(BOX, 2, (c / n - 0.5) * (w.w - 0.12), STOREY + 0.3, 0, 0.11, hh + 0.2, Math.min(d, 0.42), wallCol, wallMat, 0); }
    if (rib) for (let f = 1; f < w.lvl; f++) { put(BOX, 2, 0, f * STOREY + 2.52, 0, w.w, 0.1, d, wallCol, wallMat, 0); }
    if (ver) for (let f = 1; f < w.lvl; f++) { put(BOX, 2, 0, f * STOREY + 2.68, 0, w.w, 0.12, Math.min(0.8, w.dep), wallCol, wallMat, 0); }
    if (con) for (let f = 1; f <= w.lvl; f++) put(BOX, 2, 0, f * STOREY - 0.1, 0, w.w, 0.2, 0.22, CONC, surf('concrete'), 0);
  }
  // pipes on walls nobody looks after
  if (!street && w.gap > 2 && open && w.type !== 'gov') for (let k = 0; k < 2; k++) if (r(k, 9) < 0.6) put(BOX, 1, (Math.floor(r(k, 10) * (w.bays + 1)) / w.bays - 0.5) * (w.w - 0.5), 0.1 + 2.6, 0, 0.11, top - 2.4, 0.13, r(k, 11) < 0.6 ? [196, 190, 176] : [92, 74, 62], 0, 4);
  // now and then an advert painted across a blank side wall
  if (!street && w.w > 6 && w.gap > 7 && w.lvl > 3 && open && w.type !== 'gov' && w.d !== 'campus' && r(4, 40) < 0.2) { const wd = Math.min(w.w * 0.82, 6.2), s = signs.next(w.d, 'B'); put(BOX, 3, 0, STOREY * (w.lvl > 5 && r(5, 40) < 0.5 ? 2 : 1) + 0.75, 0, wd, wd / SIGN_ASPECT.B, 0.05, [226, 220, 208], s, 2); }
  if (!street || w.type === 'gov' || w.dep < 0.18 || w.d === 'campus' || w.d === 'secretariat' || w.d === 'court') return;

  // ---- the street side: signs, awnings, wires
  const glow = (k: number) => (r(k, 20) < (w.ao0 < 0.45 ? 0.55 : 0.3) ? 2 : 0), main = w.front === 2 || com, wt: RGB = WHITE;
  const board = (cls: number, shape: SignShape, x: number, y: number, width: number, out: number, k: number, o = 0, want?: Trade) => { let s = want ? signs.shop(w.d, want) : shape === 'B' ? signs.fresh(w.d, 'B') : signs.next(w.d, shape); if (s < 0) { s = signs.next(w.d, 'L'); shape = 'L'; } const hgt = width / SIGN_ASPECT[shape]; put(BOX, cls, x, y, o, width, hgt, out, wt, s, 2, glow(k)); return hgt; };
  const row: number[] = [], sells: Trade[] = []; for (let c = 0; c < w.bays; c++) { const t = tileAt(w, c, 0); sells[c] = /food/.test(t) ? 'food' : /:e$/.test(t) ? 'book' : /paper|:b$/.test(t) ? 'print' : /:c$|glassd/.test(t) ? 'desk' : 'goods'; row[c] = /^sh/.test(t) ? 1 : /glassd/.test(t) ? 2 : 0; }
  for (let c = 0; c < w.bays; c++) {
    if (!row[c] || bw < 1.9) continue; const x = mid(c), u = r(c, 21), v = r(c, 22);
    if (row[c] === 2) { if (u < 0.6) board(2, 'L', x, 2.72, Math.min(bw - 0.1, 3.2), 0.14, c, 0, 'desk'); continue; }
    let y = 2.66; if (u < 0.36 && w.dep >= 0.8) { const d = Math.min(1, w.dep), tin = v < 0.5; put(BOX, 1, x, 2.86, 0, bw - 0.12, 0.05, d, tin ? [186, 190, 186] : CLOTH[(r(c, 23) * CLOTH.length) | 0], tin ? surf('tin') : 0, tin ? 0 : 4, 0, 0.23); y = 2.95; }
    if (c + 1 < w.bays && row[c + 1] === 1 && v > 0.62) { const hb = board(2, 'L', x + bw / 2, y, bw * 2 - 0.16, 0.12 + v * 0.1, c, 0, sells[c]); if (u < 0.3) for (const e of [0, 1]) board(2, 'L', x + e * bw, y + hb + 0.03, bw - 0.14, 0.1 + v * 0.06, c + 20 + e); c++; } // one long board over two shops
    else if (r(c, 24) < 0.95) { const wd = Math.min(bw - 0.08, 3.4), hb = board(2, 'L', x, y, wd, 0.08 + v * 0.16, c, 0, sells[c]); if (r(c, 34) < (main ? 0.5 : 0.25) && w.lvl > 1) board(2, 'L', x + (u - 0.5) * 0.2, y + hb + 0.03, wd * (0.78 + v * 0.2), 0.1 + u * 0.12, c + 20); } // the firm upstairs hangs its own board above
  }
  if (main || (w.type !== 'office' && r(1, 25) < 0.35)) {
    // big boards between the lower windows
    const levels = main ? 3 : com ? 2 : 1, share = off ? 0.28 : main ? 0.66 : com ? 0.5 : 0.3; for (let f = 1; f <= Math.min(levels, w.lvl - 1); f++) for (let c = 0; c < w.bays; c++) { const t = tileAt(w, c, f), o = bump && c >= bump[0] && c < bump[1] ? bump[2] : t === 'egg' || t === 'fins' ? Math.min(0.5, w.dep) + 0.03 : 0; if (r(f * 16 + c, 26) > share - f * 0.1 || t === 'bdoor' || w.dep - o < 0.18) continue; const wd = Math.min(bw - 0.1, 3) * (0.72 + 0.28 * r(f * 16 + c, 27)); board(2, 'B', mid(c), f * STOREY + (t === 'poster' || r(c, 28) < 0.4 ? 0.62 : -0.25) + (f === 1 ? 0.45 : 0), wd, 0.14, 40 + f * 16 + c, o); }
  }
  if (w.dep >= 0.75 && w.type !== 'office') { // blade signs in twos and threes at the edge of a bay
    const n = main ? 1 + ((r(2, 29) * 2.4) | 0) : r(2, 29) < 0.5 ? 1 : 0;
    for (let k = 0; k < n; k++) { const e = Math.round(r(k, 30) * w.bays), x = Math.max(-w.w / 2 + 0.1, Math.min(w.w / 2 - 0.1, e * bw - w.w / 2)), m = 1 + ((r(k, 31) * 2.6) | 0), d = Math.min(1.05, w.dep); if (bump) continue; for (let j = 0; j < m; j++) { const y = STOREY + 0.35 + j * 0.72 + (k & 1) * 1.1; const s = j + k ? signs.fresh(w.d, 'S') : signs.next(w.d, 'S'); if (y > w.h - 1 || s < 0) break; put(BOX, 2, x, y, 0, 0.09, 0.66, d, wt, s, 3, glow(60 + k * 4 + j)); } }
  }
  if (w.type !== 'office' && w.w > 4.5 && r(3, 32) < (w.front === 1 ? 0.75 : 0.4)) put(CUT, 1, 0, 3.15 + r(3, 33) * 0.6, 0, w.w, 0.72, 0, wt, up('cwire'), 0, 0, 0.07); // cables run close along the wall, from corner to corner
}

function roofParts(h: House, lists: List[], R: readonly number[]) {
  const { b } = h, tint = h.tint.map((v) => v * 0.86) as unknown as RGB, put = (kind: number, cls: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, col: RGB, tile: number, mode: number, bits = 0) => lists[kind * 4 + cls].add(x, LAND_Y + y, z, 0, sx, sy, sz, yaw, col, 1, tile, mode, R[cls], bits | (cls < 2 ? 9 : 1)), plaster = surf('plaster'), conc = surf('concrete');
  if (h.type !== 'shed') for (const w of h.walls) put(BOX, 1, w.x - w.nx * 0.08, h.h - 0.05, w.z - w.nz * 0.08, w.w, 0.4, 0.13, Math.atan2(w.nx, w.nz), h.type === 'constr' ? CONC : tint, h.type === 'constr' ? conc : plaster, 0);
  for (const i of roofItems(h)) {
    switch (i.k) {
      case 'head': put(BOX, 3, i.x, i.y, i.z, i.w, i.h, i.d, i.rot, h.type === 'constr' ? CONC : tint, plaster, 0); put(BOX, 2, i.x, i.y + i.h, i.z, i.w + 0.4, 0.1, i.d + 0.4, i.rot, CONC, conc, 0); break;
      case 'tankc': case 'plinth': put(BOX, i.k === 'plinth' ? 2 : 3, i.x, i.y, i.z, i.w, i.h, i.d, i.rot, CONC, conc, 0); break;
      case 'tank': put(TANK, 3, i.x, i.y, i.z, i.w, i.h, i.w, 0, i.v ? [44, 92, 142] : [34, 34, 36], 0, 4); break;
      case 'shed': put(BOX, 2, i.x, i.y, i.z, i.w, i.h, i.d, i.rot, i.v < 0.5 ? [178, 184, 182] : [118, 152, 166], surf('tin'), 0); put(BOX, 2, i.x, i.y + i.h, i.z, i.w + 0.5, 0.06, i.d + 0.5, i.rot, [170, 172, 168], surf('tin'), 0); break;
      case 'mast': for (let y = 0; y < i.h - 1; y += 2.6) put(CUT, 3, i.x, i.y + y, i.z, i.w * (1 - y * 0.035), 2.6, i.w * (1 - y * 0.035), i.rot, WHITE, up('clat'), 0, 4); for (let k = 0; k < 3; k++) put(BOX, 2, i.x + Math.sin(k * 2.1) * 0.6, i.y + i.h - 2.2, i.z + Math.cos(k * 2.1) * 0.6, 0.28, 1.8, 0.14, k * 2.1, [226, 226, 220], 0, 4); break;
      case 'garden': put(BOX, 1, i.x, i.y, i.z, i.w, 0.36, i.d, i.rot, [150, 84, 62], 0, 4); put(CUT, 1, i.x, i.y + 0.3, i.z, i.w * 1.25, i.h, i.d * 1.3, i.rot, i.v < 0.5 ? WHITE : [205, 230, 180], up('cplant'), 0, 4); break;
      case 'solar': put(BOX, 1, i.x, i.y + 0.35, i.z, i.w, 0.1, i.d, i.rot, [44, 60, 92], 0, 4); put(BOX, 1, i.x, i.y, i.z, i.w * 0.8, 0.35, 0.08, i.rot, [120, 122, 122], 0, 4); break;
      case 'line': put(CUT, 1, i.x, i.y, i.z, i.w, i.h, 0, i.rot, WHITE, up('cwash'), 0, 4); break;
      case 'rebar': put(CUT, 1, i.x, i.y, i.z, i.w, i.h, i.d, i.rot, WHITE, up('crebar'), 0, 4); break;
    }
  }
}
