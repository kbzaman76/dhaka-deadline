import type { Piece } from '../../structures/pieces';
import type { V } from '../../structures/mesh';
import { discY, discZ, front, hash, reliefMan, TAU } from './parks-lib';
/** Extra props for the court files (same rules as structures/pieces.ts). Every name starts with 'court-'. */
export const COURT_PIECES: Record<string, Piece> = {
  /** Shells of the Three Leaders' mausoleum: tall pointed arches whose crowns lean out front and back. a: bays, bay width, height, foot depth, lean */
  'court-hypar'(M, p) {
    const [bays, bw, H, d0, lean] = p.a!, nu = M.far ? 6 : 14, nv = M.far ? 2 : 5; M.kind('main'); M.paint(0xe9e4d8, 0.85);
    const f = (u: number) => { const q = Math.abs(((u + 1) % 2 + 2) % 2 - 1); return 1 - Math.pow(q, 1.6); }, P = (b: number, u: number, v: number, s: number): V => { const h = f(u) * (H * 0.68 + H * 0.32 * Math.pow(v, 1.5)); return [(b + u / 2) * bw, h, s * v * (d0 + lean * Math.pow(h / H, 1.15))]; };
    for (let b = 0; b < bays; b++) {
      const c = b - (bays - 1) / 2, u0 = b === 0 ? -1.42 : -1, u1 = b === bays - 1 ? 1.42 : 1, n = Math.round((nu * (u1 - u0)) / 2);
      for (const s of [1, -1]) for (let i = 0; i < n; i++) { const a = u0 + ((u1 - u0) * i) / n, e = u0 + ((u1 - u0) * (i + 1)) / n;
        for (let j = 0; j < nv; j++) { const q: V[] = [P(c, a, j / nv, s), P(c, e, j / nv, s), P(c, e, (j + 1) / nv, s), P(c, a, (j + 1) / nv, s)]; if (s > 0) q.reverse(); M.quad(q[0], q[1], q[2], q[3], { both: true }); }
        const A = P(c, a, 1, s), B = P(c, e, 1, s), D = (v: V): V => [v[0], Math.max(0, v[1] - 0.34), v[2] - s * 0.05]; if (s > 0) M.quad(D(A), D(B), B, A, { both: true }); else M.quad(D(B), D(A), A, B, { both: true }); }
    }
    for (let i = 0; i <= bays; i++) M.box((i - bays / 2) * bw, 0, 0, 0.62, 1.1, d0 * 2 + 0.5, 'y');
  },
  /** White marble grave with a raised kerb. */
  'court-tomb'(M, p) { void p; M.kind('main'); M.paint(0xeae6dc, 0.35); M.box(0, 0, 0, 1.5, 0.35, 2.7, 'y'); M.box(0, 0.35, 0, 1.05, 0.3, 2.2, 'y'); M.paint(0xd7d2c6, 0.4); M.box(0, 0.65, -0.95, 0.9, 0.62, 0.14, 'y'); },
  /** Moder Gorob: five bronze heads on a flared round base before a tall terracotta slab. */
  'court-gorob'(M, p) {
    void p; M.kind('main'); M.mat('plasterWhite', 1); M.lathe(0, 0, 0, [[2.5, 0], [2.5, 0.25], [1.7, 0.4], [1.5, 1.1], [1.95, 1.45], [1.95, 1.6], [0, 1.6]], 18); M.paint(0x9c5638, 0.92); M.cyl(0, 0.55, 0, 1.68, 1.58, 0.42, 18, 0);
    M.paint(0x9c5638, 0.92); M.box(0, 1.6, -0.75, 2.5, 3.9, 0.3, 'y'); M.mat('plasterWhite', 1); for (const [x, h] of [[-1.42, 3.2], [1.42, 2.7], [-1.68, 2.1], [1.68, 1.6]]) M.box(x, 1.6, -0.8, 0.28, h, 0.34, 'y');
    M.paint(0x7d6040, 0.5, 'plain', 0.25); const B = (x: number, y: number, z: number, s: number) => M.sub(x, y, z, x * -0.25, 0, 0, () => {
      M.sub(0, 0, 0, 0, 0, 0, () => { const T = (a: number, b: number, y0: number, a2: number, b2: number, y1: number) => { const q: V[] = [[-a, y0, b], [a, y0, b], [a, y0, -b], [-a, y0, -b]], w: V[] = [[-a2, y1, b2], [a2, y1, b2], [a2, y1, -b2], [-a2, y1, -b2]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; M.quad(q[i], q[j], w[j], w[i]); } }; T(0.16 * s, 0.1 * s, 0, 0.36 * s, 0.17 * s, 0.24 * s); T(0.36 * s, 0.17 * s, 0.24 * s, 0.3 * s, 0.15 * s, 0.42 * s); T(0.3 * s, 0.15 * s, 0.42 * s, 0.09 * s, 0.09 * s, 0.5 * s); });
      M.lathe(0, 0.46 * s, 0, [[0.09 * s, 0], [0.09 * s, 0.1 * s]], 8, true); M.lathe(0, 0.54 * s, 0.02 * s, [[0.06 * s, 0], [0.13 * s, 0.07 * s], [0.155 * s, 0.2 * s], [0.15 * s, 0.31 * s], [0.09 * s, 0.4 * s], [0, 0.43 * s]], 10, true); M.box(0, 0.67 * s, 0.17 * s, 0.045 * s, 0.1 * s, 0.07 * s); M.box(0, 0.78 * s, 0.155 * s, 0.2 * s, 0.03 * s, 0.05 * s); for (const e of [-1, 1]) M.box(e * 0.155 * s, 0.68 * s, 0, 0.03 * s, 0.1 * s, 0.07 * s);
    });
    M.mat('plasterWhite', 0.96); for (const [x, h] of [[-1.05, 0.5], [-0.52, 0.95], [0, 1.4], [0.52, 0.95], [1.05, 0.5]]) M.cyl(x, 1.6, x ? 0.35 - Math.abs(x) * 0.12 : 0.15, 0.24, 0.24, h, 8, 1); M.paint(0x7d6040, 0.5, 'plain', 0.25); for (const [x, h] of [[-1.05, 0.5], [-0.52, 0.95], [0, 1.4], [0.52, 0.95], [1.05, 0.5]]) B(x, 1.6 + h, x ? 0.35 - Math.abs(x) * 0.12 : 0.15, 1.05);
    M.kind('detail'); M.paint(0xb87350, 0.9); for (let i = 0; i < 6; i++) reliefMan(M, -1 + i * 0.4, 3.9, 0.75, -0.58, hash(i, 3)); for (let i = 0; i < 5; i++) front(M, -0.95 + i * 0.45, -0.65 + i * 0.45, 5, 5.25, -0.58);
  },
  /** Round moon in relief on a gable. a: radius */
  'court-moon'(M, p) { const r = p.a![0]; M.kind('main'); M.paint(0xc9c2b2, 0.9); discZ(M, 0, 0, r, 0.03, 18); M.paint(0xf0ebdf, 0.8); discZ(M, 0, 0, r * 0.86, 0.06, 18); M.paint(0xd8d1c0, 0.9); for (const [x, y, q] of [[-0.25, 0.2, 0.2], [0.2, -0.1, 0.26], [-0.1, -0.35, 0.14]]) discZ(M, x * r, y * r, q * r, 0.075, 10); },
  /** Metal water lily fountain for the Supreme Court forecourt. a: height */
  'court-lily'(M, p) {
    const h = p.a![0]; M.kind('main'); M.paint(0x4d7f5c, 0.45, 'metal', 0.3); M.lathe(0, 0, 0, [[0.5, 0], [0.12, 0.3], [0.09, h * 0.7]], 8);
    const F = (x: number, y: number, z: number, s: number, c: number) => { for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) M.sub(x, y, z, ((i + r * 0.5) / 8) * TAU, 0, 0, () => { M.paint(r ? 0xf1ede2 : c, 0.4); const o = r ? 0.55 : 0.95; M.quad([-0.13 * s, 0.06 * s, 0.12 * s], [0.13 * s, 0.06 * s, 0.12 * s], [0.2 * s, 0.3 * s, o * 0.62 * s], [-0.2 * s, 0.3 * s, o * 0.62 * s], { both: true }); M.tri([-0.2 * s, 0.3 * s, o * 0.62 * s], [0.2 * s, 0.3 * s, o * 0.62 * s], [0, (r ? 0.95 : 0.62) * s, o * s], true); }); };
    F(0, h * 0.7, 0, 1.5, 0xe9e4d8); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, x = Math.sin(a) * 2, z = Math.cos(a) * 2; M.paint(0x4d7f5c, 0.45, 'metal', 0.3); M.bar([x, 0, z], [x, 0.7, z], 0.04, 4); F(x, 0.65, z, 0.62, 0xe8b9c4); M.paint(0x5a8a57, 0.6); discY(M, x * 1.4, 0.08, z * 1.4, 0.5, 9); }
  },
  /** Leaping hilsa on a wave: the fish fountain. a: length of the fish */
  'court-fish'(M, p) {
    const L = p.a![0], F = (x: number, y: number, z: number, ry: number, rz: number, s: number) => M.sub(x, y, z, ry, 0, rz, () => { const n = 9, W = (t: number) => Math.sin(Math.PI * Math.pow(t, 0.72)) * 0.17 * s + 0.012; M.paint(0xb9c4c8, 0.25, 'metal', 0.55); M.sub(0, 0, 0, 0, 0, Math.PI / 2, () => { const pr: [number, number][] = []; for (let i = 0; i <= n; i++) pr.push([W(i / n), (i / n) * s]); const m = 8; for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = (i / m) * TAU, b = ((i + 1) / m) * TAU, Q = (q: number, k: number): V => [Math.sin(q) * pr[k][0] * 1.25, pr[k][1], Math.cos(q) * pr[k][0] * 0.55]; M.quad(Q(a, j), Q(b, j), Q(b, j + 1), Q(a, j + 1)); } }); M.paint(0x8d9aa0, 0.35, 'metal', 0.5); M.tri([-s * 0.98, 0, 0], [-s * 1.24, s * 0.2, 0], [-s * 1.12, 0, 0], true); M.tri([-s * 0.98, 0, 0], [-s * 1.12, 0, 0], [-s * 1.24, -s * 0.2, 0], true); M.tri([-s * 0.36, s * 0.18, 0], [-s * 0.62, s * 0.15, 0], [-s * 0.56, s * 0.34, 0], true); M.paint(0x15181a, 0.2); for (const z of [-1, 1]) discZ(M, -s * 0.13, s * 0.04, s * 0.022, z * s * 0.066, 6, true); });
    M.kind('main'); M.paint(0x5f9bab, 0.3); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; M.bar([0, 0, 0], [Math.sin(a) * 0.5, L * 0.36, Math.cos(a) * 0.5], 0.1, 5); } F(L * 0.42, L * 0.62, 0, 0, -0.55, L); F(-0.2, L * 0.36, L * 0.32, 2.3, -0.7, L * 0.6); F(0, L * 0.4, -L * 0.34, 4.1, -0.6, L * 0.55);
    M.kind('detail'); M.paint(0xdcebec, 0.15, 'plain', 0, 0.15); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, R = 2; for (let q = 0; q < 4; q++) { const t = q / 4, e = (q + 1) / 4, H = (k: number) => 1.6 * 4 * k * (1 - k) + 0.05; M.bar([Math.sin(a) * R * (1 - t * 0.7), H(t), Math.cos(a) * R * (1 - t * 0.7)], [Math.sin(a) * R * (1 - e * 0.7), H(e), Math.cos(a) * R * (1 - e * 0.7)], 0.022, 3); } }
  },
  /** Office slab with red and white bands and upright fins. a: width, depth, height, floors */
  'court-bands'(M, p) {
    const [w, d, h, n] = p.a!, fh = h / n; M.kind('main');
    for (let a = 0; a < 4; a++) M.sub(0, 0, 0, (a * Math.PI) / 2, 0, 0, () => { const W = a % 2 ? d : w, z = (a % 2 ? w : d) / 2; for (let i = 0; i < n; i++) { const y = i * fh; M.mat('plasterWhite', 0.98); front(M, -W / 2, W / 2, y, y + fh * 0.2, z + 0.12); M.paint(0xa8402f, 0.8, 'plaster'); front(M, -W / 2, W / 2, y + fh * 0.2, y + fh * 0.4, z + 0.12); M.quad([-W / 2, y + fh * 0.4, z + 0.12], [W / 2, y + fh * 0.4, z + 0.12], [W / 2, y + fh * 0.4, z], [-W / 2, y + fh * 0.4, z]); M.paint(i % 3 ? 0x41565f : 0x4c636c, 0.16, 'plain', 0.15); front(M, -W / 2, W / 2, y + fh * 0.4, y + fh, z + 0.02); }
      M.mat('plasterWhite', 1); const k = Math.round(W / 2.6); for (let i = 0; i <= k; i++) M.box(-W / 2 + (i * W) / k, fh, z + 0.22, 0.2, h - fh, 0.44, 'z'); M.kind('detail'); M.paint(0xdfe2de, 0.5); const m = k * 2; for (let i = 0; i < m; i++) if (i % 2) for (let q = 1; q < Math.min(n, 6); q++) front(M, -W / 2 + (i * W) / m - 0.03, -W / 2 + (i * W) / m + 0.03, q * fh + fh * 0.4, (q + 1) * fh, z + 0.05); M.kind('main'); });
  },
  /** White space-frame canopy on slim posts. a: width along x, depth, height, posts (0/1) */
  'court-canopy'(M, p) {
    const [w, d, h, posts] = p.a!, nx = Math.max(2, Math.round(w / 1.8)), nz = Math.max(1, Math.round(d / 1.8)), ax = w / nx, az = d / nz, r = M.far ? 0.05 : 0.035; M.kind('main'); M.paint(0xe9ebe6, 0.55); M.box(0, h + 0.62, 0, w + 0.5, 0.07, d + 0.5);
    for (let i = 0; i <= nx; i++) M.box(-w / 2 + i * ax, h + 0.52, 0, 0.09, 0.09, d); for (let j = 0; j <= nz; j++) M.box(0, h + 0.5, -d / 2 + j * az, w, 0.09, 0.09);
    if (posts) for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) for (const z of [-d / 2 + 0.3, d / 2 - 0.3]) M.cyl(x, 0, z, 0.11, 0.11, h, 8, 0);
    M.kind('detail'); M.lit([0, h, d / 2 + 0.5]); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = -w / 2 + (i + 0.5) * ax, z = -d / 2 + (j + 0.5) * az; for (const sx of [-1, 1]) for (const sz of [-1, 1]) M.bar([x, h, z], [x + (sx * ax) / 2, h + 0.52, z + (sz * az) / 2], r, 3); if (i < nx - 1) M.bar([x, h, z], [x + ax, h, z], r, 3); if (j < nz - 1) M.bar([x, h, z], [x, h, z + az], r, 3); }
  },
  /** Row of folding theatre seats facing +Z with an aisle in the middle. a: total length, aisle width */
  'court-seats'(M, p) { const [L, g] = p.a!, s = 0.62, n = Math.floor((L - g) / 2 / s); for (const e of [-1, 1]) { const c = e * (g / 2 + (n * s) / 2); M.kind('main'); M.paint(0x8e2f2b, 0.9, 'cloth'); M.box(c, 0.4, 0.05, n * s, 0.13, 0.46); M.box(c, 0.5, -0.24, n * s, 0.46, 0.1); M.kind('detail'); M.paint(0x2c2624, 0.7); for (let i = 0; i <= n; i++) M.box(e * (g / 2 + i * s), 0, 0, 0.07, 0.66, 0.5, 'y'); } },
  /** Duronto: children running with a hoop, in dark bronze. */
  'court-duronto'(M, p) {
    void p; M.kind('main'); M.mat('concrete', 1.05); M.lathe(0, 0, 0, [[2, 0], [2, 0.3], [1.7, 0.45], [0, 0.45]], 14); M.paint(0x6b5033, 0.45, 'metal', 0.4);
    const kid = (x: number, z: number, h: number, lean: number) => { M.sub(x, 0.45, z, 0, 0, -lean, () => { M.bar([0, h * 0.42, 0], [0.24 * h, h * 0.2, 0.05], 0.055, 5); M.bar([0.24 * h, h * 0.2, 0.05], [0.12 * h, 0.02, 0.05], 0.045, 5); M.bar([0, h * 0.42, 0], [-0.22 * h, h * 0.24, -0.05], 0.055, 5); M.bar([-0.22 * h, h * 0.24, -0.05], [-0.42 * h, h * 0.22, -0.05], 0.045, 5); M.lathe(0, h * 0.4, 0, [[0.09, 0], [0.11, h * 0.15], [0.13, h * 0.33], [0.05, h * 0.42]], 7, true); M.lathe(0, h * 0.8, 0, [[0.04, 0], [0.1, h * 0.05], [0.11, h * 0.12], [0, h * 0.2]], 7, true); M.bar([0.02, h * 0.72, 0.12], [0.36 * h, h * 0.62, 0.14], 0.035, 4); M.bar([-0.02, h * 0.72, -0.12], [-0.28 * h, h * 0.56, -0.16], 0.035, 4); }); };
    kid(-0.35, 0, 1.35, 0.2); kid(-1.15, 0.45, 1.1, 0.25); const R = 0.5; for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, b = ((i + 1) / 14) * TAU; M.bar([0.85 + Math.cos(a) * R, 0.98 + Math.sin(a) * R, 0], [0.85 + Math.cos(b) * R, 0.98 + Math.sin(b) * R, 0], 0.03, 4); }
  },
};
