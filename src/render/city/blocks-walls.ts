/** Geometry of the bare boxes: walls, projecting upper floors, roofs, domes and shikharas, merged per 110 m chunk. */
import type { Run } from '../batch';
import { LAND_Y, STOREY, rnd, surf, type House, type Wall } from './blocks-plan';

const CHUNK = 110;
class Buf {
  n = 0; ni = 0; cap = 1024;
  pos = new Float32Array(3072); uv = new Float32Array(2048); w = new Float32Array(3072); nor = new Int8Array(4096); st = new Uint8Array(4096); mo = new Uint8Array(4096); ti = new Uint8Array(4096); ac = new Uint8Array(4096); idx = new Uint32Array(3072);
  room(v: number, i: number) {
    if (this.n + v > this.cap) { this.cap = Math.max(this.cap * 2, this.n + v); const g = <T extends Float32Array | Int8Array | Uint8Array>(a: T, k: number): T => { const b = new (a.constructor as new (n: number) => T)(this.cap * k); b.set(a as never); return b; }; this.pos = g(this.pos, 3); this.uv = g(this.uv, 2); this.w = g(this.w, 3); this.nor = g(this.nor, 4); this.st = g(this.st, 4); this.mo = g(this.mo, 4); this.ti = g(this.ti, 4); this.ac = g(this.ac, 4); }
    if (this.ni + i > this.idx.length) { const b = new Uint32Array(Math.max(this.idx.length * 2, this.ni + i)); b.set(this.idx); this.idx = b; }
  }
}
/** What the vertices of a face share. */
interface Look { W: number; H: number; seed: number; up: number; gr: number; bays: number; lvl: number; mat: number; trim: number; flags: number; ao0: number; ao1: number; tint: number[]; dirt: number; acc: number[] }
function vert(b: Buf, x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, k: Look) {
  const n = b.n++, a = n * 4;
  b.pos[n * 3] = x; b.pos[n * 3 + 1] = y; b.pos[n * 3 + 2] = z; b.uv[n * 2] = u; b.uv[n * 2 + 1] = v; b.w[n * 3] = k.W; b.w[n * 3 + 1] = k.H; b.w[n * 3 + 2] = k.seed;
  b.nor[a] = nx * 127; b.nor[a + 1] = ny * 127; b.nor[a + 2] = nz * 127; b.st[a] = k.up; b.st[a + 1] = k.gr; b.st[a + 2] = k.bays; b.st[a + 3] = k.lvl; b.mo[a] = k.mat; b.mo[a + 1] = k.trim; b.mo[a + 2] = k.flags; b.mo[a + 3] = k.ao1 * 255;
  b.ti[a] = k.tint[0]; b.ti[a + 1] = k.tint[1]; b.ti[a + 2] = k.tint[2]; b.ti[a + 3] = k.dirt * 255; b.ac[a] = k.acc[0]; b.ac[a + 1] = k.acc[1]; b.ac[a + 2] = k.acc[2]; b.ac[a + 3] = k.ao0 * 255;
}
const quad = (b: Buf) => { const n = b.n - 4, i = b.ni; b.idx[i] = n; b.idx[i + 1] = n + 1; b.idx[i + 2] = n + 2; b.idx[i + 3] = n; b.idx[i + 4] = n + 2; b.idx[i + 5] = n + 3; b.ni += 6; };
/** Upright face from metre u0 to u1 along a wall whose left end is (lx, lz). */
function face(b: Buf, lx: number, lz: number, nx: number, nz: number, u0: number, u1: number, y0: number, y1: number, k: Look) {
  b.room(4, 6); const tx = nz, tz = -nx;
  for (const [u, y] of [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]) vert(b, lx + tx * u, LAND_Y + y, lz + tz * u, nx, 0, nz, u, y, k); quad(b);
}
/** Flat face around a centre; ny 1 up, -1 down. */
function flat(b: Buf, cx: number, cz: number, y: number, c: number, s: number, hx: number, hz: number, ny: 1 | -1, k: Look) {
  b.room(4, 6); for (const [u, v] of ny > 0 ? [[-1, 1], [1, 1], [1, -1], [-1, -1]] : [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const lx = u * hx, lz = v * hz; vert(b, cx + lx * c + lz * s, LAND_Y + y, cz - lx * s + lz * c, 0, ny, 0, lx + hx, lz + hz, k); } quad(b);
}
/** Part of an upper front that stands out over the footpath: bays c0 to c1 and depth. The same answer for picture and parts. */
export function bumpOf(w: Wall): [number, number, number] | null {
  if (w.type !== 'res' || !w.front || w.dep < 1 || w.lvl < 3 || w.bays < 2 || rnd(w.seed, 77, 2) > 0.55) return null;
  const n = Math.max(1, Math.round(w.bays * (0.4 + rnd(w.seed, 78, 2) * 0.35))), a = w.sym ? Math.floor((w.bays - n) / 2) : rnd(w.seed, 79, 2) < 0.5 ? 0 : w.bays - n; return [a, a + n, 0.55];
}
/** Lathe: profile of [radius, height] pairs from the bottom up. */
function lathe(b: Buf, x: number, z: number, y: number, prof: [number, number][], seg: number, k: Look, turn = 0) {
  for (let q = 0; q + 1 < prof.length; q++) {
    const [r0, h0] = prof[q], [r1, h1] = prof[q + 1], l = Math.hypot(h1 - h0, r0 - r1) || 1, ny = (r0 - r1) / l, nr = (h1 - h0) / l; b.room((seg + 1) * 2, seg * 6); const s = b.n;
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2 + turn, sx = Math.sin(a), cz = Math.cos(a); vert(b, x + sx * r0, LAND_Y + y + h0, z + cz * r0, sx * nr, ny, cz * nr, a * r0, h0, k); vert(b, x + sx * r1, LAND_Y + y + h1, z + cz * r1, sx * nr, ny, cz * nr, a * r0, h1, k); }
    for (let i = 0; i < seg; i++) { const o = s + i * 2, j = b.ni; b.idx[j] = o; b.idx[j + 1] = o + 2; b.idx[j + 2] = o + 1; b.idx[j + 3] = o + 1; b.idx[j + 4] = o + 2; b.idx[j + 5] = o + 3; b.ni += 6; }
  }
}
const ROOFS = [[176, 168, 152], [160, 154, 142], [186, 176, 156], [150, 92, 74], [168, 160, 146], [118, 134, 116], [172, 162, 148]];

