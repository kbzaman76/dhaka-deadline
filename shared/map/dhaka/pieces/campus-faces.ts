/** Flat work for the campus: whole facades drawn as one piece, painted walls, roof scallops, screens, planting. */
import type { Mesher, V } from '../../structures/mesh';
import { rnd, type Piece } from '../../structures/pieces';
import { keep } from './campus-figures';

const TAU = Math.PI * 2;
const GLASS = 0x3b464a, DARK = 0x2b2a28;
/** Flat polygon in the plane z, corners counter-clockwise, first corner sees all the others. */
const poly = (M: Mesher, z: number, p: number[][]) => { for (let i = 1; i < p.length - 1; i++) M.tri([p[0][0], p[0][1], z], [p[i][0], p[i][1], z], [p[i + 1][0], p[i + 1][1], z]); };
const disc = (M: Mesher, x: number, y: number, r: number, z: number, n = 12, ry = r) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; M.tri([x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * ry, z], [x + Math.cos(b) * r, y + Math.sin(b) * ry, z]); } };
const flat = (M: Mesher, x0: number, x1: number, y0: number, y1: number, z: number) => M.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
/** Outline of a pointed or round window from the sill up, counter-clockwise from the bottom left. */
const lancet = (x: number, y: number, w: number, h: number, point: number, n = 5): number[][] => {
  const r = w / 2, rise = r * (point ? 1.25 : 1), s = y + h - rise, o: number[][] = [[x - r, y], [x + r, y]];
  for (let i = 0; i <= n * 2; i++) { const u = 1 - i / n, a = Math.abs(u), q = point ? Math.sqrt(Math.max(0, 1 - (a * 0.5 + 0.5) ** 2)) / 0.866 : Math.sqrt(Math.max(0, 1 - a * a)); o.push([x + u * r, s + q * rise]); }
  return o;
};

