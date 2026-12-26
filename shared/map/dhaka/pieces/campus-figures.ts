/** Sculpture for the campus: simplified people with real poses, the Raju and Aparajeyo Bangla groups, the two magpie-robins. */
import type { Mesher, V } from '../../structures/mesh';
import type { Piece } from '../../structures/pieces';

const TAU = Math.PI * 2;
/** Small faces of a sculpture must survive in the distant version, or the figure gets holes. */
export const keep = (M: Mesher, on: boolean) => { (M as unknown as { force: boolean }).force = on; };
export interface Ring { p: V; rx: number; rz: number }
const ring = (y: number, rx: number, rz: number, x = 0, z = 0): Ring => ({ p: [x, y, z], rx, rz });
/** Skin over level ellipses, bottom to top, smooth round the axis. */
export function loft(M: Mesher, R: Ring[], n = 8, fold = 0) {
  if (M.far) n = Math.min(n, 5); keep(M, true);
  const P = (r: Ring, i: number): V => { const a = (i / n) * TAU, f = 1 + (i % 2 ? -fold : fold); return [r.p[0] + Math.sin(a) * r.rx * f, r.p[1], r.p[2] + Math.cos(a) * r.rz * f]; };
  const N = (r: Ring, i: number, s: number): V => { const a = (i / n) * TAU, x = Math.sin(a) / Math.max(0.02, r.rx), z = Math.cos(a) / Math.max(0.02, r.rz), l = Math.hypot(x, z) || 1; return [x / l, s, z / l]; };
  for (let j = 0; j < R.length - 1; j++) {
    const a = R[j], b = R[j + 1], dy = b.p[1] - a.p[1], s = Math.max(-2, Math.min(2, ((a.rx + a.rz - b.rx - b.rz) / 2) / (Math.abs(dy) + 0.01)));
    for (let i = 0; i < n; i++) M.quad(P(a, i), P(a, i + 1), P(b, i + 1), P(b, i), { n: fold ? undefined : [N(a, i, s), N(a, i + 1, s), N(b, i + 1, s), N(b, i, s)] });
  }
  keep(M, false);
}
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Tapered limb between two points. */
export function limb(M: Mesher, a: V, b: V, ra: number, rb: number, n = 6) {
  if (M.far) n = 4; keep(M, true);
  const d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), e = unit(cross(d, Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), f = cross(d, e);
  const N = (i: number): V => { const q = (i / n) * TAU, c = Math.cos(q), s = Math.sin(q); return [e[0] * c + f[0] * s, e[1] * c + f[1] * s, e[2] * c + f[2] * s]; }, P = (t: V, r: number, i: number): V => { const v = N(i); return [t[0] + v[0] * r, t[1] + v[1] * r, t[2] + v[2] * r]; };
  for (let i = 0; i < n; i++) M.quad(P(a, ra, i), P(a, ra, i + 1), P(b, rb, i + 1), P(b, rb, i), { n: [N(i), N(i + 1), N(i + 1), N(i)] });
  keep(M, false);
}
/** Rounded joint, fist or knob. */
const ball = (M: Mesher, p: V, r: number, ry = r) => { if (!M.far) loft(M, [ring(p[1] - ry, 0.004, 0.004, p[0], p[2]), ring(p[1] - ry * 0.55, r * 0.84, r * 0.84, p[0], p[2]), ring(p[1] + ry * 0.45, r * 0.9, r * 0.9, p[0], p[2]), ring(p[1] + ry, 0.004, 0.004, p[0], p[2])], 6); };
const mid = (a: V, b: V, t: number, o: V = [0, 0, 0]): V => [a[0] + (b[0] - a[0]) * t + o[0], a[1] + (b[1] - a[1]) * t + o[1], a[2] + (b[2] - a[2]) * t + o[2]];

