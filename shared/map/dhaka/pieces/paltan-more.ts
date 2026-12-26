/** Small Paltan pieces: veranda posts, post office counters, rolled pitch covers, deep window frames, advertising boards, hawkers' umbrellas. */
import type { V } from '../../structures/mesh';
import { rnd, type Piece } from '../../structures/pieces';

const PI = Math.PI, TAU = PI * 2;
export const MORE_PIECES: Record<string, Piece> = {
  /** Row of veranda posts with a beam. a: width, height, bays, post size, style (0 plain, 1 pointed arches between), beam height */
  'paltan-posts'(M, p) {
    const [w, h, n, s, style = 0, bh = 0.32] = p.a!, bw = w / n; M.kind('main'); M.mat(p.m ?? 'plasterWhite', p.tint ?? 1);
    for (let i = 0; i <= n; i++) M.box(-w / 2 + s / 2 + (i * (w - s)) / n, 0, -s / 2, s, h, s, 'yY'); M.box(0, h - bh, -s / 2, w, bh, s + 0.04);
    if (style) for (let i = 0; i < n; i++) { const c = -w / 2 + s / 2 + ((i + 0.5) * (w - s)) / n, a = (w - s) / n / 2 - s / 2, q = M.far ? 2 : 5, y0 = h - bh - a * 1.05, z = -s * 0.25; for (const e of [-1, 1]) for (let j = 0; j < q; j++) { const f = (t: number): V => { const u = t / q, x = 1 - u * 0.5 - 0.5 * u * u; return [c + e * a * (1 - u), y0 + a * 1.05 * Math.sqrt(1 - x * x), z]; }, A = f(j), C = f(j + 1); M.quad(e > 0 ? [C[0], C[1], z] : [A[0], A[1], z], e > 0 ? [A[0], A[1], z] : [C[0], C[1], z], [e > 0 ? A[0] : C[0], h - bh, z], [e > 0 ? C[0] : A[0], h - bh, z], { both: true }); } }
  },
  /** Post office counter with wire glass and numbered windows. a: length, windows */
  'paltan-teller'(M, p) {
    const [len, n] = p.a!, bw = len / n; M.kind('main'); M.mat('woodDark', 1.1, 'grain'); M.box(0, 0, 0, len, 1.02, 0.55); M.mat('tile', 1); M.box(0, 1.02, 0.05, len + 0.1, 0.06, 0.72);
    M.mat('wood', 0.9, 'grain'); M.box(0, 1.98, 0, len, 0.1, 0.1); for (let i = 0; i <= n; i++) M.box(-len / 2 + i * bw, 1.08, 0, 0.09, 0.92, 0.09, 'yY');
    const names = (p.t ?? '').split('|'); for (let i = 0; i < n; i++) if (names[i]) M.sign('~' + names[i], -len / 2 + (i + 0.5) * bw, 2.08, 0.06, Math.min(1.4, bw * 0.8), 0.32); if (M.far) return;
    M.kind('cut'); M.mat('metal', 0.9, 'net'); for (let i = 0; i < n; i++) { const x = -len / 2 + (i + 0.5) * bw; M.quad([x - bw / 2, 1.42, 0], [x + bw / 2, 1.42, 0], [x + bw / 2, 1.98, 0], [x - bw / 2, 1.98, 0], { both: true }); }
    M.kind('fine'); for (let i = 0; i < n * 2; i++) { const x = -len / 2 + 0.4 + (i * (len - 0.8)) / (n * 2 - 1); M.paint([0xe3d6b6, 0xb23a30, 0xd9d9d2][i % 3], 0.9); M.box(x, 1.08, -0.14, 0.3, 0.05 + rnd(p, i) * 0.12, 0.22, 'y'); }
  },
  /** Rolled pitch cover on the grass. a: length, radius */
  'paltan-roll'(M, p) {
    const [len, r] = p.a!; M.kind('main'); M.mat(p.m ?? 'clothBlue', p.tint ?? 1); M.sub(0, r, 0, 0, 0, PI / 2, () => M.cyl(0, -len / 2, 0, r, r, len, M.far ? 8 : 14, 0));
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const q = r * (1 - i * 0.3); M.paint(i % 2 ? 0x1d2a36 : 0xcfcabd, 0.9); const n = 10, x = s * (len / 2 + i * 0.012); for (let j = 0; j < n; j++) { const a = (j / n) * TAU, b = ((j + 1) / n) * TAU, A: V = [x, r + Math.sin(a) * q, Math.cos(a) * q], C: V = [x, r + Math.sin(b) * q, Math.cos(b) * q]; if (s > 0) M.tri([x, r, 0], C, A); else M.tri([x, r, 0], A, C); } }
    if (M.far) return; M.kind('detail'); M.mat('clothYellow', 0.9); for (const u of [-0.32, 0.32]) M.sub(u * len, r, 0, 0, 0, PI / 2, () => M.cyl(0, -0.05, 0, r + 0.015, r + 0.015, 0.1, 14, 0));
  },
  /** Wall of deep box window frames with upright fins (press club). a: width, height, bays, storeys, depth */
  'paltan-frames'(M, p) {
    const [w, h, n, s, d] = p.a!, bw = w / n, bh = h / s; M.kind('main');
    for (let j = 0; j < s; j++) for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * bw, y = j * bh; M.paint(0x33464c, 0.3); M.quad([x - bw * 0.36, y + bh * 0.24, 0.03], [x + bw * 0.36, y + bh * 0.24, 0.03], [x + bw * 0.36, y + bh * 0.84, 0.03], [x - bw * 0.36, y + bh * 0.84, 0.03]); if (M.far) continue; M.mat(p.m ?? 'plasterWhite', p.tint ?? 1); M.box(x, y + bh * 0.84, d / 2, bw * 0.86, 0.12, d, 'z'); M.box(x, y + bh * 0.16, d / 2, bw * 0.86, 0.12, d, 'z'); for (const q of [-1, 1]) M.box(x + q * bw * 0.4, y + bh * 0.2, d / 2, 0.12, bh * 0.64, d, 'zyY'); }
    M.mat(p.m ?? 'plasterWhite', (p.tint ?? 1) * 1.04); for (let i = 0; i <= n; i++) M.box(-w / 2 + i * bw, 0, 0.1, 0.16, h, 0.24, 'zyY');
  },
  /** Hawker's round umbrella over a low table. a: radius, colour index */
  'paltan-umbrella'(M, p) {
    const [r, c] = p.a!, hues = [[0xb5322a, 0xe8dfc8], [0x23567c, 0xe8dfc8], [0x2c6b45, 0xe2b13c], [0xd9822b, 0xe8dfc8]][(c | 0) % 4], n = 8; M.kind('main');
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; M.paint(hues[i % 2], 0.9, 'cloth'); M.quad([Math.sin(a) * r, 2.02, Math.cos(a) * r], [Math.sin(b) * r, 2.02, Math.cos(b) * r], [0, 2.62, 0], [0, 2.62, 0], { both: true }); }
    M.mat('metal', 0.8); M.bar([0, 0, 0], [0, 2.6, 0], 0.03, 5); M.mat('wood', 0.95, 'grain'); M.box(0, 0.62, 0.35, 1.5, 0.06, 0.85); if (M.far) return; for (const x of [-0.65, 0.65]) for (const z of [0, 0.7]) M.box(x, 0, z, 0.06, 0.62, 0.06, 'yY');
    M.kind('detail'); for (let i = 0; i < 18; i++) { M.paint([0xc33b2f, 0xe0b23f, 0x2e6e9c, 0xe9e3d3, 0x3a7a4e, 0x2a2c2e][(rnd(p, i) * 6) | 0], 0.8); const s = 0.1 + rnd(p, i + 30) * 0.08; M.box(-0.62 + (i % 6) * 0.25, 0.68, 0.06 + ((i / 6) | 0) * 0.27, s * 1.2, s * 0.7, s, 'y'); }
  },
  /** Mown grass. a: width, depth */
  'paltan-lawn'(M, p) { const [w, d] = p.a!; M.kind('main'); M.paint(0x5f7f3b, 0.98, 'plaster'); M.quad([-w / 2, 0.05, d / 2], [w / 2, 0.05, d / 2], [w / 2, 0.05, -d / 2], [-w / 2, 0.05, -d / 2]); },
  /** National flag on a pole. a: pole height */
  'paltan-flag'(M, p) {
    const h = p.a![0], n = M.far ? 1 : 5, w = 2, t = 1.2; M.kind('main'); M.paint(0xe6e4dc, 0.5, 'metal', 0.2); M.bar([0, 0, 0], [0, h, 0], 0.045, 5); const z = (u: number) => Math.sin(u * 5) * 0.12 * u; M.paint(0x0b5a41, 0.9, 'cloth');
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; M.quad([a * w, h - t - 0.1, z(a)], [b * w, h - t - 0.1, z(b)], [b * w, h - 0.1, z(b)], [a * w, h - 0.1, z(a)], { both: true }); }
    M.paint(0xc22b33, 0.9, 'cloth'); const q = M.far ? 6 : 12; for (const s of [-1, 1]) for (let i = 0; i < q; i++) { const a = (i / q) * TAU, b = ((i + 1) / q) * TAU, P = (g: number): V => { const x = 0.45 * w + Math.cos(g) * 0.4; return [x, h - t / 2 - 0.1 + Math.sin(g) * 0.4, z(x / w) + s * 0.02]; }, c: V = [0.45 * w, h - t / 2 - 0.1, z(0.45) + s * 0.02]; if (s > 0) M.tri(c, P(a), P(b)); else M.tri(c, P(b), P(a)); }
  },
  /** Old bookseller's lane: piles of books on a table and hanging magazines. a: length */
  'paltan-books'(M, p) {
    const w = p.a![0]; M.kind('main'); M.mat('wood', 0.9, 'grain'); M.box(0, 0.6, 0, w, 0.05, 0.9); for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) M.box(x, 0, 0, 0.08, 0.6, 0.8, 'yY'); if (M.far) { [0xa83c30, 0xd8b64c, 0x2f5f86, 0xe6dcc4].forEach((c, i) => { M.paint(c, 0.85); M.box((i - 1.5) * (w - 0.2) / 4, 0.65, 0, (w - 0.2) / 4, 0.14 + (i % 3) * 0.05, 0.75, 'y'); }); return; }
    M.kind('detail'); const cs = [0xa83c30, 0xd8b64c, 0x2f5f86, 0xe6dcc4, 0x3c7a50, 0x7a3f66, 0xd87a34]; for (let i = 0; i < w / 0.27; i++) for (let j = 0; j < 3; j++) { let y = 0.65; const k = 2 + ((rnd(p, i * 7 + j) * 5) | 0); for (let q = 0; q < k; q++) { M.paint(cs[(i + j * 2 + q * 3) % 7], 0.85); M.box(-w / 2 + 0.2 + i * 0.27, y, -0.28 + j * 0.28, 0.2, 0.045, 0.25, 'y'); y += 0.046; } }
  },
};
