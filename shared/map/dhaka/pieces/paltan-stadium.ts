/** Pieces of the two stadiums on the Paltan side: one ring segment drawn cheaply, the fields, floodlight masts, gate pylon. */
import type { Mesher, V } from '../../structures/mesh';
import type { Piece } from '../../structures/pieces';

const PI = Math.PI;
const SEAT = [0xb32b2a, 0xdad7ce, 0x8f9698, 0xb32b2a, 0xdad7ce];
/** Outline of an oval made of two half circles joined by straight sides of length 2 * s, from the centre, counter-clockwise from above. */
function oval(r: number, s: number, n: number): [number, number][] { const o: [number, number][] = []; for (let e = 0; e < 2; e++) for (let i = 0; i <= n; i++) { const a = (e ? PI / 2 : -PI / 2) + (i / n) * PI; o.push([Math.sin(a) * r, (e ? -s : s) + Math.cos(a) * r]); } return o; }
/** Flat ring between two such outlines, facing up; inner 0 fills it. */
function sheet(M: Mesher, r0: number, r1: number, s: number, y: number, n: number) {
  const a = oval(r1, s, n), b = r0 > 0 ? oval(r0, s, n) : null, m = a.length;
  if (b) { for (let i = 0; i < m; i++) { const j = (i + 1) % m; M.quad([a[i][0], y, a[i][1]], [a[j][0], y, a[j][1]], [b[j][0], y, b[j][1]], [b[i][0], y, b[i][1]]); } return; }
  for (let e = 0; e < 2; e++) for (let i = 0; i < n; i++) { const o = e * (n + 1); M.tri([0, y, e ? -s : s], [a[o + i][0], y, a[o + i][1]], [a[o + i + 1][0], y, a[o + i + 1][1]]); }
  M.quad([-r1, y, s], [r1, y, s], [r1, y, -s], [-r1, y, -s]);
}
const box2 = (M: Mesher, x0: number, x1: number, z0: number, z1: number, y: number) => M.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]);

