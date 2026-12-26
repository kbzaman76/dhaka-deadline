/** Facade work shared by the office towers of Motijheel: outlines, bands, fins, glass, and the small mess on real fronts. */
import type { Layer, Mesher } from '../../structures/mesh';

export type P2 = [number, number];
/** Corners run left to right seen from outside, starting at the front left. */
export const rect = (w: number, d: number, x = 0, z = 0): P2[] => [[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]];
export const ngon = (n: number, r: number, x = 0, z = 0, a0 = 0): P2[] => Array.from({ length: n }, (_, i) => { const a = a0 + ((i - 0.5) / n) * Math.PI * 2; return [x + Math.sin(a) * r, z + Math.cos(a) * r]; });
/** Runs fn once per side with the frame on that side: middle of the edge, +Z out, X to the right. */
export function sides(M: Mesher, p: P2[], y: number, fn: (w: number, i: number) => void, open = false) {
  for (let i = 0; i < p.length - (open ? 1 : 0); i++) { const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length]; M.sub((ax + bx) / 2, y, (az + bz) / 2, Math.atan2(az - bz, bx - ax), 0, 0, () => fn(Math.hypot(bx - ax, bz - az), i)); }
}
/** Flat lid (or floor) over a convex outline. */
export function lid(M: Mesher, p: P2[], y: number, under = false) {
  for (let i = 1; i < p.length - 1; i++) { const a = p[0], b = p[i], c = p[i + 1]; if (under) M.tri([a[0], y, a[1]], [c[0], y, c[1]], [b[0], y, b[1]]); else M.tri([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]]); }
}
export const flat = (M: Mesher, x0: number, x1: number, y0: number, y1: number, z = 0) => M.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
export const wallOf = (M: Mesher, p: P2[], y0: number, y1: number) => sides(M, p, 0, (w) => flat(M, -w / 2, w / 2, y0, y1));
export const coat = (M: Mesher, hex: number, layer: Layer = 'plaster', rough = 0.9) => M.paint(hex, rough, layer);
export const glass = (M: Mesher, hex = 0x33424a, metal = 0.25) => M.paint(hex, 0.2, 'plain', metal);
/** n storeys of spandrel: each a slab front standing d out from the glass, f of the storey high, starting at `at` of it. */
export function bands(M: Mesher, w: number, y0: number, h: number, n: number, f: number, d: number, o: { at?: number; ext?: number } = {}) {
  const s = h / n; for (let i = 0; i < n; i++) M.box(0, y0 + (i + (o.at ?? 0)) * s, d / 2, w + 2 * (o.ext ?? 0), f * s, d, M.far ? 'zxXY' : 'zxX');
}
/** Upright fins at the bay lines. edge: also at both ends. */
export function fins(M: Mesher, w: number, y0: number, h: number, n: number, fw: number, d: number, edge = true) {
  for (let i = edge ? 0 : 1; i <= (edge ? n : n - 1); i++) M.box(-w / 2 + (i * w) / n, y0, d / 2, fw, h, d, 'zyY');
}
const seed = (a: number, b: number, c: number) => { const s = Math.sin(a * 12.99 + b * 78.23 + c * 37.7) * 43758.5; return s - Math.floor(s); };
/** Close up only: curtains, open panes and air conditioners, so no two windows are the same. y..y+h is the window field, sill and top as part of a storey. */
export function life(M: Mesher, w: number, y0: number, h: number, n: number, bays: number, sill: number, top: number, sd: number, o: { ac?: number; z?: number; max?: number } = {}) {
  if (M.far) return; M.kind('detail');
  const s = h / n, b = w / bays, z = o.z ?? 0.02, up = Math.min(n, o.max ?? 9);
  for (let i = 0; i < up; i++) for (let j = 0; j < bays; j++) {
    const r = seed(i, j, sd), x = -w / 2 + (j + 0.5) * b, a = y0 + (i + sill) * s, c = y0 + (i + top) * s;
    if (r < 0.2) { M.paint([0xcfc6ae, 0xa9b4b0, 0xb99e78, 0xd9d6cc][(r * 20) | 0], 0.95, 'cloth'); flat(M, x - b * 0.42, x + b * 0.42, a + (c - a) * (r * 2), c, z); }
    else if (r > 1 - (o.ac ?? 0.16)) { M.paint(0xd6d4cb, 0.7, 'metal'); M.box(x, a - 0.1, z + 0.2, 0.8, 0.52, 0.36, 'z'); M.paint(0x4a4d4c, 0.8, 'louver'); flat(M, x - 0.3, x + 0.14, a - 0.04, a + 0.36, z + 0.385); }
  }
  M.kind('main');
}
/** Window with a frame drawn on a solid wall: dark pane, sill, hood. */
export function pane(M: Mesher, x: number, y: number, w: number, h: number, frame: number, z = 0) {
  glass(M, 0x2f3b40); flat(M, x - w / 2, x + w / 2, y, y + h, z + 0.02); if (M.far) return;
  coat(M, frame, 'plain'); M.box(x, y - 0.08, z + 0.06, w + 0.2, 0.08, 0.14, 'z'); M.box(x, y + h, z + 0.1, w + 0.2, 0.08, 0.22, 'z'); M.box(x, y, z + 0.03, 0.06, h, 0.05, 'zyY');
}
/** Roof with a low wall round it, seen from the street as one more band. */
export function crown(M: Mesher, p: P2[], y: number, h: number, t = 0.25) {
  sides(M, p, y, (w) => { flat(M, -w / 2, w / 2, 0, h); if (!M.far) { M.quad([w / 2, 0.05, -t], [-w / 2, 0.05, -t], [-w / 2, h, -t], [w / 2, h, -t]); M.quad([-w / 2, h, 0], [w / 2, h, 0], [w / 2, h, -t], [-w / 2, h, -t]); } });
  lid(M, p, y + 0.05);
}
/** Lift house, water tank and mast on top of a tower. */
export function roofBits(M: Mesher, y: number, x: number, z: number, w: number, d: number, h: number, hex: number, mast = 0) {
  coat(M, hex); M.box(x, y, z, w, h, d, 'y'); coat(M, 0x8f8a7e, 'concrete'); M.box(x, y + h, z, w + 0.5, 0.22, d + 0.5);
  if (!M.far) { M.kind('detail'); M.paint(0x24282a, 0.8, 'metal'); for (const s of [-1, 1]) M.cyl(x + s * w * 0.24, y + h + 0.22, z, 0.6, 0.6, 1.3, 10); M.kind('main'); }
  if (mast) { M.paint(0xb9bdbd, 0.5, 'metal', 0.4); M.bar([x, y + h, z], [x, y + h + mast, z], 0.09, 4); M.paint(0xb8402f, 0.7); M.bar([x, y + h + mast * 0.6, z], [x, y + h + mast * 0.75, z], 0.1, 4); }
}
