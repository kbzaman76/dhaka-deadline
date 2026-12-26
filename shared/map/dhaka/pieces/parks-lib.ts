/** Small drawing helpers shared by the parks and the court pieces. Everything here faces local +Z with the wall plane at z = 0. */
import type { Mat } from '../../types';
import type { Layer, Mesher, V } from '../../structures/mesh';

export const TAU = Math.PI * 2;
/** Repeatable noise in 0..1. */
export const hash = (i: number, s = 0) => { const q = Math.sin(i * 127.1 + s * 311.7 + 7.3) * 43758.5453; return q - Math.floor(q); };
export const front = (M: Mesher, x0: number, x1: number, y0: number, y1: number, z: number, both = false) => M.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], both ? { both } : undefined);

/** Opening heads: 0 flat, 1 round, 2 pointed, 3 shallow. */
export const headRise = (kind: number, w: number) => (kind === 1 ? w / 2 : kind === 2 ? w * 0.66 : kind === 3 ? w * 0.2 : 0);
export function headAt(kind: number, u: number) {
  const a = Math.min(1, Math.abs(u));
  if (kind === 0) return 0;
  if (kind === 2) { const x = a * 0.5 + 0.5; return Math.sqrt(Math.max(0, 1 - x * x)) / 0.866; }
  if (kind === 3) return 1 - a * a;
  return Math.sqrt(1 - a * a);
}
/** Filled shape of an opening standing on y, centred on x. */
export function hole(M: Mesher, x: number, y: number, w: number, h: number, kind: number, z: number, n = 8) {
  const r = Math.min(headRise(kind, w), h * 0.8), s = h - r; if (!kind) { front(M, x - w / 2, x + w / 2, y, y + h, z); return; }
  if (M.far) n = 4;
  front(M, x - w / 2, x + w / 2, y, y + s, z);
  for (let i = 0; i < n; i++) { const a = -1 + (2 * i) / n, b = -1 + (2 * (i + 1)) / n; M.quad([x + (a * w) / 2, y + s, z], [x + (b * w) / 2, y + s, z], [x + (b * w) / 2, y + s + headAt(kind, b) * r, z], [x + (a * w) / 2, y + s + headAt(kind, a) * r, z]); }
}
/** Raised moulding round an opening: t wide, e proud. */
export function surround(M: Mesher, x: number, y: number, w: number, h: number, kind: number, t: number, e: number, sill = true, n = 8) {
  const r = Math.min(headRise(kind, w), h * 0.8), s = h - r;
  for (const q of [-1, 1]) M.box(x + q * (w / 2 + t / 2), y, e / 2, t, s, e, 'zyY');
  if (!kind) M.box(x, y + h, e / 2, w + t * 2, t, e, 'z');
  else for (let i = 0; i < n; i++) {
    const P = (u: number, g: number): V => [x + u * (w / 2 + g), y + s + headAt(kind, u) * (r + g), e], a = -1 + (2 * i) / n, b = -1 + (2 * (i + 1)) / n, A = P(a, 0), B = P(b, 0), C = P(b, t), D = P(a, t);
    M.quad(A, B, C, D); M.quad(D, C, [C[0], C[1], 0], [D[0], D[1], 0]);
  }
  if (sill) M.box(x, y - 0.1, e / 2 + 0.04, w + t * 2 + 0.12, 0.1, e + 0.08, 'z');
}
/** Flat disc standing upright. */
export function discZ(M: Mesher, x: number, y: number, r: number, z: number, n = 12, both = false, squash = 1) {
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; M.tri([x, y, z], [x + Math.cos(a) * r * squash, y + Math.sin(a) * r, z], [x + Math.cos(b) * r * squash, y + Math.sin(b) * r, z], both); }
}
/** Flat disc lying down, seen from above. */
export function discY(M: Mesher, x: number, y: number, z: number, r: number, n = 20) {
  if (M.far) n = Math.min(n, 10);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; M.tri([x, y, z], [x + Math.sin(a) * r, y, z + Math.cos(a) * r], [x + Math.sin(b) * r, y, z + Math.cos(b) * r]); }
}
/** Standing or striding person as flat relief, feet at y. */
export function reliefMan(M: Mesher, x: number, y: number, h: number, z: number, v: number) {
  const w = h * 0.24, q = v < 0.5 ? 1 : -1;
  M.quad([x - w * 0.5, y, z], [x + w * 0.5, y, z], [x + w * 0.72, y + h * 0.78, z], [x - w * 0.72, y + h * 0.78, z]);
  discZ(M, x, y + h * 0.89, h * 0.1, z, 6);
  if (v > 0.35) M.quad([x + q * w * 0.4, y + h * 0.6, z], [x + q * w * 0.75, y + h * 0.55, z], [x + q * w * 1.5, y + h * 1.12, z], [x + q * w * 1.15, y + h * 1.15, z], { both: true });
}
export const paintMat = (M: Mesher, m: Mat, tint = 1, layer?: Layer) => M.mat(m, tint, layer);
