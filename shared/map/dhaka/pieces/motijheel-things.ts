/** Sculptures, walls, tanks and shop-floor things of the Motijheel side. */
import type { Mesher, V } from '../../structures/mesh';
import { rnd, type Piece } from '../../structures/pieces';
import { coat, flat, glass } from './motijheel-faces';

const TAU = Math.PI * 2;
/** One leaf of a flower: starts r0 out and y0 up, leans from angle a (above level) to b along its length, boat-shaped across. */
function leaf(M: Mesher, o: { r0: number; y0: number; a: number; b: number; len: number; w: number; cup: number; col: number; rim?: number; vein?: number }) {
  const n = M.far ? 4 : 7, pts: { c: V; n: V; w: number }[] = []; let z = o.r0, y = o.y0;
  for (let i = 0; i <= n; i++) { const t = i / n, a = o.a + (o.b - o.a) * t, s = o.len / n; pts.push({ c: [0, y, z], n: [0, -Math.cos(a), Math.sin(a)], w: o.w * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88) ** 1.12), 0.8) }); z += Math.cos(a) * s; y += Math.sin(a) * s; }
  const at = (i: number, u: number): V => { const q = pts[i], k = o.cup * u * u * q.w; return [u * q.w, q.c[1] - q.n[1] * k, q.c[2] - q.n[2] * k]; }, nor = (i: number, u: number): V => { const q = pts[i]; return [u * 0.75, q.n[1], q.n[2]]; };
  const strip = (u0: number, u1: number, lift = 0) => { for (let i = 0; i < n; i++) { const up = (p: V, q: V): V => (lift ? [p[0] + q[0] * lift, p[1] + q[1] * lift, p[2] + q[2] * lift] : p); const na = nor(i, u0), nb = nor(i, u1), nc = nor(i + 1, u1), nd = nor(i + 1, u0); M.quad(up(at(i, u0), na), up(at(i, u1), nb), up(at(i + 1, u1), nc), up(at(i + 1, u0), nd), { n: [na, nb, nc, nd], both: !lift }); } };
  M.paint(o.col, 0.45); const e = o.rim ? 0.9 : 1; if (M.far) { strip(-e, 0); strip(0, e); } else { strip(-e, -0.45); strip(-0.45, 0); strip(0, 0.45); strip(0.45, e); }
  if (o.rim) { M.paint(o.rim, 0.5); strip(-1, -e); strip(e, 1); }
  if (o.vein && !M.far) { M.paint(o.vein, 0.5); for (const u of [-0.66, -0.4, -0.14, 0.14, 0.4, 0.66]) strip(u - 0.022, u + 0.022, 0.012); }
}
/** Wave-topped ring wall of the pool. */
function waveWall(M: Mesher, r: number, t: number, h: number, amp: number, waves: number, n: number, face: number, cap: number) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, y = (q: number) => h + Math.sin(q * waves) * amp, P = (q: number, rr: number, yy: number): V => [Math.sin(q) * rr, yy, Math.cos(q) * rr];
    M.paint(face, 0.75); M.quad(P(a, r, 0), P(b, r, 0), P(b, r, y(b)), P(a, r, y(a))); M.quad(P(b, r - t, 0), P(a, r - t, 0), P(a, r - t, y(a)), P(b, r - t, y(b)));
    M.paint(cap, 0.7); M.quad(P(a, r + 0.06, y(a) - 0.1), P(b, r + 0.06, y(b) - 0.1), P(b, r + 0.06, y(b) + 0.08), P(a, r + 0.06, y(a) + 0.08)); M.quad(P(a, r + 0.06, y(a) + 0.08), P(b, r + 0.06, y(b) + 0.08), P(b, r - t - 0.04, y(b) + 0.08), P(a, r - t - 0.04, y(a) + 0.08));
    if (!M.far) M.quad(P(b, r - t - 0.04, y(b) - 0.1), P(a, r - t - 0.04, y(a) - 0.1), P(a, r - t - 0.04, y(a) + 0.08), P(b, r - t - 0.04, y(b) + 0.08));
  }
}
const disc = (M: Mesher, x: number, y: number, z: number, r: number, n = 9, ry = r) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; M.tri([x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * ry, z], [x + Math.cos(b) * r, y + Math.sin(b) * ry, z]); } };

