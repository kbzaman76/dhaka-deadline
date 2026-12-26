/** Everything on wheels that stands still: local buses, double-deckers, cars, pickups, covered three-wheelers, rickshaws, vans, motorbikes, bicycles. */
import type { Mesher, V } from '../../structures/mesh';
import { sack, type Piece } from '../../structures/pieces';
import { across, brolly, CHROME, cycle, disc, flat, FRUIT, IRON, keep, load, loft, mound, noise, PACK, pick, RUBBER, scrapes, side, sideSign, slant, TARPS, TAU, tyre } from './street-lib';

/** Rear, front, band, roof. */
const LIVERY: readonly (readonly [number, number, number, number])[] = [
  [0x3f6b4c, 0xbf9c45, 0x96443a, 0xa39d8c], [0x964a3f, 0xbdb8aa, 0x4a6685, 0xaaa699], [0x466c88, 0x84a2ad, 0xbdb9ad, 0x98a09f], [0x6d3a40, 0xbfb08b, 0xb58a42, 0xa09a86],
  [0x3f7470, 0xbbb8ac, 0xb0683f, 0xa5a498], [0xb06d40, 0xbcb6a6, 0x47705a, 0xa19c8d], [0x5e5678, 0xa4a9aa, 0xbf9c45, 0x999b9a], [0x55805c, 0x4d7a56, 0xc2baa2, 0x9b9d8f],
];
export const BUS = [{ w: 2.12, l: 6.8, h: 2.72 }, { w: 2.3, l: 8.4, h: 2.95 }] as const;
export const DECKER = { w: 2.36, l: 8.4, h: 4.15 } as const;

/** One side of a bus below the windows: slanted columns, dented along the middle. */
function flank(M: Mesher, s: number, X: number, z0: number, z1: number, y0: number, y1: number, cut: number, A: number, B: number, C: number, seed: number, gap: [number, number] | null, both: boolean) {
  const n = M.far ? 2 : 8, lean = 0.55, ym = (y0 + y1) / 2 - 0.06, at = (i: number, y: number) => { if (i <= 0) return z0; if (i >= n) return z1; const c = M.far ? cut : z0 + ((z1 - z0) * i) / n; return c - ((y - ym) / (y1 - y0)) * lean; };
  const dent = (i: number) => (M.far || i <= 0 || i >= n ? 0 : noise(seed + s, i) ** 2 * 0.05), k = M.far ? 1 : Math.round(((cut - z0) / (z1 - z0)) * n);
  if (gap) { // an open door: plain panels in front of and behind it
    for (const [a, b] of [[z0, gap[0]], [gap[1], z1]]) if (b - a > 0.05) { M.paint(a < cut ? A : B, 0.55, 'metal', 0.05); side(M, s, X, a, b, y0, y1, both); } return;
  }
  for (let i = 0; i < n; i++) for (const [lo, hi] of [[y0, ym], [ym, y1]] as const) {
    M.paint(i < k ? A : B, 0.5, 'metal', 0.05); const dl = lo === ym ? 1 : 0, P = (q: number, y: number, d: number): V => [s * (X - dent(q) * d), y, at(q, y)];
    const a = P(i, lo, dl), b = P(i + 1, lo, dl), c = P(i + 1, hi, 1 - dl), d = P(i, hi, 1 - dl); if (s > 0) M.quad(b, a, d, c, { both }); else M.quad(a, b, c, d, { both });
  }
  // the swinging band and the skirt
  M.paint(0x74695a, 0.95, 'plaster'); const Y = y0 + 0.2; slant(M, s, X + 0.012, z0 + 0.02, z1 - 0.02, z0 + 0.02, z1 - 0.02, y0, y0 + 0.15); M.paint(C, 0.55, 'metal', 0.05);
  slant(M, s, X + 0.012, cut + 0.1, z1 - 0.02, cut - 0.35, z1 - 0.02, Y + 0.08, Y + 0.3); slant(M, s, X + 0.012, cut - 0.95, cut - 0.35, cut - 1.2, cut - 0.62, Y + 0.3, y1 - 0.03);
}
/** Window band: black frame with panes, some slid open, a curtain here and there. */
function panes(M: Mesher, s: number, X: number, z0: number, z1: number, y0: number, y1: number, seed: number, step = 0.86) {
  M.paint(0x15181a, 0.5); side(M, s, X, z0, z1, y0, y1); if (M.far) return;
  const n = Math.max(1, Math.round((z1 - z0) / step)), w = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    const a = z0 + i * w + 0.045, b = a + w - 0.09, m = (a + b) / 2, h = noise(seed + s * 3, i + 40);
    if (h > 0.3) { M.mat('glass', 1.5); side(M, s, X + 0.006, a, m, y0 + 0.05, y1 - 0.05); }
    if (h < 0.7) { M.mat('glass', 1.2); side(M, s, X + 0.009, m - 0.03, b, y0 + 0.05, y1 - 0.05); }
    if (h > 0.86) { M.paint(0x8c3a30, 0.95, 'cloth'); side(M, s, X + 0.011, a, a + w * 0.3, y0 + 0.07, y1 - 0.06); }
    M.paint(0x565b5c, 0.5, 'metal', 0.3); side(M, s, X + 0.014, m - 0.018, m + 0.012, y0 + 0.04, y1 - 0.04);
  }
}
/** Lamps, grille, plate, bumper and mirrors of a flat front at z. */
function face(M: Mesher, X: number, z: number, y: number, C: number, seed: number) {
  if (M.far) return;
  M.paint(0x2a2c2d, 0.6, 'metal', 0.2); M.box(0, y - 0.3, z + 0.03, X * 2 - 0.02, 0.2, 0.14, 'z'); M.paint(0x1b1d1e, 0.7); across(M, 1, -X * 0.5, X * 0.5, y + 0.14, y + 0.42, z + 0.008);
  M.paint(0x9ba0a1, 0.4, 'plain', 0.5); for (let i = 0; i < 3; i++) across(M, 1, -X * 0.47, X * 0.47, y + 0.18 + i * 0.08, y + 0.205 + i * 0.08, z + 0.014);
  for (const s of [-1, 1]) {
    M.paint(0x202325, 0.5); M.box(s * X * 0.74, y + 0.14, z + 0.015, 0.42, 0.24, 0.03, 'z'); M.paint(0xe9e4cf, 0.15, 'plain', 0.1); M.box(s * X * 0.68, y + 0.17, z + 0.035, 0.18, 0.17, 0.02, 'z'); M.paint(0xc9731f, 0.3); M.box(s * X * 0.88, y + 0.17, z + 0.035, 0.1, 0.17, 0.02, 'z');
    M.paint(0x17191a, 0.6); M.bar([s * (X - 0.05), y + 1.5, z - 0.02], [s * (X + 0.16), y + 1.42, z + 0.22], 0.014, 3); M.box(s * (X + 0.16), y + 1.02, z + 0.22, 0.17, 0.4, 0.05);
  }
  M.paint(0x2e7d46, 0.5); across(M, 1, -0.24, 0.24, y - 0.02, y + 0.11, z + 0.02); M.paint(0xe9e2cf, 0.5); across(M, 1, -0.2, 0.2, y + 0.015, y + 0.075, z + 0.026);
  M.mat('metalRust', 0.8); for (let i = 0; i < 4; i++) { const x = (noise(seed, 70 + i) * 1.7 - 0.85) * X, w = 0.1 + noise(seed, 75 + i) * 0.22; across(M, 1, x - w / 2, x + w / 2, y + 0.02 + noise(seed, 80 + i) * 0.5, y + 0.07 + noise(seed, 80 + i) * 0.52, z + 0.011); }
}
const arch = (M: Mesher, s: number, X: number, z: number, r: number) => { M.paint(0x141414, 0.95); keep(M, true); slant(M, s, X + 0.018, z - r, z + r, z - r * 0.72, z + r * 0.72, 0.34, 0.34 + r * 0.78); if (!M.far) slant(M, s, X + 0.018, z - r * 0.72, z + r * 0.72, z - r * 0.36, z + r * 0.36, 0.34 + r * 0.78, 0.34 + r * 1.02); keep(M, false); };

