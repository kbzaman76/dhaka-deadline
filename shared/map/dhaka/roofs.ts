/**
 * Kind of each closed building and what stands on its roof: one source for the picture (src/render/city/blocks*.ts) and for the solid boxes,
 * because players land up there. Pure numbers.
 */
import type { ColliderWorld } from '../../colliders';
import type { Bld } from './plan';

/** Same integer hash as in the shader, so geometry and picture agree on what stands in each bay. */
export function kh(a: number, b: number, s: number): number {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0;
}
export const rnd = (a: number, b: number, s: number) => (kh(a, b, s) & 0xffff) / 65536;

// ------------------------------------------------------------------ districts
export type District = 'fakir' | 'paltan' | 'segun' | 'shanti' | 'motijheel' | 'gulistan' | 'secretariat' | 'court' | 'campus' | 'nilkhet' | 'shahbagh' | 'ramna';
export function districtOf(x: number, z: number): District {
  if (x < -620 && z > -30 && z < 110) return 'nilkhet';
  if (x < -300 && z < -255) return 'shahbagh';
  if (x < -300 && z > -255) return 'campus';
  if (x < -90 && z > 160) return 'campus';
  if (x < -95 && z > -30) return 'court';
  if (x < -140) return 'ramna';
  if (x < 150 && z > 100) return 'secretariat';
  if (x > 330 && z > 85 + (x - 335) * 0.2) return 'motijheel';
  if (x > 150 && z > 112) return 'gulistan';
  if (z < -205 || (x > 150 && z < -150)) return 'shanti';
  if (x > 330) return 'fakir';
  if (x > 125 || z > 55) return 'paltan';
  return 'segun';
}
export type Style = 'res' | 'com' | 'office' | 'gov' | 'shed' | 'pray' | 'constr';
export const seedOf = (b: Bld) => kh(b.id, 17, 5) & 0x7fff;
/** Schools, ministries, courts and other public houses. */
export const publicHouse = (b: Bld, d: District) => d === 'campus' || d === 'secretariat' || d === 'court' || b.kind === 3 || b.kind === 4;
export function styleOf(b: Bld, d: District): Style {
  const seed = seedOf(b), r = (n: number) => rnd(seed, n, 91);
  const lv = b.levels, inst = publicHouse(b, d);
  let type: Style = b.kind === 6 && lv < 3 ? 'shed' : b.kind === 5 ? 'pray' : inst ? 'gov' : b.kind === 2 || (d === 'motijheel' && lv >= 6) ? 'office' : d === 'gulistan' || d === 'nilkhet' ? 'com' : 'res';
  if (type === 'office' && lv < 6 && d !== 'motijheel') type = 'com';
  if (type === 'gov' && lv >= 8) type = 'office';
  if (type === 'res' && lv >= 4 && lv <= 13 && r(1) < 0.03) type = 'constr';
  return type;
}

