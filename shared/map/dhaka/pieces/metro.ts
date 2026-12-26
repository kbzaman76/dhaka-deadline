import type { Mesher, V } from '../../structures/mesh';
import { rnd, type Piece } from '../../structures/pieces';
import { BED, CAR_PITCH, CROSS_0, CROSS_1, DECK_HALF, PLAT_HALF, RISE, TRACK, metroAt, trackU } from '../train-path';

/** Extra props for the metro files (same rules as structures/pieces.ts). Prefix every name with 'metro-'. */
const GREEN = 0x23704f, GREEN_LIT = 0x2f8460, CREAM = 0xe6dfcc, SKY = 0x86b4c0, STEEL = 0xb9c0c1, DARK = 0x23282a, RED = 0xb23a34, YELLOW = 0xe3b23a, GREY = 0xc3c1b8;
const steel = (M: Mesher, hex = STEEL, r = 0.38) => M.paint(hex, r, 'plain', 0.12);
/** Chord ends along the line between two places, short enough that the chord stays within 8 cm of the curve. Colliders use the same chords. */
export function chords(s0: number, s1: number): number[] {
  const o = [s0]; let s = s0;
  while (s < s1 - 0.01) {
    let L = 14;
    for (let q = 0; q < 6; q++) { const a = metroAt(s), b = metroAt(Math.min(s1, s + L)), turn = Math.abs(Math.asin(Math.max(-1, Math.min(1, a.tx * b.tz - a.tz * b.tx)))); if ((L * turn) / 8 < 0.08) break; L *= 0.72; }
    s = s1 - s < L * 1.35 ? s1 : s + L; o.push(s);
  }
  return o;
}
/** Girder outline, clockwise seen along the line: under side, right web and wing, parapet, bed, left parapet, left wing. */
const GIRDER: [number, number][] = [[-1.5, -2.3], [1.5, -2.3], [1.72, -2.08], [2.02, -0.98], [2.45, -0.64], [DECK_HALF, -0.36], [DECK_HALF, 1.12], [BED, 1.12], [BED, 0], [-BED, 0], [-BED, 1.12], [-DECK_HALF, 1.12], [-DECK_HALF, -0.36], [-2.45, -0.64], [-2.02, -0.98], [-1.72, -2.08], [-1.5, -2.3]];
/** Rounded tube frame: straight legs and a quarter bend at each top corner. */
function hoop(M: Mesher, w: number, y0: number, y1: number, r: number, t: number, z = 0) {
  const n = M.far ? 1 : 4, pts: V[] = [[-w, y0, z], [-w, y1 - r, z]];
  for (let i = 1; i <= n; i++) { const a = (i / n) * (Math.PI / 2); pts.push([-w + r - Math.cos(a) * r, y1 - r + Math.sin(a) * r, z]); }
  for (let i = 0; i <= n; i++) { const a = (i / n) * (Math.PI / 2); pts.push([w - r + Math.sin(a) * r, y1 - r + Math.cos(a) * r, z]); }
  pts.push([w, y0, z]);
  for (let i = 0; i + 1 < pts.length; i++) M.bar(pts[i], pts[i + 1], t, M.far ? 3 : 6);
}
/** Text on a coloured board, both sides if asked (signs are only taken from the plain pass, so call it before any 'if (M.far) return'). Origin at the middle of the bottom edge. */
function board(M: Mesher, x: number, y: number, z: number, w: number, h: number, text: string, hex = GREEN, both = false, th = 0.08, ink = 'f6f4ec', glow = 0) {
  M.paint(hex, 0.5, 'plain', 0, glow); M.box(x, y, z, w, h, th);
  const s = `{x,${ink}}${text}`; M.sign(s, x, y + h * 0.04, z + th / 2 + 0.012, w * 0.96, h * 0.92);
  if (both) M.sub(x, 0, z, Math.PI, 0, 0, () => M.sign(s, 0, y + h * 0.04, th / 2 + 0.012, w * 0.96, h * 0.92));
}
/** Round badge in the colours of the flag: the line's own mark is not copied. */
function badge(M: Mesher, x: number, y: number, z: number, r: number, glow = 0) {
  const disc = (R: number, zz: number, hex: number) => { M.paint(hex, 0.5, 'plain', 0, glow); const n = M.far ? 8 : 16; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2; M.tri([x, y, zz], [x + Math.cos(a) * R, y + Math.sin(a) * R, zz], [x + Math.cos(b) * R, y + Math.sin(b) * R, zz]); } };
  M.lit([x, y, z + 0.7]); disc(r, z, GREEN); disc(r * 0.62, z + 0.012, RED); M.lit(null);
}

/** One flight in local space climbing along +Z from the origin. kind 0 stairs, 1 escalator. Draws treads on the slope the collider has. */
function flight(M: Mesher, x: number, w: number, run: number, rise: number, kind: number, z0 = 0, y0 = 0) {
  const h = w / 2;
  if (M.far) { M.paint(kind ? 0x7c8283 : 0xaaa79c, 0.8, 'concrete'); M.quad([x - h, y0, z0], [x + h, y0, z0], [x + h, y0 + rise, z0 + run], [x - h, y0 + rise, z0 + run]); M.quad([x + h, y0, z0], [x - h, y0, z0], [x - h, y0 + rise, z0 + run], [x + h, y0 + rise, z0 + run]); return; }
  const n = Math.round(rise / (kind ? 0.21 : 0.178)), dz = run / n, dy = rise / n;
  for (let i = 0; i < n; i++) {
    const z = z0 + i * dz, y = y0 + (i + 0.5) * dy, yp = i ? y - dy : y0;
    if (kind) M.paint(i % 2 ? 0x6b7173 : 0x5b6163, 0.5, 'plain', 0.12); else M.mat('concrete', 1.12);
    M.quad([x + h, yp, z], [x - h, yp, z], [x - h, y, z], [x + h, y, z]);
    M.quad([x - h, y, z + dz], [x + h, y, z + dz], [x + h, y, z], [x - h, y, z]);
    { M.paint(kind ? YELLOW : 0x6a6962, 0.7); const e = kind ? 0.025 : 0.045; M.quad([x - h, y + 0.004, z + e], [x + h, y + 0.004, z + e], [x + h, y + 0.004, z], [x - h, y + 0.004, z]); }
  }
}
/** Sloping balustrade: panel between two heights above the slope, with a rail on top. */
function guard(M: Mesher, x: number, run: number, rise: number, z0: number, y0: number, t: number, lo: number, hi: number) {
  const P = (z: number, y: number, s: number): V => [x + (s * t) / 2, y0 + (z / run) * rise + y, z0 + z];
  M.quad(P(run, lo, 1), P(0, lo, 1), P(0, hi, 1), P(run, hi, 1)); M.quad(P(0, lo, -1), P(run, lo, -1), P(run, hi, -1), P(0, hi, -1));
  M.quad(P(0, hi, -1), P(run, hi, -1), P(run, hi, 1), P(0, hi, 1)); M.quad(P(0, lo, 1), P(0, lo, -1), P(0, hi, -1), P(0, hi, 1)); M.quad(P(run, lo, -1), P(run, lo, 1), P(run, hi, 1), P(run, hi, -1));
}
/** Closed side under a flight, down to y0. */
function cheek(M: Mesher, x: number, run: number, rise: number, z0: number, y0: number, s: number, down = 0) {
  const a: V = [x, y0 - down, z0], b: V = [x, y0 - down, z0 + run], c: V = [x, y0 + rise, z0 + run], d: V = [x, y0 + 0.02, z0];
  if (s > 0) M.quad(b, a, d, c); else M.quad(a, b, c, d);
}

