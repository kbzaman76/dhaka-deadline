/** Offline texture painter: npx tsx dev/structures-tex.ts -> public/tex/struct-col.webp (colour) + struct-msk.webp (tint mask over height). */
import sharp from 'sharp';
import { LAYERS, type Layer } from '../shared/map/structures/mesh';
import { clamp, lerp, smoothstep as ss } from '../shared/math';

const S = 512, COLS = 6, ROWS = Math.ceil(LAYERS.length / COLS);
type C = [number, number, number];
type Px = [number, number, number, number, number]; // rgb, tint mask, height
const hex = (h: number): C => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const mix = (a: C, b: C, t: number): C => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const mul = (a: C, k: number): C => [a[0] * k, a[1] * k, a[2] * k];
const h2 = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mod = (a: number, n: number) => ((a % n) + n) % n;
/** Tileable value noise: fu x fv cells per tile. */
function vn(u: number, v: number, fu: number, fv: number, s: number) {
  const x = u * fu, y = v * fv, xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b);
  const g = (i: number, j: number) => h2(mod(xi + i, fu), mod(yi + j, fv), s);
  return lerp(lerp(g(0, 0), g(1, 0), p), lerp(g(0, 1), g(1, 1), p), q);
}
function fb(u: number, v: number, fu: number, fv: number, o: number, s: number) { let t = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { t += a * vn(u, v, fu, fv, s + i * 13); n += a; a *= 0.5; fu *= 2; fv *= 2; } return t / n; }
/** Thin wandering crack lines. */
const crack = (u: number, v: number, f: number, s: number, w: number) => { const n = fb(u, v, f, f, 4, s); return ss(w, 0, Math.abs(n - 0.5)) * ss(0.45, 0.62, vn(u, v, 3, 3, s + 50)); };
const g3 = (k: number): C => [k, k, k];

const BR = [0xa66149, 0x9f5b44, 0xad6a50, 0x99563f, 0xa96449, 0xa35e45].map(hex), MORTAR = hex(0xb59b84);
function brickAt(u: number, v: number): { c: C; h: number } {
  const rows = 24, n = 8, y = v * rows, r = Math.floor(y), fy = y - r, x = u * n + (r % 2) * 0.5, b = Math.floor(x), fx = x - b, id = mod(b, n);
  const wob = (fb(u, v, 32, 32, 2, 7) - 0.5) * 0.05, ex = Math.min(fx, 1 - fx) * 3.1 + wob, ey = Math.min(fy, 1 - fy) + wob, e = Math.min(ex, ey);
  const m = ss(0.055, 0.105, e), k = h2(id, r, 3), base = BR[(k * BR.length) | 0], tone = 0.94 + h2(id, r, 9) * 0.12 + (fb(u, v, 48, 48, 2, 4) - 0.5) * 0.16;
  return { c: mix(mul(MORTAR, 0.86 + fb(u, v, 20, 20, 2, 11) * 0.22), mul(h2(id, r, 21) > 0.95 ? mul(base, 0.84) : base, tone), m), h: 0.25 + m * (0.6 + h2(id, r, 5) * 0.15) };
}
const RUST = [0x8a5033, 0x6f3f2b, 0xa56a43, 0x7c4830].map(hex);
function rustAt(u: number, v: number, f = 5): C { const a = fb(u, v, f, f, 5, 31), b = fb(u, v, f * 3, f * 3, 3, 37); return mul(mix(mix(RUST[1], RUST[0], ss(0.3, 0.55, a)), RUST[2], ss(0.5, 0.75, b)), 0.92 + (vn(u, v, 90, 90, 3) - 0.5) * 0.14); }