/** Painted folk motifs, about one unit high, standing at x with the foot at y. */
const FOLK = [0xb8402f, 0xe0a63a, 0x2f6f8f, 0x3f7f55, 0x23262a, 0xeee4cc, 0xc8683a];
function motif(M: Mesher, k: number, x: number, y: number, s: number, z: number, a: number, b: number, c: number, f = 1) {
  const P = (pts: number[][]) => { const q = pts.map(([u, v]) => [x + u * s * f, y + v * s]); poly(M, z, f < 0 ? q.reverse() : q); }, D = (u: number, v: number, r: number, col: number, e = 0.004, ry = r) => { M.paint(col, 0.9); disc(M, x + u * s * f, y + v * s, r * s, z + e, r * s > 0.12 ? 10 : 6, ry * s); };
  M.paint(a, 0.9);
  if (k === 0) { // fish
    P([[-0.42, 0.45], [-0.12, 0.22], [0.25, 0.27], [0.5, 0.47], [0.25, 0.67], [-0.12, 0.7]]); P([[-0.36, 0.45], [-0.66, 0.72], [-0.6, 0.45], [-0.66, 0.18]]);
    M.paint(b, 0.9); for (const u of [-0.12, 0.06]) { const q = [[u, 0.28], [u + 0.07, 0.28], [u + 0.13, 0.46], [u + 0.07, 0.65], [u, 0.65], [u + 0.06, 0.46]].map(([p, v]) => [x + p * s * f, y + v * s]); M.quad([q[0][0], q[0][1], z + 0.004], [q[1][0], q[1][1], z + 0.004], [q[2][0], q[2][1], z + 0.004], [q[5][0], q[5][1], z + 0.004], { both: true }); M.quad([q[5][0], q[5][1], z + 0.004], [q[2][0], q[2][1], z + 0.004], [q[3][0], q[3][1], z + 0.004], [q[4][0], q[4][1], z + 0.004], { both: true }); } D(0.33, 0.51, 0.055, FOLK[5]); D(0.34, 0.51, 0.025, FOLK[4], 0.007);
  } else if (k === 1) { // bird with a fan tail
    P([[-0.3, 0.42], [0, 0.28], [0.22, 0.4], [0.3, 0.72], [0.12, 0.62], [-0.1, 0.6]]); D(0.3, 0.78, 0.1, a, 0); M.paint(b, 0.9); P([[0.38, 0.76], [0.55, 0.77], [0.38, 0.82]]);
    for (let i = 0; i < 5; i++) { const t = 2.3 + i * 0.32, u = -0.22 + Math.cos(t) * 0.5, v = 0.48 + Math.sin(t) * 0.5; M.paint([b, c, FOLK[5]][i % 3], 0.9); P([[-0.22, 0.48], [u + Math.sin(t) * 0.075, v - Math.cos(t) * 0.075], [u + Math.cos(t) * 0.08, v + Math.sin(t) * 0.08], [u - Math.sin(t) * 0.075, v + Math.cos(t) * 0.075]]); }
    M.paint(c, 0.9); P([[0.0, 0.0], [0.05, 0.0], [0.05, 0.3], [0.0, 0.3]]); D(0.32, 0.8, 0.028, FOLK[5]);
  } else if (k === 2) { // elephant or horse on wheels
    P([[-0.45, 0.2], [-0.3, 0.2], [-0.3, 0.42], [0.18, 0.42], [0.18, 0.78], [-0.38, 0.78], [-0.45, 0.62]]); P([[0.05, 0.2], [0.2, 0.2], [0.2, 0.5], [0.05, 0.5]]); D(0.3, 0.72, 0.19, a, 0); P([[0.36, 0.68], [0.4, 0.3], [0.52, 0.26], [0.5, 0.4], [0.5, 0.72]]);
    M.paint(b, 0.9); poly(M, z + 0.004, [[-0.28, 0.5], [0.08, 0.5], [0.08, 0.8], [-0.28, 0.8]].map(([u, v]) => [x + u * s * f, y + v * s])[f < 0 ? 'reverse' : 'slice']()); D(0.24, 0.68, 0.1, c); D(-0.36, 0.12, 0.12, b); D(0.14, 0.12, 0.12, b); D(-0.1, 0.65, 0.06, c, 0.008); D(0.36, 0.8, 0.026, FOLK[5]);
  } else if (k === 3) { // owl or tiger mask
    D(0, 0.5, 0.45, a, 0); M.paint(a, 0.9); P([[-0.42, 0.62], [-0.2, 0.85], [-0.4, 1.02]]); P([[0.42, 0.62], [0.4, 1.02], [0.2, 0.85]]); for (const u of [-0.17, 0.17]) { D(u, 0.58, 0.15, FOLK[5]); D(u, 0.58, 0.085, b, 0.008); D(u, 0.58, 0.04, FOLK[4], 0.012); }
    M.paint(c, 0.9); poly(M, z + 0.006, [[-0.07, 0.48], [0, 0.3], [0.07, 0.48]].map(([u, v]) => [x + u * s, y + v * s])); M.paint(FOLK[5], 0.9); poly(M, z + 0.006, [[-0.2, 0.24], [0, 0.14], [0.2, 0.24], [0, 0.2]].map(([u, v]) => [x + u * s, y + v * s]));
  } else if (k === 4) { // flower medallion
    D(0, 0.5, 0.48, a, 0); for (let i = 0; i < 8; i++) { const t = (i / 8) * TAU; D(Math.cos(t) * 0.29, 0.5 + Math.sin(t) * 0.29, 0.12, i % 2 ? b : c); } D(0, 0.5, 0.16, FOLK[5], 0.006); D(0, 0.5, 0.08, b, 0.01);
  } else if (k === 5) { // clay doll
    P([[-0.22, 0], [0.22, 0], [0.12, 0.5], [0.2, 0.62], [0.1, 0.74], [-0.1, 0.74], [-0.2, 0.62], [-0.12, 0.5]]); D(0, 0.86, 0.13, a, 0); M.paint(b, 0.9); for (const v of [0.08, 0.24]) flat(M, x - 0.18 * s, x + 0.18 * s, y + v * s, y + (v + 0.07) * s, z + 0.004); D(0, 0.62, 0.05, c); D(-0.05, 0.88, 0.02, FOLK[5]); D(0.05, 0.88, 0.02, FOLK[5]);
  } else { // boat with a sail
    P([[-0.55, 0.32], [-0.3, 0.1], [0.3, 0.1], [0.55, 0.36], [0.25, 0.24], [-0.25, 0.22]]); M.paint(b, 0.9); P([[-0.04, 0.26], [0.36, 0.32], [0.3, 0.86], [-0.04, 0.95]]); M.paint(c, 0.9); P([[-0.32, 0.23], [-0.08, 0.23], [-0.12, 0.42], [-0.28, 0.42]]);
  }
}