// ------------------------------------------------------------------ what stands on the roofs
export type RoofKind = 'head' | 'tank' | 'tankc' | 'shed' | 'plinth' | 'mast' | 'garden' | 'solar' | 'line' | 'rebar';
export interface RoofItem { k: RoofKind; x: number; z: number; /** Foot above the land. */ y: number; w: number; d: number; h: number; rot: number; v: number }
/** Big things on the roofs, in world space. The solid ones get colliders in roofSolids(). */
export function roofItems(h: { b: Bld; i: number; /** Height of the roof above the land. */ h: number; seed: number; type: Style }): RoofItem[] {
  const { b, seed } = h, o: RoofItem[] = [], r = (n: number) => rnd(seed + h.i, n, 53), c = Math.cos(b.rot), s = Math.sin(b.rot), W = b.hx * 2, D = b.hz * 2; if (h.type === 'shed' || h.type === 'pray' || Math.min(W, D) < 3.4) return o;
  const put = (k: RoofKind, lx: number, lz: number, w: number, d: number, hh: number, v = 0, y = 0, rot = 0) => { const mx = b.hx - w / 2 - 0.45, mz = b.hz - d / 2 - 0.45; if (mx < 0 || mz < 0) return; const x = Math.max(-mx, Math.min(mx, lx)), z = Math.max(-mz, Math.min(mz, lz)); o.push({ k, x: b.x + x * c + z * s, z: b.z - x * s + z * c, y: h.h + y, w, d, h: hh, rot: b.rot + rot, v }); };
  const sx = r(1) < 0.5 ? -1 : 1, sz = r(2) < 0.5 ? -1 : 1, hw = 2.3 + r(3) * 0.7, hd = Math.min(D - 1.2, 2.6 + r(4) * 1.4), lvl = b.levels;
  if (h.type === 'constr') { for (const [a, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put('rebar', a * b.hx, e * b.hz, 0.5, 0.5, 1.1, 1); return o; }
  if (lvl >= 3 || r(5) < 0.4) { put('head', sx * b.hx, sz * b.hz, hw, hd, 2.35); if (r(6) < 0.55) { if (r(7) < 0.35) put('tankc', sx * b.hx, sz * b.hz, 1.7, 1.7, 1.25, 0, 2.35); else put('tank', sx * b.hx, sz * b.hz, 1.25, 1.25, 1.55, r(8) < 0.7 ? 0 : 1, 2.35); } }
  const n = r(9) < 0.25 ? 0 : 1 + ((r(10) * Math.min(3, W * D * 0.02)) | 0);
  for (let i = 0; i < n; i++) { const lx = -sx * b.hx + sx * i * 1.45, v = r(11 + i) < 0.68 ? 0 : 1; put('plinth', lx, sz * b.hz, 1.3, 1.3, 0.55); put('tank', lx, sz * b.hz, 1.2, 1.2, 1.5, v, 0.55); }
  if (h.type !== 'office' && h.type !== 'gov' && r(20) < 0.2 && W > 5.5 && D > 5.5) put('shed', -sx * b.hx, -sz * b.hz, 3 + r(21) * 1.6, 2.6 + r(22), 2.2, r(23));
  if (h.type === 'office' && lvl > 9) put('head', 0, 0, Math.min(5, W * 0.45), Math.min(5, D * 0.45), 3.2);
  if (r(24) < (lvl > 7 ? 0.09 : 0.03)) put('mast', sx * b.hx * 0.3, -sz * b.hz, 0.9, 0.9, 9 + r(25) * 7);
  if (r(26) < 0.3) for (let i = 0; i < 3; i++) put('garden', -sx * b.hx + sx * i * 1.1, -sz * b.hz, 0.9, 0.5, 0.9 + r(27 + i) * 0.5, r(30 + i));
  if (r(33) < 0.14) for (let i = 0; i < 2; i++) put('solar', (i - 0.5) * 2.1, 0, 1.9, 1.1, 0.7);
  if (h.type === 'res' && r(34) < 0.4) put('line', 0, -sz * b.hz * 0.35, Math.min(3.2, W - 1.6), 0.06, 1.6);
  if (h.type === 'res' && r(35) < 0.35) for (const a of [-1, 1]) put('rebar', a * b.hx, -sz * b.hz, 0.4, 0.4, 0.8 + r(36) * 0.4);
  return o;
}
const SOLID = new Set<RoofKind>(['head', 'tank', 'tankc', 'shed', 'plinth']);
/** Stair rooms, water tanks and sheds that stop bodies and bullets. top = height of the roof above the land. */
export function roofSolids(blocks: readonly Bld[], landY: number, top: (b: Bld) => number, col: ColliderWorld) {
  blocks.forEach((b, i) => {
    for (const q of roofItems({ b, i, h: top(b), seed: seedOf(b), type: styleOf(b, districtOf(b.x, b.z)) })) if (SOLID.has(q.k)) col.add({ t: q.k === 'tank' ? 'cyl' : 'box', x: q.x, y: landY + q.y + q.h / 2, z: q.z, hx: q.w / 2, hy: q.h / 2, hz: q.k === 'tank' ? q.w / 2 : q.d / 2, rot: q.rot, surf: q.k === 'tank' ? 'metal' : 'concrete' });
  });
}