export interface Pose {
  x: number; z: number; yaw: number;
  /** Feet on the ground, [x, z] left and right (left is +X when the figure faces +Z). */
  feet?: [number, number][];
  elbows: V[]; hands: V[];
  /** Turn and lift of the head. */
  head?: [number, number];
  dress?: 'trousers' | 'sari' | 'lungi'; bare?: boolean;
}
/** One standing person 1.75 m tall in the current paint, facing local +Z. */
export function person(M: Mesher, o: Pose) {
  M.sub(o.x, 0, o.z, o.yaw, 0, 0, () => {
    const feet = o.feet ?? [[0.13, 0.02], [-0.13, -0.02]], w = o.dress === 'sari' ? 0.92 : 1;
    if (o.dress === 'sari') {
      loft(M, [ring(0, 0.27, 0.25), ring(0.3, 0.22, 0.2), ring(0.62, 0.195, 0.165), ring(0.88, 0.175, 0.135), ring(1.02, 0.135, 0.1)], 12, M.far ? 0 : 0.045);
      if (!M.far) { // end of the cloth over the left shoulder, hanging behind
        const s: V[] = [[-0.17, 0.95, 0.09], [0.02, 1.16, 0.135], [0.17, 1.44, 0.07], [0.19, 1.4, -0.1], [0.16, 0.95, -0.17], [0.18, 0.5, -0.24]];
        keep(M, true); for (let i = 0; i < 5; i++) { const a = s[i], b = s[i + 1]; M.quad([a[0] - 0.08, a[1] - 0.05, a[2] + 0.012], [a[0] + 0.07, a[1] + 0.02, a[2] + 0.012], [b[0] + 0.08, b[1] + 0.02, b[2] + (i > 2 ? -0.02 : 0.012)], [b[0] - 0.08, b[1] - 0.05, b[2] + (i > 2 ? -0.02 : 0.012)], { both: true }); } keep(M, false);
      }
    } else for (const s of [0, 1]) {
      const q = s ? -1 : 1, h: V = [q * 0.09, 0.93, 0], f: V = [feet[s][0], 0.08, feet[s][1]], kn = mid(h, f, 0.48, [q * 0.015, 0, 0.055]), lu = o.dress === 'lungi';
      limb(M, h, kn, 0.108, lu ? 0.1 : 0.08); if (!lu) ball(M, kn, 0.084); limb(M, kn, f, lu ? 0.07 : 0.08, lu ? 0.045 : 0.074);
      M.sub(f[0], 0, f[2], q * 0.18, 0, 0, () => loft(M, [ring(0, 0.052, 0.125, 0, 0.045), ring(0.05, 0.05, 0.11, 0, 0.035), ring(0.11, 0.04, 0.05, 0, -0.01)], 6));
    }
    if (o.dress === 'lungi') loft(M, [ring(0.42, 0.21, 0.17), ring(0.7, 0.2, 0.155), ring(0.98, 0.155, 0.115)], 10, M.far ? 0 : 0.05);
    loft(M, [ring(0.84, 0.155, 0.12), ring(0.96, 0.155 * w, 0.115), ring(1.08, 0.135 * w, 0.1), ring(1.25, 0.18 * w, 0.125, 0, 0.01), ring(1.38, 0.2 * w, 0.115), ring(1.46, 0.12, 0.085), ring(1.5, 0.058, 0.058), ring(1.57, 0.052, 0.054, 0, 0.012)], 8);
    for (const s of [0, 1]) { const q = s ? -1 : 1, sh: V = [q * 0.205 * w, 1.4, 0]; ball(M, [sh[0], sh[1] - 0.005, sh[2]], 0.078, 0.07); limb(M, sh, o.elbows[s], o.bare ? 0.066 : 0.072, 0.052); ball(M, o.elbows[s], 0.055); limb(M, o.elbows[s], o.hands[s], o.bare ? 0.052 : 0.056, 0.034); ball(M, o.hands[s], 0.046, 0.055); }
    const [hy, hp] = o.head ?? [0, 0];
    M.sub(0, 1.555, 0.012, hy, -hp, 0, () => {
      loft(M, [ring(-0.02, 0.045, 0.05), ring(0.03, 0.066, 0.075, 0, 0.012), ring(0.09, 0.08, 0.097, 0, 0.008), ring(0.155, 0.081, 0.102), ring(0.205, 0.062, 0.08), ring(0.235, 0.001, 0.001)], 8);
      if (M.far) return;
      keep(M, true); M.tri([-0.018, 0.075, 0.1], [0.018, 0.075, 0.1], [0, 0.085, 0.128]); M.tri([0.018, 0.075, 0.1], [0, 0.135, 0.105], [0, 0.085, 0.128]); M.tri([0, 0.135, 0.105], [-0.018, 0.075, 0.1], [0, 0.085, 0.128]); keep(M, false);
      if (o.dress === 'sari') loft(M, [ring(0.0, 0.05, 0.06, 0, -0.075), ring(0.07, 0.075, 0.07, 0, -0.09), ring(0.14, 0.05, 0.05, 0, -0.1), ring(0.17, 0.001, 0.001, 0, -0.1)], 6);
      else loft(M, [ring(0.1, 0.088, 0.096, 0, -0.018), ring(0.17, 0.09, 0.108, 0, -0.008), ring(0.225, 0.068, 0.086), ring(0.25, 0.001, 0.001)], 8);
    });
  });
}
/** Rifle along local +Z, muzzle at the +Z end, grip near the origin. */
export function rifle(M: Mesher, p: V, ry: number, rx: number) {
  M.sub(p[0], p[1], p[2], ry, rx, 0, () => { limb(M, [0, 0, -0.1], [0, 0.03, 0.75], 0.026, 0.016, 5); M.box(0, -0.05, -0.02, 0.05, 0.09, 0.42); M.sub(0, -0.02, -0.2, 0, 0.18, 0, () => M.box(0, -0.06, -0.14, 0.045, 0.12, 0.34)); });
}
/** Smooth curved blade through pts, w wide along side, thin; stripe paints a white band down both faces. */
function blade(M: Mesher, pts: V[], w: number[], side: V, stripe: number, black: number, white: number) {
  const S = (i: number, u: number, o = 0): V => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), n = unit(cross(side, t)); return [pts[i][0] + side[0] * w[i] * u + n[0] * o, pts[i][1] + side[1] * w[i] * u + n[1] * o, pts[i][2] + side[2] * w[i] * u + n[2] * o]; };
  keep(M, true);
  for (let i = 0; i < pts.length - 1; i++) {
    const th = 0.11;
    M.paint(black, 0.42); for (const [u0, u1, o0, o1] of [[-1, 0, 0, th], [0, 1, th, 0]] as const) { M.quad(S(i, u0, o0), S(i, u1, o1), S(i + 1, u1, o1), S(i + 1, u0, o0)); M.quad(S(i, u1, -o1), S(i, u0, -o0), S(i + 1, u0, -o0), S(i + 1, u1, -o1)); }
    if (!stripe || i < 1) continue;
    M.paint(white, 0.5); const a = -0.42, b = 0.42 * stripe, e = 0.155, q = i === pts.length - 2 ? 0.15 : 1; M.quad(S(i, a, e), S(i, b, e), S(i + 1, b * q, e), S(i + 1, a * q, e)); M.quad(S(i, b, -e), S(i, a, -e), S(i + 1, a * q, -e), S(i + 1, b * q, -e));
  }
  keep(M, false);
}
/** Oriental magpie-robin with wings and tail thrown up, facing +Z, standing height about 4.6 m. */
function doyel(M: Mesher) {
  const B = 0x15191c, W = 0xe6e4db;
  M.sub(0, 0.95, 0, 0, -0.62, 0, () => { // body, chest forward
    M.paint(B, 0.42); M.sub(0, 0, 0, 0, Math.PI / 2, 0, () => loft(M, [ring(-1.5, 0.1, 0.1), ring(-1.0, 0.42, 0.36), ring(-0.3, 0.62, 0.56), ring(0.45, 0.6, 0.6), ring(0.95, 0.42, 0.45), ring(1.2, 0.3, 0.33)], 10));
    M.paint(W, 0.5); M.sub(0, -0.13, 0.05, 0, Math.PI / 2, 0, () => loft(M, [ring(-1.3, 0.05, 0.05), ring(-0.8, 0.36, 0.33), ring(-0.1, 0.56, 0.55), ring(0.4, 0.5, 0.54), ring(0.75, 0.05, 0.05)], 10));
  });
  M.paint(B, 0.42); M.sub(0, 1.98, 1.12, 0, -0.12, 0, () => { loft(M, [ring(-0.42, 0.25, 0.26, 0, -0.1), ring(-0.2, 0.36, 0.38), ring(0.08, 0.38, 0.42, 0, 0.04), ring(0.3, 0.26, 0.3), ring(0.42, 0.01, 0.01)], 10); limb(M, [0, 0, 0.32], [0, 0.06, 0.95], 0.13, 0.015, 6); if (!M.far) { M.paint(W, 0.4); for (const s of [-1, 1]) M.box(s * 0.35, 0.05, 0.2, 0.05, 0.12, 0.12); } });
  // tail: straight back, then sweeping up
  blade(M, [[0, 0.62, -0.75], [0, 0.95, -1.6], [0, 1.85, -2.2], [0, 3.0, -2.5], [0, 4.4, -2.6]], [0.34, 0.42, 0.46, 0.36, 0.06], [1, 0, 0], 1, B, W);
  for (const s of [-1, 1]) blade(M, [[s * 0.35, 1.2, 0.3], [s * 1.15, 1.6, 0.1], [s * 1.8, 2.5, -0.15], [s * 2.05, 3.6, -0.4], [s * 2.1, 5.1, -0.7]], [0.5, 0.62, 0.62, 0.42, 0.05], unit([0, 0.12, s]), 1, B, W);
}

