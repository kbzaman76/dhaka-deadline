/** Fakirapool with its water tank, press lanes and bazar; Notre Dame College, the Arambagh ground, and the closed walls at the northern and southern edges. */
import { K, gable, stall, storey, wall, type Look } from '../../structures/kit';
import type { LandmarkDef } from '../types';
import { B, flight, guard, lamps, prop, rail, seg, sign, slab, spot, desk } from './motijheel-lib';

const Y = 0.3;
const paper = (k: K, x: number, y: number, z: number, rot: number, w: number, d: number, h: number, kind: number) => { const f = k.at(x, y, z, rot); f.prop('motijheel-paper', 0, 0, 0, 0, 1, { a: [w, d, h, kind] }); f.hide(0, 0, 0, w, h, d, 'wood'); };

function tankTower(k: K) { // the tank that names the crossing
  const r = 5, h = 15, c = 3.5, d = 8, q = r * 0.86 * 1.06; k.prop('motijheel-tank', 0, 0, 0, 0, 1, { a: [r, h, c, d] });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.hide(Math.sin(a) * q, 0, Math.cos(a) * q, 0.9, 0.4, 0.9, 'concrete', { rot: a }); k.hide(Math.sin(a) * q * 0.98, 0.4, Math.cos(a) * q * 0.98, 0.42, h, 0.42, 'metal', { rot: a }); }
  k.cyl(0, h + c - 0.3, 0, r, d + 0.6, 'metal', { tint: -1 }); k.cyl(0, h + 0.4, 0, r * 0.6, c, 'metal', { tint: -1 }); k.hide(0, 0, 0, 1.1, h, 1.1, 'metal');
  // pump room, valves and pipes under it
  k.box(-1.9, 0, -1.5, 2.2, 2.5, 2, 'brick'); k.box(-1.9, 2.5, -1.5, 2.6, 0.16, 2.4, 'concrete'); sign(k, '~পাম্প ঘর', -1.9, 1.85, -0.46, 1.6, 0.4);
  k.box(1.7, 0, 1.2, 1.6, 0.9, 1.4, 'concrete'); prop(k, 'pipes', 2, 0, -1.8, 0.7, 0.7); prop(k, 'barrel', -0.6, 0, 2.6); sign(k, 'ফকিরাপুল পানির ট্যাংকি', 0, 3.4, r * 0.86 + 0.32, 4.4, 0.8, 0); k.loot(-0.2, 0, -2.7, 2); k.loot(2.6, 0, 0, 1);
}