export const VEHICLES: Record<string, Piece> = {
  /** Local bus. a: size 0 mini / 1 big, livery, seed, 1 = its door stands open and one can go in. t: name|places on the way */
  'street-bus'(M, p) {
    const [size, lv, seed, open] = p.a!, { w, l, h } = BUS[size], [A, B, C, R] = LIVERY[lv % LIVERY.length], X = w / 2, Z = l / 2, y0 = 0.36, y1 = 1.26, y2 = h - 0.62, y3 = h - 0.32, cut = -Z * 0.28, [name, way] = (p.t ?? '').split('|'), o = !!open;
    const fz = Z - (size ? 1.95 : 1.15), rz = -Z + (size ? 1.75 : 1.4), door: [number, number] = size ? [Z - 1.32, Z - 0.22] : [Z - 2.9, Z - 1.8], rake = 0.16;
    M.kind('main');
    flank(M, -1, X, -Z, Z, y0, y1, cut, A, B, C, seed, null, o); flank(M, 1, X, -Z, Z, y0, y1, cut, A, B, C, seed, o ? door : null, o);
    if (!o) { panes(M, -1, X, -Z + 0.1, Z - 0.16, y1, y2, seed); panes(M, 1, X, -Z + 0.1, Z - 0.16, y1, y2, seed + 1); M.paint(0x15181a, 0.5); for (const s of [-1, 1]) side(M, s, X, -Z, -Z + 0.1, y1, y2); }
    else for (const s of [-1, 1]) { M.paint(0x202426, 0.5, 'metal'); const n = M.far ? 3 : 8; for (let i = 0; i <= n; i++) { const z = -Z + 0.06 + (i * (l - 0.24)) / n; if (s > 0 && z > door[0] + 0.05 && z < door[1] - 0.05) continue; side(M, s, X, z - 0.05, z + 0.05, y1, y2, true); } }
    for (const s of [-1, 1]) { // above the windows, then over to the roof
      M.paint(A, 0.5, 'metal', 0.05); slant(M, s, X, -Z, Z - rake, -Z, Z - rake - 0.03, y2, y3, o); if (s > 0) M.quad([X, y3, Z - rake - 0.03], [X, y3, -Z], [X - 0.24, h - 0.05, -Z + 0.06], [X - 0.24, h - 0.05, Z - rake - 0.14]); else M.quad([-X, y3, -Z], [-X, y3, Z - rake - 0.03], [-X + 0.24, h - 0.05, Z - rake - 0.14], [-X + 0.24, h - 0.05, -Z + 0.06]);
    }
    M.paint(R, 0.85, 'metal'); flat(M, -X + 0.24, X - 0.24, -Z + 0.06, Z - rake - 0.14, h - 0.05, o);
    // front: panel, screen, brow
    M.paint(B, 0.5, 'metal', 0.05); across(M, 1, -X, X, y0 + 0.02, y1 - 0.1, Z, Z, o); M.paint(C, 0.5, 'metal', 0.05); across(M, 1, -X, X, y1 - 0.24, y1 - 0.1, Z + 0.006); if (!o) M.mat('glass', 1.25); if (!o) across(M, 1, -X, X, y1 - 0.1, y2, Z, Z - rake); else if (!M.far) { M.paint(0x17191a, 0.6); for (const x of [-X + 0.05, 0, X - 0.05]) M.bar([x, y1 - 0.1, Z], [x, y2, Z - rake], 0.035, 4); }
    M.paint(A, 0.5, 'metal', 0.05); across(M, 1, -X, X, y2, y3, Z - rake, Z - rake - 0.03, o); M.quad([-X, y3, Z - rake - 0.03], [X, y3, Z - rake - 0.03], [X - 0.24, h - 0.05, Z - rake - 0.14], [-X + 0.24, h - 0.05, Z - rake - 0.14]);
    // back
    M.paint(A, 0.55, 'metal', 0.05); across(M, -1, -X, X, y0, y1 + 0.12, -Z, -Z, o); across(M, -1, -X, X, y2, y3, -Z, -Z, o); M.paint(0x15181a, 0.4); if (!o) across(M, -1, -X, X, y1 + 0.12, y2, -Z); else for (const s of [-1, 1]) across(M, -1, Math.min(s * X, s * (X - 0.3)), Math.max(s * X, s * (X - 0.3)), y1 + 0.12, y2, -Z, -Z, true);
    M.paint(A, 0.6, 'metal'); M.quad([X, y3, -Z], [-X, y3, -Z], [-X + 0.24, h - 0.05, -Z + 0.06], [X - 0.24, h - 0.05, -Z + 0.06]);
    M.paint(0x1a1b1b, 0.95); M.box(0, 0.2, 0, w - 0.3, 0.2, l - 0.4, 'yY');
    M.kind('detail');
    for (const s of [-1, 1]) for (const z of [fz, rz]) { arch(M, s, X, z, 0.5); tyre(M, s, X + 0.03, z, 0.42, 0.24, 0x8a7460); }
    if (M.far) M.mat('metalRust', 0.8); for (const s of [-1, 1]) { if (M.far) side(M, s, X + 0.02, -Z * 0.7, Z * 0.1, 0.86, 0.97); else scrapes(M, s, X + 0.012, -Z + 0.1, Z - 0.1, 0.5, y1 - 0.02, 15, seed + s); }
    face(M, X, Z, 0.52, C, seed);
    if (!M.far) {
      M.lit([0, h + 0.3, 0]); M.paint(0x8f918a, 0.7, 'metal'); for (let i = 0; i < 3; i++) { const z = -Z * 0.6 + i * Z * 0.55; if (size) M.lathe(0, h - 0.05, z, [[0.26, 0], [0.24, 0.08], [0.1, 0.15], [0, 0.16]], 8); else M.box(0, h - 0.05, z, 0.5, 0.07, 0.6, 'y'); }
      if (!size || seed % 2 > 1) { M.paint(0x3f5f78, 0.6, 'metal', 0.2); const a = -Z + 0.5, b = -Z + 2.7; for (const s of [-1, 1]) { M.bar([s * 0.72, h + 0.16, a], [s * 0.72, h + 0.16, b], 0.018, 3); for (const z of [a, (a + b) / 2, b]) M.bar([s * 0.72, h - 0.08, z], [s * 0.72, h + 0.16, z], 0.014, 3); } for (const z of [a, (a + b) / 2, b]) M.bar([-0.72, h + 0.16, z], [0.72, h + 0.16, z], 0.014, 3); M.paint(RUBBER, 0.95); M.lathe(0.1, h - 0.04, (a + b) / 2 - 0.3, [[0.2, 0], [0.38, 0.03], [0.4, 0.11], [0.36, 0.2], [0.2, 0.2], [0.2, 0.02]], 10); }
      M.lit(null); M.paint(0x15181a, 0.6); M.bar([-0.1, y1 - 0.02, Z + 0.012], [-0.6, y1 + 0.42, Z - 0.06], 0.01, 3); M.bar([0.6, y1 - 0.02, Z + 0.012], [0.15, y1 + 0.42, Z - 0.06], 0.01, 3);
      if (!o) { M.paint(0x0f1112, 0.8); side(M, 1, X + 0.016, door[0], door[1], y0 + 0.06, y2 - 0.02); M.mat('glass', 1.3); for (const q of [0, 1]) side(M, 1, X + 0.022, door[0] + 0.05 + q * 0.54, door[0] + 0.5 + q * 0.54, y0 + 0.75, y2 - 0.1); M.paint(B, 0.6, 'metal'); for (const q of [0, 1]) side(M, 1, X + 0.022, door[0] + 0.05 + q * 0.54, door[0] + 0.5 + q * 0.54, y0 + 0.1, y0 + 0.68); }
      M.paint(0xc9ccc9, 0.35, 'plain', 0.7); for (const z of door) M.bar([X + 0.05, y0 + 0.35, z], [X + 0.05, y2 - 0.1, z], 0.014, 4); M.paint(0x34373a, 0.8, 'metal'); M.box(X + 0.1, y0 - 0.1, (door[0] + door[1]) / 2, 0.24, 0.04, 0.9);
      M.paint(0xb3221b, 0.3); for (const s of [-1, 1]) M.box(s * (X - 0.14), 0.72, -Z - 0.015, 0.16, 0.3, 0.03, 'Z'); M.paint(0x26282a, 0.7, 'metal'); M.box(0, 0.3, -Z - 0.05, w - 0.04, 0.18, 0.1, 'Z');
      if (o) { // rows of torn seats, handrails, engine cover
        for (let i = 0; i < (size ? 7 : 5); i++) { const z = -Z + 0.55 + i * 0.82; for (const [x, sw] of [[-X + 0.44, 0.7], [X - 0.33, 0.5]] as const) { if (x > 0 && z > door[0] - 0.4) continue; M.paint(noise(seed, i + (x > 0 ? 9 : 0)) > 0.4 ? 0x2f5b86 : 0x7c2f2c, 0.85, 'cloth'); M.box(x, 0.82, z, sw, 0.12, 0.44); M.sub(x, 0.92, z - 0.24, 0, -0.12, 0, () => M.box(0, 0, 0, sw, 0.62, 0.08, 'y')); M.paint(0x55595b, 0.6, 'metal'); M.box(x, 0.48, z, sw * 0.8, 0.34, 0.06, 'yY'); } }
        M.paint(0xc9ccc9, 0.35, 'plain', 0.7); for (const s of [-1, 1]) M.bar([s * 0.34, h - 0.5, -Z + 0.3], [s * 0.34, h - 0.5, Z - 1.4], 0.016, 4); M.paint(0x3a3d3f, 0.9, 'metal'); M.box(-0.1, 0.48, Z - 0.75, 0.9, 0.55, 0.8, 'y'); M.paint(0x1d1c1b, 0.7); M.sub(-X + 0.55, 1.12, Z - 0.6, 0, -0.9, 0, () => M.lathe(0, 0, 0, [[0.2, 0], [0.23, 0.02], [0.2, 0.04]], 10));
      }
    }
    if (o) { M.kind('main'); M.paint(0x6d6a62, 0.95, 'metal'); flat(M, -X + 0.02, X - 0.02, -Z + 0.02, Z - 0.02, 0.48); }
    // painted words
    M.sub(0, y2 - 0.34, Z - rake + 0.06, 0, -Math.atan2(rake, y2 - y1 + 0.1), 0, () => M.sign('{e9efe6,8f2419}' + name, 0, 0, 0, X * 1.5, 0.3)); M.sign('{1d5f8a,fff3cf}' + way, 0, y2 + 0.03, Z - rake + 0.02, X * 1.5, 0.24);
    for (const s of [-1, 1]) sideSign(M, s, '{x,' + (lv % 8 === 1 || lv % 8 === 4 || lv % 8 === 5 ? '8f2419' : 'fbf3dc') + '}' + name, X + 0.03, y1 - 0.4, s > 0 ? -Z * 0.3 : -Z * 0.1, 2.1, 0.32);
    M.sub(0, 0, -Z, Math.PI, 0, 0, () => { M.sign('{x,fbf3dc}' + name, 0, y1 - 0.3, 0.02, X * 1.5, 0.3); M.sign('{x,f0c24a}১০০ হাত দূরে থাকুন', 0, 0.62, 0.02, X * 1.2, 0.2); });
  },
  /** Red double-decker. a: seed. t: name|way */
  'street-decker'(M, p) {
    const [seed] = p.a!, { w, l, h } = DECKER, X = w / 2, Z = l / 2, A = 0x98403a, D = 0x6f2f2c, [name, way] = (p.t ?? '').split('|'), Y = [0.36, 1.2, 2.02, 2.62, 3.5, h - 0.24];
    M.kind('main');
    for (const s of [-1, 1]) {
      flank(M, s, X, -Z, Z, Y[0], Y[1], -Z * 0.3, A, A, D, seed, null, false); panes(M, s, X, -Z + 0.12, Z - 0.1, Y[1], Y[2], seed, 1); panes(M, s, X, -Z + 0.12, Z - 0.1, Y[3], Y[4], seed + 2, 1);
      M.paint(A, 0.5, 'metal', 0.05); side(M, s, X, -Z, Z, Y[2], Y[3]); side(M, s, X, -Z, Z, Y[4], Y[5]); for (const [a, b] of [[1, 2], [3, 4]]) { side(M, s, X, -Z, -Z + 0.12, Y[a], Y[b]); side(M, s, X, Z - 0.1, Z, Y[a], Y[b]); }
      M.paint(0xc4baa0, 0.6, 'metal'); side(M, s, X + 0.01, -Z, Z, Y[2] + 0.44, Y[2] + 0.54);
      if (s > 0) M.quad([X, Y[5], Z], [X, Y[5], -Z], [X - 0.2, h, -Z + 0.1], [X - 0.2, h, Z - 0.1]); else M.quad([-X, Y[5], -Z], [-X, Y[5], Z], [-X + 0.2, h, Z - 0.1], [-X + 0.2, h, -Z + 0.1]);
    }
    M.paint(0xb9b2a2, 0.85, 'metal'); flat(M, -X + 0.2, X - 0.2, -Z + 0.1, Z - 0.1, h);
    for (const f of [1, -1]) { const z = f * Z; M.paint(A, 0.5, 'metal', 0.05); across(M, f, -X, X, Y[0], Y[1] - 0.05, z); across(M, f, -X, X, Y[2], Y[3], z); across(M, f, -X, X, Y[4], Y[5], z); across(M, f, -X, X, Y[5], h, z, z - f * 0.1); if (f > 0) M.mat('glass', 1.25); else M.paint(0x1a1e20, 0.4); across(M, f, -X, X, Y[1] - 0.05, Y[2], z); across(M, f, -X, X, Y[3], Y[4], z); }
    M.paint(0x1a1b1b, 0.95); M.box(0, 0.2, 0, w - 0.3, 0.2, l - 0.4, 'yY'); M.kind('detail');
    for (const s of [-1, 1]) for (const z of [Z - 1.7, -Z + 1.8]) { arch(M, s, X, z, 0.54); tyre(M, s, X + 0.03, z, 0.46, 0.26, 0x8a7460); }
    for (const s of [-1, 1]) { scrapes(M, s, X + 0.012, -Z + 0.1, Z - 0.1, 0.5, 1.18, 14, seed + s); scrapes(M, s, X + 0.012, -Z + 0.1, Z - 0.1, 2.05, 2.4, 5, seed + s * 7); } face(M, X, Z, 0.52, D, seed);
    if (!M.far) { M.paint(0x0f1112, 0.8); side(M, 1, X + 0.016, Z - 1.1, Z - 0.2, 0.42, 1.98); M.mat('glass', 1.3); for (const q of [0, 1]) side(M, 1, X + 0.022, Z - 1.05 + q * 0.43, Z - 0.68 + q * 0.43, 0.95, 1.9); M.paint(0xb3221b, 0.3); for (const s of [-1, 1]) M.box(s * (X - 0.14), 0.72, -Z - 0.015, 0.16, 0.3, 0.03, 'Z'); for (const y of [Y[1], Y[3]]) { M.paint(0x7f211f, 0.6, 'metal'); M.box(0, y, Z + 0.01, 0.07, Y[2] - Y[1], 0.03, 'zyY'); } M.paint(0x2c2e30, 0.7, 'metal'); M.box(0, 0.3, -Z - 0.05, w - 0.04, 0.18, 0.1, 'Z'); }
    M.sign('{17191a,f3cf63}' + way, 0, Y[2] + 0.1, Z + 0.02, X * 1.6, 0.36); for (const s of [-1, 1]) sideSign(M, s, '{x,fbf3dc}' + name, X + 0.03, Y[2] + 0.02, 0, 3, 0.4); M.sub(0, 0, -Z, Math.PI, 0, 0, () => M.sign('{x,fbf3dc}' + name, 0, Y[2] + 0.1, 0.02, X * 1.5, 0.34));
  },
  /** Private car. a: 0 saloon / 1 microbus / 2 jeep, colour, seed */
  'street-car'(M, p) {
    const [k, hex, seed] = p.a!, S = [
      { y: 0.27, st: [[-2.08, 0.6, 0.74, 0.7], [-1.95, 0.62, 0.92, 0.8], [-1.25, 0.64, 0.95, 0.83], [0.72, 0.64, 0.92, 0.83], [1.72, 0.62, 0.78, 0.79], [2.08, 0.54, 0.62, 0.66]], g: [-1.62, 0.98, -0.98, 0.2, 0.93, 1.42, 0.6], ax: 1.28, r: 0.3 },
      { y: 0.28, st: [[-2.1, 0.7, 0.98, 0.78], [-2.02, 0.7, 1.02, 0.83], [-1.2, 0.72, 1.02, 0.84], [1.05, 0.72, 0.98, 0.84], [1.86, 0.66, 0.84, 0.8], [2.1, 0.56, 0.66, 0.7]], g: [-2.0, 1.45, -1.72, 0.72, 1.0, 1.86, 0.68], ax: 1.35, r: 0.31 },
      { y: 0.38, st: [[-2.12, 0.78, 1.0, 0.8], [-2.02, 0.78, 1.06, 0.88], [-1.2, 0.8, 1.08, 0.9], [0.7, 0.8, 1.06, 0.9], [1.9, 0.78, 1.0, 0.88], [2.12, 0.7, 0.84, 0.8]], g: [-1.98, 1.0, -1.78, 0.42, 1.06, 1.78, 0.72], ax: 1.36, r: 0.37 },
    ][k], [zb, zf, tb, tf, gy, H, gw] = S.g, gx = S.st[2][3] - 0.03, metal = k === 0 ? 0.35 : 0.2, body = () => M.paint(hex, 0.32, 'plain', metal);
    M.kind('main'); body(); const rows = (M.far ? [0, 2, 3, 5] : [0, 1, 2, 3, 4, 5]).map((i) => { const [z, ym, yt, w] = S.st[i]; return [[-w * 0.96, S.y, z], [-w, ym, z], [-w * 0.9, yt, z], [w * 0.9, yt, z], [w, ym, z], [w * 0.96, S.y, z]] as V[]; }); loft(M, rows);
    for (const [r, f] of [[rows[0], -1], [rows[rows.length - 1], 1]] as const) for (const [a, b, c, d] of [[0, 5, 4, 1], [1, 4, 3, 2]]) { if (f > 0) M.quad(r[a], r[b], r[c], r[d]); else M.quad(r[b], r[a], r[d], r[c]); }
    // cabin: glass all round, painted roof and posts
    M.mat('glass', 1.2); M.quad([-gx, gy, zf], [gx, gy, zf], [gw, H, tf], [-gw, H, tf]); M.quad([gx, gy, zb], [-gx, gy, zb], [-gw, H, tb], [gw, H, tb]); M.quad([gx, gy, zf], [gx, gy, zb], [gw, H, tb], [gw, H, tf]); M.quad([-gx, gy, zb], [-gx, gy, zf], [-gw, H, tf], [-gw, H, tb]);
    body(); M.quad([-gw, H, tf], [gw, H, tf], [gw - 0.05, H + 0.045, (tf + tb) / 2], [-gw + 0.05, H + 0.045, (tf + tb) / 2]); M.quad([-gw + 0.05, H + 0.045, (tf + tb) / 2], [gw - 0.05, H + 0.045, (tf + tb) / 2], [gw, H, tb], [-gw, H, tb]);
    if (!M.far) { const post = (za: number, zt: number, w: number) => { for (const s of [-1, 1]) { const o = 0.008, a: V = [s * (gx + o), gy, za - w], b: V = [s * (gx + o), gy, za + w], c: V = [s * (gw + o), H, zt + w * 0.8], d: V = [s * (gw + o), H, zt - w * 0.8]; if (s > 0) M.quad(b, a, d, c); else M.quad(a, b, c, d); } }; post(zf - 0.05, tf - 0.05, 0.05); post(zb + 0.08, tb + 0.06, 0.08); post((zf + zb) / 2 - 0.05, (tf + tb) / 2, 0.035); if (k) post(zb + (zf - zb) * 0.25, tb + (tf - tb) * 0.22, 0.04); }
    M.paint(0x161718, 0.95); M.box(0, 0.16, 0, 1.3, 0.2, 3.7, 'yY'); M.kind('detail');
    const X = S.st[2][3]; for (const s of [-1, 1]) for (const z of [S.ax, -S.ax]) { M.paint(0x121212, 0.95); if (!M.far) slant(M, s, X + 0.006, z - S.r - 0.07, z + S.r + 0.07, z - S.r * 0.6, z + S.r * 0.6, S.y - 0.01, S.r * 2 + 0.07); tyre(M, s, X + 0.018, z, S.r, 0.18, 0xa9acad); }
    if (M.far) return;
    const F = S.st[5], Q = S.st[0];
    for (const s of [-1, 1]) {
      M.paint(0xe6e8e4, 0.12, 'plain', 0.2); M.sub(s * F[3] * 0.74, F[1] - 0.06, F[0] - 0.06, s * 0.35, -0.25, 0, () => M.box(0, 0, 0, 0.32, 0.13, 0.12, 'yz')); M.paint(0xa81e18, 0.25); M.sub(s * Q[3] * 0.8, Q[1] - 0.02, Q[0] + 0.03, s * -0.25, 0, 0, () => M.box(0, 0, 0, 0.28, 0.16, 0.1, 'yZ'));
      M.paint(0x17191b, 0.7); for (const z of [zf - 0.55 - (k ? 0.3 : 0), (zf + zb) / 2 - 0.05, zb + 0.42]) side(M, s, X + 0.004, z, z + 0.012, S.y + 0.1, gy - 0.03); M.paint(CHROME, 0.3, 'plain', 0.7); for (const z of [zf - 0.85 - (k ? 0.3 : 0), (zf + zb) / 2 - 0.5]) side(M, s, X + 0.012, z, z + 0.16, gy - 0.17, gy - 0.135);
      body(); M.box(s * (gx + 0.1), gy + 0.02, zf - 0.3, 0.17, 0.12, 0.09); M.paint(0x202224, 0.8); side(M, s, X + 0.006, -S.ax + S.r + 0.1, S.ax - S.r - 0.1, S.y, S.y + 0.09);
    }
    M.paint(0x17191a, 0.6); M.box(0, F[1] - 0.22, F[0] - 0.01, F[3] * 1.2, 0.15, 0.04, 'z'); M.paint(CHROME, 0.3, 'plain', 0.7); M.box(0, F[1] - 0.04, F[0] - 0.005, F[3] * 0.85, 0.07, 0.04, 'z'); M.paint(0x26292b, 0.7); M.box(0, S.y - 0.02, F[0] + 0.02, F[3] * 1.86, 0.13, 0.1, 'z'); M.box(0, S.y, Q[0] - 0.02, Q[3] * 1.86, 0.14, 0.1, 'Z');
    M.paint(0xe9e6da, 0.5); M.box(0, F[1] - 0.24, F[0] + 0.02, 0.4, 0.1, 0.03, 'z'); M.box(0, Q[1] - 0.12, Q[0] - 0.02, 0.4, 0.13, 0.03, 'Z'); if (seed > 0.7) { M.paint(0x8a7b62, 0.95, 'concrete'); for (const s of [-1, 1]) side(M, s, X + 0.003, -S.ax + 0.4, S.ax - 0.4, S.y + 0.08, S.y + 0.16); }
  },
  /** Small lorry. a: 0 open with goods / 1 closed box, cab colour, load colour, seed. t: words on the box */
  'street-pickup'(M, p) {
    const [k, hex, c2, seed] = p.a!, X = 0.82; M.kind('main'); M.paint(hex, 0.5, 'metal', 0.05);
    const R = ([[0.62, 0.86, 1.78], [1.35, 0.86, 1.8], [1.78, 0.98, 1.14], [2.05, 0.74, 0.92]] as const).map(([z, m, t], i) => { const w = i === 3 ? 0.74 : 0.8; return [[-w, 0.36, z], [-w, m, z], [-w * (i < 2 ? 0.86 : 0.94), t, z], [w * (i < 2 ? 0.86 : 0.94), t, z], [w, m, z], [w, 0.36, z]] as V[]; }); loft(M, R); for (const [a, b, c, d] of [[0, 5, 4, 1], [1, 4, 3, 2]]) { M.quad(R[3][a], R[3][b], R[3][c], R[3][d]); M.quad(R[0][b], R[0][a], R[0][d], R[0][c]); }
    M.mat('glass', 1.2); M.quad([-0.66, 1.2, 1.755], [0.66, 1.2, 1.755], [0.6, 1.74, 1.4], [-0.6, 1.74, 1.4]); for (const s of [-1, 1]) slant(M, s, 0.79, 0.74, 1.62, 0.76, 1.36, 1.02, 1.64);
    const z0 = -2.1, z1 = 0.52; M.paint(0x43423e, 0.9, 'metal'); M.box(0, 0.42, (z0 + z1) / 2, 1.5, 0.16, z1 - z0);
    if (k) { M.paint(c2, 0.55, 'metal', 0.05); M.box(0, 0.58, (z0 + z1) / 2, X * 2, 1.5, z1 - z0, 'y'); if (!M.far) { M.paint(0x9ba0a1, 0.5, 'metal', 0.3); for (const s of [-1, 1]) for (const z of [z0 + 0.03, z1 - 0.03]) M.box(s * (X - 0.02), 0.58, z, 0.07, 1.52, 0.07, 'y'); across(M, -1, -0.02, 0.02, 0.62, 2.02, z0 - 0.01); M.box(0.12, 1.1, z0 - 0.02, 0.04, 0.4, 0.05); } for (const s of [-1, 1]) sideSign(M, s, p.t ?? '', X + 0.02, 1.1, (z0 + z1) / 2, 2.1, 0.62); }
    else {
      M.paint(hex, 0.55, 'metal', 0.05); for (const s of [-1, 1]) M.box(s * (X - 0.02), 0.58, (z0 + z1) / 2, 0.05, 0.38, z1 - z0, 'y'); M.box(0, 0.58, z0 + 0.02, X * 2 - 0.08, 0.38, 0.05, 'y'); const m = Math.floor(seed * 4);
      if (m === 0) for (let i = 0; i < (M.far ? 3 : 8); i++) sack(M, ((i % 2) - 0.5) * 0.74, 0.58 + (i >> 2) * 0.3, z0 + 0.45 + (M.far ? i * 0.8 : (i % 4 >> 1) * 0.85 + (i >> 2) * 0.35), 0.72, 0.31, 0.78, noise(seed, i) * 0.4, [0xb39f74, 0xc9bb97, 0xa58f63][i % 3]);
      else if (m === 1) { M.paint(c2, 0.92, 'cloth'); load(M, 1.5, 2.3, 0.6, 1.15, seed, -0.8); if (!M.far) { M.paint(0xd8cfb8, 0.9); for (const z of [-1.5, -0.8, -0.1]) { M.bar([-0.8, 0.8, z], [-0.42, 1.72, z], 0.012, 3); M.bar([-0.42, 1.74, z], [0.42, 1.74, z], 0.012, 3); M.bar([0.42, 1.72, z], [0.8, 0.8, z], 0.012, 3); } } }
      else if (m === 2) for (let i = 0; i < (M.far ? 2 : 12); i++) { M.paint([0xb8402f, 0x2f6ea1, 0x8b9499][i % 3], 0.5, 'metal'); if (M.far) { M.box(0, 0.58, -1.4 + i * 1.2, 1.3, 0.6, 1); continue; } const x = -0.48 + (i % 3) * 0.48, z = -1.75 + (i / 3 | 0) * 0.6; M.lathe(x, 0.58, z, [[0.14, 0], [0.17, 0.05], [0.17, 0.42], [0.1, 0.52], [0.05, 0.54], [0.09, 0.56], [0.09, 0.63], [0, 0.63]], 7); }
      else { M.paint(0x9b7b52, 0.95); for (let i = 0; i < (M.far ? 2 : 7); i++) { M.paint([0xa9855a, 0xb8966a, 0x957148][i % 3], 0.95); M.sub(-0.36 + (i % 2) * 0.72, 0.58 + (i > 3 ? 0.62 : 0), -1.65 + ((i % 4) >> 1) * 0.95 + (i > 3 ? 0.4 : 0), noise(seed, i) * 0.2 - 0.1, 0, 0, () => M.box(0, 0, 0, 0.66, 0.6, 0.86, 'y')); } }
    }
    M.kind('detail'); for (const s of [-1, 1]) for (const z of [1.42, -1.35]) { if (!M.far) arch(M, s, z > 0 ? 0.79 : 0.74, z, 0.4); tyre(M, s, z > 0 ? 0.82 : 0.8, z, 0.33, 0.2, 0x9a968c); } if (M.far) return;
    for (const s of [-1, 1]) { M.paint(0xeae6d6, 0.15); M.box(s * 0.56, 0.68, 2.04, 0.24, 0.16, 0.05, 'z'); M.paint(0xc9731f, 0.3); M.box(s * 0.74, 0.7, 2.0, 0.08, 0.12, 0.06, 'z'); M.paint(0x17191a, 0.6); M.box(s * 0.98, 1.1, 1.62, 0.12, 0.24, 0.05); M.bar([s * 0.78, 1.25, 1.5], [s * 0.98, 1.24, 1.62], 0.01, 3); M.paint(0xb3221b, 0.3); M.box(s * 0.66, 0.44, z0 - 0.02, 0.2, 0.1, 0.03, 'Z'); }
    M.paint(0x232527, 0.7, 'metal'); M.box(0, 0.34, 2.06, 1.56, 0.17, 0.1, 'z'); across(M, 1, -0.38, 0.38, 0.7, 0.84, 2.056); M.paint(0xe3b52b, 0.5); across(M, 1, -0.2, 0.2, 0.55, 0.66, 2.115); scrapes(M, 1, k ? X : X + 0.006, z0 + 0.1, z1 - 0.1, 0.62, k ? 1.6 : 0.94, 6, seed * 9); scrapes(M, -1, k ? X : X + 0.006, z0 + 0.1, z1 - 0.1, 0.62, k ? 1.6 : 0.94, 6, seed * 5);
  },
  /** Three-wheeler put away for the day: caged shut and chained, under its cover. Never mistaken for one that can be driven. a: 0 silver, doors shut / 1 whole body under a tarpaulin, cover colour, seed */
  'street-cng'(M, p) {
    const [k, tc, seed] = p.a!, X = 0.62; M.kind('main');
    if (!k) {
      const G = 0x8f979a; M.paint(G, 0.5, 'metal', 0.15);
      const N = ([[-1.28, 0.95, 0.56], [0.5, 0.95, 0.62], [0.98, 0.9, 0.52], [1.24, 0.72, 0.34]] as const).map(([z, t, w]) => [[-w * 0.92, 0.28, z], [-w, 0.6, z], [-w * 0.96, t, z], [w * 0.96, t, z], [w, 0.6, z], [w * 0.92, 0.28, z]] as V[]); loft(M, N); for (const [a, b, c, d] of [[0, 5, 4, 1], [1, 4, 3, 2]]) { M.quad(N[3][a], N[3][b], N[3][c], N[3][d]); M.quad(N[0][b], N[0][a], N[0][d], N[0][c]); }
      M.paint(0x24282a, 0.7); for (const s of [-1, 1]) side(M, s, X - 0.03, -1.2, 0.62, 0.95, 1.46); M.paint(0x5a5f55, 0.95, 'cloth'); across(M, 1, -0.56, 0.56, 0.94, 1.5, 0.78, 0.6); across(M, -1, -0.56, 0.56, 0.95, 1.5, -1.26);
      M.paint(TARPS[tc], 0.92, 'cloth'); loft(M, [-1.34, -0.9, 0.2, 0.7].map((z, i) => [[-0.66, 1.4 - (i === 0 ? 0.12 : 0), z], [-0.6, 1.6 + (i % 3 ? 0.05 : 0), z], [0, 1.68 + (i % 3 ? 0.08 : 0), z], [0.6, 1.6 + (i % 3 ? 0.05 : 0), z], [0.66, 1.4 - (i === 0 ? 0.12 : 0), z]] as V[]), true);
      if (!M.far) { M.kind('detail'); M.paint(0x9aa09c, 0.5, 'metal', 0.4); for (const s of [-1, 1]) { for (let i = 0; i <= 8; i++) side(M, s, X - 0.015, -1.18 + i * 0.22, -1.165 + i * 0.22, 0.95, 1.45); for (let i = 1; i < 4; i++) side(M, s, X - 0.012, -1.2, 0.62, 0.95 + i * 0.125, 0.962 + i * 0.125); } M.paint(0xb9bdbf, 0.3, 'plain', 0.8); M.bar([X, 1.02, -0.32], [X + 0.02, 0.92, -0.2], 0.02, 4); M.paint(0xb98f3c, 0.4, 'plain', 0.6); M.box(X + 0.02, 0.84, -0.22, 0.04, 0.09, 0.08); M.paint(0xe9e4cf, 0.15); M.sub(0, 0.78, 1.2, 0, -1.1, 0, () => M.cyl(0, 0, 0, 0.1, 0.1, 0.05, 8, 1)); }
      for (const s of [-1, 1]) sideSign(M, s, '{x,f3ecd8}ব্যক্তিগত', X + 0.012, 0.5, -0.4, 0.8, 0.2);
    } else {
      M.paint(TARPS[tc], 0.92, 'cloth'); const Q = ([[-1.4, 0.2, 1.3, 0.64], [-1.25, 0.22, 1.66, 0.67], [-0.3, 0.3, 1.76, 0.68], [0.55, 0.26, 1.66, 0.66], [1.0, 0.3, 1.06, 0.6], [1.32, 0.36, 0.86, 0.4]] as const).filter((_, i) => !M.far || i !== 1), rows = Q.map(([z, b, t, w], i) => [[-w * 1.06, b + noise(seed, i) * 0.1, z], [-w, t * 0.75, z], [-w * 0.78, t, z], [w * 0.78, t - 0.03, z], [w, t * 0.74, z], [w * 1.06, b + noise(seed, i + 7) * 0.1, z]] as V[]); loft(M, rows, true); const e = rows.length - 1;
      for (const [a, b, c, d] of [[0, 5, 4, 1], [1, 4, 3, 2]]) { M.quad(rows[e][a], rows[e][b], rows[e][c], rows[e][d]); M.quad(rows[0][b], rows[0][a], rows[0][d], rows[0][c]); }
      M.kind('detail'); if (!M.far) { M.paint(0xd8cfb8, 0.9); for (const z of [-0.8, 0.3]) { M.bar([-0.71, 0.45, z], [-0.71, 1.32, z], 0.012, 3); M.bar([0.71, 0.45, z], [0.71, 1.32, z], 0.012, 3); M.bar([-0.71, 1.32, z], [-0.54, 1.75, z], 0.012, 3); M.bar([0.71, 1.32, z], [0.54, 1.73, z], 0.012, 3); M.bar([-0.54, 1.765, z], [0.54, 1.75, z], 0.012, 3); } M.mat('brick', 1); M.box(0.4, 0, -1.2, 0.24, 0.16, 0.2, 'y'); M.box(-0.4, 0, -1.2, 0.24, 0.16, 0.2, 'y'); }
    }
    for (const [x, z] of [[-0.5, -0.95], [0.5, -0.95], [0, 0.98]]) tyre(M, x < 0 ? -1 : 1, Math.abs(x) + 0.06, z, 0.21, 0.1, 0xa5a9a7); if (!M.far) tyre(M, -1, 0.06, 0.98, 0.21, 0.02);
  },
  /** Pedal rickshaw. a: hood 1 up / 0 folded, scheme, seed */
  'street-rickshaw'(M, p) { rickshaw(M, p.a![0], p.a![1], p.a![2]); },
  /** Flat-bed cycle van. a: load 0 empty, 1 fruit under an umbrella, 2 wrapped bale, 3 vegetables, 4 sugar cane, 5 water jars, 6 boxes; seed */
  'street-van'(M, p) {
    const [k, seed] = p.a!; M.kind('main'); M.mat('wood', 0.8 + noise(seed, 1) * 0.3); M.box(0, 0.62, -0.42, 1.08, 0.07, 1.72); M.mat('woodDark', 1.1, 'grain'); for (const s of [-1, 1]) M.box(s * 0.5, 0.52, -0.42, 0.07, 0.1, 1.72);
    M.kind('detail'); for (const s of [-1, 1]) cycle(M, s * 0.6, 0.34, -0.55, 0.34, 6); cycle(M, 0, 0.34, 1.32, 0.34); const c = pick([0x2f5f8a, 0x8a2f2a, 0x2f6b4a], seed, 3); if (!M.far) { M.paint(c, 0.5, 'metal'); M.bar([0, 0.5, 0.4], [0, 0.52, 0.72], 0.024, 4); M.bar([0, 0.52, 0.72], [0, 0.95, 0.58], 0.018, 4); M.bar([0, 0.52, 0.72], [0, 0.9, 1.16], 0.02, 4); M.bar([0, 0.88, 0.62], [0, 0.92, 1.16], 0.018, 4); M.bar([0, 0.34, 1.32], [0, 1.02, 1.13], 0.018, 4); M.paint(CHROME, 0.35, 'plain', 0.7); M.bar([-0.27, 1.03, 1.08], [0.27, 1.03, 1.08], 0.014, 4); M.paint(0x2a1f1a, 0.7); M.box(0, 0.94, 0.56, 0.17, 0.06, 0.26); M.paint(IRON, 0.6); M.bar([-0.6, 0.34, -0.55], [0.6, 0.34, -0.55], 0.02, 4); }
    const y = 0.69;
    if (k === 1 || k === 3) {
      M.kind('main'); if (k === 1) { M.mat('bamboo', 0.95); M.box(0, y, -0.42, 1.04, 0.1, 1.66, 'y'); }
      const n = M.far ? 2 : 6; for (let i = 0; i < n; i++) { const x = M.far ? 0 : -0.27 + (i % 2) * 0.54, z = M.far ? -0.8 + i * 0.8 : -1 + (i >> 1) * 0.58, col = k === 1 ? pick(FRUIT, seed, i + 5) : pick([0x5f8a3a, 0xc23b2c, 0x7d3350, 0xe6e0cf, 0xd9862b, 0x4c7030], seed, i + 5); if (M.far) { M.paint(col, 0.8, 'plaster'); M.box(0, y + 0.05, z, 0.95, 0.24, 0.75, 'y'); } else { mound(M, x, y + 0.08, z, 0.28, 0.26, col); if (k === 1) { M.paint(col, 0.7); for (let q = 0; q < 5; q++) { const a = q * 1.26 + i; M.lathe(x + Math.cos(a) * 0.17, y + 0.2, z + Math.sin(a) * 0.17, [[0.0, 0], [0.052, 0.05], [0, 0.1]], 5); } } } }
      if (k === 1) brolly(M, 0.48, -0.42, 2.35, 1.05, pick([0xc23b2c, 0x2f6ea1, 0xe2ad45], seed, 8), 0xe8dfcc, 0.05); if (!M.far) { M.kind('detail'); M.paint(0x9ba0a1, 0.4, 'metal', 0.6); M.box(-0.3, y + 0.1, 0.3, 0.3, 0.12, 0.24); }
    } else if (k === 2) { M.kind('main'); M.paint(pick([0xe0b72a, 0xb9b3a0, 0x2a66a8, 0xe0b72a], seed, 4), 0.85, 'cloth'); load(M, 1.16, 1.62, y, 0.78, seed, -0.42); if (!M.far) { M.kind('detail'); M.paint(0x2f2c28, 0.9); for (const z of [-0.95, -0.42, 0.1]) { for (const s of [-1, 1]) M.bar([s * 0.6, y, z], [s * 0.34, y + 0.76, z], 0.01, 3); M.bar([-0.34, y + 0.77, z], [0.34, y + 0.76, z], 0.01, 3); } } }
    else if (k === 4) { const n = M.far ? 1 : 9; for (let i = 0; i < n; i++) { M.paint(pick([0x8a9a4a, 0x7a5a6a, 0xa0a55a], seed, i), 0.8, 'grain'); if (M.far) M.box(0, y, -0.1, 0.6, 0.35, 2.4, 'y'); else M.bar([-0.3 + (i % 5) * 0.15 + (i > 4 ? 0.07 : 0), y + 0.05 + (i > 4 ? 0.1 : 0), -1.55 - noise(seed, i) * 0.2], [-0.3 + (i % 5) * 0.15 + noise(seed, i + 9) * 0.08, y + 0.06 + (i > 4 ? 0.1 : 0), 0.75], 0.03, 5); } }
    else if (k === 5) { const n = M.far ? 2 : 12; for (let i = 0; i < n; i++) { M.paint(0x3f8fc4, 0.25); if (M.far) M.box(0, y, -0.8 + i * 0.75, 0.95, 0.42, 0.7, 'y'); else { const x = -0.34 + (i % 3) * 0.34, z = -1.05 + (i / 3 | 0) * 0.42; M.lathe(x, y, z, [[0.12, 0], [0.145, 0.03], [0.145, 0.15], [0.13, 0.17], [0.145, 0.2], [0.14, 0.32], [0.05, 0.38], [0.05, 0.43], [0, 0.43]], 8, true); } } }
    else if (k === 6) for (let i = 0; i < (M.far ? 1 : 5); i++) { M.paint(pick([0xa9855a, 0xb8966a, 0x957148], seed, i), 0.95); if (M.far) M.box(0, y, -0.4, 0.95, 0.7, 1.3, 'y'); else M.sub(-0.25 + (i % 2) * 0.5, y + (i === 4 ? 0.46 : 0), -0.85 + ((i % 4) >> 1) * 0.72 + (i === 4 ? 0.3 : 0), noise(seed, i) * 0.24 - 0.12, 0, 0, () => M.box(0, 0, 0, 0.48, 0.46, 0.64, 'y')); }
    else if (!M.far) { M.paint(0x9c8a63, 0.95, 'burlap'); M.sub(0.1, y, -0.9, 0.5, 0, 0, () => M.box(0, 0, 0, 0.6, 0.1, 0.4, 'y')); }
  },
  /** Row of motorbikes on their side stands. a: how many, seed. They stand side by side along X, noses to +Z. */
  'street-moto'(M, p) { const [n, seed] = p.a!; for (let i = 0; i < n; i++) M.sub((i - (n - 1) / 2) * 0.68, 0, (noise(seed, i) - 0.5) * 0.22, 0.12 + (noise(seed, i + 9) - 0.5) * 0.14, 0, 0.13, () => moto(M, seed + i)); },
  /** Bicycles leaning together. a: how many, seed */
  'street-cycles'(M, p) {
    const [n, seed] = p.a!; for (let i = 0; i < n; i++) M.sub((i - (n - 1) / 2) * 0.36, 0, (noise(seed, i) - 0.5) * 0.3, (noise(seed, i + 9) - 0.5) * 0.3, 0, 0.16, () => {
      cycle(M, 0, 0.34, 0.52, 0.34); cycle(M, 0, 0.34, -0.5, 0.34); if (M.far) return; M.paint(pick([0x23262a, 0x7c2623, 0x2a4f7a, 0x2c5a41], seed, i + 3), 0.45, 'plain', 0.2);
      const a: V = [0, 0.34, -0.5], b: V = [0, 0.32, -0.02], c: V = [0, 0.84, -0.16], d: V = [0, 0.82, 0.36]; for (const [q, r] of [[a, b], [a, c], [b, c], [c, d], [b, d]] as const) M.bar(q, r, 0.015, 4); M.bar(d, [0, 0.34, 0.52], 0.014, 4); M.bar([0, 0.82, 0.36], [0, 1.0, 0.33], 0.013, 4); M.paint(CHROME, 0.35, 'plain', 0.7); M.bar([-0.26, 1.02, 0.28], [0.26, 1.02, 0.28], 0.012, 4); M.paint(0x201b18, 0.7); M.box(0, 0.88, -0.2, 0.15, 0.06, 0.26); M.paint(IRON, 0.6); M.box(0, 0.7, -0.5, 0.16, 0.025, 0.4);
    });
  },
};

