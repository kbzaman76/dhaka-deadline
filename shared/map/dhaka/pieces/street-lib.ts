/** Small drawing helpers shared by the street pieces. Vehicles look along +Z, their left side (doors, in Bangladesh) is +X. */
import type { Layer, Mesher, V } from '../../structures/mesh';

export const TAU = Math.PI * 2;
/** Bars and rounds thinner than the far limit are kept as well while this is on. */
export const keep = (M: Mesher, on: boolean) => { (M as unknown as { force: boolean }).force = on; };
/** Cheap repeatable noise from a seed. */
export const noise = (s: number, i: number) => { const v = Math.sin(s * 91.17 + i * 47.853) * 24634.6345; return v - Math.floor(v); };
export const pick = <T>(l: readonly T[], s: number, i = 0): T => l[Math.floor(noise(s, i) * l.length) % l.length];

export const RUBBER = 0x1d1c1b, IRON = 0x33363a, CHROME = 0xb9bdbf;
export const TARPS = [0x34618f, 0xc06a34, 0x34618f, 0x46785a, 0x8b9091];
export const FRUIT = [0xd9862b, 0xc23b2c, 0x6f9b3a, 0xe2c04a, 0x7d3350, 0xd4a52c];
export const CLOTH = [0xb8432f, 0x2f6ea1, 0xe2ad45, 0x4a8f63, 0xe8dfcc, 0xc46a8a, 0x6d4f8c, 0xd97d3a, 0x3a3d44, 0x7fa8b8];
export const PACK = [0xd63a2c, 0xe8a51f, 0x2c6fb0, 0x3c9a4c, 0xc93d78, 0xe9e2d2, 0xe0652a, 0x6a3f8f];