export const STADIUM_PIECES: Record<string, Piece> = {
  /**
   * One facet of a stand; the frame stands on the centre of its curve with +Z pointing out of the ground.
   * a: inner radius, outer radius, half angle, extra half width, front height, back height, rows, back depth, tunnel half width (0 none), roof (0 none, 1 cloth on steel hoops, 2 flat white), seat colour, outside (0 plain, 1 shops below).
   * t: shop names separated by |, or the gate name on a tunnel facet.
   */
  'paltan-stand'(M, p) {
    const [r0, r1, ang, hw, y0, y1, rows, bd, tw, roof, col, out] = p.a!, sn = Math.sin(ang), cs = Math.cos(ang), rb = r1 - bd, W = (r: number) => hw + r * sn, P = (u: number, r: number, y: number): V => [u * W(r), y, r * cs];
    M.kind('main');
    const n = M.far ? Math.max(3, Math.round(rows / 3)) : rows, rf = r0 + 0.95, dr = (rb - rf) / n, dy = (y1 - y0) / n, TH = 3;
    /** Strip across the facet between two shares of its width, leaving the tunnel cut open. */
    const strip = (r: number, y: number, q: number, y2: number, u: number, low: boolean) => {
      const f = (a: number, b: number) => M.quad([a * W(r), y, r * cs], [b * W(r), y, r * cs], [b * W(q), y2, q * cs], [a * W(q), y2, q * cs]);
      if (!tw || !low) { M.quad(P(u, r, y), P(-u, r, y), P(-u, q, y2), P(u, q, y2)); return; }
      const g = tw + 0.1; M.quad([-g, y, r * cs], [-u * W(r), y, r * cs], [-u * W(q), y2, q * cs], [-g, y2, q * cs]); M.quad([u * W(r), y, r * cs], [g, y, r * cs], [g, y2, q * cs], [u * W(q), y2, q * cs]); void f;
    };
    M.mat('concrete', 1.02); strip(r0, 0, r0, y0, 1, true); strip(r0, y0, rf, y0, 1, true);
    for (let i = 0; i < n; i++) {
      const r = rf + i * dr, y = y0 + i * dy, low = y + dy < TH + 0.35;
      M.mat('concrete', 1.04); strip(r, y, r, y + dy, 1, low); strip(r, y + dy, r + dr, y + dy, 1, low);
      M.paint(SEAT[col % 5], 0.6); const a = r + dr * (M.far ? 0.05 : 0.42), sy = y + dy + (M.far ? 0.04 : 0.3); strip(a, sy - (M.far ? dy : 0.26), a, sy, 0.9, low); strip(a, sy, a + dr * 0.5, sy, 0.9, low);
    }
    M.mat('concrete', 1.06); strip(rb, y1, r1, y1, 1, false);
    if (tw) { // cut through the stand, open to the sky in front, roofed behind
      const zc = r0 + ((TH + 0.3 - y0) / (y1 - y0)) * (rb - r0); M.mat('concrete', 0.9);
      for (const s of [-1, 1]) { const x = s * tw, a: V = [x, 0, r0 * cs], b: V = [x, 0, rb * cs], c: V = [x, y1 - 0.1, rb * cs], d: V = [x, y0, r0 * cs]; if (s > 0) M.quad(b, a, d, c); else M.quad(a, b, c, d); M.quad([x - s * 0, y0, r0 * cs], [x + s * 0.1, y0, r0 * cs], [x + s * 0.1, y1, rb * cs], [x, y1, rb * cs], { both: true }); }
      M.quad([-tw, TH, zc * cs], [tw, TH, zc * cs], [tw, TH, r1 * cs], [-tw, TH, r1 * cs]); M.quad([tw, TH, zc * cs], [-tw, TH, zc * cs], [-tw, TH + 1.1, zc * cs], [tw, TH + 1.1, zc * cs], { both: true });
    }
    // outside
    const z = r1 * cs + 0.03, w = W(r1); const F = (x0: number, x1: number, a: number, b: number, o = 0) => M.quad([x0, a, z + o], [x1, a, z + o], [x1, b, z + o], [x0, b, z + o]);
    if (out) {
      const k = tw ? 0 : 2, bw = (2 * w) / 2, nm = (p.t ?? '').split('|');
      for (let i = 0; i < k; i++) { const x = -w + (i + 0.5) * bw; if (nm[i]?.startsWith('+')) continue; M.mat(i % 2 ? 'metal' : 'paintBlue', 1, 'shutter'); F(x - bw * 0.42, x + bw * 0.42, 0, 2.35); }
      for (let i = 0; i < k; i++) if (nm[i]) { const x = -w + (i + 0.5) * bw, t = nm[i].replace('+', ''); M.sign(t, x, 2.45, z + 0.04, bw * 0.9, 0.65); }
      M.mat('concrete', 1.08); M.box(0, 3.15, z + 0.35, 2 * w + 0.3, 0.22, 0.78, 'z'); // sun shade over the footpath
      M.paint(0x2f3638, 0.6); F(-w + 0.25, w - 0.25, 4.35, 5.35, 0.01); M.mat('plasterWhite', 1); for (let i = 0; i <= 4; i++) M.box(-w + (i * 2 * w) / 4, 3.35, z + 0.12, 0.2, y1 - 3.35, 0.26, 'zyY');
      M.mat('concrete', 1.1); M.box(0, y1 - 0.75, z + 0.3, 2 * w + 0.2, 0.75, 0.6, 'z');
      if (tw) { M.paint(0x9c2c2a, 0.6); F(-tw - 0.9, tw + 0.9, 3.05, 4.3, 0.06); if (p.t) M.sign(p.t, 0, 3.15, z + 0.12, tw * 2 + 1.2, 1.05); for (const s of [-1, 1]) { M.paint(0x9c2c2a, 0.6); M.box(s * (tw + 0.45), 0, z + 0.1, 0.85, 3.1, 0.3, 'zy'); } }
    } else { M.mat('concrete', 1); for (const u of [-1, 0]) M.box(u * w + 0.12, 0, z + 0.12, 0.26, y1, 0.3, 'zy'); if (tw && p.t) M.sign(p.t, 0, 2.9, z + 0.05, tw * 2 + 0.6, 0.8); }
    if (roof === 1) {
      const cl = [0xe9dfc6, 0xdcd3be][col % 2], ri = r0 + (rb - r0) * 0.28, top = y1 + 5, rm = (ri + r1) / 2; M.paint(cl, 0.9, 'cloth');
      const A = (u: number, r: number, y: number) => P(u, r, y), e = 0.98; // cloth hangs between hoops: high on them, low in the middle
      for (const [u0, u1, h0, h1] of [[-e, 0, 0, -1.05], [0, e, -1.05, 0]]) for (const [a, b, ya, yb] of [[ri, rm, top - 0.4, top + 0.35], [rm, r1 - 0.2, top + 0.35, top - 0.5]]) M.quad(A(u1, a, ya + h1), A(u0, a, ya + h0), A(u0, b, yb + h0), A(u1, b, yb + h1), { both: true });
      M.paint(0xd8cfae, 0.5, 'metal', 0.15); // hoop at the left edge, springing from the sun shade
      const hoop: [number, number][] = M.far ? [[r1 + 0.35, 3.2], [r1 + 0.55, y1 + 2], [r1 - 1, top + 0.1], [ri - 0.6, top - 0.2]] : [[r1 + 0.35, 3.2], [r1 + 0.75, y1 + 0.6], [r1 + 0.55, y1 + 2.8], [r1 - 0.2, top - 0.6], [r1 - 1.5, top + 0.15], [rm, top + 0.45], [ri - 0.6, top - 0.2]];
      const B = (q: [number, number], d = 0): V => [-W(r1) * (q[0] > r1 ? 1 : W(q[0]) / W(r1)), q[1] - d, q[0] * cs]; for (let i = 1; i < hoop.length; i++) { M.bar(B(hoop[i - 1]), B(hoop[i]), 0.13, 5); }
      M.bar(B([rb + 0.4, y1]), B([rb + 0.1, top + 0.3]), 0.1, 5); M.bar(P(-1, r1 + 0.6, y1 + 2.6), P(1, r1 + 0.6, y1 + 2.6), 0.07, 4);
      if (!M.far) { M.kind('detail'); M.bar(B([rb + 0.3, y1 + 2.4]), B([ri + 1, top - 0.1]), 0.05, 4); M.bar(P(-1, r1 - 0.2, top - 0.6), P(1, r1 - 0.2, top - 0.6), 0.06, 4); M.bar(P(-1, ri, top - 0.45), P(1, ri, top - 0.45), 0.04, 4); }
    } else if (roof === 2) {
      const ri = r0 + (rb - r0) * 0.2, t = y1 + 3.4; M.mat('plasterWhite', 1.06); M.quad(P(-1, r1 + 0.4, t + 0.35), P(1, r1 + 0.4, t + 0.35), P(1, ri, t + 1), P(-1, ri, t + 1)); M.quad(P(1, r1 + 0.4, t), P(-1, r1 + 0.4, t), P(-1, ri, t + 0.75), P(1, ri, t + 0.75)); M.quad(P(1, ri, t + 0.75), P(-1, ri, t + 0.75), P(-1, ri, t + 1), P(1, ri, t + 1)); M.quad(P(-1, r1 + 0.4, t), P(1, r1 + 0.4, t), P(1, r1 + 0.4, t + 0.35), P(-1, r1 + 0.4, t + 0.35));
      M.mat('concrete', 1.05); for (const r of [rb + 0.3, r1 - 0.25]) M.bar(P(-0.97, r, y1), P(-0.97, r, t + 0.2), 0.14, 4);
    }
  },
  /** Running track, grass, football pitch with stripes and lines. a: inside radius, half straight, pitch half width, pitch half length */
  'paltan-field'(M, p) {
    const [r, s, px, pz] = p.a!, n = M.far ? 10 : 18, y = 0.05; M.kind('main');
    M.paint(0x9a4534, 0.95, 'plaster'); sheet(M, r - 5.2, r, s, y, n); M.paint(0x5d8038, 0.98, 'plaster'); sheet(M, 0, r - 5.2, s, y, n);
    const k = 11; for (let i = 0; i < k; i++) { M.paint(i % 2 ? 0x5f8f3c : 0x4f7d33, 0.98, 'plaster'); box2(M, -px, px, -pz + (i * 2 * pz) / k, -pz + ((i + 1) * 2 * pz) / k, y + 0.035); }
    M.paint(0xf1efe6, 0.9); const L = 0.14, z = y + 0.06, ln = (x0: number, x1: number, z0: number, z1: number) => box2(M, x0, x1, z0, z1, z), a = px - 0.8, b = pz - 0.8;
    for (const q of [-1, 1]) { ln(q * a - L / 2, q * a + L / 2, -b, b); ln(-a, a, q * b - L / 2, q * b + L / 2); if (M.far) continue; const e = b * q, i = (b - 6) * q, w = 8; ln(-w, w, i - L / 2, i + L / 2); for (const u of [-w, w]) ln(u - L / 2, u + L / 2, Math.min(e, i), Math.max(e, i)); const i2 = (b - 2.4) * q; ln(-3.6, 3.6, i2 - L / 2, i2 + L / 2); for (const u of [-3.6, 3.6]) ln(u - L / 2, u + L / 2, Math.min(e, i2), Math.max(e, i2)); }
    ln(-a, a, -L / 2, L / 2); const c = M.far ? 10 : 24, R = 4; for (let i = 0; i < c; i++) { const q = (i / c) * PI * 2, w = ((i + 1) / c) * PI * 2, Q = (g: number, h: number): V => [Math.sin(g) * h, z, Math.cos(g) * h]; M.quad(Q(q, R), Q(w, R), Q(w, R - L), Q(q, R - L)); }
    if (M.far) return; M.kind('detail'); M.paint(0xe6d9cc, 0.9); for (let i = 1; i < 6; i++) sheet(M, r - 0.4 - i * 0.8 - 0.05, r - 0.4 - i * 0.8, s, y + 0.02, n);
  },
  /** Blue hockey turf with its lines and green run-off. a: half width, half length, margin */
  'paltan-turf'(M, p) {
    const [x, z, e] = p.a!, y = 0.05; M.kind('main'); M.paint(0x4d7a3c, 0.95, 'plaster'); box2(M, -x - e, x + e, -z - e, z + e, y); M.paint(0x2c5fa8, 0.8, 'plaster'); box2(M, -x, x, -z, z, y + 0.035);
    M.paint(0xf1efe6, 0.9); const L = 0.14, h = y + 0.06, ln = (a: number, b: number, c: number, d: number) => box2(M, a, b, c, d, h), a = x - 0.7, b = z - 0.7;
    for (const q of [-1, 1]) { ln(q * a - L / 2, q * a + L / 2, -b, b); ln(-a, a, q * b - L / 2, q * b + L / 2); ln(-a, a, q * b * 0.5 - L / 2, q * b * 0.5 + L / 2); if (!M.far) for (let i = 0; i < 14; i++) { const u = -PI / 2 + (i / 14) * PI, v = u + PI / 14, Q = (g: number, r: number): V => [Math.sin(g) * r, h, q * (b - Math.cos(g) * r)], A = Q(u, 6), B = Q(v, 6), C = Q(v, 5.86), D = Q(u, 5.86); if (q > 0) M.quad(B, A, D, C); else M.quad(A, B, C, D); } }
    ln(-a, a, -L / 2, L / 2);
  },
  /** Goal with net. a: width, height, depth */
  'paltan-goal'(M, p) {
    const [w, h, d] = p.a!; M.kind('main'); M.paint(0xf0eee6, 0.5); for (const s of [-1, 1]) { M.bar([(s * w) / 2, 0, 0], [(s * w) / 2, h, 0], 0.06, 5); M.bar([(s * w) / 2, h, 0], [(s * w) / 2, 0, -d], 0.025, 3); } M.bar([-w / 2, h, 0], [w / 2, h, 0], 0.06, 5);
    M.kind('cut'); M.paint(0xe9e6dc, 0.95, 'net'); M.quad([-w / 2, 0.02, -d], [w / 2, 0.02, -d], [w / 2, h, 0], [-w / 2, h, 0]);
  },
  /** Floodlight mast: red and white lattice with a slanted bank of lamps facing +Z. a: height */
  'paltan-mast'(M, p) {
    const h = p.a![0], b = M.far ? 5 : 9, wd = (y: number) => 0.98 - (y / h) * 0.45, c: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; M.kind('main');
    for (let i = 0; i < b; i++) { const ya = (i * h) / b, yb = ((i + 1) * h) / b, a = wd(ya) / 1, e = wd(yb) / 1; M.paint(i % 2 ? 0xe3ddd0 : 0xa8433a, 0.6, 'metal', 0.1); for (let q = 0; q < 4; q++) { const [x, z] = c[q], [x2, z2] = c[(q + 1) % 4]; M.bar([x * a, ya, z * a], [x * e, yb, z * e], 0.1, 4); if (q % 2 === i % 2 || !M.far) M.bar([x * a, ya, z * a], [x2 * e, yb, z2 * e], 0.055, 3); if (!M.far) M.bar([x * e, yb, z * e], [x2 * e, yb, z2 * e], 0.05, 3); } }
    M.sub(0, h - 0.4, 0.7, 0, 0.28, 0, () => { M.mat('metal', 0.75); M.box(0, 0, -0.12, 6.4, 4.6, 0.14); M.paint(0xf6f0dc, 0.25, 'plain', 0, 0.22); if (M.far) { for (let r = 0; r < 4; r++) M.quad([-3, 0.2 + r * 1.1, 0], [3, 0.2 + r * 1.1, 0], [3, 0.95 + r * 1.1, 0], [-3, 0.95 + r * 1.1, 0]); } else for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) M.box(-2.6 + q * 1.04, 0.22 + r * 1.1, 0.06, 0.78, 0.74, 0.22, 'z'); });
  },
  /** Leaning grey gate pylon with a fan of white steel on top. a: height. t: gate number */
  'paltan-pylon'(M, p) {
    const h = p.a![0], P = (x: number, y: number, z: number): V => [x * (1 - (y / h) * 0.3), y, z * (1 - (y / h) * 0.3)]; M.kind('main'); M.mat('concrete', 1.06);
    const f = (a: [number, number], b: [number, number], y0: number, y1: number) => M.quad(P(a[0], y0, a[1]), P(b[0], y0, b[1]), P(b[0], y1, b[1]), P(a[0], y1, a[1])), q: [number, number][] = [[-1, 0.75], [1, 0.75], [1, -0.75], [-1, -0.75]];
    for (let i = 0; i < 4; i++) f(q[i], q[(i + 1) % 4], 0, h); M.quad(P(-1, h, 0.75), P(1, h, 0.75), P(1, h, -0.75), P(-1, h, -0.75));
    if (!M.far) { M.kind('detail'); M.mat('concrete', 0.75); for (let y = 0.9; y < h; y += 0.9) for (const s of [1, -1]) M.quad(P(-1 * s, y, 0.755 * s), P(1 * s, y, 0.755 * s), P(1 * s, y + 0.03, 0.755 * s), P(-1 * s, y + 0.03, 0.755 * s)); }
    M.sub(0, h * 0.62, 0.64, 0, -0.02, 0, () => M.sign('~' + (p.t ?? '১'), 0, 0, 0, 1.15, 1.15)); M.sub(0, h * 0.78, 0.6, 0, -0.02, 0, () => M.sign('~গেট', 0, 0, 0, 1.2, 0.5));
    M.kind('main'); M.paint(0xe6e4db, 0.5, 'metal', 0.1); const n = M.far ? 5 : 11, a: V = [-1.2, h + 0.3, 0], b: V = [2.6, h + 3.4, 0], w = 1.9;
    for (const s of [-1, 1]) { M.bar([a[0], a[1], s * w], [b[0], b[1], s * w], 0.09, 4); M.bar([0.2, h - 0.2, s * 0.4], [0.7, h + 1.8, s * w], 0.08, 4); M.bar([0.3, h - 0.2, s * 0.4], [2.2, h + 3, s * w], 0.06, 4); }
    for (let i = 0; i < n; i++) { const t = i / (n - 1); M.bar([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, -w], [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, w], 0.045, 4); }
  },
};