function moto(M: Mesher, seed: number) {
  const c = pick([0xb32a22, 0x1f2326, 0x1f2326, 0x24569a, 0xb32a22, 0x5a5f63], seed, 2);
  if (M.far) { M.paint(c, 0.5); M.box(0, 0.45, -0.05, 0.26, 0.42, 1.25, 'y'); M.paint(RUBBER, 0.95); keep(M, true); for (const z of [0.66, -0.6]) { disc(M, 0.04, 0.3, z, 0.3, 1, 6); disc(M, -0.04, 0.3, z, 0.3, -1, 6); } keep(M, false); return; }
  M.kind('main'); for (const z of [0.68, -0.62]) { M.sub(0, 0, 0, 0, 0, 0, () => { tyre(M, 1, 0.05, z, 0.3, 0.1, 0x8b9092); M.paint(RUBBER, 0.95); disc(M, -0.05, 0.3, z, 0.3, -1, 12); M.paint(0x8b9092, 0.5, 'plain', 0.5); disc(M, -0.057, 0.3, z, 0.17, -1, 10); }); }
  // tank, seat, tail
  M.paint(c, 0.28, 'plain', 0.2); loft(M, ([[-0.16, 0.13, 0.68, 0.76], [0.1, 0.17, 0.64, 0.9], [0.36, 0.13, 0.7, 0.88], [0.44, 0.07, 0.76, 0.82]] as const).map(([z, w, b, t]) => [[-w * 0.8, b, z], [-w, (b + t) / 2, z], [-w * 0.55, t, z], [w * 0.55, t, z], [w, (b + t) / 2, z], [w * 0.8, b, z]] as V[])); M.quad([-0.07, 0.62, -0.92], [-0.1, 0.62, -0.2], [-0.12, 0.76, -0.2], [-0.05, 0.86, -0.95]); M.quad([0.1, 0.62, -0.2], [0.07, 0.62, -0.92], [0.05, 0.86, -0.95], [0.12, 0.76, -0.2]);
  M.paint(0x1a1a1b, 0.75); loft(M, ([[-0.94, 0.07, 0.84, 0.92], [-0.55, 0.12, 0.76, 0.85], [-0.14, 0.11, 0.74, 0.8]] as const).map(([z, w, b, t]) => [[-w, b, z], [-w * 0.8, t, z], [w * 0.8, t, z], [w, b, z]] as V[]));
  M.kind('detail'); M.paint(0x4a4d4f, 0.5, 'metal', 0.4); M.box(0, 0.3, 0.04, 0.24, 0.32, 0.36); M.paint(0x8d9193, 0.35, 'plain', 0.6); M.sub(0, 0.44, 0.22, 0, 0.35, 0, () => M.box(0, 0, 0, 0.17, 0.24, 0.17)); M.bar([-0.14, 0.32, 0.1], [-0.16, 0.36, -0.8], 0.04, 6); M.bar([0, 0.74, 0.44], [0, 0.66, -0.3], 0.03, 4); for (const s of [-1, 1]) { M.bar([s * 0.07, 0.3, 0.68], [s * 0.07, 0.92, 0.46], 0.02, 4); M.bar([s * 0.09, 0.32, -0.62], [s * 0.09, 0.68, -0.52], 0.018, 4); }
  M.paint(0x1c1d1e, 0.6); M.bar([-0.34, 0.99, 0.36], [0.34, 0.99, 0.36], 0.014, 4); for (const s of [-1, 1]) { M.bar([s * 0.22, 0.99, 0.36], [s * 0.35, 0.98, 0.3], 0.022, 4); M.bar([s * 0.2, 1, 0.37], [s * 0.3, 1.18, 0.33], 0.006, 3); M.box(s * 0.31, 1.15, 0.32, 0.11, 0.07, 0.02); } M.paint(c, 0.3, 'plain', 0.2); M.box(0, 0.8, 0.53, 0.2, 0.22, 0.12); M.paint(0xe9e4cf, 0.12); M.box(0, 0.83, 0.595, 0.15, 0.13, 0.02, 'z'); M.paint(c, 0.35); M.box(0, 0.6, 0.68, 0.11, 0.025, 0.42); M.paint(0xb3221b, 0.3); M.box(0, 0.78, -0.96, 0.12, 0.06, 0.04); M.paint(0xe9e6da, 0.5); M.box(0, 0.62, -0.98, 0.18, 0.12, 0.015); M.bar([0.1, 0.3, -0.05], [0.24, 0.02, -0.02], 0.012, 3);
}

