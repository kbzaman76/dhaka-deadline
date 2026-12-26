/**
 * Paints the facade tiles of Dhaka's ordinary buildings: npx tsx tools/build-facades.ts [preview.png]
 *   public/tex/city-up.webp    upper floors, rooms behind openings, cut-out grills, washing, wires (320 px a tile)
 *   public/tex/city-gnd.webp   ground floors: shutters, shops, gates (512 px a tile)
 *   public/tex/city-mat.webp   grime map, roof, mosaic cladding, facing brick, plaster, concrete, common brick, tin (512 px, tiling)
 *   public/tex/city-*-m.webp   the mask of each sheet
 * One tile is one bay of one storey, 3.2 x 3.2 m. Everything is painted in metres as colour + relief; the soft shade under ledges and
 * in reveals comes from the relief. Mask 1 = bare wall, where the building's own surface and paint show through (rgb is then only shade).
 * Pure black = a hole: the shader looks through it into a room. Cut-outs use the mask as coverage.
 */
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';
import { GND, MAT, UP } from '../src/render/city/blocks-tiles';
import { clamp, lerp, smoothstep as ss } from '../shared/math';

const P = 1024, M = 3.2, K = P / M;
type C = [number, number, number];
const hex = (h: number): C => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const mixc = (a: C, b: C, t: number): C => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const h2 = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mod = (a: number, n: number) => ((a % n) + n) % n;
function vn(u: number, v: number, fu: number, fv: number, s: number) {
  const x = u * fu, y = v * fv, xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b);
  const g = (i: number, j: number) => h2(mod(xi + i, fu), mod(yi + j, fv), s);
  return lerp(lerp(g(0, 0), g(1, 0), p), lerp(g(0, 1), g(1, 1), p), q);
}
function fb(u: number, v: number, fu: number, fv: number, o: number, s: number) { let t = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { t += a * vn(u, v, fu, fv, s + i * 13); n += a; a *= 0.5; fu *= 2; fv *= 2; } return t / n; }

/** Colour, relief (metres out of the wall) and wall mask of one tile while it is being painted. y runs up from the floor. */
class T {
  c = new Float32Array(P * P * 3).fill(255); h = new Float32Array(P * P); w = new Float32Array(P * P).fill(1);
  private s = 1;
  constructor(readonly seed: number, readonly cut = false) { if (cut) { this.w.fill(0); this.c.fill(120); } }
  r() { this.s = (this.s * 16807 + 11 + this.seed) % 2147483647; return (this.s & 0xffff) / 0xffff; }
  /** Fill a rectangle. c null keeps the wall. f may change colour and relief per pixel (u, v in 0..1 across the rectangle). */
  box(x0: number, y0: number, x1: number, y1: number, c: C | null, h = 0, f?: (u: number, v: number, x: number, y: number) => { k?: number; h?: number; c?: C; a?: number } | null) {
    const i0 = Math.max(0, Math.round(x0 * K)), i1 = Math.min(P, Math.round(x1 * K)), j0 = Math.max(0, Math.round(y0 * K)), j1 = Math.min(P, Math.round(y1 * K));
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const o = j * P + i, q = f ? f((i + 0.5 - x0 * K) / ((x1 - x0) * K), (j + 0.5 - y0 * K) / ((y1 - y0) * K), (i + 0.5) / K, (j + 0.5) / K) : undefined;
      if (q === null) continue;
      const k = q?.k ?? 1, cc = q?.c ?? c, a = q?.a ?? 1;
      if (cc) { for (let e = 0; e < 3; e++) this.c[o * 3 + e] = lerp(this.c[o * 3 + e], clamp(cc[e] * k, 0, 255), a); this.w[o] = this.cut ? Math.max(this.w[o], a) : lerp(this.w[o], 0, a); }
      else { for (let e = 0; e < 3; e++) this.c[o * 3 + e] = 255 * k; this.w[o] = 1; }
      if (a > 0.5) this.h[o] = q?.h ?? h;
    }
    return this;
  }
  /** A round bar, vertical or horizontal. */
  bar(x0: number, y0: number, x1: number, y1: number, c: C, h: number, d: number) {
    const vert = Math.abs(y1 - y0) >= Math.abs(x1 - x0), e = d / 2;
    return vert ? this.box(x0 - e, y0, x0 + e, y1, c, h, (u) => ({ k: 0.62 + 0.5 * Math.sin(clamp(u * 1.15, 0, 1) * Math.PI), h })) : this.box(x0, y0 - e, x1, y0 + e, c, h, (_u, v) => ({ k: 0.55 + 0.55 * v, h }));
  }
  ring(x: number, y: number, r: number, d: number, c: C, h: number) { return this.box(x - r - d, y - r - d, x + r + d, y + r + d, c, h, (_u, _v, px, py) => (Math.abs(Math.hypot(px - x, py - y) - r) < d / 2 ? { k: 0.95, h } : null)); }
  hole(x0: number, y0: number, x1: number, y1: number, depth = -0.3) { return this.box(x0, y0, x1, y1, [0, 0, 0], depth); }
}
const WHITE = hex(0xe6e4dc), ALU = hex(0xb9bfc0), DARK = hex(0x3a3d3f), CONC = hex(0xa9a499), GRN = hex(0x3f6a55), BRN = hex(0x6d4a35), MAROON = hex(0x74342c);
const CURT = [0xc9b48f, 0x8f5b4a, 0x6f8a99, 0xb7a5a0, 0x8b9a6a, 0xd6cfc0, 0xa8485a].map(hex);

