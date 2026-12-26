/** Pieces of Ramna Park, Shishu Park, the tennis complex and Dhaka Club. */
import type { Piece } from '../../structures/pieces';
import type { V } from '../../structures/mesh';
import { discY, discZ, front, hash, TAU } from './parks-lib';

const LEAF = [0x6d8a36, 0x819c40, 0x5a7830, 0x93a84c, 0x4c6829];
export const RAMNA_PIECES: Record<string, Piece> = {
  /** The old banyan of Batamul: many-stemmed trunk, hanging roots, wide flat crown. a: crown radius, height */
  'parks-banyan'(M, p) {
    const [R, H] = p.a!; M.kind('main'); M.paint(0x75655a, 0.95, 'grain');
    M.lathe(0, 0, 0, [[1.9, 0], [1.25, 0.5], [1.02, 1.4], [0.98, 2.6], [1.25, 3.6], [0.5, 4.8]], 11, true);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + hash(i, 1) * 0.4, r = 0.85 + hash(i, 2) * 0.5; M.bar([Math.sin(a) * (r + 0.55), 0, Math.cos(a) * (r + 0.55)], [Math.sin(a) * r * 0.75, 3.4, Math.cos(a) * r * 0.75], 0.2 + hash(i, 3) * 0.14, 5); }
    const tips: V[] = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.3, r = R * (0.45 + hash(i, 4) * 0.3), t: V = [Math.sin(a) * r, H * (0.5 + hash(i, 5) * 0.16), Math.cos(a) * r]; tips.push(t); M.bar([Math.sin(a) * 0.5, 3.2, Math.cos(a) * 0.5], t, 0.24, 5); }
    M.kind('detail'); for (const [i, t] of tips.entries()) if (i % 2 === 0) for (let q = 0; q < 3; q++) M.bar([t[0] * (0.62 + q * 0.1), t[1] * 0.8, t[2] * (0.62 + q * 0.1)], [t[0] * (0.62 + q * 0.1) + 0.1, q ? 1.9 + hash(i, q) : 0, t[2] * (0.62 + q * 0.1)], q ? 0.03 : 0.09, 4);
    // crown: clumps of drooping leaves round dark hearts
    const n = 30; for (let i = 0; i < n; i++) {
      const a = i * 2.399, d = Math.sqrt((i + 0.4) / n), x = Math.sin(a) * d * R * 0.86, z = Math.cos(a) * d * R * 0.86, y = H * (0.6 + 0.32 * (1 - d * d)) + (hash(i, 6) - 0.5) * 1.1, s = R * (0.25 + hash(i, 7) * 0.09);
      M.kind('main'); M.lit([x, y + s, z]); M.paint(0x33491f, 0.95); const e = M.far ? 0.5 : 0.62, N = M.far ? 50 : 104; M.lathe(x, y - s * 0.3 * e, z, [[0.05, 0], [s * 0.8 * e, s * 0.16], [s * e, s * 0.42 * e], [s * 0.7 * e, s * 0.8 * e], [0.02, s * e]], 7, true, hash(i, 8));
      if (!M.far) M.kind('detail');
      for (let q = 0; q < N; q++) {
        const t = (q + 0.5) / N, el = Math.asin(1 - t * 1.96), b = q * 2.39996 + i, c = Math.cos(el), nx = Math.sin(b) * c, ny = Math.sin(el), nz = Math.cos(b) * c, L = (0.62 + hash(q, i + 3) * 0.4) * (M.far ? 1.65 : 1), w = L * 0.24, j = 0.86 + hash(q, i + 20) * 0.22;
        const px = x + nx * s * j, py = y + s * 0.12 + ny * s * 0.72 * j, pz = z + nz * s * j, tw = b + (hash(q, i + 5) - 0.5) * 1.6, dx = Math.sin(tw) * 0.86, dz = Math.cos(tw) * 0.86, dy = -0.42 + ny * 0.35 + (hash(q, i + 6) - 0.5) * 0.4, sx = Math.cos(tw), sz = -Math.sin(tw);
        M.paint(LEAF[(hash(q, i + 11) * 5) | 0], 0.85); M.quad([px, py, pz], [px + dx * L * 0.5 + sx * w, py + dy * L * 0.4 - 0.03, pz + dz * L * 0.5 + sz * w], [px + dx * L, py + dy * L, pz + dz * L], [px + dx * L * 0.5 - sx * w, py + dy * L * 0.4 - 0.03, pz + dz * L * 0.5 - sz * w], { both: true });
      }
      M.lit(null);
    }
  },
  /** Overhead water tank on a ring of columns. a: height, tank radius */
  'parks-tank'(M, p) {
    const [H, R] = p.a!, y = H - R * 1.5; M.kind('main'); M.mat('concrete', 1.02); M.cyl(0, 0, 0, 0.7, 0.7, y + 0.4, 10, 0); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; M.box(Math.sin(a) * R * 0.8, 0, Math.cos(a) * R * 0.8, 0.36, y + 0.4, 0.36, 'yY'); }
    M.mat('concrete', 0.92); for (const q of [0.36, 0.7]) M.lathe(0, y * q, 0, [[R * 0.72, 0], [R * 0.9, 0], [R * 0.9, 0.35], [R * 0.72, 0.35]], 8, false, TAU / 16);
    M.mat('plasterWhite', 0.98); M.lathe(0, y, 0, [[0.6, 0], [R * 0.9, 0.15], [R, R * 0.35], [R, R * 1.1], [R * 1.08, R * 1.12], [R * 1.08, R * 1.2], [R * 0.6, R * 1.42], [0, R * 1.5]], 20, false); M.paint(0x3d6f8e, 0.8); M.cyl(0, y + R * 0.72, 0, R + 0.02, R + 0.02, R * 0.18, 20, 0);
  },
  /** Children's slide. */
  'parks-slide'(M, p) { void p; M.kind('main'); M.paint(0xb23b2c, 0.5, 'metal'); M.quad([-0.3, 0.25, 2.1], [0.3, 0.25, 2.1], [0.3, 2, -0.5], [-0.3, 2, -0.5], { both: true }); for (const s of [-1, 1]) M.quad([s * 0.32, 0.25, 2.1], [s * 0.32, 2, -0.5], [s * 0.32, 2.25, -0.5], [s * 0.32, 0.5, 2.1], { both: true }); M.paint(0xe0b03a, 0.5, 'metal'); M.box(0, 1.95, -0.85, 0.8, 0.07, 0.75); for (const x of [-0.36, 0.36]) { M.bar([x, 0, -1.7], [x, 2, -1.2], 0.035); M.bar([x, 0, -0.5], [x, 2.8, -0.5], 0.035); M.bar([x, 1.95, -1.2], [x, 2.8, -1.2], 0.03); } M.kind('detail'); for (let i = 1; i < 7; i++) M.bar([-0.36, i * 0.28, -1.7 + i * 0.07], [0.36, i * 0.28, -1.7 + i * 0.07], 0.022, 4); },
  /** Pair of swings. */
  'parks-swings'(M, p) { void p; M.kind('main'); M.paint(0x34719a, 0.5, 'metal'); M.bar([-2, 2.5, 0], [2, 2.5, 0], 0.05, 6); for (const x of [-2, 2]) for (const z of [-0.9, 0.9]) M.bar([x, 0, z], [x, 2.5, 0], 0.045, 5); M.kind('detail'); for (const [x, a] of [[-0.9, 0.12], [0.9, -0.2]]) { M.paint(0x555, 0.6, 'metal'); for (const s of [-0.24, 0.24]) M.bar([x + s, 2.5, 0], [x + s, 0.55, a * 2], 0.012, 3); M.paint(0xc0912f, 0.8); M.box(x, 0.5, a * 2, 0.6, 0.05, 0.26); } },
  /** Ferris wheel in faded paint, cabins hanging. a: radius, hub height. Turns in the x-y plane. */
  'parks-ferris'(M, p) {
    const [R, hy] = p.a!, n = 14, D = 1.1; M.kind('main'); M.paint(0x7f8f98, 0.55, 'metal', 0.3); for (const z of [-D - 0.6, D + 0.6]) for (const x of [-R * 0.5, R * 0.5]) M.bar([x, 0, z * 1.5], [0, hy, z], 0.16, 5); M.bar([0, hy, -D - 0.7], [0, hy, D + 0.7], 0.24, 8); for (const z of [-1, 1]) M.bar([-R * 0.27, hy * 0.45, z * 2.1], [R * 0.27, hy * 0.45, z * 2.1], 0.08, 4);
    const P = (i: number, r: number, z: number): V => { const a = ((i + 0.25) / n) * TAU; return [Math.sin(a) * r, hy + Math.cos(a) * r, z]; };
    for (const z of [-D, D]) for (let i = 0; i < n; i++) { M.paint(0xc9573c, 0.6, 'metal', 0.15); M.bar(P(i, R, z), P(i + 1, R, z), 0.075, 4); M.paint(0xd9b24a, 0.6, 'metal', 0.15); M.bar([0, hy, z * 0.6], P(i, R, z), 0.05, 4); if (!M.far) { M.bar(P(i, R * 0.62, z * 0.84), P(i + 1, R * 0.62, z * 0.84), 0.035, 3); } }
    for (let i = 0; i < n; i++) { const [x, y] = P(i, R, 0); M.paint([0xb5422f, 0x3b7a9c, 0xd3a33c, 0x4c8a5e][i % 4], 0.65, 'metal', 0.1); M.lathe(x, y - 1.75, 0, [[0.35, 0], [0.72, 0.2], [0.78, 0.75]], 6, false); M.lathe(x, y - 0.55, 0, [[0.95, 0], [0.1, 0.45]], 6, false); M.paint(0x59646a, 0.6, 'metal'); M.bar([x, y, -D], [x, y, D], 0.05, 4); if (!M.far) for (let q = 0; q < 3; q++) { const a = (q / 3) * TAU; M.bar([x + Math.sin(a) * 0.7, y - 1, Math.cos(a) * 0.7], [x + Math.sin(a) * 0.7, y - 0.5, Math.cos(a) * 0.7], 0.025, 3); } }
  },
  /** Umbrella swing ride: tall post, striped cap, chairs on chains. a: height, cap radius */
  'parks-flyers'(M, p) { const [H, R] = p.a!, n = 16; M.kind('main'); M.paint(0xc8b98e, 0.7, 'metal'); M.lathe(0, 0, 0, [[1.5, 0], [1.5, 0.7], [0.6, 0.9], [0.45, H]], 10); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, A: V = [Math.sin(a) * R, H - 0.9, Math.cos(a) * R], B: V = [Math.sin(b) * R, H - 0.9, Math.cos(b) * R]; M.paint(i % 2 ? 0xd9c7a0 : 0xa8452f, 0.75); M.tri(A, B, [0, H + 1.2, 0]); M.paint(0x8a7a58, 0.8); M.tri(B, A, [0, H - 0.5, 0]); M.paint(i % 2 ? 0x3d7795 : 0xd8a63c, 0.7); M.quad([A[0], A[1] - 0.55, A[2]], [B[0], B[1] - 0.55, B[2]], B, A, { both: true }); } M.kind('detail'); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, x = Math.sin(a) * R * 0.92, z = Math.cos(a) * R * 0.92; M.paint(0x555, 0.6, 'metal'); M.bar([x, H - 1, z], [x, 1.3, z], 0.015, 3); M.paint([0xb5422f, 0x3b7a9c, 0xd3a33c][i % 3], 0.6); M.box(x, 0.85, z, 0.42, 0.06, 0.42); M.box(x, 0.9, z, 0.42, 0.45, 0.05); } },
  /** Three-sided entrance pylon of Shishu Park in green and orange. a: height */
  'parks-pylon'(M, p) { const H = p.a![0]; M.kind('main'); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU, b = ((i + 1) / 3) * TAU, r = H * 0.2, A: V = [Math.sin(a) * r, 0, Math.cos(a) * r], B: V = [Math.sin(b) * r, 0, Math.cos(b) * r], L = (v: V, t: number): V => [v[0] * (1 - t), H * t, v[2] * (1 - t)]; const c = [0x2f7d57, 0xd4762c, 0xe6ddc4, 0x2f7d57, 0xd4762c]; for (let q = 0; q < 5; q++) { M.paint(c[(q + i) % 5], 0.7, 'metal'); M.quad(L(A, q / 5), L(B, q / 5), L(B, (q + 1) / 5), L(A, (q + 1) / 5)); } } },
  /** Little closed train on its loop. a: carriages */
  'parks-toytrain'(M, p) { const n = p.a![0]; M.kind('main'); M.paint(0x4a4a46, 0.8, 'metal'); for (const x of [-0.32, 0.32]) M.box(x, 0, 0, 0.07, 0.1, n * 2.3 + 4, 'y'); for (let i = 0; i < n; i++) { const z = ((n - 1) / 2 - i) * 2.25; M.paint(i ? [0xb5422f, 0x3b7a9c, 0xd3a33c][i % 3] : 0x2f7d57, 0.6, 'metal'); M.box(0, 0.22, z, 1.1, 0.62, 1.95); if (i) { M.paint(0xe2d8bd, 0.7); M.box(0, 1.75, z, 1.2, 0.08, 2); for (const x of [-0.5, 0.5]) for (const q of [-0.85, 0.85]) M.box(x, 0.84, z + q, 0.05, 0.92, 0.05, 'yY'); } else { M.box(0, 0.84, z - 0.5, 1.1, 1, 0.9); M.paint(0xd4762c, 0.6); M.cyl(0, 0.84, z + 0.55, 0.16, 0.22, 0.7, 8, 1); M.box(0, 1.84, z - 0.5, 1.25, 0.08, 1.05); } } },
  /** Hard tennis court: a: width, length, colour (0 blue, 1 green). Long side along z, net in the middle */
  'parks-court'(M, p) {
    const [w, l, c] = p.a!, y = 0.05; M.kind('main'); const F = (x0: number, x1: number, z0: number, z1: number, q: number) => M.quad([x0, q, z1], [x1, q, z1], [x1, q, z0], [x0, q, z0]); M.paint(c ? 0x9a4f35 : 0x3f7a55, 0.9, 'concrete'); F(-w / 2, w / 2, -l / 2, l / 2, y); const W = w * 0.36, L = l * 0.385; M.paint(c ? 0x3f7a55 : 0x3a6f9a, 0.9, 'concrete'); F(-W, W, -L, L, y + 0.012);
    M.kind('detail'); M.lit([0, 1, 0]); M.paint(0xf0eee4, 0.8); const t = 0.05; for (const x of [-W, -W * 0.75, W * 0.75, W]) F(x - t / 2, x + t / 2, -L, L, y + 0.022); for (const z of [-L, L]) F(-W, W, z - t / 2, z + t / 2, y + 0.022); for (const z of [-L * 0.54, L * 0.54]) F(-W * 0.75, W * 0.75, z - t / 2, z + t / 2, y + 0.022); F(-t / 2, t / 2, -L * 0.54, L * 0.54, y + 0.022);
    M.paint(0x2c3a34, 0.6, 'metal'); for (const s of [-1, 1]) M.bar([s * (W + 0.3), 0, 0], [s * (W + 0.3), 1.12, 0], 0.045, 6); M.paint(0xe8e6da, 0.8); M.box(0, 0.98, 0, 2 * W + 0.6, 0.07, 0.03); M.kind('cut'); M.paint(0x30383a, 0.9, 'net'); front(M, -W - 0.3, W + 0.3, 0.08, 0.98, 0);
  },
  /** Umpire's high chair. */
  'parks-umpire'(M, p) { void p; M.kind('main'); M.paint(0xe6e2d4, 0.6, 'metal'); for (const x of [-0.35, 0.35]) for (const z of [-0.45, 0.45]) M.bar([x * 1.3, 0, z * 1.3], [x, 1.7, z], 0.035, 4); M.box(0, 1.7, 0, 0.8, 0.07, 0.8); M.box(0, 1.75, -0.36, 0.8, 0.7, 0.06); void discY; void discZ; },
};