export const FACE_PIECES: Record<string, Piece> = {
  /**
   * One whole face of a closed building, standing on the outer wall (z = 0, +Z out).
   * a: width, height, storeys, bays, style, depth, bottom (0 or height left blank below), v.
   * Styles: 0 framed windows, 1 slabs and upright fins, 2 horizontal louvres, 3 tall arched windows, 4 open verandas, 5 square sun-breaker grid, 6 glass curtain, 7 wavy ribbed concrete.
   */
  'campus-face'(M, p) {
    const [w, h, nf, nx, st, dep = 0.3, y0 = 0, v = 0] = p.a!, fh = h / nf, bw = w / nx, tint = p.tint ?? 1, m = p.m!, X = (i: number) => -w / 2 + (i + 0.5) * bw;
    const wall = (t = 1) => M.mat(m, tint * t), trim = () => { if (p.t) M.mat(p.t as never, tint); else wall(1.06); };
    M.kind('main');
    if (st === 0 || st === 3) {
      for (let f = 0; f < nf; f++) {
        const y = y0 + f * fh, ww = Math.min(bw * 0.62, st === 3 ? 1.15 : 1.9), wh = fh * (st === 3 ? 0.66 : 0.52), sy = y + fh * (st === 3 ? 0.16 : 0.27);
        if (M.far && nx > 6 && st === 0) { M.paint(GLASS, 0.45); const g = Math.max(2, nx >> 1); for (let i = 0; i < g; i++) { const c = -w / 2 + ((i + 0.5) * w) / g; flat(M, c - (w / g) * 0.36, c + (w / g) * 0.36, sy, sy + wh, 0.03); } continue; }
        for (let i = 0; i < nx; i++) {
          const x = X(i); M.kind('main'); M.paint(rnd(p, f * 31 + i) < 0.14 ? 0x6b6a58 : GLASS, 0.4);
          if (st === 3) poly(M, 0.03, lancet(x, sy, ww, wh, v, M.far ? 2 : 4)); else flat(M, x - ww / 2, x + ww / 2, sy, sy + wh, 0.03);
          M.kind('detail'); if (M.far) continue; trim();
          if (st === 3) { const o = lancet(x, sy, ww, wh, v, 4), c = lancet(x, sy - 0.02, ww + 0.26, wh + 0.16, v, 4); for (let q = 1; q < o.length - 1; q++) { const a = o[q], b = o[q + 1], d = c[q + 1], e = c[q]; M.quad([a[0], a[1], 0.09], [e[0], e[1], 0.09], [d[0], d[1], 0.09], [b[0], b[1], 0.09]); M.quad([e[0], e[1], 0.09], [e[0], e[1], 0], [d[0], d[1], 0], [d[0], d[1], 0.09]); } M.box(x, sy - 0.1, 0.07, ww + 0.36, 0.1, 0.16, 'z'); M.box(x, sy, 0.05, 0.05, wh - 0.08, 0.05, 'zyY'); M.box(x, sy + wh * 0.58, 0.05, ww, 0.05, 0.05, 'zxX'); }
          else { M.box(x, sy + wh, 0.16, ww + 0.24, 0.09, 0.34, 'z'); M.box(x, sy - 0.07, 0.06, ww + 0.14, 0.07, 0.14, 'z'); for (const e of [-1, 1]) M.box(x + (e * ww) / 6, sy, 0.045, 0.045, wh, 0.035, 'zyY'); if (rnd(p, f * 17 + i * 5) < 0.18) { M.paint(0xcfcdc2, 0.6, 'metal'); M.box(x + ww * 0.2, sy - 0.55, 0.22, 0.75, 0.48, 0.3, 'z'); } }
        }
        M.kind('main'); if (f || y0) { trim(); M.box(0, y - 0.08, 0.05, w, 0.16, 0.1, 'zxX'); }
      }
      return;
    }
    if (st === 6) { M.paint(0x55737c, 0.2, 'plain', 0.3); flat(M, -w / 2 + 0.15, w / 2 - 0.15, y0 + 0.15, y0 + h - 0.15, 0.04); trim(); for (let i = 0; i <= nx; i++) M.box(-w / 2 + i * bw, y0, 0.07, 0.12, h, 0.14, 'zyY'); for (let f = 0; f <= nf; f++) M.box(0, y0 + f * fh - 0.08, 0.06, w, 0.16, 0.12, 'zxX'); return; }
    if (st === 7) { wall(); const n = M.far ? nx : nx * 4; for (let i = 0; i < n; i++) { const g = (q: number): V => { const t = (q / n) * nx * TAU; return [-w / 2 + (q * w) / n, 0, (1 - Math.cos(t)) * 0.5 * dep]; }, a = g(i), b = g(i + 1); if (M.far) { M.box((a[0] + b[0]) / 2, y0, dep / 2, bw * 0.55, h, dep, 'zy'); continue; } M.quad([a[0], y0, a[2]], [b[0], y0, b[2]], [b[0], y0 + h, b[2]], [a[0], y0 + h, a[2]]); } M.box(0, y0 + h, dep / 2, w, 0.3, dep + 0.1, 'z'); return; }
    // everything else is a dark recess behind concrete
    M.paint(st === 4 ? 0x5a4f43 : DARK, 0.9); if (st === 4) wall(0.5); flat(M, -w / 2, w / 2, y0, y0 + h, 0.02);
    for (let f = 0; f <= nf; f++) { trim(); M.box(0, y0 + f * fh - (f ? 0.22 : 0), dep / 2, w, 0.24, dep + 0.08, f ? 'z' : 'zy'); }
    if (st === 1) { trim(); const n = M.far ? Math.ceil(nx / 2) : nx; for (let i = 0; i <= n; i++) M.box(-w / 2 + (i * w) / n, y0, dep / 2, M.far ? 0.17 : 0.1, h, dep, 'zyY'); }
    if (st === 5) { trim(); for (let i = 0; i <= nx; i++) M.box(-w / 2 + i * bw, y0, dep / 2, 0.14, h, dep, 'zyY'); M.kind('detail'); if (!M.far) { M.paint(0x59686b, 0.35); for (let f = 0; f < nf; f++) for (let i = 0; i < nx; i++) flat(M, X(i) - bw * 0.36, X(i) + bw * 0.36, y0 + f * fh + 0.95, y0 + (f + 1) * fh - 0.34, 0.035); } }
    if (st === 2) { const c = v || 3; trim(); for (let f = 0; f < nf; f++) for (let q = 1; q <= c; q++) M.box(0, y0 + f * fh + (q * (fh - 0.2)) / (c + 1), dep * 0.6, w, 0.13, dep * 0.62, 'zy'); M.mat('plasterWhite', tint); for (let i = 0; i <= nx; i++) M.box(-w / 2 + i * bw, y0, dep / 2 + 0.06, 0.16, h + 0.2, dep + 0.12, 'zy'); }
    if (st === 4) {
      for (let f = 0; f < nf; f++) { const y = y0 + f * fh; trim(); M.box(0, y, dep - 0.05, w, 0.92, 0.12, 'zy'); }
      wall(); for (let i = 0; i <= nx; i++) M.box(-w / 2 + i * bw, y0, dep / 2, 0.2, h, dep, 'zyY');
      M.kind('detail'); if (M.far) return;
      for (let f = 0; f < nf; f++) for (let i = 0; i < nx; i++) { const y = y0 + f * fh, x = X(i), r = rnd(p, f * 13 + i * 7); M.paint([0x6d4a33, 0x4f6a70, 0x7a3f33][(r * 3) | 0], 0.8); flat(M, x - bw * 0.3, x - bw * 0.02, y + 0.02, y + 2.2, 0.05); M.paint(GLASS, 0.4); flat(M, x + bw * 0.06, x + bw * 0.38, y + 1, y + 2.2, 0.05); if (r > 0.6) { M.paint([0xb8432f, 0x2f6ea1, 0xe2ad45, 0xe8dfcc, 0x4a8f63][(r * 41 | 0) % 5], 0.95, 'cloth'); for (let q = 0; q < 3; q++) M.box(x - bw * 0.3 + q * bw * 0.24, y + 0.45, dep + 0.03, bw * 0.18, 0.62, 0.025); } }
    }
  },
  /** Painted compound wall face: a: width, height, seed. Folk birds, fish, elephants, masks, dolls and flowers on coloured panels. */
  'campus-mural'(M, p) {
    const [w, h, seed] = p.a!, n = Math.max(1, Math.round(w / 2.7)), pw = w / n, G = [0xe9dcb8, 0x2f6e78, 0xd89a35, 0xb24a35, 0x4b7f58, 0xf0e8d2]; M.kind('main'); M.lit([0, h * 0.6, 0.4]);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (i + 0.5) * pw, g = (i * 5 + seed) % 6, bg = G[g], cols = FOLK.filter((c, q) => !(g === 1 && q === 2) && !(g === 3 && q === 0) && !(g === 4 && q === 3) && !(g === 2 && q === 1) && !((g === 0 || g === 5) && q === 5)), C = (q: number) => cols[(i * 2 + q + seed) % cols.length];
      M.paint(bg, 0.92, 'plaster'); flat(M, x - pw / 2, x + pw / 2, 0.1, h - 0.02, 0.012);
      keep(M, true); motif(M, (i * 3 + seed) % 7, x, h * 0.14, h * 0.74, 0.02, C(0), C(1), C(2), i % 2 ? -1 : 1); keep(M, false);
      M.kind('detail'); if (!M.far) { for (let q = 0; q < 6; q++) { M.paint(C(q % 2 + 1), 0.9); const u = x - pw / 2 + ((q + 0.5) * pw) / 6; M.tri([u - 0.13, h - 0.03, 0.017], [u, h - 0.24, 0.017], [u + 0.13, h - 0.03, 0.017]); } if (i % 2) motif(M, 4, x + pw * 0.38, h * 0.12, 0.36, 0.022, C(2), C(1), C(0)); } M.kind('main');
    }
    M.paint(0x8a3b2c, 0.9); flat(M, -w / 2, w / 2, 0, 0.12, 0.014);
  },
  /** Glazed end of a barrel shell: dark red panels in a white grid. a: span, side wall height, rise, door x, door width, door height */
  'campus-shellend'(M, p) {
    const [sp, base, rise, dx, dw, dh] = p.a!, R = (sp * sp) / (8 * rise) + rise / 2, top = (x: number) => base + Math.sqrt(Math.max(0, R * R - x * x)) - R + rise - 0.12, n = 12, c = sp / n; M.kind('main');
    const L = (x0: number, x1: number, y0: number, y1: number, y2: number) => { for (const z of [0, -0.12]) { if (z) M.quad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y2, z]); else M.quad([x0, y0, z], [x1, y0, z], [x1, y2, z], [x0, y1, z]); } };
    for (let i = 0; i < n; i++) { const x0 = -sp / 2 + i * c, x1 = x0 + c, cut = x1 > dx - dw / 2 + 0.05 && x0 < dx + dw / 2 - 0.05, t0 = Math.max(base, top(x0)), t1 = Math.max(base, top(x1)); M.paint(0x7c2a24, 0.45); if (cut) L(x0, x1, dh, t0, t1); else { L(x0, x1, 0.15, t0, t1); if (!M.far && i % 2 === 0) { M.paint(0x39494e, 0.25); M.quad([x0 + 0.1, 1.4, 0.012], [x1 - 0.1, 1.4, 0.012], [x1 - 0.1, 2.5, 0.012], [x0 + 0.1, 2.5, 0.012]); } } }
    M.paint(0xe9e4d6, 0.7, 'plaster'); for (let i = 0; i <= n; i++) { const x = -sp / 2 + i * c, y0 = x > dx - dw / 2 + 0.05 && x < dx + dw / 2 - 0.05 ? dh : 0.15; M.box(x, y0, -0.06, M.far ? 0.1 : 0.08, Math.max(base, top(x)) - y0, 0.3, 'y'); }
    for (const y of [dh, base + rise * 0.5, base + rise * 0.78]) { const s = Math.sqrt(Math.max(0.2, R * R - (y - base - rise + R) ** 2)); M.box(0, y, -0.06, Math.min(sp, s * 2), 0.1, 0.3); }
    for (const s of [-1, 1]) M.box(dx + s * (dw / 2), 0.15, -0.06, 0.1, dh - 0.15, 0.32, 'y');
  },
  /** Deep sloping eave on brackets. Stands at the top of a wall, outer face z = 0. a: length, reach, bracket spacing */
  'campus-eave'(M, p) {
    const [w, o, sp = 1] = p.a!, x = w / 2; M.kind('main'); M.mat(p.m!, p.tint ?? 1);
    M.quad([-x, -0.14, o], [x, -0.14, o], [x, 0.1, 0], [-x, 0.1, 0]); M.quad([-x, 0, 0], [x, 0, 0], [x, -0.24, o], [-x, -0.24, o]); M.quad([-x, -0.24, o], [x, -0.24, o], [x, -0.14, o], [-x, -0.14, o]);
    for (const e of [-1, 1]) M.quad([e * x, 0, 0], [e * x, -0.24, o], [e * x, -0.14, o], [e * x, 0.1, 0], { both: true });
    M.kind('detail'); if (M.far) return; const n = Math.max(1, Math.round(w / sp)); for (let i = 0; i < n; i++) { const c = -x + ((i + 0.5) * w) / n; for (const e of [-1, 1]) M.quad([c + e * 0.06, -0.75, 0], [c + e * 0.06, -0.75, 0.1], [c + e * 0.06, -0.18, o * 0.8], [c + e * 0.06, -0.05, 0], { both: true }); M.quad([c - 0.06, -0.75, 0.1], [c + 0.06, -0.75, 0.1], [c + 0.06, -0.18, o * 0.8], [c - 0.06, -0.18, o * 0.8]); }
  },
  /** Dressing of a tall Mughal gate block. Origin on the ground at the middle of the block. a: width, depth, height, foot of the great arch, its crown */
  'campus-gate'(M, p) {
    const [w, d, H, y0, y1] = p.a!, z = d / 2, brick = (t = 1) => M.mat(p.m!, (p.tint ?? 1) * t), white = () => M.mat('plasterWhite', 0.98); M.kind('main');
    // great pointed arch over both storeys, front only
    const A = w * 0.41, sy = y1 - A * 1.15, P = (u: number, g: number): [number, number] => { const a = Math.abs(u), q = Math.sqrt(Math.max(0, 1 - (a * 0.5 + 0.5) ** 2)) / 0.866; return [u * (A + g), sy + q * (A * 1.15 + g)]; };
    const band = (g0: number, g1: number, e: number) => { const n = M.far ? 6 : 14; keep(M, true); for (let i = 0; i < n; i++) { const u = -1 + (2 * i) / n, v = -1 + (2 * (i + 1)) / n, a = P(u, g0), b = P(v, g0), c = P(v, g1), f = P(u, g1); M.quad([a[0], a[1], z + e], [b[0], b[1], z + e], [c[0], c[1], z + e], [f[0], f[1], z + e]); M.quad([a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], z + e], [a[0], a[1], z + e]); M.quad([f[0], f[1], z + e], [c[0], c[1], z + e], [c[0], c[1], z], [f[0], f[1], z]); } for (const s of [-1, 1]) M.box(s * (A + (g0 + g1) / 2), y0, z + e / 2, g1 - g0, sy - y0, e, 'zy'); keep(M, false); };
    brick(1.12); band(0, 0.26, 0.2); white(); band(0.26, 0.36, 0.13);
    // edge shafts, string courses
    brick(1.05); for (const s of [-1, 1]) for (const q of [-1, 1]) M.box(s * (w / 2 - 0.12), 0, q * (z - 0.12), 0.5, H, 0.5, 'y');
    white(); for (const y of [y1 + 0.45, H - 2.15]) M.box(0, y, 0, w + 0.24, 0.14, d + 0.24);
    // corbelled band with a row of little windows, then battlements
    brick(1.08); M.box(0, H - 1.85, 0, w + 0.3, 0.2, d + 0.3); M.box(0, H - 1.65, 0, w + 0.62, 1.35, d + 0.62); M.box(0, H - 0.3, 0, w + 0.8, 0.18, d + 0.8);
    for (let s = 0; s < 4; s++) M.sub(0, 0, 0, (s * Math.PI) / 2, 0, 0, () => {
      const L = (s % 2 ? d : w) + 0.62, Z = ((s % 2 ? w : d) + 0.62) / 2, n = Math.max(2, Math.round(L / 0.85));
      M.kind('main'); for (let i = 0; i < n; i++) { const x = -L / 2 + ((i + 0.5) * L) / n; M.paint(DARK, 0.9); keep(M, true); poly(M, Z + 0.012, lancet(x, H - 1.45, 0.34, 0.95, 1, M.far ? 1 : 3)); keep(M, false); brick(1.05); M.box(x, H - 0.12, Z + 0.03, (L / n) * 0.55, 0.62, 0.22, 'y'); }
      M.kind('detail'); if (M.far) return; for (let i = 0; i < n; i++) { const x = -L / 2 + ((i + 0.5) * L) / n; white(); const o = lancet(x, H - 1.45, 0.34, 0.95, 1, 3), c = lancet(x, H - 1.5, 0.5, 1.08, 1, 3); for (let q = 1; q < o.length - 1; q++) M.quad([o[q][0], o[q][1], Z + 0.05], [c[q][0], c[q][1], Z + 0.05], [c[q + 1][0], c[q + 1][1], Z + 0.05], [o[q + 1][0], o[q + 1][1], Z + 0.05]); brick(0.95); M.box(x, H - 2.0, Z - 0.1, 0.18, 0.36, 0.3, 'Y'); }
      // blind lancets on the flanks
      if (s && w > 3) for (let y = y0 + 1; y < H - 4; y += 3.1) for (const e of [-1, 1]) { M.paint(0x4a2f26, 0.9); poly(M, Z - 0.29, lancet(e * L * 0.22, y, 0.55, 1.9, 1, 3)); }
    });
  },
  /** Row of half-round vault ends along a roof edge. a: width, count, depth back, rise */
  'campus-scallop'(M, p) {
    const [w, n, d, rise] = p.a!, bw = w / n, K = M.far ? 5 : 9; M.kind('main');
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (i + 0.5) * bw, r = bw / 2 - 0.05, A = (q: number): [number, number] => { const a = Math.PI - (q / K) * Math.PI; return [x + Math.cos(a) * r, Math.sin(a) * rise]; };
      for (let q = 0; q < K; q++) { const a = A(q), b = A(q + 1); M.mat(p.m!, p.tint ?? 1); M.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -d], [a[0], a[1], -d]); keep(M, true); M.tri([x, 0, -0.02], [b[0], b[1], -0.02], [a[0], a[1], -0.02]); keep(M, false); }
      M.kind('detail'); M.paint(0x4b4a45, 0.8); if (!M.far) poly(M, 0.01, [[x - r * 0.72, 0.05], [x + r * 0.72, 0.05], [x + r * 0.5, rise * 0.55], [x, rise * 0.74], [x - r * 0.5, rise * 0.55]]); M.kind('main');
    }
  },
  /** Corner tower whose top dips between horned corners, with a column of slits on two faces. a: width, depth, height, horn */
  'campus-horn'(M, p) {
    const [w, d, h, hn] = p.a!, K = M.far ? 4 : 8, T = (u: number) => h + hn * Math.pow(Math.abs(u), 2.2); M.kind('main'); M.mat(p.m!, p.tint ?? 1);
    for (let s = 0; s < 4; s++) M.sub(0, 0, 0, (s * Math.PI) / 2, 0, 0, () => { const W = s % 2 ? d : w, D = (s % 2 ? w : d) / 2; M.quad([-W / 2, 0, D], [W / 2, 0, D], [W / 2, h, D], [-W / 2, h, D]); keep(M, true); for (let q = 0; q < K; q++) { const a = -1 + (2 * q) / K, b = -1 + (2 * (q + 1)) / K, x0 = (a * W) / 2, x1 = (b * W) / 2; M.quad([x0, h, D], [x1, h, D], [x1, T(b), D], [x0, T(a), D]); M.quad([x1, h, D - 0.35], [x0, h, D - 0.35], [x0, T(a), D - 0.35], [x1, T(b), D - 0.35]); M.quad([x0, T(a), D], [x1, T(b), D], [x1, T(b), D - 0.35], [x0, T(a), D - 0.35]); } keep(M, false); });
    M.quad([-w / 2, h, d / 2], [w / 2, h, d / 2], [w / 2, h, -d / 2], [-w / 2, h, -d / 2]);
    M.kind('detail'); for (const [s, D] of [[0, d / 2], [1, w / 2], [2, d / 2], [3, w / 2]]) M.sub(0, 0, 0, (s * Math.PI) / 2, 0, 0, () => { for (let y = 4.2; y < h - 1; y += 1.15) { M.paint(DARK, 0.8); keep(M, true); flat(M, -0.28, 0.28, y, y + 0.72, D + 0.02); keep(M, false); M.mat(p.m!, (p.tint ?? 1) * 1.05); M.box(0, y + 0.74, D + 0.1, 0.8, 0.1, 0.22, 'z'); } });
  },
  /** Pierced white parapet with ball knobs. a: length, height, spacing */
  'campus-lattice'(M, p) {
    const [w, h, sp = 1.9] = p.a!, n = Math.max(1, Math.round(w / sp)), b = w / n; M.kind('main'); M.mat(p.m ?? 'plasterWhite', p.tint ?? 1); M.box(0, h - 0.1, 0, w, 0.1, 0.2); M.box(0, 0, 0, w, 0.12, 0.2, 'y');
    for (let i = 0; i <= n; i++) M.box(-w / 2 + i * b, 0, 0, 0.22, h + 0.06, 0.24, 'y');
    if (M.far) { M.paint(0xb9b0a0, 0.9); M.quad([-w / 2, 0.12, 0], [w / 2, 0.12, 0], [w / 2, h - 0.1, 0], [-w / 2, h - 0.1, 0], { both: true }); return; }
    M.kind('detail'); M.lit([0, h, 0.4]);
    for (let i = 0; i < n; i++) { const x0 = -w / 2 + i * b + 0.1, x1 = x0 + b - 0.2, m = 3, c = (x1 - x0) / m; for (let q = 0; q < m; q++) { const u = x0 + q * c, y1 = h - 0.1; for (const [a, d] of [[u, u + c], [u + c, u]]) M.bar([a, 0.12, 0], [d, y1, 0], 0.026, 4); } }
    if (p.t !== 'plain') for (let i = 0; i <= n; i++) M.lathe(-w / 2 + i * b, h + 0.06, 0, [[0.05, 0], [0.12, 0.1], [0.1, 0.22], [0, 0.3]], 6);
  },
  /** Brick jaali: a pierced screen that stops nobody's view. a: width, height */
  'campus-jaali'(M, p) {
    const [w, h] = p.a!, n = Math.round(w / 0.42), r = Math.round(h / 0.36); M.kind('main'); M.mat(p.m ?? 'brick', p.tint ?? 1);
    if (M.far) { for (let i = 0; i < n; i += 2) M.box(-w / 2 + ((i + 0.5) * w) / n, 0, 0, (w / n) * 1.1, h, 0.2, 'y'); M.box(0, h - 0.2, 0, w, 0.2, 0.22); return; }
    for (let j = 0; j <= r; j++) M.box(0, (j * (h - 0.09)) / r, 0, w, 0.09, 0.2);
    for (let j = 0; j < r; j++) for (let i = 0; i < n; i++) M.box(-w / 2 + ((i + (j % 2 ? 0.75 : 0.25)) * w) / n, (j * (h - 0.09)) / r + 0.09, 0, 0.12, (h - 0.09) / r - 0.09, 0.18, 'yY');
  },
  /** Row of tall timber louvres on edge between two slabs. a: width, height, count, depth, turn */
  'campus-louvres'(M, p) { const [w, h, n0, d, turn = 0.5] = p.a!, n = M.far ? n0 >> 1 : n0; M.kind('main'); M.paint(0xa9683a, 0.75, 'grain'); for (let i = 0; i < n; i++) M.sub(-w / 2 + ((i + 0.5) * w) / n, 0, 0, turn, 0, 0, () => M.box(0, 0, 0, M.far ? 0.12 : 0.07, h, d, 'yY')); },
  /** Mown grass. a: width, depth (depth 0: a disc of radius width) */
  'campus-lawn'(M, p) {
    const [w, d] = p.a!; M.kind('main'); M.paint(0x7f8547, 0.98, 'concrete'); if (p.tint) M.rgb(0x7f8547, p.tint);
    if (!d) { M.lathe(0, 0, 0, [[w, 0], [w, 0.03], [0, 0.03]], 24); return; } M.quad([-w / 2, 0.03, d / 2], [w / 2, 0.03, d / 2], [w / 2, 0.03, -d / 2], [-w / 2, 0.03, -d / 2]);
  },
  /** Clipped hedge. a: length, height, depth */
  'campus-hedge'(M, p) { const [w, h, d] = p.a!, n = Math.max(1, Math.round(w / 1.1)); M.kind('main'); if (M.far) { M.paint(0x566637, 0.98, 'burlap'); M.box(0, 0, 0, w, h, d, 'y'); return; } for (let i = 0; i < n; i++) { M.paint([0x566637, 0x5f6e3c, 0x4e5c31][i % 3], 0.98, 'burlap'); const b = w / n, e = rnd(p, i) * 0.1; M.sub(-w / 2 + (i + 0.5) * b, 0, 0, (rnd(p, i + 9) - 0.5) * 0.12, 0, 0, () => { const X = b / 2 + 0.03, Z = d / 2 + e * 0.4, H = h + e; for (const s of [1, -1]) { M.quad([-X * s, 0, Z * s], [X * s, 0, Z * s], [X * s, H * 0.8, Z * s], [-X * s, H * 0.8, Z * s]); M.quad([-X * s, H * 0.8, Z * s], [X * s, H * 0.8, Z * s], [X * s, H, Z * 0.7 * s], [-X * s, H, Z * 0.7 * s]); } M.quad([-X, H, Z * 0.7], [X, H, Z * 0.7], [X, H, -Z * 0.7], [-X, H, -Z * 0.7]); if (i === 0 || i === n - 1) for (const s of [1, -1]) M.quad([X * s, 0, Z * s], [X * s, 0, -Z * s], [X * s, H * 0.9, -Z * s], [X * s, H * 0.9, Z * s]); }); } },
  /** Royal palm: smooth grey stem, green shaft, arching fronds. a: stem height */
  'campus-palm'(M, p) {
    const [h] = p.a!, s = 1; M.kind('main'); M.paint(0xb4ab9a, 0.9, 'concrete'); M.lathe(0, 0, 0, [[0.34, 0], [0.24, h * 0.12], [0.27, h * 0.5], [0.16, h]], 9, true); M.paint(0x6d8a3c, 0.7, 'grain'); M.lathe(0, h, 0, [[0.17, 0], [0.15, 1.1], [0.05, 1.7]], 7, true);
    const n = M.far ? 9 : 17; keep(M, true);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU * 1.001 + (i % 3) * 0.13, up = i % 3 === 0 ? 0.95 : i % 3 === 1 ? 0.45 : 0.05, L = (3.1 + (i % 4) * 0.25) * s; M.paint([0x55692f, 0x4b5f2b, 0x617236][i % 3], 0.85, 'thatch');
      M.sub(0, h + 1.35, 0, a, 0, 0, () => { const q = M.far ? 2 : 4, P = (t: number): V => [0, L * (up * t - (0.55 + up * 0.55) * t * t), L * (1 - 0.18 * up) * t], W = (t: number) => 0.09 + 0.34 * Math.sin(Math.min(1, t * 1.15 + 0.1) * Math.PI * 0.93); for (let j = 0; j < q; j++) { const t0 = j / q, t1 = (j + 1) / q, A = P(t0), B = P(t1), w0 = W(t0), w1 = j === q - 1 ? 0.05 : W(t1); for (const e of [-1, 1]) { const o: V = [e * w0, A[1] - w0 * 0.45, A[2] + w0 * 0.35], c: V = [e * w1, B[1] - w1 * 0.45, B[2] + w1 * 0.35]; if (e > 0) M.quad(A, B, c, o, { both: true }); else M.quad(A, o, c, B, { both: true }); } } });
    }
    keep(M, false);
  },
  /** Old banyan: a bundle of stems, hanging roots, a wide low crown. a: crown radius, height */
  'campus-banyan'(M, p) {
    const [R, H] = p.a!; M.kind('main'); const bark = () => M.paint(0x857866, 0.96, 'grain'); bark();
    for (let i = 0; i < 6; i++) { const a = i * 1.05, r = i ? 0.55 : 0, x = Math.cos(a) * r, z = Math.sin(a) * r; M.sub(x, 0, z, a, 0, 0, () => M.lathe(0, 0, 0, [[0.75, 0], [0.45, 0.6], [0.38, 1.6], [0.42, H * 0.42]], 7, true)); }
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, l = R * (0.55 + (i % 3) * 0.12); M.bar([Math.cos(a) * 0.4, H * 0.32, Math.sin(a) * 0.4], [Math.cos(a) * l, H * (0.55 + (i % 2) * 0.1), Math.sin(a) * l], 0.2, 5); if (i % 2 === 0) M.bar([Math.cos(a) * l * 0.75, 0, Math.sin(a) * l * 0.75], [Math.cos(a) * l * 0.75, H * 0.52, Math.sin(a) * l * 0.75], 0.09, 5); }
    M.kind('detail'); M.paint(0x9a8a72, 0.95, 'grain'); if (!M.far) for (let i = 0; i < 26; i++) { const a = rnd(p, i) * TAU, l = R * (0.2 + rnd(p, i + 40) * 0.6), y = H * 0.55, d = y * (0.35 + rnd(p, i + 80) * 0.5); M.bar([Math.cos(a) * l, y - d, Math.sin(a) * l], [Math.cos(a) * l, y, Math.sin(a) * l], 0.018, 3); }
    M.kind('main'); const n = M.far ? 9 : 15;
    for (let i = 0; i < n; i++) { const a = i * 2.4, l = R * Math.sqrt((i + 0.4) / n) * 0.82, y = H * (0.72 - 0.2 * (l / R) ** 2 + (i % 3) * 0.03), r = R * (0.36 + (i % 4) * 0.035); M.paint([0x4d6a2f, 0x5b7a38, 0x42602b, 0x688440][i % 4], 0.98, 'thatch'); M.lathe(Math.cos(a) * l, y - r * 0.42, Math.sin(a) * l, [[r * 0.2, -r * 0.05], [r * 0.85, r * 0.12], [r, r * 0.4], [r * 0.72, r * 0.74], [0, r * 0.92]], 8, true, i); }
  },
};