/** Glass as seen from outside by day: dark, a little lighter toward the top, now and then a curtain or a blind behind it. */
function glass(t: T, x0: number, y0: number, x1: number, y1: number, h: number, o: { c?: C; curtain?: number; blind?: boolean; tilt?: number } = {}) {
  const base = o.c ?? hex(0x3c484c), s = (t.r() * 1000) | 0, cu = o.curtain ?? 0, col = CURT[(t.r() * CURT.length) | 0], side = t.r() < 0.5;
  t.box(x0, y0, x1, y1, base, h, (u, v, x) => {
    let k = 0.86 + v * 0.3 + (fb(x / M, v, 5, 4, 3, s) - 0.5) * 0.35, c = base;
    if (cu > 0 && (side ? u : 1 - u) < cu) { const f = 0.72 + 0.2 * Math.sin(u * 60 + fb(u, v, 4, 2, 2, s) * 6); c = mixc(base, col, 0.62); k = f * (0.75 + v * 0.35); }
    if (o.blind && v > 0.3) { k = 0.95 + (mod(v * (y1 - y0) * 22, 1) < 0.25 ? -0.25 : 0.06); c = mixc(base, hex(0xbdb9ab), 0.55); }
    return { k: Math.max(k, 0.8), c, h };
  });
}
/** Iron window grill: uprights with cross bars and, by kind, a pattern. */
function grill(t: T, x0: number, y0: number, x1: number, y1: number, c: C, h: number, kind: 0 | 1 | 2 | 3, step = 0.115, d = 0.016) {
  const n = Math.max(2, Math.round((x1 - x0) / step)), w = (x1 - x0) / n;
  for (let i = 0; i <= n; i++) t.bar(x0 + i * w, y0, x0 + i * w, y1, c, h, d);
  for (const y of [y0 + 0.02, y1 - 0.02, ...(y1 - y0 > 0.8 ? [y0 + (y1 - y0) * 0.34, y0 + (y1 - y0) * 0.67] : [])]) t.bar(x0, y, x1, y, c, h, d * 1.3);
  if (kind === 1) for (let i = 0; i < n; i += 2) t.ring(x0 + (i + 1) * w, y0 + (y1 - y0) * 0.505, w * 0.82, d, c, h);
  if (kind === 2) for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) t.box(x0 + i * w, y0 + (y1 - y0) * (j ? 0.67 : 0), x0 + (i + 1) * w, y0 + (y1 - y0) * (j ? 1 : 0.34), c, h, (u, v) => (Math.abs(u - (i & 1 ? v : 1 - v)) < 0.09 ? { k: 0.9, h } : null));
  if (kind === 3) for (let j = 1; j < 6; j++) t.bar(x0, y0 + ((y1 - y0) * j) / 6, x1, y0 + ((y1 - y0) * j) / 6, c, h, d);
}
const ledge = (t: T, x0: number, x1: number, y: number, d = 0.42, th = 0.09) => t.box(x0, y, x1, y + th, null, d, (_u, v) => ({ k: v > 0.8 ? 1 : 0.86, h: d }));
/** A framed window in its reveal: panes across, frame colour, grill, curtain share. */
function win(t: T, x0: number, y0: number, x1: number, y1: number, o: { n: number; f: C; g?: 0 | 1 | 2 | 3; gc?: C; cur?: number; blind?: boolean; glass?: C; transom?: number; shade?: number; sill?: boolean }) {
  if (o.shade !== 0) ledge(t, x0 - 0.16, x1 + 0.16, y1 + 0.13, o.shade ?? 0.42);
  t.box(x0 - 0.05, y0 - 0.05, x1 + 0.05, y1 + 0.05, null, 0.015, () => ({ k: 0.98, h: 0.015 }));
  if (o.sill !== false) t.box(x0 - 0.08, y0 - 0.1, x1 + 0.08, y0 - 0.02, null, 0.07, () => ({ k: 0.96, h: 0.07 }));
  t.box(x0, y0, x1, y1, o.f, -0.1);
  const n = o.n, w = (x1 - x0) / n, e = 0.045, ty = o.transom ? y1 - o.transom : y1;
  for (let i = 0; i < n; i++) {
    glass(t, x0 + i * w + e, y0 + e, x0 + (i + 1) * w - e, ty - e, -0.13, { c: o.glass, curtain: o.cur && t.r() < 0.7 ? o.cur * (0.6 + t.r() * 0.6) : 0, blind: o.blind });
    if (o.transom) glass(t, x0 + i * w + e, ty, x0 + (i + 1) * w - e, y1 - e, -0.13, { c: o.glass });
  }
  if (o.g !== undefined) grill(t, x0, y0, x1, y1, o.gc ?? WHITE, -0.02, o.g);
}
function louvreLeaf(t: T, x0: number, y0: number, x1: number, y1: number, c: C, h: number, sq = 1) {
  t.box(x0, y0, x1, y1, c, h, (u, v) => { const e = Math.min(u * (x1 - x0), (1 - u) * (x1 - x0)) * sq; const m = Math.abs(v - 0.5) * (y1 - y0); if (e < 0.05 || v * (y1 - y0) < 0.06 || (1 - v) * (y1 - y0) < 0.06 || m < 0.03) return { k: 1.02, h: h + 0.02 }; const f = mod(v * (y1 - y0) * 17, 1); return { k: 0.6 + f * 0.42, h: h - 0.01 }; });
}
function plankDoor(t: T, x0: number, y0: number, x1: number, y1: number, c: C, h: number) {
  t.box(x0 - 0.06, y0, x1 + 0.06, y1 + 0.06, mixc(c, [20, 14, 10], 0.25), h + 0.02);
  t.box(x0, y0, x1, y1, c, h, (u, v) => { const px = Math.min(u, 1 - u) * (x1 - x0), a = Math.min(px - 0.1, (v - 0.05) * 2, (0.47 - v) * 2), b = Math.min(px - 0.1, (v - 0.53) * 2, (0.95 - v) * 2), q = Math.max(a, b); return { k: 0.93 + (fb(u, v, 30, 3, 3, 8) - 0.5) * 0.25 + (q > 0 ? (q < 0.03 ? -0.3 : 0.07) : 0), h: h + (q > 0.03 ? 0.01 : 0) }; });
  t.box(x1 - 0.1, y0 + (y1 - y0) * 0.45, x1 - 0.05, y0 + (y1 - y0) * 0.52, hex(0xc9a95e), h + 0.04);
}
function shutter(t: T, x0: number, y0: number, x1: number, y1: number, c: C, h: number, rust: number, s: number) {
  t.box(x0, y0, x1, y1, c, h, (u, v, x, y) => {
    const f = mod(y * 11.5, 1), r = Math.sin(f * Math.PI), n = fb(u, v, 9, 9, 5, s) + ss(0.25, 0, v) * 0.16, ru = ss(0.66 - rust, 0.74 - rust, n), d = fb(u, v, 3, 2, 3, s + 5);
    const cc = mixc(mixc(c, hex(0x8d8674), clamp(d - 0.35, 0, 0.4)), hex(0x7a4a30), ru * 0.45); return { c: cc, k: 0.66 + r * 0.36 - ss(0.12, 0, f) * 0.22 + (vn(x / M, y / M, 60, 9, s) - 0.5) * 0.12, h: h + r * 0.012 };
  });
}
/** Neat rows of goods, boxes or files on shelves. */
function shelves(t: T, x0: number, y0: number, x1: number, y1: number, rows: number, pal: C[], fill = 0.95, fine = 1) {
  t.box(x0, y0, x1, y1, hex(0x6a5640), 0, () => ({ k: 0.7 })); const rh = (y1 - y0) / rows;
  for (let r = 0; r < rows; r++) {
    let x = x0 + 0.02; while (x < x1 - 0.06) { const w = Math.min((0.05 + t.r() * 0.2) * fine + 0.012, x1 - x), h = rh * (0.45 + t.r() * 0.38), c = pal[(t.r() * pal.length) | 0], l = 0.8 + t.r() * 0.35; if (t.r() < fill) t.box(x, y0 + r * rh + 0.03, x + w - 0.008, y0 + r * rh + 0.03 + h, c, 0.02, (u, v) => ({ k: l * (Math.abs(v - 0.5) < 0.16 && u > 0.12 && u < 0.88 ? 1.18 : 0.92) })); x += w; }
    t.box(x0, y0 + r * rh, x1, y0 + r * rh + 0.03, hex(0xb99b72), 0.06);
  }
}
const STOCK = [0x9c5a44, 0xb59a5c, 0x54708a, 0xb9b3a2, 0x5f7d62, 0xa87448, 0x6d5470, 0xc2b48e, 0x7d8c92, 0x8a4038].map(hex);
const GOODS = [0xc8452f, 0xe0b13d, 0x3f77a6, 0xe8e2d2, 0x4d8a5c, 0xd77f3a, 0x8a4c86, 0xf0dca0].map(hex), PAPER = [0xe9e4d6, 0xdcd3bd, 0xf2efe6, 0xcfc3a8, 0xb8cbd6, 0xe7c7c0, 0xd8e0bb].map(hex);
const door = (t: T, x: number, c: C, h = -0.02) => plankDoor(t, x, 0.02, x + 0.85, 2.1, c, h);

