/** Fittings of Dhaka's shops, workshops and flats. All stand with their back at -Z and face +Z unless noted. Drawn close up only (see FINE in mesh.ts), except the facade pieces at the end. */
import { rnd, type Piece } from './pieces';
import type { Mesher } from './mesh';

const SPINES = [0x9c2f22, 0x1f4f78, 0x2f6b4a, 0xd9a43a, 0xe6dcc4, 0x5a3a6b, 0xb8562f, 0x2b2f33, 0x7d9aa8, 0xc4b08a];
const PLASTIC = [0xb23a2c, 0x2c5f94, 0x2f7a55, 0xd8d2c4, 0xc97f2b];
/** Open shelving with a plain back. */
function carcass(M: Mesher, w: number, h: number, d: number, n: number) {
  M.mat('woodDark', 1.15, 'grain'); M.quad([-w / 2, 0, 0.02], [w / 2, 0, 0.02], [w / 2, h, 0.02], [-w / 2, h, 0.02]);
  for (const s of [-1, 1]) M.box(s * (w / 2 - 0.015), 0, d / 2, 0.03, h, d, 'yz');
  for (let i = 0; i <= n; i++) M.box(0, (i * (h - 0.03)) / n, d / 2, w - 0.05, 0.03, d, 'xXz');
}
export const PIECES4: Record<string, Piece> = {
  /** a: width, height, 0 books / 1 medicine boxes / 2 cloth rolls and boxes */
  goods(M, p) {
    const [w, h, kind] = p.a!, d = 0.32, n = Math.round(h / 0.36), sh = (h - 0.03) / n; M.lit([0, h * 0.6, 0.7]); M.kind('fine'); carcass(M, w, h, d, n);
    for (let i = 0; i < n; i++) {
      const y = (i * (h - 0.03)) / n + 0.03; let x = -w / 2 + 0.05, q = 0;
      while (x < w / 2 - 0.12) {
        const r = rnd(p, i * 13 + q), r2 = rnd(p, i * 13 + q++ + 5), gw = Math.min(w / 2 - 0.05 - x, kind === 1 ? 0.1 + r * 0.12 : 0.12 + r * 0.26), gh = (sh - 0.06) * (kind === 1 ? 0.5 + r2 * 0.4 : 0.72 + r2 * 0.26); if (gw < 0.03) break;
        if (r2 > 0.08) { M.paint(kind === 1 ? [0xe9e6dc, 0xdde7ea, 0xcfe0d2, 0xe8d8c8, 0x8fb0c4][(r * 5) | 0] : SPINES[(r * 10) | 0], 0.85); M.box(x + gw / 2, y, d * 0.55, gw - 0.012, gh, d * 0.7, 'yz'); if (kind === 0 && gw > 0.16) { M.paint(0xe9dcb8, 0.9); M.box(x + gw / 2, y + gh * 0.62, d * 0.9 + 0.003, gw * 0.7, 0.03, 0.004, 'yzxXY'); } }
        x += gw + 0.008;
      }
    }
  },
  /** Low table heaped with books. a: width, depth */
  bookpile(M, p) {
    const [w, d] = p.a!; M.lit([0, 1.2, 0.4]); M.kind('fine'); M.mat('wood', 0.9, 'grain'); M.box(0, 0.6, 0, w, 0.04, d); for (const sx of [-1, 1]) for (const sz of [-1, 1]) M.box(sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06), 0.05, 0.6, 0.05, 'yY');
    const nx = Math.max(2, Math.round(w / 0.3)), nz = Math.max(1, Math.round(d / 0.36));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const r = rnd(p, i * 7 + j), h = 0.05 + rnd(p, i + j * 9) * 0.3; M.paint(SPINES[(r * 10) | 0], 0.85); M.sub(-w / 2 + ((i + 0.5) * w) / nx, 0.64, -d / 2 + ((j + 0.5) * d) / nz, (r - 0.5) * 0.4, 0, 0, () => M.box(0, 0, 0, 0.22, h, 0.28, 'y')); }
  },
  copier(M, p) {
    M.lit([0, 1.3, 0.6]); M.kind('fine'); M.paint(0xd6d2c4, 0.6); M.box(0, 0.08, 0.35, 0.72, 0.82, 0.62, 'y'); M.paint(0x3a3f44, 0.6); M.box(0, 0, 0.35, 0.66, 0.08, 0.56, 'yY'); M.box(0, 0.9, 0.35, 0.74, 0.035, 0.64); M.box(0.06, 0.3, 0.665, 0.5, 0.015, 0.02, 'z'); M.box(0.06, 0.5, 0.665, 0.5, 0.015, 0.02, 'z');
    M.sub(0, 0.94, 0.05, 0, -0.5 - rnd(p) * 0.4, 0, () => { M.paint(0xc9c5b8, 0.6); M.box(0, 0, 0.3, 0.7, 0.05, 0.58); }); M.paint(0xcfe6ff, 0.3, 'plain', 0, 0.5); M.box(0, 0.936, 0.35, 0.5, 0.004, 0.06, 'yzZxX'); M.paint(0xf2efe6, 0.9); M.box(-0.5, 0.62, 0.35, 0.3, 0.05, 0.3);
  },
  /** Small offset press: feeder, two towers, delivery. */
  press(M, p) {
    M.lit([0, 1.6, 0.9]); M.kind('fine'); const c = [0x4a6a78, 0x5d6f5a, 0x7a7466][(rnd(p) * 3) | 0]; M.paint(c, 0.5, 'metal', 0.2); M.box(-0.62, 0, 0, 0.5, 1.35, 1.1); M.box(0.08, 0, 0, 0.62, 1.5, 1.2); M.box(1.0, 0, 0, 0.7, 0.8, 1.0);
    M.paint(0x9aa0a0, 0.35, 'metal', 0.6); for (const [x, y, r] of [[-0.27, 0.95, 0.13], [0.5, 1.05, 0.15], [0.5, 0.72, 0.15]]) M.bar([x, y, -0.46], [x, y, 0.46], r, 10); M.paint(0x24282a, 0.7); M.box(0.08, 1.5, 0, 0.5, 0.1, 0.9, 'y'); M.box(-0.62, 0.9, 0.56, 0.3, 0.3, 0.03, 'z');
    M.paint(0xf1ede2, 0.92); M.box(1.0, 0.8, 0, 0.56, 0.24, 0.8, 'y'); M.box(-1.05, 0.35, 0, 0.36, 0.55, 0.8); M.paint(0xb23a2c, 0.5, 'metal'); M.box(0.08, 1.12, 0.605, 0.1, 0.1, 0.03, 'z'); M.paint(0x3f6fa0, 0.6); M.box(0.3, 0.6, 0.605, 0.16, 0.24, 0.02, 'z');
  },
  sewing(M, p) {
    M.lit([0, 1.2, 0.5]); M.kind('fine'); M.mat('wood', 1, 'grain'); M.box(0, 0.7, 0.28, 1, 0.04, 0.46); M.paint(0x24282a, 0.5, 'metal', 0.3); for (const s of [-1, 1]) { M.bar([s * 0.42, 0, 0.1], [s * 0.42, 0.7, 0.16], 0.02); M.bar([s * 0.42, 0, 0.46], [s * 0.42, 0.7, 0.4], 0.02); } M.box(0, 0.12, 0.28, 0.5, 0.03, 0.26); M.bar([-0.42, 0.13, 0.28], [0.42, 0.13, 0.28], 0.015, 3);
    M.box(0.08, 0.74, 0.28, 0.42, 0.05, 0.16, 'y'); M.box(0.24, 0.79, 0.28, 0.09, 0.2, 0.1, 'y'); M.box(0.08, 0.93, 0.28, 0.36, 0.07, 0.09); M.box(-0.08, 0.8, 0.28, 0.05, 0.13, 0.06); M.bar([0.29, 0.9, 0.28], [0.33, 0.9, 0.28], 0.07, 10);
    const cl = SPINES[(rnd(p, 2) * 5) | 0]; M.paint(cl, 0.95, 'cloth'); M.box(-0.3, 0.745, 0.3, 0.32, 0.015, 0.4); M.quad([-0.46, 0.45, 0.515], [-0.14, 0.45, 0.515], [-0.14, 0.75, 0.505], [-0.46, 0.75, 0.505], { both: true });
  },
  /** Biriyani pot on its stove, mouth wrapped in red cloth. */
  deg(M) {
    M.lit([0, 1.2, 0.6]); M.kind('fine'); M.mat('brick'); M.box(0, 0, 0, 0.86, 0.34, 0.86, 'yY'); M.mat('concreteDark'); M.box(0, 0.34, 0, 0.88, 0.03, 0.88, 'y'); M.paint(0xb9bcb8, 0.35, 'metal', 0.6); M.lathe(0, 0.36, 0, [[0.2, 0], [0.42, 0.1], [0.46, 0.3], [0.34, 0.48], [0.36, 0.53]], 12, true); M.paint(0xb02a24, 0.95, 'cloth'); M.lathe(0, 0.8, 0, [[0.42, 0], [0.4, 0.1], [0.37, 0.13]], 12); M.paint(0xa9aca8, 0.35, 'metal', 0.6); M.lathe(0, 0.92, 0, [[0.36, 0], [0.24, 0.07], [0.04, 0.1], [0.04, 0.16], [0, 0.17]], 12, true);
    M.paint(0xff8a3a, 0.8, 'plain', 0, 0.9); M.box(0, 0.05, 0.431, 0.3, 0.16, 0.004, 'yzxXY');
  },
  /** Counter with a glass top half and trays inside. a: width, 0 sweets / 1 medicine / 2 stationery */
  glasscase(M, p) {
    const [w, k] = p.a!, C = [[0xe8c78a, 0xf3ead6, 0xb5651d, 0xd98a3a, 0xf0b8a8], [0xe9e6dc, 0xcfe0d2, 0x8fb0c4, 0xe6b8a2, 0xdde7ea], [0x9c2f22, 0x1f4f78, 0xd9a43a, 0x2f6b4a, 0xe6dcc4]][k | 0]; M.lit([0, 1.3, 0.7]); M.kind('fine');
    M.mat('wood', 1.1, 'grain'); M.box(0, 0, 0, w, 0.42, 0.5, 'y'); M.paint(0xc8ccc8, 0.4, 'metal', 0.5); M.box(0, 1.02, 0, w, 0.03, 0.5); for (const s of [-1, 1]) for (const z of [-0.23, 0.23]) M.box(s * (w / 2 - 0.015), 0.42, z, 0.03, 0.6, 0.03, 'yY'); M.box(0, 0.72, 0, w - 0.04, 0.012, 0.44);
    const n = Math.max(2, Math.round(w / 0.3)); for (const y of [0.43, 0.735]) for (let i = 0; i < n; i++) { const r = rnd(p, i + y * 10); M.paint(C[(r * 5) | 0], 0.7); M.box(-w / 2 + ((i + 0.5) * w) / n, y, 0.02, w / n - 0.04, 0.05 + r * 0.1, 0.36, 'y'); }
  },
  /** Stacked reams of paper on a pallet. a: width, height, depth */
  reams(M, p) { const [w, h, d] = p.a!; M.lit([0, h + 0.4, 0]); M.kind('fine'); M.mat('wood', 0.8, 'grain'); M.box(0, 0, 0, w, 0.1, d, 'y'); const n = Math.max(1, Math.round(w / 0.42)), m = Math.max(1, Math.round(h / 0.24)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const r = rnd(p, i * 5 + j); if (j === m - 1 && r < 0.3) continue; M.paint(r < 0.55 ? 0xece7da : r < 0.8 ? 0x9fb7c6 : 0xd8b58a, 0.9); M.box(-w / 2 + ((i + 0.5) * w) / n + (r - 0.5) * 0.03, 0.1 + (j * (h - 0.1)) / m, 0, w / n - 0.02, (h - 0.1) / m - 0.01, d - 0.05 - r * 0.05, 'y'); } },
  /** Moulded plastic chair. */
  chair(M, p) { M.lit([0, 0.8, 0.3]); M.kind('fine'); M.paint(PLASTIC[(rnd(p) * 5) | 0], 0.55); M.box(0, 0.4, 0, 0.44, 0.035, 0.42); M.sub(0, 0.42, -0.2, 0, -0.14, 0, () => { M.box(0, 0.04, 0, 0.42, 0.4, 0.025); }); for (const x of [-0.19, 0.19]) for (const z of [-0.17, 0.18]) M.box(x, 0, z, 0.035, 0.4, 0.035, 'yY'); },
  /** Row of framed posters on a wall. a: width, height */
  posters(M, p) { const [w, h] = p.a!, n = Math.max(1, Math.round(w / 0.75)); M.lit([0, 0.5, 0.6]); M.kind('fine'); for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) * w) / n, r = rnd(p, i), sky = [0x7fb2cf, 0xe2a86a, 0x9cc3b8, 0xd58f7a][(r * 4) | 0], land = [0x2f6b4a, 0x8a6a3a, 0x1f4f78, 0x7a3f2c][(rnd(p, i + 9) * 4) | 0], pw = w / n - 0.12; M.paint(0xf0ead8, 0.8); M.box(x, 0, 0.012, pw, h, 0.02, 'z'); M.paint(sky, 0.7); M.box(x, h * 0.32, 0.026, pw - 0.08, h * 0.62, 0.006, 'yzxXY'); M.paint(land, 0.7); M.box(x, 0.04, 0.026, pw - 0.08, h * 0.28, 0.006, 'yzxXY'); M.paint(0xf6e3a2, 0.7); M.box(x + pw * 0.18, h * 0.7, 0.031, 0.1, 0.1, 0.004, 'yzxXY'); } },
  /** Ceiling fan hanging from y = 0. */
  fan(M, p) { M.lit([0, -0.6, 0]); M.kind('fine'); M.paint(0xd9d4c6, 0.5, 'metal', 0.2); M.bar([0, 0, 0], [0, -0.36, 0], 0.015, 3); M.cyl(0, -0.46, 0, 0.1, 0.07, 0.11, 8, 3); for (let i = 0; i < 3; i++) M.sub(0, -0.42, 0, rnd(p) * 6 + (i * Math.PI * 2) / 3, 0, 0.1, () => M.box(0.36, 0, 0, 0.52, 0.012, 0.13)); },
  // ---- outside
  /** Steel window with a glass leaf slid aside; the frame stands on the sill. a: width, height, wall thickness, sunshade 0/1 */
  /** What an open house looks like from more than a hundred metres: a box with dark windows. Never drawn close up. a: see VEIL in kit.ts */
  hull(M, p) {
    const [w, d, h, n, nf, ns, sx, foot] = p.a!, fh = (h - foot) / n; M.mat(p.m ?? 'plasterCream', p.tint ?? 1);
    const top = sx < 90 ? h + 0.85 : h; M.box(0, 0, 0, w, top, d, sx < 90 ? 'y' : 'yY'); if (sx < 90) M.box(sx, top, -d / 2 + 2.6, 2.8, 1.7, 4.9, 'y');
    for (let q = 0; q < 4; q++) {
      const cols = q === 0 ? nf : q === 1 ? ns & 255 : q === 3 ? ns >> 8 : 0; if (!cols) continue; const W = q & 1 ? d : w, D = (q & 1 ? w : d) / 2 + 0.03, bw = W / cols;
      M.sub(0, 0, 0, (q * Math.PI) / 2, 0, 0, () => {
        M.paint(0x2b2a28, 0.8); for (let j = q ? 1 : 0; j < n; j++) for (let i = 0; i < cols; i++) { const x = -W / 2 + (i + 0.5) * bw, ww = Math.min(1.7, bw * 0.6), y = foot + j * fh; if (!j) M.box(x, foot, D, bw * 0.82, 2.4, 0.01, 'xXyYz'); else M.box(x, y + 0.9, D, ww, 1.4, 0.01, 'xXyYz'); }
        M.mat('concrete', 0.95); for (let j = 1; j <= n; j++) M.box(0, foot + j * fh - 0.2, D, W, 0.2, 0.01, 'xXyYz');
      });
    }
  },
  sash(M, p) {
    const [w, h, t, shade] = p.a!, tint = p.tint ?? 1; M.mat(p.m ?? 'metal', 0.85); for (const s of [-1, 1]) M.box(s * (w / 2 - 0.02), 0, -t / 2, 0.04, h, 0.09, 'yY'); M.box(0, 0, -t / 2, w, 0.04, 0.09); M.box(0, h - 0.04, -t / 2, w, 0.04, 0.09);
    const s = rnd(p) < 0.5 ? -1 : 1, g = w * 0.44; M.mat('glass', 0.9); M.quad([s * (w / 2 - g / 2) - g / 2, 0.04, -t / 2 + 0.02], [s * (w / 2 - g / 2) + g / 2, 0.04, -t / 2 + 0.02], [s * (w / 2 - g / 2) + g / 2, h - 0.04, -t / 2 + 0.02], [s * (w / 2 - g / 2) - g / 2, h - 0.04, -t / 2 + 0.02], { both: true });
    M.kind('fine'); M.mat(p.m ?? 'metal', 0.85); M.box(s * (w / 2 - g), 0.04, -t / 2 + 0.02, 0.035, h - 0.08, 0.04, 'yY');
    M.kind('detail'); M.mat('concrete', tint); M.box(0, -0.06, 0.03, w + 0.12, 0.06, t * 0.5, 'z'); if (shade) M.box(0, h + 0.1, 0.24, w + 0.4, 0.07, 0.48, 'z');
  },
  /** Closed windows over a whole blank face, for storeys nobody can enter. a: width, storeys, bays, storey height, share of windows with a cooler */
  facade(M, p) {
    const [w, rows, cols, fh, ac] = p.a!, bw = w / cols, ww = Math.min(1.7, bw * 0.62);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = -w / 2 + (i + 0.5) * bw, y = j * fh + 0.95, r = rnd(p, j * 17 + i); M.kind('main'); M.mat('glass', 0.55 + r * 0.4); M.box(x, y, 0.012, ww, 1.4, 0.024, 'zxXyY'); M.kind('detail'); M.mat('concrete', p.tint ?? 1); M.box(x, y + 1.5, 0.22, ww + 0.3, 0.07, 0.44, 'z');
      if (!M.far) { M.mat(p.m ?? 'metal', 0.8); for (const s of [-1, 0, 1]) M.box(x + s * (ww / 2), y - 0.02, 0.03, 0.045, 1.44, 0.05, 'zyY'); M.box(x, y - 0.03, 0.05, ww + 0.1, 0.05, 0.1, 'z'); }
      if (rnd(p, j * 31 + i + 3) < ac) { M.paint(0xd8d4c8, 0.6); M.box(x + ww * 0.2, y - 0.62, 0.24, 0.8, 0.52, 0.32, 'z'); if (!M.far) { M.paint(0x3a3f44, 0.7); M.cyl(x + ww * 0.05, y - 0.36, 0.4, 0.001, 0.001, 0.001, 3, 0); M.box(x + ww * 0.12, y - 0.56, 0.402, 0.38, 0.38, 0.006, 'zyYxX'); } }
    }
  },
  /** Outdoor unit of an air conditioner on a wall bracket. */
  acunit(M) { M.kind('detail'); M.paint(0xd8d4c8, 0.6); M.box(0, 0, 0.24, 0.8, 0.54, 0.32); if (M.far) return; M.paint(0x33383c, 0.7); M.box(-0.12, 0.07, 0.402, 0.4, 0.4, 0.006, 'zyYxX'); M.mat('metalRust', 0.9); for (const s of [-1, 1]) M.box(s * 0.3, -0.05, 0.2, 0.04, 0.05, 0.4, 'z'); },
  /** Electric meters, a cable bundle running up. a: cable length */
  meters(M, p) { const [h] = p.a!; M.kind('detail'); M.paint(0x6b7378, 0.6, 'metal', 0.2); M.box(0, 0, 0.09, 0.62, 0.8, 0.18, 'z'); if (!M.far) { M.paint(0xd6d2c4, 0.6); for (let i = 0; i < 4; i++) M.box(-0.15 + (i & 1) * 0.3, 0.12 + (i >> 1) * 0.36, 0.19, 0.2, 0.24, 0.03, 'z'); } M.paint(0x22262a, 0.85); M.box(0.1, 0.8, 0.05, 0.11, h, 0.09, 'zyY'); },
};
export const FINE4 = ['goods', 'bookpile', 'copier', 'press', 'sewing', 'deg', 'glasscase', 'reams', 'chair', 'posters', 'fan'];
