/** Jele Para: fishing village on the south-west shore, with a jetty, drying racks and beached boats. */
import type { Mat } from '../types';
import { K, bulb, gable, leanto, pole, prop, rail, stall, storey, wall, wire, type Look } from './kit';

const pi = Math.PI;
interface Hut { w: number; d: number; wall: Mat; roof: Mat; f?: number; bays: [string, string, string, string]; ver?: boolean; wood?: Mat; fit?: number; tier?: 1 | 2 | 3; deep?: number }

/** Tin or bamboo hut. f = floor height: 0.3 sits on a mud plinth, 1.1 stands on stilts with a stair. */
export function hut(k: K, h: Hut) {
  const { w, d } = h, f = h.f ?? 0.3, H = 2.55, st = f > 0.5, L: Look = { wall: h.wall, trim: 'woodDark', wood: h.wood ?? 'woodDark', plain: true }, vd = h.ver ? 1.7 : 0;
  k.keepRect(0, vd / 2, w, d + vd, 1.3);
  if (st) {
    k.box(0, f - 0.14, vd / 2, w + 0.2, 0.14, d + vd + 0.2, 'wood');
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) k.box((sx * (w - 0.2)) / 2, -1, sz < 0 ? -d / 2 + 0.1 : d / 2 + vd - 0.1, 0.2, f + 0.86, 0.2, 'woodDark');
    k.ramp(w * 0.18, 0, d / 2 + vd + 0.95 + 0.1, 1.3, f, 1.75, 'wood', { rot: pi, text: '#steps' });
  } else k.box(0, -(h.deep ?? 0.4), vd / 2, w + 0.7, f + (h.deep ?? 0.4), d + vd + 0.7, 'sandbag', { text: '#plain', tint: 0.82 });
  storey(k, w, d, f, H, h.bays, L, 0.18);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.deco((sx * w) / 2, f, (sz * d) / 2, 0.16, H, 0.16, 'woodDark', { text: '#grain' });
  gable(k, 0, f + H, 0, w, d, h.roof === 'thatch' ? 1.9 : 1.4, h.roof, { end: h.wall, over: 0.4 });
  if (h.ver) {
    const n = Math.max(2, Math.round(w / 2.4));
    for (let i = 0; i <= n; i++) k.deco(-w / 2 + 0.1 + (i * (w - 0.2)) / n, f, d / 2 + vd - 0.12, 0.13, H - 0.55, 0.13, 'wood');
    k.at(0, f + H - 0.58, d / 2 + vd / 2 + 0.1).ramp(0, 0, 0, w + 0.4, 0.5, vd + 0.2, h.roof, { rot: pi, text: '#sheet' });
    if (st) for (const s of [-1, 1]) rail(k.at(s * (w * 0.5 - 0.05), f, d / 2 + vd / 2, pi / 2), vd - 0.2, 'wood', 0.85);
    if (st) { const a = w * 0.18 - 0.72 + w / 2; rail(k.at(-w / 2 + a / 2, f, d / 2 + vd - 0.05), a, 'wood', 0.85); }
  }
  const x1 = w / 2 - 0.18, z0 = -d / 2 + 0.18;
  if ((h.fit ?? 0) === 0) { prop(k, 'bed', -x1 + 0.6, f, z0 + 1.05, 0, 0.95); prop(k, 'basket', x1 - 0.5, f, z0 + 0.45); prop(k, 'table', x1 - 1.0, f, z0 + 1.35, 0, 0.75); }
  else if (h.fit === 1) { prop(k, 'sacks', -x1 + 1.0, f, z0 + 0.65, 0); prop(k, 'cage', x1 - 0.6, f, z0 + 0.5, 0); k.prop('floats', x1 - 0.8, f, z0 + 1.6); }
  else { prop(k, 'crate', -x1 + 0.6, f, z0 + 0.6, 0.1); prop(k, 'crate', -x1 + 1.7, f, z0 + 0.55, 0.2, 0.8); prop(k, 'basket', x1 - 0.5, f, z0 + 0.5); prop(k, 'basket', x1 - 1.2, f, z0 + 0.5, 1); }
  bulb(k, 0, f + H, 0, 0.3, 0.9); k.loot(0.2, f, 0.1, h.tier ?? 1);
}