/** Shutter box and side rails of a shop. */
const frame = (t: T, c: number) => { t.box(0.05, 2.62, 3.15, 3.0, hex(c), 0.12, (_u, v) => ({ k: 0.75 + 0.4 * Math.sin(v * Math.PI) })); t.box(0.03, 0, 0.13, 2.7, hex(c), 0.05, () => ({ k: 0.8, h: 0.05 })); t.box(3.07, 0, 3.17, 2.7, hex(c), 0.05, () => ({ k: 0.8, h: 0.05 })); };
/** Strips of small packets hanging from the lintel. */
const packets = (t: T, x0: number, n: number) => { for (let i = 0; i < n; i++) { const x = x0 + t.r() * (2.8 - x0), l = 0.18 + t.r() * 0.35, c = GOODS[(t.r() * GOODS.length) | 0]; t.box(x, 2.6 - l, x + 0.1 + t.r() * 0.08, 2.6, c, 0.02, (_u, v) => ({ k: mod(v * 5, 1) < 0.15 ? 0.6 : 1 })); } };
/** Old printed bills, half torn off. */
function bills(t: T, n: number, x0: number, x1: number) {
  const pal = [0xd9d2bd, 0xcdbf9f, 0xc3cbc6, 0xcfae9c, 0xc9c386].map(hex); for (let q = 0; q < n; q++) { const x = x0 + t.r() * (x1 - x0), y = 0.75 + t.r() * 1.2, w = 0.24 + t.r() * 0.16, c = pal[(t.r() * pal.length) | 0], s = q * 7 + t.seed, ink = [0x8a3a30, 0x35506c, 0x3b3a38][q % 3]; t.box(x, y, x + w, y + w * 1.4, c, 0.004, (u, v) => { const e = Math.min(u, 1 - u, v, 1 - v); if (e < 0.16 * fb(u, v, 5, 5, 3, s) + (fb(u, v, 3, 3, 3, s + 3) > 0.62 ? 1 : -0.04)) return null; return { c: v > 0.72 && v < 0.88 && u > 0.1 && u < 0.9 ? hex(ink) : mod(v * 11, 1) < 0.35 && v < 0.64 && u > 0.12 && u < 0.75 + h2(Math.floor(v * 11), q, 2) * 0.2 ? mixc(c, hex(ink), 0.45) : c, k: 0.78 + fb(u, v, 6, 6, 3, s) * 0.2 }; }); }
}
const tube = (t: T, x0: number, x1: number, y: number) => t.box(x0, y, x1, y + 0.05, [255, 255, 250], 0.05);
const F: Record<string, (t: T) => void> = {
  // ------------------------------------------------------------------ upper floors
  win2: (t) => win(t, 0.85, 0.9, 2.35, 2.25, { n: 2, f: WHITE, g: 0, gc: hex(0xcfd0c6), cur: 0.8 }),
  win3: (t) => win(t, 0.62, 0.9, 2.58, 2.3, { n: 3, f: ALU, g: 2, gc: hex(0x5a4a40), cur: 0.4, glass: hex(0x37474c) }),
  shut: (t) => {
    win(t, 1.0, 0.85, 2.2, 2.25, { n: 2, f: GRN, g: 0, gc: hex(0x4b5f54), cur: 0.5 }); louvreLeaf(t, 0.52, 0.86, 1.0, 2.24, GRN, 0.05); louvreLeaf(t, 1.62, 0.86, 2.2, 2.24, GRN, -0.02);
  },
  bath: (t) => {
    win(t, 0.75, 1.75, 1.35, 2.3, { n: 1, f: ALU, g: 3, gc: ALU, shade: 0.25 });
    t.bar(2.35, 0, 2.35, 3.2, hex(0xb9b4a6), 0.1, 0.11); t.bar(2.62, 0, 2.62, 3.2, hex(0x8f9290), 0.07, 0.06); for (const y of [0.5, 2.1]) t.box(2.27, y, 2.43, y + 0.09, hex(0xa29c8c), 0.12); t.bar(1.35, 1.2, 2.35, 1.2, hex(0xb9b4a6), 0.08, 0.07);
  },
  bdoor: (t) => {
    t.box(0, 0, M, M, null, 0, (_u, v) => ({ k: 0.94 - ss(0.75, 1, v) * 0.22 })); plankDoor(t, 0.55, 0.05, 1.38, 2.1, hex(0x7b5638), -0.03); win(t, 1.75, 0.95, 2.85, 2.1, { n: 2, f: WHITE, g: 0, gc: hex(0xc9c9c0), cur: 0.9, shade: 0 });
    t.box(1.45, 2.35, 1.6, 2.5, [255, 240, 200], 0.08); t.bar(0, 0.12, M, 0.12, hex(0x5d5a55), 0.01, 0.05);
  },
  loggia: (t) => { t.box(0.12, 2.72, 3.08, 2.82, null, 0.08); t.hole(0.2, 0.12, 3.0, 2.72, -0.4); t.box(0.12, 0, 3.08, 0.14, null, 0.08); grill(t, 0.2, 0.14, 3.0, 2.72, hex(0x5c4a3e), 0.0, 1, 0.14, 0.02); for (const y of [1.0]) t.bar(0.2, y, 3.0, y, hex(0x5c4a3e), 0.03, 0.05); },
  logwall: (t) => { t.box(0.1, 0, 3.1, 1.0, null, 0.06, (u, v) => ({ k: v > 0.9 ? 1 : Math.abs(mod(u * 6, 1) - 0.5) < 0.4 && v > 0.2 && v < 0.8 ? 0.93 : 0.99, h: 0.06 })); t.hole(0.18, 1.0, 3.02, 2.7, -0.4); t.box(0.1, 2.7, 3.1, 2.8, null, 0.08); t.bar(0.18, 1.08, 3.02, 1.08, hex(0x8d8f8c), 0.05, 0.045); },
  cage: (t) => {
    win(t, 0.75, 0.95, 2.45, 2.25, { n: 2, f: WHITE, cur: 0.6 }); t.box(0.66, 0.72, 2.54, 0.8, hex(0x6e6a62), 0.4);
    for (let i = 0; i < 4; i++) { const x = 0.85 + i * 0.42; t.box(x, 0.8, x + 0.2, 0.98, hex(0xa65a3c), 0.36); t.box(x - 0.09, 0.96, x + 0.29, 1.32, hex(0x4e7038), 0.36, (u, v) => (fb(u, v, 6, 6, 3, 40 + i) > 0.38 + Math.hypot(u - 0.5, v - 0.4) * 0.5 ? { k: 0.6 + fb(u, v, 9, 9, 2, 50 + i) * 0.8, h: 0.36 } : null)); }
    grill(t, 0.68, 0.76, 2.52, 2.32, hex(0xb7b3a4), 0.42, 3, 0.15, 0.018);
  },
  ribbon: (t) => { t.box(0, 0.98, M, 1.06, null, 0.1); t.box(0, 2.52, M, 2.62, null, 0.3); t.box(0, 1.06, M, 2.52, ALU, -0.08); for (let i = 0; i < 4; i++) { glass(t, i * 0.8 + 0.03, 1.1, i * 0.8 + 0.77, 2.02, -0.12, { c: hex(0x33464b), blind: i === 1, curtain: i === 3 ? 0.5 : 0 }); glass(t, i * 0.8 + 0.03, 2.07, i * 0.8 + 0.77, 2.48, -0.12, { c: hex(0x33464b) }); } },
  curtb: (t) => {
    t.box(0, 0, M, M, hex(0x8fa3ab), 0.03); for (let i = 0; i < 4; i++) { const x = i * 0.8; glass(t, x + 0.02, 0.02, x + 0.78, 0.86, 0, { c: hex(0x24506a) }); glass(t, x + 0.02, 0.9, x + 0.78, 2.3, 0, { c: hex(0x2c6483), blind: i === 2 }); glass(t, x + 0.02, 2.34, x + 0.78, 3.18, 0, { c: hex(0x285a77) }); }
  },
  curtg: (t) => {
    t.box(0, 0, M, M, hex(0x71807c), 0.02); for (let i = 0; i < 3; i++) { const x = i * (M / 3); glass(t, x + 0.03, 0.03, x + M / 3 - 0.03, 1.0, 0, { c: hex(0x2f4a46) }); glass(t, x + 0.03, 1.04, x + M / 3 - 0.03, 3.17, 0, { c: hex(0x35605a) }); }
    for (let i = 0; i <= 3; i++) t.box(i * (M / 3) - 0.035, 0, i * (M / 3) + 0.035, M, hex(0xc3c8c4), 0.12);
  },
  egg: (t) => { t.hole(0.2, 0.42, 3.0, 2.95, -0.6); t.box(1.55, 0.42, 1.65, 2.95, null, -0.02, () => ({ k: 0.94, h: -0.02 })); t.box(0.2, 1.42, 3.0, 1.5, null, -0.02, () => ({ k: 0.9, h: -0.02 })); t.box(0, 0.3, M, 0.42, null, 0.05); },
  fins: (t) => { t.box(0, 0.5, M, 2.95, hex(0x3b4243), -0.3); for (let i = 0; i < 4; i++) glass(t, i * 0.8 + 0.1, 0.95, i * 0.8 + 0.72, 2.8, -0.35, { c: hex(0x3c4a4c), blind: i === 2 }); for (let i = 0; i <= 8; i++) t.box(i * 0.4 - 0.055, 0.35, i * 0.4 + 0.055, 3.02, null, 0.1, (u) => ({ k: 0.8 + u * 0.2, h: 0.1 })); t.box(0, 0.35, M, 0.5, null, 0.08); },
  offwin: (t) => win(t, 0.42, 0.95, 2.78, 2.45, { n: 4, f: hex(0x6b6f6c), glass: hex(0x3f4c4d), transom: 0.42, shade: 0.5, cur: 0.3 }),
  offac: (t) => { // the same with a unit set into the pane, and a stained cloth of a curtain
    win(t, 0.42, 0.95, 2.78, 2.45, { n: 4, f: hex(0x6b6f6c), glass: hex(0x3f4c4d), transom: 0.42, shade: 0.5, cur: 0.7 }); t.box(1.06, 2.05, 1.56, 2.42, hex(0xb9b5a6), 0.16, (u, v) => ({ k: Math.hypot(u - 0.5, (v - 0.5) * 0.8) < 0.34 ? 0.45 + 0.25 * Math.abs(Math.sin(Math.atan2(v - 0.5, u - 0.5) * 2)) : 0.95, h: 0.16 }));
  },
  jali: (t) => { t.box(0.4, 0.2, 2.8, 3.0, null, 0.03); for (let j = 0; j < 9; j++) for (let i = 0; i < 8; i++) { const x = 0.5 + i * 0.2775, y = 0.3 + j * 0.29; t.box(x, y, x + 0.2, y + 0.21, hex(0x34332f), -0.14, (u, v) => (Math.abs(u - 0.5) + Math.abs(v - 0.5) > 0.62 ? null : { k: 0.9 })); } },
  veranda: (t) => {
    t.hole(0.17, 0.3, 3.03, 2.62, -0.5); t.box(0, 0, M, 0.3, null, 0.05); t.box(0, 2.62, M, 2.75, null, 0.06); t.box(0, 0, 0.17, M, null, 0.05); t.box(3.03, 0, M, M, null, 0.05);
    t.box(0.17, 1.08, 3.03, 1.2, null, 0.04); for (let i = 0; i < 13; i++) { const x = 0.27 + i * 0.215; t.box(x, 0.3, x + 0.1, 1.08, null, 0, (u, v) => ({ k: 0.75 + 0.25 * Math.sin(u * Math.PI) - (Math.abs(v - 0.5) > 0.42 ? 0 : 0.05), h: 0 })); }
  },
  louvre: (t) => { ledge(t, 0.62, 2.58, 2.62, 0.6, 0.1); t.box(0.7, 0.7, 0.78, 2.62, null, 0.3); t.box(2.42, 0.7, 2.5, 2.62, null, 0.3); win(t, 0.9, 0.78, 2.3, 2.5, { n: 2, f: hex(0x5a4030), g: 0, gc: hex(0x5b5f58), shade: 0, transom: 0.4 }); louvreLeaf(t, 0.92, 0.8, 1.58, 2.08, hex(0x59705c), -0.04); louvreLeaf(t, 1.62, 0.8, 1.86, 2.08, hex(0x59705c), -0.03, 0.4); },
  glassv: (t) => { t.box(0.85, 0, 2.35, M, ALU, -0.03); for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) glass(t, 0.89 + i * 0.73, j * 0.8 + 0.03, 1.58 + i * 0.73, j * 0.8 + 0.77, -0.07, { c: j % 2 ? hex(0x35565f) : hex(0x3c616b) }); },
  constr: (t) => {
    t.box(0, 0, M, M, hex(0x9d968a), 0, (u, v) => ({ k: 0.9 + (fb(u, v, 8, 8, 4, 9) - 0.5) * 0.3 })); t.hole(0.19, 0.2, 3.01, 2.85, -0.4); for (let i = 0; i < 4; i++) { const x = 0.5 + i * 0.65 + t.r() * 0.2; t.bar(x, 0.2, x, 2.85, hex(0xa38a55), -0.05, 0.075); } t.bar(0.19, 1.05, 3.01, 1.05, hex(0xa38a55), -0.02, 0.06);
    t.box(0.19, 0.2, 1.7, 1.0, hex(0x9a5a43), -0.05, (_u, _v, x, y) => { const r = Math.floor(y / 0.082), e = Math.min(mod(y / 0.082, 1), 1 - mod(y / 0.082, 1)), fx = mod(x / 0.25 + (r % 2) * 0.5, 1); return x > 1.7 - ((r * 7) % 5) * 0.06 ? null : { k: e < 0.12 || fx < 0.05 ? 1.25 : 0.82 + h2(Math.floor(x / 0.25 + (r % 2) * 0.5), r, 3) * 0.3, h: -0.05 }; });
  },
  winraw: (t) => { t.box(0.85, 2.2, 2.35, 2.42, hex(0xa09a8d), 0.02); win(t, 1.0, 1.0, 2.2, 2.2, { n: 2, f: hex(0x7a7468), g: 0, gc: hex(0x6b5a4c), shade: 0, sill: false }); },
  poster: (t) => {
    win(t, 0.25, 0.7, 2.95, 2.5, { n: 4, f: ALU, glass: hex(0x3a494c), shade: 0.3, blind: true }); const pal = [0xb93a2b, 0x2a5c8c, 0xe0b23c, 0x2f7a55, 0xd9d2c0, 0x7d3a6d].map(hex);
    for (const [x, y, w, h] of [[0.3, 0.74, 0.6, 0.62], [0.97, 0.74, 0.6, 0.85], [2.32, 0.74, 0.58, 1.1], [1.65, 0.74, 0.58, 0.4]]) { const c = pal[(t.r() * pal.length) | 0], b = pal[(t.r() * pal.length) | 0]; t.box(x, y, x + w, y + h, c, -0.09, (u, v) => ({ c: v > 0.72 ? b : mod(v * 7, 1) < 0.4 && u > 0.12 && u < 0.86 && v < 0.6 ? mixc(c, [245, 240, 225], 0.75) : c, k: 0.9 })); }
  },
  show: (t) => { // clad front of a shopping floor: sheet metal, three wide panes, a dark spandrel
    t.box(0, 0, M, M, hex(0xaeb4b5), 0.04, (u, v) => ({ k: 0.93 - (Math.min(mod(u * 2, 1), 1 - mod(u * 2, 1)) < 0.01 ? 0.3 : 0) + v * 0.05 })); for (let i = 0; i < 3; i++) glass(t, 0.08 + i * 1.03, 0.75, 1.05 + i * 1.03, 2.75, -0.02, { c: hex(0x31525c), curtain: i === 0 ? 0.4 : 0, blind: i === 2 }); t.box(0, 0.62, M, 0.72, hex(0x84898a), 0.08);
  },
  // ------------------------------------------------------------------ rooms and back walls seen through holes
  ioff: (t) => { t.box(0, 0, M, M, hex(0xb3ada0), 0); t.box(0, 0.75, M, 2.7, hex(0x6d7472), 0); for (let i = 0; i < 4; i++) glass(t, i * 0.8 + 0.04, 0.8, i * 0.8 + 0.76, 2.65, -0.03, { c: hex(0x44565a), blind: i % 2 === 0, curtain: i === 3 ? 0.5 : 0 }); },
  icorr: (t) => { t.box(0, 0, M, M, hex(0xd9d3c2), 0, (_u, v) => ({ k: v < 0.36 ? 0.78 : 1, c: v < 0.36 ? hex(0x9c6a55) : hex(0xdcd6c4) })); door(t, 0.4, hex(0x6b4a34)); win(t, 1.75, 1.0, 2.85, 2.2, { n: 2, f: hex(0x5e4634), g: 0, gc: hex(0x77736a), shade: 0 }); t.box(0.55, 2.2, 1.1, 2.36, hex(0x23425a), 0.02); },
  iroom: (t) => { t.box(0, 0, M, M, hex(0x8f8a7c), 0); door(t, 1.9, hex(0x5f4532)); t.box(0.4, 0.3, 1.4, 1.5, hex(0x6a5d4c), 0.05); tube(t, 0.5, 1.7, 2.5); },
  ishopa: (t) => { t.box(0, 0, M, M, hex(0xa9a28f), 0); shelves(t, 0.05, 0.1, 3.15, 2.7, 9, STOCK, 0.97, 0.45); tube(t, 0.7, 2.4, 2.82); },
  ishopb: (t) => { t.box(0, 0, M, M, hex(0xbfb7a3), 0); shelves(t, 0.05, 0.6, 1.9, 2.7, 6, PAPER); t.box(2.05, 0, 3.1, 1.35, hex(0x5b6a70), 0.2, (u, v) => ({ k: v > 0.7 ? 1.4 : 0.9 + (mod(u * 3, 1) < 0.1 ? -0.3 : 0) })); t.box(2.15, 1.35, 3.0, 1.75, hex(0xece7da), 0.2); tube(t, 0.4, 1.9, 2.85); tube(t, 2.2, 3.0, 2.5); },
  ishopc: (t) => { // small office: desk, files, framed licences, a calendar, a round clock
    t.box(0, 0, M, M, hex(0xc6c4b6), 0, (_u, v) => ({ k: 0.9 + v * 0.1 })); t.box(0, 0, M, 0.95, hex(0x8b9a94), 0, () => ({ k: 0.9 })); shelves(t, 2.1, 0.95, 3.1, 2.5, 4, PAPER.concat(hex(0x4a5c6c), hex(0x7a4038)), 0.95, 0.4);
    for (const [x, y, w, h] of [[0.3, 1.75, 0.36, 0.48], [0.78, 1.8, 0.46, 0.34]]) { t.box(x - 0.03, y - 0.03, x + w + 0.03, y + h + 0.03, hex(0x57432e), 0.03); t.box(x, y, x + w, y + h, hex(0xe6e0cd), 0.03, (u, v) => ({ k: mod(v * 8, 1) < 0.3 && u > 0.15 && u < 0.85 ? 0.8 : 1 })); }
    t.box(1.42, 1.5, 1.82, 2.15, hex(0xe9e6da), 0.02, (u, v) => ({ c: v > 0.55 ? hex(0x5b8a86) : hex(0xe9e6da), k: v < 0.5 && mod(u * 7, 1) < 0.35 && mod(v * 10, 1) < 0.5 ? 0.6 : 1 })); t.box(1.42, 2.3, 1.78, 2.66, hex(0xf1efe6), 0.03, (u, v) => (Math.hypot(u - 0.5, v - 0.5) > 0.5 ? null : { k: Math.hypot(u - 0.5, v - 0.5) > 0.42 ? 0.35 : 1 }));
    t.box(0.35, 0, 1.95, 0.85, hex(0x6d4c33), 0.3); t.box(0.3, 0.85, 2.0, 0.92, hex(0x93714d), 0.34); t.box(0.95, 0.92, 1.42, 1.28, hex(0x26292c), 0.3); tube(t, 0.5, 2.0, 2.78);
  },
  ishopd: (t) => { // eating house: tiled dado, tables with steel jugs, a price board
    t.box(0, 0, M, M, hex(0xd9d4c4), 0, (u, v) => ({ k: 0.9 + v * 0.1 })); t.box(0, 0, M, 1.45, hex(0xdfe5e2), 0.01, (u, v) => ({ k: Math.min(mod(u * 14, 1), mod(v * 6, 1)) < 0.05 ? 0.72 : 0.95 })); t.box(0, 1.45, M, 1.53, hex(0xa8433a), 0.02);
    t.box(0.3, 1.75, 1.5, 2.45, hex(0x24383b), 0.03, (u, v) => ({ k: 1, c: mod(v * 6, 1) < 0.4 && u > 0.08 && u < 0.6 + 0.3 * h2(Math.floor(v * 6), 3, 1) ? hex(0xe9e4d0) : hex(0x24383b) })); t.box(1.9, 1.7, 2.35, 2.35, hex(0xc99b3d), 0.03, (u, v) => ({ k: 0.8 + 0.4 * fb(u, v, 4, 4, 2, 9) }));
    for (const x of [0.15, 1.7]) { t.box(x, 0.66, x + 1.3, 0.74, hex(0xb98a55), 0.3); t.box(x + 0.1, 0, x + 0.17, 0.66, hex(0x5a4634), 0.2); t.box(x + 1.1, 0, x + 1.17, 0.66, hex(0x5a4634), 0.2); for (let i = 0; i < 3; i++) t.box(x + 0.18 + i * 0.36, 0.74, x + 0.3 + i * 0.36, 0.95 - (i & 1) * 0.08, hex(0xd3d6d6), 0.3, (u) => ({ k: 0.7 + 0.5 * Math.sin(u * Math.PI) })); } tube(t, 0.6, 1.9, 2.72); tube(t, 2.2, 3.0, 2.72);
  },
  ishope: (t) => { // books to the ceiling, spines out
    t.box(0, 0, M, M, hex(0x5c4936), 0); const pal = [0x9b2d2a, 0x27506f, 0x2f6b4a, 0xd9b04a, 0xe5dfcc, 0x4a3a63, 0xb8602f, 0x1f2d3a, 0xc9c1a8].map(hex); for (let r = 0; r < 8; r++) { let x = 0.04; const y = 0.08 + r * 0.335; while (x < 3.12) { const w = 0.035 + t.r() * 0.05, h = 0.2 + t.r() * 0.09, c = pal[(t.r() * pal.length) | 0]; t.box(x, y, x + w, y + h, c, 0.02, (u, v) => ({ k: 0.75 + 0.35 * Math.sin(u * Math.PI) + (v > 0.7 && v < 0.8 ? 0.4 : 0) })); x += w + 0.003; } t.box(0, y - 0.03, M, y, hex(0x9a7b55), 0.05); } tube(t, 0.7, 2.4, 2.8);
  },
  ibare: (t) => { t.box(0, 0, M, M, hex(0x8b857a), 0, (u, v) => ({ k: 0.75 + fb(u, v, 5, 5, 4, 3) * 0.4 })); t.box(0.3, 0, 1.6, 2.2, hex(0x8e5642), 0.02, (_u, _v, _x, y) => ({ k: mod(y / 0.082, 1) < 0.14 ? 1.15 : 0.85 })); t.box(2.2, 0, 2.55, M, hex(0x9c968a), 0.1); },
  // ------------------------------------------------------------------ things
  ac: (t) => { // 0.85 x 0.6 m outdoor unit, stretched over the tile
    t.box(0, 0, M, M, hex(0xd3cfc0), 0.05); t.box(0.12, 0.2, 3.08, 3.0, hex(0xc9c5b6), 0.03, (u, v) => ({ k: 0.98 - (Math.min(u, 1 - u, v, 1 - v) < 0.015 ? 0.3 : 0) }));
    t.box(0.3, 0.35, 2.2, 2.85, hex(0x4a4a46), -0.1, (u, v) => { const r = Math.hypot(u - 0.5, v - 0.5) * 2, a = Math.atan2(v - 0.5, u - 0.5); if (r > 0.96) return null; return { c: r < 0.2 ? hex(0x8b887c) : hex(0x4a4a46), k: mod(r * 5, 1) < 0.16 ? 1.9 : 0.75 + 0.5 * ss(0.2, 0.9, Math.abs(Math.sin(a * 1.5 + 0.6))) }; });
    for (let i = 0; i < 9; i++) t.box(2.4, 0.5 + i * 0.27, 2.95, 0.62 + i * 0.27, hex(0x9c988a), 0.0);
  },
  // ------------------------------------------------------------------ cut-outs: mask is coverage
  cbars: (t) => { const c = hex(0x6a5548); for (let i = 0; i < 16; i++) { t.bar(0.1 + i * 0.2, 0, 0.1 + i * 0.2, M, c, 0, 0.05); if (i % 2) t.ring(i * 0.2, 1.65, 0.1, 0.04, c, 0); } t.box(0, 2.98, M, M, c, 0.02, () => ({ k: 1.15 })); t.box(0, 0.04, M, 0.24, c, 0.02); t.box(0, 2.2, M, 2.3, c, 0.01); t.box(0, 1.0, M, 1.1, c, 0.01); }, // 3.2 m wide by 1 m high rail
  cgrill: (t) => { const c = hex(0x77695c); for (let i = 0; i < 16; i++) t.bar(0.1 + i * 0.2, 0, 0.1 + i * 0.2, M, c, 0, 0.036); for (const y of [0.03, 0.95, 1.05, 1.75, 2.45, 3.16]) t.bar(0, y, M, y, c, 0, 0.05); for (let i = 0; i < 8; i++) { t.ring(0.2 + i * 0.4, 2.1, 0.17, 0.034, c, 0); t.box(0.1 + i * 0.4, 1.05, 0.3 + i * 0.4, 1.75, c, 0, (u, v) => (Math.abs(u - v) < 0.1 || Math.abs(u - 1 + v) < 0.1 ? { k: 0.9 } : null)); } },
  cwash: (t) => { // a line of washing, 3.2 m by 1.2 m
    t.box(0, 3.02, M, 3.1, hex(0x4a4a48), 0); const pal = [0xb8473a, 0xdfd8c8, 0x3d6c96, 0xd9a441, 0x5d8a66, 0x8d4f7e, 0xe6e2da, 0x4b5560, 0xc77a8a].map(hex); let x = 0.05;
    while (x < 3.0) { const w = Math.min(0.28 + t.r() * 0.45, M - x), l = 1.3 + t.r() * 1.5, c = pal[(t.r() * pal.length) | 0], k = (t.r() * 3) | 0, s = (t.r() * 99) | 0; t.box(x, 3.05 - l, x + w, 3.06, c, 0, (u, v) => { if (k === 0 && v > 0.62 && v < 0.9 && false) return null; if (k === 1 && v < 0.55 && (u < 0.16 || u > 0.84)) return null; if (k === 2 && Math.abs(u - 0.5) < 0.05 + (0.45 - v) * 0.12 && v < 0.45) return null; if (v < 0.03 + 0.03 * Math.sin(u * 9 + s)) return null; return { k: 0.82 + 0.2 * Math.sin(u * 14 + fb(u, v, 3, 2, 2, s) * 5) + (k === 0 && mod(v * 6, 1) < 0.2 ? 0.2 : 0) }; }); x += w + 0.04 + t.r() * 0.14; }
  },
  cwire: (t) => { // bundled cables, 3.2 m by 0.9 m, tiles sideways
    const pal = [0x23211f, 0x2d2a27, 0x1b1b1d, 0x3b3631].map(hex); for (let q = 0; q < 22; q++) { const c = pal[q % 4], y0 = 1.35 + t.r() * 1.3, a = (t.r() - 0.3) * 0.55, ph = Math.floor(t.r() * 3) + 1, d = 0.05 + t.r() * 0.05; t.box(0, 0, M, M, c, 0, (u, v) => { const y = y0 - Math.sin(u * Math.PI) * a * 1.6 + Math.sin(u * Math.PI * 2 * ph) * 0.07; return Math.abs(v * M - y) < d / 2 ? { k: 0.85 + (v * M - y) * 6 } : null; }); }
    for (const [x, y, r] of [[1.0, 1.35, 0.42], [1.25, 1.2, 0.5], [2.4, 1.5, 0.36]]) for (let q = 0; q < 3; q++) t.ring(x + q * 0.05, y - q * 0.07, r - q * 0.04, 0.06, pal[q], 0);
  },
  cplant: (t) => { t.box(0, 0, M, M, hex(0x55763c), 0, (u, v) => { const n = fb(u, v, 7, 7, 4, 91), e = Math.abs(u - 0.5) * 1.1 + Math.max(0, v - 0.55) * 1.2; return v < 0.02 || n < 0.36 + e * 0.42 ? null : { c: mixc(hex(0x3c5a2c), hex(0x86a050), fb(u, v, 14, 14, 3, 33)), k: 0.65 + v * 0.55 }; }); for (let q = 0; q < 9; q++) { const x = 0.5 + t.r() * 2.2, y = 0.8 + t.r() * 1.6; t.box(x - 0.09, y - 0.09, x + 0.09, y + 0.09, hex(q % 2 ? 0xc7396a : 0xe8b23c), 0, (u, v) => (Math.hypot(u - 0.5, v - 0.5) < 0.5 ? {} : null)); } },
  clat: (t) => { const c = hex(0xb9b4ac), red = hex(0xb5503f), f = (y: number): C => (Math.floor(y / 1.6) % 2 ? red : c); for (const x of [0.12, 3.08]) t.box(x - 0.12, 0, x + 0.12, M, c, 0, (_u, _v, _x, y) => ({ c: f(y) })); for (let j = 0; j < 2; j++) { t.box(0, j * 1.6, M, j * 1.6 + 0.16, c, 0, (_u, _v, _x, y) => ({ c: f(y) })); t.box(0.1, j * 1.6, 3.1, j * 1.6 + 1.6, c, 0, (u, v, _x, y) => (Math.abs(u - v) < 0.045 || Math.abs(u - 1 + v) < 0.045 ? { c: f(y), k: 0.9 } : null)); } },
  crebar: (t) => { for (let i = 0; i < 9; i++) { const x = 0.35 + i * 0.31, b = (t.r() - 0.5) * 0.5, l = 2.3 + t.r() * 0.85; t.box(0, 0, M, l, hex(0x6a4433), 0, (_u, _v, px, y) => (Math.abs(px - x - b * (y / M) ** 2) < 0.045 ? { k: 0.8 + h2(i, (y * 30) | 0, 4) * 0.35 } : null)); } for (const y of [0.5, 1.2]) t.box(0.3, y, 2.9, y + 0.06, hex(0x6a4433), 0); },
  // ------------------------------------------------------------------ ground floors
  shgrey: (t) => { t.box(0.05, 2.62, 3.15, 3.0, hex(0x7f8180), 0.12, (_u, v) => ({ k: 0.75 + 0.4 * Math.sin(v * Math.PI) })); shutter(t, 0.12, 0.08, 3.08, 2.62, hex(0x9da19f), 0, -0.05, 3); t.box(0.05, 0, 0.14, 2.7, hex(0x5d605f), 0.05); t.box(3.06, 0, 3.15, 2.7, hex(0x5d605f), 0.05); t.box(0.12, 0.05, 3.08, 0.17, hex(0x595b59), 0.03); for (const x of [0.5, 2.6]) t.box(x, 0.1, x + 0.12, 0.26, hex(0xb08d3e), 0.07); },
  shblue: (t) => { t.box(0.05, 2.62, 3.15, 3.0, hex(0x486779), 0.12, (_u, v) => ({ k: 0.75 + 0.4 * Math.sin(v * Math.PI) })); shutter(t, 0.12, 0.08, 1.56, 2.62, hex(0x4e7f98), 0, -0.03, 13); shutter(t, 1.64, 0.08, 3.08, 2.62, hex(0x5a8a74), 0, -0.06, 23); for (const x of [0.05, 1.55, 3.06]) t.box(x, 0, x + 0.1, 2.7, hex(0x4b5354), 0.05); t.box(0.12, 0.05, 3.08, 0.16, hex(0x4c4f4d), 0.03); },
  shhalf: (t) => { t.hole(0.12, 0.95, 3.08, 1.9); shutter(t, 0.12, 1.75, 3.08, 2.62, hex(0xa3a59f), 0, -0.02, 33); t.box(0.12, 1.7, 3.08, 1.78, hex(0x5a5c59), 0.03); t.box(0.05, 2.62, 3.15, 3.0, hex(0x83857f), 0.12, (_u, v) => ({ k: 0.75 + 0.4 * Math.sin(v * Math.PI) })); t.box(0.05, 0, 0.14, 2.7, hex(0x5d605f), 0.05); t.box(3.06, 0, 3.15, 2.7, hex(0x5d605f), 0.05); t.box(0.14, 0, 3.06, 0.95, hex(0x8c6a49), 0.03, (u, v) => ({ k: v > 0.92 ? 1.35 : 0.85 + (fb(u, v, 40, 3, 3, 5) - 0.5) * 0.3 - (Math.min(mod(u * 4, 1), 1 - mod(u * 4, 1)) < 0.02 ? 0.3 : 0) })); },
  shopen: (t) => { // counter with goods, everything else open
    t.hole(0.1, 0.95, 3.1, 2.62); t.box(0.05, 2.62, 3.15, 3.0, hex(0x777a78), 0.12, (_u, v) => ({ k: 0.75 + 0.4 * Math.sin(v * Math.PI) })); t.box(0.03, 0, 0.12, 2.7, hex(0x6a6d6b), 0.05); t.box(3.08, 0, 3.17, 2.7, hex(0x6a6d6b), 0.05);
    t.box(0.12, 0, 3.08, 0.3, hex(0x7a5a3e), 0.02); t.box(0.12, 0.3, 3.08, 0.93, hex(0x59696c), 0, (u, v) => ({ k: 0.8 + v * 0.4 + (Math.abs(mod(u * 3, 1) - 0.5) > 0.48 ? 0.8 : 0) })); for (let i = 0; i < 26; i++) { const x = 0.16 + t.r() * 2.8, y = t.r() < 0.5 ? 0.33 : 0.62; t.box(x, y, x + 0.06 + t.r() * 0.12, y + 0.1 + t.r() * 0.13, STOCK[(t.r() * STOCK.length) | 0], 0, () => ({ k: 0.7 })); } t.box(0.1, 0.92, 3.1, 0.98, hex(0xc9cfcd), 0.04);
    shutter(t, 0.12, 2.32, 3.08, 2.62, hex(0x9a9c97), 0, 0, 63); t.box(0.12, 2.27, 3.08, 2.34, hex(0x5a5c59), 0.03); for (let i = 0; i < 6; i++) { const x = 0.3 + (i < 4 ? i * 0.21 : 1.3 + i * 0.2), c = STOCK[(t.r() * STOCK.length) | 0]; t.box(x, 0.98, x + 0.17, 1.22, c, 0.03, (u, v) => ({ c: v > 0.84 ? hex(0x8f3a32) : mixc(c, hex(0xd8dcd6), 0.35), k: 0.65 + 0.45 * Math.sin(u * Math.PI) })); }
  },
  gate: (t) => { // collapsible steel gate at the foot of the stairs
    t.hole(0.75, 0.05, 2.45, 2.5); t.box(0.62, 0, 0.75, 2.62, null, 0.06); t.box(2.45, 0, 2.58, 2.62, null, 0.06); t.box(0.62, 2.5, 2.58, 2.66, null, 0.08); const c = hex(0x6b5f55); for (let i = 0; i < 12; i++) t.bar(0.8 + i * 0.145, 0.05, 0.8 + i * 0.145, 2.5, c, 0, 0.028); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) t.box(0.8 + i * 0.265, 0.15 + j * 0.6, 1.065 + i * 0.265, 0.62 + j * 0.6, c, 0, (u, v) => (Math.abs(u - v) < 0.05 || Math.abs(u - 1 + v) < 0.05 ? { k: 0.95 } : null));
    t.box(0.12, 1.3, 0.48, 1.85, hex(0x8c8f8a), 0.12); t.box(0.17, 1.55, 0.3, 1.75, hex(0x2c3338), 0.13); t.box(0.32, 1.4, 0.44, 1.75, hex(0xd8d3c2), 0.13); t.bar(0.3, 1.85, 0.3, 3.2, hex(0x3c3a37), 0.04, 0.035); t.box(2.72, 1.6, 3.05, 1.85, hex(0xdfe3e0), 0.03);
  },
  gwall: (t) => { t.box(0, 0, M, 0.28, null, 0.03, (u, v) => ({ k: 0.72 + v * 0.1 + (fb(u, v, 9, 3, 3, 88) - 0.5) * 0.3, h: 0.03 })); },
  gbill: (t) => { bills(t, 13, 0.05, 2.75); t.box(0, 0, M, 0.28, null, 0.03, (u, v) => ({ k: 0.72 + v * 0.1 + (fb(u, v, 9, 3, 3, 88) - 0.5) * 0.3, h: 0.03 })); },
  shgrill: (t) => { // shutter up, folding iron gate pulled across: you look in but cannot go in
    frame(t, 0x6f7472); t.hole(0.14, 0.08, 3.06, 2.62); t.box(0.14, 0, 3.06, 0.1, hex(0x8a857a), 0.04); const c = hex(0x5f625f), n = 22, w = 2.92 / n; for (let i = 0; i <= n; i++) t.bar(0.14 + i * w, 0.08, 0.14 + i * w, 2.62, c, 0, 0.026);
    for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const y = 0.28 + j * 0.82; t.box(0.14 + i * w, y, 0.14 + (i + 1) * w, y + 0.5, c, 0, (u, v) => (Math.abs(u - v) < 0.1 || Math.abs(u - 1 + v) < 0.1 ? { k: 0.9 } : null)); } t.bar(0.14, 1.3, 3.06, 1.3, c, 0.01, 0.05); t.box(1.52, 1.2, 1.68, 1.4, hex(0xb08d3e), 0.04);
  },
  shpaper: (t) => { // reams and cartons piled across the front, shutter half way
    frame(t, 0x82857f); t.hole(0.12, 1.0, 3.08, 2.2); shutter(t, 0.12, 2.12, 3.08, 2.62, hex(0x98a09c), 0, 0, 43); t.box(0.12, 2.06, 3.08, 2.14, hex(0x5a5c59), 0.03); t.box(0.12, 0, 3.08, 1.0, hex(0x4c4439), 0);
    let x = 0.14; while (x < 3.0) { const w = Math.min(0.34 + t.r() * 0.3, 3.06 - x), h = 0.8 + t.r() * 0.45, kraft = t.r() < 0.4, c = kraft ? hex(0xb08a5a) : PAPER[(t.r() * PAPER.length) | 0], s = kraft ? 0.3 : 0.075; if (w < 0.12) break; t.box(x, 0.04, x + w - 0.02, 0.04 + h, c, 0.08, (u, v, _x, y) => { const f = mod(y / s, 1), id = Math.floor(y / s); return { k: (f < 0.1 ? 0.55 : 0.84 + h2(id, (x * 100) | 0, 4) * 0.2) * (0.86 + 0.14 * Math.sin(u * Math.PI)), c: !kraft && h2(id, (x * 100) | 0, 9) < 0.25 ? hex(0x6f8fa6) : kraft && Math.abs(u - 0.5) < 0.07 ? hex(0xd0b080) : c, h: 0.08 }; }); x += w; }
  },
  shfood: (t) => { // eating house: tiled counter, glass case of snacks, two big pots with red cloth
    frame(t, 0x74706a); t.hole(0.12, 0.88, 3.08, 2.62); t.box(0.12, 0, 3.08, 0.84, hex(0xd8dcd6), 0.02, (u, v) => ({ k: Math.min(mod(u * 15, 1), mod(v * 4.2, 1)) < 0.06 ? 0.7 : 0.88 + 0.1 * h2(Math.floor(u * 15), Math.floor(v * 4.2), 6), c: Math.floor(v * 4.2) === 3 ? hex(0x9c3a30) : hex(0xd8dcd6) })); t.box(0.08, 0.84, 3.12, 0.92, hex(0xb7bbb8), 0.06);
    t.box(0.22, 0.92, 1.42, 1.52, hex(0x8f9a98), 0.05); for (let j = 0; j < 2; j++) t.box(0.27, 0.95 + j * 0.28, 1.37, 1.2 + j * 0.28, hex(0xd9a04a), 0.03, (u, v) => ({ c: v < 0.62 && Math.hypot(mod(u * 9, 1) - 0.5, v - 0.3) < 0.46 ? (j ? hex(0xc9772e) : hex(0xe2b257)) : hex(0x5d5a4c), k: 0.85 + 0.2 * h2(Math.floor(u * 9), j, 8) }));
    for (const [x, r] of [[1.85, 0.36], [2.65, 0.38]]) { t.box(x - r, 0.92, x + r, 1.36, hex(0xb9bdbd), 0.08, (u, v) => ({ k: 0.55 + 0.6 * Math.sin(clamp(u * 1.1, 0, 1) * Math.PI) - (v > 0.9 ? -0.2 : 0) })); t.box(x - r * 1.05, 1.34, x + r * 1.05, 1.56, hex(0xb02c26), 0.1, (u, v) => (v > Math.sin(u * Math.PI) ? null : { k: 0.75 + 0.35 * Math.sin(u * 20) * 0.4 + v * 0.2, h: 0.1 })); } packets(t, 0.2, 5);
  },
  shbill: (t) => { frame(t, 0x7c7f7d); shutter(t, 0.12, 0.08, 3.08, 2.62, hex(0x8d9a90), 0, 0.0, 53); t.box(0.12, 0.05, 3.08, 0.17, hex(0x595b59), 0.03); for (const x of [0.4, 2.65]) t.box(x, 0.1, x + 0.12, 0.26, hex(0xb08d3e), 0.07); bills(t, 5, 0.25, 2.5); },
  steel: (t) => { t.box(0.15, 0.05, 3.05, 2.6, hex(0x55606a), 0.02, (u, v) => ({ k: 0.92 + (fb(u, v, 6, 6, 4, 61) - 0.5) * 0.35 })); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) t.box(0.22 + i * 0.71, 0.15 + j * 1.22, 0.86 + i * 0.71, 1.27 + j * 1.22, hex(0x5d6a74), 0.0, (u, v) => ({ k: 0.9 + v * 0.15 + (Math.abs(u - v) < 0.012 ? -0.25 : 0) })); t.box(1.57, 0.05, 1.63, 2.6, hex(0x32393e), 0.05); t.box(1.4, 1.2, 1.8, 1.3, hex(0x9a8b5c), 0.07); for (let i = 0; i < 24; i++) t.box(0.18 + i * 0.12, 2.6, 0.21 + i * 0.12, 2.85, hex(0x4b545c), 0.02); t.box(0, 0, 0.15, M, null, 0.05); t.box(3.05, 0, M, M, null, 0.05); },
  glassd: (t) => { t.box(0, 0, M, M, hex(0x868f90), 0.03, (u, v) => ({ k: 0.95 + v * 0.08 - (Math.min(mod(u * 2, 1), 1 - mod(u * 2, 1)) < 0.006 ? 0.35 : 0) })); for (let i = 0; i < 4; i++) glass(t, 0.12 + i * 0.75, 0.12, 0.83 + i * 0.75, 2.55, -0.05, { c: hex(0x34535c) }); for (const x of [1.5, 1.64]) t.bar(x, 0.8, x, 1.5, hex(0xd6d9d8), 0.06, 0.035); t.box(0.12, 1.25, 3.08, 1.37, hex(0xd9d6cc), -0.04, (u) => (mod(u * 14, 1) < 0.6 ? { k: 0.95, a: 0.7 } : null)); t.box(0, 2.62, M, 2.8, hex(0xc9cdcc), 0.12); },
  gwin: (t) => { t.box(0, 0, M, 0.45, null, 0.05, (u, v) => ({ k: 0.8 + v * 0.1 + (fb(u, v, 9, 3, 3, 77) - 0.5) * 0.25, h: 0.05 })); win(t, 0.8, 0.95, 2.4, 2.35, { n: 2, f: hex(0x6a4c38), g: 3, gc: hex(0x55504a), cur: 0.5, shade: 0.5 }); },
  gver: (t) => { // ground floor veranda, closed with an iron grill as everywhere on the campus
    t.hole(0.2, 0.42, 3.0, 2.6, -0.5); grill(t, 0.2, 0.42, 3.0, 2.6, hex(0x5d6a60), 0.0, 1, 0.13, 0.022); for (const y of [1.0, 1.9]) t.bar(0.2, y, 3.0, y, hex(0x5d6a60), 0.01, 0.045); t.box(0, 0, M, 0.42, null, 0.08, (u, v) => ({ k: 0.8 + v * 0.12 + (fb(u, v, 9, 3, 3, 71) - 0.5) * 0.2, h: 0.08 })); t.box(0, 0.42, 0.2, M, null, 0.06, (u) => ({ k: 0.86 + 0.14 * Math.sin(u * Math.PI), h: 0.06 })); t.box(3.0, 0.42, M, M, null, 0.06, (u) => ({ k: 0.86 + 0.14 * Math.sin(u * Math.PI), h: 0.06 })); t.box(0, 2.6, M, 2.78, null, 0.09);
  },
};