/** The printing press: a tall hall with two offset machines and a binding loft, a paper yard on its south side; two more floors above are closed. */
function press(k: K) {
  k = k.at(-0.6, 0, 0); const w = 12.8, d = 8.4, z0 = -2.1, zf = z0 + d / 2, h = 5.8, yl = Y + 2.95, xi = w / 2 - 0.22, zi = z0 - d / 2 + 0.22, L: Look = { wall: 'plasterGreen', trim: 'concrete', wood: 'metal', plain: true }, f = k.at(0, 0, z0);
  k.box(0, 0, z0, w + 0.2, Y, d + 0.2, 'concreteDark');
  const H = 2.6; wall(f.at(0, 0, d / 2), w, Y, H, 'VC.VG.V', L); wall(f.at(0, 0, -d / 2, Math.PI), w, Y, H, 'V..V..V', L); wall(f.at(-w / 2, 0, 0, -Math.PI / 2), d - 0.44, Y, H, 'V.G', L); wall(f.at(w / 2, 0, 0, Math.PI / 2), d - 0.44, Y, H, 'C.V', L);
  storey(f, w, d, Y + H, h - H, ['V.V.C.V', '.V.V.V.', 'V.V', 'V.V'], L); // upper openings; the C is the loft door on the yard stair
  // loft over the east half
  const x0 = 0.6; slab(k, yl, [x0, xi, zi, zf - 0.22], null, 'concrete', 0.2); k.box(x0 + 0.2, Y, zi + 2.4, 0.3, yl - Y - 0.2, 0.3, 'concrete'); k.box(x0 + 0.2, Y, zf - 1.8, 0.3, yl - Y - 0.2, 0.3, 'concrete');
  const s0 = zi + 0.9, run = 4.2, sx = x0 - 0.62; k.ramp(sx, Y, s0 + run / 2, 1.2, yl - Y, run, 'metal', { rot: Math.PI, text: '#flight' }); B(k, sx - 0.6, x0, yl - 0.2, yl, zi, s0, 'concrete'); rail(k.at(x0 - 0.03, yl, (s0 + zf - 0.22) / 2, Math.PI / 2), zf - 0.22 - s0); rail(k.at(sx - 0.58, yl, (zi + s0) / 2, Math.PI / 2), s0 - zi);
  // machines, paper, tables
  for (const [x, z] of [[-3.6, -4.2]]) { k.prop('motijheel-press', x, Y, z, 0, 1, { a: [3] }); k.hide(x, Y, z, 5.3, 1.05, 1.5, 'metal'); k.hide(x, Y + 1.05, z, 3.4, 0.6, 1.5, 'metal'); }
  k.prop('motijheel-press', 3.4, Y, -1, 0, 1, { a: [2] }); k.hide(3.4, Y, -1, 4.2, 1.05, 1.5, 'metal'); k.hide(3.4, Y + 1.05, -1, 2.3, 0.6, 1.5, 'metal');
  paper(k, 0, Y, 1.35, 0, 1.3, 1, 1.25, 0); paper(k, -5.4, Y, -2.7, 0.06, 1.2, 0.9, 0.9, 1); paper(k, 2.2, Y, -5, 0, 1.4, 1, 1.3, 2); paper(k, 5.3, Y, -5.2, 0.1, 1.2, 1, 1.6, 0); prop(k, 'press', -3, Y, -1.4, 0.05); prop(k, 'copier', 3.4, Y, 1.5, Math.PI);
  prop(k, 'table', 2.6, yl, -4.6, 0); prop(k, 'table', 4.4, yl, -1.4, 0.1); paper(k, 5.2, yl, -4.6, 0, 1.2, 0.9, 1.1, 1); paper(k, 4, yl, 1.2, 0, 1.1, 0.8, 0.95, 1); prop(k, 'sewing', 5.4, yl, -1.4, -Math.PI / 2); prop(k, 'shelf', 4.6, yl, zi + 0.3, 0);
  k.loot(-0.6, Y, -5.4, 1); k.loot(5.4, Y, -3, 2); k.loot(-4.2, Y, -2.6, 1); k.loot(3.6, yl, -3, 2); k.loot(5.4, yl, 0.4, 3); lamps(k, yl - 0.2, [[3.6, -1.6]]); lamps(k, Y + h, [[-3.4, -2.4], [3.8, -3]]);
  // closed floors above, yard stair, paper yard with a tin shed and a low wall to the lane
  k.box(0, Y + h, z0, w, 0.2, d, 'concrete'); f.prop('motijheel-grid', 0, Y + h + 0.2, 0, 0, 1, { a: [w - 0.3, d - 0.3, 6.8, 2, 6, 3, 0xa9bfa6, 0x39423f, 0.7, 0.46] }); f.hide(0, Y + h + 0.2, 0, w, 7.8, d, 'concrete');
  const lx = 2; k.at(lx + 0.8 + 2.1, 0, zf + 0.72, -Math.PI / 2).ramp(0, 0, 0, 1.2, yl, 4.2, 'metal', { text: '#flight' }); k.box(lx, yl - 0.14, zf + 0.72, 1.6, 0.14, 1.3, 'metal'); rail(k.at(lx, yl, zf + 1.34), 1.6); rail(k.at(lx - 0.78, yl, zf + 0.72, Math.PI / 2), 1.2); k.prop('railslope', lx + 0.8 + 4.2, 0, zf + 1.3, -Math.PI / 2, 1, { a: [4.2, yl], m: 'metal' });
  const y = k.at(0, 0, zf + 3.2); y.prop('motijheel-wall', -3.9, 0, 0.1, 0, 1, { a: [5, 1.9], m: 'brick' }); y.hide(-3.9, 0, 0.1, 5, 2, 0.26, 'brick'); y.prop('motijheel-wall', 3.9, 0, 1.2, 0, 1, { a: [4.2, 1.9], m: 'brick' }); y.hide(3.9, 0, 1.2, 4.2, 2, 0.26, 'brick');
  paper(y, -5.2, 0, -0.7, 0, 1.4, 1, 1.5, 2); paper(y, -3.4, 0, -0.7, 0.1, 1.5, 1, 1.1, 3); paper(y, 5, 0, 0.5, 0, 1.4, 1, 1.4, 0); prop(y, 'cart', -0.2, 0, -0.6, 1.2); y.loot(-1.8, 0, -0.4, 1); y.loot(3.2, 0, 0.6, 2);
  sign(k, 'ফকিরাপুল অফসেট প্রেস', -0.9, Y + 2.75, zf + 0.06, 5.4, 0.75); const g = k.at(-w / 2 - 0.05, 0, z0, -Math.PI / 2); sign(g, 'ছাপাখানা', 1.6, Y + 2.7, 0, 3.4, 0.7); sign(g, '~বাঁধাই ঘর', -2.4, Y + 2.7, 0, 2.6, 0.6);
}
/** What lies about in the press lanes: paper on pallets, carts, cables from wall to wall, small signs. */
function lanes(k: K) {
  const S = (x: number, z: number, r = 0) => spot(k, x, z, r);
  for (const [x, z, r, w, h, t] of [[368.9, 28.6, -0.15, 1, 1.3, 2], [361, 38.6, -0.2, 1.2, 1, 0], [361.9, 34, -0.2, 1, 1.2, 1]]) paper(S(x, z, r), 0, 0, 0, 0, w, 0.9, h, t);
  prop(S(363.4, 24.6, -0.2), 'cart', 0, 0, 0); prop(S(360, 46.4, -0.3), 'cart', 0, 0, 0); prop(S(360.8, 36.4, 0.3), 'boxes', 0, 0, 0);
  for (const [x, z, dx, dz, y, sag] of [[364.8, 21, 5.4, 1.2, 5.6, 0.6], [364.4, 26.4, 5.4, 0.8, 6.4, 0.8], [361.8, 33.4, 5.2, 1.4, 5.2, 0.5], [360.8, 39.4, 5.4, 1, 6.2, 0.7], [383, -4.4, 5, 1.6, 5.6, 0.7]]) S(x, z).prop('motijheel-cables', 0, y, 0, 0, 1, { a: [dx, 0.4, dz, sag, 6] });
  k.loot(360.4 - k.ox, 0, 32.2 - k.oz, 1); k.loot(362.4 - k.ox, 0, 30.6 - k.oz, 2);
}

