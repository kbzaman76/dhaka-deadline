/** Shorthand shared by the campus landmarks. */
import type { Mat } from '../../types';
import { K, prop, rail, type Look, type Opt } from '../../structures/kit';

/** Box between ranges: x0..x1, y0..y1, z0..z1. */
export const B = (k: K, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: Mat, o?: Opt) => k.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, m, o);
export const D = (k: K, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: Mat, o?: Opt) => k.deco((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, m, o);
export type Style = 'windows' | 'fins' | 'louvres' | 'arched' | 'verandas' | 'grid' | 'glass' | 'ribs';
const STYLES: Style[] = ['windows', 'fins', 'louvres', 'arched', 'verandas', 'grid', 'glass', 'ribs'];
/** Whole facade of a closed building in one prop: the frame k stands on the wall, +Z out. */
export const face = (k: K, w: number, h: number, storeys: number, bays: number, style: Style, m: Mat, o: { dep?: number; y?: number; v?: number; trim?: Mat; tint?: number } = {}) =>
  k.prop('campus-face', 0, 0, 0, 0, 1, { a: [w, h, storeys, bays, STYLES.indexOf(style), o.dep ?? 0.3, o.y ?? 0, o.v ?? 0], m, t: o.trim, tint: o.tint });
/** Closed box building with the same kind of facade on the sides asked for: bays front, back, left, right (0 = plain wall). */
export function mass(k: K, x: number, y: number, z: number, w: number, h: number, d: number, m: Mat, storeys: number, bays: [number, number, number, number], style: Style, o: Parameters<typeof face>[7] & { parapet?: number } = {}) {
  const f = k.at(x, y, z), t = o.tint; f.box(0, 0, 0, w, h, d, m, t ? { tint: t } : undefined);
  const s: [K, number][] = [[f.at(0, 0, d / 2), w], [f.at(0, 0, -d / 2, Math.PI), w], [f.at(-w / 2, 0, 0, -Math.PI / 2), d], [f.at(w / 2, 0, 0, Math.PI / 2), d]];
  s.forEach(([q, l], i) => { if (bays[i]) face(q, l, h - (o.y ?? 0), storeys, bays[i], style, m, o); });
  const p = o.parapet ?? 0.8; if (p) { const e = t ? { tint: t } : undefined; f.box(0, h, d / 2 - 0.1, w, p, 0.2, m, e); f.box(0, h, -d / 2 + 0.1, w, p, 0.2, m, e); f.box(-w / 2 + 0.1, h, 0, 0.2, p, d - 0.4, m, e); f.box(w / 2 - 0.1, h, 0, 0.2, p, d - 0.4, m, e); }
}
export function hedge(k: K, x: number, z: number, len: number, rot = 0, h = 0.85, d = 0.7) { k.prop('campus-hedge', x, 0, z, rot, 1, { a: [len, h, d] }); k.hide(x, 0, z, len, h * 0.92, d, 'thatch', { soft: true, rot }); }
export function palm(k: K, x: number, z: number, h = 9) { k.prop('campus-palm', x, 0, z, k.r() * 6, 1, { a: [h] }); k.hide(x, 0, z, 0.46, h, 0.46, 'wood'); }
export const lawn = (k: K, x: number, z: number, w: number, d: number, tint?: number) => k.prop('campus-lawn', x, 0, z, 0, 1, { a: [w, d], tint });
/** Low brick wall with iron bars: stops walking, not looking. */
export function railing(k: K, x: number, z: number, len: number, rot = 0, h = 1.9, m: Mat = 'brick') { k.prop('campus-railing', x, 0, z, rot, 1, { a: [len, h], m }); k.hide(x, 0, z, len, 0.65, 0.26, m, { rot }); k.hide(x, 0.65, z, len, h - 0.65, 0.08, 'metal', { soft: true, rot }); }
export function pier(k: K, x: number, z: number, h = 2.6, s = 0.6, m: Mat = 'brick') { k.prop('campus-pier', x, 0, z, 0, 1, { a: [h, s], m }); k.hide(x, 0, z, s, h + 0.3, s, m); }
/** Straight open stair going up toward local +Z from (x, y, z0) with side rails. */
export function flight(k: K, x: number, y: number, z0: number, w: number, rise: number, run: number, m: Mat, o: { rot?: number; rails?: boolean; hang?: boolean } = {}) {
  const f = k.at(x, y, z0, o.rot ?? 0); f.ramp(0, 0, run / 2, w, rise, run, m, { text: o.hang ? '#flight' : '#steps' });
  if (o.rails) for (const s of [-1, 1]) f.prop('railslope', s * (w / 2 - 0.05), 0, 0, 0, 1, { a: [run, rise], m: 'metal' });
}
/** Broad outside steps rising toward -Z, ending flush with a platform edge at z. */
export const steps = (k: K, x: number, z: number, w: number, rise: number, run: number, m: Mat, y = 0, rot = 0) => { const f = k.at(x, y, z, rot + Math.PI); f.ramp(0, 0, -run / 2, w, rise, run, m, { text: '#steps' }); };
/** Flat roof on thin posts: a covered way along local X. */
export function walkway(k: K, len: number, w: number, h: number, m: Mat = 'concrete') {
  k.box(0, h, 0, len, 0.18, w, m); k.deco(0, 0, 0, len, 0.1, w - 0.2, 'tile'); const n = Math.max(1, Math.round(len / 3.4));
  for (let i = 0; i <= n; i++) for (const s of [-1, 1]) k.box(-len / 2 + 0.2 + (i * (len - 0.4)) / n, 0, s * (w / 2 - 0.2), 0.1, h, 0.1, 'metal');
}
export const sign = (k: K, text: string, x: number, y: number, z: number, w: number, h: number, rot = 0, d = 0.08) => k.deco(x, y, z, w, h, d, 'signage', { text, rot });
/** Wall with plain doorways: frame like wall(), outer face z = 0. holes: centre, width, height. */
export function pierced(k: K, w: number, y: number, h: number, holes: [number, number, number?][], m: Mat, t = 0.24, arch: Mat | false = 'plasterWhite') {
  let x = -w / 2; const seg = (a: number, b: number) => { if (b - a > 0.02) k.box((a + b) / 2, y, -t / 2, b - a, h, t, m); };
  for (const [c, q, hh = 2.5] of holes) { seg(x, c - q / 2); k.box(c, y + hh, -t / 2, q, h - hh, t, m); k.door(c, y, 0, q, t); if (arch) k.prop('campus-doorway', c, y, 0, 0, 1, { a: [q, hh, t], m: arch }); x = c + q / 2; } seg(x, w / 2);
}
/** White pierced parapet, waist high, that stops people but not bullets. */
export function lattice(k: K, x: number, y: number, z: number, len: number, rot = 0, h = 0.95, plain = false, m: Mat = 'plasterWhite') { k.prop('campus-lattice', x, y, z, rot, 1, { a: [len, h, 1.6], m, t: plain ? 'plain' : undefined }); k.hide(x, y, z, len, h, 0.2, m, { rot, soft: true }); }
export { prop, rail };
export const CREAM: Look = { wall: 'plasterCream', trim: 'plasterWhite', wood: 'woodDark', bars: false };
export const RED: Look = { wall: 'brickDark', trim: 'plasterWhite', wood: 'woodDark' };
export const GREY: Look = { wall: 'concrete', trim: 'concrete', wood: 'woodDark', plain: true };