export const THINGS: Record<string, Piece> = {
  /** The Shapla: white water lily on a dark stem in a round pool, blue wave-topped wall with painted village scenes, grass, marigolds and a rail round it. a: pool radius, garden radius. */
  'motijheel-shapla'(M, p) {
    const [r, g] = p.a!; M.kind('main');
    // garden and pool
    M.paint(0x6d8a3e, 0.98, 'plain'); M.lathe(0, 0, 0, [[g - 0.12, 0], [g - 0.12, 0.2], [r + 0.02, 0.3]], M.far ? 20 : 36); coat(M, 0xd9d3c4, 'concrete'); M.lathe(0, 0, 0, [[g, 0], [g, 0.26], [g - 0.22, 0.26], [g - 0.22, 0.1]], M.far ? 20 : 36);
    waveWall(M, r, 0.3, 1.02, 0.17, 9, M.far ? 36 : 72, 0x4f9fc6, 0xe2a12e); coat(M, 0xe7e2d2, 'plain'); M.lathe(0, 0, 0, [[r + 0.12, 0], [r + 0.12, 0.34], [r, 0.42]], M.far ? 20 : 36);
    M.paint(0x2f4a40, 0.08, 'plain', 0.35); M.cyl(0, 0.1, 0, r - 0.3, r - 0.3, 0.42, M.far ? 14 : 28, 1);
    // flower
    const y = 1.75; M.paint(0x12382a, 0.6); M.lathe(0, 0, 0, [[0.95, 0.5], [0.62, 0.9], [0.55, 1.55], [0.75, y + 0.15], [1.25, y + 0.5]], 14, true);
    const ring = (n: number, a0: number, o: Parameters<typeof leaf>[1]) => { for (let i = 0; i < n; i++) M.sub(0, 0, 0, a0 + (i / n) * TAU, 0, 0, () => leaf(M, { ...o, len: o.len * (0.96 + rnd(p, i + n) * 0.08) })); };
    M.lit([0, 7, 0]);
    ring(8, 0.39, { r0: 0.55, y0: y + 0.1, a: 0.26, b: 0.86, len: 3.4, w: 0.9, cup: 0.42, col: 0x15402f, rim: 0xc9b23c, vein: 0x9fbf6a });
    ring(8, 0, { r0: 0.55, y0: y + 0.3, a: 0.5, b: 1.12, len: 3.7, w: 0.72, cup: 0.5, col: 0xcfcdc6 });
    ring(8, 0.39, { r0: 0.42, y0: y + 0.4, a: 0.86, b: 1.3, len: 4.05, w: 0.7, cup: 0.5, col: 0xe6e4dd });
    ring(5, 0.6, { r0: 0.2, y0: y + 0.5, a: 1.2, b: 1.45, len: 3.7, w: 0.62, cup: 0.5, col: 0xfaf8f2 });
    M.paint(0xe6b52c, 0.7); if (M.far) M.cyl(0, y + 0.6, 0, 0.5, 0.75, 1.7, 7, 1); else for (let i = 0; i < 22; i++) { const a = i * 2.4, q = 0.12 + (i / 22) * 0.62; M.bar([Math.sin(a) * q * 0.5, y + 0.5, Math.cos(a) * q * 0.5], [Math.sin(a) * q, y + 2.1 - q * 0.5, Math.cos(a) * q], 0.045, 4); } M.lit(null);
    // painted wall, flowers, rail
    M.kind('detail'); if (M.far) return;
    const C = [0xd9a03a, 0x2f7a4d, 0xb8432f, 0xe9dfc4, 0x26303a, 0x7fb3d0, 0xc76a35], F = (i: number, s: number, fn: () => void) => { const a = (i / 18) * TAU + s; M.sub(Math.sin(a) * (r + 0.02), 0, Math.cos(a) * (r + 0.02), a, 0, 0, fn); };
    for (let i = 0; i < 18; i++) F(i, 0.1, () => {
      M.paint(C[i % 7], 0.8); const k = i % 6;
      if (k === 0) { disc(M, 0, 0.66, 0.03, 0.2, 10, 0.12); M.tri([-0.18, 0.66, 0.03], [-0.36, 0.78, 0.03], [-0.36, 0.54, 0.03]); M.paint(0x23282b); disc(M, 0.12, 0.69, 0.035, 0.025, 6); }
      else if (k === 1) { disc(M, 0, 0.68, 0.03, 0.16); for (let q = 0; q < 8; q++) { const a = (q / 8) * TAU; M.tri([Math.cos(a) * 0.17, 0.68 + Math.sin(a) * 0.17, 0.03], [Math.cos(a + 0.4) * 0.17, 0.68 + Math.sin(a + 0.4) * 0.17, 0.03], [Math.cos(a + 0.2) * 0.27, 0.68 + Math.sin(a + 0.2) * 0.27, 0.03]); } M.paint(0x4f9fc6); disc(M, 0, 0.68, 0.035, 0.07); }
      else if (k === 2) { M.quad([-0.34, 0.6, 0.03], [-0.2, 0.5, 0.03], [0.2, 0.5, 0.03], [0.34, 0.6, 0.03]); M.paint(0xe9dfc4); M.tri([-0.02, 0.62, 0.03], [0.24, 0.62, 0.03], [-0.02, 0.88, 0.03]); }
      else if (k === 3) { for (let q = 0; q < 5; q++) M.tri([-0.2 + q * 0.1, 0.46, 0.03], [-0.16 + q * 0.1, 0.46, 0.03], [-0.2 + q * 0.11, 0.86, 0.03]); }
      else if (k === 4) { flat(M, -0.2, 0.2, 0.48, 0.7, 0.03); M.paint(0xb8432f); M.tri([-0.27, 0.7, 0.03], [0.27, 0.7, 0.03], [0, 0.9, 0.03]); }
      else { disc(M, 0, 0.66, 0.03, 0.13, 8, 0.18); M.paint(0x26303a); flat(M, -0.13, 0.13, 0.6, 0.63, 0.035); flat(M, -0.13, 0.13, 0.7, 0.73, 0.035); }
    });
    for (let i = 0; i < 54; i++) { const a = (i / 54) * TAU, q = g - 0.42; M.paint(i % 3 ? 0x3f6a2e : 0x55803a, 0.95); M.box(Math.sin(a) * q, 0.2, Math.cos(a) * q, 0.42, 0.24, 0.36); M.paint([0xe8962a, 0xe2b92e, 0xc8462c][i % 3], 0.8); for (let j = 0; j < 3; j++) M.box(Math.sin(a) * q + (rnd(p, i * 3 + j) - 0.5) * 0.4, 0.42, Math.cos(a) * q + (rnd(p, i * 5 + j) - 0.5) * 0.36, 0.1, 0.07, 0.1, 'y'); }
    M.paint(0x3d6f55, 0.6, 'metal'); for (let i = 0; i < 40; i++) { if (i % 10 < 2) continue; const a = (i / 40) * TAU, b = ((i + 1) / 40) * TAU, q = g - 0.12, A = (t: number, y2: number): V => [Math.sin(t) * q, y2, Math.cos(t) * q]; M.bar(A(a, 0.25), A(a, 0.86), 0.022); M.bar(A((a + b) / 2, 0.25), A((a + b) / 2, 0.8), 0.014); M.bar(A(a, 0.86), A(b, 0.86), 0.022); M.bar(A(a, 0.5), A(b, 0.5), 0.014); }
  },
  /** Balaka: four slim silver cranes standing close together, necks stretched to the sky, on a painted ring wall. a: plinth radius, height. */
  'motijheel-balaka'(M, p) {
    const [r, H] = p.a!; M.kind('main'); coat(M, 0xb9b2a2, 'concrete'); M.lathe(0, 0, 0, [[r, 0], [r, 0.95], [r - 0.2, 1.02], [r - 0.2, 0.8], [0, 0.8]], M.far ? 14 : 24);
    if (!M.far) { const C = [0x3a6fa0, 0xb8543a, 0xd8a23a, 0x3f7a4a, 0xe3d3a4]; for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; M.sub(Math.sin(a) * r, 0, Math.cos(a) * r, a, 0, 0, () => { M.paint(C[i % 5], 0.8); flat(M, -r * 0.19, r * 0.19, 0.15, 0.85, 0.01); M.paint(C[(i + 2) % 5], 0.8); disc(M, 0, 0.5, 0.02, 0.2, 8); }); } }
    const s = (H - 0.8) / 10; [[0.42, 0.3, 0.5, 1, 0.1], [-0.4, 0.36, 2.2, 0.96, -0.1], [-0.3, -0.42, 3.9, 0.9, 0.16], [0.44, -0.34, 5.4, 0.86, -0.06]].forEach(([x, z, yaw, k, lean], q) => M.sub(x, 0.8, z, yaw, 0.03 * (q % 2 ? 1 : -1), lean * 0.35, () => {
      const u = s * k, sil = 0xc9cdcd; M.paint(sil, 0.34, 'plain', 0.4);
      for (const l of [-1, 1]) { M.bar([l * 0.12 * u, 0, 0.05], [l * 0.13 * u, 2.5 * u, 0.04], 0.09 * u, 6); M.bar([l * 0.13 * u, 2.5 * u, 0.04], [l * 0.16 * u, 4.7 * u, 0], 0.12 * u, 6); }
      // body with folded wings, then the neck and the beak
      M.lathe(0, 0, 0, [[0.02, 3.7 * u], [0.2 * u, 4.1 * u], [0.5 * u, 5 * u], [0.62 * u, 5.8 * u], [0.52 * u, 6.6 * u], [0.28 * u, 7.15 * u], [0.17 * u, 7.6 * u]], 10, true);
      for (const l of [-1, 1]) { const P = (y: number, w: number, d: number): V => [l * w * u, y * u, d * u]; M.quad(P(6.7, 0.42, 0.2), P(5.7, 0.7, 0.24), P(4, 0.34, -0.34), P(5.9, 0.6, -0.36), { both: true }); M.tri(P(5.7, 0.7, 0.24), P(4.9, 0.6, 0.12), P(4, 0.34, -0.34), true); }
      const nk: V[] = [[0, 7.5 * u, 0], [0, 8.2 * u, 0.12 * u], [0, 8.9 * u, 0.06 * u], [0, 9.35 * u, 0.02 * u]]; for (let i = 0; i < 3; i++) M.bar(nk[i], nk[i + 1], (0.17 - i * 0.025) * u, 6); M.lathe(0, 9.25 * u, 0.02 * u, [[0.02, 0], [0.16 * u, 0.12 * u], [0.13 * u, 0.32 * u], [0.05 * u, 0.5 * u]], 8, true); M.paint(0x8f9696, 0.4, 'plain', 0.4); M.bar([0, 9.65 * u, 0.02 * u], [0, 10.4 * u, 0.12 * u], 0.035 * u, 4);
      if (!M.far) { M.paint(0x9da3a3, 0.45, 'plain', 0.4); for (const l of [-1, 1]) for (let i = 0; i < 6; i++) M.bar([l * (0.6 + 0.02 * i) * u, (6.3 - i * 0.32) * u, 0.24 * u], [l * (0.5 + 0.02 * i) * u, (5.7 - i * 0.32) * u, -0.3 * u], 0.018 * u, 4); }
    }));
  },
  /** Steel water tower: drum on a cone, on a ring of braced legs, a riser pipe down the middle. a: radius, leg height, cone height, drum height. */
  'motijheel-tank'(M, p) {
    const [r, h, c, d] = p.a!, n = 10, q = r * 0.86; M.kind('main'); const steel = 0xcfcbbd;
    M.paint(steel, 0.6, 'hull', 0.05); M.lathe(0, h, 0, [[0.7, 0], [r, c], [r, c + d]], M.far ? 18 : 28, true); M.paint(0xb9b5a8, 0.6, 'hull', 0.05); M.lathe(0, h + c + d, 0, [[r + 0.15, -0.1], [r + 0.15, 0.1], [r * 0.4, 1.1], [0, 1.4]], M.far ? 14 : 24);
    M.paint(0x8a4b30, 0.9, 'rust'); M.lathe(0, h, 0, [[r + 0.05, c - 0.2], [r + 0.05, c + 0.25]], M.far ? 14 : 28); M.lathe(0, h, 0, [[r + 0.04, c + d * 0.62], [r + 0.04, c + d * 0.66]], M.far ? 14 : 28);
    M.paint(0xa39f92, 0.7, 'metal', 0.1); M.cyl(0, 0, 0, 0.55, 0.55, h + 0.3, 12, 0);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, P = (t: number, y: number, k = 1): V => [Math.sin(t) * q * k, y, Math.cos(t) * q * k]; M.paint(0xb5b1a3, 0.7, 'metal', 0.1); M.bar(P(a, 0, 1.06), P(a, h + c * 0.86), 0.2, 6); for (const f of [0.34, 0.68, 1]) M.bar(P(a, h * f), P(b, h * f), 0.09); if (!M.far) for (const f of [0, 0.34, 0.68]) { M.bar(P(a, h * f), P(b, h * (f + 0.33)), 0.035); M.bar(P(b, h * f), P(a, h * (f + 0.33)), 0.035); } }
    coat(M, 0x9a9588, 'concrete'); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; M.box(Math.sin(a) * q * 1.06, 0, Math.cos(a) * q * 1.06, 0.9, 0.4, 0.9, 'y'); }
    M.paint(0x6d6a62, 0.7, 'metal'); M.kind('detail'); if (!M.far) { for (const s of [-0.22, 0.22]) M.bar([s, 1.8, r + 0.12], [s, h + c + d, r + 0.12], 0.03); for (let y = 2; y < h + c + d; y += 0.42) M.bar([-0.22, y, r + 0.12], [0.22, y, r + 0.12], 0.015); }
  },
  /** Low wall with white iron pickets (Bangladesh Bank). a: length, wall height, total height. */
  'motijheel-picket'(M, p) {
    const [l, w, h] = p.a!; M.kind('main'); coat(M, 0xcfc8b4); M.box(0, 0, 0, l, w, 0.34); M.paint(0xe8e6de, 0.6); M.box(0, w + 0.18, 0, l, 0.06, 0.06); M.box(0, h - 0.3, 0, l, 0.06, 0.06);
    const n = Math.round(l / (M.far ? 1.6 : 0.2)); for (let i = 0; i <= n; i++) M.box(-l / 2 + (i * l) / n, w, 0, M.far ? 0.12 : 0.05, h - w, 0.03, M.far ? 'yY' : 'y');
    coat(M, 0xd8d2c0); const k = Math.max(1, Math.round(l / 4)); for (let i = 0; i <= k; i++) M.box(-l / 2 + (i * l) / k, 0, 0, 0.36, h + 0.1, 0.42);
  },
  /** Compound wall in panels with a coping. m face, t coping colour as hex text. a: length, height, panel length. */
  'motijheel-wall'(M, p) {
    const [l, h, q = 3.4] = p.a!, n = Math.max(1, Math.round(l / q)); M.kind('main'); M.mat(p.m ?? 'brick', p.tint ?? 1); M.box(0, 0, 0, l, h, 0.24, 'y'); coat(M, parseInt(p.t ?? 'd8cfb8', 16)); M.box(0, h, 0, l, 0.12, 0.4); M.box(0, 0, 0, l, 0.35, 0.34, 'y'); for (let i = 0; i <= n; i++) M.box(-l / 2 + (i * l) / n, 0, 0, 0.36, h + 0.06, 0.36, 'y');
  },
  /** Boundary wall of Bangabhaban: pale bays with blind pointed arches in brick red, lattice band on top. a: length, height. */
  'motijheel-bangawall'(M, p) {
    const [l, h] = p.a!, n = Math.max(2, Math.round(l / 2.9)), b = l / n; M.kind('main'); coat(M, 0xdcd8cc); M.box(0, 0, 0, l, h, 0.4, 'y'); M.box(0, h, 0, l, 0.16, 0.62);
    for (let i = 0; i <= n; i++) { coat(M, 0xe6e2d8); M.box(-l / 2 + i * b, 0, 0, 0.42, h + 0.45, 0.62, 'y'); if (!M.far && i % 2 === 0) { M.lathe(-l / 2 + i * b, h + 0.45, 0, [[0.26, 0], [0.2, 0.12], [0.24, 0.26], [0.02, 0.6]], 8); } }
    for (let i = 0; i < n; i++) { const x = -l / 2 + (i + 0.5) * b, w = b * 0.32, s = h * 0.5, top = h * 0.8; for (const f of [1, -1]) { if (f < 0 && M.far) break; const z = f * 0.21, T = (a: V, c: V, d: V) => (f > 0 ? M.tri(a, c, d) : M.tri(a, d, c)); M.mat('brick', 0.95); const o: [number, number][] = [[-w, 0.3], [w, 0.3], [w, s], [w * 0.72, s + (top - s) * 0.45], [0, top], [-w * 0.72, s + (top - s) * 0.45], [-w, s]]; for (let j = 1; j < o.length - 1; j++) T([x + o[0][0], o[0][1], z], [x + o[j][0], o[j][1], z], [x + o[j + 1][0], o[j + 1][1], z]); } if (!M.far) { coat(M, 0xf0ede4); for (const [ax, ay, bx, by] of [[-w, s, -w * 0.72, s + (top - s) * 0.45], [-w * 0.72, s + (top - s) * 0.45, 0, top], [0, top, w * 0.72, s + (top - s) * 0.45], [w * 0.72, s + (top - s) * 0.45, w, s]]) M.bar([x + ax, ay, 0.23], [x + bx, by, 0.23], 0.05); } }
  },
  /** Iron gate leaves, closed. a: width, height, colour. */
  'motijheel-gate'(M, p) {
    const [w, h, c = 0x23262a] = p.a!; M.kind('main'); M.paint(c, 0.6, 'metal', 0.2); for (const s of [-1, 1]) { const x = (s * w) / 4; for (const y of [0.08, h * 0.45, h - 0.1]) M.box(x, y, 0, w / 2 - 0.06, 0.08, 0.07); for (const e of [-1, 1]) M.box(x + e * (w / 4 - 0.05), 0, 0, 0.08, h, 0.08); const n = M.far ? 3 : Math.round(w * 2.4); for (let i = 1; i < n; i++) M.box(x - w / 4 + (i * w) / 2 / n, 0.1, 0, M.far ? 0.12 : 0.035, h - 0.2 + (M.far ? 0 : Math.sin((i / n) * Math.PI) * 0.3), 0.035, 'yY'); }
  },
  /** Four-colour offset press: a row of units with rollers, a feeder with paper and a delivery pile. a: units. */
  'motijheel-press'(M, p) {
    const [n] = p.a!, L = n * 1.15; M.kind('main'); const blue = [0x6d8791, 0x7f8d86, 0x55707f][(rnd(p) * 3) | 0];
    for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * 1.15; M.paint(blue, 0.5, 'metal', 0.15); for (const s of [-1, 1]) M.box(x, 0, s * 0.72, 0.98, 1.62, 0.16); M.paint(0x3a3f42, 0.4, 'metal', 0.3); M.box(x, 0.2, 0, 0.8, 0.7, 1.28); M.paint([0x1f8fb5, 0xc02a63, 0xe2bd1f, 0x222426][i % 4], 0.35); M.sub(x, 1.42, 0, 0, Math.PI / 2, 0, () => M.cyl(0, -0.64, 0, 0.17, 0.17, 1.28, 10, 0)); M.paint(0xb9bec0, 0.3, 'metal', 0.5); M.sub(x + 0.28, 1.1, 0, 0, Math.PI / 2, 0, () => M.cyl(0, -0.64, 0, 0.15, 0.15, 1.28, 10, 0)); }
    M.paint(blue, 0.5, 'metal', 0.15); for (const s of [-1, 1]) { const x = s * (L / 2 + 0.62); M.box(x, 0, 0.7, 0.9, 1.05, 0.1); M.box(x, 0, -0.7, 0.9, 1.05, 0.1); M.paint(0xebe7dc, 0.9); M.box(x, 0.12, 0, 0.78, s < 0 ? 0.8 : 0.5, 1.1); M.paint(blue, 0.5, 'metal', 0.15); }
    M.paint(0x4a4f50, 0.7, 'metal'); M.box(0, 0, 0.98, L, 0.24, 0.36);
  },
  /** Paper on a pallet: reams and big sheets. a: width, depth, height, kind (0 white stack, 1 printed sheets, 2 wrapped reams, 3 rolls). */
  'motijheel-paper'(M, p) {
    const [w, d, h, k] = p.a!; M.kind('main'); M.mat('wood'); M.box(0, 0, 0, w, 0.12, d); if (k === 3) { M.paint(0xd9cfb6, 0.9); for (const s of [-0.26, 0.26]) M.cyl(s * w, 0.12, 0, w * 0.24, w * 0.24, h, 14, 1); return; }
    const n = Math.max(1, Math.round(h / 0.32)); for (let i = 0; i < n; i++) { const j = (rnd(p, i) - 0.5) * 0.07; M.paint(k === 0 ? [0xefebe0, 0xe6e1d3][i % 2] : k === 1 ? [0xe2d2b0, 0xd9a79a, 0xa9c3cf, 0xdedac8][(rnd(p, i + 9) * 4) | 0] : [0xb98c58, 0xa97c4c][i % 2], 0.92); M.box(j, 0.12 + (i * (h - 0.12)) / n, -j, w * 0.92, (h - 0.12) / n - 0.015, d * 0.92, i < n - 1 ? 'yY' : 'y'); }
  },
  /** Bundle of loose cables sagging between two lane fronts. a: dx, dy, dz, sag, strands. */
  'motijheel-cables'(M, p) {
    const [dx, dy, dz, sag, n] = p.a!; M.kind('detail'); M.paint(0x24211f, 0.9); const k = M.far ? 3 : 8; for (let s = 0; s < (M.far ? 1 : n); s++) { const o = (rnd(p, s) - 0.5) * 0.24, q = (rnd(p, s + 20) - 0.5) * 0.3, g = sag * (0.8 + rnd(p, s + 40) * 0.5), P = (t: number): V => [dx * t + o, dy * t - Math.sin(t * Math.PI) * g + q, dz * t + o]; for (let i = 0; i < k; i++) M.bar(P(i / k), P((i + 1) / k), M.far ? 0.05 : 0.016 + rnd(p, s + 60) * 0.02, 3); }
  },
  /** Round steel strongroom door standing open beside its frame. */
  'motijheel-vaultdoor'(M) { M.kind('main'); M.paint(0x8f979b, 0.35, 'metal', 0.5); M.sub(0.75, 1.25, 0.72, -Math.PI / 2 - 0.25, 0, 0, () => M.sub(0, 0, 0, 0, Math.PI / 2, 0, () => { M.cyl(0, -0.16, 0, 1.1, 1.1, 0.32, M.far ? 12 : 22, 3); M.paint(0xb9bfc2, 0.3, 'metal', 0.6); M.cyl(0, 0.16, 0, 0.8, 0.8, 0.08, M.far ? 10 : 18, 1); if (!M.far) { M.paint(0x3a3f42, 0.4, 'metal', 0.4); for (let i = 0; i < 4; i++) M.bar([0, 0.3, 0], [Math.cos((i * Math.PI) / 2) * 0.42, 0.3, Math.sin((i * Math.PI) / 2) * 0.42], 0.035); } })); },
  /** Football goal. a: width, height. */
  'motijheel-goal'(M, p) { const [w, h] = p.a!; M.kind('main'); M.paint(0xeeeeea, 0.6); for (const s of [-1, 1]) { M.box((s * w) / 2, 0, 0, 0.12, h, 0.12); M.bar([(s * w) / 2, h, 0], [(s * w) / 2, 0, -1.3], 0.03); } M.box(0, h, 0, w + 0.12, 0.12, 0.12); M.kind('cut'); M.paint(0xf2f2ee, 0.9, 'net'); M.quad([-w / 2, 0, -1.3], [w / 2, 0, -1.3], [w / 2, h, 0], [-w / 2, h, 0], { both: true }); },
  /** Red-brick upper floors of Notre Dame College: open galleries on the court side (front), window rows on the road side (back). a: width, depth, start, storeys, bays. */
  'motijheel-ndc'(M, p) {
    const [w, d, y0, n, b] = p.a!, H = y0 + n * 3.2, brick = () => M.mat('brick', 1), pale = 0xd9d3c6; M.kind('main');
    glass(M, 0x2c3436); for (const s of [-1, 1]) M.sub(0, 0, 0, s < 0 ? Math.PI : 0, 0, 0, () => flat(M, -w / 2, w / 2, y0, H, d / 2 - (s < 0 ? 0.12 : 0.9))); brick(); for (const s of [-1, 1]) M.box(s * (w / 2 - 0.12), y0, 0, 0.24, n * 3.2 + 0.9, d, 'yY');
    M.sub(0, 0, d / 2, 0, 0, 0, () => { for (let f = 0; f < n; f++) { brick(); M.box(0, y0 + f * 3.2, -0.1, w, 1.05, 0.2, 'xX'); coat(M, pale, 'concrete'); M.box(0, y0 + f * 3.2 - 0.12, -0.4, w, 0.2, 1, 'xX'); } brick(); for (let i = 0; i <= b; i++) M.box(-w / 2 + (i * w) / b, y0, -0.12, 0.4, n * 3.2, 0.3, 'yY'); });
    M.sub(0, 0, -d / 2, Math.PI, 0, 0, () => { brick(); for (let f = 0; f < n; f++) M.box(0, y0 + f * 3.2, 0, w, 1.1, 0.24, 'xXz'); M.box(0, H - 0.35, 0, w, 0.45, 0.24, 'xXz'); for (let i = 0; i <= b; i++) M.box(-w / 2 + (i * w) / b, y0, 0, w / b * 0.3, n * 3.2, 0.24, 'yYz'); if (!M.far) { M.paint(0xeeece6, 0.7); for (let f = 0; f < n; f++) for (let i = 0; i < b; i++) { const x = -w / 2 + ((i + 0.5) * w) / b, y = y0 + f * 3.2; M.box(x, y + 1.1, -0.06, (w / b) * 0.7, 0.07, 0.1, 'xX'); M.box(x, y + 2.35, -0.06, (w / b) * 0.7, 0.06, 0.1, 'xX'); M.box(x, y + 1.1, -0.06, 0.06, 2.1, 0.1, 'yY'); } } });
    brick(); M.box(0, H, d / 2 - 0.12, w, 0.9, 0.24, 'y'); M.box(0, H, -d / 2 + 0.12, w, 0.9, 0.24, 'y'); coat(M, 0x9c968a, 'concrete'); M.box(0, H - 0.1, 0, w - 0.3, 0.15, d - 0.3, 'xXzZ');
  },
  /** College Shahid Minar: five white frames, the middle one bent forward, before a red disc. a: height. */
  'motijheel-minar'(M, p) { const [h] = p.a!; M.kind('main'); M.paint(0xb3261e, 0.7); const y = h * 0.62, r = h * 0.3; for (let q = 0; q < 14; q++) { const a = (q / 14) * TAU, b = ((q + 1) / 14) * TAU; M.tri([0, y, -0.22], [Math.cos(a) * r, y + Math.sin(a) * r, -0.22], [Math.cos(b) * r, y + Math.sin(b) * r, -0.22]); M.tri([0, y, -0.24], [Math.cos(b) * r, y + Math.sin(b) * r, -0.24], [Math.cos(a) * r, y + Math.sin(a) * r, -0.24]); }
    coat(M, 0xf0eee8); for (const [x, k, w] of [[-1.45, 0.62, 0.5], [-0.78, 0.8, 0.56], [0, 1, 0.9], [0.78, 0.8, 0.56], [1.45, 0.62, 0.5]]) { for (const s of [-1, 1]) M.box(x + (s * w) / 2, 0, 0, 0.12, h * k, 0.14, 'y'); M.box(x, h * k - 0.12, 0, w, 0.12, 0.14, 'xX'); if (k === 1) for (const s of [-1, 0, 1]) { M.bar([(s * w) / 2, h, 0], [(s * w) / 2, h * 1.12, 0.5], 0.06); } else M.box(x, 0, 0, 0.05, h * k, 0.06, 'y'); } },
  /** Octagonal gate turret in brick red with pale bands and a small dome. a: radius, height. */
  'motijheel-turret'(M, p) { const [r, h] = p.a!; M.kind('main'); M.mat('brick', 1); M.lathe(0, 0, 0, [[r * 1.12, 0], [r * 1.12, 0.6], [r, 0.7], [r, h]], 8); coat(M, 0xe9e4d8); for (const f of [0.34, 0.62, 0.97]) M.lathe(0, h * f, 0, [[r + 0.02, -0.12], [r + 0.16, 0], [r + 0.16, 0.14], [r, 0.2]], 8); M.lathe(0, h, 0, [[r * 0.95, 0.15], [r * 1.02, 0.5], [r * 0.8, 1], [r * 0.3, 1.5], [0.05, 1.9], [0.02, 2.4]], M.far ? 8 : 14, true);
    if (!M.far) { M.kind('detail'); coat(M, 0xd9cfba); for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; M.sub(Math.sin(a) * r * 0.93, 0, Math.cos(a) * r * 0.93, a, 0, 0, () => { M.box(0, h * 0.42, 0.01, r * 0.34, h * 0.15, 0.03, 'z'); M.box(0, h * 0.72, 0.01, r * 0.34, h * 0.18, 0.03, 'z'); }); } } },
  /** Gate wall in brick red with one cusped opening. a: width, opening height, height. */
  'motijheel-gatearch'(M, p) { const [w, o, h] = p.a!, k = 9, r = w * 0.44; M.kind('main'); M.mat('brick', 1); for (const s of [-1, 1]) { M.box(s * (w / 2 - (w / 2 - r) / 2), 0, 0, w / 2 - r, h, 0.56, 'y'); } const Yc = (t: number) => o - r * 0.75 + Math.sin(t * Math.PI) * r * 0.75 * (0.92 + 0.08 * Math.abs(Math.cos(t * Math.PI * 5)));
    for (let i = 0; i < k; i++) { const a = i / k, b = (i + 1) / k, x0 = -r + 2 * r * a, x1 = -r + 2 * r * b, y0 = Yc(a), y1 = Yc(b); for (const s of [1, -1]) { const z = s * 0.28; if (s > 0) M.quad([x0, y0, z], [x1, y1, z], [x1, h, z], [x0, h, z]); else M.quad([x1, y1, z], [x0, y0, z], [x0, h, z], [x1, h, z]); } M.quad([x0, y0, -0.28], [x1, y1, -0.28], [x1, y1, 0.28], [x0, y0, 0.28]); }
    coat(M, 0xe9e4d8); M.box(0, h, 0, w + 0.1, 0.22, 0.8); M.box(0, h - 1.25, 0.3, w * 0.86, 0.08, 0.08); for (let i = 0; i < 5; i++) M.box(-w / 2 + ((i + 0.5) * w) / 5, h + 0.22, 0, 0.34, 0.4, 0.4, 'y'); },
  /** Small fountain of three basins. a: radius. */
  'motijheel-fountain'(M, p) { const [r] = p.a!; M.kind('main'); coat(M, 0xd8d3c4); M.lathe(0, 0, 0, [[r, 0], [r, 0.62], [r - 0.28, 0.62], [r - 0.28, 0.3]], M.far ? 14 : 26); M.paint(0x3f6f78, 0.1, 'plain', 0.3); M.cyl(0, 0.1, 0, r - 0.28, r - 0.28, 0.3, 18, 1); coat(M, 0xcfcabb); M.lathe(0, 0, 0, [[0.4, 0.3], [0.26, 0.9], [0.24, 1.2], [1.15, 1.45], [1.15, 1.55], [0.2, 1.5], [0.18, 2.1], [0.62, 2.3], [0.62, 2.38], [0.1, 2.3], [0.08, 2.8], [0, 2.95]], M.far ? 10 : 18, true); },
  /** Round-headed white minaret with a grey dome. a: height, radius. */
  'motijheel-minaret'(M, p) { const [h, r] = p.a!; M.kind('main'); coat(M, 0xf0ece2); M.lathe(0, 0, 0, [[r * 1.2, 0], [r * 1.2, 1.2], [r, 1.4], [r * 0.9, h * 0.62], [r * 1.5, h * 0.64], [r * 1.5, h * 0.66], [r * 0.8, h * 0.665], [r * 0.75, h * 0.84], [r * 1.25, h * 0.85], [r * 1.25, h * 0.865], [r * 0.55, h * 0.87]], M.far ? 8 : 14); M.paint(0x8f989b, 0.5); M.lathe(0, h * 0.87, 0, [[r * 0.75, 0], [r * 0.95, h * 0.03], [r * 0.6, h * 0.08], [0.04, h * 0.13]], M.far ? 8 : 14, true); },
  /** Raised three-sided stand with a painted mosaic on each face, at the college entrance. */
  'motijheel-mosaic'(M) { M.kind('main'); M.mat('brick', 1); M.lathe(0, 0, 0, [[1, 0], [1, 0.4], [0.55, 0.5], [0.4, 1.1], [0.8, 1.2]], 8); coat(M, 0xb8452f, 'plain'); M.box(0, 1.2, 0, 1.3, 1.5, 1.3); M.box(0, 2.7, 0, 0.7, 0.35, 0.7); M.paint(0xe6dcc2, 0.6); for (let s = 0; s < 4; s++) M.sub(0, 0, 0, (s * Math.PI) / 2, 0, 0, () => { M.paint(0xe6dcc2, 0.6); flat(M, -0.5, 0.5, 1.35, 2.55, 0.66); M.paint(0x2f6f8f, 0.6); disc(M, 0, 2, 0.67, 0.34); M.paint(0xe0a63a, 0.6); disc(M, 0, 2, 0.68, 0.2); }); },
};