/** Fakirapool bazar: a pillared market floor open on every side, stalls inside, a stair at each end to the roof with its tin shed. */
function bazar(k: K) {
  const w = 14, d = 8.6, h = 3.3, y1 = 0.2 + h, run = 4.6; k.box(0, 0, 0, w + 0.8, 0.2, d + 0.8, 'concreteDark');
  for (const x of [-6.7, -2.3, 2.3, 6.7]) for (const z of [-4, 0, 4]) if (z || Math.abs(x) > 3) k.box(x, 0.2, z, 0.42, h - 0.2, 0.42, z ? 'plasterCream' : 'plasterGreen');
  // stairs inside the two ends, climbing opposite ways
  const holes: [number, number, number, number][] = [[-6.4, -5.1, -2.2, 1.6], [5.1, 6.4, -1.6, 2.2]]; k.ramp(-5.75, 0.2, -0.3, 1.3, h, run, 'concrete', { text: '#steps' }); k.ramp(5.75, 0.2, 0.3, 1.3, h, run, 'concrete', { rot: Math.PI, text: '#steps' });
  B(k, -w / 2 - 0.4, -6.4, y1 - 0.2, y1, -d / 2 - 0.4, d / 2 + 0.4, 'concrete'); B(k, 6.4, w / 2 + 0.4, y1 - 0.2, y1, -d / 2 - 0.4, d / 2 + 0.4, 'concrete'); B(k, -5.1, 5.1, y1 - 0.2, y1, -d / 2 - 0.4, d / 2 + 0.4, 'concrete');
  for (const [a, b, p, q] of [[-6.4, -5.1, -d / 2 - 0.4, -2.2], [-6.4, -5.1, 1.95, d / 2 + 0.4], [5.1, 6.4, -d / 2 - 0.4, -1.95], [5.1, 6.4, 2.2, d / 2 + 0.4]]) B(k, a, b, y1 - 0.2, y1, p, q, 'concrete');
  guard(k, y1, holes[0], 'lrb'); guard(k, y1, holes[1], 'lrf');
  // half walls at the back corners, fish slab, stalls
  B(k, -7, -3, 0.2, 1.3, -d / 2, -d / 2 + 0.2, 'plasterCream'); B(k, 3, 7, 0.2, 1.3, -d / 2, -d / 2 + 0.2, 'plasterCream');
  const M = ['clothBlue', 'clothGreen', 'clothYellow', 'clothRed'] as const; [[-3, 2.4, 0, 0], [0, 2.4, 0, 1], [3, 2.4, 0, 2], [-3, -2.2, Math.PI, 3], [3, -2.2, Math.PI, 0]].forEach(([x, z, r, g], i) => stall(k, x, z, r, 2.4, M[i % 4], g, 0.2));
  k.box(0, 0.2, -1.6, 2.6, 0.85, 1, 'tile'); prop(k, 'sacks', -4, 0.2, 0.2, 1.5); prop(k, 'sacks', 3.4, 0.2, 0.4, 0.3); prop(k, 'crate', 1.3, 0.2, -3.6, 0.2, 0.8); prop(k, 'basket', -1.4, 0.2, 0.6); prop(k, 'cage', 6.1, 0.2, -3.4); prop(k, 'cage', -6.1, 0.2, 3.4, 0.4); prop(k, 'boxes', -1.6, 0.2, -3.5, 0.3);
  k.loot(0, 0.2, 0.6, 2); k.loot(-3, 0.2, 1.3, 1); k.loot(3.6, 0.2, -3.6, 1); k.loot(-4.2, 0.2, -3.4, 1); lamps(k, y1 - 0.2, [[-3.4, 0], [0, 2.4], [3.4, 0]]);
  // roof: parapet, tin shed, tanks
  for (const [x, z, l, r] of [[0, d / 2 + 0.3, w + 0.8, 0], [0, -d / 2 - 0.3, w + 0.8, 0], [-w / 2 - 0.3, 0, d + 0.4, 1], [w / 2 + 0.3, 0, d + 0.4, 1]]) k.box(x, y1, z, l, 0.9, 0.18, 'plasterCream', { rot: (r * Math.PI) / 2 });
  const s = k.at(-0.6, y1, -1.8); storey(s, 5, 3.6, 0, 2.6, ['CV', '.V', '.C', 'V.'], { wall: 'tinGreen', trim: 'wood', wood: 'wood', plain: true }, 0.14); gable(s, 0, 2.6, 0, 5, 3.6, 0.7, 'tinRust', { end: 'tinGreen' }); prop(s, 'bed', 1.6, 0, -0.6); prop(s, 'sacks', -1.4, 0, -1.1); s.loot(0.2, 0, -1, 3); prop(k, 'tank', 3.8, y1, -3.4, 0.4); prop(k, 'boxes', 1.6, y1, 2.6, 0.5); prop(k, 'crate', -3.6, y1, 3, 0.2); k.loot(3.2, y1, 3.2, 2); k.loot(-4.4, y1, -3.4, 1);
  sign(k, 'ফকিরাপুল বাজার', 0, y1 + 0.98, d / 2 + 0.3, 6.4, 1); sign(k, 'মাছ ও সবজি', -3.6, y1 - 0.16, -d / 2 - 0.44, 4, 0.7, Math.PI); sign(k, '~চাল ডাল আটা', 3.6, y1 - 0.16, -d / 2 - 0.44, 3.4, 0.7, Math.PI);
}
function bazarYard(k: K) { // unloading yard behind the market
  prop(spot(k, 462.6, -52, 0.7), 'pickup', 0, 0, 0, 0, 1, { m: 'paintBlue' }); prop(spot(k, 466.4, -47.4, 0.2), 'crate', 0, 0, 0); prop(spot(k, 467.6, -47.8, 0.7), 'crate', 0, 0, 0, 0, 0.85); prop(spot(k, 462.2, -47.2, 1.2), 'cart', 0, 0, 0); stall(spot(k, 458.6, -47.8, 1), 0, 0, 0, 2.2, 'clothYellow', 1); prop(spot(k, 468.6, -46.8), 'sacks', 0, 0, 0, 0.4); k.loot(465.4 - k.ox, 0, -50 - k.oz, 1); k.loot(466.2 - k.ox, 0, -49 - k.oz, 2);
}

