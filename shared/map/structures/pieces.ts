/** Procedural set-dressing. Each piece draws itself in its local frame through the Mesher; collision lives in hidden Parts. */
import type { Mat } from '../types';
import type { PropPlacement } from './kit';
import type { Layer, Mesher, V } from './mesh';
import { PIECES2 } from './pieces2';
import { PIECES3 } from './pieces3';
import { PIECES4 } from './pieces4';

export type Piece = (M: Mesher, p: PropPlacement) => void;
const TAU = Math.PI * 2;
/** Deterministic per-placement noise. */
export const rnd = (p: PropPlacement, i = 0) => { const s = Math.sin(p.x * 12.9898 + p.z * 78.233 + p.y * 3.7 + i * 37.719) * 43758.5453; return s - Math.floor(s); };
const CLOTHS = [0xb8432f, 0x2f6ea1, 0xe2ad45, 0x4a8f63, 0xe8dfcc, 0xc46a8a, 0x6d4f8c, 0xd97d3a];
const GOODS = [0xc8452f, 0xe0b040, 0x4b8a5a, 0x2f6d9a, 0xdedacb, 0x8c4a2f, 0xd98338, 0x6f8f3e];

const glb = (name: string, sub?: (p: PropPlacement) => string): Piece => (M, p) => {
  M.lit([0, 0.9, 0]);
  if (!M.glbProp(sub ? sub(p) : name, p.tint ?? 1)) { M.paint(0x8a6a48); M.box(0, 0, 0, 0.8, 0.8, 0.8); }
};
/** Lumpy sack: squashed lathe. */
export function sack(M: Mesher, x: number, y: number, z: number, w: number, h: number, d: number, rot: number, hex = 0xb39f74) {
  M.paint(hex, 0.98, 'burlap');
  if (M.far) { M.sub(x, y, z, rot, 0, 0, () => M.box(0, 0, 0, w * 0.96, h, d * 0.94, 'y')); return; }
  M.sub(x, y, z, rot, 0, 0, () => {
    const c = Math.min(0.13, w * 0.2), X = w / 2, Z = d / 2, t = h;
    const ring = (s: number, yy: number): V[] => [[-X * s + c, yy, Z * s], [X * s - c, yy, Z * s], [X * s, yy, Z * s - c], [X * s, yy, -Z * s + c], [X * s - c, yy, -Z * s], [-X * s + c, yy, -Z * s], [-X * s, yy, -Z * s + c], [-X * s, yy, Z * s - c]];
    const a = ring(0.93, 0), b = ring(1, t * 0.28), b2 = ring(0.985, t * 0.68), e = ring(0.84, t);
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; M.quad(a[i], a[j], b[j], b[i]); M.quad(b[i], b[j], b2[j], b2[i]); M.quad(b2[i], b2[j], e[j], e[i]); }
    M.quad(e[0], e[1], e[2], e[3]); M.quad(e[0], e[3], e[4], e[7]); M.quad(e[7], e[4], e[5], e[6]);
  });
}
/** Heap of round things (fruit, onions) as a faceted mound. */
function heap(M: Mesher, x: number, y: number, z: number, r: number, h: number, hex: number) { M.paint(hex, 0.8, 'plaster'); M.lathe(x, y, z, [[r, 0], [r * 0.82, h * 0.45], [r * 0.4, h * 0.85], [0, h]], 8, false, x * 7); }
export function wheel(M: Mesher, x: number, y: number, z: number, r: number, w: number, axis: 'x' | 'z' = 'x', hex = 0x23211f, rim = 0x9a8f7c) {
  M.sub(x, y, z, axis === 'x' ? 0 : Math.PI / 2, 0, Math.PI / 2, () => { M.paint(hex, 0.95); M.cyl(0, -w / 2, 0, r, r, w, 12, 3); M.paint(rim, 0.6, 'metal'); M.cyl(0, -w / 2 - 0.012, 0, r * 0.55, r * 0.55, w + 0.024, 8, 3); });
}
/** Thin spoked wheel for carts and cycles. */
function spoked(M: Mesher, x: number, y: number, z: number, r: number, hex = 0x2a2724, n = 6, th = 0.045) {
  M.sub(x, y, z, 0, 0, Math.PI / 2, () => {
    if (M.far) { M.paint(0x6a655b, 0.8); M.cyl(0, -th / 2, 0, r, r, th, 8, 3); return; }
    M.paint(hex, 0.8);
    const s = 14;
    for (let i = 0; i < s; i++) {
      const a = (i / s) * TAU, b = ((i + 1) / s) * TAU;
      const P = (q: number, R: number, y2: number): V => [Math.cos(q) * R, y2, Math.sin(q) * R];
      M.quad(P(b, r, -th / 2), P(a, r, -th / 2), P(a, r, th / 2), P(b, r, th / 2)); M.quad(P(a, r - th * 1.3, -th / 2), P(b, r - th * 1.3, -th / 2), P(b, r - th * 1.3, th / 2), P(a, r - th * 1.3, th / 2));
      M.quad(P(b, r, th / 2), P(a, r, th / 2), P(a, r - th * 1.3, th / 2), P(b, r - th * 1.3, th / 2)); M.quad(P(a, r, -th / 2), P(b, r, -th / 2), P(b, r - th * 1.3, -th / 2), P(a, r - th * 1.3, -th / 2));
    }
    M.paint(0x8c877c, 0.6, 'metal');
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI; M.bar([Math.cos(a) * -r, 0, Math.sin(a) * -r], [Math.cos(a) * r, 0, Math.sin(a) * r], 0.009, 3); }
  });
}
function plant(M: Mesher, x: number, y: number, z: number, s: number, hex: number, seed: number) {
  M.paint(hex, 0.9);
  for (let i = 0; i < 6; i++) { const a = seed + i * 1.05, l = s * (0.7 + ((i * 37 + seed * 10) % 5) / 9), h = s * (0.75 + (i % 3) * 0.2), c = Math.cos(a), q = Math.sin(a); M.tri([x - q * 0.05 * s, y, z + c * 0.05 * s], [x + q * 0.05 * s, y, z - c * 0.05 * s], [x + c * l * 0.6, y + h, z + q * l * 0.6], true); M.quad([x, y, z], [x + c * l * 0.35 - q * l * 0.14, y + h * 0.75, z + q * l * 0.35 + c * l * 0.14], [x + c * l * 0.62, y + h, z + q * l * 0.62], [x + c * l * 0.35 + q * l * 0.14, y + h * 0.75, z + q * l * 0.35 - c * l * 0.14], { both: true }); }
}
/** Half-round blind or open arch head: quads between the curve and the rectangle above it. */
function spandrel(M: Mesher, w: number, y1: number, r: number, z0: number, z1: number, n = 10) {
  const sy = y1 - r;
  for (let i = 0; i < n; i++) {
    const a = Math.PI - (i / n) * Math.PI, b = Math.PI - ((i + 1) / n) * Math.PI, ax = (Math.cos(a) * w) / 2, bx = (Math.cos(b) * w) / 2, ay = sy + Math.sin(a) * r, by = sy + Math.sin(b) * r;
    M.quad([ax, ay, z1], [bx, by, z1], [bx, y1, z1], [ax, y1, z1]); M.quad([bx, by, z0], [ax, ay, z0], [ax, y1, z0], [bx, y1, z0]);
    M.quad([ax, ay, z0], [bx, by, z0], [bx, by, z1], [ax, ay, z1]);
  }
}
/** Raised moulding following an arch. */
function archivolt(M: Mesher, w: number, sy: number, r: number, t: number, z0: number, z1: number, n = 10) {
  for (let i = 0; i < n; i++) {
    const a = Math.PI - (i / n) * Math.PI, b = Math.PI - ((i + 1) / n) * Math.PI;
    const P = (q: number, k: number, z: number): V => [Math.cos(q) * (w / 2 + k), sy + Math.sin(q) * (r + k), z];
    M.quad(P(a, 0, z1), P(b, 0, z1), P(b, t, z1), P(a, t, z1)); M.quad(P(b, t, z0), P(a, t, z0), P(a, t, z1), P(b, t, z1)); M.quad(P(a, 0, z0), P(b, 0, z0), P(b, 0, z1), P(a, 0, z1));
  }
}
/** Hanging curve helper. */
export function catenary(d: V, sag: number, n: number): V[] { const o: V[] = []; for (let i = 0; i <= n; i++) { const t = i / n; o.push([d[0] * t, d[1] * t - Math.sin(Math.PI * t) * sag, d[2] * t]); } return o; }

