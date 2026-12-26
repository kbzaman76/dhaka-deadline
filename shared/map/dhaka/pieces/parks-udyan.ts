/** Pieces of Suhrawardy Udyan and the Kali temple. */
import type { Piece } from '../../structures/pieces';
import type { V } from '../../structures/mesh';
import { discY, discZ, front, hash, headAt, reliefMan, TAU } from './parks-lib';

const CLAY = [0xa4573a, 0x96502f, 0xb06544, 0x8c4a31];
export const UDYAN_PIECES: Record<string, Piece> = {
  /** Swadhinata Stambha. a: side, height, courses of glass, bottom of the visible part. Stacked pale green glass with a faint light inside. */
  'parks-stambha'(M, p) {
    const [s, h, n] = p.a!, k = M.far ? Math.round(n / 2) : n, ch = h / k, col = [0xa9cabe, 0xcfe2da, 0x97b9ad, 0xbdd8ce]; M.kind('main');
    for (let i = 0; i < k; i++) { const e = i % 2 ? 0 : 0.07, t = i / k; M.paint(col[(hash(i, 2) * 4) | 0], 0.16, 'plain', 0.05, 0.1 + 0.07 * t + 0.04 * hash(i, 5)); M.box(0, i * ch, 0, s - e, ch, s - e, 'yY'); }
    M.paint(0x8fa59c, 0.35, 'plain', 0.2); const c = s / 2 - 0.02; for (const x of [-1, 1]) for (const z of [-1, 1]) M.box(x * c, 0, z * c, 0.16, h + 0.25, 0.16, 'y');
    for (let a = 0; a < 4; a++) M.sub(0, 0, 0, (a * Math.PI) / 2, 0, 0, () => { M.box(0, h, s / 2 - 0.06, s, 0.25, 0.14, 'y'); });
    M.paint(0xd6e6df, 0.3, 'plain', 0, 0.35); M.quad([-c, h + 0.02, c], [c, h + 0.02, c], [c, h + 0.02, -c], [-c, h + 0.02, -c]);
    M.paint(0x6d7c7a, 0.4, 'metal', 0.5); M.lathe(0, h, 0, [[0.12, 0], [0.05, 4.2], [0, 4.4]], 6);
    if (M.far) return;
    M.kind('detail'); M.paint(0x86a096, 0.3); for (let i = 1; i < n * 2; i++) for (let a = 0; a < 4; a++) M.sub(0, i * (h / n / 2), 0, (a * Math.PI) / 2, 0, 0, () => front(M, -s / 2, s / 2, i % 2 ? -0.016 : -0.04, i % 2 ? 0.016 : 0.04, s / 2 + 0.012));
  },
  /** Terracotta mural facing +Z. a: length, height, seed. The lower edge is broken in steps; marchers, boats, drums and birds stand out of the tiles. */
  'parks-mural'(M, p) {
    const [L, h, seed] = p.a!, cw = 0.92, n = Math.round(L / cw), w = L / n, rows = 4, rh = h / rows; M.kind('main');
    const low = (i: number) => { const q = Math.sin(i * 0.21 + seed) * 0.9 + Math.sin(i * 0.53 + seed * 2) * 0.7 + (hash(i, seed) - 0.5) * 0.7; return Math.max(0, Math.min(2, Math.round(q + 0.5))); };
    for (let i = 0; i < n; i++) {
      const b = low(i), x0 = -L / 2 + i * w; let r = b;
      while (r < rows) { const run = hash(i * 7 + r, seed + 1) < 0.35 && r < rows - 1 ? 2 : 1; M.paint(CLAY[(hash(i * 5 + r, seed) * 4) | 0], 0.92, 'concrete'); const z = 0.06 + hash(i + r * 31, seed) * 0.05; front(M, x0, x0 + w, r * rh, (r + run) * rh, z); if (r === b) M.quad([x0, r * rh, 0], [x0 + w, r * rh, 0], [x0 + w, r * rh, z], [x0, r * rh, z]); r += run; }
    }
    if (M.far) return;
    M.kind('detail');
    for (let i = 0; i < n; i++) {
      const b = low(i), x = -L / 2 + (i + 0.5) * w, v = hash(i, seed + 9); M.lit([x, h * 0.7, 0.7]);
      for (let r = b; r < rows; r++) {
        const y = r * rh, q = hash(i * 3 + r, seed + 4); M.paint(q > 0.5 ? 0xb46c48 : 0x89472e, 0.92, 'concrete');
        if (r === rows - 1) { if (q < 0.5) reliefMan(M, x, y + 0.04, rh * 0.86, 0.14, hash(i, 8)); else if (q < 0.7) discZ(M, x, y + rh * 0.55, rh * 0.32, 0.14, 10); else { M.tri([x - 0.3, y + rh * 0.5, 0.14], [x + 0.02, y + rh * 0.42, 0.14], [x - 0.02, y + rh * 0.62, 0.14]); M.tri([x - 0.02, y + rh * 0.62, 0.14], [x + 0.02, y + rh * 0.42, 0.14], [x + 0.32, y + rh * 0.72, 0.14]); } }
        else if (r === rows - 2) { for (const d of [-0.24, 0.2]) reliefMan(M, x + d, y, rh * 0.95, 0.13 + (d > 0 ? 0.02 : 0), hash(i + (d > 0 ? 50 : 0), 6)); }
        else if (v < 0.4) { M.quad([x - 0.38, y + rh * 0.4, 0.14], [x - 0.22, y + rh * 0.18, 0.14], [x + 0.24, y + rh * 0.18, 0.14], [x + 0.4, y + rh * 0.42, 0.14]); M.tri([x - 0.1, y + rh * 0.45, 0.14], [x + 0.2, y + rh * 0.45, 0.14], [x + 0.02, y + rh * 0.92, 0.14]); }
        else for (let k = 0; k < 3; k++) front(M, x - 0.36 + k * 0.26, x - 0.22 + k * 0.26, y + rh * 0.12, y + rh * (0.5 + hash(i * 9 + k, seed) * 0.4), 0.13);
      }
    }
    M.lit(null);
  },
  /** Rows of small lamps let into paving. a: count x, count z, step x, step z */
  'parks-lights'(M, p) { const [nx, nz, dx, dz] = p.a!; if (M.far) return; M.lit([0, 0.3, 0]); M.paint(0xf2f4e6, 0.4, 'plain', 0, 0.5); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = (i - (nx - 1) / 2) * dx, z = (j - (nz - 1) / 2) * dz; M.quad([x - 0.12, 0.012, z + 0.12], [x + 0.12, 0.012, z + 0.12], [x + 0.12, 0.012, z - 0.12], [x - 0.12, 0.012, z - 0.12]); } },
  /** Ring of falling water with its pool. a: ring radius, drop, pool radius */
  'parks-fall'(M, p) {
    const [r, h, R] = p.a!; M.kind('main'); M.paint(0x33565c, 0.08, 'plain', 0.2); discY(M, 0, 0, 0, R, 24); M.kind('detail'); M.paint(0xdcebec, 0.15, 'plain', 0, 0.22);
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + hash(i) * 0.1, x = Math.sin(a) * r, z = Math.cos(a) * r, w = 0.02 + hash(i, 1) * 0.035; M.sub(x, 0, z, a, 0, 0, () => front(M, -w, w, 0, h, 0, true)); }
    M.paint(0xc9dcdd, 0.2); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; M.lathe(Math.sin(a) * r, 0, Math.cos(a) * r, [[0.22, 0.01], [0.05, 0.1]], 5); }
  },
  /** Standing glass sheet with a grey archive picture. a: width, height, picture 0-3 */
  'parks-panel'(M, p) {
    const [w, h, v] = p.a!; M.kind('main'); M.paint(0x1f2223, 0.3); M.box(0, 0.12, 0, w, h, 0.07); M.paint(0x565b5b, 0.4, 'metal', 0.4); for (const s of [-1, 1]) M.box(s * (w / 2 - 0.1), 0, 0, 0.08, h + 0.2, 0.3, 'y');
    if (M.far) return; M.kind('detail'); const H = h - 0.3, y0 = 0.27, W = w / 2 - 0.22, g = (c: number, e = 0.12) => M.paint((c << 16) | (c << 8) | (c - 4), 0.35, 'plain', 0, e);
    for (const s of [1, -1]) M.sub(0, 0, 0, s > 0 ? 0 : Math.PI, 0, 0, () => {
      M.lit([0, h * 0.6, 0.5]); g(0x9a); front(M, -W, W, y0 + H * 0.45, y0 + H, 0.045); g(0x5c); front(M, -W, W, y0, y0 + H * 0.45, 0.045);
      if (v % 4 === 0) { g(0x30); M.quad([-W * 0.7, y0 + H * 0.4, 0.05], [-W * 0.4, y0 + H * 0.24, 0.05], [W * 0.4, y0 + H * 0.24, 0.05], [W * 0.75, y0 + H * 0.42, 0.05]); g(0xc4); M.tri([-W * 0.2, y0 + H * 0.4, 0.05], [W * 0.42, y0 + H * 0.4, 0.05], [0, y0 + H * 0.88, 0.05]); }
      else if (v % 4 === 1) { for (let i = 0; i < 9; i++) { g(0x24 + ((hash(i, v) * 40) | 0)); reliefMan(M, -W * 0.88 + (i * W * 1.76) / 8, y0 + H * 0.06, H * (0.42 + hash(i, 7) * 0.16), 0.05 + (i % 2) * 0.006, hash(i, 4)); } }
      else if (v % 4 === 2) { g(0x3a); for (let i = 0; i < 6; i++) front(M, -W + i * W * 0.34, -W + i * W * 0.34 + W * 0.26, y0 + H * 0.4, y0 + H * (0.55 + hash(i, 3) * 0.35), 0.05); g(0xb8); M.quad([-W * 0.3, y0, 0.052], [W * 0.3, y0, 0.052], [W * 0.04, y0 + H * 0.42, 0.052], [-W * 0.04, y0 + H * 0.42, 0.052]); }
      else { g(0xcc); discZ(M, W * 0.4, y0 + H * 0.74, H * 0.12, 0.05, 14); g(0x2e); for (let i = 0; i < 7; i++) M.quad([-W + i * W * 0.3, y0 + H * 0.1, 0.05], [-W + i * W * 0.3 + 0.04, y0 + H * 0.1, 0.05], [-W + i * W * 0.3 + 0.12, y0 + H * 0.62, 0.05], [-W + i * W * 0.3 + 0.08, y0 + H * 0.62, 0.05]); }
    }); M.lit(null);
  },
  /** Shikha Chirantan: faceted granite block and the eternal flame. */
  'parks-flame'(M, p) {
    M.kind('main'); M.paint(0x57555a, 0.3); M.lathe(0, 0, 0, [[1.25, 0], [1.25, 0.18], [1.05, 0.24], [1.05, 0.82], [0.78, 1.02], [0.5, 1.04]], 8, false, Math.PI / 8); M.paint(0x8a6a3a, 0.35, 'metal', 0.6); M.lathe(0, 1.02, 0, [[0.2, 0], [0.42, 0.16], [0.44, 0.22], [0.3, 0.2], [0, 0.16]], 12);
    const F = (w: number, h: number, a: number, c: number, e: number, b: number) => { M.paint(c, 1, 'plain', 0, e); M.sub(0, 1.16, 0, a, 0, 0, () => { const o: [number, number][] = [[0.35, 0], [1, 0.24], [0.8, 0.5], [0.36, 0.76], [0.02, 1]]; for (let i = 0; i < 4; i++) { const [r0, y0] = o[i], [r1, y1] = o[i + 1], c0 = b * y0 * y0, c1 = b * y1 * y1; M.quad([c0 - r0 * w, y0 * h, 0], [c0 + r0 * w, y0 * h, 0], [c1 + r1 * w, y1 * h, 0], [c1 - r1 * w, y1 * h, 0], { both: true }); } }); };
    for (let i = 0; i < 3; i++) F(0.26, 0.95 + i * 0.1, (i * Math.PI) / 3 + 0.2, 0xff7a1e, 0.85, 0.12 - i * 0.1); for (let i = 0; i < 2; i++) F(0.14, 0.62, i * 1.5 + 0.7, 0xffd257, 1, 0.05); void p;
  },
  /** Tall ribbed temple spire on a ring of scalloped vaults. a: height to the tip, half width of the canopy ring, spring height of the canopies */
  'parks-kali'(M, p) {
    const [H, R, y0] = p.a!; M.kind('main'); const n = M.far ? 8 : 16, C = 0xe59a72, rise = 1.15;
    // canopies: three on every side, arch edges outward
    const bay = (2 * R) / 3, dep = R * 0.62;
    for (let s = 0; s < 4; s++) M.sub(0, y0, 0, (s * Math.PI) / 2, 0, 0, () => {
      for (let i = 0; i < 3; i++) {
        const cx = -R + (i + 0.5) * bay, k = M.far ? 5 : 9, P = (q: number, z: number, g: number): V => { const u = -1 + (2 * q) / k; return [cx + u * (bay / 2 + g * 0.25), Math.pow(Math.max(0, 1 - u * u), 0.8) * (rise + g) + g * 0.3, z]; };
        for (let q = 0; q < k; q++) { M.paint(0xc8743f, 0.85, 'tile'); M.quad(P(q, R + 0.35, 0.14), P(q + 1, R + 0.35, 0.14), P(q + 1, R - dep, 0.14), P(q, R - dep, 0.14)); M.paint(0xf0dfc0, 0.9, 'plaster'); M.quad(P(q + 1, R + 0.3, 0), P(q, R + 0.3, 0), P(q, R - dep, 0), P(q + 1, R - dep, 0)); M.paint(0xe2b48c, 0.85); M.quad(P(q, R + 0.35, -0.06), P(q + 1, R + 0.35, -0.06), P(q + 1, R + 0.35, 0.14), P(q, R + 0.35, 0.14)); }
        M.paint(0xf0dfc0, 0.9, 'plaster'); M.box(cx - bay / 2, -0.28, R - 0.1, 0.34, 0.3, 0.8);
      }
    });
    // stepped drum, then the spire
    M.paint(0xf0dfc0, 0.9, 'plaster'); const b = R * 0.62; M.lathe(0, y0 + 0.4, 0, [[b * 1.08, 0], [b * 1.08, 1.5], [b * 0.96, 1.7], [b * 0.96, 2.3]], 8, false, Math.PI / 8);
    if (!M.far) for (let i = 0; i < 8; i++) M.sub(0, y0 + 2.2, 0, (i * TAU) / 8, 0, 0, () => { const z = b * 0.92, w = b * 0.36, k = 6; M.paint(0xc8743f, 0.85, 'tile'); for (let q = 0; q < k; q++) { const P = (u: number, d: number): V => [u * w, 0.35 + headAt(1, u) * 0.75, z + d], a0 = -1 + (2 * q) / k, a1 = -1 + (2 * (q + 1)) / k; M.quad(P(a0, 0.25), P(a1, 0.25), P(a1, -1.1), P(a0, -1.1)); M.paint(0xf2d9b4, 0.9); M.quad([a0 * w, 0, z + 0.25], [a1 * w, 0, z + 0.25], P(a1, 0.25), P(a0, 0.25)); M.paint(0xc8743f, 0.85, 'tile'); } });
    const ys = y0 + 2.7, S = H - ys - 1.7, r = b * 0.88, prof: [number, number][] = [[r, 0], [r * 0.97, S * 0.08], [r * 0.8, S * 0.3], [r * 0.56, S * 0.56], [r * 0.3, S * 0.82], [r * 0.12, S]];
    M.paint(C, 0.85, 'plaster'); M.lathe(0, ys, 0, prof, n);
    M.paint(0xf1c39d, 0.85); for (let i = 0; i < n; i += M.far ? 2 : 1) { const a = (i / n) * TAU; for (let j = 0; j < prof.length - 1; j++) { const [r0, h0] = prof[j], [r1, h1] = prof[j + 1], w0 = r0 * 0.07 + 0.03, w1 = r1 * 0.07 + 0.03, q = 1.05; M.sub(0, ys, 0, a, 0, 0, () => M.quad([-w0, h0, r0 * q], [w0, h0, r0 * q], [w1, h1, r1 * q], [-w1, h1, r1 * q])); } }
    for (let i = 1; i < 6; i++) { const t = i / 6.4, j = prof.findIndex((q) => q[1] > S * t), [r0, h0] = prof[j - 1], [r1, h1] = prof[j], rr = r0 + ((r1 - r0) * (S * t - h0)) / (h1 - h0); M.paint(0xd98558, 0.85); M.cyl(0, ys + S * t, 0, rr * 1.09, rr * 1.06, 0.22, n, 1, false); }
    M.paint(0xd8a838, 0.35, 'metal', 0.6); M.lathe(0, ys + S - 0.1, 0, [[r * 0.13, 0], [r * 0.24, 0.3], [r * 0.24, 0.45], [0.12, 0.62], [0.26, 0.86], [0.08, 1.1], [0.03, 1.8]], 8);
  },
  /** Small temple tower with a curved, ribbed roof. a: side, wall height, roof height. m walls */
  'parks-temple'(M, p) {
    const [s, h, r] = p.a!; M.kind('main'); M.mat(p.m ?? 'plasterCream', 1); M.box(0, 0, 0, s, h, s, 'y'); M.paint(0xd8814f, 0.85); for (const y of [h - 0.12, h * 0.12]) M.box(0, y, 0, s + 0.3, 0.16, s + 0.3);
    M.paint(0xe3a071, 0.85, 'plaster'); const q = s * 0.6; M.lathe(0, h, 0, [[q, 0], [q * 0.98, r * 0.18], [q * 0.8, r * 0.45], [q * 0.5, r * 0.75], [q * 0.22, r * 0.92]], 8, false, Math.PI / 8); M.paint(0xc8743f, 0.85); M.lathe(0, h + r * 0.92, 0, [[q * 0.34, 0], [q * 0.4, r * 0.05], [q * 0.18, r * 0.1]], 10); M.paint(0xd8a838, 0.35, 'metal', 0.6); M.lathe(0, h + r, 0, [[0.12, 0], [0.22, 0.2], [0.05, 0.45], [0, 1]], 7);
    M.kind('detail'); for (let a = 0; a < 4; a++) M.sub(0, 0, 0, (a * Math.PI) / 2, 0, 0, () => { M.paint(a ? 0x4c3a2c : 0x6a3b20, 0.8); front(M, -s * 0.2, s * 0.2, 0.15, h * 0.62, s / 2 + 0.03); M.paint(0xf3dcae, 0.85); for (const x of [-1, 1]) M.box(x * s * 0.25, 0.1, s / 2 + 0.05, 0.16, h * 0.66, 0.12, 'z'); M.box(0, h * 0.64, s / 2 + 0.06, s * 0.62, 0.18, 0.16, 'z'); M.tri([-s * 0.31, h * 0.7, s / 2 + 0.08], [s * 0.31, h * 0.7, s / 2 + 0.08], [0, h * 0.9, s / 2 + 0.08]); });
  },
  /** Lotus pads and flowers on water. a: radius, count */
  'parks-lotus'(M, p) { const [R, n] = p.a!; M.kind('detail'); M.lit([0, 0.3, 0]); for (let i = 0; i < n; i++) { const a = hash(i, 1) * TAU, r = Math.sqrt(hash(i, 2)) * R, x = Math.cos(a) * r, z = Math.sin(a) * r, s = 0.22 + hash(i, 3) * 0.3; M.paint([0x4e7a45, 0x5d8a4c, 0x3f6a42][i % 3], 0.7); discY(M, x, 0.02 + (i % 4) * 0.004, z, s, 7); if (i % 4 === 0) { M.paint(i % 8 ? 0xe9a6bd : 0xf3e4ea, 0.7); M.lathe(x, 0.03, z, [[0.03, 0], [0.13, 0.12], [0.1, 0.2]], 6); } } M.lit(null); },
};