/** Tiling surfaces, u and v in 0..1. rgb 0..1 and mask (how much of the building's paint shows). */
const S: Record<string, (u: number, v: number) => [number, number, number, number]> = {
  // r: thin runs of rain water, g: mould blotches, b: rising damp, mask: where old plaster has let go (a field, cut at a level in the shader)
  grime: (u, v) => { const wob = (fb(u, v, 4, 5, 3, 13) - 0.5) * 0.06, st = fb(u + wob, v, 23, 3, 5, 11), bl = fb(u, v, 5, 6, 6, 23), dm = fb(u, v, 9, 3, 5, 41), fall = fb(u + (fb(u, v, 7, 9, 3, 87) - 0.5) * 0.08, v, 8, 12, 5, 83); return [ss(0.5, 0.78, st), ss(0.4, 0.72, bl), ss(0.3, 0.75, dm), clamp((fall - 0.28) / 0.44, 0, 1)]; },
  plaster: (u, v) => { const a = fb(u, v, 3, 3, 6, 101), w = fb(u, v, 9, 26, 3, 103), pit = ss(0.72, 0.8, fb(u, v, 60, 60, 2, 105)), cr = ss(0.007, 0.002, Math.abs(fb(u, v, 4, 5, 5, 107) - 0.5)) * ss(0.56, 0.66, fb(u, v, 5, 5, 3, 109)); const k = 0.95 + (a - 0.5) * 0.17 + (w - 0.5) * 0.07 - pit * 0.05 - cr * 0.2; return [k, k * 0.995, k * 0.985, 1]; },
  // common brick as it is laid behind the plaster: uneven, mortar smeared over the edges
  brick: (u, v) => { const rows = 26, n = 8, y = v * rows + (fb(u, v, 6, 4, 2, 131) - 0.5) * 0.25, r = Math.floor(y), fy = y - r, x = u * n + mod(r, 2) * 0.5 + (h2(mod(r, rows), 1, 133) - 0.5) * 0.16, b = Math.floor(x), fx = x - b, id = mod(b, n), rr = mod(r, rows), sm = (fb(u, v, 40, 40, 2, 135) - 0.5) * 0.16, e = Math.min(Math.min(fx, 1 - fx) * 3.1, Math.min(fy, 1 - fy)) + sm, m = ss(0.05, 0.16, e), q = 0.78 + h2(id, rr, 3) * 0.3 + (fb(u, v, 4, 4, 5, 137) - 0.5) * 0.35, burnt = h2(id, rr, 5) < 0.12 ? 0.72 : 1, lime = ss(0.6, 0.76, fb(u, v, 6, 7, 5, 139)) * 0.45; const c = [0.6 * q * burnt, 0.355 * q * burnt, 0.27 * q * burnt], g = [0.6, 0.56, 0.5]; return [0, 1, 2].map((i) => lerp(g[i], lerp(c[i], g[i] * 0.95, lime), m)).concat(1) as [number, number, number, number]; },
  tin: (u, v) => { const w = Math.sin(u * Math.PI * 2 * 24), r = ss(0.54, 0.74, fb(u, v, 5, 3, 5, 71)), j = mod(v * 1, 1) < 0.012 || mod(u * 3, 1) < 0.008 ? 0.75 : 1, k = (0.84 + w * 0.13 + (fb(u, v, 12, 3, 3, 73) - 0.5) * 0.14) * j; return [lerp(k, 0.47 * (0.9 + w * 0.12), r * 0.85), lerp(k, 0.3 * (0.9 + w * 0.12), r * 0.85), lerp(k * 0.985, 0.21 * (0.9 + w * 0.12), r * 0.85), 1 - r * 0.8]; },
  concrete: (u, v) => { // 4 m: shuttering panels of 1 x 1.33 m, boards, tie holes, pour lines
    const x = u * 4, y = v * 3, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, e = Math.min(Math.min(fx, 1 - fx), Math.min(fy, 1 - fy) * 1.33), bd = h2(Math.floor(x * 6), j, 7), hole = Math.min(...[0.25, 0.75].map((h) => Math.hypot(fx - 0.5, (fy - h) * 1.33))); const k = 0.93 + (h2(i, j, 3) - 0.5) * 0.09 + (bd - 0.5) * 0.045 + (fb(u, v, 5, 5, 6, 121) - 0.5) * 0.26 - ss(0.014, 0.004, e) * 0.17 - ss(0.024, 0.016, hole) * 0.4 - ss(0.62, 0.72, fb(u, v, 28, 28, 3, 125)) * 0.04; return [k, k * 0.985, k * 0.955, 1]; },
  roof: (u, v) => { const a = fb(u, v, 4, 4, 6, 51), pud = ss(0.52, 0.64, fb(u, v, 3, 3, 4, 57)), moss = ss(0.58, 0.74, fb(u, v, 7, 7, 5, 63)), ex = Math.min(mod(u * 2, 1), 1 - mod(u * 2, 1)), ey = Math.min(mod(v * 2, 1), 1 - mod(v * 2, 1)), j = ss(0.012, 0.004, Math.min(ex, ey)) * 0.2; const k = 0.86 + (a - 0.5) * 0.35 - pud * 0.2 - j; return [k - moss * 0.24, k - moss * 0.17, k * 0.97 - moss * 0.26, 1]; },
  mosaic: (u, v) => { const n = 30, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), e = Math.min(x - i, i + 1 - x, y - j, j + 1 - y), g = ss(0.1, 0.03, e), k = 0.9 + h2(i, j, 5) * 0.12 + (fb(u, v, 4, 4, 4, 6) - 0.5) * 0.12 - ss(0.6, 0.8, fb(u, v, 20, 3, 3, 9)) * 0.12; return [lerp(k, 0.62, g), lerp(k, 0.6, g), lerp(k, 0.56, g), 1]; },
  facing: (u, v) => { const rows = 30, n = 9, y = v * rows, r = Math.floor(y), fy = y - r, x = u * n + (r % 2) * 0.5, b = Math.floor(x), fx = x - b, id = mod(b, n), e = Math.min(Math.min(fx, 1 - fx) * 2.6, Math.min(fy, 1 - fy)), m = ss(0.06, 0.12, e), q = 0.86 + h2(id, r, 3) * 0.2 + (fb(u, v, 4, 4, 4, 5) - 0.5) * 0.2; return [lerp(0.56, 0.615 * q, m), lerp(0.5, 0.375 * q, m), lerp(0.44, 0.3 * q, m), 1]; },
};