export function jele(k: K) {
  const H = (x: number, z: number, r: number, h: Hut) => hut(k.at(x, 0, z, r), h);
  H(-13, -15, 0.35, { w: 6.2, d: 4.6, wall: 'tinBlue', roof: 'tinRust', bays: ['WD.', '.X.', 'W.', 'X'], ver: true, wood: 'paintGreen', tier: 2 });
  H(1, -21, -0.05, { w: 6.6, d: 4.8, wall: 'bamboo', roof: 'thatch', bays: ['WDW', '.D.', '.W', 'W.'], ver: true });
  H(13.5, -16, -0.5, { w: 6, d: 4.4, wall: 'tinRust', roof: 'tinRust', bays: ['.DW', 'W.', 'W.', '..'], ver: true, fit: 1 });
  H(23, -7.4, -1.25, { w: 6.4, d: 4.6, wall: 'bamboo', roof: 'tinRust', bays: ['WD.', '.X.', 'X', 'W.'], ver: true, tier: 2 });
  H(22.5, 13, -1.9, { w: 6, d: 4.6, wall: 'tinGreen', roof: 'tinRust', bays: ['.DW', 'X.', 'W.', 'X'], ver: true, wood: 'paintBlue', fit: 2 });
  H(-21, -4.6, 1.25, { w: 6, d: 4.4, wall: 'bamboo', roof: 'thatch', f: 1.1, bays: ['W.D', '.X.', 'X', 'W.'], ver: true, tier: 2 });
  H(-15.6, 8.6, 1.9, { w: 5.6, d: 4.2, wall: 'woodDark', roof: 'thatch', f: 1.1, bays: ['W.D', 'W.', '..', 'W.'], ver: true, fit: 1, tier: 2 });
  H(10.6, 23.4, 2.95, { w: 5.8, d: 4.2, wall: 'bamboo', roof: 'tinRust', f: 1.1, bays: ['W.D', '.X.', 'W.', 'X'], ver: true, fit: 2, tier: 2 });

  // ---- fish landing shed
  const A = k.at(-3.4, 0, 17.4, 0.12);
  A.box(0, -0.3, 0, 12.4, 0.55, 7.6, 'concrete', { text: '#pavers' }); A.keepRect(0, 0, 12, 7, 1.5);
  for (let i = 0; i < 4; i++) for (const z of [-3.4, 3.4]) A.box(-5.8 + i * 3.87, 0.25, z, 0.24, 3, 0.24, 'concrete');
  A.box(-5.8, 0.25, 0, 0.2, 2.2, 5.4, 'tinBlue'); gable(A, 0, 3.25, 0, 12, 7.2, 1.7, 'tinBlue', { over: 0.6 }); A.prop('truss', 0, 3.2, 0, 0, 1, { a: [11.9, 7, 1.6, 4], m: 'wood' });
  A.deco(0, 2.6, 3.62, 4.4, 0.7, 0.1, 'signage', { text: 'জেলে পাড়া মাছের আড়ত' });
  A.box(-1.6, 0.25, -1.2, 3, 0.8, 1.1, 'concrete', { text: '#pavers' }); A.box(2.8, 0.25, -1.2, 2.6, 0.8, 1.1, 'concrete', { text: '#pavers' }); prop(A, 'crate', 4.9, 0.25, 2.2, 0.2); prop(A, 'crate', 4.8, 0.25, 1, 0.05, 0.85); for (const [x, z] of [[-3.4, 1.6], [-2.5, 2.1], [0.8, 2.2], [1.6, 1.5]]) prop(A, 'basket', x, 0.25, z, x);
  for (let i = 0; i < 3; i++) A.prop('basket', -2.4 + i * 0.8, 1.05, -1.2, i); bulb(A, -2, 3.4, 0, 0.7, 1.5); bulb(A, 3, 3.4, 0, 0.7, 1.5); A.loot(-4.6, 0.25, -2.4, 2); A.loot(0.6, 0.25, 0.6, 1);

  // ---- jetty to the south-west
  const J = k.at(-19.6, 0, 20.4, -pi / 4), JL = 30;
  J.ramp(0, -0.3, -2.1, 2.6, 0.45, 1.6, 'wood', { text: '#plank' }); J.box(0, 0.03, JL / 2 - 1.3, 2.6, 0.12, JL, 'wood'); J.prop('jettyPosts', 0, 0.03, JL / 2 - 1.3, 0, 1, { a: [JL, 2.5, 8] });
  J.box(0, 0.03, JL + 0.7, 7, 0.12, 4.2, 'wood'); J.prop('jettyPosts', 0, 0.03, JL + 0.7, 0, 1, { a: [4, 6.6, 8] });
  for (const z of [6, 14.4, 22.2]) J.hide(1.25, 0.15, z, 0.26, 0.75, 0.26, 'wood');
  { const h = J.at(-2.1, 0.15, JL + 0.7, pi / 2); wall(h.at(0, 0, -1, pi), 3.4, 0, 2.3, '.', { wall: 'bamboo', trim: 'wood', wood: 'wood', plain: true }, 0.18); wall(h.at(-1.65, 0, 0, -pi / 2), 1.8, 0, 2.3, '.', { wall: 'bamboo', trim: 'wood', wood: 'wood', plain: true }, 0.18); wall(h.at(1.65, 0, 0, pi / 2), 1.8, 0, 2.3, '.', { wall: 'bamboo', trim: 'wood', wood: 'wood', plain: true }, 0.18); leanto(h, 0, 2.3, 0.15, 3.8, 2.7, 0.5, 'thatch'); }
  prop(J, 'crate', 2.6, 0.15, JL + 1.8, 0.2); prop(J, 'crate', 2.7, 0.15, JL + 0.7, 0, 0.8); J.prop('floats', 0.8, 0.15, 11); prop(J, 'basket', -0.9, 0.15, 17.6, 0.5); prop(J, 'barrel', 0.95, 0.15, 25.2);
  J.loot(0.2, 0.15, JL + 1.2, 3); J.loot(0, 0.15, 13, 1); J.prop('lampPost', -1.15, 0.15, JL - 4, pi / 2, 1, { a: [3.4] });
  J.prop('boat', 3.2, -2.35, 17, 0.05, 1, { a: [8.4, 2.1, 0, 1] }); J.prop('boat', -3.1, -2.35, 9.4, 3.1, 1, { a: [6.8, 1.8, 0, 0] }); J.prop('boat', 4.9, -2.35, 29.4, 0.3, 1, { a: [9.6, 2.3, 0, 1] });
  J.hide(3.2, -2.6, 17, 1.7, 0.9, 6.4, 'wood'); J.hide(-3.1, -2.6, 9.4, 1.4, 0.8, 5.2, 'wood'); J.hide(4.9, -2.6, 29.4, 1.8, 0.95, 7.2, 'wood', { rot: 0.3 });
  J.keepRect(0, 10, 4, 30, 1);

  // ---- boats ashore: upturned hulls make low cover
  for (const [x, z, r, l, w, up] of [[-26.4, 12.4, 0.6, 7.4, 2, 1], [3.6, 29.4, 1.9, 7, 1.9, 1], [-9.4, 27.6, 1.2, 8.2, 2.1, 0], [18.6, 25.4, 0.7, 6.4, 1.8, 0], [-27.8, 3.4, 0.2, 6.6, 1.8, 0], [8.4, 5.6, 0.9, 6.8, 1.9, 1]] as const) {
    k.prop('boat', x, up ? 0 : 0.05, z, r, 1, { a: [l, w, up, up ? 0 : l > 8 ? 1 : 0] }); k.hide(x, 0, z, w * 0.82, w * (up ? 0.78 : 0.42), l * 0.82, 'wood', { rot: r }); k.keep(x, z, l * 0.55);
    if (!up) for (const s of [-1, 1]) k.at(x, 0, z, r).deco(s * 0.5, 0, 0, 0.2, 0.12, 1.6, 'woodDark');
  }
  // ---- drying ground
  for (const [x, z, r, l] of [[-3, -8, 0.15, 7], [-2.4, -4.6, 0.12, 7], [6.6, -7, -0.2, 6], [-6, 2.2, 0.5, 6], [16.6, 4.4, 1.3, 6]] as const) { k.prop('fishrack', x, 0, z, r, 1, { a: [l, x] }); k.hide(x, 0, z, l, 1.75, 0.55, 'bamboo', { rot: r, soft: true }); k.keep(x, z, l * 0.55); }
  for (const [x, z, r, l] of [[4.6, -1.4, 0.1, 5], [0.6, 9, -0.1, 4.6], [11.6, 12.2, 1.1, 4.4]] as const) { k.prop('matrack', x, 0, z, r, 1, { a: [l, 1.5] }); k.hide(x, 0, z, l, 0.82, 1.5, 'bamboo', { rot: r }); k.keep(x, z, 3); }
  for (const [x, z, r, w] of [[-9.4, -8.2, 1.2, 5], [14.4, -4.4, 0.4, 5.6], [-24.6, 17, 2.2, 5], [18.4, 19.4, 0.2, 5]] as const) { const n = k.at(x, 0, z, r); n.prop('net', 0, 0, 0, 0, 1, { a: [w, 2.1, 0.5] }); for (const s of [-1, 0, 1]) n.deco((s * w) / 2, 0, 0, 0.1, 2.25, 0.1, 'bamboo', { text: '#grain' }); }
  k.prop('hay', -26, 0, -13.4, 0, 1, { a: [1] }); k.cyl(-26, 0, -13.4, 1.4, 1.7, 'thatch', { tint: -1 }); k.keep(-26, -13.4, 3); k.prop('hay', 7.4, 0, -27, 0.6, 1, { a: [0.8] }); k.cyl(7.4, 0, -27, 1.15, 1.4, 'thatch', { tint: -1 }); k.keep(7.4, -27, 2.6);
  prop(k, 'tubewell', 7.6, 0, -13, 0.4); prop(k, 'cart', -4.6, 0, -13.4, 1.2); prop(k, 'cage', -8.6, 0, -19.4, 0.3); prop(k, 'cage', 17.4, 0, -12.6, -0.6); prop(k, 'sacks', 5.8, 0, 16.4, 0.3); prop(k, 'crate', -12.2, 0, 14.6, 0.4); prop(k, 'barrel', 17.8, 0, 9.6);
  stall(k, 25.6, 3.2, -1.7, 2.5, 'clothYellow', 4); prop(k, 'bench', 22.4, 0, 4.2, 1.4);
  k.prop('laundry', 16, 0, -21.4, -0.5, 1, { a: [4.4, 5] }); k.prop('laundry', -19, 0, -19.6, 0.5, 1, { a: [4.6, 2] }); k.prop('floats', -10.4, 0, 21.4); k.prop('floats', 7, 0, 27.6, 1);
  const a = pole(k, 26.8, 6.6, 7.4, 1, -pi / 2), b = pole(k, 9.2, 8, 7.4, 1, pi), c = pole(k, -10.6, 3.6, 7.4, 1, pi / 2), d = pole(k, -8.6, -23.4, 7.4, 1, 0); wire(k.c, a, b, 0.8, 2); wire(k.c, b, c, 0.9, 2); wire(k.c, c, d, 1, 2);
  k.loot(24, 0, 1.6, 1); k.loot(5.8, 0, 7.2, 1); k.loot(-8.2, 0, 25.4, 1); k.loot(-24.2, 0, 8.6, 1);
  k.keep(0, 0, 8); k.keep(-18, 18, 5);
}