/** All walls in the very arrays that go to the graphics card; list says which run of them is which piece of the city. */
export interface Walls { nv: number; ni: number; pos: Float32Array; uv: Float32Array; w: Float32Array; nor: Int8Array; st: Uint8Array; mo: Uint8Array; ti: Uint8Array; ac: Uint8Array; idx: Uint32Array | Uint16Array; list: Run[] }
export function buildWalls(houses: House[]): Walls {
  const chunks = new Map<number, Buf>();
  for (const h of houses) {
    const { b } = h, key = Math.floor((b.x + 1100) / CHUNK) * 64 + Math.floor((b.z + 1100) / CHUNK); let B = chunks.get(key); if (!B) chunks.set(key, (B = new Buf()));
    const c = Math.cos(b.rot), s = Math.sin(b.rot), e = h.inset;
    for (const w of h.walls) {
      const k: Look = { W: w.w, H: w.h, seed: w.seed, up: w.up, gr: w.gr, bays: w.bays, lvl: w.lvl, mat: w.mat, trim: w.trim, flags: (w.sym ? 4 : 0) | (w.frame ? 8 : 0) | (w.rail << 4) | (w.worn ? 64 : 0), ao0: w.ao0, ao1: w.ao1, tint: w.tint, dirt: w.dirt, acc: w.acc };
      const lx = w.x - w.nx * e - (w.nz * w.w) / 2, lz = w.z - w.nz * e + (w.nx * w.w) / 2; face(B, lx, lz, w.nx, w.nz, 0, w.w, -0.35, w.h, k);
      const o = bumpOf(w);
      if (o) { // an upper part standing out: front goes on with the same bays, cheeks and soffit are plain
        const bw = w.w / w.bays, u0 = o[0] * bw + 0.04, u1 = o[1] * bw - 0.04, d = o[2], tx = w.nz, tz = -w.nx, y0 = STOREY - 0.02, p: Look = { ...k, flags: 2, trim: 0 }, um = (u0 + u1) / 2;
        face(B, lx + w.nx * d, lz + w.nz * d, w.nx, w.nz, u0, u1, y0, w.h, k);
        face(B, lx + tx * u0, lz + tz * u0, -tx, -tz, 0, d + e, y0, w.h, p); face(B, lx + tx * u1 + w.nx * d, lz + tz * u1 + w.nz * d, tx, tz, 0, d + e, y0, w.h, p);
        const mx = lx + tx * um + (w.nx * d) / 2, mz = lz + tz * um + (w.nz * d) / 2; flat(B, mx, mz, y0, w.nz, w.nx, (u1 - u0) / 2, d / 2, -1, { ...p, ao0: w.ao0 * 0.5, ao1: w.ao0 * 0.5 }); flat(B, mx, mz, w.h, w.nz, w.nx, (u1 - u0) / 2, d / 2, 1, p);
      }
    }
    const roof = h.type === 'shed' ? [150, 158, 156] : ROOFS[(rnd(h.seed, 5, 40) * ROOFS.length) | 0];
    flat(B, b.x, b.z, h.h - e * 2, c, s, b.hx - e, b.hz - e, 1, { W: b.hx * 2, H: b.hz * 2, seed: h.seed & 1023, up: 0, gr: 0, bays: 1, lvl: b.levels, mat: surf('tin'), trim: 0, flags: h.type === 'shed' ? 2 : 1, ao0: 1, ao1: 1, tint: roof, dirt: 0.4, acc: h.tint });
    if (h.type === 'pray') sacred(B, h);
  }
  let nv = 0, ni = 0; for (const b of chunks.values()) { nv += b.n; ni += b.ni; }
  const o: Walls = { nv, ni, pos: new Float32Array(nv * 3), uv: new Float32Array(nv * 2), w: new Float32Array(nv * 3), nor: new Int8Array(nv * 4), st: new Uint8Array(nv * 4), mo: new Uint8Array(nv * 4), ti: new Uint8Array(nv * 4), ac: new Uint8Array(nv * 4), idx: nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), list: [] }; let v0 = 0, i0 = 0;
  for (const b of chunks.values()) {
    const n = b.n, min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9]; o.pos.set(b.pos.subarray(0, n * 3), v0 * 3); o.uv.set(b.uv.subarray(0, n * 2), v0 * 2); o.w.set(b.w.subarray(0, n * 3), v0 * 3); o.nor.set(b.nor.subarray(0, n * 4), v0 * 4); for (const k of ['st', 'mo', 'ti', 'ac'] as const) o[k].set(b[k].subarray(0, n * 4), v0 * 4);
    for (let i = 0; i < b.ni; i++) o.idx[i0 + i] = b.idx[i] + v0; for (let i = 0; i < n * 3; i++) { const v = b.pos[i], k = i % 3; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
    o.list.push({ v0, nv: n, i0, ni: b.ni, min, max }); v0 += n; i0 += b.ni;
  }
  return o;
}