/** Upright rectangle on the side plane |x|, facing out (s = 1 left, -1 right). */
export function side(M: Mesher, s: number, x: number, z0: number, z1: number, y0: number, y1: number, both = false) { slant(M, s, x, z0, z1, z0, z1, y0, y1, both); }
/** The same with its own ends at the bottom and at the top. */
export function slant(M: Mesher, s: number, x: number, a0: number, a1: number, b0: number, b1: number, y0: number, y1: number, both = false) {
  if (s > 0) M.quad([x, y0, a1], [x, y0, a0], [x, y1, b0], [x, y1, b1], { both }); else M.quad([-x, y0, a0], [-x, y0, a1], [-x, y1, b1], [-x, y1, b0], { both });
}
/** Rectangle across the vehicle at z, facing forward (f = 1) or back; it may lean: z1 is where its top edge is. */
export function across(M: Mesher, f: number, x0: number, x1: number, y0: number, y1: number, z: number, z1 = z, both = false) {
  if (f > 0) M.quad([x0, y0, z], [x1, y0, z], [x1, y1, z1], [x0, y1, z1], { both }); else M.quad([x1, y0, z], [x0, y0, z], [x0, y1, z1], [x1, y1, z1], { both });
}
/** Flat sheet looking up. */
export function flat(M: Mesher, x0: number, x1: number, z0: number, z1: number, y: number, both = false) { M.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], { both }); }
/** Skin over rows of points: each row goes from the right side (-X) over the top to the left, rows follow along +Z. */
export function loft(M: Mesher, rows: V[][], both = false) { for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) M.quad(rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1], rows[i][j], { both }); }
/** Filled round plate of n corners (even) on a plane of constant x, facing s. */
export function disc(M: Mesher, x: number, y: number, z: number, r: number, s: number, n = 10) {
  const P = (i: number): V => { const a = (i / n) * TAU; return [x, y + Math.cos(a) * r, z - s * Math.sin(a) * r]; };
  for (let i = 1; i + 2 < n; i += 2) M.quad(P(0), P(i + 2), P(i + 1), P(i));
}
/** Road wheel: tread, dark wall and a pale hub. From afar only a dark plate. */
export function tyre(M: Mesher, s: number, x: number, z: number, r: number, w: number, hub = 0x8d8a82) {
  if (M.far) { if (r > 0.28) { M.paint(RUBBER, 0.95); keep(M, true); disc(M, s * x, r, z, r, s, 6); keep(M, false); } return; }
  const n = 12, P = (i: number, X: number): V => { const a = (i / n) * TAU; return [X, r + Math.cos(a) * r, z - Math.sin(a) * r]; }, a = s * x, b = s * (x - w);
  M.paint(RUBBER, 0.95); for (let i = 0; i < n; i++) { if (s > 0) M.quad(P(i, a), P(i, b), P(i + 1, b), P(i + 1, a)); else M.quad(P(i + 1, a), P(i + 1, b), P(i, b), P(i, a)); }
  disc(M, a, r, z, r, s, 12); M.paint(hub, 0.6, 'metal'); disc(M, a + s * 0.008, r, z, r * 0.56, s, 10); M.paint(0x3b3934, 0.8); disc(M, a + s * 0.014, r, z, r * 0.2, s, 6);
}
/** Thin wheel of a cycle: rim ring, some spokes. The plane of the wheel is x = const. */
export function cycle(M: Mesher, x: number, y: number, z: number, r: number, spokes = 5, rim = 0x9a968c) {
  if (M.far) { M.paint(0x4b4944, 0.9); keep(M, true); disc(M, x, y, z, r, 1, 6); disc(M, x, y, z, r, -1, 6); keep(M, false); return; }
  const n = 12, t = 0.045, w = 0.018, P = (i: number, R: number, X: number): V => { const a = (i / n) * TAU; return [x + X, y + Math.cos(a) * R, z - Math.sin(a) * R]; };
  M.paint(RUBBER, 0.9);
  for (let i = 0; i < n; i++) { M.quad(P(i, r, w), P(i, r, -w), P(i + 1, r, -w), P(i + 1, r, w)); M.quad(P(i + 1, r, w), P(i + 1, r - t, w), P(i, r - t, w), P(i, r, w)); M.quad(P(i, r, -w), P(i, r - t, -w), P(i + 1, r - t, -w), P(i + 1, r, -w)); }
  M.paint(rim, 0.5, 'plain', 0.5); for (let i = 0; i < spokes; i++) { const a = (i / spokes) * Math.PI + 0.3; M.bar([x, y - Math.cos(a) * (r - t), z - Math.sin(a) * (r - t)], [x, y + Math.cos(a) * (r - t), z + Math.sin(a) * (r - t)], 0.006, 3); }
  M.bar([x - 0.04, y, z], [x + 0.04, y, z], 0.03, 5);
}
/** Text on a side plane. */
export function sideSign(M: Mesher, s: number, text: string, x: number, y: number, z: number, w: number, h: number) { M.sub(s * x, y, z, (s * Math.PI) / 2, 0, 0, () => M.sign(text, 0, 0, 0, w, h)); }
/** Dull scratches where the paint has gone: thin strips along the side of a vehicle. */
export function scrapes(M: Mesher, s: number, x: number, z0: number, z1: number, y0: number, y1: number, n: number, seed: number) {
  if (M.far) return;
  for (let i = 0; i < n; i++) {
    const c = noise(seed, i * 5), l = 0.18 + noise(seed, i * 5 + 1) ** 2 * 1.3, h = 0.025 + noise(seed, i * 5 + 2) * 0.06, z = z0 + c * Math.max(0.05, z1 - z0 - l), y = y0 + noise(seed, i * 5 + 3) ** 0.8 * (y1 - y0 - h), t = noise(seed, i * 5 + 4);
    if (t < 0.55) M.mat('metalRust', 0.75 + t * 0.5); else M.paint(t < 0.8 ? 0x8f897c : 0x5b5148, 0.8, 'concrete');
    slant(M, s, x + 0.006 + (i % 4) * 0.0012, z, z + l, z + 0.03 + h * 0.6, z + l - 0.05, y, y + h);
  }
}
/** Cloth roof hung between four points with a belly: hems along x at z0 (height y0) and z1 (height y1). */
export function tarp(M: Mesher, x0: number, x1: number, z0: number, y0: number, z1: number, y1: number, hex: number, o: { sag?: number; n?: number; hem?: number; layer?: Layer } = {}) {
  const n = M.far ? 1 : o.n ?? 4, m = M.far ? 1 : 2, sag = M.far ? 0 : o.sag ?? 0.09, P = (i: number, j: number): V => { const u = i / n, v = j / m; return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * v - Math.sin(u * Math.PI) * sag * (0.6 + 0.4 * Math.sin(v * Math.PI)), z0 + (z1 - z0) * v]; };
  M.paint(hex, 0.92, o.layer ?? 'cloth');
  const up = z1 > z0; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); if (up) M.quad(d, c, b, a, { both: true }); else M.quad(a, b, c, d, { both: true }); }
  if (o.hem) for (let i = 0; i < n; i++) { const a = P(i, m), b = P(i + 1, m); M.quad([a[0], a[1] - o.hem * (i % 2 ? 1 : 0.8), a[2]], [b[0], b[1] - o.hem * (i % 2 ? 0.8 : 1), b[2]], b, a, { both: true }); }
}
/** Big street umbrella on a pole standing at x,z. */
export function brolly(M: Mesher, x: number, z: number, h: number, r: number, c0: number, c1: number, tilt = 0.06) {
  M.kind('main'); M.sub(x, 0, z, 0, tilt, tilt * 0.6, () => {
    const n = 8, P = (i: number, R: number, y: number): V => [Math.sin((i / n) * TAU) * R, y, Math.cos((i / n) * TAU) * R];
    M.paint(0x6c6a64, 0.6, 'metal'); M.bar([0, 0, 0], [0, h, 0], 0.026, 4);
    for (let i = 0; i < n; i++) { M.paint(i % 2 ? c1 : c0, 0.9, 'cloth'); M.quad(P(i, r, h - r * 0.34), P(i + 1, r, h - r * 0.34), P(i + 1, 0.02, h + 0.04), P(i, 0.02, h + 0.04), { both: true }); if (!M.far) M.quad(P(i, r * 1.01, h - r * 0.34 - 0.13), P(i + 1, r * 1.01, h - r * 0.34 - 0.13), P(i + 1, r, h - r * 0.34), P(i, r, h - r * 0.34), { both: true }); }
  });
}
/** Glass jar with a coloured lid and something in it. */
export function jar(M: Mesher, x: number, y: number, z: number, r: number, h: number, fill: number, lid: number) { M.paint(fill, 0.35); M.cyl(x, y, z, r, r, h * 0.82, 6, 0); M.paint(lid, 0.5); M.cyl(x, y + h * 0.82, z, r * 0.92, r * 0.86, h * 0.18, 6, 1); }
/** Rounded heap of fruit or snacks. */
export function mound(M: Mesher, x: number, y: number, z: number, r: number, h: number, hex: number, n = 7) { M.paint(hex, 0.8, 'plaster'); M.lathe(x, y, z, [[r, 0], [r * 0.78, h * 0.5], [r * 0.34, h * 0.9], [0, h]], n, false, x * 5 + z); }
/** Lumpy load under a sheet: a box with a raised, uneven middle. */
export function load(M: Mesher, w: number, l: number, y: number, h: number, seed: number, z = 0) {
  const n = M.far ? 2 : 5, rows: V[][] = [];
  for (let i = 0; i <= n; i++) { const t = -1 + (2 * i) / n, e = 1 - Math.abs(t) ** 4 * 0.45, H = h * e * (0.86 + noise(seed, i) * 0.28), W = (w / 2) * (0.94 + noise(seed, i + 20) * 0.1), Z = z + (t * l) / 2; rows.push([[-W, y, Z], [-W * 0.98, y + H * 0.62, Z], [-W * 0.55, y + H, Z], [W * 0.5, y + H * (0.9 + noise(seed, i + 9) * 0.12), Z], [W * 0.97, y + H * 0.58, Z], [W, y, Z]]); }
  loft(M, rows); for (const [i, f] of [[0, -1], [n, 1]]) { const r = rows[i]; for (let j = 0; j < 2; j++) { const a = r[j], b = r[5 - j], c = r[4 - j], d = r[j + 1]; if (f > 0) M.quad(a, b, c, d); else M.quad(b, a, d, c); } }
}
