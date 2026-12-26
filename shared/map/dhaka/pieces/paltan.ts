import type { Mat } from '../../types';
import type { Mesher, V } from '../../structures/mesh';
import { CLOTHS, plant, rnd, type Piece } from '../../structures/pieces';
import { MORE_PIECES } from './paltan-more';
import { STADIUM_PIECES } from './paltan-stadium';

const PI = Math.PI, TAU = PI * 2;
const DARK = 0x4b5450, GLASS = 0x4f666c;
/** Runs fn once for each side of a w by d block; the frame stands on the face with +Z pointing out. side: 0 front, 1 back, 2 left, 3 right. */
function sides(M: Mesher, w: number, d: number, fn: (len: number, side: number) => void) {
  M.sub(0, 0, d / 2, 0, 0, 0, () => fn(w, 0)); M.sub(0, 0, -d / 2, PI, 0, 0, () => fn(w, 1));
  M.sub(-w / 2, 0, 0, -PI / 2, 0, 0, () => fn(d, 2)); M.sub(w / 2, 0, 0, PI / 2, 0, 0, () => fn(d, 3));
}
const flat = (M: Mesher, x0: number, x1: number, y0: number, y1: number, z: number) => M.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
/** Pointed arch outline from the left springing over the crown to the right one, [x, y]. */
const pointed = (w: number, spring: number, rise: number, n: number) => { const o: [number, number][] = []; for (let i = 0; i <= n; i++) { const u = -1 + (2 * i) / n, x = Math.abs(u) * 0.5 + 0.5; o.push([(u * w) / 2, spring + (Math.sqrt(Math.max(0, 1 - x * x)) / Math.sqrt(0.75)) * rise]); } return o; };
/** Filled pointed opening painted flat on a wall. */
function lancet(M: Mesher, x: number, y: number, w: number, h: number, z: number, n = 8) { const rise = w * 0.62, line = pointed(w, y + h - rise, rise, n); for (let i = 0; i < n; i++) M.quad([x + line[i][0], y, z], [x + line[i + 1][0], y, z], [x + line[i + 1][0], line[i + 1][1], z], [x + line[i][0], line[i][1], z]); }

