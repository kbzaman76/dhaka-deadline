/** Dressing used all over the parks and the court: windows by the row, balustrades, fences, benches, tea stalls. */
import type { Piece } from '../../structures/pieces';
import { rnd } from '../../structures/pieces';
import { PIECES3 } from '../../structures/pieces3';
import { front, hash, hole, surround, TAU } from './parks-lib';

export const COMMON_PIECES: Record<string, Piece> = {
  /**
   * Rows of openings painted on a closed wall. a: seven numbers per row: y, count, width, height, head (0 flat 1 round 2 pointed 3 shallow), style, span.
   * Styles: 0 dark glass, 1 green louvres, 2 blue glass wall, 3 open verandah with a railing, 4 brown wooden door, 5 terracotta frame, 6 brick recess, 7 pale blue prayer niche. m is the colour of the mouldings.
   */
  'parks-face'(M, p) {
    const a = p.a!, tint = p.tint ?? 1, m = p.m ?? 'plasterWhite';
    for (let o = 0; o + 6 < a.length; o += 7) {
      const [y, n, w, h, head, st, span] = a.slice(o, o + 7);
      for (let i = 0; i < n; i++) {
        const x = -span / 2 + ((i + 0.5) * span) / n; M.kind('main'); M.lit([x, y + h * 0.5, 0.6]);
        if (st === 1) M.paint(0x3f6b52, 0.7, 'louver'); else if (st === 2) M.paint(0x6d8fa3, 0.12, 'plain', 0.25); else if (st === 4) M.paint(0x5a3a26, 0.7, 'grain'); else if (st === 6) M.mat('brickDark', 0.72); else if (st === 7) M.paint(0x9fc6d0, 0.85, 'plain'); else M.paint(st === 3 ? 0x34322f : 0x2a3338, st === 3 ? 0.9 : 0.2);
        hole(M, x, y, w, h, head, 0.02);
        M.kind('detail');
        if (st === 2) { M.paint(0xd9dcd8, 0.5); const k = Math.max(1, Math.round(w / 1.5)); for (let q = 0; q <= k; q++) M.box(x - w / 2 + (q * w) / k, y, 0.05, 0.07, h, 0.07, 'zyY'); for (let q = 0; q <= Math.round(h / 1.6); q++) M.box(x, y + (q * h) / Math.max(1, Math.round(h / 1.6)) - 0.03, 0.05, w, 0.06, 0.07, 'z'); continue; }
        if (st === 5 || st === 7) M.paint(0xb4664b, 0.85, 'plaster'); else M.mat(m, tint * 1.03);
        surround(M, x, y, w, h, head, Math.min(0.22, w * 0.13), 0.1, y > 0.3 && st !== 6 && st !== 3);
        if (st === 3) { M.box(x, y + 0.82, 0.05, w, 0.1, 0.12, 'z'); for (let q = 0; q < Math.floor(w / 0.24); q++) front(M, x - w / 2 + 0.12 + q * 0.24 - 0.05, x - w / 2 + 0.12 + q * 0.24 + 0.05, y, y + 0.82, 0.07); }
        if (st === 0 || st === 5) { M.paint(st === 5 ? 0xa65a42 : 0xe6e2d6, 0.7); M.box(x, y, 0.04, 0.05, h * 0.96, 0.05, 'zyY'); M.box(x, y + h * 0.58, 0.04, w, 0.05, 0.05, 'zxX'); }
        if (st === 4) { M.paint(0x3c2618, 0.8); front(M, x - 0.02, x + 0.02, y, y + h * 0.95, 0.03); }
      }
    }
    M.lit(null);
  },
  /** a: length, height. Stone balustrade with flat balusters. */
  'parks-bal'(M, p) {
    const [w, h] = p.a!, n = Math.max(1, Math.round(w / 0.34)); M.kind('main'); M.mat(p.m ?? 'plasterWhite', p.tint ?? 1);
    M.box(0, 0, 0, w, 0.12, 0.24, 'y'); M.box(0, h - 0.13, 0, w, 0.13, 0.28); const k = Math.max(1, Math.round(w / 3.2)); for (let i = 0; i <= k; i++) M.box(-w / 2 + 0.15 + (i * (w - 0.3)) / k, 0.12, 0, 0.3, h - 0.2, 0.26, 'yY');
    if (M.far) { front(M, -w / 2, w / 2, 0.12, h - 0.13, 0, true); return; }
    M.kind('detail'); M.lit([0, h * 0.5, 0.5]); for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) * w) / n; M.quad([x - 0.05, 0.12, 0.05], [x + 0.05, 0.12, 0.05], [x + 0.08, h * 0.45, 0.07], [x - 0.08, h * 0.45, 0.07], { both: true }); M.quad([x - 0.08, h * 0.45, 0.07], [x + 0.08, h * 0.45, 0.07], [x + 0.045, h - 0.13, 0.05], [x - 0.045, h - 0.13, 0.05], { both: true }); }
  },
  /** a: length, height, kind (0 park: low brick wall with green bars, 1 court: white piers and black bars, 2 brick wall with a coping, 3 blue building-site sheets), piers at the ends (0/1). Bars from height .5 up. */
  'parks-fence'(M, p) {
    const [w, h, kind, ends] = p.a!, n = Math.max(1, Math.round(w / 3)), L = w / n; M.kind('main');
    if (kind === 3) { M.mat('tinBlue', p.tint ?? 1); front(M, -w / 2, w / 2, 0.08, h, 0, true); M.kind('detail'); M.mat('bamboo', 0.8, 'grain'); for (let i = 0; i <= n; i++) M.bar([-w / 2 + i * L, 0, -0.08], [-w / 2 + i * L, h + 0.2, -0.08], 0.045, 5); M.box(0, h * 0.7, -0.05, w, 0.07, 0.05); return; }
    if (kind === 2) { M.mat('brick', p.tint ?? 1); M.box(0, 0, 0, w, h, 0.26, 'y'); M.mat('concrete'); M.box(0, h, 0, w, 0.09, 0.4, 'y'); return; }
    M.mat(kind ? 'plasterWhite' : 'brick', p.tint ?? 1); M.box(0, 0, 0, w, 0.42, 0.28, 'y'); M.mat(kind ? 'plasterWhite' : 'concrete', 1.05); M.box(0, 0.42, 0, w, 0.07, 0.34, 'y');
    for (let i = ends ? 0 : 1; i <= (ends ? n : n - 1); i++) { const x = -w / 2 + i * L; if (kind) { M.mat('plasterWhite', 1); M.box(x, 0, 0, 0.42, h + 0.12, 0.42, 'y'); M.box(x, h + 0.12, 0, 0.54, 0.1, 0.54); } else { M.mat('concrete', 1.02); M.box(x, 0, 0, 0.26, h, 0.32, 'y'); } }
    M.paint(kind ? 0x1f2224 : 0x2f5a46, 0.6, 'metal', 0.2); const y0 = 0.49, y1 = h - 0.08;
    if (M.far) { for (const y of [y0 + 0.1, y1 - 0.12]) front(M, -w / 2, w / 2, y, y + 0.12, 0, true); const b = Math.round(w / 0.9); for (let i = 0; i < b; i++) { const x = -w / 2 + ((i + 0.5) * w) / b; front(M, x - 0.06, x + 0.06, y0, y1, 0, true); } return; }
    M.kind('detail'); M.lit([0, h * 0.7, 0.4]); M.box(0, y0 + 0.1, 0, w, 0.05, 0.05, 'xX'); M.box(0, y1 - 0.18, 0, w, 0.05, 0.05, 'xX');
    const b = Math.round(w / 0.17); for (let i = 0; i < b; i++) { const x = -w / 2 + ((i + 0.5) * w) / b, t = i % 2 ? y1 : y1 + 0.1; front(M, x - 0.014, x + 0.014, y0, t, 0, true); if (kind) M.tri([x - 0.03, t, 0], [x + 0.03, t, 0], [x, t + 0.12, 0], true); }
  },
  /** Concrete garden bench. a: length, back (0/1) */
  'parks-bench'(M, p) {
    const [w, back] = p.a ?? [1.8, 1]; M.kind('main'); M.mat('concrete', 1.05); for (const s of [-1, 1]) M.box(s * w * 0.36, 0, 0, 0.16, 0.4, 0.42, 'yY'); M.paint([0xa8492f, 0x3f7a58, 0xc9c2b0][(rnd(p) * 3) | 0], 0.8, 'concrete'); M.box(0, 0.4, 0, w, 0.09, 0.5);
    if (back) { M.box(0, 0.56, -0.25, w, 0.36, 0.08); M.mat('concrete', 1); M.kind('detail'); for (const s of [-1, 1]) M.box(s * w * 0.36, 0.2, -0.27, 0.12, 0.5, 0.08); }
  },
  /** Tong: tin tea shop on legs with jars, kettle and hanging packets. a: variant. t: name on the board */
  'parks-tong'(M, p) {
    const v = p.a?.[0] ?? 0, col = [0x2f6f8f, 0x8f3d2c, 0x3c7550, 0xb98a35][v % 4]; M.kind('main');
    M.mat('woodDark', 0.9, 'grain'); for (const x of [-1.05, 1.05]) for (const z of [-0.7, 0.7]) M.box(x, 0, z, 0.09, 2.25, 0.09, 'y');
    M.paint(col, 0.75, 'plank'); M.box(0, 0.32, 0.72, 2.2, 0.62, 0.06); M.box(-1.08, 0.32, 0, 0.05, 1.85, 1.44); M.box(1.08, 0.32, 0, 0.05, 0.62, 1.44); M.box(0, 0.32, -0.72, 2.2, 1.85, 0.05);
    M.mat('wood', 0.95); M.box(0, 0.94, 0.62, 2.3, 0.05, 0.5); M.box(0, 0.3, 0, 2.15, 0.05, 1.44);
    M.mat(v % 2 ? 'tinRust' : 'tinGrey', 0.95); M.quad([-1.4, 2.06, 1.55], [1.4, 2.06, 1.55], [1.4, 2.5, -1], [-1.4, 2.5, -1], { both: true });
    M.kind('detail'); M.lit([0, 1.4, 1]); for (let i = 0; i < 7; i++) { const x = -0.85 + i * 0.2; M.paint([0xd9c48a, 0xc98d4a, 0xe5dcc4, 0xb5653a][i % 4], 0.35); M.cyl(x, 0.99, 0.72, 0.075, 0.075, 0.2, 7, 0); M.paint(0xb23a28, 0.5); M.cyl(x, 1.19, 0.72, 0.08, 0.08, 0.04, 7, 1); }
    M.paint(0xb9bdb9, 0.3, 'metal', 0.6); M.lathe(0.75, 0.99, 0.62, [[0.13, 0], [0.16, 0.1], [0.12, 0.22], [0.04, 0.26], [0, 0.3]], 9); M.bar([0.88, 1.08, 0.62], [1.02, 1.22, 0.62], 0.02, 4);
    M.paint(0xd8b23c, 0.7); for (let i = 0; i < 5; i++) M.bar([-0.95 + i * 0.02, 1.95, 0.9], [-1.0 + i * 0.05, 1.62, 0.92 + (i % 2) * 0.05], 0.028, 4);
    for (let i = 0; i < 9; i++) { M.paint([0xc23b2a, 0xe0b23a, 0x2f7a9a, 0xe8e0cc][i % 4], 0.45); front(M, -0.6 + i * 0.16, -0.48 + i * 0.16, 1.62 + (i % 2) * 0.06, 1.9, 0.82 + (i % 3) * 0.04, true); }
    M.paint(0x6b7d86, 0.8, 'plank'); for (let i = 0; i < 3; i++) M.box(0, 1.2 + i * 0.32, -0.6, 2.05, 0.03, 0.2); for (let i = 0; i < 12; i++) { M.paint([0xcfa35a, 0x9e4632, 0xdedac8, 0x3f6f8a][i % 4], 0.6); M.box(-0.9 + (i % 6) * 0.35, 1.23 + ((i / 6) | 0) * 0.32, -0.58, 0.2, 0.2, 0.13, 'yz'); }
    if (p.t) M.sign(p.t, 0, 2.0, 1.5, 2.1, 0.4);
    M.kind('main'); M.mat('wood', 0.9, 'grain'); M.box(-0.2, 0.38, 1.75, 1.6, 0.06, 0.3); for (const x of [-0.85, 0.45]) M.box(x, 0, 1.75, 0.07, 0.38, 0.26, 'yY');
  },
  /** Fallen tree trunk with a torn root plate. a: length, radius */
  'parks-trunk'(M, p) {
    const [L, r] = p.a!; M.kind('main'); M.paint(0x6f5a44, 0.95, 'grain'); const seg = 5;
    M.sub(0, r * 0.92, -L / 2, 0, Math.PI / 2, 0, () => M.lathe(0, 0, 0, [[r * 1.5, 0], [r * 1.08, L * 0.1], [r, L * 0.3], [r * 0.86, L * 0.7], [r * 0.7, L]], 9, true));
    M.paint(0xc09a66, 0.9); M.sub(0, r * 0.92, L / 2 + 0.005, 0, Math.PI / 2, 0, () => M.cyl(0, -0.02, 0, r * 0.7, r * 0.7, 0.02, 9, 1)); M.paint(0x57452f, 0.98, 'thatch');
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, R = r * (1.7 + hash(i, p.x) * 1.1); M.bar([Math.cos(a) * r * 0.6, r * 0.92 + Math.sin(a) * r * 0.6, -L / 2 + 0.1], [Math.cos(a) * R, Math.max(0.05, r * 0.92 + Math.sin(a) * R), -L / 2 - 0.25 - hash(i, 3) * 0.5], 0.06 + r * 0.1, 4); }
    M.paint(0x6f5a44, 0.95, 'grain'); M.bar([0, r, L * 0.15], [r * 2.4, r * 3.2, L * 0.34], r * 0.32, seg); M.bar([0, r, L * 0.3], [-r * 2, r * 2.2, L * 0.5], r * 0.22, seg);
  },
  /** Flag of Bangladesh on a pole. a: height */
  'parks-flag'(M, p) {
    const h = p.a![0], w = h * 0.2, d = w * 0.6; M.kind('main'); M.paint(0xd9dcda, 0.4, 'metal', 0.4); M.lathe(0, 0, 0, [[0.09, 0], [0.05, h], [0, h + 0.12]], 7); M.mat('concrete'); M.box(0, 0, 0, 0.9, 0.3, 0.9, 'y');
    M.paint(0x0b6a4e, 0.85, 'cloth'); const n = M.far ? 2 : 6, Z = (u: number) => Math.sin(u * 7) * 0.07 * w * u; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; M.quad([0.05 + a * w, h - 0.1 - d - a * 0.1, Z(a)], [0.05 + b * w, h - 0.1 - d - b * 0.1, Z(b)], [0.05 + b * w, h - 0.1 - b * 0.1, Z(b)], [0.05 + a * w, h - 0.1 - a * 0.1, Z(a)], { both: true }); }
    M.paint(0xc8252f, 0.85, 'cloth'); for (const s of [-1, 1]) { const cx = 0.05 + w * 0.45, cy = h - 0.15 - d / 2, r = d / 3; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU, P = (q: number, k: number): [number, number, number] => { const x = cx + Math.cos(q) * r * k; return [x, cy + Math.sin(q) * r * k, Z((x - 0.05) / w) + s * 0.012]; }; if (s > 0) M.tri(P(a, 0), P(a, 1), P(b, 1)); else M.tri(P(a, 0), P(b, 1), P(a, 1)); } }
  },
  /** Triangular pediment on a wall. a: width, height, depth, lunette (0/1) */
  'parks-pediment'(M, p) {
    const [w, h, d, lun] = p.a!, t = p.tint ?? 1; M.kind('main'); M.mat(p.m ?? 'plasterWhite', t); const x = w / 2, z = d / 2;
    M.tri([-x, 0, z], [x, 0, z], [0, h, z]); M.tri([x, 0, -z], [-x, 0, -z], [0, h, -z]); M.quad([x, 0, z], [x, 0, -z], [0, h, -z], [0, h, z]); M.quad([-x, 0, -z], [-x, 0, z], [0, h, z], [0, h, -z]);
    const L = Math.hypot(x, h), an = Math.atan2(h, x); M.box(0, -0.18, 0, w + 0.3, 0.18, d + 0.3);
    for (const s of [-1, 1]) M.sub(s * x * 0.5, h * 0.5, z + 0.06, 0, 0, -s * an, () => M.box(0, -0.05, 0, L + 0.25, 0.18, 0.24, 'z'));
    if (lun) { M.kind('detail'); M.paint(0x3a4a50, 0.4); const r = h * 0.42; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI, b = ((i + 1) / 8) * Math.PI; M.tri([0, h * 0.14, z + 0.02], [Math.cos(a) * r, h * 0.14 + Math.sin(a) * r, z + 0.02], [Math.cos(b) * r, h * 0.14 + Math.sin(b) * r, z + 0.02]); } M.mat(p.m ?? 'plasterWhite', t); for (let i = 1; i < 4; i++) { const a = (i / 4) * Math.PI; M.bar([0, h * 0.14, z + 0.05], [Math.cos(a) * r, h * 0.14 + Math.sin(a) * r, z + 0.05], 0.03); } }
  },
  /** Mouldings all round a box: a: width, depth, height, how far out. Outer faces only. */
  'parks-band'(M, p) {
    const [w, d, h, o] = p.a!; M.kind('main'); M.mat(p.m ?? 'plasterWhite', p.tint ?? 1); const X = w / 2 + o, Z = d / 2 + o, x = w / 2 - 0.02, z = d / 2 - 0.02;
    front(M, -X, X, 0, h, Z); M.quad([X, 0, -Z], [-X, 0, -Z], [-X, h, -Z], [X, h, -Z]); M.quad([X, 0, Z], [X, 0, -Z], [X, h, -Z], [X, h, Z]); M.quad([-X, 0, -Z], [-X, 0, Z], [-X, h, Z], [-X, h, -Z]);
    for (const [y, up] of [[h, 1], [0, 0]] as const) { const q = (a: [number, number], b: [number, number], c: [number, number], e: [number, number]) => { const P = (v: [number, number]): [number, number, number] => [v[0], y, v[1]]; if (up) M.quad(P(a), P(b), P(c), P(e)); else M.quad(P(e), P(c), P(b), P(a)); }; q([-X, Z], [X, Z], [x, z], [-x, z]); q([X, -Z], [-X, -Z], [-x, -z], [x, -z]); q([X, Z], [X, -Z], [x, -z], [x, z]); q([-X, -Z], [-X, Z], [-x, z], [-x, -z]); }
  },
  /** Notice or name plate of polished stone on two legs. a: width, height. t: text */
  'parks-plate'(M, p) {
    const [w, h] = p.a!; M.kind('main'); M.paint(0x3c3a38, 0.35); M.box(0, 0.5, 0, w, h, 0.14); M.mat('concrete'); for (const s of [-1, 1]) M.box(s * w * 0.4, 0, 0, 0.14, 0.5, 0.2, 'yY'); if (p.t) M.sign(p.t, 0, 0.5 + h * 0.12, 0.08, w * 0.92, h * 0.76);
  },
  /** Railing along a bent line. a: height, kind, then x, z pairs in the local frame */
  'parks-fencerun'(M, p) {
    const [h, kind, ...q] = p.a!;
    for (let i = 0; i + 3 < q.length; i += 2) { const [x0, z0, x1, z1] = q.slice(i, i + 4), w = Math.hypot(x1 - x0, z1 - z0); M.sub((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0), 0, 0, () => COMMON_PIECES['parks-fence'](M, { ...p, a: [w, h, kind, 1] })); }
  },
  /** Columns that belong together. a: height, radius, kind (kit PILLARS), then x, z pairs */
  'parks-cols'(M, p) { const [h, r, kind, ...q] = p.a!; for (let i = 0; i + 1 < q.length; i += 2) M.sub(q[i], 0, q[i + 1], 0, 0, 0, () => PIECES3.pillar(M, { ...p, a: [h, r, kind] })); },
  /** Openings round a drum. a: radius, count, first angle, last angle, then one row as in parks-face */
  'parks-ring'(M, p) { const [R, n, a0, a1, ...row] = p.a!; for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / Math.max(1, n - 1); M.sub(Math.sin(a) * R, 0, Math.cos(a) * R, a, 0, 0, () => COMMON_PIECES['parks-face'](M, { ...p, a: row })); } },
};