const PIECES1: Record<string, Piece> = {
  // ---------------------------------------------------------------- openings
  win(M, p) {
    const [w, h, mode, sun] = p.a!, t = p.a![4] ?? 0.22, wood = p.m ?? 'woodDark', tint = p.tint ?? 1;
    if (mode === 0) {
      M.kind('main'); M.mat(wood, tint * 0.95, 'louver');
      M.quad([-w / 2, 0, 0.035], [0, 0, 0.035], [0, h, 0.035], [-w / 2, h, 0.035]); M.quad([0, 0, 0.035], [w / 2, 0, 0.035], [w / 2, h, 0.035], [0, h, 0.035]);
      M.kind('detail');
    }
    if (sun) { M.kind('main'); M.mat('concrete', tint * 1.05); M.box(0, h + 0.1, 0.24, w + 0.5, 0.07, 0.5, 'z'); M.kind('detail'); }
    M.mat('plasterWhite', tint * 0.98);
    M.box(0, -0.08, 0.05, w + 0.24, 0.08, 0.16, 'z');
    M.mat(wood, tint * 0.8, 'grain');
    const f = 0.07, z = mode === 0 ? 0.03 : -0.03;
    M.box(-w / 2 + (mode ? f / 2 : -f / 2), 0, z, f, h, 0.09, 'z'); M.box(w / 2 - (mode ? f / 2 : -f / 2), 0, z, f, h, 0.09, 'z'); M.box(0, h - (mode ? f : 0), z, w + (mode ? 0 : f * 2), f, 0.09, 'z');
    if (mode === 1) {
      // leaves folded back against the wall, never quite flat
      for (const s of [-1, 1]) M.sub(s * (w / 2), 0, 0.03, s * (0.16 + rnd(p, s) * 0.5) * -1, 0, 0, () => {
        const L = w / 2;
        M.mat(wood, tint, 'louver');
        const a = s > 0 ? 0.01 : -L - 0.01, b = a + L;
        M.quad([a, 0.01, 0.05], [b, 0.01, 0.05], [b, h - 0.01, 0.05], [a, h - 0.01, 0.05]); M.quad([b, 0.01, 0.01], [a, 0.01, 0.01], [a, h - 0.01, 0.01], [b, h - 0.01, 0.01]);
        M.mat(wood, tint * 0.8, 'grain'); M.box(s * (L + 0.01), 0.01, 0.03, 0.02, h - 0.02, 0.04); M.box((a + b) / 2, h - 0.03, 0.03, L, 0.02, 0.04);
      });
    } else if (mode === 2) {
      M.kind('fine'); M.mat('metal', 0.55); const n = Math.max(3, Math.round(w / 0.16));
      for (let i = 1; i < n; i++) M.bar([-w / 2 + (i * w) / n, 0, -t / 2], [-w / 2 + (i * w) / n, h, -t / 2], 0.011, 3);
      M.box(0, h * 0.5, -t / 2, w, 0.025, 0.025);
    }
  },
  bare(M, p) { const [w, h, t] = p.a!; M.mat(p.m ?? 'metal', (p.tint ?? 1) * 0.9); for (const s of [-1, 1]) M.box(s * (w / 2 - 0.025), 0, -t / 2, 0.05, h, t + 0.05, 'yY'); M.box(0, h - 0.05, -t / 2, w, 0.05, t + 0.05); M.box(0, -0.01, -t / 2, w + 0.08, 0.05, t + 0.09); },
  door(M, p) {
    const [w, h, t, v] = p.a!, wood = p.m ?? 'woodDark', tint = p.tint ?? 1;
    if (v === 9) {
      M.kind('main'); M.mat(wood, tint, 'door');
      M.quad([-w / 2, 0, 0.04], [0, 0, 0.04], [0, h, 0.04], [-w / 2, h, 0.04]); M.quad([0, 0, 0.04], [w / 2, 0, 0.04], [w / 2, h, 0.04], [0, h, 0.04]);
      M.kind('detail');
    }
    M.mat(wood, tint * 0.75, 'grain');
    const f = 0.09, z = v === 9 ? 0.04 : -0.05;
    for (const s of [-1, 1]) M.box(s * (w / 2 + (v === 9 ? f / 2 : -f / 2 + 0.03)), 0, z, f, h, 0.16);
    M.box(0, h - (v === 9 ? 0 : 0.06), z, w + (v === 9 ? f * 2 : 0), 0.1, 0.16);
    M.mat('concrete', tint); M.box(0, h + 0.12, 0.2, w + 0.5, 0.07, 0.42, 'z');
    if (v !== 9) for (const s of [-1, 1]) M.sub(s * (w / 2 - 0.06), 0, -t, s * (0.06 + rnd(p, s + 3) * 0.2), 0, 0, () => {
      const L = w / 2 - 0.06; M.mat(wood, tint, 'door');
      M.quad([-0.025, 0.02, -L], [-0.025, 0.02, 0], [-0.025, h - 0.08, 0], [-0.025, h - 0.08, -L]); M.quad([0.025, 0.02, 0], [0.025, 0.02, -L], [0.025, h - 0.08, -L], [0.025, h - 0.08, 0]);
      M.mat(wood, tint * 0.75, 'grain'); M.box(0, 0.02, -L, 0.05, h - 0.1, 0.02); M.box(0, h - 0.09, -L / 2, 0.05, 0.02, L);
    });
  },
  shop(M, p) {
    const [w, h, t, v] = p.a!, m = p.m ?? 'metal', tint = p.tint ?? 1;
    M.kind('main');
    if (v === 1) { M.mat(m, tint * 1.05, 'shutter'); M.quad([-w / 2, 0, 0.03], [w / 2, 0, 0.03], [w / 2, h, 0.03], [-w / 2, h, 0.03]); }
    else { M.mat(m, tint * 1.05, 'shutter'); const d = 0.16 + v * 0.22; M.box(0, h - d, -t * 0.5, w, d, 0.04, 'xXY'); }
    M.kind('detail');
    M.mat('metal', 0.6);
    for (const s of [-1, 1]) M.box(s * (w / 2 + 0.02), 0, v === 1 ? 0.03 : 0.01, 0.08, h, 0.07, 'z');
    M.box(0, h - 0.02, 0.03, w + 0.16, 0.12, 0.1, 'z');
    if (v === 1) { M.box(0, 0.04, 0.05, w, 0.07, 0.05); M.paint(0xb98f3c, 0.4, 'metal', 0.6); M.box(0, 0.16, 0.06, 0.09, 0.11, 0.05); }
  },
  awning(M, p) {
    const [w, out, drop] = p.a!, tint = p.tint ?? 1, m = p.m!, tin = m.startsWith('tin') || m === 'thatch';
    M.kind('main');
    const n = tin ? 1 : Math.max(4, Math.round(w / 0.42)), y0 = 0, y1 = -drop, sag = 0.05;
    for (let i = 0; i < n; i++) {
      const x0 = -w / 2 + (i * w) / n, x1 = x0 + w / n;
      if (tin || i % 2) M.mat(m, tint); else M.mat('plasterWhite', tint * 0.98, 'cloth');
      M.quad([x0, y1 / 2 - sag, out / 2], [x1, y1 / 2 - sag, out / 2], [x1, y0, 0.02], [x0, y0, 0.02], { both: true }); M.quad([x0, y1, out], [x1, y1, out], [x1, y1 / 2 - sag, out / 2], [x0, y1 / 2 - sag, out / 2], { both: true });
      if (!tin) M.quad([x0, y1 - 0.2, out + 0.01], [x1, y1 - 0.2, out + 0.01], [x1, y1, out], [x0, y1, out], { both: true });
    }
    M.kind('detail'); M.mat('metal', 0.6);
    for (const s of [-1, 1]) { M.bar([s * (w / 2 - 0.05), y1 - 0.02, out - 0.03], [s * (w / 2 - 0.05), y0 - 0.75, 0.02], 0.014, 4); M.bar([s * (w / 2 - 0.05), y1 - 0.02, out - 0.03], [s * (w / 2 - 0.05), y0 - 0.02, 0.02], 0.014, 4); }
    M.bar([-w / 2, y1 - 0.02, out - 0.03], [w / 2, y1 - 0.02, out - 0.03], 0.016, 4);
  },
  niche(M, p) {
    const [w, h] = p.a!, r = w / 2, sy = h - r, tint = p.tint ?? 1;
    M.kind('main'); M.mat(p.m ?? 'plasterWhite', tint * 0.62);
    M.quad([-r, 0, 0.02], [r, 0, 0.02], [r, sy, 0.02], [-r, sy, 0.02]);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI, b = ((i + 1) / 8) * Math.PI; M.tri([0, sy, 0.02], [Math.cos(a) * r, sy + Math.sin(a) * r, 0.02], [Math.cos(b) * r, sy + Math.sin(b) * r, 0.02]); }
    M.kind('detail'); M.mat(p.m ?? 'plasterWhite', tint);
    for (const s of [-1, 1]) M.box(s * (r + 0.06), 0, 0.04, 0.12, sy, 0.09, 'z');
    archivolt(M, w, sy, r, 0.12, 0, 0.085, 8); M.box(0, -0.12, 0.05, w + 0.4, 0.12, 0.14, 'z');
  },
  arch(M, p) {
    const [w, h, dep, kind] = p.a!, r = Math.min(w / 2, h * 0.8), tint = p.tint ?? 1;
    M.kind('main'); M.mat(p.m!, tint);
    spandrel(M, w, h, r, -dep, 0.02, 12);
    archivolt(M, w, h - r, r, 0.16, 0, 0.08, 12);
    if (!kind) { for (const s of [-1, 1]) { M.box(s * (w / 2 + 0.13), 0, 0.05, 0.26, h - r, 0.12, 'z'); M.box(s * (w / 2 + 0.13), h - r - 0.02, 0.07, 0.34, 0.12, 0.16, 'z'); } M.box(0, h - 0.06, 0.08, 0.28, 0.36, 0.14, 'z'); }
    else for (const s of [-1, 1]) M.box(s * (w / 2 + 0.05), h - r - 0.08, 0.05, 0.26, 0.12, 0.14, 'z');
  },
  band(M, p) {
    const [w, d, h, o] = p.a!; M.kind('main'); M.mat(p.m!, p.tint ?? 1);
    for (const [y, hh, e] of [[0, h * 0.45, o * 0.55], [h * 0.45, h * 0.55, o]]) for (const s of [-1, 1]) { M.box(0, y, s * (d / 2 + e / 2 - 0.02), w + e * 2, hh, e + 0.04); M.box(s * (w / 2 + e / 2 - 0.02), y, 0, e + 0.04, hh, d - 0.02, 'zZ'); }
  },
  cornice(M, p) {
    const [w, d] = p.a!; M.mat(p.m!, p.tint ?? 1);
    for (const s of [-1, 1]) { M.box(0, -0.13, s * (d / 2 + 0.03), w + 0.14, 0.13, 0.08, s > 0 ? 'zY' : 'ZY'); M.box(s * (w / 2 + 0.03), -0.13, 0, 0.08, 0.13, d - 0.02, s > 0 ? 'xYzZ' : 'XYzZ'); }
    if (w > 40) return;
    // dentils on the street face
    const n = Math.floor(w / 0.5); for (let i = 0; i < n; i++) M.box(-w / 2 + ((i + 0.5) * w) / n, -0.24, d / 2 + 0.04, 0.16, 0.11, 0.09, 'zY');
  },
  pediment(M, p) {
    const [w, h] = p.a!, T = 0.2, tint = p.tint ?? 1; M.kind('main'); M.mat(p.m!, tint);
    const pts: [number, number][] = [[-w / 2, 0], [-w / 2, h * 0.3], [-w * 0.4, h * 0.36], [-w * 0.33, h * 0.55], [-w * 0.2, h * 0.88], [0, h], [w * 0.2, h * 0.88], [w * 0.33, h * 0.55], [w * 0.4, h * 0.36], [w / 2, h * 0.3], [w / 2, 0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      if (bx - ax > 0.001) { M.quad([ax, 0, T / 2], [bx, 0, T / 2], [bx, by, T / 2], [ax, ay, T / 2]); M.quad([bx, 0, -T / 2], [ax, 0, -T / 2], [ax, ay, -T / 2], [bx, by, -T / 2]); }
      M.mat('plasterWhite', tint); M.quad([bx, by, -T / 2 - 0.04], [ax, ay, -T / 2 - 0.04], [ax, ay, T / 2 + 0.05], [bx, by, T / 2 + 0.05]); M.quad([ax, ay - 0.08, T / 2 + 0.05], [bx, by - 0.08, T / 2 + 0.05], [bx, by, T / 2 + 0.05], [ax, ay, T / 2 + 0.05]); M.mat(p.m!, tint);
    }
    if (p.t) M.sign('~' + p.t, 0, h * 0.28, T / 2 + 0.02, Math.min(w * 0.62, 1.7), h * 0.42);
  },
  baluster(M, p) {
    const [w, h] = p.a!, n = Math.round(w / 0.26); M.mat(p.m!, p.tint ?? 1);
    M.box(0, h - 0.07, 0, w, 0.07, 0.2);
    for (let i = 0; i < n; i++) M.lathe(-w / 2 + ((i + 0.5) * w) / n, 0, 0, [[0.05, 0], [0.075, h * 0.35], [0.035, h * 0.7], [0.055, h - 0.07]], 5);
  },
  gable(M, p) { const [w, d, r] = p.a!; M.kind('main'); M.mat(p.m!, p.tint ?? 1); for (const s of [-1, 1]) { const x = s * w / 2; for (const q of [0, -0.12]) { const X = x + s * q, o = (q === 0) === (s > 0); const a: V = [X, 0, d / 2], b: V = [X, 0, -d / 2], c: V = [X, r, 0]; if (o) M.tri(a, b, c); else M.tri(b, a, c); } } },
  truss(M, p) {
    const [w, d, r, n] = p.a!; M.mat(p.m ?? 'wood', p.tint ?? 1, 'grain');
    for (let i = 0; i < n; i++) { const x = -w / 2 + 0.3 + (i * (w - 0.6)) / (n - 1); M.box(x, 0, 0, 0.1, 0.14, d); M.bar([x, 0.1, d / 2], [x, r, 0], 0.06); M.bar([x, 0.1, -d / 2], [x, r, 0], 0.06); M.bar([x, 0.1, 0], [x, r, 0], 0.05); M.bar([x, 0.1, d / 4], [x, r * 0.5, d / 4], 0.045); M.bar([x, 0.1, -d / 4], [x, r * 0.5, -d / 4], 0.045); }
  },
  // ---------------------------------------------------------------- landmark
  clock(M, p) {
    const r = p.a![0], n = 28; M.kind('main');
    const ring = (r0: number, r1: number, z: number, k = n) => { for (let i = 0; i < k; i++) { const a = (i / k) * TAU, b = ((i + 1) / k) * TAU; const P = (q: number, R: number): V => [Math.sin(q) * -R, Math.cos(q) * R, z]; if (r0 <= 0) M.tri([0, 0, z], P(a, r1), P(b, r1)); else M.quad(P(b, r0), P(a, r0), P(a, r1), P(b, r1)); } };
    M.lit([0, 0, 0.3]);
    M.mat('plasterWhite', 1.02); M.sub(0, 0, -0.02, 0, Math.PI / 2, 0, () => M.cyl(0, 0, 0, r + 0.22, r + 0.18, 0.14, n, 1));
    M.paint(0x0d1a16, 0.35); ring(0, r, 0.125);
    M.paint(0x14e868, 0.6, 'plain', 0, 0.42); ring(r * 0.93, r * 0.975, 0.135);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, L = i % 3 ? 0.13 : 0.24, W = i % 3 ? 0.028 : 0.05; M.sub(Math.sin(a) * r * 0.86, Math.cos(a) * r * 0.86, 0.14, 0, 0, -a, () => M.quad([-W, -L, 0], [W, -L, 0], [W, 0, 0], [-W, 0, 0])); }
    M.paint(0x14e868, 0.6, 'plain', 0, 0.55);
    M.sub(0, 0, 0.16, 0, 0, 0, () => { M.quad([-0.045, -0.18, 0], [0.045, -0.18, 0], [0.028, r * 0.78, 0], [-0.028, r * 0.78, 0]); });
    M.sub(0, 0, 0.17, 0, 0, -(5 / 12) * TAU, () => { M.quad([-0.07, -0.16, 0], [0.07, -0.16, 0], [0.045, r * 0.52, 0], [-0.045, r * 0.52, 0]); });
    M.paint(0xd9c18a, 0.4, 'metal', 0.5); M.sub(0, 0, 0.18, 0, 0, 0, () => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, b = ((i + 1) / 8) * TAU; M.tri([0, 0, 0], [Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0], [Math.cos(b) * 0.1, Math.sin(b) * 0.1, 0]); } });
  },
  cupola(M, p) {
    const [w, h] = p.a!, R = w * 0.56, a0 = Math.PI / 4; M.kind('main');
    M.mat('tinGreen', 1.05, 'metal');
    const q = Math.SQRT2 * (w / 2);
    M.lathe(0, 0, 0, [[q * 1.04, 0], [q * 0.98, 0.25], [q * 0.72, h * 0.22], [q * 0.5, h * 0.42]], 4, false, a0);
    M.mat('plasterCream', 1); M.cyl(0, h * 0.42, 0, R * 0.52, R * 0.52, h * 0.16, 8, 1, false);
    M.paint(0x182420, 0.4); for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; M.sub(Math.sin(a) * R * 0.485, h * 0.44, Math.cos(a) * R * 0.485, a, 0, 0, () => M.quad([-0.17, 0, 0.012], [0.17, 0, 0.012], [0.17, h * 0.12, 0.012], [-0.17, h * 0.12, 0.012])); }
    M.mat('tinGreen', 1.05, 'metal');
    M.lathe(0, h * 0.58, 0, [[R * 0.68, 0], [R * 0.66, 0.12], [R * 0.6, h * 0.1], [R * 0.4, h * 0.2], [R * 0.16, h * 0.27], [0.06, h * 0.31]], 8);
    M.paint(0xd9a93f, 0.35, 'metal', 0.6); M.lathe(0, h * 0.88, 0, [[0.06, 0], [0.16, 0.12], [0.05, 0.26], [0.1, 0.36], [0.03, 0.5], [0, 1.05]], 6);
    M.mat('plasterCream', 1); for (const sx of [-1, 1]) for (const sz of [-1, 1]) M.lathe(sx * w * 0.44, 0.1, sz * w * 0.44, [[0.2, 0], [0.2, 0.55], [0.28, 0.6], [0.16, 0.85], [0, 1.25]], 6);
  },
  // ---------------------------------------------------------------- metalwork
  rail(M, p) {
    const [len, h, kind] = p.a!, tint = p.tint ?? 1; M.mat(p.m ?? 'metal', tint * 0.9);
    if (M.far) { M.bar([-len / 2, h, 0], [len / 2, h, 0], 0.03, 3); return; }
    const n = Math.max(1, Math.round(len / 1.3));
    if (kind === 1) {
      M.box(0, h - 0.05, 0, len, 0.05, 0.07); M.box(0, 0.08, 0, len, 0.03, 0.03); M.box(0, h - 0.24, 0, len, 0.02, 0.02);
      const b = Math.round(len / 0.17); for (let i = 0; i <= b; i++) M.box(-len / 2 + (i * len) / b, 0, 0, i % 6 ? 0.018 : 0.045, h - 0.04, i % 6 ? 0.018 : 0.045, 'yY');
      return;
    }
    M.bar([-len / 2, h, 0], [len / 2, h, 0], 0.024, 6); M.bar([-len / 2, h * 0.52, 0], [len / 2, h * 0.52, 0], 0.016, 4);
    for (let i = 0; i <= n; i++) M.bar([-len / 2 + (i * len) / n, 0, 0], [-len / 2 + (i * len) / n, h, 0], 0.02, 4);
  },
  railslope(M, p) {
    const [run, rise] = p.a!, h = 0.92, n = Math.max(2, Math.round(run / 1.2)); M.mat(p.m ?? 'metal', (p.tint ?? 1) * 0.9);
    M.bar([0, h, 0], [0, rise + h, run], 0.024, 6); M.bar([0, h * 0.5, 0], [0, rise + h * 0.5, run], 0.016, 4);
    for (let i = 0; i <= n; i++) M.bar([0, (i * rise) / n, (i * run) / n], [0, (i * rise) / n + h, (i * run) / n], 0.02, 4);
  },
  rebar(M, p) { M.lit([0, 0.3, 0]); M.mat('concreteDark', 1.05); M.box(0, -0.5, 0, 0.3, 0.72, 0.3); M.mat('metalRust', 0.8); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) M.bar([x * 0.1, 0.2, z * 0.1], [x * 0.1 + (rnd(p, x) - 0.5) * 0.16, 0.95 + rnd(p, z + 2) * 0.35, z * 0.1 + (rnd(p, x + z) - 0.5) * 0.16], 0.012, 3); },
  antenna(M, p) { M.lit([0, 1.5, 0]); M.mat('metal', 0.8); M.bar([0, 0, 0], [0, 2.9, 0], 0.022, 4); M.bar([-0.7, 2.7, 0], [0.7, 2.7, 0], 0.012, 3); for (let i = 0; i < 6; i++) { const x = -0.65 + i * 0.26, l = 0.42 - i * 0.045; M.bar([x, 2.7, -l], [x, 2.7, l], 0.008, 3); } void p; },
  bulb(M, p) {
    const d = p.a![0]; M.lit([0, -d - 0.25, 0]);
    M.paint(0x1d1b19); M.bar([0, 0, 0], [0, -d, 0], 0.008, 3); M.lathe(0, -d - 0.06, 0, [[0.03, 0], [0.032, 0.07], [0, 0.09]], 5);
    M.paint(0xffd694, 0.5, 'plain', 0, 1); M.lathe(0, -d - 0.17, 0, [[0, 0], [0.045, 0.03], [0.05, 0.07], [0.022, 0.12]], 6);
  },
  pole(M, p) {
    const [h, lamp] = p.a!; M.kind('main'); M.mat('concrete', 0.92); M.cyl(0, 0, 0, 0.15, 0.095, h, 8, 1);
    M.kind('detail'); M.mat('metal', 0.7); M.box(0, h - 0.45, 0, 1.3, 0.09, 0.09); M.box(0, h - 1.1, 0, 0.9, 0.08, 0.08);
    M.paint(0x7a4a35, 0.4); for (const x of [-0.58, -0.3, 0.3, 0.58]) M.lathe(x, h - 0.36, 0, [[0.025, 0], [0.05, 0.05], [0.03, 0.09], [0.045, 0.13], [0, 0.17]], 6);
    M.paint(0x4c5a55, 0.6, 'metal'); M.box(0.02, 1.9, 0.17, 0.3, 0.42, 0.16);
    if (lamp) { M.mat('metal', 0.8); M.bar([0, h - 1.5, 0.05], [0, h - 1.05, 1.5], 0.035, 6); M.paint(0x3d4448, 0.5); M.box(0, h - 1.13, 1.62, 0.2, 0.1, 0.5); M.paint(0xffe2ac, 0.4, 'plain', 0, 0.85); M.box(0, h - 1.16, 1.64, 0.15, 0.035, 0.38); }
  },
  wire(M, p) {
    const [dx, dy, dz, sag, n] = p.a!, l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l; M.lit([dx / 2, dy / 2 + 1, dz / 2]); M.paint(0x23211f, 0.9);
    for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 0.42, c = catenary([dx, dy, dz], sag * (1 + i * 0.12), 8); for (let q = 0; q < 8; q++) M.bar([c[q][0] + nx * o, c[q][1], c[q][2] + nz * o], [c[q + 1][0] + nx * o, c[q + 1][1], c[q + 1][2] + nz * o], 0.013, 3); }
  },
  bunting(M, p) {
    const [dx, dy, dz, sag] = p.a!, L = Math.hypot(dx, dy, dz), n = Math.max(6, Math.round(L / 0.62)), c = catenary([dx, dy, dz], sag, n), l = Math.hypot(dx, dz) || 1, ex = dx / l, ez = dz / l;
    M.lit([dx / 2, dy / 2, dz / 2]);
    for (let i = 0; i < n; i++) { M.paint(0x2a2622); M.bar(c[i], c[i + 1], 0.008, 3); }
    for (let i = 1; i < n; i++) {
      const q = c[i];
      if (i % 3 === 0) { M.paint(0xffcf87, 0.5, 'plain', 0, 1); M.lathe(q[0], q[1] - 0.13, q[2], [[0, 0], [0.05, 0.045], [0.02, 0.12]], 5); }
      else { M.paint(CLOTHS[i % 5], 0.95, 'cloth'); M.tri([q[0] - ex * 0.15, q[1], q[2] - ez * 0.15], [q[0] + (rnd(p, i) - 0.5) * 0.12, q[1] - 0.36, q[2] + (rnd(p, i + 9) - 0.5) * 0.12], [q[0] + ex * 0.15, q[1], q[2] + ez * 0.15], true); }
    }
  },
  // ---------------------------------------------------------------- furniture and goods
  counter(M, p) {
    const v = p.a?.[0] ?? 0; M.mat('wood', 0.92); M.box(0, 0, 0.02, 1.9, 0.88, 0.5, 'y'); M.mat('woodDark', 1.1, 'grain'); M.box(0, 0.88, 0, 2.04, 0.06, 0.64);
    if (p.t !== 'goods') return;
    for (let i = 0; i < 6; i++) { const x = -0.82 + i * 0.29, h = 0.2 + rnd(p, i) * 0.12; if ((i + v) % 5 === 4) continue; M.paint(i % 2 ? 0xbfd0cb : 0xd8cdb2, 0.25); M.cyl(x, 0.94, -0.08, 0.085, 0.085, h, 8, 1); M.paint(GOODS[(i * 3 + v) % 8], 0.5); M.cyl(x, 0.94 + h, -0.08, 0.075, 0.07, 0.05, 8, 1); }
    M.paint(0x8f949a, 0.4, 'metal', 0.5); M.box(0.7, 0.94, 0.12, 0.3, 0.05, 0.24); M.cyl(0.7, 0.99, 0.12, 0.13, 0.17, 0.05, 10, 1);
  },
  shelf(M, p) {
    const v = p.a?.[0] ?? 0; M.mat('wood', 0.8, 'grain');
    for (const s of [-1, 1]) M.box(s * 0.78, 0, 0, 0.05, 1.9, 0.4); M.mat('wood', 0.7); M.quad([-0.76, 0, -0.19], [0.76, 0, -0.19], [0.76, 1.9, -0.19], [-0.76, 1.9, -0.19]); M.quad([0.76, 0, -0.2], [-0.76, 0, -0.2], [-0.76, 1.9, -0.2], [0.76, 1.9, -0.2]);
    for (let r = 0; r < 4; r++) {
      const y = 0.08 + r * 0.46; M.mat('wood', 0.95, 'grain'); M.box(0, y, 0, 1.52, 0.035, 0.38);
      let x = -0.7, i = 0;
      while (x < 0.6) { const w = 0.1 + rnd(p, r * 11 + i) * 0.17, h = 0.14 + rnd(p, r * 7 + i * 3) * 0.2; if (rnd(p, r * 5 + i * 13) > 0.14) { M.paint(GOODS[(i * 5 + r * 3 + v) % 8], 0.7); M.box(x + w / 2, y + 0.035, -0.02 + rnd(p, i) * 0.04, w - 0.02, h, 0.24, 'yz'); } x += w; i++; }
    }
  },
  sacks(M, p) { const t = p.tint ?? 1; void t; sack(M, -0.42, 0, 0.12, 0.82, 0.3, 0.62, 0.1); sack(M, 0.42, 0, 0.08, 0.84, 0.3, 0.6, -0.08, 0xa99468); sack(M, 0, 0, -0.34, 0.8, 0.3, 0.5, 0.04, 0xbca77c); sack(M, -0.22, 0.27, 0, 0.82, 0.29, 0.6, 0.25, 0xb9a272); sack(M, 0.46, 0.27, -0.06, 0.6, 0.27, 0.8, 0.1); sack(M, 0.05, 0.53, 0, 0.78, 0.28, 0.56, -0.2, 0xaf9a6c); },
  table(M, p) { const t = (p.tint ?? 1) * 0.95; M.mat('wood', t); M.box(0, 0.72, 0, 1.5, 0.06, 0.8); M.mat('wood', t * 0.8, 'grain'); for (const x of [-1, 1]) for (const z of [-1, 1]) M.box(x * 0.66, 0, z * 0.32, 0.07, 0.72, 0.07, 'y'); M.box(0, 0.6, 0.32, 1.3, 0.1, 0.03); M.box(0, 0.6, -0.32, 1.3, 0.1, 0.03); M.lit([0, 1, 0]); M.paint(0x9aa3a6, 0.35, 'metal', 0.6); M.lathe(0.3, 0.78, 0.05, [[0.09, 0], [0.13, 0.07], [0.1, 0.16], [0.05, 0.2], [0, 0.23]], 8); M.paint(0xd9d2bf, 0.4); for (const [x, z] of [[-0.2, 0.1], [-0.35, -0.12], [0.05, -0.15]]) M.cyl(x, 0.78, z, 0.03, 0.038, 0.08, 6, 1); },
  bench(M, p) { const t = (p.tint ?? 1) * 0.9; M.mat('wood', t, 'grain'); M.box(0, 0.4, 0, 1.6, 0.05, 0.34); for (const x of [-0.62, 0.62]) { M.box(x, 0, 0.11, 0.06, 0.4, 0.05, 'y'); M.box(x, 0, -0.11, 0.06, 0.4, 0.05, 'y'); M.box(x, 0.18, 0, 0.04, 0.05, 0.2); } },
  bed(M, p) { const v = p.a?.[0] ?? 0; M.mat('woodDark', 1.1, 'grain'); for (const x of [-1, 1]) for (const z of [-1, 1]) M.box(x * 0.5, 0, z * 0.95, 0.09, z > 0 ? 0.85 : 0.6, 0.09, 'y'); M.box(0, 0.24, 0, 1.06, 0.12, 1.96); M.box(0, 0.5, 0.96, 1, 0.3, 0.05); M.paint(CLOTHS[v % 8], 0.95, 'cloth'); M.box(0, 0.36, -0.02, 1, 0.12, 1.84); M.paint(0xe6dcc6, 0.95, 'cloth'); M.box(0, 0.47, 0.68, 0.72, 0.1, 0.34); M.paint(CLOTHS[(v + 3) % 8], 0.95, 'cloth'); M.box(0.02, 0.475, -0.5, 1.03, 0.035, 0.7); },
  locker(M, p) { const m: Mat = p.m ?? 'metal'; M.mat(m, 0.95); M.box(0, 0.06, 0, 0.9, 1.79, 0.48, 'y'); M.mat(m, 0.7); M.box(0, 0, 0, 0.84, 0.06, 0.42); M.box(0, 0.12, 0.245, 0.012, 1.66, 0.012); M.box(0, 1.85, 0, 0.94, 0.04, 0.52); M.paint(0xc9a24a, 0.35, 'metal', 0.6); for (const s of [-1, 1]) M.box(s * 0.07, 0.95, 0.255, 0.025, 0.14, 0.03); },
  desk(M, p) { M.mat('woodDark', 1.15); M.box(0, 0.72, 0, 1.5, 0.05, 0.75); M.mat('woodDark', 1); M.box(-0.52, 0, 0, 0.42, 0.72, 0.68, 'yY'); M.box(0.66, 0, 0, 0.06, 0.72, 0.68, 'yY'); M.box(0.1, 0.2, -0.3, 0.9, 0.5, 0.03); M.lit([0, 1.1, 0]); M.paint(0xe4dcc8, 0.95); M.box(0.1, 0.77, 0.05, 0.3, 0.03, 0.22); M.sub(0.42, 0.77, 0.1, 0.4, 0, 0, () => M.box(0, 0, 0, 0.21, 0.012, 0.3)); M.paint(0x2c3a35, 0.5); M.box(-0.45, 0.77, -0.05, 0.34, 0.24, 0.3); M.paint(0xb9c7b0, 0.4); M.box(-0.45, 0.8, 0.105, 0.26, 0.16, 0.012); void p; },
  rack(M, p) {
    const v = p.a?.[0] ?? 0;
    if (v) { M.mat('woodDark', 1, 'grain'); for (const x of [-0.33, 0.33]) M.box(x, 0, 0, 0.04, 2, 0.6); for (let r = 0; r < 5; r++) { M.mat('woodDark', 1.1, 'grain'); M.box(0, 0.05 + r * 0.45, 0, 0.64, 0.03, 0.6); if (r === 4) break; let x = -0.29, i = 0; while (x < 0.26) { const w = 0.035 + rnd(p, r * 9 + i) * 0.04; M.paint(GOODS[(i * 3 + r) % 8], 0.85); M.box(x + w / 2, 0.08 + r * 0.45, 0.08, w - 0.006, 0.24 + rnd(p, i + r) * 0.1, 0.3, 'yz'); x += w; i++; } } return; }
    M.paint(0x59655f, 0.55, 'metal', 0.3); M.box(0, 0, 0, 0.7, 2, 0.78, 'y'); for (let r = 0; r < 6; r++) { M.paint(0x2b3331, 0.4); M.box(0, 0.2 + r * 0.29, 0.39, 0.6, 0.24, 0.03, 'z'); M.lit([0, 1, 0.8]); for (let i = 0; i < 5; i++) { const on = rnd(p, r * 5 + i) > 0.5; M.paint(on ? 0xffb347 : 0x6b2a20, 0.5, 'plain', 0, on ? 0.9 : 0); M.box(-0.22 + i * 0.07, 0.3 + r * 0.29, 0.41, 0.03, 0.03, 0.012, 'z'); } M.lit(null); }
  },
  stove(M, p) { M.mat('brick', 0.95); M.box(0, 0, 0, 1, 0.5, 0.7, 'y'); M.lit([0, 0.8, 0.5]); M.paint(0x1c1512); M.box(0, 0.06, 0.352, 0.34, 0.26, 0.01, 'z'); M.paint(0xff7a2a, 0.8, 'plain', 0, 0.9); M.box(0, 0.07, 0.356, 0.24, 0.1, 0.01, 'z'); M.paint(0x8e9599, 0.35, 'metal', 0.7); M.lathe(-0.22, 0.5, 0, [[0.15, 0], [0.19, 0.08], [0.16, 0.2], [0.07, 0.27], [0.03, 0.31], [0, 0.33]], 9); M.bar([-0.05, 0.6, 0], [0.12, 0.72, 0], 0.022, 5); M.paint(0x2c2a28, 0.6); M.lathe(0.27, 0.5, 0, [[0.12, 0], [0.2, 0.1], [0.21, 0.13], [0.17, 0.12], [0, 0.08]], 9); void p; },
  tank(M, p) { const t = 0.115; M.kind('main'); M.mat('concrete', 0.95); M.box(0, 0, 0, 1.15, 0.14, 1.15, 'y'); M.paint(rnd(p) > 0.35 ? 0x24282b : 0x3f6f8f, 0.55); const pr: [number, number][] = [[0.52, 0]]; for (let i = 0; i < 5; i++) { const y = 0.05 + i * 0.17; pr.push([0.54, y], [0.54, y + t], [0.515, y + t + 0.02]); } pr.push([0.46, 1.0], [0.22, 1.12], [0.2, 1.2], [0, 1.21]); M.lathe(0, 0.14, 0, pr, 14, false); M.kind('detail'); M.paint(0xb9b4a6, 0.6); M.bar([0.5, 0.25, 0], [0.72, 0.25, 0], 0.02, 4); M.bar([0.72, 0.25, 0], [0.72, -0.1, 0], 0.02, 4); },
  laundry(M, p) {
    const [len, v] = p.a!; M.mat('bamboo', 0.85, 'grain'); M.bar([0, 0, 0], [0, 1.95, 0], 0.028, 5); M.bar([len, 0, 0], [len, 1.95, 0], 0.028, 5); M.paint(0xcfc6b0); M.bar([0, 1.88, 0], [len, 1.88, 0], 0.006, 3);
    let x = 0.25, i = 0;
    while (x < len - 0.7) {
      const w = i % 3 === 0 ? 1.1 : 0.55 + rnd(p, i) * 0.3, h = i % 3 === 0 ? 1.35 : 0.7 + rnd(p, i + 4) * 0.35; if (x + w > len - 0.1) break;
      M.paint(CLOTHS[(i * 3 + v) % 8], 0.95, 'cloth'); const b = (rnd(p, i + 7) - 0.5) * 0.24, n = i % 3 === 0 ? 3 : 2;
      for (let q = 0; q < n; q++) { const a0 = x + (q * w) / n, a1 = x + ((q + 1) * w) / n, z0 = Math.sin(q * 2.1 + i) * 0.05, z1 = Math.sin((q + 1) * 2.1 + i) * 0.05; M.quad([a0, 1.88 - h, b + z0], [a1, 1.88 - h, b + z1], [a1, 1.88, 0], [a0, 1.88, 0], { both: true }); }
      if (i % 3 === 0) { M.paint(CLOTHS[(i * 3 + v + 2) % 8], 0.95, 'cloth'); M.quad([x, 1.88 - h, b + 0.012], [x + w, 1.88 - h, b + 0.012], [x + w, 1.88 - h + 0.14, b * 0.9 + 0.014], [x, 1.88 - h + 0.14, b * 0.9 + 0.014], { both: true }); }
      x += w + 0.12; i++;
    }
  },
  pots(M, p) { const len = p.a![0], n = Math.max(2, Math.round(len / 0.55)); for (let i = 0; i < n; i++) { const x = (i * len) / n, r = 0.13 + rnd(p, i) * 0.05; M.lit([x, 0.6, 0]); M.paint(0xb0603f, 0.9, 'plaster'); M.lathe(x, 0, 0, [[r * 0.7, 0], [r, 0.24], [r * 1.12, 0.25], [r * 1.12, 0.3], [r * 0.8, 0.28]], 8); plant(M, x, 0.27, 0, 0.42 + rnd(p, i + 3) * 0.3, [0x5b7d3a, 0x6f8f3f, 0x4c7142][i % 3], i * 2.1); if (i % 2) { M.paint([0xd6483a, 0xe6b03c, 0xd77aa0][i % 3], 0.8); for (let q = 0; q < 3; q++) M.lathe(x + Math.cos(q * 2.1 + i) * 0.13, 0.55 + q * 0.07, Math.sin(q * 2.1 + i) * 0.13, [[0, 0], [0.045, 0.03], [0, 0.07]], 4); } } },
  cage(M, p) { M.lit([0, 1.2, 0]); M.mat('bamboo', 0.95, 'grain'); for (const y of [0, 0.44, 0.88]) { M.box(0, y, 0.33, 1, 0.03, 0.03); M.box(0, y, -0.33, 1, 0.03, 0.03); M.box(0.485, y, 0, 0.03, 0.03, 0.66); M.box(-0.485, y, 0, 0.03, 0.03, 0.66); } for (let i = 0; i <= 9; i++) { const x = -0.48 + i * 0.107; M.box(x, 0, 0.335, 0.016, 0.9, 0.012, 'yY'); M.box(x, 0, -0.335, 0.016, 0.9, 0.012, 'yY'); } for (let i = 1; i < 6; i++) { const z = -0.33 + i * 0.11; M.box(0.49, 0, z, 0.012, 0.9, 0.016, 'yY'); M.box(-0.49, 0, z, 0.012, 0.9, 0.016, 'yY'); } M.mat('bamboo', 0.8); M.box(0, 0.88, 0, 0.98, 0.02, 0.64); for (let i = 0; i < 5; i++) { const x = -0.34 + i * 0.17, y = i % 2 ? 0.46 : 0.03; M.paint(i % 3 ? 0xe6ddca : 0xa65a34, 0.95); M.lathe(x, y, (rnd(p, i) - 0.5) * 0.3, [[0.02, 0], [0.1, 0.08], [0.08, 0.2], [0, 0.26]], 6); } },
  tubewell(M, p) { M.mat('concrete', 0.95); M.box(0, 0, 0, 1.5, 0.12, 1.5, 'y'); M.box(0, 0.12, 0.68, 1.5, 0.08, 0.1); M.box(0.68, 0.12, 0, 0.1, 0.08, 1.26); M.lit([0, 1, 0]); M.paint(0x2f5a48, 0.5, 'metal', 0.2); M.lathe(0, 0.12, 0, [[0.14, 0], [0.13, 0.04], [0.055, 0.06], [0.055, 0.5], [0.12, 0.52], [0.12, 0.9], [0.14, 0.92], [0, 0.98]], 10); M.bar([0, 0.82, 0.08], [0, 0.72, 0.36], 0.04, 6); M.bar([0, 0.72, 0.36], [0, 0.62, 0.36], 0.04, 6); M.bar([0, 1.18, 0.12], [0, 0.95, 0], 0.02, 4); M.bar([0, 1.28, 0.16], [0, 0.72, -0.72], 0.022, 5); M.paint(0x9aa3a6, 0.4, 'metal', 0.6); M.lathe(0.02, 0.12, 0.38, [[0.12, 0], [0.16, 0.24], [0.15, 0.24], [0.12, 0.05], [0, 0.05]], 9); void p; },
  cinder(M, p) { M.mat('brick', p.tint ?? 1, 'brickStack'); M.box(0, 0, 0, 1.4, 0.52, 0.9, 'y'); M.box(-0.12, 0.52, 0.02, 1.02, 0.34, 0.8, 'y'); M.mat('brick', 1.02); for (let i = 0; i < 7; i++) M.sub(-0.6 + rnd(p, i) * 1.5, i < 3 ? 0.86 : 0.52, (rnd(p, i + 9) - 0.5) * 0.6, rnd(p, i + 4) * 3, 0, 0, () => i < 3 ? M.box(0.1, 0, 0, 0.24, 0.07, 0.115, 'y') : M.box(0.55, -0.52, 0.45, 0.24, 0.07, 0.115, 'y')); },
  cart(M, p) { M.kind('main'); M.mat('wood', 0.95); M.box(0, 0.68, 0, 1.25, 0.07, 2.1); M.kind('detail'); M.mat('woodDark', 1.1, 'grain'); for (const s of [-1, 1]) { M.box(s * 0.56, 0.58, 0.35, 0.08, 0.1, 2.9); M.box(s * 0.6, 0.75, 0, 0.04, 0.16, 2.1); } M.box(0, 0.6, 1.72, 1.2, 0.07, 0.07); M.box(0, 0, -0.85, 0.08, 0.6, 0.08); M.bar([-0.72, 0.42, 0], [0.72, 0.42, 0], 0.03, 6); spoked(M, 0.72, 0.42, 0, 0.42, 0x3a2f26, 6, 0.06); spoked(M, -0.72, 0.42, 0, 0.42, 0x3a2f26, 6, 0.06); const v = rnd(p); if (v > 0.45) { sack(M, -0.25, 0.75, -0.4, 0.8, 0.28, 0.55, 0.2); sack(M, 0.2, 0.75, 0.3, 0.8, 0.28, 0.55, 1.3, 0xa99468); sack(M, 0, 1.0, -0.1, 0.75, 0.26, 0.5, 0.7, 0xbca77c); } else { M.mat('bamboo', 1); for (const [x, z] of [[-0.25, -0.5], [0.28, 0], [-0.2, 0.5]]) { M.lathe(x, 0.75, z, [[0.2, 0], [0.3, 0.2], [0.28, 0.2]], 9); heap(M, x, 0.93, z, 0.27, 0.16, GOODS[(z * 2 + 3) | 0]); M.mat('bamboo', 1); } } },
  rickshaw(M, p) {
    const c = CLOTHS[(rnd(p) * 3) | 0], c2 = CLOTHS[2 + ((rnd(p, 2) * 2) | 0)];
    M.lit([0, 1.2, 0]);
    spoked(M, 0.44, 0.35, -0.62, 0.35); spoked(M, -0.44, 0.35, -0.62, 0.35); spoked(M, 0, 0.35, 1.02, 0.35);
    M.paint(0x2b2f33, 0.45, 'metal', 0.4); M.bar([-0.46, 0.35, -0.62], [0.46, 0.35, -0.62], 0.02, 5); M.bar([0, 0.42, -0.5], [0, 0.5, 0.45], 0.022, 5); M.bar([0, 0.5, 0.45], [0, 0.95, 0.3], 0.018, 5); M.bar([0, 0.5, 0.45], [0, 0.9, 0.82], 0.02, 5); M.bar([0, 0.9, 0.35], [0, 0.95, 0.84], 0.018, 5); M.bar([0, 0.35, 1.02], [0, 1.08, 0.78], 0.02, 5); M.bar([-0.26, 1.1, 0.72], [0.26, 1.1, 0.72], 0.016, 5); M.paint(0x3a2620); M.box(0, 0.95, 0.28, 0.16, 0.06, 0.26);
    M.lit(null);
    M.paint(c, 0.55); M.box(0, 0.62, -0.62, 0.84, 0.1, 0.6); M.box(0, 0.42, -0.24, 0.8, 0.05, 0.34); M.paint(c2, 0.6); M.box(0, 0.72, -0.6, 0.78, 0.1, 0.5); M.sub(0, 0.78, -0.9, 0, -0.2, 0, () => M.box(0, 0, 0, 0.8, 0.5, 0.07)); M.paint(c, 0.55); for (const s of [-1, 1]) M.box(s * 0.43, 0.5, -0.62, 0.04, 0.42, 0.6);
    // folding hood
    const n = 5, P = (i: number, x: number): V => { const a = -0.35 + (i / n) * 1.75; return [x, 1.0 + Math.cos(a) * 0.72, -0.78 + Math.sin(a) * 0.78]; };
    for (let i = 0; i < n; i++) { M.paint(i % 2 ? c2 : c, 0.7, 'cloth'); M.quad(P(i + 1, -0.46), P(i + 1, 0.46), P(i, 0.46), P(i, -0.46), { both: true }); for (const s of [-0.46, 0.46]) M.tri([s, 1.0, -0.78], P(i, s), P(i + 1, s), true); }
  },
  stall(M, p) {
    const [w, h, g] = p.a!, hw = w / 2;
    M.mat('bamboo', 0.9, 'grain'); for (const x of [-1, 1]) { M.bar([x * (hw - 0.05), 0, 1], [x * (hw - 0.05), h + 0.05, 1], 0.035, 5); M.bar([x * (hw - 0.05), 0, -1], [x * (hw - 0.05), h + 0.42, -1], 0.035, 5); }
    M.kind('main');
    const m = p.m!, zs = [1.45, 0.2, -1.25], ys = [h - 0.12, h + 0.14, h + 0.46], n = Math.round(w / 0.5);
    for (let i = 0; i < n; i++) { const x0 = -hw - 0.15 + (i * (w + 0.3)) / n, x1 = x0 + (w + 0.3) / n; if (i % 2) M.mat('plasterWhite', 0.95, 'cloth'); else M.mat(m, p.tint ?? 1); for (let q = 0; q < 2; q++) M.quad([x0, ys[q], zs[q]], [x1, ys[q], zs[q]], [x1, ys[q + 1], zs[q + 1]], [x0, ys[q + 1], zs[q + 1]], { both: true }); M.quad([x0, ys[0] - 0.22, zs[0] + 0.02], [x1, ys[0] - 0.22, zs[0] + 0.02], [x1, ys[0], zs[0]], [x0, ys[0], zs[0]], { both: true }); }
    M.mat('wood', 0.9); M.box(0, 0, 0.45, w - 0.2, 0.8, 0.8, 'y'); M.mat('woodDark', 1.15, 'grain'); M.box(0, 0.8, 0.45, w - 0.1, 0.05, 0.9);
    M.kind('detail');
    const cols = [[0xd4502f, 0xe3a83a, 0x7f9a3c], [0x6f8f3e, 0xc9bf6a, 0xb8432f], [0xe2b13e, 0xe08a35, 0xcfd08a], [0x2f6ea1, 0xb8432f, 0xe8dfcc], [0x9fb0b8, 0x8fa3ad, 0xb9c4c8], [0xa3522f, 0xd9b45a, 0x6b3f28]][g % 6];
    if (g % 6 === 3) { for (let i = 0; i < 9; i++) { M.paint(CLOTHS[(i * 3 + g) % 8], 0.95, 'cloth'); M.box(-hw + 0.35 + (i % 5) * ((w - 0.7) / 4), 0.85 + (i > 4 ? 0.14 : 0), 0.4 + (i > 4 ? -0.1 : 0.05), 0.42, 0.13, 0.55, 'y'); } }
    else if (M.far) for (let i = 0; i < 4; i++) { M.paint(cols[i % 3], 0.8, 'plaster'); M.box(-hw + 0.4 + (i * (w - 0.8)) / 3, 0.85, 0.4, 0.46, 0.22, 0.6, 'y'); }
    else for (let i = 0; i < 4; i++) { const x = -hw + 0.4 + (i * (w - 0.8)) / 3; M.mat('bamboo', 0.95); M.lathe(x, 0.85, 0.5, [[0.2, 0], [0.27, 0.13], [0.25, 0.13]], 8); heap(M, x, 0.94, 0.5, 0.25, 0.2, cols[i % 3]); heap(M, x + 0.1, 0.85, 0.16, 0.17, 0.16, cols[(i + 1) % 3]); }
    M.lit([0, h, 0]); M.paint(0x1d1b19); M.bar([0, h + 0.1, 0.3], [0, h - 0.25, 0.3], 0.007, 3); M.paint(0xffd694, 0.5, 'plain', 0, 1); M.lathe(0, h - 0.36, 0.3, [[0, 0], [0.05, 0.04], [0.02, 0.12]], 6);
  },
  bags(M, p) {
    const [len, h] = p.a!, bw = 0.62, bh = 0.2, rows = Math.max(1, Math.round(h / bh)), hex = [0xb8a67c, 0xad9b71, 0xc2b088, 0xa6946b];
    M.kind('main'); let q = 0;
    if (M.far) { for (let r = 0; r < rows; r += 2) { M.paint(hex[(r / 2) % 4], 0.98, 'burlap'); M.box(0, r * bh, 0, len - (r ? 0.3 : 0), Math.min(2, rows - r) * bh, 0.6 - r * 0.045, 'y'); } return; }
    for (let r = 0; r < rows; r++) { const n = Math.floor(len / bw) - (r % 2), dep = 0.62 - r * 0.045; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * bw; sack(M, x, r * bh, (rnd(p, q) - 0.5) * 0.05, bw * 1.04, bh * 1.14, dep, (rnd(p, q + 5) - 0.5) * 0.12, hex[q++ % 4]); } }
  },
  // ---------------------------------------------------------------- GLB props
  crate: glb('crate'), boxes: glb('boxes'), barrel: glb('barrel', (p) => (rnd(p) > 0.5 ? 'barrel' : 'barrelBlue')), pickup: glb('pickup', (p) => (p.t === 'white' ? 'pickupWhite' : 'pickup')), truck: glb('truck'), sports: glb('sports'), wreck: glb('wreck'),
  dumpster: glb('dumpster'), pipes: glb('pipes'), tyres: glb('tyres'), sofa: glb('sofa'), pallet: glb('pallet'), cone: glb('cone'), planks: glb('planks'), papers: glb('papers'),
};
export const PIECES: Record<string, Piece> = { ...PIECES1, ...PIECES2, ...PIECES3, ...PIECES4 };
export { CLOTHS, GOODS, TAU, archivolt, heap, plant, spandrel, spoked };
export type { Layer };
