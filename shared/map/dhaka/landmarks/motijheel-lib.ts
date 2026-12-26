/** Shorthand shared by the Motijheel landmarks. */
import type { Mat } from '../../types';
import { K, T, bulb, prop, rail, slabHole, type Look, type Opt } from '../../structures/kit';

export type Hole = [number, number, number, number]; // x0, x1, z0, z1
/** Box between ranges: x0..x1, y0..y1, z0..z1. */
export const B = (k: K, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: Mat, o?: Opt) => k.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, m, o);
export const D = (k: K, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: Mat, o?: Opt) => k.deco((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, m, o);
export const sign = (k: K, text: string, x: number, y: number, z: number, w: number, h: number, rot = 0) => k.deco(x, y, z, w, h, 0.09, 'signage', { text, rot });
/** One-piece tower: the drawn piece and a plain solid behind it. */
export function tower(k: K, name: string, a: number[], solids: number[][], o: { y?: number } = {}) { k.prop('motijheel-' + name, 0, o.y ?? 0, 0, 0, 1, { a }); for (const [x, y, z, w, h, d, r] of solids) k.hide(x, y, z, w, h, d, 'concrete', r ? { rot: r } : undefined); }

/** Storey of wall with one long open window strip between a solid spandrel and a lintel. k is on the outer face, +Z out. doors: x centre and width, cut to the floor. */
export function ribbon(k: K, w: number, y: number, h: number, m: Mat, o: { sill?: number; head?: number; t?: number; doors?: [number, number][]; bay?: number; fin?: number; finD?: number; finM?: Mat; tint?: number } = {}) {
  const sill = o.sill ?? 0.92, head = o.head ?? 2.45, t = o.t ?? T, e = o.tint ? { tint: o.tint } : undefined, bay = o.bay ?? 2; k.box(0, y + head, -t / 2, w, h - head, t, m, e);
  let x0 = -w / 2; const seg = (x1: number) => { const l = x1 - x0; if (l < 0.05) return; k.box((x0 + x1) / 2, y, -t / 2, l, sill, t, m, e); if (o.fin !== 0) k.prop('motijheel-fins', (x0 + x1) / 2, y, -t, 0, 1, { a: [l, sill, head, Math.max(1, Math.round(l / bay)), o.fin ?? 0.16, t + (o.finD ?? 0.1)], m: o.finM ?? m, tint: o.tint }); };
  for (const [x, dw] of [...(o.doors ?? [])].sort((a, b) => a[0] - b[0])) { seg(x - dw / 2); k.door(x, y, 0, dw, t); x0 = x + dw / 2; } seg(w / 2);
}
/** ribbon() on all four sides of a storey; doors per side: front, back, left, right, null for a side of plain wall. x runs left to right seen from outside. */
export function ribbons(k: K, w: number, d: number, y: number, h: number, m: Mat, doors: ([number, number][] | null)[], o: Parameters<typeof ribbon>[5] = {}) {
  const f: [K, number][] = [[k.at(0, 0, d / 2), w], [k.at(0, 0, -d / 2, Math.PI), w], [k.at(-w / 2, 0, 0, -Math.PI / 2), d - 2 * T], [k.at(w / 2, 0, 0, Math.PI / 2), d - 2 * T]]; f.forEach(([q, l], i) => { if (doors[i]) ribbon(q, l, y, h, m, { ...o, doors: doors[i]! }); else q.box(0, y, -T / 2, l, h, T, m, o.tint ? { tint: o.tint } : undefined); });
}
/**
 * Stair flight number i in a two-lane stair: lanes side by side from x (left edge), w wide, running between zb and zb + run.
 * Even flights climb toward -Z, odd ones back toward +Z. Returns the hole the slab above needs.
 */
export function flight(k: K, i: number, x: number, zb: number, w: number, y: number, rise: number, run: number, m: Mat = 'concrete'): Hole {
  const lane = i % 2, a = x + lane * w; k.ramp(a + w / 2, y, zb + run / 2, w, rise, run, m, { rot: lane ? 0 : Math.PI, text: '#steps' });
  return [a, a + w, lane ? zb + 1 : zb, lane ? zb + run : zb + run - 1];
}
/** Slab in a rectangle with one stair hole. */
export const slab = (k: K, top: number, r: Hole, h: Hole | null, m: Mat = 'concrete', th = 0.2, o?: Opt) => { if (h) slabHole(k, top - th, th, r[0], r[1], r[2], r[3], h[0], h[1], h[2], h[3], m, o); else k.box((r[0] + r[1]) / 2, top - th, (r[2] + r[3]) / 2, r[1] - r[0], th, r[3] - r[2], m, o); };
/** Rails on the named sides of a hole: l left, r right, b back (-Z), f front. */
export function guard(k: K, y: number, h: Hole, s: string, m: Mat = 'metal') {
  const [x0, x1, z0, z1] = h; if (s.includes('l')) rail(k.at(x0 - 0.04, y, (z0 + z1) / 2, Math.PI / 2), z1 - z0, m); if (s.includes('r')) rail(k.at(x1 + 0.04, y, (z0 + z1) / 2, Math.PI / 2), z1 - z0, m);
  if (s.includes('b')) rail(k.at((x0 + x1) / 2, y, z0 - 0.04), x1 - x0, m); if (s.includes('f')) rail(k.at((x0 + x1) / 2, y, z1 + 0.04), x1 - x0, m);
}
/** Office counter you can crouch behind. */
export const desk = (k: K, x: number, y: number, z: number, rot = 0) => prop(k, 'desk', x, y, z, rot);
export const counter = (k: K, x: number, y: number, z: number, l: number, rot = 0, m: Mat = 'woodDark') => { const f = k.at(x, y, z, rot); f.box(0, 0, 0, l, 1.05, 0.55, m, { text: '#grain' }); f.deco(0, 1.05, 0, l + 0.1, 0.06, 0.68, 'concrete', { tint: 1.2 }); };
export const lamps = (k: K, y: number, at: [number, number][], power = 1) => { for (const [x, z] of at) bulb(k, x, y, z, 0.12, power); };
/** Frame on the segment from world point a to b (left to right seen from its front): X along it, +Z to the right-hand side of travel turned out. */
export function seg(k: K, a: [number, number], b: [number, number]): [K, number] {
  const mx = (a[0] + b[0]) / 2 - k.ox, mz = (a[1] + b[1]) / 2 - k.oz; if (k.rot) throw new Error('seg: needs an unturned frame'); return [k.at(mx, 0, mz, Math.atan2(a[1] - b[1], b[0] - a[0])), Math.hypot(b[0] - a[0], b[1] - a[1])];
}
/** World point in an unturned frame. */
export const spot = (k: K, x: number, z: number, rot = 0) => k.at(x - k.ox, 0, z - k.oz, rot);
export const OFFICE: Look = { wall: 'plasterCream', trim: 'plasterWhite', wood: 'woodDark', plain: true };
export { bulb, prop, rail };