/** Hood main, hood side, body, edge. */
const HOODS: readonly (readonly [number, number, number, number])[] = [[0xb3262a, 0x2a5f9e, 0x2a5f9e, 0xe5b63a], [0x25609c, 0xc93a68, 0xb3262a, 0xe9e2d0], [0x2b7a4c, 0xd9a32c, 0x8a2540, 0xe9e2d0], [0xc9862a, 0xb3262a, 0x2b7a4c, 0x2a5f9e], [0x8a2f6a, 0x2b8a86, 0x25609c, 0xe5b63a], [0x2a4f86, 0x2a4f86, 0xa22c26, 0xd8c06a]];
function rickshaw(M: Mesher, up: number, v: number, seed: number) {
  const [h0, h1, bd, ed] = HOODS[v % HOODS.length]; M.kind('detail');
  if (M.far) { M.paint(0x4b4944, 0.9); keep(M, true); disc(M, 0.46, 0.36, -0.6, 0.36, 1, 6); disc(M, -0.46, 0.36, -0.6, 0.36, -1, 6); disc(M, 0, 0.36, 1.06, 0.36, 1, 6); keep(M, false); } else { for (const s of [-1, 1]) cycle(M, s * 0.46, 0.36, -0.6, 0.36, 6); cycle(M, 0, 0.36, 1.06, 0.36, 6); }
  M.kind('main'); // seat box with its side boards, floor, back plate
  M.paint(bd, 0.45, 'metal'); M.box(0, 0.5, -0.62, 0.8, 0.22, 0.62, 'yY'); if (!M.far) { M.box(0, 0.4, -0.02, 0.76, 0.05, 0.56); for (const s of [-1, 1]) slant(M, s, 0.42, -0.98, -0.3, -1.0, -0.42, 0.5, 0.98, true); }
  M.paint(0xa3231f, 0.55); M.box(0, 0.72, -0.56, 0.78, 0.13, 0.56, 'y'); M.quad([-0.38, 0.82, -0.8], [0.38, 0.82, -0.8], [0.38, 1.3, -0.98], [-0.38, 1.3, -0.98]); M.paint(bd, 0.5, 'metal'); M.quad([0.4, 0.5, -1.0], [-0.4, 0.5, -1.0], [-0.4, 1.3, -1.04], [0.4, 1.3, -1.04]);
  // folding hood: five hoops around the arm rests
  const Y = 0.98, Z = -0.82, hoop = (a: number, k: number): V[] => ([[-0.43, 0], [-0.43, 0.46], [-0.33, 0.68], [0, 0.76], [0.33, 0.68], [0.43, 0.46], [0.43, 0]] as const).map(([x, r]) => [x, Y + Math.cos(a) * r * k, Z + Math.sin(a) * r * k]);
  const n = M.far ? 2 : 5, a0 = up ? -1.0 : -1.75, a1 = up ? 0.62 : -1.2, H: V[][] = []; for (let i = 0; i <= n; i++) H.push(hoop(a0 + ((a1 - a0) * i) / n, up ? 1 + Math.sin((i / n) * Math.PI) * 0.04 : 0.86 - (i % 2) * 0.1));
  for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { if (M.far && (j === 1 || j === 4)) continue; const mid = j === 2 || j === 3; M.paint(mid ? h0 : (i + j) % 2 ? h1 : h0, 0.5, 'cloth'); const jj = M.far && (j === 0 || j === 5) ? 2 : 1, q = M.far && j === 5 ? 4 : j; M.quad(H[i + 1][q], H[i + 1][q + jj], H[i][q + jj], H[i][q], { both: true }); }
  // painted plate below the seat, seen by whoever is stuck behind it
  const plate = () => { const P = (x0: number, x1: number, y0: number, y1: number, hex: number, o: number) => { M.paint(hex, 0.6); M.quad([x0, y0, o], [x1, y0, o], [x1, y1, o], [x0, y1, o]); }; P(-0.37, 0.37, 0, 0.36, ed, 0); if (M.far) return; const w = Math.floor(noise(seed, 5) * 3);
    P(-0.34, 0.34, 0.18, 0.335, [0x78b6cf, 0xe59a52, 0x9a86c0][w], 0.004); P(-0.34, 0.34, 0.03, 0.18, [0x3f8a55, 0x2f7f9c, 0x3f8a55][w], 0.004); const D = (x: number, y: number, r: number, hex: number, k = 6) => { M.paint(hex, 0.6); for (let i = 0; i < k; i++) { const a = (i / k) * TAU, b = ((i + 1) / k) * TAU; M.tri([x, y, 0.009], [x + Math.cos(a) * r, y + Math.sin(a) * r, 0.009], [x + Math.cos(b) * r, y + Math.sin(b) * r, 0.009]); } };
    D(w === 1 ? 0 : 0.2, 0.24, 0.045, 0xd9372a); if (w === 0) { D(-0.12, 0.17, 0.07, 0x2458a0); M.paint(0x2f9a6a, 0.6); for (let i = 0; i < 5; i++) { const a = 1.9 + i * 0.3; M.tri([-0.1, 0.16, 0.012], [-0.1 + Math.cos(a) * 0.17, 0.16 + Math.sin(a) * 0.17, 0.012], [-0.1 + Math.cos(a + 0.2) * 0.17, 0.16 + Math.sin(a + 0.2) * 0.17, 0.012]); } } else if (w === 1) { M.paint(0x5a2f1c, 0.7); M.quad([-0.2, 0.1, 0.01], [0.02, 0.1, 0.01], [0.07, 0.15, 0.01], [-0.26, 0.15, 0.01]); M.paint(0xf3ead2, 0.7); M.tri([-0.12, 0.155, 0.012], [0.0, 0.155, 0.012], [-0.1, 0.31, 0.012]); } else for (const [x, y] of [[-0.18, 0.12], [0, 0.1], [0.17, 0.13]]) { D(x, y, 0.055, 0xd9558a, 5); D(x, y, 0.02, 0xf2c94c, 4); } };
  M.kind('main'); M.sub(0, 0.44, -1.06, Math.PI, 0.18, 0, plate); if (M.far) { M.paint(bd, 0.6); M.box(0, 0.5, 0.45, 0.12, 0.4, 0.9, 'y'); return; }
  M.kind('detail');
  // frame, bar, saddle, chain guard, hub
  M.paint(0x23262a, 0.4, 'plain', 0.3); for (const s of [-1, 1]) { M.bar([s * 0.3, 0.42, -0.3], [0, 0.42, 0.36], 0.02, 4); M.bar([s * 0.05, 0.36, 1.06], [s * 0.05, 0.84, 0.88], 0.014, 4); } M.bar([0, 0.42, 0.36], [0, 0.98, 0.2], 0.018, 4); M.bar([0, 0.42, 0.36], [0, 0.86, 0.86], 0.02, 4); M.bar([0, 0.92, 0.24], [0, 0.94, 0.84], 0.018, 4); M.bar([0, 0.84, 0.88], [0, 1.08, 0.78], 0.016, 4); M.bar([-0.46, 0.36, -0.6], [0.46, 0.36, -0.6], 0.022, 4);
  M.paint(CHROME, 0.3, 'plain', 0.8); M.bar([-0.28, 1.1, 0.68], [0.28, 1.1, 0.68], 0.013, 4); M.bar([-0.28, 1.1, 0.68], [-0.3, 1.09, 0.54], 0.013, 4); M.bar([0.28, 1.1, 0.68], [0.3, 1.09, 0.54], 0.013, 4); M.lathe(0.1, 1.11, 0.68, [[0.035, 0], [0.03, 0.03], [0, 0.045]], 6); M.paint(0x3a241c, 0.6); M.box(0, 0.99, 0.18, 0.18, 0.06, 0.28); M.paint(h1, 0.5); M.box(0, 0.76, 1.03, 0.09, 0.03, 0.4); M.box(0, 0.34, 0.1, 0.03, 0.14, 0.6);
  // hood edging, side flowers, seat piping, tassels
  M.paint(ed, 0.6, 'cloth'); const F = H[n]; for (let j = 0; j < 6; j++) { const a = F[j], b = F[j + 1], q = Math.cos(a1) * 0.07, w = Math.sin(a1) * 0.07; M.quad([a[0], a[1] - q, a[2] - w + 0.012], [b[0], b[1] - q, b[2] - w + 0.012], [b[0], b[1] + 0.006, b[2] + 0.012], [a[0], a[1] + 0.006, a[2] + 0.012], { both: true }); }
  if (up) for (const s of [-1, 1]) { const x = s * 0.437; for (const [yy, zz, r, c] of [[1.24, -0.86, 0.085, ed], [1.24, -0.86, 0.04, h1 === ed ? h0 : 0xe9e2d0], [1.42, -0.66, 0.05, ed]] as const) { M.paint(c, 0.6); disc(M, x + s * (r < 0.05 ? 0.004 : 0), yy, zz, r, s, 8); } }
  M.paint(ed, 0.6); for (const s of [-1, 1]) { side(M, s, 0.423, -0.96, -0.36, 0.54, 0.575); M.quad([s > 0 ? 0.424 : -0.424, 0.62, s > 0 ? -0.48 : -0.8], [s > 0 ? 0.424 : -0.424, 0.62, s > 0 ? -0.8 : -0.48], [s > 0 ? 0.424 : -0.424, 0.84, s > 0 ? -0.72 : -0.56], [s > 0 ? 0.424 : -0.424, 0.84, s > 0 ? -0.56 : -0.72]); } M.paint(0xe9e2d0, 0.7); M.box(0, 0.845, -0.29, 0.78, 0.025, 0.03); for (let i = 0; i < 5; i++) { M.paint([0xd9372a, 0xe5b63a, 0x2f9a6a][i % 3], 0.8); const x = -0.32 + i * 0.16; M.tri([x - 0.03, 0.43, -1.03], [x, 0.33, -1.02], [x + 0.03, 0.43, -1.03], true); }
}