function finish(t: T, name: string) {
  const n = P * P, { c, h, w } = t;
  const blur = (r: number) => { let a = h.slice(), b = new Float32Array(n); for (let pass = 0; pass < 2; pass++) { for (let j = 0; j < P; j++) { let s = 0; for (let i = -r; i <= r; i++) s += a[j * P + clamp(i, 0, P - 1)]; for (let i = 0; i < P; i++) { b[j * P + i] = s / (2 * r + 1); s += a[j * P + Math.min(P - 1, i + r + 1)] - a[j * P + Math.max(0, i - r)]; } } for (let i = 0; i < P; i++) { let s = 0; for (let j = -r; j <= r; j++) s += b[clamp(j, 0, P - 1) * P + i]; for (let j = 0; j < P; j++) { a[j * P + i] = s / (2 * r + 1); s += b[Math.min(P - 1, j + r + 1) * P + i] - b[Math.max(0, j - r) * P + i]; } } } return a; };
  const b1 = blur(14), b2 = blur(52), sh = new Float32Array(n).fill(1);
  for (let i = 0; i < P; i++) for (let j = 0; j < P; j++) { const o = j * P + i; let s = 0; for (let k = 2; k < 200 && j + k < P; k += 3) { const d = h[(j + k) * P + i] - h[o] - (k / K) * 0.85; if (d > s) s = d; } sh[o] = (1 - 0.42 * ss(0, 0.12, s)) * (1 - 0.3 * ss(0, 0.09, b1[o] - h[o])) * (1 - 0.26 * ss(0, 0.2, b2[o] - h[o])); }
  if (!t.cut) for (let i = 0; i < P; i++) { // water carries dirt down from every ledge
    let drip = 0; const a = vn(i / P, 0.5, 38, 1, t.seed) ** 3, wet = fb(i / P, 0.3, 9, 1, 3, t.seed + 5);
    for (let j = P - 1; j >= 0; j--) { const o = j * P + i, up = j < P - 1 ? h[o + P] : 0; if (up - h[o] > 0.03) drip = Math.max(drip, Math.min(1, (up - h[o]) * 4) * a * ss(0.3, 0.7, wet)); drip *= 0.9958; if (w[o] > 0.5) { const k = 1 - drip * 0.3; c[o * 3] *= k; c[o * 3 + 1] *= k * (1 - drip * 0.02); c[o * 3 + 2] *= k * (1 - drip * 0.06); } }
  }
  for (let o = 0; o < n; o++) { const hole = !t.cut && w[o] < 0.5 && c[o * 3] + c[o * 3 + 1] + c[o * 3 + 2] < 3; const k = hole ? 0 : t.cut ? 1 : sh[o]; for (let e = 0; e < 3; e++) { const q = c[o * 3 + e] * k; c[o * 3 + e] = hole ? 0 : w[o] < 0.5 && !t.cut ? Math.max(q, 33) : q; } }
  void name;
}