/** Bills on the columns [ground, ink, text]: invented goods and public notices, nothing political. */
const BILLS: [string, string, string][] = [['f0c23c', '5a1f14', 'রং চা\n১০ টাকা'], ['1f5f86', 'f8f3df', 'শীতল পানি\nPani'], ['b03a30', 'fff1cf', 'ঢাকা বিস্কুট\nমচমচে'], ['e9e4d2', '1d5a43', 'লাইনে দাঁড়ান\nPlease queue'], ['2f6b45', 'f6f0d8', 'গাছ লাগান\nপরিবেশ বাঁচান'], ['efe7d0', '8e2a20', 'ধূমপান নিষেধ\nNo smoking']];
const SHOPS = ['চা ও বিস্কুট\nTea and biscuits', 'মোবাইল রিচার্জ\nMobile recharge', 'বই ও পত্রিকা\nBooks and papers', 'ফলের দোকান\nFruit'];
export const METRO_PIECES: Record<string, Piece> = {
  /** Viaduct from s0 to s1. a = [s0, s1, flags]: 1 / 2 noise barrier left / right, 4 mast at s0, 8 crossover rails, 16 no parapet, 32 plain (outside the map), 64 only rails and wires (between platforms). Origin on the bed at s0, unturned. */
  'metro-span'(M, p) {
    const [s0, s1, fl] = p.a!, plain = !!(fl & 32), cs = plain ? [s0, s1] : chords(s0, s1), n = cs.length, at = cs.map((s) => metroAt(s));
    const P = (j: number, u: number, y: number): V => [at[j].x - at[j].tz * u - p.x, y, at[j].z + at[j].tx * u - p.z];
    M.kind('main');
    if (!(fl & 64)) for (let j = 0; j + 1 < n; j++) {
      for (let i = 0; i + 1 < GIRDER.length; i++) {
        if (fl & 16 && (i === 6 || i === 7 || i === 9 || i === 10 || i === 8)) continue;
        const [u0, y0] = GIRDER[i], [u1, y1] = GIRDER[i + 1];
        M.mat('concrete', i === 0 ? 1.0 : i === 5 || i === 11 ? 1.16 : i === 8 ? 0.82 : 1.1);
        const top = fl & 16 ? 0 : 1e9;
        M.quad(P(j, u0, Math.min(y0, top)), P(j + 1, u0, Math.min(y0, top)), P(j + 1, u1, Math.min(y1, top)), P(j, u1, Math.min(y1, top)));
      }
    }
    // both ends, so nobody looks into a hollow girder
    if (!(fl & 64)) for (const e of [0, n - 1]) { M.mat('concrete', 0.8); const q = (u0: number, y0: number, u1: number, y1: number, u2: number, y2: number, u3: number, y3: number) => { const v = [P(e, u0, y0), P(e, u1, y1), P(e, u2, y2), P(e, u3, y3)]; if (e) M.quad(v[1], v[0], v[3], v[2]); else M.quad(v[0], v[1], v[2], v[3]); }; q(-1.6, -2.3, 1.6, -2.3, 2, -0.95, -2, -0.95); q(-2, -0.95, 2, -0.95, DECK_HALF, 0, -DECK_HALF, 0); }
    if (plain) return;
    // rails on their long concrete plinths
    const strip = (u0: number, u1: number, y: number, j: number, w0 = u0, w1 = u1) => M.quad(P(j, u1, y), P(j + 1, w1, y), P(j + 1, w0, y), P(j, u0, y));
    const line = (uAt: (s: number) => number) => {
      for (let j = 0; j + 1 < n; j++) for (const g of [-0.62, 0.62]) {
        const a = uAt(cs[j]) + g, b = uAt(cs[j + 1]) + g;
        M.paint(0xb3a68f, 0.95, 'concrete'); strip(a - 0.24, a + 0.24, 0.12, j, b - 0.24, b + 0.24);
        if (M.far) { M.paint(0x4f4640, 0.7); strip(a - 0.06, a + 0.06, 0.2, j, b - 0.06, b + 0.06); continue; }
        for (const e of [-0.24, 0.24]) { const A = P(j, a + e, 0), B = P(j + 1, b + e, 0), C = P(j + 1, b + e, 0.12), D = P(j, a + e, 0.12); if (e > 0) M.quad(A, B, C, D); else M.quad(B, A, D, C); }
        M.paint(0x6d4a36, 0.8, 'rust'); for (const e of [-0.035, 0.035]) { const A = P(j, a + e, 0.12), B = P(j + 1, b + e, 0.12), C = P(j + 1, b + e, 0.26), D = P(j, a + e, 0.26); if (e > 0) M.quad(A, B, C, D); else M.quad(B, A, D, C); }
        steel(M, 0xd3d5d2, 0.25); strip(a - 0.035, a + 0.035, 0.26, j, b - 0.035, b + 0.035);
      }
    };
    line(() => -TRACK); line(() => TRACK);
    if (fl & 8) line((s) => trackU(Math.min(CROSS_1, Math.max(CROSS_0, s)), -1));
    // noise barriers: pale panels between posts
    for (const sd of [-1, 1]) if (fl & (sd < 0 ? 1 : 2)) for (let j = 0; j + 1 < n; j++) {
      const u = sd * 3.38; M.paint(0x9fb7bd, 0.35, 'plain', 0.1);
      const q = (a: V, b: V, c: V, d: V) => M.quad(a, b, c, d, { both: true }); q(P(j, u, 1.1), P(j + 1, u, 1.1), P(j + 1, u, 2.5), P(j, u, 2.5));
      if (M.far) continue;
      const len = cs[j + 1] - cs[j], k = Math.max(1, Math.round(len / 2.1)); steel(M, 0x7d8a8c, 0.5);
      for (let i = 0; i < k; i++) { const f = i / k, a = P(j, u, 1.05), b = P(j + 1, u, 1.05); M.bar([a[0] + (b[0] - a[0]) * f, 1.05, a[2] + (b[2] - a[2]) * f], [a[0] + (b[0] - a[0]) * f, 2.56, a[2] + (b[2] - a[2]) * f], 0.05, 4); }
      M.bar(P(j, u, 2.52), P(j + 1, u, 2.52), 0.035, 4);
    }
    if (fl & 4) {
      const m = at[0]; M.kind('main'); steel(M, SKY, 0.5);
      M.sub(at[0].x - p.x, 0, at[0].z - p.z, Math.atan2(m.tx, m.tz), 0, 0, () => { // local X now points to the left of the line
        hoop(M, 3.38, 0.9, 6.5, 0.85, 0.095);
        if (!M.far) { for (const s of [-1, 1]) { M.cyl(s * 3.38, 1.1, 0, 0.17, 0.17, 0.07, 8, 3); M.cyl(s * 3.38, 5.4, 0, 0.14, 0.14, 0.06, 8, 3); M.bar([s * TRACK, 6.42, 0], [s * TRACK, 5.55, 0], 0.028, 4); M.bar([s * 3.3, 5.1, 0], [s * 0.75, 4.75, 0], 0.03, 4); M.paint(0x8a4a35, 0.4); M.lathe(s * 3.05, 4.98, 0, [[0.03, 0], [0.075, 0.06], [0.03, 0.12]], 6); steel(M, SKY, 0.5); } }
      });
    }
    if (M.far) return;
    // overhead wires (contact, messenger, droppers) and the drip marks, near only
    M.kind('detail'); M.lit(P(0, 0, 5)); M.paint(0x2b2d2c, 0.8);
    const L = s1 - s0, sag = (s: number) => Math.sin(Math.min(1, Math.max(0, (s - s0) / L)) * Math.PI);
    for (const u of [-TRACK, TRACK]) for (let j = 0; j + 1 < n; j++) { M.bar(P(j, u, 4.7), P(j + 1, u, 4.7), 0.012, 3); M.bar(P(j, u, 5.55 - 0.5 * sag(cs[j])), P(j + 1, u, 5.55 - 0.5 * sag(cs[j + 1])), 0.012, 3); if (j) M.bar(P(j, u, 4.7), P(j, u, 5.55 - 0.5 * sag(cs[j])), 0.007, 3); }
    M.lit(null);
    if (!(fl & 80)) for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { const f = 0.12 + 0.3 * i + rnd(p, i + sd * 3) * 0.2, j = Math.min(n - 2, Math.floor(f * (n - 1))), a = P(j, sd * (DECK_HALF + 0.006), 0), b = P(j + 1, sd * (DECK_HALF + 0.006), 0), g = f * (n - 1) - j, w = 0.05 + rnd(p, i) * 0.12, l = Math.hypot(b[0] - a[0], b[2] - a[2]), ex = (b[0] - a[0]) / l, ez = (b[2] - a[2]) / l, cx = a[0] + (b[0] - a[0]) * g, cz = a[2] + (b[2] - a[2]) * g; M.mat('concrete', 0.72); const A: V = [cx - ex * w, -0.34, cz - ez * w], B: V = [cx + ex * w, -0.34, cz + ez * w], C: V = [cx + ex * w * 0.6, 0.5 + rnd(p, i + 5) * 0.4, cz + ez * w * 0.6], D: V = [cx - ex * w * 0.6, 0.5 + rnd(p, i + 5) * 0.4, cz - ez * w * 0.6]; if (sd > 0) M.quad(A, B, C, D); else M.quad(B, A, D, C); }
  },
  /** Pier. a = [height to the girder, sideways shift of the head, kerb island 0/1]. Local X along the line. */
  'metro-pier'(M, p) {
    const [H, o, isl] = p.a!; M.kind('main');
    const sec: [number, number, number, number][] = M.far ? [[-0.3, 0.65, 0.65, 0], [H - 2.1, 0.65, 0.65, 0.12], [H - 0.75, 0.76, 1.5, 0.9], [H, 0.8, 1.66, 1]] : [[-0.3, 0.65, 0.65, 0], [H - 2.3, 0.65, 0.65, 0.05], [H - 1.7, 0.67, 0.78, 0.25], [H - 1.2, 0.7, 1.08, 0.6], [H - 0.75, 0.76, 1.5, 0.9], [H - 0.55, 0.8, 1.66, 1], [H, 0.8, 1.66, 1]];
    const ring = ([y, a, b, k]: number[]): V[] => { const c = M.far ? 0 : 0.15, z = o * k; return M.far ? [[-a, y, b + z], [a, y, b + z], [a, y, -b + z], [-a, y, -b + z]] : [[-a + c, y, b + z], [a - c, y, b + z], [a, y, b - c + z], [a, y, -b + c + z], [a - c, y, -b + z], [-a + c, y, -b + z], [-a, y, -b + c + z], [-a, y, b - c + z]]; };
    for (let i = 0; i + 1 < sec.length; i++) { const a = ring(sec[i]), b = ring(sec[i + 1]); M.mat('concrete', i ? 1.12 : 1.06); for (let q = 0; q < a.length; q++) { const r = (q + 1) % a.length; M.quad(a[q], a[r], b[r], b[q]); } }
    if (isl) { // kerbed island, painted black and white as in town
      const X = 2, Z = 0.98, h = 0.2; M.mat('concrete', 0.95); M.quad([-X, h, Z], [X, h, Z], [X, h, -Z], [-X, h, -Z]);
      for (let i = 0; i < 8; i++) { const x0 = -X + (i * X) / 4, x1 = x0 + X / 4; M.paint(i % 2 ? 0xe8e4d8 : 0x26282a, 0.8); M.quad([x0, -0.16, Z], [x1, -0.16, Z], [x1, h, Z], [x0, h, Z]); M.quad([x1, -0.16, -Z], [x0, -0.16, -Z], [x0, h, -Z], [x1, h, -Z]); }
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z0 = -Z + (i * Z) / 2, z1 = z0 + Z / 2; M.paint(i % 2 ? 0xe8e4d8 : 0x26282a, 0.8); if (s > 0) M.quad([X, -0.16, z1], [X, -0.16, z0], [X, h, z0], [X, h, z1]); else M.quad([-X, -0.16, z0], [-X, -0.16, z1], [-X, h, z1], [-X, h, z0]); }
    }
    if (M.far) return;
    M.kind('detail'); // grooves in the shaft, dirt at the foot, a drain pipe, old bills
    M.mat('concrete', 0.86); for (const s of [-1, 1]) for (const q of [-0.26, 0, 0.26]) { const x = s * 0.654; if (s > 0) M.quad([x, 0.2, q + 0.045], [x, 0.2, q - 0.045], [x, H - 2.3, q - 0.045], [x, H - 2.3, q + 0.045]); else M.quad([x, 0.2, q - 0.045], [x, 0.2, q + 0.045], [x, H - 2.3, q + 0.045], [x, H - 2.3, q - 0.045]); const z = s * 0.654; if (s > 0) M.quad([q - 0.045, 0.2, z], [q + 0.045, 0.2, z], [q + 0.045, H - 2.3, z], [q - 0.045, H - 2.3, z]); else M.quad([q + 0.045, 0.2, z], [q - 0.045, 0.2, z], [q - 0.045, H - 2.3, z], [q + 0.045, H - 2.3, z]); }
    M.mat('concrete', 0.7); M.box(0, 0.18, 0, 1.33, 0.34 + rnd(p) * 0.2, 1.33, 'yY');
    M.paint(0xa9aba6, 0.6); M.bar([0.45, 0.2, 0.72], [0.45, H - 2.2, 0.72], 0.055, 5);
    for (let i = 0; i < 3; i++) { M.paint([0xd8cfb8, 0xc9b98f, 0xb7c2bd][i], 0.95); const s = i % 2 ? 1 : -1, w = 0.3 + rnd(p, i) * 0.12, y = 1.0 + rnd(p, i + 4) * 0.7, z = (rnd(p, i + 8) - 0.5) * 0.5, x = s * 0.662; if (s > 0) M.quad([x, y, z + w / 2], [x, y, z - w / 2], [x, y + 0.5, z - w / 2], [x, y + 0.5, z + w / 2]); else M.quad([x, y, z - w / 2], [x, y, z + w / 2], [x, y + 0.5, z + w / 2], [x, y + 0.5, z - w / 2]); }
  },
  /** Signal cabinet on the bed. a = [variant] */
  'metro-box'(M, p) {
    const v = p.a?.[0] ?? 0; M.paint(v ? 0x3f76a4 : 0x8f989a, 0.55, 'metal', 0.2); M.box(0, 0.08, 0, 1.3, 1.02, 0.5, 'y'); if (M.far) return;
    M.paint(v ? 0x35658e : 0x7c8587, 0.55, 'metal', 0.2); M.box(0, 1.1, 0, 1.38, 0.06, 0.56); M.mat('concrete', 0.9); M.box(0, 0, 0, 1.36, 0.08, 0.54, 'y');
    M.paint(0x20262a, 0.6); for (const x of [-0.32, 0.32]) { M.box(x, 0.2, 0.255, 0.56, 0.02, 0.01); M.box(x, 0.98, 0.255, 0.56, 0.02, 0.01); M.box(x + 0.2, 0.55, 0.265, 0.03, 0.14, 0.03); } M.paint(YELLOW, 0.6); M.box(-0.32, 0.68, 0.256, 0.16, 0.14, 0.01);
  },
  /** Everything on a station that no body touches: columns and ceiling over the street, pilasters, louvres, end walls. a = [half width, number of columns on the left, then x, z of every column, left side first]. t = name in Bangla \n English. Origin at land level in the middle, X along the line. */
  'metro-shell'(M, p) {
    const w = p.a![0], nl = p.a![1], L = PLAT_HALF, C = RISE.conc, D = RISE.deck, P = RISE.plat, [bn, en] = p.t!.split('\n'); M.kind('main');
    // ---- slim eight-sided columns with a flared head under the edge beam
    const N = M.far ? 6 : 8, ring = (x: number, z: number, y: number, rx: number, rz: number): V[] => Array.from({ length: N }, (_, i) => { const a = ((i + 0.5) / N) * Math.PI * 2; return [x + Math.cos(a) * rx, y, z + Math.sin(a) * rz] as V; });
    for (let i = 2; i + 1 < p.a!.length; i += 2) {
      const x = p.a![i], z = p.a![i + 1], s = (i - 2) / 2 < nl ? -1 : 1, zt = s * (w - 0.3), sec: [number, number, number, number][] = [[-0.3, 0.29, 0.29, z], [4.0, 0.29, 0.29, z], [4.6, 0.42, 0.36, z + (zt - z) * 0.35], [C - 0.98, 0.95, 0.42, zt]];
      for (let q = 0; q + 1 < sec.length; q++) { const A = ring(x, sec[q][3], sec[q][0], sec[q][1], sec[q][2]), B = ring(x, sec[q + 1][3], sec[q + 1][0], sec[q + 1][1], sec[q + 1][2]); M.paint(q ? 0xe0ddd2 : 0xd0ccc0, 0.85, 'concrete'); for (let k = 0; k < N; k++) { const r = (k + 1) % N; M.quad(A[r], A[k], B[k], B[r]); } }
      const band = (y0: number, y1: number, r: number, hex: number) => { const A = ring(x, z, y0, r, r), B = ring(x, z, y1, r, r); M.paint(hex, 0.6); for (let k = 0; k < N; k++) { const q = (k + 1) % N; M.quad(A[q], A[k], B[k], B[q]); } };
      if (M.far) band(-0.1, 0.9, 0.31, GREEN); else for (let q = 0; q < 4; q++) band(0.05 + q * 0.22, 0.27 + q * 0.22, 0.302, q % 2 ? 0x25292a : YELLOW);
      // bills in frames, one to the road and one to the footpath
      for (const e of [-1, 1]) { const k = Math.floor(rnd(p, i * 3 + e) * BILLS.length), [bg, fg, tx] = BILLS[k]; M.sub(x, 0, z, e > 0 ? 0 : Math.PI, 0, 0, () => { M.paint(0x2c3234, 0.5); M.box(0, 1.35, 0.31, 0.54, 0.86, 0.05, 'z'); M.sign('{' + bg + ',' + fg + '}' + tx, 0, 1.38, 0.342, 0.48, 0.8); }); }
    }
    // ---- frame: edge beams, cross beams only on the column lines, slender ribs between them
    for (const s of [-1, 1]) {
      M.paint(0xd6d2c6, 0.85, 'concrete'); M.box(0, C - 1.0, s * (w - 0.24), 2 * L, 0.52, 0.44, 'Y');
      M.mat('concrete', 1.14); M.box(0, P - 0.62, s * (w + 0.02), 2 * L + 0.1, 0.66, 0.22, s > 0 ? 'z' : 'Z'); // edge of the platform floor
      for (let i = 0; i < 9; i++) { M.mat('concrete', 1.1); M.box(-L + 0.4 + (i * (2 * L - 0.8)) / 8, C - 0.5, s * (w + 0.06), 0.5, P - C + 0.5, 0.34, s > 0 ? 'zyY' : 'ZyY'); }
      M.paint(CREAM, 0.6); for (let i = 0; i < (M.far ? 2 : 4); i++) { const y = 11.25 + i * (M.far ? 0.9 : 0.45); if (M.far) M.box(0, y, s * w, 2 * L - 0.2, 0.16, 0.06, 'yYxX'); else M.box(0, y, s * w, 2 * L - 0.2, 0.09, 0.09, 'xX'); }
      for (const e of [-1, 1]) for (let i = 0; i < (M.far ? 3 : 7); i++) M.box(e * 28, C + 0.35 + i * (M.far ? 1.7 : 0.68), s * w, 7.6, M.far ? 0.3 : 0.12, 0.1, 'xX'); // open louvres of the end bays
    }
    for (const x of [-30.4, -15.2, 0, 15.2, 30.4]) { M.paint(0xd6d2c6, 0.85, 'concrete'); M.box(x, C - 1.12, 0, 0.5, 0.64, 2 * w - 0.8, 'YzZ'); }
    for (const e of [-1, 1]) { M.paint(0xd6d2c6, 0.85, 'concrete'); M.box(e * 23.8, C - 0.95, 0, 0.36, 0.46, 2 * w - 0.8, 'YzZ'); for (const s of [-1, 1]) M.box(e * 5, C - 0.78, s * 1.42, 5.2, 0.3, 0.2, 'Y'); }
    for (const e of [-1, 1]) for (const s of [-1, 1]) { // brick end wall beside the girder, bands in it
      M.mat('concrete', 1.1); M.box(e * (L + 0.05), C - 0.5, s * 3.95, 0.3, P - C + 0.4, 0.62, e > 0 ? 'xy' : 'Xy'); M.box(e * (L + 0.05), D - 0.72, s * (w - 1.55), 0.24, 0.5, 2 * w - 2 * 4.2, e > 0 ? 'xzZ' : 'XzZ');
      if (!M.far) { M.mat('brick', 0.62); for (const y of [C + 1.25, C + 2.9]) M.box(e * (L + 0.03), y, 0, 0.06, 0.16, 2 * w - 0.5, e > 0 ? 'xzZ' : 'XzZ'); }
    }
    // ---- names: on both end walls left and right of the pier, and over each carriageway inside
    for (const e of [-1, 1]) M.sub(e * (L + 0.26), 0, 0, (e * Math.PI) / 2, 0, 0, () => { for (const q of [-1, 1]) { const b = q * (w - 2.75), T = q < 0 ? bn : en; M.paint(0xf1f0ea, 0.6); M.box(b, C - 0.84, 0, 5, 1.2, 0.12, 'z'); M.sign('{x,1d3a2f}' + T, b + 0.5, C - 0.8, 0.075, 3.8, 1.1); badge(M, b - 1.88, C - 0.24, 0.09, 0.42); M.paint(GREEN, 0.5); M.box(b, C - 0.9, 0.0, 5, 0.07, 0.14); } });
    for (const x of [-15.2, 15.2]) for (const e of [-1, 1]) M.sub(x + e * 0.27, 0, 0, (e * Math.PI) / 2, 0, 0, () => { for (const q of [-1, 1]) { board(M, q * 3.75, C - 1.42, 0, 4, 0.94, p.t!, 0x2c8a62, false, 0.07, undefined, 0.22); badge(M, q * 3.75 - 1.6, C - 0.95, 0.055, 0.32, 0.3); } });
    if (M.far) { M.paint(0xfff3dc, 0.5, 'plain', 0, 0.7); for (const s of [-1, 1]) M.box(0, C - 0.66, s * 3.3, 44, 0.05, 0.14, 'YxX'); return; }
    M.kind('detail'); // ribs, cable trays with their cables, water pipe, lamps
    M.paint(0xdcd8cd, 0.85, 'concrete'); for (let i = 0; i < 19; i++) { const x = -22.5 + i * 2.5; if (Math.abs(Math.abs(x) - 15.2) < 0.6 || x === 0) continue; for (const s of [-1, 1]) { const z0 = Math.abs(Math.abs(x) - 5) < 2.6 ? 1.5 : 0, z1 = w - 0.46; M.box(x, C - 0.7, (s * (z0 + z1)) / 2, 0.16, 0.2, z1 - z0, 'YzZ'); } }
    for (const z of [-w + 1.15, w - 1.15]) { M.paint(0x8b9294, 0.5, 'plain', 0.1); M.box(0, C - 1.32, z, 2 * L - 1, 0.03, 0.42, 'xX'); for (const q of [-1, 1]) M.box(0, C - 1.29, z + q * 0.2, 2 * L - 1, 0.09, 0.02, 'xXy'); [0x25282a, 0x2f5d8a, 0x25282a, 0xa8432f].forEach((h, i) => { M.paint(h, 0.7); M.box(0, C - 1.29, z - 0.13 + i * 0.09, 2 * L - 1, 0.05, 0.05, 'xXy'); }); M.paint(0x8b9294, 0.5); for (let i = 0; i < 16; i++) { const x = -30 + i * 4; M.bar([x, C - 1.3, z - 0.2], [x, C - 0.6, z - 0.2], 0.014, 3); M.bar([x, C - 1.3, z + 0.2], [x, C - 0.6, z + 0.2], 0.014, 3); } }
    M.paint(0xb5382e, 0.5); M.bar([-L + 1, C - 0.98, 1.36], [L - 1, C - 0.98, 1.36], 0.06, 6); M.paint(0x9aa3a5, 0.5); for (const z of [-1.36, -1.5]) M.bar([-L + 1, C - 0.95, z], [L - 1, C - 0.95, z], 0.04, 6);
    M.lit([0, C - 1.6, 0]); for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const x = -22 + i * 4; if (Math.abs(Math.abs(x) - 15.2) < 1) continue; M.paint(0xe9ebe8, 0.5); M.box(x, C - 0.78, s * 3.3, 1.7, 0.08, 0.24, 'y'); M.paint(0xfff3dc, 0.5, 'plain', 0, 1); M.box(x, C - 0.8, s * 3.3, 1.62, 0.03, 0.17, 'Y'); }
    for (const e of [-1, 1]) for (const s of [-1, 1]) { M.paint(0xfff3dc, 0.5, 'plain', 0, 1); M.box(e * 28, C - 0.6, s * (w - 0.5), 1.6, 0.05, 0.14); } M.lit(null);
  },
  /** Shop box at the back of the footpath, open side local +Z. a = [width, what it sells 0-3] */
  'metro-kiosk'(M, p) {
    const [w, k] = p.a!, d = 1.3, h = 2.45, tx = SHOPS[k % SHOPS.length], hue = [GREEN, 0xb5482f, 0x2f6d94, 0xc08a2a][k % 4]; M.kind('main');
    M.paint(0xe5dfcd, 0.7); M.box(0, 0, -d / 2 + 0.05, w, h, 0.1); for (const s of [-1, 1]) M.box(s * (w / 2 - 0.05), 0, 0, 0.1, h, d, 'z'); for (const s of [-1, 1]) { M.paint(hue, 0.55); M.box(s * (w / 2 + 0.004), 0, 0, 0.02, 0.92, d - 0.02, s > 0 ? 'xyzZ' : 'XyzZ'); const [bg, fg, bill] = BILLS[(k + (s > 0 ? 1 : 3)) % BILLS.length]; M.sub(s * (w / 2 + 0.012), 0, 0, (s * Math.PI) / 2, 0, 0, () => M.sign('{' + bg + ',' + fg + '}' + bill, 0, 1.12, 0, 0.92, 1.1)); } M.paint(hue, 0.55); M.box(0, 0, -d / 2 - 0.004, w - 0.02, 0.92, 0.02, 'yxXZ'); M.box(0, h, 0, w + 0.1, 0.1, d + 0.1); M.box(0, 0, d / 2 - 0.12, w - 0.2, 0.92, 0.24, 'z'); M.mat('concrete', 1.1); M.box(0, 0.92, d / 2 - 0.14, w - 0.12, 0.05, 0.36);
    board(M, 0, h - 0.06, d / 2 + 0.06, w + 0.1, 0.5, tx, hue); // awning
    M.paint(hue, 0.8, 'cloth'); M.quad([-w / 2, h - 0.42, d / 2 + 0.95], [w / 2, h - 0.42, d / 2 + 0.95], [w / 2, h - 0.08, d / 2 + 0.04], [-w / 2, h - 0.08, d / 2 + 0.04], { both: true });
    for (let r = 0; r < 3; r++) { const y = 1.0 + r * 0.46; M.paint(0x8d7a5b, 0.8); M.box(0, y, -d / 2 + 0.24, w - 0.2, 0.03, 0.3); if (M.far) { M.paint([0xd99b3c, 0xb94a38, 0x3f7f9c][r], 0.7); M.box(0, y + 0.03, -d / 2 + 0.24, w - 0.4, 0.26, 0.2, 'yz'); continue; } const n = Math.round((w - 0.3) / 0.17); for (let i = 0; i < n; i++) { const c = [0xd99b3c, 0xb94a38, 0x3f7f9c, 0xe7dfc6, 0x5b8d4c, 0x7a4a78][Math.floor(rnd(p, r * 31 + i) * 6)], q = rnd(p, r * 17 + i + 3); if (q < 0.12) continue; M.paint(c, 0.6); M.box(-w / 2 + 0.24 + i * 0.17, y + 0.03, -d / 2 + 0.24, 0.13, 0.16 + q * 0.18, 0.16, 'yz'); } }
    if (M.far) return; M.kind('detail'); M.lit([0, 2, d / 2 + 0.5]); M.paint(0xfff1d2, 0.5, 'plain', 0, 1); M.box(0, h - 0.1, 0.1, w * 0.6, 0.04, 0.07); M.lit(null);
    for (let i = 0; i < 4; i++) { M.paint([0xcfd8d6, 0xd99b3c, 0xb94a38, 0xe7dfc6][i], 0.35); M.cyl(-w / 2 + 0.35 + i * 0.27, 0.97, d / 2 - 0.12, 0.09, 0.09, 0.2, 8, 3); }
    M.paint(hue, 0.7); for (let i = 0; i < 9; i++) { const x = -w / 2 + ((i + 0.5) * w) / 9, z = d / 2 + 0.952; if (i % 2) M.paint(0xeee6d0, 0.8); else M.paint(hue, 0.8); M.quad([x - w / 18, h - 0.6, z], [x + w / 18, h - 0.6, z], [x + w / 18, h - 0.42, z], [x - w / 18, h - 0.42, z], { both: true }); }
  },
  /** Curved roof of steel tubes with green sheets, open along the crown. a = [half width, eave above the platform, rise] Origin at platform level. */
  'metro-roof'(M, p) {
    const [w, ey, R] = p.a!, L = PLAT_HALF + 0.7, A = w + 0.5, n = M.far ? 5 : 9, t1 = Math.acos(1.9 / A); M.kind('main');
    const at = (t: number, r = 0): [number, number] => [Math.cos(t) * (A - r), ey + Math.sin(t) * (R - r)];
    for (const s of [-1, 1]) {
      const f = (i: number, r = 0): [number, number] => { const q = at((i / n) * t1, r); return [q[0] * s, q[1]]; };
      const nm = (i: number, k: number): V => { const t = (i / n) * t1; return [0, k * Math.sin(t) / R, (k * s * Math.cos(t)) / A]; };
      for (let i = 0; i < n; i++) {
        const [z0, y0] = f(i), [z1, y1] = f(i + 1), nn = [nm(i, 1), nm(i, 1), nm(i + 1, 1), nm(i + 1, 1)], ni = [nm(i, -1), nm(i, -1), nm(i + 1, -1), nm(i + 1, -1)], [w0, v0] = f(i, 0.07), [w1, v1] = f(i + 1, 0.07);
        M.paint(GREEN, 0.5, 'tin', 0.1); if (s > 0) M.quad([-L, y0, z0], [L, y0, z0], [L, y1, z1], [-L, y1, z1], { n: nn }); else M.quad([L, y0, z0], [-L, y0, z0], [-L, y1, z1], [L, y1, z1], { n: nn });
        M.paint(0xe4e6de, 0.6, 'plain'); if (s > 0) M.quad([L, v0, w0], [-L, v0, w0], [-L, v1, w1], [L, v1, w1], { n: ni }); else M.quad([-L, v0, w0], [L, v0, w0], [L, v1, w1], [-L, v1, w1], { n: ni });
        for (const e of [-1, 1]) { // painted edge at both ends, red line under the green
          const q = (r0: number, r1: number, x: number, hex: number) => { M.paint(hex, 0.5); const a = f(i, r0), b = f(i + 1, r0), c = f(i + 1, r1), g = f(i, r1), V4: V[] = [[e * x, a[1], a[0]], [e * x, b[1], b[0]], [e * x, c[1], c[0]], [e * x, g[1], g[0]]]; M.quad(V4[0], V4[1], V4[2], V4[3], { both: true }); };
          q(-0.1, 0.32, L + 0.02, GREEN_LIT); if (!M.far) q(0.32, 0.42, L + 0.015, RED);
        }
      }
      M.paint(GREEN, 0.5); const [ez, eyy] = f(0), [cz, cy] = f(n); M.box(0, eyy - 0.3, ez, 2 * L, 0.34, 0.2); M.box(0, cy - 0.2, cz, 2 * L, 0.26, 0.12);
    }
    M.paint(CREAM, 0.55); // ribs: posts on the wall, two tubes with lacing between them
    for (let i = 0; i < 9; i++) {
      const x = -PLAT_HALF + 0.4 + (i * (2 * PLAT_HALF - 0.8)) / 8, k = M.far ? 6 : 14, arc = (r: number, q: number): V => { const t = (q / k) * Math.PI, c = at(t, r); return [x, c[1], c[0]]; };
      for (const s of [-1, 1]) M.bar([x, 0.9, s * (w - 0.08)], [x, ey + 0.1, s * (A - 0.2)], 0.1, 6);
      for (let q = 0; q < k; q++) { M.bar(arc(0.22, q), arc(0.22, q + 1), 0.075, 5); if (!M.far) { M.bar(arc(0.8, q), arc(0.8, q + 1), 0.05, 4); M.bar(q % 2 ? arc(0.22, q) : arc(0.8, q), q % 2 ? arc(0.8, q + 1) : arc(0.22, q + 1), 0.03, 3); } }
    }
    if (M.far) return;
    M.kind('detail'); for (const t of [0.32, 0.62, 0.95]) for (const s of [-1, 1]) { const [z, y] = at(t, 0.14); M.box(0, y - 0.06, s * z, 2 * L - 0.3, 0.09, 0.09, 'xX'); }
    M.lit([0, 3, w - 2]); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const x = -PLAT_HALF + 4.35 + (i * (2 * PLAT_HALF - 0.8)) / 8, [z, y] = at(0.5, 0.85); M.paint(0xfff1d2, 0.5, 'plain', 0, 0.85); M.box(x, y - 0.1, s * z, 1.5, 0.06, 0.14); }
  },
  /** Platform edge with half-height screen doors, one door per train door. a = [length each way] Local +Z toward the platform, origin at platform level on the middle line of the doors. */
  'metro-doors'(M, p) {
    const L = p.a![0], n = 16, w = CAR_PITCH / 4, H = 1.5; M.kind('main');
    M.mat('concrete', 1.02); M.box(0, -(RISE.plat - RISE.deck) - 0.62, 0, 2 * L, RISE.plat - RISE.deck + 0.6, 0.26, 'xXY');
    M.paint(YELLOW, 0.8); M.quad([-L, 0.014, 0.98], [L, 0.014, 0.98], [L, 0.014, 0.66], [-L, 0.014, 0.66]);
    if (M.far) { steel(M); M.box(0, 0, 0, 2 * L, H, 0.2, 'xXy'); M.paint(0x3f4c50, 0.3); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * w; for (const s of [-1, 1]) { const z = s * 0.105, a: V = [x - 0.85, 0.25, z], b: V = [x + 0.85, 0.25, z], c: V = [x + 0.85, 1.25, z], d: V = [x - 0.85, 1.25, z]; if (s > 0) M.quad(a, b, c, d); else M.quad(b, a, d, c); } } return; }
    for (let i = 0; i <= n; i++) { // cabinets between the doors
      const x = (i - n / 2) * w, end = i === 0 || i === n, ww = end ? 1.0 : w - 1.9, cx = end ? x + (i ? -1 : 1) * 0.5 + (i ? 0.45 : -0.45) : x;
      steel(M); M.box(cx, 0, 0, ww, H - 0.1, 0.22, 'yY'); M.paint(0xe4e8e6, 0.35); M.box(cx, H - 0.1, 0, ww + 0.04, 0.1, 0.27); steel(M, 0x8d9597, 0.5); M.box(cx, 0.02, 0.112, ww, 0.12, 0.01, 'z'); M.paint(i % 2 ? RED : GREEN, 0.5); M.box(cx + ww * 0.3, 1.16, 0.113, 0.17, 0.12, 0.008, 'z');
    }
    if (L > (n * w) / 2 + 0.2) for (const s of [-1, 1]) { steel(M); const a = (n * w) / 2 + 0.05; M.box(s * (a + (L - a) / 2), 0, 0, L - a, H, 0.2, 'y'); }
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const x = (i - (n - 1) / 2) * w + s * 0.475; steel(M, 0xa9b2b3, 0.4); M.box(x, 0.02, 0, 0.93, 0.34, 0.07); M.box(x, 1.3, 0, 0.93, 0.1, 0.07); for (const e of [-1, 1]) M.box(x + e * 0.435, 0.36, 0, 0.06, 0.94, 0.07, 'yY'); M.mat('glass', 1); M.box(x, 0.36, 0, 0.82, 0.94, 0.025, 'yYxX'); }
  },
  /** Flights with cladding. a = [run, rise, width, kind (0 stair, 1 escalator, 2 both side by side), depth of the closed side below the foot, landing length or 0, sides to close: 1 left, 2 right, 3 both, length of the closed foot (0 = closed all the way)] Climbs along +Z from the origin; with a landing there are two equal flights. */
  'metro-stair'(M, p) {
    const [run, rise, w, kind, down, land, close, solid = 0] = p.a!; M.kind('main');
    const lanes: [number, number, number][] = kind === 2 ? [[-w / 2 + (w - 1.2) / 2, w - 1.2, 0], [w / 2 - 0.6, 1.1, 1]] : [[0, w - (kind ? 0.24 : 0), kind]];
    const F = land ? [[0, 0], [run / 2 + land, rise / 2]] : [[0, 0]], fr = land ? run / 2 : run, fh = land ? rise / 2 : rise;
    for (const [z0, y0] of F) {
      for (const [x, lw, k] of lanes) flight(M, x, lw, fr, fh, k, z0, y0);
      for (const s of [-1, 1]) if (close & (s < 0 ? 1 : 2)) { M.paint(0xd8d2c0, 0.85, 'plain'); cheek(M, (s * w) / 2, solid || fr, solid ? (solid * fh) / fr : fh, z0, y0, s, down + y0); }
      for (const [x, , k] of lanes) if (k) for (const s of [-1, 1]) { M.paint(0x99a2a3, 0.35, 'plain', 0.3); guard(M, x + s * 0.57, fr, fh, z0, y0, 0.12, 0, 0.86); M.paint(0x1c1e1f, 0.7); if (!M.far) guard(M, x + s * 0.57, fr, fh, z0, y0, 0.09, 0.86, 0.95); }
    }
    if (land) { M.mat('concrete', 1.1); M.quad([-w / 2, rise / 2, fr + land], [w / 2, rise / 2, fr + land], [w / 2, rise / 2, fr], [-w / 2, rise / 2, fr]); for (const s of [-1, 1]) if (close & (s < 0 ? 1 : 2)) { M.paint(0xd8d2c0, 0.85, 'plain'); const x = (s * w) / 2, a: V = [x, -down, fr], b: V = [x, -down, fr + land], c: V = [x, rise / 2, fr + land], d: V = [x, rise / 2, fr]; if (s > 0) M.quad(b, a, d, c); else M.quad(a, b, c, d); } }
    if (solid) { // sloping slab over the open part, wall under its lower end
      const h = w / 2, k = rise / run, y1 = solid * k, th = 0.36, z1 = solid, z2 = run; M.paint(0xe2ded1, 0.85, 'plain'); M.quad([-h, y1 - th, z1], [h, y1 - th, z1], [h, rise - th, z2], [-h, rise - th, z2]);
      M.paint(0xcdc7b6, 0.85, 'plain'); M.quad([-h, -down, z1], [h, -down, z1], [h, y1, z1], [-h, y1, z1]); M.paint(GREEN_LIT, 0.6); M.quad([h, y1 - th, z1], [h, rise - th, z2], [h, rise + 0.02, z2], [h, y1 + 0.02, z1], { both: true }); M.quad([-h, rise - th, z2], [-h, y1 - th, z1], [-h, y1 + 0.02, z1], [-h, rise + 0.02, z2], { both: true });
    } else { M.paint(0xcdc7b6, 0.85, 'plain'); const z = run + land; M.quad([-w / 2, -down, z], [w / 2, -down, z], [w / 2, rise, z], [-w / 2, rise, z]); }
    if (M.far) return;
    M.kind('detail'); steel(M); for (const [z0, y0] of F) for (const [x, lw, k] of lanes) if (!k) for (const s of [-1, 1]) { const X = x + s * (lw / 2 - 0.07); M.bar([X, y0 + 0.92, z0], [X, y0 + fh + 0.92, z0 + fr], 0.026, 6); const q = Math.round(fr / 1.5); for (let i = 0; i <= q; i++) M.bar([X, y0 + (i * fh) / q, z0 + (i * fr) / q], [X, y0 + (i * fh) / q + 0.92, z0 + (i * fr) / q], 0.018, 4); }
  },
  /** Balustrade along a flight. a = [run, rise, thickness, height, length in brick (rest steel; 0 = all brick)] */
  'metro-guard'(M, p) {
    const [R, H, t, h, brick = 0] = p.a!, run = brick || R, rise = (run * H) / R; M.kind('main'); M.mat('brick', 0.86); guard(M, 0, run, rise, 0, 0, t, -0.25, h - 0.08); M.mat('concrete', 1.15); guard(M, 0, run, rise, 0, 0, t + 0.06, h - 0.08, h);
    if (!brick) return; steel(M, 0xc9ceca, 0.4); const k = H / R; for (const y of M.far ? [h - 0.05] : [0.12, 0.42, 0.7, h - 0.05]) M.bar([0, rise + y, run], [0, H + y, R], y > 0.8 ? 0.035 : 0.016, M.far ? 3 : 5); const n = Math.round((R - run) / 1.3); for (let i = 1; i <= n; i++) { const z = run + ((R - run) * i) / n; M.bar([0, z * k, z], [0, z * k + h - 0.05, z], 0.025, 4); }
  },
  /** Green barrel canopy over a street stair. a = [run, rise, width, level part at the top, side to the station (-1/1)] Climbs along +Z. */
  'metro-canopy'(M, p) {
    const [run, rise, w, top, q] = p.a!, z0 = -0.7, H = 2.75, n = M.far ? 4 : 8, W = w / 2 + 0.22, R = 0.62; M.kind('main');
    const sl = rise / run, Y = (z: number) => H + Math.max(0, Math.min(run, z)) * sl, cuts = [z0, 0, run, run + top], arc = (i: number, r = 0): [number, number] => { const a = (i / n) * Math.PI; return [Math.cos(a) * (W - r), Math.sin(a) * (R - r)]; };
    for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) {
      const [x0, a] = arc(i), [x1, b] = arc(i + 1), A = cuts[c], B = cuts[c + 1], a0 = Y(A), b0 = Y(B); M.paint(GREEN, 0.5, 'tin', 0.1);
      M.quad([x0, b0 + a, B], [x0, a0 + a, A], [x1, a0 + b, A], [x1, b0 + b, B]); M.paint(0xd7dbd0, 0.6, 'tin'); M.quad([x0, a0 + a - 0.05, A], [x0, b0 + a - 0.05, B], [x1, b0 + b - 0.05, B], [x1, a0 + b - 0.05, A]);
    }
    M.paint(GREEN_LIT, 0.5); for (let i = 0; i < n; i++) { const [x0, a] = arc(i, -0.05), [x1, b] = arc(i + 1, -0.05), [x2, c] = arc(i + 1, 0.2), [x3, d] = arc(i, 0.2); for (const z of [z0 - 0.01, run + top + 0.01]) M.quad([x0, Y(z) + a, z], [x1, Y(z) + b, z], [x2, Y(z) + c, z], [x3, Y(z) + d, z], { both: true }); }
    M.paint(0xc9ccc4, 0.5); const posts = Math.round((run + top) / 2.6); // tubes on the open side; on the station side the roof hangs on the wall
    for (let i = 0; i <= posts; i++) { const z = -0.45 + (i * (run + top + 0.3)) / posts, g = Math.max(0, Math.min(run, z)) * sl; M.bar([-q * (W - 0.06), g, z], [-q * (W - 0.06), Y(z) + 0.05, z], 0.055, 5); if (!M.far) for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI, b = ((k + 1) / 6) * Math.PI; M.bar([Math.cos(a) * (W - 0.05), Y(z) + Math.sin(a) * (R - 0.06), z], [Math.cos(b) * (W - 0.05), Y(z) + Math.sin(b) * (R - 0.06), z], 0.03, 4); } }
    M.bar([q * (W - 0.06), 0, -0.45], [q * (W - 0.06), H + 0.05, -0.45], 0.055, 5);
    M.sub(0, 0, z0 - 0.1, Math.PI, 0, 0, () => { board(M, 0.2, H - 0.42, 0, w - 0.1, 0.62, p.t!); badge(M, -w / 2 + 0.02, H - 0.1, 0.06, 0.28); });
    M.sub(q * (W + 0.02), 0, 0.75, (q * Math.PI) / 2, 0, 0, () => { board(M, 0, H - 0.2, 0, 2.5, 0.62, 'মেট্রো প্রবেশপথ\nMetro entrance', YELLOW, false, 0.08, '1d2422'); });
    if (M.far) return;
    M.kind('detail');
    M.lit([0, 2, 0]); M.paint(0xfff1d2, 0.5, 'plain', 0, 0.85); for (let i = 0; i < 4; i++) { const z = (i + 0.5) * (run / 4); M.sub(0, Y(z) + R - 0.14, z, 0, -Math.atan(sl), 0, () => M.box(0, 0, 0, 0.12, 0.05, 1.1)); }
  },
  /** Lift shaft. a = [height, floor of the upper stop, width, depth]; doors face local +Z below and above. */
  'metro-lift'(M, p) {
    const [H, up, w, d] = p.a!; M.kind('main'); const z = d / 2;
    M.paint(0xe8e1cd, 0.7, 'plain'); M.box(0, -0.2, 0, w, H + 0.2, d); M.paint(GREEN, 0.5); M.box(0, H, 0, w + 0.24, 0.2, d + 0.24); M.mat('concrete', 1.05); M.box(0, up - 0.3, 0, w + 0.06, 0.24, d + 0.06, 'yY');
    if (H > 5) { for (const s of [-1, 1]) { M.paint(0x32474c, 0.2, 'plain', 0.1); M.box(s * (w / 2 + 0.005), 2.75, 0, 0.03, up - 3.4, 0.62, s > 0 ? 'xyY' : 'XyY'); M.box(s * (w / 2 + 0.005), up + 0.35, 0, 0.03, H - up - 0.9, 0.62, s > 0 ? 'xyY' : 'XyY'); if (!M.far) { M.paint(0xc9ceca, 0.4); for (const y of [2.75, 3.9, 5.05, 6.75, 7.9]) M.box(s * (w / 2 + 0.02), y, 0, 0.03, 0.06, 0.7); } } M.paint(GREEN, 0.5); M.box(0, 0, 0, w + 0.02, 0.5, d + 0.02, 'yYZ'); M.sub(0, 0, -d / 2 - 0.02, Math.PI, 0, 0, () => M.sign('{x,1d3a2f}মেট্রোরেল\nMetro Rail', 0, 1.5, 0, w * 0.9, 0.7)); }
    for (const y of up > 0.5 ? [0, up] : [0]) { steel(M, 0xa9b1b2); M.box(0, y, z, 1.28, 2.22, 0.08, 'zy'); if (H - y > 2.9) board(M, 0, y + 2.3, z + 0.03, 1.1, 0.32, 'লিফট  Lift'); if (M.far) continue; steel(M, 0xccd2d2, 0.28); for (const s of [-1, 1]) M.box(s * 0.265, y + 0.03, z + 0.045, 0.51, 2.05, 0.02, 'z'); M.paint(DARK, 0.6); M.box(0.88 - 0.12, y + 1.05, z + 0.02, 0.12, 0.26, 0.03, 'z'); }
  },
  /** Fare gates. a = [number of posts] X across the walking direction. */
  'metro-gates'(M, p) {
    const n = p.a![0], w = 0.86; M.kind('main');
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * w; M.paint(0xd6dad8, 0.4, 'plain', 0.2); M.box(x, 0, 0, 0.24, 0.98, 1.5, 'y'); if (M.far) continue; M.paint(DARK, 0.4); M.box(x, 0.98, 0, 0.2, 0.03, 1.46, 'y'); M.lit([x, 1.4, 0]); M.paint(i % 2 ? 0x4bb37a : 0xd9534a, 0.5, 'plain', 0, 0.7); for (const s of [-1, 1]) M.box(x, 0.72, s * 0.755, 0.14, 0.14, 0.015); M.lit(null); if (i + 1 < n) { M.paint(RED, 0.5); for (const s of [-1, 1]) M.box(x + w / 2 + s * 0.17, 0.32, 0, 0.27, 0.5, 0.03); } }
  },
  /** Row of ticket machines facing local +Z. a = [count] */
  'metro-tickets'(M, p) {
    const n = p.a![0]; M.kind('main'); M.paint(0xe2e4df, 0.5); M.box(0, 0, 0, n * 1.0, 1.95, 0.62, 'y'); M.paint(GREEN, 0.5); M.box(0, 1.95, 0.04, n * 1.0 + 0.06, 0.34, 0.72);
    M.sign('{x,f6f4ec}টিকিট  Tickets', 0, 1.97, 0.41, Math.min(3, n), 0.3); if (M.far) return;
    for (let i = 0; i < n; i++) { const x = i - (n - 1) / 2; M.paint(0x2a2f33, 0.4); M.box(x, 1.02, 0.31, 0.62, 0.52, 0.03, 'z'); M.lit([x, 1.3, 1]); M.paint(0x8fc4d8, 0.4, 'plain', 0, 0.35); M.box(x, 1.07, 0.33, 0.54, 0.42, 0.012, 'z'); M.lit(null); M.paint(0x3a4044, 0.5); M.box(x + 0.22, 0.76, 0.31, 0.2, 0.12, 0.05, 'z'); M.box(x - 0.18, 0.42, 0.31, 0.34, 0.16, 0.03, 'z'); M.paint(0x9aa09d, 0.5); M.box(x + 0.5, 0.02, 0.312, 0.02, 1.9, 0.01, 'z'); }
  },
  /** Steel seats. a = [seats] */
  'metro-bench'(M, p) {
    const n = p.a![0]; if (M.far) return; steel(M); M.box(0, 0.3, 0, n * 0.56, 0.05, 0.08); for (const s of [-1, 1]) { M.box(s * (n * 0.2), 0, 0, 0.06, 0.32, 0.3, 'y'); M.box(s * (n * 0.2), 0, 0, 0.08, 0.03, 0.5); }
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.56; M.paint(i % 2 ? 0x9fa8a9 : 0xb3bbbb, 0.35, 'plain', 0.35); M.box(x, 0.4, 0.02, 0.5, 0.045, 0.44); M.sub(x, 0.44, -0.2, 0, -0.18, 0, () => M.box(0, 0, 0, 0.5, 0.42, 0.04)); }
  },
  /** Board hanging from two rods, read from both sides. a = [width, height, rod length] */
  'metro-hang'(M, p) { const [w, h, r] = p.a!; M.paint(0x8f9690, 0.5); for (const s of [-1, 1]) M.bar([s * w * 0.36, h, 0], [s * w * 0.36, h + r, 0], 0.025, 4); const led = p.m === 'glass'; board(M, 0, 0, 0, w, h, p.t!, led ? 0x15191a : GREEN, true, 0.1, led ? 'ffb347' : undefined); },
  /** Board on a wall, +Z out. a = [width, height] */
  'metro-sign'(M, p) { const [w, h] = p.a!; board(M, 0, 0, 0, w, h, p.t!, p.m === 'paintRed' ? RED : GREEN); },
  /** Map of the line on a wall panel, +Z out. a = [width, height, which station is here 0-3] */
  'metro-map'(M, p) {
    const [w, h, here] = p.a!; M.paint(0x2a2f31, 0.5); M.box(0, 0, 0, w, h, 0.07); M.paint(0xeeece3, 0.7); M.box(0, 0.06, 0.03, w - 0.12, h - 0.12, 0.02, 'z'); M.paint(GREEN, 0.5); M.box(0, h - 0.34, 0.036, w - 0.12, 0.28, 0.02, 'z'); M.sign('{x,f6f4ec}এমআরটি লাইন ৬   MRT Line 6', 0, h - 0.33, 0.052, w * 0.8, 0.26); if (M.far) return;
    M.paint(GREEN, 0.5); const y = h * 0.46, X = (i: number) => -w / 2 + 0.2 + (i * (w - 0.4)) / 15; M.box(0, y - 0.025, 0.042, w - 0.4, 0.05, 0.012, 'z');
    for (let i = 0; i < 16; i++) { const me = i === 12 + here; M.paint(me ? RED : 0xf6f5ef, 0.5); M.box(X(i), y - (me ? 0.08 : 0.045), 0.05, me ? 0.16 : 0.09, me ? 0.16 : 0.09, 0.012, 'z'); M.paint(0x6d706c, 0.8); const l = 0.16 + rnd(p, i) * 0.18; M.sub(X(i), y + 0.12, 0.05, 0, 0, 0.9, () => M.box(l / 2, 0, 0, l, 0.035, 0.004, 'zxXyY')); }
    M.paint(0x8b8f8a, 0.8); for (let r = 0; r < 4; r++) for (const s of [-1, 1]) M.box(s * w * 0.22, 0.14 + r * 0.07, 0.044, w * (0.26 + rnd(p, r + s * 5) * 0.1), 0.022, 0.004, 'zxXyY');
  },
  /** Advertising light box on a wall, invented goods. a = [width, height, colour] */
  'metro-ad'(M, p) { const [w, h, c] = p.a!; M.paint(0x32383a, 0.5); M.box(0, 0, 0, w, h, 0.09); M.sign(`{x,${['fff4d2', '5d2015', 'fff0cf'][c % 3]}}${p.t}`, -w * 0.17, h * 0.3, 0.062, w * 0.5, h * 0.36); if (M.far) { M.paint([0x3c7fa6, 0xd9a441, 0xb5533f][c % 3], 0.6); M.box(0, 0.08, 0.05, w - 0.16, h - 0.16, 0.01, 'z'); return; } M.paint([0x3c7fa6, 0xd9a441, 0xb5533f][c % 3], 0.6, 'plain', 0, 0.12); M.box(0, 0.08, 0.045, w - 0.16, h - 0.16, 0.012, 'z'); M.paint([0xf1e2b8, 0x7a3323, 0xf0d9a4][c % 3], 0.7); M.sub(w * 0.24, h * 0.42, 0.055, 0, 0, 0, () => { for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, b = ((i + 1) / 12) * Math.PI * 2, r = h * 0.24; M.tri([0, 0, 0], [Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(b) * r, Math.sin(b) * r, 0]); } }); },
  /** Round help desk with a screen canopy. */
  'metro-desk'(M, p) { void p; M.kind('main'); M.paint(0xe9e4d4, 0.6); M.cyl(0, 0, 0, 0.95, 0.95, 1.0, 14, 0); M.paint(GREEN, 0.5); M.cyl(0, 1.0, 0, 1.05, 1.05, 0.08, 14, 3); M.cyl(0, 0.12, 0, 0.97, 0.97, 0.2, 14, 0); M.kind('detail'); steel(M); M.bar([0, 1.08, 0], [0, 2.3, 0], 0.05, 6); for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) M.sub(0, 0, 0, a, 0, 0, () => { M.paint(0x15191a, 0.5); M.box(0, 1.75, 0.2, 0.8, 0.46, 0.05); M.sign('{x,f6f4ec}তথ্য\nInformation', 0, 1.78, 0.24, 0.76, 0.4); }); },
  /** Strip lamps under a ceiling. a = [length, drop, then x, z of each] */
  'metro-lamps'(M, p) { const [l, d, ...at] = p.a!; if (M.far) return; for (let i = 0; i < at.length; i += 2) M.sub(at[i], 0, at[i + 1], 0, 0, 0, () => { M.paint(0x9aa09c, 0.5); for (const s of [-1, 1]) M.bar([s * l * 0.4, -d, 0], [s * l * 0.4, 0, 0], 0.012, 3); M.box(0, -d, 0, l, 0.07, 0.2); M.lit([0, -d - 0.6, 0]); M.paint(0xfff3d8, 0.5, 'plain', 0, 0.95); M.box(0, -d - 0.03, 0, l - 0.06, 0.03, 0.15, 'Y'); M.lit(null); }); },
};