/** Tint mask under a chip: the paint colour lets go only where the chip is already opaque, so filtering never leaves a pale halo. */
const keepPaint = (r: number) => 1 - clamp(r * 2.2 - 1.2, 0, 1);
const F: Record<Layer, (u: number, v: number) => Px> = {
  plain: (u, v) => { const k = 0.955 + (fb(u, v, 4, 4, 4, 1) - 0.5) * 0.09; return [k, k, k, 1, 0.5]; },
  brick: (u, v) => { const b = brickAt(u, v), d = 0.94 + (fb(u, v, 3, 3, 3, 40) - 0.5) * 0.18; return [b.c[0] * d, b.c[1] * d, b.c[2] * d, 1, b.h]; },
  plaster: (u, v) => {
    const blot = fb(u, v, 4, 4, 5, 2), streak = fb(u, v, 26, 3, 3, 8), fine = vn(u, v, 120, 120, 5);
    const dirt = ss(0.56, 0.78, streak) * 0.13 + ss(0.55, 0.8, blot) * 0.09, cr = crack(u, v, 4, 60, 0.006) * 0.2;
    const k = 0.965 - dirt - cr + (fine - 0.5) * 0.02 + (blot - 0.5) * 0.04; const c = mix(g3(k), mul([0.93, 0.9, 0.82], k), clamp(dirt * 5, 0, 1));
    return [c[0], c[1], c[2], 1, 0.6 + (fb(u, v, 18, 18, 3, 6) - 0.5) * 0.35 - cr * 2];
  },
  plasterWorn: (u, v) => {
    const p = F.plaster(u, v), n = fb(u, v, 4, 4, 5, 77) + (fb(u, v, 22, 22, 2, 78) - 0.5) * 0.09, t = 0.69, open = ss(t, t + 0.012, n), rim = ss(t - 0.05, t, n) * (1 - open);
    const b = brickAt(mod(u * 2.25, 1), mod(v * 2.25, 1)), damp = ss(0.52, 0.75, fb(u, v, 5, 2, 4, 90)) * 0.14, q = 1 - damp;
    const c = mix(mul([p[0], p[1], p[2]], q * (1 + rim * 0.03)), mul(b.c, 0.86), open);
    return [c[0], c[1], c[2], keepPaint(open), lerp(p[4] + 0.25 + rim * 0.1, b.h * 0.35, open)];
  },
  concrete: (u, v) => {
    const a = fb(u, v, 5, 5, 5, 3), sp = vn(u, v, 140, 140, 9), pit = ss(0.86, 0.93, vn(u, v, 60, 60, 14)), st = ss(0.55, 0.8, fb(u, v, 18, 3, 3, 21)) * 0.09, cr = crack(u, v, 3, 70, 0.005) * 0.22;
    const k = 0.93 + (a - 0.5) * 0.17 + (sp - 0.5) * 0.045 - pit * 0.1 - st - cr; return [k, k * 0.993, k * 0.975, 1, 0.6 + (a - 0.5) * 0.3 - pit * 0.4 - cr * 2];
  },
  tin: (u, v) => {
    const w = Math.sin(u * Math.PI * 2 * 16), k = 0.9 + w * 0.075, lap = ss(0.012, 0, Math.abs(v - 0.5)) * 0.2, r = fb(u, v, 14, 5, 4, 12), edge = ss(0.66, 0.9, r + ss(0.1, 0, mod(v - 0.5, 1)) * 0.17) * 0.8 , dust = (fb(u, v, 5, 3, 3, 44) - 0.5) * 0.12;
    const c = mix(g3(clamp(k + dust - lap, 0, 1)), mul(rustAt(u, v, 6), 0.95 + w * 0.12), edge); return [c[0], c[1], c[2], keepPaint(edge), 0.5 + w * 0.48];
  },
  tinRust: (u, v) => {
    const w = Math.sin(u * Math.PI * 2 * 16), n = fb(u, v, 7, 3, 5, 15), z = ss(0.4, 0.8, n), lap = ss(0.012, 0, Math.abs(v - 0.5)) * 0.25;
    const c = mul(mix(mix(rustAt(u, v, 5), RUST[0], 0.45), hex(0xa09482), z * 0.5), 0.98 + w * 0.11 - lap * 0.7); return [c[0], c[1], c[2], 1, 0.5 + w * 0.48];
  },
  plank: (u, v) => {
    const n = 8, x = u * n, i = Math.floor(x), f = x - i, off = h2(i, 0, 2), y = mod(v + off, 1), seg = Math.floor(y * 1.0001), gap = ss(0.03, 0.012, Math.min(f, 1 - f)), butt = ss(0.006, 0.002, Math.min(y, 1 - y));
    const gr = fb(u, v, 96, 3, 3, 17 + i), ring = Math.sin((fb(u, v, 24, 2, 3, 33 + i) * 9 + f * 2) * Math.PI * 2) * 0.03, k = (0.83 + h2(i, seg, 6) * 0.17) + (gr - 0.5) * 0.2 + ring, g = Math.max(gap, butt);
    const c = mul([1, 0.985, 0.96], clamp(k * (1 - g * 0.6), 0, 1)); return [c[0], c[1], c[2], 1, (0.75 + (gr - 0.5) * 0.3) * (1 - g)];
  },
  grain: (u, v) => { const gr = fb(u, v, 60, 3, 4, 19), k = 0.92 + (gr - 0.5) * 0.24 + (fb(u, v, 6, 3, 3, 20) - 0.5) * 0.1; return [k, k * 0.985, k * 0.96, 1, 0.5 + (gr - 0.5) * 0.5]; },
  bamboo: (u, v) => {
    const n = 16, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, over = mod(i + j, 4) < 2; // twill weave
    const t = over ? fx : fy, s = over ? h2(mod(i, n), mod(Math.floor((j + i) / 4), 4), 5) : h2(mod(j, n), mod(Math.floor((i + j) / 4), 4), 8), round = 1 - Math.pow(Math.abs(t - 0.5) * 2, 4) * 0.42;
    const gr = over ? fb(u, v, 90, 8, 2, 23) : fb(u, v, 8, 90, 2, 24), k = (0.84 + s * 0.16) * round + (gr - 0.5) * 0.1, d = (fb(u, v, 3, 3, 3, 25) - 0.5) * 0.12; return [k + d, (k + d) * 0.98, (k + d) * 0.93, 1, round * (over ? 0.9 : 0.7)];
  },
  metal: (u, v) => {
    const a = fb(u, v, 5, 5, 4, 26), chip = ss(0.725, 0.76, fb(u, v, 9, 9, 5, 27)), st = ss(0.6, 0.85, fb(u, v, 30, 3, 3, 28)) * 0.12, k = 0.95 + (a - 0.5) * 0.09 - st; const c = mix([k, k * 0.985, k * 0.965], rustAt(u, v), chip); return [c[0], c[1], c[2], keepPaint(chip), 0.7 - chip * 0.4 + (a - 0.5) * 0.1];
  },
  rust: (u, v) => { const c = rustAt(u, v, 4), pit = ss(0.62, 0.8, fb(u, v, 26, 26, 3, 41)), st = (fb(u, v, 24, 2, 3, 42) - 0.5) * 0.24, d = mul(c, 1.02 + st - pit * 0.16); return [d[0], d[1], d[2], 1, 0.6 - pit * 0.5 + (fb(u, v, 12, 12, 3, 43) - 0.5) * 0.4]; },
  hull: (u, v) => {
    const cx = 2, cy = 4, row = Math.floor(v * cy), x = u * cx + (row % 2) * 0.5, y = v * cy, fx = x - Math.floor(x), fy = y - Math.floor(y), id = h2(mod(Math.floor(x), cx), row, 12);
    const ex = Math.min(fx, 1 - fx) * 3, ey = Math.min(fy, 1 - fy) * 1.5, weld = Math.max(ss(0.03, 0.012, ex), ss(0.03, 0.012, ey)), below = ss(0.7, 0, 1 - fy) * ss(0.45, 0.7, fb(u, v, 40, 4, 3, 13));
    const n = fb(u, v, 5, 4, 5, 14), rust = clamp(ss(0.64, 0.76, n) + below * 0.36 + weld * 0.35 * ss(0.4, 0.6, fb(u, v, 12, 12, 3, 16)), 0, 1), dent = fb(u, v, 6, 8, 2, 18);
    const k = 0.86 + id * 0.12 + (dent - 0.5) * 0.12 - weld * 0.12 + (fb(u, v, 40, 40, 2, 6) - 0.5) * 0.04; const c = mix([k, k, k * 0.985], rustAt(u, v, 6), rust); return [c[0], c[1], c[2], keepPaint(rust), 0.45 + (dent - 0.5) * 0.5 + weld * 0.4];
  },
  container: (u, v) => {
    const x = mod(u * 8, 1), p = ss(0.12, 0.24, x) - ss(0.62, 0.74, x), sl = (ss(0.1, 0.18, x) - ss(0.18, 0.26, x)) * -0.1 + (ss(0.6, 0.68, x) - ss(0.68, 0.76, x)) * -0.2, r = fb(u, v, 14, 6, 4, 51), rust = ss(0.735, 0.81, r + ss(0.1, 0, v) * 0.12), d = (fb(u, v, 5, 2, 4, 52) - 0.5) * 0.14;
    const k = 0.9 + p * 0.07 + sl + d; const c = mix([k, k, k], rustAt(u, v, 6), rust); return [c[0], c[1], c[2], keepPaint(rust), 0.15 + p * 0.8];
  },
  thatch: (u, v) => { const lay = mod(v * 4 + (fb(u, v, 30, 2, 2, 61) - 0.5) * 0.35, 1), st = fb(u, v, 110, 5, 3, 62), k = 0.7 + st * 0.36 - ss(0.2, 0, lay) * 0.24 + (fb(u, v, 4, 4, 3, 63) - 0.5) * 0.18; return [k, k * 0.97, k * 0.9, 1, clamp(st * 0.6 + lay * 0.5, 0, 1)]; },
  tile: (u, v) => { const n = 4, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, e = Math.min(fx, 1 - fx, fy, 1 - fy), g = ss(0.028, 0.012, e), k = 0.87 + h2(i, j, 71) * 0.12 + (fb(u, v, 10, 10, 4, 72) - 0.5) * 0.12, c = mix([k, k, k], [0.6, 0.57, 0.52], g); return [c[0], c[1], c[2], 1, 0.7 * (1 - g) + 0.1]; },
  herring: (u, v) => {
    const n = 16, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), m = mod(i - j, 4), bx = m === 1 ? i - 1 : i, by = m === 2 ? j - 1 : j, hz = m < 2, lx = (x - bx) / (hz ? 2 : 1), ly = (y - by) / (hz ? 1 : 2);
    const e = Math.min(Math.min(lx, 1 - lx) * (hz ? 2 : 1), Math.min(ly, 1 - ly) * (hz ? 1 : 2)) + (fb(u, v, 40, 40, 2, 81) - 0.5) * 0.05, g = ss(0.1, 0.045, e), id = h2(mod(bx, n), mod(by, n), 82), c0 = BR[(id * BR.length) | 0], d = ss(0.5, 0.8, fb(u, v, 5, 5, 4, 83));
    const c = mix(mix(mul(c0, 0.88 + h2(mod(bx, n), mod(by, n), 84) * 0.24), hex(0xa58a6c), d * 0.45), hex(0x8f7a62), g); return [c[0], c[1], c[2], 1, 0.75 * (1 - g) + id * 0.15];
  },
  burlap: (u, v) => { const n = 44, x = u * n, y = v * n, o = mod(Math.floor(x) + Math.floor(y), 2) === 0, k = 0.88 + (o ? 0.05 : -0.03) + (fb(u, v, 6, 6, 4, 91) - 0.5) * 0.18 - (Math.pow(Math.abs(mod(x, 1) - 0.5) * 2, 3) + Math.pow(Math.abs(mod(y, 1) - 0.5) * 2, 3)) * 0.06; return [k, k, k * 0.98, 1, o ? 0.7 : 0.4]; },
  cloth: (u, v) => { const fold = Math.sin(u * Math.PI * 2 * 3 + fb(u, v, 3, 2, 2, 95) * 5) * 0.05, k = 0.92 + fold + (vn(u, v, 128, 128, 96) - 0.5) * 0.05 + (fb(u, v, 4, 4, 3, 97) - 0.5) * 0.09; return [k, k, k, 1, 0.5 + fold * 4]; },
  glass: (u, v) => { const s = ss(0.42, 0.5, mod(u + v * 0.6, 1)) - ss(0.56, 0.6, mod(u + v * 0.6, 1)), k = 0.14 + v * 0.1 + s * 0.07; return [k * 0.85, k * 1.05, k * 1.15, 1, 0.5]; },
  shutter: (u, v) => { const n = 11, y = v * n, f = y - Math.floor(y), r = Math.sin(f * Math.PI), rust = ss(0.68, 0.76, fb(u, v, 10, 10, 4, 101)), k = 0.78 + r * 0.17 - ss(0.1, 0, f) * 0.2 + (fb(u, v, 5, 3, 3, 102) - 0.5) * 0.12, c = mix([k, k, k], rustAt(u, v), rust); return [c[0], c[1], c[2], keepPaint(rust), r]; },
  louver: (u, v) => {
    const fr = Math.min(u, 1 - u) < 0.12 || v < 0.06 || v > 0.94 || Math.abs(v - 0.5) < 0.035, gr = (fb(u, v, 40, 4, 3, 111) - 0.5) * 0.12; if (fr) { const e = Math.min(u, 1 - u, v, 1 - v), k = 0.95 + gr - ss(0.02, 0, e) * 0.25; return [k, k, k * 0.98, 1, 0.9]; }
    const f = mod(v * 22, 1), k = 0.55 + f * 0.36 + gr - ss(0.14, 0.12, Math.min(u, 1 - u)) * 0.12; return [k, k, k * 0.98, 1, f * 0.7];
  },
  door: (u, v) => {
    const gr = (fb(u, v, 44, 4, 3, 121) - 0.5) * 0.14, px = Math.min(u, 1 - u), rows: [number, number][] = [[0.06, 0.36], [0.42, 0.68], [0.74, 0.95]]; let k = 0.93 + gr - ss(0.02, 0, px) * 0.35, hh = 0.9;
    for (const [a, b] of rows) { const d = Math.min(px - 0.16, (v - a) * 2, (b - v) * 2); if (d > 0) { k = 0.82 + gr + ss(0.05, 0.12, d) * 0.1 - ss(0.035, 0, d) * 0.25; hh = 0.3 + ss(0.05, 0.12, d) * 0.4; } }
    if (Math.hypot((u - 0.9) * 0.7, (v - 0.44) * 2.3) < 0.035) return [0.85, 0.68, 0.32, 0, 1]; return [k, k, k * 0.98, 1, hh];
  },
  // mask channel is coverage for these two
  chain: (u, v) => { const n = 8, a = mod((u + v) * n, 1), b = mod((u - v) * n, 1), d = Math.min(Math.min(a, 1 - a), Math.min(b, 1 - b)), k = 0.8 + (vn(u, v, 40, 40, 141) - 0.5) * 0.2; return [k, k, k, ss(0.13, 0.05, d), 0.5]; },
  net: (u, v) => { const n = 14, wx = u + Math.sin(v * Math.PI * 4) * 0.008, a = mod((wx + v) * n, 1), b = mod((wx - v) * n, 1), d = Math.min(Math.min(a, 1 - a), Math.min(b, 1 - b)), k = 0.85 + (vn(u, v, 30, 30, 143) - 0.5) * 0.3; return [k, k, k, ss(0.14, 0.05, d), 0.5]; },
  brickStack: (u, v) => { const n = 12, r = 16, y = v * r, j = Math.floor(y), fy = y - j, x = u * n + (h2(j, 0, 131) - 0.5) * 0.3 + (j % 2) * 0.5, i = Math.floor(x), fx = x - i, id = h2(mod(i, n), j, 132), gx = 0.06 + id * 0.05, e = Math.min((Math.min(fx, 1 - fx) - gx) * 1.4, Math.min(fy, 1 - fy) - 0.05), m = ss(0, 0.05, e), k = (0.86 + id * 0.14 + (fb(u, v, 50, 50, 2, 133) - 0.5) * 0.12) * lerp(0.56, 1, m); return [k, k * 0.985, k * 0.97, 1, m]; },
};