/** A dome with minaret, or a shikhara, on the prayer houses that have no hand-made model. */
function sacred(B: Buf, h: House) {
  const { b } = h, t = b.name.toLowerCase(), c = Math.cos(b.rot), s = Math.sin(b.rot), m = Math.min(b.hx, b.hz), at = (lx: number, lz: number): [number, number] => [b.x + lx * c + lz * s, b.z - lx * s + lz * c];
  const k = (tint: number[]): Look => ({ W: 8, H: 40, seed: h.seed, up: 0, gr: 0, bays: 1, lvl: 0, mat: surf('plaster'), trim: 0, flags: 2, ao0: 0.95, ao1: 1, tint, dirt: 0.12, acc: tint }), white = k([232, 228, 216]);
  if (/temple|mandir|মন্দির/.test(t)) {
    const r = Math.min(m * 0.62, 2.7), H = r * 4.2, ribs: [number, number][] = [[r * 1.12, 0], [r * 1.12, H * 0.03], [r, H * 0.05], [r, H * 0.14]]; for (let i = 0; i <= 9; i++) { const u = i / 9, q = r * (0.97 - 0.70 * Math.pow(u, 1.7)); ribs.push([q, H * (0.155 + u * 0.72)], [q * 0.985, H * (0.163 + u * 0.72)]); } // a slender curved tower with fine courses, ribbed disc and finial
    lathe(B, b.x, b.z, h.h - 0.1, [...ribs, [r * 0.17, H * 0.895], [r * 0.34, H * 0.915], [r * 0.34, H * 0.945], [r * 0.12, H * 0.965], [0.05, H]], 12, k([226, 205, 170]), b.rot + Math.PI / 8); lathe(B, b.x, b.z, h.h + H - 0.1, [[0.05, 0], [0.16, 0.2], [0.03, 0.5], [0.02, 1]], 6, k([206, 164, 72])); return;
  }
  const dome = (x: number, z: number, r: number, look: Look) => { const p: [number, number][] = [[r * 1.04, 0], [r * 1.04, r * 0.3], [r * 0.98, r * 0.3]]; for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI * 0.5; p.push([Math.max(0.03, Math.cos(a) * r * (1 + Math.sin(a * 2) * 0.07)), r * 0.3 + Math.sin(a) * r * 1.05]); } lathe(B, x, z, h.h - 0.05, p, 16, look); lathe(B, x, z, h.h + r * 1.33, [[0.09, 0], [0.16, 0.22], [0.05, 0.45], [0.03, 1]], 6, k([206, 164, 72])); };
  const green = k([92, 138, 110]); dome(b.x, b.z, Math.min(m * 0.62, 4.2), /mazar|মাজার/.test(t) ? green : white); if (/guru/.test(t)) return;
  if (Math.max(b.hx, b.hz) > 5.5) for (const e of [-1, 1]) { const [x, z] = b.hx >= b.hz ? at(e * b.hx * 0.66, 0) : at(0, e * b.hz * 0.66); dome(x, z, Math.min(m * 0.34, 2.2), white); }
  const [x, z] = at(b.hx - 1, b.hz - 1), T = 7 + b.levels * 1.5; lathe(B, x, z, h.h - 0.05, [[0.85, 0], [0.8, T * 0.55], [1.15, T * 0.58], [1.15, T * 0.63], [0.66, T * 0.63], [0.6, T * 0.86], [0.85, T * 0.88], [0.85, T * 0.91], [0.55, T * 0.91], [0.5, T * 0.97], [0.3, T * 1.05], [0.03, T * 1.12]], 8, white);
}