/** Notre Dame College, the long red-brick building on the road: verandas toward the court on two open floors, three classrooms on each, a stair at either end; floors above closed. */
function college(k: K) {
  const w = 30, d = 7.4, h = 3.2, y1 = Y + h, zv = 1.4, zb = -d / 2, L: Look = { wall: 'brick', trim: 'concrete', wood: 'woodDark', plain: true }, inner: Look = { ...L, wall: 'plasterCream' }, run = 4.4;
  k.box(0, 0, 0, w + 0.3, Y, d + 0.6, 'concreteDark'); k.deco(0, Y, (zv + d / 2) / 2, w, 0.02, d / 2 - zv, 'tile', { tint: 1.2 });
  const stairs: [number, number, number, number][] = [];
  for (const i of [0, 1]) {
    const y = Y + i * h; wall(k.at(0, 0, zb, Math.PI), w, y, h, i ? 'V.VV.VV.VV.VV.V' : 'V.VV.VVCVV.VV.V', L); for (const s of [-1, 1]) k.box(s * (w / 2 - 0.11), y, 0, 0.22, h, d - 0.02, 'brick');
    wall(k.at(0, 0, zv), 18, y, h - (i ? 0 : 0.2), 'CVCCVCCVC', L); for (const x of [-9, -3, 3, 9]) wall(k.at(x + 0.08, 0, (zv - 0.22 + zb + 0.22) / 2, Math.PI / 2), zv - zb - 0.44, y, h - (i ? 0 : 0.2), Math.abs(x) > 5 ? '..' : 'C.', inner, 0.16);
    for (let p = 0; p <= 8; p++) k.box(-w / 2 + 0.2 + (p * (w - 0.4)) / 8, y, d / 2 - 0.2, 0.4, h, 0.4, 'brick');
    for (const [x, n] of [[-6, 0], [0, 1], [6, 2]]) { k.deco(x - 2.9 + 0.12, y + 0.95, -1.4, 0.05, 1.15, 2.2, 'concreteDark', { tint: 0.5 }); desk(k, x - 1.9, y, -2.4, Math.PI / 2); for (const [bx, bz] of [[i || n !== 1 ? 0.4 : 1.7, -2.2], [1.7, -2.2], [0.4, -0.1]].slice(i || n !== 1 ? 0 : 1)) { k.prop('bench', x + bx, y, bz, Math.PI / 2, 1.55); k.hide(x + bx, y, bz, 0.5, 0.68, 2.1, 'wood'); k.prop('bench', x + bx + 0.62, y, bz, Math.PI / 2); } k.loot(x + 1.2, y, -0.8, i && n === 1 ? 3 : (i + n) % 2 ? 2 : 1); }
    lamps(k, y + h - (i ? 0 : 0.2), [[-6, -1], [0, -1], [6, -1]], 0.8);
  }
  for (const s of [-1, 1]) { k.at(s * 11.9, Y, zb + 1).ramp(0, 0, 0, 1.4, h, run, 'concrete', { rot: (s * Math.PI) / 2, text: '#steps' }); const lo = 11.9 - run / 2 + 1, hi = 11.9 + run / 2, o: [number, number, number, number] = [s > 0 ? lo : -hi, s > 0 ? hi : -lo, zb + 0.22, zb + 1.7]; stairs.push(o); guard(k, y1, o, s > 0 ? 'fl' : 'fr'); prop(k, s > 0 ? 'locker' : 'shelf', s * 9.8, y1, zb + 0.5); }
  B(k, -9, 9, y1 - 0.2, y1, zb + 0.22, zv, 'concrete'); B(k, -w / 2 + 0.22, w / 2 - 0.22, y1 - 0.2, y1, zv, d / 2, 'concrete'); for (const [i, s] of [[0, -1], [1, 1]]) slab(k, y1, s < 0 ? [-w / 2 + 0.22, -9, zb + 0.22, zv] : [9, w / 2 - 0.22, zb + 0.22, zv], stairs[i]);
  for (let p = 0; p < 8; p++) { const x = -w / 2 + 0.2 + ((p + 0.5) * (w - 0.4)) / 8; k.box(x, y1, d / 2 - 0.12, (w - 0.4) / 8 - 0.4, 0.95, 0.16, 'brick'); }
  k.box(0, Y + 2 * h, 0, w, 0.2, d, 'concrete'); k.prop('motijheel-ndc', 0, 0, 0, 0, 1, { a: [w, d, Y + 2 * h + 0.2, 4, 15] }); k.hide(0, Y + 2 * h + 0.2, 0, w, 13.6, d, 'brick');
  sign(k, 'নটর ডেম কলেজ', 0, Y + 2 * h + 0.5, d / 2 + 0.12, 7, 0.9); prop(k, 'bench', -13, Y, 2.8, 0); k.loot(-13.6, Y, 0.6, 1); k.loot(13.6, y1, 0.8, 2);
}
/** Gate, road wall, mosaic stand, the small Shahid Minar, the playing field and the closed Ganguly building. */
function collegeGround(k: K) {
  const W = (a: [number, number], b: [number, number]) => { const [f, l] = seg(k, a, b); f.prop('motijheel-wall', 0, 0, 0, 0, 1, { a: [l, 2.5], m: 'brick', tint: 1.15, t: 'e3d6b8' }); f.hide(0, 0, 0, l, 2.6, 0.26, 'brick'); };
  W([593.4, 98.6], [598.2, 109.8]); W([599.2, 112.4], [603.8, 126.8]); W([604.4, 129], [608.4, 147]);
  const [g] = seg(k, [589.9, 88.7], [592.9, 96.7]); for (const s of [-1, 1]) { g.box(s * 3.1, 0, 0, 1, 4.6, 1, 'brick'); g.box(s * 3.1, 4.6, 0, 1.3, 0.25, 1.3, 'plasterWhite'); } g.box(0, 4, 0, 5.2, 0.9, 0.5, 'plasterWhite'); sign(g, 'নটর ডেম কলেজ', 0, 4.08, 0.28, 4.8, 0.72, 0); sign(g, 'নটর ডেম কলেজ', 0, 4.08, -0.28, 4.8, 0.72, Math.PI);
  g.at(-2.55, 0, 1.75, Math.PI / 2 + 0.1).prop('motijheel-gate', 0, 0, 0, 0, 1, { a: [2.4, 2.6, 0x2f4a3c] }); g.at(-2.55, 0, 1.75, Math.PI / 2 + 0.1).hide(0, 0, 0, 2.4, 2.6, 0.1, 'metal', { soft: true });
  const S = (x: number, z: number, r = 0) => spot(k, x, z, r); const m = S(584.6, 88.8, 1.2); m.prop('motijheel-mosaic', 0, 0, 0, 0); m.hide(0, 0, 0, 1.3, 2.9, 1.3, 'brick');
  const n = S(585, 101.6, -0.35); n.box(0, 0, 0, 5.4, 0.3, 3, 'concrete'); n.box(0, 0.3, -0.2, 4.4, 0.25, 2, 'brick'); n.prop('motijheel-minar', 0, 0.55, -0.4, 0, 1, { a: [2.9] }); n.hide(0, 0.55, -0.4, 3.4, 2.9, 0.3, 'plasterWhite');
  for (const [x, z, r] of [[571.4, 112.2, 1.29], [589.6, 106.6, -1.85]]) { const f = S(x, z, r); f.prop('motijheel-goal', 0, 0, 0, 0, 1, { a: [4.6, 2.1] }); for (const s of [-1, 1]) f.hide(s * 2.3, 0, 0, 0.14, 2.1, 0.14, 'metal'); }
  for (const [x, z, r] of [[577.2, 104.4, -0.3], [580.6, 115.2, 2.84], [573.2, 117.2, 2.84]]) { const f = S(x, z, r); f.box(0, 0, 0, 3.4, 0.42, 0.9, 'concrete'); f.box(0, 0.42, -0.25, 3.4, 0.42, 0.42, 'concrete'); }
  prop(S(596.4, 113.4), 'jersey', 0, 0, 0, 1.3); prop(S(590.4, 101.4), 'sports', 0, 0, 0, 0.35); prop(S(602.6, 135), 'boxes', 0, 0, 0, 0.4); prop(S(600.4, 131), 'sacks', 0, 0, 0, 0.4); prop(S(596, 124), 'pipes', 0, 0, 0, 1.2); k.loot(585 - k.ox, 0, 104.2 - k.oz, 2); k.loot(579 - k.ox, 0, 108.8 - k.oz, 1); k.loot(600 - k.ox, 0, 122 - k.oz, 1); k.loot(594.4 - k.ox, 0, 112 - k.oz, 2);
  const q = S(566.8, 87.4, -1.22); q.box(0, 0, 0, 13.9, 0.32, 6.9, 'concreteDark'); q.prop('motijheel-ndc', 0, 0, 0, 0, 1, { a: [13.4, 6.4, 0.3, 5, 7] }); q.hide(0, 0, 0, 13.6, 17.2, 6.6, 'brick');
}
function mosque(k: K) { // Baitul Aman, Arambagh: closed, clean
  k.box(0, 0, 0, 7, 10.4, 7.6, 'plasterWhite'); for (const y of [3.4, 6.8, 10.4]) k.box(0, y, 0, 7.4, 0.22, 8, 'plasterPink'); for (let i = 0; i < 4; i++) { const f = i % 2 ? k.at(i === 1 ? 3.5 : -3.5, 0, 0, i === 1 ? Math.PI / 2 : -Math.PI / 2) : k.at(0, 0, i ? -3.8 : 3.8, i ? Math.PI : 0); for (const x of [-2.1, 0, 2.1]) for (const y of [0.4, 3.8, 7.2]) f.prop('niche', x, y, 0.02, 0, 1, { a: [1.3, 2.4], m: 'plasterPink' }); }
  k.prop('motijheel-minaret', 4.6, 0, 3.4, 0, 1, { a: [22, 0.95] }); k.hide(4.6, 0, 3.4, 1.9, 20, 1.9, 'plasterWhite'); k.prop('dome', 0, 10.62, 0, 0, 1, { a: [2.2, 2.4, 0, 1], m: 'plasterWhite' }); k.cyl(0, 10.6, 0, 2, 1.8, 'plasterWhite', { tint: -1 }); sign(k, '~বায়তুল আমান জামে মসজিদ', 0, 2.95, 3.86, 5.4, 0.55);
}
/** The clubs' ground beside the road: goals, a broken line of railings, a tin club house with two doors. */
function club(k: K) {
  const G = (x: number, r: number) => { const f = k.at(x, 0, 0.6, r); f.prop('motijheel-goal', 0, 0, 0, 0, 1, { a: [5, 2.2] }); for (const s of [-1, 1]) f.hide(s * 2.5, 0, 0, 0.14, 2.2, 0.14, 'metal'); }; G(-15.6, Math.PI / 2); G(15, -Math.PI / 2);
  for (const [x, l] of [[-10.6, 7.6], [-0.6, 8.4], [10, 8]]) { k.prop('motijheel-picket', x, 0, -6.9, 0, 1, { a: [l, 0.8, 1.9] }); k.hide(x, 0, -6.9, l, 0.8, 0.36, 'concrete'); k.hide(x, 0.8, -6.9, l, 1.1, 0.1, 'metal', { soft: true }); }
  for (const x of [-7, 3]) { k.box(x, 0, 6.6, 5, 0.45, 0.9, 'concrete'); k.box(x, 0.45, 6.85, 5, 0.45, 0.42, 'concrete'); } prop(k, 'tyres', 7.4, 0, 2.6); prop(k, 'tyres', 7.9, 0, 3.2); prop(k, 'cinder', -5.2, 0, -2.4, 0.4); prop(k, 'sacks', 0.6, 0, 1.4, 0.3); prop(k, 'pipes', 5.6, 0, -3.2, 1.2); prop(k, 'boxes', -9.6, 0, 3.4, 0.2); k.loot(0.6, 0, 0, 2); k.loot(-9, 0, 2.2, 1); k.loot(8.6, 0, -4.4, 1);
}
function clubHouse(k: K) {
  k.box(0, 0, 0, 9.4, 0.2, 5.8, 'concreteDark'); const L: Look = { wall: 'plasterBlue', trim: 'concrete', wood: 'woodDark', plain: true }; storey(k, 9, 5.4, 0.2, 2.8, ['V.C.V', 'V.V.C', 'V', '.'], L); gable(k, 0, 3, 0, 9, 5.4, 1.1, 'tinRust', { end: 'plasterBlue' }); prop(k, 'table', -2.6, 0.2, 0.2); prop(k, 'locker', 3.8, 0.2, -0.6, -Math.PI / 2); prop(k, 'sofa', 2.2, 0.2, 1.7, Math.PI); k.loot(-3.4, 0.2, -1.6, 2); k.loot(3, 0.2, 0.2, 1); lamps(k, 2.95, [[0, 0]]); sign(k, 'আরামবাগ ক্রীড়া ক্লাব', 0, 2.42, 2.76, 4.6, 0.6);
}