const W = S * COLS, H = S * ROWS, col = Buffer.alloc(W * H * 3), MS = S / 2, msk = Buffer.alloc(MS * COLS * MS * ROWS * 2);
LAYERS.forEach((l, q) => {
  const ox = (q % COLS) * S, oy = Math.floor(q / COLS) * S, tmp = new Float32Array(S * S * 2);
  let avg = 0;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const p = F[l]((i + 0.5) / S, (j + 0.5) / S), o = ((oy + j) * W + ox + i) * 3;
    for (let k = 0; k < 3; k++) col[o + k] = clamp(p[k] * 255, 0, 255);
    tmp[(j * S + i) * 2] = p[3]; tmp[(j * S + i) * 2 + 1] = clamp(p[4], 0, 1); avg += p[1];
  }
  for (let j = 0; j < MS; j++) for (let i = 0; i < MS; i++) for (let k = 0; k < 2; k++) {
    const s = (tmp[(j * 2 * S + i * 2) * 2 + k] + tmp[(j * 2 * S + i * 2 + 1) * 2 + k] + tmp[((j * 2 + 1) * S + i * 2) * 2 + k] + tmp[((j * 2 + 1) * S + i * 2 + 1) * 2 + k]) / 4;
    msk[(((oy / 2 + j) + k * MS * ROWS) * MS * COLS) + ox / 2 + i] = s * 255;
  }
  console.log(l, (avg / S / S).toFixed(2));
});
await sharp(col, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 68, effort: 6 }).toFile('public/tex/struct-col.webp');
await sharp(msk, { raw: { width: MS * COLS, height: MS * ROWS * 2, channels: 1 } }).webp({ quality: 60, effort: 6 }).toFile('public/tex/struct-msk.webp');
if (process.argv[2]) await sharp(col, { raw: { width: W, height: H, channels: 3 } }).resize(1536).png().toFile(process.argv[2]);
const { statSync } = await import('node:fs');
console.log('col', statSync('public/tex/struct-col.webp').size, 'msk', statSync('public/tex/struct-msk.webp').size);