export const PALTAN_PIECES: Record<string, Piece> = {
  ...STADIUM_PIECES,
  ...MORE_PIECES,
  /**
   * Dressing of a closed office block (the block itself is a plain solid box). a: width, depth, height, storeys, style, ground floor height, sides (bits 1 front, 2 back, 4 left, 8 right).
   * style 0 verandas behind parapets and sun shades (Secretariat), 1 white upright ribs (GPO), 2 window bands (towers), 3 punched windows with shades.
   */
  'paltan-slab'(M, p) {
    const [w, d, h, n, style, g = 0, bits = 15] = p.a!, fh = (h - g) / n, tint = p.tint ?? 1, m = p.m ?? 'plasterWhite', trim = (p.t as Mat) || 'plasterWhite';
    M.kind('main');
    sides(M, w, d, (len, s) => {
      if (!(bits & (1 << s))) return;
      const end = s > 1 && len < 12 && style !== 1, bay = style === 1 ? 1.7 : style === 2 ? 3.2 : 3.4, c = Math.max(1, Math.round((len - 0.8) / bay)), bw = (len - 0.8) / c, x0 = -len / 2 + 0.4;
      if (end) { // narrow end: one upright strip of stair windows
        M.paint(GLASS, 0.4); if (M.far) flat(M, -0.7, 0.7, g + 1, h - 1, 0.03); else for (let i = 0; i < n; i++) flat(M, -0.7, 0.7, g + i * fh + 1, g + i * fh + 2.3, 0.03);
        M.mat(trim, tint); M.box(-0.95, g, 0.12, 0.16, h - g, 0.26, 'z'); M.box(0.95, g, 0.12, 0.16, h - g, 0.26, 'z'); return;
      }
      for (let i = 0; i < n; i++) {
        const y = g + i * fh;
        if (style === 0) {
          M.paint(DARK, 0.6); flat(M, x0, -x0, y + 1.0, y + fh - 0.35, 0.03);
          M.mat(trim, tint * 1.02); M.box(0, y + fh - 0.35, 0.36, len, 0.14, 0.74, 'z'); M.mat(m, tint * 0.96); M.box(0, y + 0.02, 0.3, len - 0.2, 0.98, 0.1, 'z');
        } else if (style === 1) { M.paint(GLASS, 0.45); flat(M, x0, -x0, y + 0.95, y + fh - 0.5, 0.03); if (!M.far) { M.mat(trim, tint); M.box(0, y + fh - 0.48, 0.12, len - 0.5, 0.1, 0.26, 'z'); } }
        else if (style === 2) { M.paint(0x567480, 0.35); flat(M, x0, -x0, y + 0.85, y + fh - 0.45, 0.03); if (!M.far) { M.mat(trim, tint * 0.98); M.box(0, y + fh - 0.42, 0.2, len - 0.4, 0.09, 0.42, 'z'); } }
        else { for (let q = 0; q < c; q++) { const x = x0 + (q + 0.5) * bw; M.paint(GLASS, 0.4); flat(M, x - 0.75, x + 0.75, y + 0.95, y + 2.4, 0.03); if (!M.far) { M.mat(trim, tint); M.box(x, y + 2.45, 0.24, 2, 0.08, 0.5, 'z'); } } }
      }
      if (style === 3) return;
      M.mat(trim, tint * (style === 0 ? 0.98 : 1.03));
      const step = M.far ? 2 : 1; for (let q = 0; q <= c; q += step) M.box(x0 + q * bw, g, style === 1 ? 0.22 : 0.3, style === 1 ? 0.2 : 0.26, h - g, style === 1 ? 0.46 : style === 0 ? 0.62 : 0.3, 'zyY');
      if (style === 0 && !M.far) { M.kind('detail'); for (let i = 0; i < n * 2; i++) { const q = (rnd(p, i + s * 40) * c) | 0, y = g + (i % n) * fh; M.paint(0xd8d5cb, 0.6); M.box(x0 + (q + 0.5) * bw, y + 1.25, 0.5, 0.85, 0.55, 0.34, 'z'); } M.kind('main'); } // AC boxes hung in the verandas
    });
    M.mat('concrete', 0.98); M.quad([-w / 2, h + 0.03, d / 2], [w / 2, h + 0.03, d / 2], [w / 2, h + 0.03, -d / 2], [-w / 2, h + 0.03, -d / 2]);
    M.mat(trim, tint); M.box(0, h - 0.02, d / 2 - 0.1, w + 0.3, 0.75, 0.3); M.box(0, h - 0.02, -d / 2 + 0.1, w + 0.3, 0.75, 0.3); M.box(-w / 2 + 0.1, h - 0.02, 0, 0.3, 0.75, d - 0.4, 'zZ'); M.box(w / 2 - 0.1, h - 0.02, 0, 0.3, 0.75, d - 0.4, 'zZ');
  },
  /** Row of closed shops with sign boards on one wall face. a: length, shops, door height, sign height. t: names separated by |. */
  'paltan-shops'(M, p) {
    const [len, n, h, sh] = p.a!, bw = len / n, names = (p.t ?? '').split('|'); M.kind('main');
    for (let i = 0; i < n; i++) { const x = -len / 2 + (i + 0.5) * bw, w = Math.min(3, bw - 0.4); M.mat((['metal', 'paintBlue', 'paintGreen', 'tinGrey'] as Mat[])[(rnd(p, i) * 4) | 0], 1.05, 'shutter'); flat(M, x - w / 2, x + w / 2, 0, h, 0.03); }
    for (let i = 0; i < n; i++) if (names[i % names.length]) { const x = -len / 2 + (i + 0.5) * bw; M.sign(names[i % names.length], x, h + 0.1, 0.07, bw * 0.92, sh); }
    M.kind('detail'); M.mat('metal', 0.7); for (let i = 0; i <= n; i++) M.box(-len / 2 + i * bw, 0, 0.05, 0.18, h, 0.1, 'zy');
  },
  /** Thin dark lines round the top of the mosque's cube and the hood over its roof well. a: width, height */
  'paltan-cube'(M, p) {
    const [w, h] = p.a!; M.kind('main');
    sides(M, w, w, () => { // two sets of three lines, as on the building
      M.paint(0x4a4a46, 0.8); for (const y of [0.87, 0.755]) for (let i = 0; i < 3; i++) flat(M, -w / 2, w / 2, h * y - i * 0.62, h * y - i * 0.62 + 0.24, 0.02);
      if (M.far) return; M.kind('detail'); M.mat('plasterWhite', 0.9, 'plain'); for (let i = 1; i < 6; i++) flat(M, -w / 2 + (i * w) / 6 - 0.03, -w / 2 + (i * w) / 6 + 0.03, 0, h * 0.7, 0.015); M.kind('main');
    });
    M.paint(0x3a3d3b, 0.9); const q = w * 0.2; M.quad([-q, h + 0.04, q], [q, h + 0.04, q], [q, h + 0.04, -q], [-q, h + 0.04, -q]);
  },
  /** Tall white entrance block leaning slightly back, three pointed arches with dark blue-green doors. a: width, height, depth */
  'paltan-portico'(M, p) {
    const [w, h, d] = p.a!, t = 0.45; M.kind('main'); M.mat('plasterWhite', 1.03, 'plain');
    const n = M.far ? 6 : 12, ow = [w * 0.2, w * 0.28, w * 0.2], oh = [h * 0.52, h * 0.7, h * 0.52], cx = [-w * 0.27, 0, w * 0.27], Z = (y: number) => -(y / h) * t, X = (y: number) => w / 2 - (y / h) * t; // batter
    const F = (x0: number, y0: number, x1: number, y1: number, y2: number, y3: number) => M.quad([x0, y0, Z(y0)], [x1, y1, Z(y1)], [x1, y3, Z(y3)], [x0, y2, Z(y2)]);
    let x = -w / 2;
    const edge = (a: number, b: number, L: boolean, R: boolean) => M.quad([a, 0, 0], [b, 0, 0], [R ? X(h) : b, h, Z(h)], [L ? -X(h) : a, h, Z(h)]);
    for (let i = 0; i < 3; i++) {
      const a = cx[i] - ow[i] / 2, b = cx[i] + ow[i] / 2, rise = ow[i] * 0.62, line = pointed(ow[i], oh[i] - rise, rise, n); edge(x, a, i === 0, false); x = b;
      for (let q = 0; q < n; q++) { const [ax, ay] = line[q], [bx, by] = line[q + 1]; F(cx[i] + ax, ay, cx[i] + bx, by, h, h); M.quad([cx[i] + ax, ay, Z(ay) - 1.1], [cx[i] + bx, by, Z(by) - 1.1], [cx[i] + bx, by, Z(by)], [cx[i] + ax, ay, Z(ay)]); }
      M.quad([a, 0, -1.1], [a, 0, 0], [a, oh[i] - rise, Z(oh[i] - rise)], [a, oh[i] - rise, -1.4]); M.quad([b, 0, 0], [b, 0, -1.1], [b, oh[i] - rise, -1.4], [b, oh[i] - rise, Z(oh[i] - rise)]);
      M.paint(0x27545a, 0.45); lancet(M, cx[i], 0, ow[i], oh[i], -1.08, n); // closed doors and tracery
      if (!M.far) { M.kind('detail'); M.paint(0xd8d2bd, 0.8); for (const u of [-0.25, 0, 0.25]) M.box(cx[i] + u * ow[i], 0, -1.04, 0.07, oh[i] * (u ? 0.86 : 0.97), 0.05, 'zyY'); for (const v of [0.3, 0.55]) M.box(cx[i], oh[i] * v, -1.04, ow[i], 0.08, 0.05, 'z'); M.kind('main'); }
      M.mat('plasterWhite', 1.03, 'plain');
    }
    edge(x, w / 2, false, true); flat(M, -w / 2 + 0.3, w / 2 - 0.3, 0, h - 0.6, -1.12);
    M.quad([w / 2, 0, 0], [w / 2, 0, -d], [X(h), h, -d], [X(h), h, Z(h)]); M.quad([-w / 2, 0, -d], [-w / 2, 0, 0], [-X(h), h, Z(h)], [-X(h), h, -d]); M.quad([-X(h), h, Z(h)], [X(h), h, Z(h)], [X(h), h, -d], [-X(h), h, -d]);
    M.kind('detail'); M.box(0, h - 0.5, Z(h) + 0.03, w - 0.7, 0.14, 0.16, 'z');
  },
  /** Cloister wall beside the portico: tall slits over small blind arches. a: length, height, bays */
  'paltan-wing'(M, p) {
    const [len, h, n] = p.a!, bw = len / n; M.kind('main');
    for (let i = 0; i < n; i++) { const x = -len / 2 + (i + 0.5) * bw; M.paint(0x565b55, 0.8); lancet(M, x, 0.1, bw * 0.56, h * 0.42, 0.03, M.far ? 4 : 8); for (const u of [-0.22, 0.22]) flat(M, x + u * bw - 0.13, x + u * bw + 0.13, h * 0.52, h * 0.86, 0.03); }
    M.mat('plasterWhite', 1.04, 'plain'); if (!M.far) for (let i = 0; i <= n; i++) M.box(-len / 2 + i * bw, 0, 0.08, 0.2, h, 0.16, 'zyY'); M.box(0, h * 0.46, 0.09, len, 0.14, 0.2, 'z'); M.box(0, h - 0.24, 0.14, len + 0.2, 0.24, 0.32, 'z');
  },
  /** Tall blind arches with stone lattice (the prayer hall's sides). a: length, height, arches */
  'paltan-screen'(M, p) {
    const [len, h, n] = p.a!, bw = len / n; M.kind('main');
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + (i + 0.5) * bw, w = bw * 0.62; M.paint(0x4d524c, 0.85); lancet(M, x, 0.5, w, h - 1.2, 0.03, M.far ? 4 : 8);
      if (M.far) continue; M.kind('detail'); M.mat('plasterWhite', 1, 'plain'); const k = Math.round((h - 1.9) / 0.62); for (let q = 1; q < k; q++) M.box(x, 0.5 + q * 0.62, 0.06, w * (q > k - 2 ? 0.6 : 0.98), 0.09, 0.06, 'z'); for (const u of [-0.3, -0.1, 0.1, 0.3]) M.box(x + u * w, 0.5, 0.06, 0.09, (h - 1.3) * (Math.abs(u) > 0.2 ? 0.88 : 0.96), 0.06, 'zyY'); M.kind('main');
    }
    M.mat('plasterWhite', 1.04, 'plain'); M.box(0, h - 0.3, 0.12, len + 0.2, 0.3, 0.28, 'z');
  },
  /** Stone-edged pool with a jet. a: width, length */
  'paltan-pool'(M, p) {
    const [w, d] = p.a!; M.kind('main'); M.mat('plasterWhite', 1); for (const s of [-1, 1]) { M.box(0, 0, s * (d / 2 - 0.15), w, 0.5, 0.3); M.box(s * (w / 2 - 0.15), 0, 0, 0.3, 0.5, d - 0.6, 'zZ'); }
    M.paint(0x4f97a3, 0.12, 'plain', 0.1); M.quad([-w / 2 + 0.3, 0.34, d / 2 - 0.3], [w / 2 - 0.3, 0.34, d / 2 - 0.3], [w / 2 - 0.3, 0.34, -d / 2 + 0.3], [-w / 2 + 0.3, 0.34, -d / 2 + 0.3]);
    M.kind('detail'); const n = Math.max(1, Math.round(w / 2.6));
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w / n); M.mat('concrete', 1); M.cyl(x, 0.2, 0, 0.16, 0.12, 0.4, 6, 1); M.lit([x, 1.4, 0]); M.paint(0xe9f3f5, 0.4, 'plain', 0, 0.12); const top = i === n >> 1 ? 2.2 : 1.5; M.bar([x, 0.5, 0], [x, top, 0], 0.03, 4); for (let q = 0; q < 8; q++) { const a = (q / 8) * TAU, A = (r: number, y: number): V => [x + Math.cos(a) * r, y, Math.sin(a) * r]; M.bar(A(0.02, top - 0.1), A(0.26, top - 0.12), 0.018, 3); M.bar(A(0.26, top - 0.12), A(0.5, top * 0.55), 0.016, 3); M.bar(A(0.5, top * 0.55), A(0.62, 0.36), 0.014, 3); } M.lit(null); }
  },
  /** Clipped hedge and flower bed. a: length, depth, seed */
  'paltan-bed'(M, p) {
    const [w, d] = p.a!; M.kind('main'); M.mat('brick', 1); M.box(0, 0, 0, w, 0.22, d, 'y'); M.paint(0x55733a, 0.95, 'plaster'); M.box(0, 0.2, 0, w - 0.24, M.far ? 0.5 : 0.26, d - 0.24, 'y'); if (M.far) return;
    M.kind('detail'); const n = Math.min(26, Math.round(w * d * 1.7)); for (let i = 0; i < n; i++) { const x = (rnd(p, i) - 0.5) * (w - 0.6), z = (rnd(p, i + 50) - 0.5) * (d - 0.4); if (i % 3) { M.paint([0xd9482f, 0xf0b52c, 0xe7e2d2, 0xc94f86][(i + ((rnd(p) * 4) | 0)) % 4], 0.85); const s = 0.09 + rnd(p, i + 9) * 0.07; M.lathe(x, 0.44, z, [[0, 0], [s, s * 0.7], [0, s * 1.3]], 5); } else plant(M, x, 0.42, z, 0.4, 0x66843f, i); }
  },
  /** Bars on a low wall: compound fences. a: length, height */
  'paltan-grille'(M, p) {
    const [len, h] = p.a!; M.mat(p.m ?? 'metal', (p.tint ?? 1) * 0.9); M.kind('main'); M.box(0, h - 0.12, 0, len, 0.06, 0.05); M.box(0, 0.12, 0, len, 0.06, 0.05); const c = Math.max(1, Math.round(len / 3)); for (let i = 0; i <= c; i++) M.box(-len / 2 + (i * len) / c, 0, 0, 0.1, h + 0.12, 0.1, 'y');
    if (M.far) return; M.kind('detail'); const n = Math.round(len / 0.22); for (let i = 1; i < n; i++) M.box(-len / 2 + (i * len) / n, 0, 0, 0.026, h, 0.026, 'yY');
  },
  /** Zigzag canopy over the post office door. a: width, reach, folds */
  'paltan-folds'(M, p) {
    const [w, d, n] = p.a!, bw = w / n; M.kind('main'); M.mat(p.m ?? 'concreteDark', p.tint ?? 1);
    for (let i = 0; i < n; i++) { const x = -w / 2 + i * bw, a = 0, b = 0.75; M.quad([x, a, d], [x + bw / 2, b, d], [x + bw / 2, b, 0], [x, a, 0], { both: true }); M.quad([x + bw / 2, b, d], [x + bw, a, d], [x + bw, a, 0], [x + bw / 2, b, 0], { both: true }); M.tri([x, a, d], [x + bw, a, d], [x + bw / 2, b, d], true); }
  },
  /** Zero Point sculpture: a broken ring round a cross of inscribed tiles between two leaning blades, brick red with green edges. */
  'paltan-zero'(M) {
    const red = 0x9c4a34, green = 0x1f7a4c, tk = 0.5; M.kind('main');
    const block = (x: number, y: number, a: number, w: number, h: number, t = tk) => M.sub(x, y, 0, 0, 0, a, () => { M.paint(red, 0.85, 'plaster'); M.box(0, 0, 0, w, h, t); });
    const R = 1.62, cy = 2.75, n = M.far ? 10 : 22;
    for (let i = 0; i < n; i++) { // ring, open at four places
      const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, m = (a + b) / 2; if (!M.far && Math.abs(Math.sin(2 * m)) > 0.975) continue;
      const P = (q: number, r: number, z: number): V => [Math.cos(q) * r, cy + Math.sin(q) * r, z], o = R + 0.2, k = R - 0.2, z = tk / 2; M.paint(red, 0.85, 'plaster');
      M.quad(P(b, k, z), P(a, k, z), P(a, o, z), P(b, o, z)); M.quad(P(a, k, -z), P(b, k, -z), P(b, o, -z), P(a, o, -z)); M.quad(P(b, o, z), P(a, o, z), P(a, o, -z), P(b, o, -z)); M.paint(green, 0.7); M.quad(P(a, k, z), P(b, k, z), P(b, k, -z), P(a, k, -z));
    }
    M.paint(green, 0.7); for (const u of [-0.22, 0.22]) { M.box(u, cy - 1.45, 0, 0.12, 2.9, 0.22); M.box(0, cy + u - 0.06, 0, 2.9, 0.12, 0.22); }
    for (const [x, y] of [[0, 0.85], [0, -0.85], [0.85, 0], [-0.85, 0]]) block(x, cy + y - 0.38, 0, 0.78, 0.76, 0.42); // tiles
    const tri = (a: [number, number], b: [number, number], c: [number, number], z = tk / 2) => { M.paint(red, 0.85, 'plaster'); M.tri([...a, z] as V, [...b, z] as V, [...c, z] as V); M.tri([...b, -z] as V, [...a, -z] as V, [...c, -z] as V); M.paint(green, 0.7); const e = (p0: [number, number], p1: [number, number]) => M.quad([p0[0], p0[1], z], [p0[0], p0[1], -z], [p1[0], p1[1], -z], [p1[0], p1[1], z]); e(a, b); e(b, c); e(c, a); };
    tri([-0.95, cy + 1.62], [0.95, cy + 1.62], [0, cy + 2.6]); tri([0.95, cy - 1.62], [-0.95, cy - 1.62], [0, cy - 2.35]);
    for (const s of [-1, 1]) { const w = (x: number, y: number): [number, number] => [s * x, y], T = (a: [number, number], b: [number, number], c: [number, number]) => (s > 0 ? tri(a, b, c) : tri(b, a, c)); T(w(1.7, cy - 0.1), w(3.1, cy - 1.2), w(2.9, cy + 1.1)); block(s * 2.95, 0.3, s * -0.06, 0.42, cy + 2.2); T(w(2.7, cy + 2.05), w(3.5, cy + 2.05), w(2.85, cy + 2.9)); block(s * 1.55, 0.3, s * 0.42, 0.34, 1.7); }
  },
  /** Mughal field gun on nothing: barrel only, muzzle to +Z. a: length */
  'paltan-cannon'(M, p) {
    const L = p.a![0]; M.kind('main'); M.paint(0x33352f, 0.55, 'metal', 0.35);
    M.sub(0, 0, 0, 0, PI / 2 - 0.05, 0, () => { M.lathe(0, -L / 2, 0, [[0, -0.42], [0.12, -0.36], [0.16, -0.2], [0.1, -0.1], [0.42, 0], [0.5, 0.08], [0.46, 0.2], [0.44, L * 0.24], [0.5, L * 0.25], [0.41, L * 0.27], [0.38, L * 0.52], [0.44, L * 0.53], [0.35, L * 0.55], [0.32, L * 0.9], [0.42, L * 0.93], [0.42, L * 0.99], [0.36, L], [0.18, L], [0.17, L * 0.93]], 14); M.box(0, -L * 0.02, 0, 1.25, 0.24, 0.24); });
    M.kind('detail'); M.lit([0, 1, 0]); for (const z of [-0.25, 0.12]) M.bar([-0.14, 0.42, z * L], [0.14, 0.42, z * L], 0.04, 5);
  },
  /** Concrete mushroom water tank on a ring of legs. a: height to the bowl, bowl radius */
  'paltan-tank'(M, p) {
    const [h, r] = p.a!, n = 8, q = r * 0.52; M.kind('main'); M.mat('concrete', 0.98);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, x = Math.sin(a) * q, z = Math.cos(a) * q; M.sub(x, 0, z, a, 0, 0, () => M.box(0, 0, 0, 0.5, h, 0.5, 'yY')); }
    for (const y of [0.34, 0.67]) M.cyl(0, h * y, 0, q + 0.2, q + 0.2, 0.42, 16, 3);
    M.cyl(0, 0, 0, 0.62, 0.62, h, 10, 0); // riser shaft
    M.mat('concrete', 1.06); M.lathe(0, h, 0, [[q + 0.25, -0.35], [q + 0.35, 0], [r * 0.99, r * 0.62], [r, r * 0.66], [r, r * 1.55], [r * 1.05, r * 1.56], [r * 1.05, r * 1.66], [r * 0.7, r * 1.86], [0, r * 2]], 24, false);
    M.kind('detail'); M.mat('metal', 0.7); const y = h + r * 0.64; M.cyl(0, y, 0, r + 0.75, r + 0.75, 0.1, 24, 3); for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, b = ((i + 1) / 24) * TAU, R = r + 0.7; M.bar([Math.sin(a) * R, y + 1, Math.cos(a) * R], [Math.sin(b) * R, y + 1, Math.cos(b) * R], 0.03, 3); if (i % 2) M.bar([Math.sin(a) * R, y, Math.cos(a) * R], [Math.sin(a) * R, y + 1, Math.cos(a) * R], 0.02, 3); }
    for (const s of [-0.2, 0.2]) M.bar([s, 0, q + 0.4], [s, h + 0.4, q + 0.5], 0.025, 3); for (let i = 0; i < h / 0.45; i++) M.bar([-0.2, i * 0.45, q + 0.42], [0.2, i * 0.45, q + 0.42], 0.016, 3);
  },
  /** White shrine front: stepped frame, deep many-cusped arch, a frieze of little arches, corner knobs. a: width, height, depth */
  'paltan-shrine'(M, p) {
    const [w, h, d] = p.a!, ow = w * 0.5, oh = h * 0.6, rise = ow * 0.5, n = M.far ? 6 : 14; M.kind('main');
    for (let r = 0; r < 3; r++) { // three nested arches stepping inward
      const s = 1 + (2 - r) * 0.16, z = -r * 0.35, W = r ? w * 0.98 : w, top = r ? h * 0.9 : h, line = pointed(ow * s, oh * s - rise * s, rise * s, n); M.mat('plasterWhite', 1.05 - r * 0.05);
      for (const q of [-1, 1]) flat(M, q < 0 ? -W / 2 : (ow * s) / 2, q < 0 ? (-ow * s) / 2 : W / 2, 0, top, z);
      for (let i = 0; i < n; i++) { const [ax, ay] = line[i], [bx, by] = line[i + 1]; M.quad([ax, ay, z], [bx, by, z], [bx, top, z], [ax, top, z]); M.quad([ax, ay, z - 0.36], [bx, by, z - 0.36], [bx, by, z], [ax, ay, z]); }
      for (const q of [-1, 1]) { const x = (q * ow * s) / 2; if (q < 0) M.quad([x, 0, z - 0.36], [x, 0, z], [x, oh * s - rise * s, z], [x, oh * s - rise * s, z - 0.36]); else M.quad([x, 0, z], [x, 0, z - 0.36], [x, oh * s - rise * s, z - 0.36], [x, oh * s - rise * s, z]); }
    }
    M.paint(0x2e6a4a, 0.6); lancet(M, 0, 0, ow, oh, -1.04, 8); // closed green door
    M.mat('plasterWhite', 1.03); M.quad([w / 2, 0, 0], [w / 2, 0, -d], [w / 2, h, -d], [w / 2, h, 0]); M.quad([-w / 2, 0, -d], [-w / 2, 0, 0], [-w / 2, h, 0], [-w / 2, h, -d]); M.quad([w / 2, 0, -d], [-w / 2, 0, -d], [-w / 2, h, -d], [w / 2, h, -d]); M.quad([-w / 2, h, 0], [w / 2, h, 0], [w / 2, h, -d], [-w / 2, h, -d]);
    for (const y of [h * 0.79, h]) M.box(0, y, -d / 2, w + 0.36, 0.16, d + 0.36); if (M.far) return;
    M.kind('detail'); M.paint(0x6b7068, 0.9); const c = 9; for (let i = 0; i < c; i++) lancet(M, -w / 2 + ((i + 0.5) * w) / c, h * 0.83, (w / c) * 0.5, h * 0.12, 0.02, 6);
    M.mat('plasterWhite', 1.05); for (const x of [-1, 1]) for (const z of [0, -d]) M.lathe((x * w) / 2, h + 0.16, z, [[0.16, 0], [0.24, 0.16], [0.18, 0.4], [0.05, 0.55], [0, 0.85]], 8);
  },
  /** Delivery van: red with a white band (post), or white (jeep-like office car) when t is 'white'. a: length */
  'paltan-van'(M, p) {
    const post = p.t !== 'white', L = 4.3, w = 0.88, hex = post ? 0xb32a22 : 0xd9d6cc; M.kind('main'); M.paint(hex, 0.45, 'metal', 0.1);
    const line: [number, number][] = post ? [[-L / 2, 0.38], [L / 2, 0.38], [L / 2, 0.95], [L / 2 - 0.5, 1.08], [L / 2 - 1.15, 1.95], [-L / 2, 2.05]] : [[-L / 2, 0.42], [L / 2, 0.42], [L / 2, 1.02], [L / 2 - 1.15, 1.12], [L / 2 - 1.75, 1.82], [-L / 2, 1.86]];
    for (const s of [-1, 1]) for (let i = 1; i < line.length - 1; i++) { const A: V = [s * w, line[0][1], line[0][0]], B: V = [s * w, line[i][1], line[i][0]], C: V = [s * w, line[i + 1][1], line[i + 1][0]]; if (s > 0) M.tri(A, C, B); else M.tri(A, B, C); }
    for (let i = 1; i < line.length; i++) { const a = line[i], b = line[(i + 1) % line.length]; if (i === 3 && post || i === 3 && !post) M.paint(0x26323a, 0.25); else M.paint(hex, 0.45, 'metal', 0.1); M.quad([-w, a[1], a[0]], [w, a[1], a[0]], [w, b[1], b[0]], [-w, b[1], b[0]]); }
    M.paint(0x26323a, 0.25); for (const s of [-1, 1]) for (const [z0, z1] of post ? [[0.35, 1.05]] : [[-1.75, -0.75], [-0.62, 0.2]]) { const q: V[] = [[s * (w + 0.01), 1.2, z1], [s * (w + 0.01), 1.2, z0], [s * (w + 0.01), 1.72, z0], [s * (w + 0.01), 1.72, z1 - 0.25]]; if (s > 0) M.quad(q[0], q[1], q[2], q[3]); else M.quad(q[1], q[0], q[3], q[2]); }
    if (post) { M.paint(0xe9e2d2, 0.6); for (const s of [-1, 1]) M.box(s * (w + 0.005), 0.98, -0.75, 0.012, 0.14, 2.6); }
    M.paint(0x1d1d1c, 0.95); for (const s of [-1, 1]) for (const z of [-1.35, 1.3]) M.sub(s * (w - 0.08), 0.33, z, 0, 0, PI / 2, () => M.cyl(0, -0.1, 0, 0.33, 0.33, 0.2, M.far ? 6 : 10, 3));
    M.kind('detail'); M.paint(0xf0e6c4, 0.3, 'plain', 0, 0.15); for (const s of [-1, 1]) M.box(s * 0.62, 0.72, L / 2, 0.24, 0.15, 0.05); M.mat('metal', 0.7); M.box(0, 0.4, L / 2 + 0.04, 1.7, 0.14, 0.1); if (post) M.sub(w, 0, 0, PI / 2, 0, 0, () => M.sign('~ডাক বিভাগ', 0.9, 1.25, 0.012, 1.5, 0.42));
  },
  /** Shop goods on a wall. a: width, height, kind (0 cricket bats, 1 jerseys, 2 trophies, 3 books, 4 watches and glasses, 5 bangles and gold, 6 prayer mats and caps) */
  'paltan-goods'(M, p) {
    const [w, h, k] = p.a!; M.kind('detail'); M.mat('wood', 0.85, 'grain'); M.box(0, 0, -0.02, w, h, 0.04, 'z'); if (M.far) return; M.kind('fine');
    if (k === 0) for (let i = 0; i < w / 0.24; i++) { const x = -w / 2 + 0.14 + i * 0.24, y = h * 0.32; M.paint(i % 3 ? 0xe2c48c : 0xd2a868, 0.6); M.box(x, y, 0.06, 0.11, 0.56, 0.05, 'z'); M.paint([0xb8322a, 0x1f4f78, 0x2b2f33][i % 3], 0.8); M.box(x, y + 0.56, 0.06, 0.035, 0.3, 0.035, 'z'); }
    else if (k === 1) for (let i = 0; i < w / 0.62; i++) for (const y of [h * 0.12, h * 0.55]) { const x = -w / 2 + 0.34 + i * 0.62, c = [0x1c6b47, 0xb8322a, 0xe8e2d2, 0x2f6ea1, 0xe2ad45][(i * 2 + (y > 1 ? 1 : 0)) % 5]; M.paint(c, 0.95, 'cloth'); flat(M, x - 0.17, x + 0.17, y, y + 0.6, 0.05); M.quad([x - 0.3, y + 0.36, 0.05], [x - 0.17, y + 0.3, 0.05], [x - 0.17, y + 0.6, 0.05], [x - 0.24, y + 0.58, 0.05]); M.quad([x + 0.17, y + 0.3, 0.05], [x + 0.3, y + 0.36, 0.05], [x + 0.24, y + 0.58, 0.05], [x + 0.17, y + 0.6, 0.05]); }
    else if (k === 2) for (let r = 0; r < 3; r++) { const y = 0.5 + r * 0.55; M.mat('woodDark', 1.1, 'grain'); M.box(0, y - 0.04, 0.12, w - 0.1, 0.04, 0.26, 'z'); for (let i = 0; i < w / 0.3; i++) { const x = -w / 2 + 0.2 + i * 0.3, s = 0.7 + rnd(p, r * 9 + i) * 0.5; M.paint(i % 4 ? 0xd9a93f : 0xc3c9cc, 0.3, 'metal', 0.6); M.lathe(x, y, 0.14, [[0.07 * s, 0], [0.06 * s, 0.05], [0.02 * s, 0.08], [0.02 * s, 0.14 * s], [0.07 * s, 0.22 * s], [0.085 * s, 0.32 * s]], 6); } }
    else if (k === 3) for (let r = 0; r < 5; r++) { const y = 0.12 + r * 0.42; M.mat('woodDark', 1.1, 'grain'); M.box(0, y - 0.03, 0.1, w - 0.05, 0.03, 0.22, 'z'); let x = -w / 2 + 0.05, i = 0; while (x < w / 2 - 0.12) { const b = 0.05 + rnd(p, r * 31 + i) * 0.09; M.paint(CLOTHS[(i * 5 + r) % 8], 0.85); M.box(x + b / 2, y, 0.1, b - 0.008, 0.22 + rnd(p, i + r) * 0.12, 0.18, 'yz'); x += b; i++; } }
    else if (k === 6) for (let i = 0; i < w / 0.5; i++) { const x = -w / 2 + 0.28 + i * 0.5; M.paint([0x7a2f3a, 0x24543f, 0x2f4f7a, 0x8a6a34][i % 4], 0.95, 'cloth'); flat(M, x - 0.2, x + 0.2, h * 0.4, h * 0.95, 0.05); M.paint(0xe6d9b4, 0.95, 'cloth'); lancet(M, x, h * 0.46, 0.26, h * 0.36, 0.06, 6); M.paint(0xefeadd, 0.95, 'cloth'); M.lathe(x, h * 0.16, 0.16, [[0.11, 0], [0.11, 0.08], [0, 0.11]], 8); }
    else for (let r = 0; r < 4; r++) for (let i = 0; i < w / 0.2; i++) { const x = -w / 2 + 0.14 + i * 0.2, y = 0.35 + r * 0.42; M.paint(k === 5 ? 0xe0b03c : i % 2 ? 0xd6d9da : 0x33373a, 0.3, 'metal', 0.6); M.sub(x, y, 0.05, 0, PI / 2, 0, () => M.cyl(0, 0, 0, 0.055, 0.055, 0.02, 7, 1)); }
  },
};