export const FIGURE_PIECES: Record<string, Piece> = {
  /** Eight young people, arms linked, heads up, in a closed ring. Natural size: scale the placement. */
  'campus-raju'(M) {
    M.kind('main');
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU, sari = i === 1 || i === 5, r = 0.6, wide = i === 0 || i === 3 || i === 6;
      M.lit([Math.sin(a) * 1.3, 1.2, Math.cos(a) * 1.3]); M.paint([0xc9b48c, 0xc2ac85, 0xcdb992][i % 3], 0.95, 'concrete');
      person(M, { x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: a + (i % 3 - 1) * 0.12, dress: sari ? 'sari' : 'trousers', feet: wide ? [[0.24, 0.16], [-0.2, -0.06]] : [[0.14, 0.05], [-0.13, 0.1]],
        elbows: [[0.31, 1.13, -0.02], [-0.31, 1.13, -0.02]], hands: [[0.27, 0.98 + (i % 2) * 0.07, 0.2], [-0.27, 0.98 + ((i + 1) % 2) * 0.07, 0.2]], head: [(i % 3 - 1) * 0.45, 0.42] });
    }
  },
  /** Low wide plinth of rough stone tiles with marble plaques. a: bottom radius, top radius, height */
  'campus-rajubase'(M, p) {
    const [r, q, h] = p.a!; M.kind('main'); M.paint(0x9a8c74, 0.95, 'tile'); M.lathe(0, 0, 0, [[r, 0], [r * 0.96, h * 0.12], [q, h * 0.96], [q * 0.94, h], [0, h]], 12, false, Math.PI / 12);
    const sl = Math.atan2(r * 0.96 - q, h * 0.84);
    M.kind('detail'); for (const a of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]) M.sub(0, 0, 0, a, 0, 0, () => M.sub(0, h * 0.55, (r * 0.96 + q) / 2 * 0.985, 0, -sl, 0, () => { M.mat('plasterWhite', 1.05); M.box(0, -h * 0.26, 0.03, 0.95, h * 0.52, 0.09, 'z'); if (p.t) M.sign('~' + p.t, 0, -h * 0.1, 0.08, 0.86, 0.2); }));
  },
  /** Woman with a first-aid box, bare-chested fighter with a rifle on his shoulder, young man with a rifle in his hands. */
  'campus-aparajeyo'(M) {
    M.kind('main'); const c = () => M.paint(0xc9c6bb, 0.95, 'concrete');
    M.lit([0, 1.3, 1]); c();
    person(M, { x: -0.52, z: 0, yaw: -0.12, dress: 'sari', elbows: [[0.27, 1.12, 0.03], [-0.29, 1.12, -0.02]], hands: [[0.22, 0.86, 0.12], [-0.27, 0.9, 0.12]], head: [0.1, 0.08] });
    M.box(-0.83, 0.72, 0.08, 0.13, 0.22, 0.3); limb(M, [-0.78, 0.94, 0.08], [-0.38, 1.46, 0.03], 0.018, 0.018, 4);
    M.lit([0.1, 1.4, 1.1]); c();
    person(M, { x: 0, z: 0.1, yaw: 0, dress: 'lungi', bare: true, feet: [[0.17, 0.16], [-0.12, -0.05]], elbows: [[0.34, 1.12, 0.05], [-0.35, 1.2, 0.1]], hands: [[0.26, 0.86, 0.16], [-0.24, 1.42, 0.16]], head: [0.12, 0.12] });
    M.sub(-0.25, 1.42, 0.08, 0, -Math.PI / 2 + 0.12, 0, () => rifle(M, [0, 0, -0.25], 0, 0));
    M.lit([0.6, 1.3, 1]); c();
    person(M, { x: 0.52, z: 0.02, yaw: 0.2, feet: [[0.16, 0.1], [-0.13, -0.05]], elbows: [[0.33, 1.14, 0.02], [-0.27, 1.13, 0.06]], hands: [[0.34, 1.12, 0.28], [-0.06, 0.98, 0.25]], head: [0.35, 0.05] });
    rifle(M, [0.55, 1.0, 0.3], Math.PI / 2 - 0.25, -0.28);
  },
  /** Flat-topped plinth with ribbed, sloping sides. a: width, depth, height */
  'campus-ribbase'(M, p) {
    const [w, d, h] = p.a!, c = 0.8, s = 0.62; M.kind('main'); M.paint(0xc4c1b6, 0.95, 'concrete');
    const R = (k: number, y: number): V[] => { const X = (w / 2) * k, Z = (d / 2) * k, e = c * k; return [[-X + e, y, Z], [X - e, y, Z], [X, y, Z - e], [X, y, -Z + e], [X - e, y, -Z], [-X + e, y, -Z], [-X, y, -Z + e], [-X, y, Z - e]]; }, a = R(1, 0), b = R(1, 0.16), q = R(s, h);
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; M.quad(a[i], a[j], b[j], b[i]); M.quad(b[i], b[j], q[j], q[i]); M.tri([0, h, 0], q[i], q[j]); }
    if (M.far) return; M.kind('detail'); M.paint(0xa9a69a, 0.95, 'concrete');
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, L = Math.hypot(b[j][0] - b[i][0], b[j][2] - b[i][2]), n = Math.max(2, Math.round(L / 0.3)); for (let g = 0; g < n; g++) { const t = (g + 0.5) / n, u: V = mid(b[i], b[j], t), v: V = mid(q[i], q[j], t); M.bar(u, v, 0.035, 3); } }
  },
  /** Doyel Chattar: two magpie-robins back to back on a white drum with portholes. a: drum radius, drum height */
  'campus-doyel'(M, p) {
    const [r, h] = p.a!; M.kind('main'); M.lit([0, h + 3, 2.5]);
    M.paint(0xe9e7de, 0.7, 'plaster'); M.lathe(0, 0, 0, [[r * 0.8, 0], [r * 0.8, h * 0.4], [r, h * 0.62], [r, h * 0.92], [r * 0.9, h], [0, h]], 20);
    M.kind('detail'); M.paint(0x20262a, 0.5); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; M.sub(Math.sin(a) * r * 1.0, h * 0.77, Math.cos(a) * r, a, 0, 0, () => M.box(0, -0.07, 0, 0.14, 0.14, 0.03, 'zyY')); } M.kind('main');
    M.sub(-0.75, h - 0.1, 0.35, -1.15, 0, 0, () => doyel(M)); M.sub(0.75, h - 0.1, -0.35, Math.PI - 1.15, 0, 0, () => doyel(M));
  },
  /** One standing robed figure (Swami Vivekananda by the pond), arms folded. Natural size. */
  'campus-swami'(M) {
    M.kind('main'); M.lit([0, 1.2, 1]); M.paint(0x6e5334, 0.55, 'plain', 0.25);
    loft(M, [ring(0, 0.25, 0.2), ring(0.4, 0.23, 0.18), ring(0.9, 0.2, 0.15), ring(1.1, 0.17, 0.12)], 10, 0.03);
    person(M, { x: 0, z: 0, yaw: 0, elbows: [[0.31, 1.13, 0.08], [-0.31, 1.13, 0.08]], hands: [[-0.1, 1.2, 0.2], [0.1, 1.15, 0.22]], head: [0, 0.05] });
    loft(M, [ring(1.7, 0.1, 0.115), ring(1.76, 0.115, 0.13), ring(1.83, 0.09, 0.1), ring(1.88, 0.001, 0.001)], 8);
  },
};