/** Bangabhaban: only the long wall on the street side and the closed red gate. Steps inside let anyone who lands there climb out. */
function palace(k: K) {
  const H = 4, W = (a: [number, number], b: [number, number]) => { const [, L] = seg(k, a, b), n = Math.max(1, Math.ceil(L / 26)); for (let i = 0; i < n; i++) { const P = (t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [f, l] = seg(k, P((i + 1) / n), P(i / n)); f.prop('motijheel-bangawall', 0, 0, 0, 0, 1, { a: [l, H] }); f.hide(0, 0, 0, l, H + 0.1, 0.5, 'concrete'); } };
  const p: [number, number][] = [[348.9, 302.7], [402, 300.9], [455.6, 297.4], [540, 306], [545.2, 306.8], [545.4, 319.6], [557, 323.6], [581.4, 325], [580.8, 329], [580.8, 362]]; for (let i = 0; i + 1 < p.length; i++) W(p[i], p[i + 1]); W([347.4, 308], [348.9, 302.7]); W([336.4, 324.2], [347.4, 308]); W([329.9, 337.4], [334.6, 326.8]); W([327.7, 362], [329.9, 337.4]);
  // the gate: two small turrets and a cusped arch between them, leaves shut
  const [g] = seg(k, [336.4, 324.2], [334.6, 326.8]); for (const s of [-1, 1]) { g.prop('motijheel-turret', s * 2.6, 0, 0, 0, 1, { a: [1, 6.4] }); g.hide(s * 2.6, 0, 0, 2, 6.4, 2, 'brick'); } g.prop('motijheel-gatearch', 0, 0, 0, 0, 1, { a: [3.4, 3.6, 5.8] }); g.prop('motijheel-gate', 0, 0, 0, 0, 1, { a: [3.2, 3.3, 0x3a2a20] }); g.hide(0, 0, 0, 3.4, 5.8, 0.6, 'brick'); sign(g, '~বঙ্গভবন', 0, 4.75, 0.42, 2.4, 0.6);
  for (const [x, z, r] of [[380, 305.4, 0], [442, 302.1, 0.06], [535, 309.3, -0.1], [335.6, 333.7, 1.154]]) spot(k, x, z, r + Math.PI).ramp(0, 0, 0, 2.4, 3.4, 6.2, 'concrete', { text: '#steps' });
}
/** Rajarbagh corner: wall, closed gate and a watch post; the lines behind it stay out of play. */
function rajarbagh(k: K) {
  const W = (a: [number, number], b: [number, number]) => { const [f, l] = seg(k, a, b); f.prop('motijheel-wall', 0, 0, 0, 0, 1, { a: [l, 2.3], m: 'plasterCream', t: 'b5573f' }); f.hide(0, 0, 0, l, 2.4, 0.26, 'concrete'); };
  W([421.8, -257.4], [435.3, -247]); W([437.9, -245], [454.2, -232.4]);
  const [q] = seg(k, [455.6, -231.4], [460, -227.8]); for (const s of [-1, 1]) { q.box(s * 2.6, 0, 0, 0.8, 3.4, 0.8, 'plasterCream'); q.box(s * 2.6, 3.4, 0, 1.1, 0.22, 1.1, 'plasterPink'); } q.prop('motijheel-gate', 0, 0, 0, 0, 1, { a: [4.4, 2.5, 0x244034] }); q.hide(0, 0, 0, 4.4, 2.5, 0.12, 'metal', { soft: true }); q.box(0, 3, 0, 4.6, 0.8, 0.3, 'plasterCream'); sign(q, 'রাজারবাগ', 0, 3.06, 0.2, 3, 0.66);
}

const at = (id: string, bn: string, en: string, osm: number[], x: number, z: number, rot: number, hx: number, hz: number, area: string, build: (k: K) => void): LandmarkDef => ({ id, bn, en, osm, clear: [{ x, z, hx, hz, rot }], x, z, rot, area, build });
export const NORTH: LandmarkDef[] = [
  at('panirtank', 'ফকিরাপুল পানির ট্যাংকি', 'Fakirapool water tank', [499011294], 362.3, 11.1, -1.9, 5, 5, 'fakirapool', tankTower),
  at('presshall', 'ফকিরাপুল ছাপাখানা', 'Fakirapool printing press', [499013497, 499013502, 499013508], 377.6, 20.8, -0.19, 7.4, 6.8, 'fakirapool', press),
  { id: 'presslanes', bn: 'ছাপাখানা গলি', en: 'Press lanes', osm: [], x: 366, z: 30, rot: 0, area: 'fakirapool', build: lanes },
  at('fakirabazar', 'ফকিরাপুল বাজার', 'Fakirapool bazar', [999894263, 999894265], 470.8, -54.9, 2.269, 7.4, 4.8, 'fakirapool', bazar),
  { id: 'bazaryard', bn: 'বাজারের আড়ত', en: 'Bazar yard', osm: [], clear: [{ x: 465, z: -50, hx: 6, hz: 4, rot: 0 }], x: 465, z: -50, rot: 0, area: 'fakirapool', build: bazarYard },
  at('notredame', 'নটর ডেম কলেজ', 'Notre Dame College', [497984092], 579.3, 74.8, -1.113, 15.2, 4, 'motijheel', college),
  { id: 'ndcground', bn: 'নটর ডেম কলেজ মাঠ', en: 'Notre Dame College ground', osm: [], clear: [{ x: 579, z: 109, hx: 14, hz: 8, rot: 0.3 }, { x: 567.4, z: 86.4, hx: 7, hz: 3.6, rot: -1.22 }, { x: 590, z: 93, hx: 5, hz: 5, rot: 0 }, { x: 601, z: 120, hx: 3, hz: 12, rot: 0.3 }], x: 580, z: 105, rot: 0, area: 'motijheel', build: collegeGround },
  at('baitulaman', 'বায়তুল আমান জামে মসজিদ', 'Baitul Aman mosque, Arambagh', [1432435935, 283631746], 584.4, 28.4, 0.16, 5, 4.4, 'motijheel', mosque),
  at('arambaghground', 'আরামবাগ ক্লাব মাঠ', 'Arambagh club ground', [], 521, 171, -0.556, 17, 7.4, 'motijheel', club),
  at('clubhouse', 'আরামবাগ ক্রীড়া ক্লাব', 'Arambagh club house', [], 493.6, 158.4, -0.556, 5, 3.2, 'motijheel', clubHouse),
  { id: 'bangabhaban', bn: 'বঙ্গভবন', en: 'Bangabhaban wall and gate', osm: [], clear: [{ x: 375, z: 302, hx: 28, hz: 1.4, rot: 0 }, { x: 430, z: 299.4, hx: 28, hz: 1.6, rot: 0.06 }, { x: 498, z: 302, hx: 44, hz: 1.6, rot: -0.1 }, { x: 341, z: 317.5, hx: 9, hz: 2.4, rot: 0.97 }, { x: 581, z: 340, hx: 1.2, hz: 15, rot: 0 }], x: 440, z: 310, rot: 0, area: 'motijheel', build: palace },
  { id: 'rajarbagh', bn: 'রাজারবাগ', en: 'Rajarbagh corner wall', osm: [], clear: [{ x: 438, z: -243, hx: 29, hz: 1.4, rot: -0.65 }], x: 438, z: -243, rot: 0, area: 'fakirapool', build: rajarbagh },
];