async function sheet(list: readonly string[], size: number, cols: number, out: string, q: number, mq: number) {
  const rows = Math.ceil(list.length / cols), W = size * cols, H = size * rows, col = Buffer.alloc(W * H * 3), msk = Buffer.alloc(W * H);
  for (let l = 0; l < list.length; l++) {
    const name = list[l], rgb = Buffer.alloc(P * P * 3), a = Buffer.alloc(P * P);
    if (F[name]) { const t = new T(l * 37 + 5, name[0] === 'c' && UP.indexOf(name as never) >= UP.indexOf('cbars')); F[name](t); finish(t, name); for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) { const s = (P - 1 - j) * P + i, d = j * P + i; for (let e = 0; e < 3; e++) rgb[d * 3 + e] = clamp(t.c[s * 3 + e], 0, 255); a[d] = t.w[s] * 255; } }
    else if (S[name]) for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) { const p = S[name]((i + 0.5) / P, (P - j - 0.5) / P), d = j * P + i; for (let e = 0; e < 3; e++) rgb[d * 3 + e] = clamp(p[e] * 255, 0, 255); a[d] = p[3] * 255; }
    else throw new Error('no painter for ' + name);
    const c1 = await sharp(rgb, { raw: { width: P, height: P, channels: 3 } }).resize(size, size, { kernel: 'cubic' }).raw().toBuffer(), a1 = await sharp(a, { raw: { width: P, height: P, channels: 1 } }).resize(size, size, { kernel: 'cubic' }).toColourspace('b-w').raw().toBuffer();
    const ox = (l % cols) * size, oy = Math.floor(l / cols) * size;
    for (let j = 0; j < size; j++) { c1.copy(col, ((oy + j) * W + ox) * 3, j * size * 3, (j + 1) * size * 3); a1.copy(msk, (oy + j) * W + ox, j * size, (j + 1) * size); }
  }
  const files: [string, Buffer][] = [[out, await sharp(col, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: q, effort: 6 }).toBuffer()], [out + '-m', await sharp(msk, { raw: { width: W, height: H, channels: 1 } }).webp({ quality: mq, effort: 6 }).toBuffer()]];
  return { col, msk, W, H, files };
}
const a = await sheet(UP, 320, 8, 'city-up', 70, 50), b = await sheet(GND, 512, 5, 'city-gnd', 72, 50), m = await sheet(MAT, 512, 4, 'city-mat', 62, 45);
// all at once at the end, so that a running game never sees sheets that do not belong together
for (const [n, d] of [...a.files, ...b.files, ...m.files]) { writeFileSync(`public/tex/${n}.webp`, d); console.log(n, (d.length / 1024).toFixed(0), 'KB'); }
if (process.argv[2]) {
  // preview: walls in cream paint, holes magenta
  const png = async (s: typeof a, f: string) => { const o = Buffer.alloc(s.W * s.H * 3); for (let i = 0; i < s.W * s.H; i++) { const w = s.msk[i] / 255, k = [225, 205, 165]; for (let e = 0; e < 3; e++) o[i * 3 + e] = (s.col[i * 3 + e] * lerp(255, k[e], w)) / 255; } await sharp(o, { raw: { width: s.W, height: s.H, channels: 3 } }).resize(1800).png().toFile(process.argv[2].replace('.png', f + '.png')); };
  await png(a, '-up'); await png(b, '-gnd'); await png(m, '-mat');
}
