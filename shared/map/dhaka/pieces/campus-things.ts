/** Objects of the campus: the Minar's frames, stalls, reliefs, small things people know. */
import type { Mesher, V } from '../../structures/mesh';
import { rnd, type Piece } from '../../structures/pieces';
import { keep, limb } from './campus-figures';

const TAU = Math.PI * 2;
const MARI = [0xe88a1e, 0xf0b429, 0xe9e2d0, 0xb3202c, 0xd9558a, 0xf2c94c];
const BOOK = [0xa33b2c, 0x2f5f86, 0xd9a13a, 0xe6dfcd, 0x3f7a57, 0x6d4a7c, 0x24303a, 0xc9693a, 0x8fa7b0, 0xe9e3d4];
/** Upright frame like a door: two posts and a head. */
const frame = (M: Mesher, w: number, h: number, t: number, d: number) => { for (const s of [-1, 1]) M.box(s * (w / 2 - t / 2), 0, 0, t, h, d, 'y'); M.box(0, h - t, 0, w - 2 * t, t, d, 'xX'); };

export const THING_PIECES: Record<string, Piece> = {
  /** The five frames and the red disc, standing on the platform, facing +Z. Natural size. */
  'campus-minar'(M) {
    M.kind('main'); const W = () => M.paint(0xf1eee6, 0.62, 'plaster');
    // tallest: three uprights whose heads bow forward and carry one beam
    const w = 6.2, t = 0.72, d = 0.62, hb = 6.6, H = 10.2, f = 2.35; W();
    for (const x of [-w / 2 + t / 2, 0, w / 2 - t / 2]) {
      M.box(x, 0, 0, t, hb, d, 'yY'); const a: V[] = [[x - t / 2, hb, d / 2], [x + t / 2, hb, d / 2], [x + t / 2, hb, -d / 2], [x - t / 2, hb, -d / 2]], b: V[] = [[x - t / 2, H, f + d / 2], [x + t / 2, H, f + d / 2], [x + t / 2, H, f - d / 2], [x - t / 2, H, f - d / 2]];
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; M.quad(a[i], a[j], b[j], b[i]); }
    }
    M.sub(0, H, f, 0, 0, 0, () => M.box(0, 0, 0, w, 0.5, 0.75));
    M.kind('detail'); M.paint(0xd8d5cc, 0.5, 'metal', 0.2);
    if (!M.far) for (const s of [-1, 1]) for (let i = 1; i <= 6; i++) { const x = s * (t / 2 + ((w / 2 - t * 1.5) * i) / 7); M.bar([x, 0, 0], [x, hb, 0], 0.022, 4); M.bar([x, hb, 0], [x, H, f], 0.022, 4); }
    for (const y of [hb, 8.4]) { const z = y > hb ? ((y - hb) / (H - hb)) * f : 0; M.bar([-w / 2, y, z], [w / 2, y, z], 0.03, 4); }
    // two and two lower frames, stepping down and turning in
    M.kind('main'); W();
    for (const s of [-1, 1]) { M.sub(s * 5.9, 0, 0.9, -s * 0.3, 0, 0, () => frame(M, 1.75, 7.1, 0.42, 0.5)); M.sub(s * 8.4, 0, 2.3, -s * 0.52, 0, 0, () => frame(M, 1.65, 4.9, 0.4, 0.48)); }
    // the red sun behind
    M.sub(0, 4.6, -1.25, 0, 0, 0, () => { const r = 4.45, n = M.far ? 20 : 40; M.lit([0, 2, 1.5]); M.paint(0xb8161c, 0.8, 'cloth'); keep(M, true); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; M.tri([0, 0, 0.08], [Math.cos(a) * r, Math.sin(a) * r, 0.08], [Math.cos(b) * r, Math.sin(b) * r, 0.08]); M.tri([0, 0, -0.08], [Math.cos(b) * r, Math.sin(b) * r, -0.08], [Math.cos(a) * r, Math.sin(a) * r, -0.08]); M.quad([Math.cos(a) * r, Math.sin(a) * r, 0.08], [Math.cos(a) * r, Math.sin(a) * r, -0.08], [Math.cos(b) * r, Math.sin(b) * r, -0.08], [Math.cos(b) * r, Math.sin(b) * r, 0.08]); } keep(M, false); M.lit(null); });
    M.mat('metal', 0.6); for (const x of [-2.4, 2.4]) M.bar([x, 0, -1.5], [x, 4.4, -1.35], 0.06, 5);
  },
  /** Red paved square opening like a fan toward +Z, with white rays. a: width near, width far, depth, rays */
  'campus-fan'(M, p) {
    const [w0, w1, d, n] = p.a!, P = (u: number, v: number, y: number): V => [u * (w0 + (w1 - w0) * v), y, v * d]; M.kind('main'); M.mat('tile', 0.92); const c = M.far ? 2 : 4; for (let i = 0; i < c; i++) for (let j = 0; j < 2; j++) M.quad(P(-0.5 + i / c, (j + 1) / 2, 0.03), P(-0.5 + (i + 1) / c, (j + 1) / 2, 0.03), P(-0.5 + (i + 1) / c, j / 2, 0.03), P(-0.5 + i / c, j / 2, 0.03));
    M.paint(0xe9e2d2, 0.9, 'plaster'); keep(M, true); for (let i = 0; i <= n; i++) { const u = -0.5 + i / n, e = 0.09; const a = P(u, 1, 0.045), b = P(u, 0, 0.045); M.quad([a[0] - e, a[1], a[2]], [a[0] + e, a[1], a[2]], [b[0] + e, b[1], b[2]], [b[0] - e, b[1], b[2]]); } keep(M, false);
  },
  /** White edging lines up a broad flight of steps rising toward -Z. a: width, rise, run, rays */
  'campus-steplines'(M, p) { const [w, h, r, n] = p.a!; M.kind('main'); M.paint(0xe9e2d2, 0.9, 'plaster'); const st = M.far ? 1 : Math.round(h / 0.18), dy = h / st, dz = r / st; keep(M, true); for (let i = 0; i <= n; i++) { const x = -w / 2 + (i * w) / n, e = 0.09; if (M.far) { M.quad([x - e, 0.06, r / 2], [x + e, 0.06, r / 2], [x + e, h + 0.05, -r / 2], [x - e, h + 0.05, -r / 2]); continue; } for (let q = 0; q < st; q++) { const z = r / 2 - q * dz, y = (q + 0.5) * dy + 0.012; M.quad([x - e, y - dy, z + 0.012], [x + e, y - dy, z + 0.012], [x + e, y, z + 0.012], [x - e, y, z + 0.012]); M.quad([x - e, y, z + 0.012], [x + e, y, z + 0.012], [x + e, y, z - dz], [x - e, y, z - dz]); } } keep(M, false); },
  /** Round painted alpona on the ground. a: radius */
  'campus-alpona'(M, p) {
    const [r] = p.a!; M.kind('main'); M.lit([0, 0.5, 0]); const R = (r0: number, r1: number, c: number, y: number, n = 28) => { M.paint(c, 0.92); keep(M, true); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; M.quad([Math.sin(a) * r1, y, Math.cos(a) * r1], [Math.sin(b) * r1, y, Math.cos(b) * r1], [Math.sin(b) * r0, y, Math.cos(b) * r0], [Math.sin(a) * r0, y, Math.cos(a) * r0]); } keep(M, false); };
    R(r * 0.9, r, 0xf0ece0, 0.022); R(r * 0.2, r * 0.3, 0xf0ece0, 0.022); R(0.001, r * 0.14, 0xd9a13a, 0.022, 10); if (M.far) { R(r * 0.5, r * 0.62, 0xf0ece0, 0.022, 14); return; }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, S = Math.sin(a), C = Math.cos(a), P = (u: number, v: number): V => [S * u * r + C * v * r, 0.024, C * u * r - S * v * r]; M.paint(i % 2 ? 0xf0ece0 : 0xd9a13a, 0.92); M.quad(P(0.34, 0), P(0.58, -0.1), P(0.84, 0), P(0.58, 0.1), { both: true }); }
  },
  /** Flower shop: tin kiosk hung with marigold strings, buckets of roses and gladioli. a: width, seed. Counter side +Z. */
  'campus-flowers'(M, p) {
    const [w, v] = p.a!, d = 1.9, h = 2.45; M.kind('main'); M.mat(v % 2 ? 'tinBlue' : 'tinGreen', 0.95); M.box(0, 0, -d / 2 + 0.04, w, h, 0.06); for (const s of [-1, 1]) M.box(s * (w / 2 - 0.03), 0, -0.1, 0.06, h, d - 0.2);
    M.mat('tinRust', 1); M.quad([-w / 2 - 0.15, h - 0.12, d / 2 + 0.75], [w / 2 + 0.15, h - 0.12, d / 2 + 0.75], [w / 2 + 0.15, h + 0.3, -d / 2 - 0.1], [-w / 2 - 0.15, h + 0.3, -d / 2 - 0.1], { both: true });
    M.mat('wood', 0.9); M.box(0, 0, 0.25, w - 0.2, 0.62, 0.9); M.box(0, 0.62, -0.05, w - 0.2, 0.4, 0.3); M.box(0, 1.02, -0.3, w - 0.2, 0.4, 0.3);
    M.lit([0, 1.6, d / 2 + 0.6]);
    // strings on a rail under the eave
    const n = Math.round(w / (M.far ? 0.34 : 0.15)); for (let i = 0; i < n; i++) { const x = -w / 2 + 0.12 + ((i + 0.5) * (w - 0.24)) / n, c = MARI[(Math.floor(i / 3) * 5 + v + (i % 7 === 0 ? 2 : 0)) % 6], l = 0.75 + rnd(p, i) * 0.6, z = d / 2 + 0.5; if (Math.abs(x) < 0.5 && !M.far) continue; M.paint(c, 0.9, 'burlap'); if (M.far) { M.box(x, h - 0.15 - l, z, 0.26, l, 0.1, 'yYzxX'); continue; } M.lathe(x, h - 0.12 - l, z, [[0.0, 0], [0.05, 0.05], [0.042, l * 0.5], [0.045, l]], 5, true); }
    // heaps and rings on the counter, buckets in front
    M.kind('detail'); for (let i = 0; i < Math.round(w / 0.42); i++) { const x = -w / 2 + 0.35 + i * 0.42; M.paint(MARI[(i * 3 + v) % 6], 0.92, 'burlap'); if (i % 3 === 2) M.lathe(x, 0.62, 0.42, [[0.2, 0], [0.22, 0.05], [0.13, 0.1], [0.12, 0]], 9, true); else M.lathe(x, 0.62, 0.42, [[0.2, 0], [0.15, 0.12], [0, 0.2]], 8, true); }
    for (let i = 0; i < Math.round(w / 0.55); i++) {
      const x = -w / 2 + 0.4 + i * 0.55, row = i % 2, z = row ? -0.05 : d / 2 + 0.05, y = row ? 1.02 : 0; M.paint([0x2f6ea1, 0xb8432f, 0x3f7f55, 0xdadfe0][(i + v) % 4], 0.5); M.lathe(x, y, z, [[0.13, 0], [0.17, 0.3], [0.15, 0.3]], 8); M.paint(0x4f7034, 0.9); M.lathe(x, y + 0.28, z, [[0.1, 0], [0.24, 0.42]], 7);
      const c = [0xb3202c, 0xe9e2d0, 0xd9558a, 0xf2c94c, 0xb86ad0][(i * 2 + v) % 5]; for (let q = 0; q < (M.far ? 0 : 9); q++) { const a = q * 2.4, r = 0.24 * Math.sqrt(q / 9); M.paint(c, 0.85); M.lathe(x + Math.cos(a) * r, y + 0.66 + (0.26 - r) * 0.6, z + Math.sin(a) * r, [[0.0, 0], [0.065, 0.05], [0.0, 0.11]], 5, true); }
    }
  },
  /** Wall of second-hand books behind a plank table, under a tarpaulin. a: width, seed */
  'campus-books'(M, p) {
    const [w, v] = p.a!, h = 2.1; M.kind('main'); M.mat('woodDark', 0.9); M.box(0, 0, -0.42, w, h, 0.1); M.box(0, 0, 0.35, w - 0.1, 0.55, 0.8);
    M.lit([0, 1.4, 1]);
    const rows = 7; for (let r = 0; r < rows; r++) { const y = 0.06 + r * 0.29; if (M.far) { const n = Math.ceil(w / 0.8); for (let i = 0; i < n; i++) { M.paint(BOOK[(r * 3 + i * 7 + v) % 10], 0.85); M.box(-w / 2 + ((i + 0.5) * w) / n, y, -0.27, w / n, 0.26, 0.2, 'yYzxX'); } continue; } let x = -w / 2 + 0.03, i = 0; while (x < w / 2 - 0.1) { const b = 0.13 + rnd(p, r * 40 + i) * 0.17, n = 2 + ((rnd(p, r * 11 + i * 3) * 3) | 0); for (let q = 0; q < n; q++) { M.paint(BOOK[(rnd(p, r * 77 + i * 5 + q) * 10) | 0], 0.8); M.box(x + b / 2, y + (q * 0.26) / n, -0.27 + rnd(p, q + i) * 0.03, b - 0.015, 0.26 / n - 0.008, 0.2, 'yz'); } x += b; i++; } }
    M.kind('detail'); if (!M.far) for (let i = 0; i < w * 6; i++) { const x = -w / 2 + 0.2 + rnd(p, i + 300) * (w - 0.4), z = 0.1 + rnd(p, i + 500) * 0.5, hh = 0.06 + rnd(p, i + 700) * 0.24; for (let q = 0; q < 2; q++) { M.paint(BOOK[(rnd(p, i * 3 + q) * 10) | 0], 0.8); M.sub(x, 0.55 + q * hh, z, rnd(p, i + 900) * 0.5, 0, 0, () => M.box(0, 0, 0, 0.17, hh, 0.23, 'y')); } }
    M.kind('main'); M.lit(null); M.paint([0x2f6ea1, 0xd97d3a, 0x3f7f55, 0x8d97a0][v % 4], 0.9, 'cloth'); const Q = 4; for (let i = 0; i < Q; i++) { const x0 = -w / 2 - 0.1 + (i * (w + 0.2)) / Q, x1 = x0 + (w + 0.2) / Q, s = (u: number) => Math.sin((u / Q) * Math.PI) * -0.12; M.quad([x0, 2.12 + s(i), 1.35], [x1, 2.12 + s(i + 1), 1.35], [x1, 2.6, -0.5], [x0, 2.6, -0.5], { both: true }); } M.mat('bamboo', 0.9); for (const s of [-1, 1]) M.bar([s * (w / 2), 0, 1.3], [s * (w / 2), 2.12, 1.3], 0.03, 5);
  },
  /** Octagonal turret shaft with white string courses. a: radius, height, course heights... */
  'campus-shaft'(M, p) { const [r, h, ...ys] = p.a!; M.kind('main'); M.mat(p.m!, p.tint ?? 1); M.lathe(0, 0, 0, [[r * 1.12, 0], [r * 1.12, 0.5], [r, 0.62], [r, h]], 8, false, Math.PI / 8); M.mat('plasterWhite', 0.98); for (const y of ys) M.lathe(0, y, 0, [[r, 0], [r * 1.18, 0.06], [r * 1.18, 0.2], [r, 0.26]], 8, false, Math.PI / 8); M.kind('detail'); if (M.far) return; for (let i = 0; i < 8; i++) for (let q = 0; q <= ys.length - 1; q++) { const a = (i / 8) * TAU, y = q ? ys[q - 1] + 0.7 : 1.1; if (ys[q] - y < 1.4) continue; M.sub(Math.sin(a) * r * 0.93, y, Math.cos(a) * r * 0.93, a, 0, 0, () => { M.paint(0x4a2a22, 0.9); M.box(0, 0, 0, r * 0.32, Math.min(2.2, ys[q] - y - 0.5), 0.03, 'zyY'); }); } },
  /** Moulded frame round a square doorway, both faces, with an open pair of louvred leaves. a: width, height, wall thickness */
  'campus-doorway'(M, p) { const [w, h, t] = p.a!; M.mat(p.m!, p.tint ?? 1); for (const s of [-1, 1]) M.box(s * (w / 2 + 0.07), 0, -t / 2, 0.16, h, t + 0.12, 'y'); M.box(0, h, -t / 2, w + 0.36, 0.18, t + 0.14); if (M.far) return; M.mat('woodDark', 1.1, 'shutter'); for (const s of [-1, 1]) M.sub(s * (w / 2 - 0.02), 0.02, -t - 0.04, s * 1.35 + (s > 0 ? Math.PI : 0), 0, 0, () => M.box(w * 0.23, 0, 0, w * 0.46, h - 0.06, 0.045)); },
  /** Tables of the canteen and class benches: long bench desk. a: length */
  'campus-bench'(M, p) { const [l] = p.a!; M.mat('wood', 0.85); M.box(0, 0.7, 0, l, 0.05, 0.36); M.box(0, 0.42, 0.52, l, 0.05, 0.28); M.mat('woodDark', 0.9); for (const s of [-1, 1]) { M.box(s * (l / 2 - 0.12), 0, 0.2, 0.07, 0.7, 0.72, 'y'); } },
  /** Row of tip-up hall seats. a: length */
  'campus-seats'(M, p) { const [l] = p.a!, n = Math.max(1, Math.round(l / 0.6)); M.kind('main'); M.paint(0x7a2f2a, 0.9, 'cloth'); if (M.far) { M.box(0, 0.4, 0, l, 0.5, 0.2); return; } for (let i = 0; i < n; i++) { const x = -l / 2 + ((i + 0.5) * l) / n; M.paint(0x7a2f2a, 0.9, 'cloth'); M.box(x, 0.4, -0.05, 0.5, 0.1, 0.45); M.sub(x, 0.45, 0.2, 0, 0.18, 0, () => M.box(0, 0, 0, 0.5, 0.5, 0.08)); M.paint(0x33302c, 0.7); M.box(x - l / n / 2 + 0.02, 0, 0, 0.05, 0.62, 0.4, 'y'); } },
  /** River boat on a low stand: hull, bamboo hood, mast stump. a: length */
  'campus-boat'(M, p) {
    const [L] = p.a!, W = L * 0.17, n = M.far ? 6 : 12; M.kind('main'); M.paint(0x4a3526, 0.85, 'plank'); const S = (i: number) => { const t = -1 + (2 * i) / n; return { x: (t * L) / 2, w: W * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.6)) * 0.5 + 0.03, y: 0.75 + 0.95 * t * t * (t > 0 ? 1.15 : 0.9), b: 0.25 + 0.95 * Math.abs(t) ** 3 }; };
    keep(M, true); for (let i = 0; i < n; i++) { const a = S(i), b = S(i + 1); for (const s of [-1, 1]) { const q: V[] = [[a.x, a.b, 0], [b.x, b.b, 0], [b.x, b.y, s * b.w], [a.x, a.y, s * a.w]]; if (s > 0) M.quad(q[0], q[1], q[2], q[3], { both: true }); else M.quad(q[1], q[0], q[3], q[2], { both: true }); } } keep(M, false);
    M.paint(0x7a5a3a, 0.85, 'plank'); M.box(0, 0.72, 0, L * 0.6, 0.05, W * 0.8); M.mat('bamboo', 0.85); const K = 8, r = W * 0.5; for (let i = 0; i < K; i++) { const a = (i / K) * Math.PI, b = ((i + 1) / K) * Math.PI; M.quad([-L * 0.17, 0.8 + Math.sin(a) * r * 1.1, Math.cos(a) * r], [L * 0.17, 0.8 + Math.sin(a) * r * 1.1, Math.cos(a) * r], [L * 0.17, 0.8 + Math.sin(b) * r * 1.1, Math.cos(b) * r], [-L * 0.17, 0.8 + Math.sin(b) * r * 1.1, Math.cos(b) * r], { both: true }); }
    M.mat('wood', 0.7); for (const x of [-L * 0.25, L * 0.25]) M.box(x, 0, 0, 0.3, 0.36, W * 0.9, 'y');
  },
  /** Showcase with something small and old in it. a: seed */
  'campus-case'(M, p) { const v = p.a?.[0] ?? 0; M.mat('woodDark', 0.95); M.box(0, 0, 0, 1.4, 0.8, 0.7, 'y'); M.lit([0, 1.2, 0.6]); M.paint([0x6b6f68, 0xa8683c, 0x8d7a55, 0x3f4a44][v % 4], 0.8, 'concrete'); if (v % 3 === 0) M.lathe(0, 0.8, 0, [[0.12, 0], [0.2, 0.18], [0.09, 0.4], [0.14, 0.5]], 10, true); else if (v % 3 === 1) for (let i = 0; i < 3; i++) M.lathe(-0.42 + i * 0.42, 0.8, 0, [[0.09, 0], [0.15, 0.1], [0.06, 0.24], [0.1, 0.3]], 8, true); else { M.box(0, 0.8, 0, 0.42, 0.1, 0.3); M.lathe(0, 0.9, 0, [[0.13, 0], [0.1, 0.2], [0.13, 0.3], [0.05, 0.36], [0.09, 0.44], [0.07, 0.56], [0, 0.6]], 8, true); } M.paint(0xbfd4d6, 0.15, 'plain', 0.3); for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) M.bar([x * 0.68, 0.8, z * 0.33], [x * 0.68, 1.5, z * 0.33], 0.016, 4); M.box(0, 1.5, 0, 1.4, 0.03, 0.7); },
  /** Relief panel of slits and figures over Kala Bhaban's entrance. a: width, height */
  'campus-relief'(M, p) { const [w, h] = p.a!; M.kind('main'); M.mat('plasterWhite', 1.04); M.box(0, 0, 0.09, w, h, 0.18, 'z'); M.paint(0x3a3733, 0.9); const n = 5; for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) * w) / n; M.quad([x - 0.11, h * 0.08, 0.19], [x + 0.11, h * 0.08, 0.19], [x + 0.11, h * 0.92, 0.19], [x - 0.11, h * 0.92, 0.19]); } M.kind('detail'); if (M.far) return; M.mat('plasterWhite', 0.86); for (let i = 0; i < 16; i++) { const x = -w / 2 + 0.2 + rnd(p, i) * (w - 0.4), y = 0.3 + rnd(p, i + 30) * (h - 1); M.box(x, y, 0.2, 0.12 + rnd(p, i + 60) * 0.35, 0.12 + rnd(p, i + 90) * 0.5, 0.06, 'z'); } },
  /** Papier-mache mask or bird on a pole, left from the New Year procession. a: kind 0 owl, 1 tiger, 2 sun */
  'campus-mask'(M, p) {
    const v = p.a?.[0] ?? 0, C = [[0xe0a63a, 0xb8402f, 0x23262a], [0xd9772c, 0x23262a, 0xeee4cc], [0xb8402f, 0xf0b429, 0xeee4cc]][v % 3]; M.kind('main'); M.mat('bamboo', 0.9); M.bar([0, 0, 0], [0, 2.2, 0], 0.04, 5); M.lit([0, 2.6, 1]); M.paint(C[0], 0.85); M.sub(0, 2.6, 0, 0, Math.PI / 2, 0, () => M.lathe(0, -0.1, 0, [[0.75, 0], [0.72, 0.18], [0.45, 0.34], [0, 0.4]], v % 3 === 2 ? 14 : 12, true)); M.quad([0.74, 2.6, -0.1], [-0.74, 2.6, -0.1], [-0.5, 3.15, -0.1], [0.5, 3.15, -0.1], { both: true });
    if (v % 3 === 2) { M.paint(C[1], 0.85); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; M.tri([Math.cos(a - 0.15) * 0.72, 2.6 + Math.sin(a - 0.15) * 0.72, 0.02], [Math.cos(a + 0.15) * 0.72, 2.6 + Math.sin(a + 0.15) * 0.72, 0.02], [Math.cos(a) * 1.05, 2.6 + Math.sin(a) * 1.05, 0.02], true); } } else for (const s of [-1, 1]) { M.paint(C[1], 0.85); M.tri([s * 0.3, 3.15, 0], [s * 0.66, 2.95, 0], [s * 0.68, 3.45, 0], true); }
    if (M.far) return; for (const s of [-1, 1]) { M.paint(0xf3ecd8, 0.8); M.sub(s * 0.27, 2.72, 0.2, 0, Math.PI / 2, 0, () => M.lathe(0, 0, 0, [[0.21, 0], [0.18, 0.1], [0, 0.12]], 9)); M.paint(0x1c1d1f, 0.6); M.sub(s * 0.27, 2.72, 0.31, 0, Math.PI / 2, 0, () => M.lathe(0, 0, 0, [[0.09, 0], [0, 0.04]], 7)); } M.paint(C[2], 0.8); M.tri([-0.1, 2.58, 0.3], [0, 2.36, 0.42], [0.1, 2.58, 0.3], true); M.paint(C[1], 0.85); M.quad([-0.34, 2.26, 0.27], [0, 2.14, 0.3], [0.34, 2.26, 0.27], [0, 2.3, 0.32], { both: true });
  },
  /** Easel with a half finished painting. a: seed */
  'campus-easel'(M, p) { const v = p.a?.[0] ?? 0; M.mat('wood', 0.9); for (const s of [-1, 1]) M.bar([s * 0.38, 0, 0.16], [s * 0.08, 1.85, -0.05], 0.022, 4); M.bar([0, 0, -0.5], [0, 1.75, -0.05], 0.022, 4); M.paint(0xe9e2d0, 0.9, 'plaster'); M.sub(0, 0.72, 0.13, 0, -0.1, 0, () => { M.box(0, 0, 0, 0.92, 0.7, 0.04); for (let i = 0; i < 5; i++) { M.paint([0xb8402f, 0x2f6f8f, 0xe0a63a, 0x3f7f55, 0x2b2c2e][(i + v) % 5], 0.9); const x = -0.34 + rnd(p, i) * 0.5, y = 0.08 + rnd(p, i + 9) * 0.35; M.quad([x, y, 0.024 + i * 0.002], [x + 0.25, y + 0.04, 0.024 + i * 0.002], [x + 0.19, y + 0.24, 0.024 + i * 0.002], [x + 0.03, y + 0.19, 0.024 + i * 0.002]); } }); },
  /** Black banner or cloth sheet hung on the boundary railing. a: width, height, colour index */
  'campus-banner'(M, p) { const [w, h, c] = p.a!; M.paint([0xb8432f, 0x2f6ea1, 0xe2ad45, 0x4a8f63, 0xe8dfcc][c % 5], 0.95, 'cloth'); M.quad([-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0], { both: true }); if (p.t) M.sign('@' + p.t, 0, h * 0.2, 0.012, w * 0.92, h * 0.6); },
  /** Brick gate pier with a stone cap. a: height, side */
  'campus-pier'(M, p) { const [h, s] = p.a!; M.kind('main'); M.mat(p.m ?? 'brick', p.tint ?? 1); M.box(0, 0, 0, s, h, s, 'y'); M.mat('plasterWhite', 1); M.box(0, h, 0, s + 0.16, 0.14, s + 0.16); M.lathe(0, h + 0.14, 0, [[s * 0.3, 0], [s * 0.36, 0.16], [s * 0.22, 0.36], [0, 0.44]], 8, true); void limb; },
  /** Iron railing panel of a campus wall, brick dwarf wall below. a: length, height */
  'campus-railing'(M, p) { const [l, h] = p.a!; M.kind('main'); M.mat(p.m ?? 'brick', p.tint ?? 1); M.box(0, 0, 0, l, 0.6, 0.24, 'y'); M.mat('plasterWhite', 0.95); M.box(0, 0.6, 0, l, 0.07, 0.3); M.paint(0x2c3b34, 0.6, 'metal', 0.2); M.box(0, h - 0.1, 0, l, 0.05, 0.05); M.kind('cut'); if (!M.far) { M.kind('detail'); const n = Math.round(l / 0.2); M.lit([0, h, 0.5]); for (let i = 0; i <= n; i++) M.box(-l / 2 + (i * l) / n, 0.67, 0, 0.022, h - 0.6, 0.022, 'y'); } },
};
