/** Shahbagh: the National Museum, Aziz Super Market, the flower shops and the hospital corners of the crossing. */
import { arcade, bulb, slabHole, type K } from '../../structures/kit';
import type { Mat } from '../../types';
import type { LandmarkDef } from '../types';
import { B, face, flight, hedge, mass, pierced, prop, rail, sign, steps, type Style } from './campus-lib';

const W: Mat = 'plasterWhite', C: Mat = 'plasterCream';
/** Showcase with its collider. */
const vitrine = (k: K, x: number, y: number, z: number, r: number, v: number) => { k.prop('campus-case', x, y, z, r, 1, { a: [v] }); k.hide(x, y, z, 1.4, 1.5, 0.7, 'glass', { rot: r }); };
/** Quarter-round corner of a building: a drum with flat faces of windows from angle a0 to a1. */
function corner(k: K, x: number, z: number, r: number, h: number, a0: number, a1: number, n: number, storeys: number, style: Style, m: Mat, trim: Mat, y = 0, dep = 0.4) {
  const st = (a1 - a0) / n, w = 2 * r * Math.sin(st / 2) + 0.06, q = r * Math.cos(st / 2) + 0.02; k.cyl(x, 0, z, r * Math.cos(st / 2) - 0.03, h, m);
  for (let i = 0; i < n; i++) { const a = a0 + (i + 0.5) * st; face(k.at(x + Math.sin(a) * q, 0, z + Math.cos(a) * q, a), w, h - y, storeys, 2, style, m, { trim, dep, y }); }
}

const museum: LandmarkDef = {
  id: 'museum', bn: 'বাংলাদেশ জাতীয় জাদুঘর', en: 'Bangladesh National Museum', osm: [7392256], x: -501, z: -217.5, rot: Math.PI / 2, area: 'shahbagh',
  clear: [{ x: -501, z: -217.5, hx: 19.6, hz: 19, rot: 0 }, { x: -473, z: -219, hx: 7, hz: 2.4, rot: 0 }],
  build(k) { // front east, local +X = north
    const P = 0.6, H = 6.2, Y1 = 3.8, TOP = P + H, R = 12.6;
    B(k, -16.6, 16.6, 0, P, -16.4, 16.4, 'concrete'); steps(k, 0, 16.4, 11, P, 1.5, 'tile'); steps(k, 16.6, 4, 3, P, 1.5, 'concrete', 0, Math.PI / 2); steps(k, -16.6, 4, 3, P, 1.5, 'concrete', 0, -Math.PI / 2); steps(k, 0, -16.4, 3, P, 1.5, 'concrete', 0, Math.PI);
    // ---- closed storeys: a cream cube on a colonnade, horned corner towers, scalloped edge
    B(k, -15.4, 15.4, TOP, 18, -15.4, 15.4, C); for (const [x, z, r] of [[0, 15.4, 0], [0, -15.4, Math.PI], [15.4, 0, Math.PI / 2], [-15.4, 0, -Math.PI / 2]]) { const f = k.at(x, TOP, z, r); face(f, 23.6, 18 - TOP, 1, 24, 'ribs', C, { dep: 0.36, tint: 1.03 }); f.prop('campus-scallop', 0, 18 - TOP, 0.2, 0, 1, { a: [23.6, 9, 2.4, 1.5], m: C }); f.deco(0, -0.2, 0.25, 23.8, 0.5, 0.6, W); }
    for (const x of [-14.6, 14.6]) for (const z of [-14.6, 14.6]) { k.prop('campus-horn', x, 0, z, 0, 1, { a: [5.6, 5.6, 19.4, 1.7], m: C, tint: 1.02 }); k.hide(x, 0, z, 5.6, 20, 5.6, 'concrete'); }
    arcade(k.at(0, 0, 15.4), 23.8, P, H, 5, C, { kind: 'flat', pier: 0.7, t: 0.7, crown: 5.6, trim: false, doors: false }); for (const s of [-1, 1]) for (const z of [-6, 0, 6]) k.box(s * 15, P, z + (z ? 0 : -1), 0.7, H, 0.7, C); for (const x of [-8, 8]) k.box(x, P, -15, 0.7, H, 0.7, C);
    // ---- ground floor: hall, two side galleries, long gallery with a balcony
    pierced(k.at(0, 0, R), 9.2, P, H, [[-2.9, 1.9, 2.7], [0, 1.9, 2.7], [2.9, 1.9, 2.7]], W); for (const s of [-1, 1]) arcade(k.at(s * 8.6, 0, R), 8, P, H, 3, W, { kind: 'flat', pier: 0.7, t: 0.24, sill: 0.9, crown: 3.4, trim: false });
    for (const s of [-1, 1]) { const g = k.at(s * R, 0, 0, (s * Math.PI) / 2); pierced(g, 24.7, P, H, [[-4 * s, 1.8, 2.6]], W); }
    pierced(k.at(0, 0, -R, Math.PI), 25.2, P, Y1 - P - 0.2, [[0, 1.8, 2.5]], W); arcade(k.at(0, 0, -R, Math.PI), 25.2, Y1 - 0.2, TOP - Y1 + 0.2, 8, W, { kind: 'flat', pier: 1.2, t: 0.24, sill: 1.1, crown: 2.7, trim: false });
    for (const s of [-1, 1]) pierced(k.at(s * 4.6, 0, 6.9, (s * Math.PI) / 2), 11, P, H, [[2.2 * s, 2, 2.7]], W, 0.2, 'woodDark'); pierced(k.at(0, 0, 1.4), 24.7, P, H, [[-8.6, 2, 2.7], [0, 2.8, 3], [8.6, 2, 2.7]], W, 0.2, 'woodDark');
    B(k, -12.36, 12.36, Y1 - 0.2, Y1, -12.36, -7.6, 'concrete'); rail(k.at(0, Y1, -7.66), 21.4); for (const s of [-1, 1]) { flight(k, s * 11.5, P, -3, 1.5, Y1 - P, 4.6, 'concrete', { rot: Math.PI, rails: true }); k.box(s * 4.4, P, -7.9, 0.4, Y1 - P - 0.2, 0.4, W); }
    k.deco(0, P, 0, 24.7, 0.02, 24.7, 'tile', { tint: 0.92 });
    // ---- exhibits
    k.prop('campus-boat', 0, P, -3.4, 0, 1, { a: [9] }); k.hide(0, P, -3.4, 7, 1.2, 1.3, 'wood'); k.hide(0, P + 1.2, -3.4, 3, 0.7, 1.2, 'bamboo', { soft: true });
    [[7.6, -1, 0], [-7.6, -1, 0], [7.4, 6, 1.571], [9.8, 9, 0], [-7.4, 7, 1.571], [-9.8, 4, 0], [5, -10.4, 0], [-7, -10.2, 0]].forEach(([x, z, r], i) => vitrine(k, x, i > 5 ? Y1 : P, z, r, i)); for (const s of [-1, 1]) { k.box(s * 6.6, P, -10.4, 1.1, 0.9, 1.1, W); k.prop('campus-swami', s * 6.6, P + 0.9, -10.4, 0, 0.62); k.hide(s * 6.6, P + 0.9, -10.4, 0.6, 1.4, 0.5, 'concrete'); }
    k.box(0, P, 6.4, 3.6, 1.05, 0.7, 'woodDark'); sign(k, '~অভ্যর্থনা', 0, P + 0.25, 6.78, 1.8, 0.45); for (const [x, t] of [[-8.6, 'প্রাকৃতিক ইতিহাস'], [0, 'নৌকা ও লোকশিল্প'], [8.6, 'মৃৎশিল্প']] as const) sign(k, '~' + t, x, P + 3.1, 1.44, 2.6, 0.5);
    for (const [x, z, w, r, m] of [[-6.4, -5.8, 3.4, 0.5, 'clothRed'], [6.4, -5.8, 3.4, -0.5, 'clothGreen'], [-9.6, -8.6, 2.6, 1.57, 'clothBlue'], [9.6, -8.6, 2.6, 1.57, 'clothYellow'], [9, 4.4, 3, 0, 'clothBlue'], [-8.6, 9.4, 3, 0.3, 'clothGreen']] as const) { k.box(x, P, z, w, 2.3, 0.16, 'woodDark', { rot: r }); k.deco(x, P + 0.5, z, w - 0.4, 1.4, 0.24, m, { rot: r }); }
    k.box(-3.4, P, 10.2, 0.6, 0.45, 2.2, 'wood'); k.box(3.4, P, 10.2, 0.6, 0.45, 2.2, 'wood');
    for (const [x, y, z, t] of [[0, P, 5.2, 2], [11, P, 6.6, 2], [-11, P, 10.6, 1], [-11, P, 2.6, 1], [3.4, P, -6.4, 2], [-3, P, -11.2, 1], [0, Y1, -11, 3], [10.6, Y1, -10.6, 2], [-10.8, Y1, -11, 1]]) k.loot(x, y, z, t as 1 | 2 | 3);
    for (const [x, z] of [[0, 7], [8.6, 7], [-8.6, 7], [-6, -2.6], [6, -2.6], [0, -10]]) bulb(k, x, TOP, z, 0.9);
    // ---- entrance canopy, sign, forecourt
    B(k, -4.2, 4.2, 4.3, 4.6, 15.5, 19.4, C); for (const s of [-1, 1]) k.box(s * 3.9, 0, 18.9, 0.34, 4.3, 0.34, C); k.deco(0, P, 15, 3, 0.03, 4.8, 'clothRed'); sign(k, 'বাংলাদেশ জাতীয় জাদুঘর', 0, 4.62, 19.3, 7.6, 1); sign(k, 'BANGLADESH NATIONAL MUSEUM', 0, 8.4, 15.82, 9, 0.8);
    for (const s of [-1, 1]) { hedge(k, s * 11, 23.6, 9); hedge(k, s * 11, 34.6, 9); k.box(s * 6.4, 0, 28, 0.6, 0.45, 2.2, 'concrete'); k.box(s * 12, 0, 29, 2.6, 0.9, 1.1, C); k.prop('campus-lawn', s * 12, 0.9, 29, 0, 1, { a: [2.4, 0.9] }); } k.loot(9.4, 0, 27, 1); k.loot(-13, P, -4, 1);
  },
};

const aziz: LandmarkDef = {
  id: 'aziz', bn: 'আজিজ সুপার মার্কেট', en: 'Aziz Super Market', osm: [296799897], x: -556.8, z: -276.5, rot: -0.122, area: 'shahbagh', clear: [{ x: -556.4, z: -270, hx: 9, hz: 2.4, rot: -0.122 }],
  build(k) { // front south to the street
    const P = 0.15, Y1 = 3.55, Y2 = 6.9, X = 9, Z = 5.9, L: Mat = 'plasterCream';
    B(k, -X - 0.1, X + 0.1, 0, P, -Z - 0.1, Z + 0.9, 'tile'); 
    for (const [y, h, up] of [[P, Y1 - P - 0.2, 0], [Y1, Y2 - Y1 - 0.2, 1]] as const) {
      // shop fronts to the street with the way in at the middle; upstairs open windows and two doors to the balcony
      if (!up) arcade(k.at(0, 0, Z), 18, y, h, 5, L, { kind: 'flat', pier: 0.6, t: 0.3, crown: 2.7, trim: false }); else { for (const s of [-1, 1]) arcade(k.at(s * 6.3, 0, Z), 5.4, y, h, 2, L, { kind: 'flat', pier: 0.6, t: 0.24, sill: 0.9, crown: 2.5, trim: false }); pierced(k.at(0, 0, Z), 7.2, y, h, [[-2.2, 1.4, 2.4], [2.2, 1.4, 2.4]], L, 0.24, false); }
      for (const s of [-1, 1]) { const g = k.at(s * X, 0, 0, (s * Math.PI) / 2); pierced(g, 11.4, y, h, up ? [] : [[-0.1 * s, 1.8, 2.6]], L, 0.24, false); }
      if (up) arcade(k.at(0, 0, -Z, Math.PI), 18, y, h, 6, L, { kind: 'flat', pier: 1.5, t: 0.24, sill: 0.9, crown: 2.5, trim: false }); else pierced(k.at(0, 0, -Z, Math.PI), 18, y, h, [[0, 1.5]], L, 0.24, false);
      // passage along the middle, shops on both sides
      const q: Mat = up ? 'plasterBlue' : 'plasterGreen'; pierced(k.at(0, 0, 1.4), 17.5, y, h, [[-6.9, 1.6], [-3.4, 1.6], [0, 2.4], [3.4, 1.6], [6.9, 1.6]], q, 0.14, false); pierced(k.at(0, 0, -1.3), 17.5, y, h, [[-7.7, 1.5], [-3, 1.6], [0, 1.6], [3, 1.6], [7.7, 1.5]], q, 0.14, false);
      for (const x of [-5.3, -1.6, 1.6, 5.3]) B(k, x - 0.06, x + 0.06, y, y + h, 1.4, Z - 0.3, q); for (const x of [-1.5, 1.5]) B(k, x - 0.06, x + 0.06, y, y + h, -Z + 0.24, -1.44, q);
      const goods = (x: number, z: number, r: number, v: number) => prop(k, up ? 'rack' : 'shelf', x, y, z, r, 1, { a: [v] });
      for (const [x, r, w] of [[-8.2, 1, 3], [8.2, -1, 3], [-2.2, -1, 2.6], [5.86, 1, 2.6]]) if (up) goods(x, 3.7, (r * Math.PI) / 2, 2); else { k.prop('campus-books', x, y, 3.7, (r * Math.PI) / 2, 1, { a: [w, x > 0 ? 3 : 7] }); const b = k.at(x, y, 3.7, (r * Math.PI) / 2); b.hide(0, 0, -0.42, w, 2.1, 0.12, 'wood'); b.hide(0, 0, 0.3, w, 0.6, 0.7, 'wood'); } goods(-5.5, -1.8, Math.PI, 2); goods(5.5, -1.8, Math.PI, 1); prop(k, 'counter', -3.6, y, up ? 4.8 : 3, 0, 0.8); prop(k, up ? 'boxes' : 'counter', 6.9, y, up ? 4.7 : 3.2, 0, up ? 1 : 0.8);
      k.loot(-7, y, 4.6, 1); k.loot(3.6, y, 4.8, 2); k.loot(-4.4, y, -3.4, up ? 2 : 1); k.loot(4.2, y, -3, up ? 1 : 2); bulb(k, -4.6, y + h, 0, 0.3); bulb(k, 4.6, y + h, 0, 0.3); bulb(k, up ? 0 : -3.4, y + h, 3.6, 0.4);
    }
    // two stairs at the back corners
    B(k, -X, X, Y1 - 0.2, Y1, -1.4, Z + 1.3, 'concrete');
    for (const s of [-1, 1]) { const [a, b] = s > 0 ? [3.7, 7.1] : [-7.1, -3.7]; slabHole(k, Y1 - 0.2, 0.2, s > 0 ? 0 : -X, s > 0 ? X : 0, -Z, -1.4, a, b, -Z + 0.24, -4.2, 'concrete'); flight(k, s * 2.5, P, -4.94, 1.4, Y1 - P, 4.6, 'concrete', { rot: (s * Math.PI) / 2 }); rail(k.at(s * 5.4, Y1, -4.16), 3.4); rail(k.at(s * 3.66, Y1, -4.93, Math.PI / 2), 1.4); }
    // balcony over the pavement, shop signs, closed floors above, slab tower
    rail(k.at(0, Y1, Z + 1.24), 18, 'metal'); for (const s of [-1, 1]) rail(k.at(s * (X - 0.05), Y1, Z + 0.62, Math.PI / 2), 1.2, 'metal');
    mass(k, 0, Y2 - 0.2, 0.4, 18.4, 6.8, 12.6, L, 2, [6, 6, 3, 3], 'verandas', { dep: 0.9, trim: W, parapet: 0.8 }); mass(k, 0, Y2 + 6.6, -1.2, 15.6, 24, 8.4, L, 8, [8, 8, 4, 4], 'verandas', { dep: 0.7, trim: W, parapet: 1 }); k.box(4, Y2 + 30.6, -1.6, 3.6, 2.8, 3, L); prop(k, 'tank', -3, Y2 + 30.6, -1.4, 0.4, 1.2);
    sign(k, 'আজিজ সুপার মার্কেট', 0, Y2 - 0.15, Z + 1.72, 10, 1.35); ['বইয়ের দোকান', 'পাঠক কর্নার', 'দেশি বুটিক', 'টি-শার্ট ঘর', 'কাগজ ও কলম'].forEach((t, i) => sign(k, (i % 2 ? '!' : '') + t, -7.2 + i * 3.6, 2.76, Z + 0.1, 3.1, 0.55)); for (const [x, t] of [[-6.3, 'নকশি পোশাক'], [6.3, 'পাঞ্জাবি বাজার']] as const) sign(k, t, x, Y1 + 2.52, Z + 0.06, 4.4, 0.5);
    k.loot(0, Y1, Z + 0.6, 1);
  },
};

const flowers: LandmarkDef = {
  id: 'flowershops', bn: 'শাহবাগ ফুলের দোকান', en: 'Shahbagh flower shops', osm: [], x: -425.6, z: -230.4, rot: -2.36, area: 'shahbagh', clear: [{ x: -425.6, z: -230.4, hx: 10.6, hz: 3, rot: -2.36 }],
  build(k) { // counters face the slip road at the crossing
    for (let i = 0; i < 7; i++) { const x = -9.3 + i * 3.1, z = -0.055 * (i - 3) * (i - 3) + 0.4, r = (i - 3) * -0.05; k.prop('campus-flowers', x, 0, z, r, 1, { a: [2.9, i] }); const f = k.at(x, 0, z, r); f.hide(0, 0, -0.92, 2.9, 2.4, 0.08, 'tinBlue', { soft: true }); f.hide(0, 0, 0.25, 2.7, 0.8, 0.9, 'wood'); if (i % 2 === 0) k.loot(x + 0.5, 0, z - 0.45, 1); }
    ['মালঞ্চ পুষ্পালয়', 'রজনীগন্ধা', 'গাঁদা ঘর', 'বকুল ফুল'].forEach((t, i) => { const j = i * 2, x = -9.3 + j * 3.1, z = -0.055 * (j - 3) * (j - 3) + 0.4; sign(k, (i % 2 ? '!' : '') + t, x, 2.42, z + 1.62, 2.7, 0.5, (j - 3) * -0.05); });
    prop(k, 'cart', -4.4, 0, -3.2, 0.5); prop(k, 'basket', 3.2, 0, -2.6, 0); prop(k, 'crate', 5.6, 0, -2.8, 0.4, 0.8); bulb(k, -3.1, 2.5, 0.6, 0.2); bulb(k, 6.2, 2.4, 0.4, 0.2);
  },
};

const T: Mat = 'plasterBlue';
const bmu: LandmarkDef = {
  id: 'bmu', bn: 'বাংলাদেশ মেডিকেল বিশ্ববিদ্যালয় (বিএমইউ)', en: 'Bangladesh Medical University', osm: [296798222, 296798802, 296799763], x: -466, z: -259.6, rot: -0.177, area: 'shahbagh', clear: [{ x: -471.5, z: -259.6, hx: 12.5, hz: 3.4, rot: -0.177 }],
  build(k) { // closed: curved block on the crossing, ward ranges behind
    const h = 21; mass(k, -7.2, 0, 0, 17, h, 5.6, C, 6, [8, 8, 2, 0], 'grid', { dep: 0.5, trim: W, y: 0.6, parapet: 0.9 }); corner(k, 1.3, 0, 2.86, h + 0.9, 0, Math.PI, 5, 6, 'grid', C, W, 0.6, 0.5); k.cyl(1.3, h + 0.9, 0, 3.3, 0.35, W); k.box(-1, 0, 3.6, 4.4, 0.24, 2, 'concrete');
    B(k, -4.2, 1.6, 3.2, 3.5, 2.8, 4.7, W); sign(k, 'বাংলাদেশ মেডিকেল বিশ্ববিদ্যালয়', -6.6, h + 0.95, 2.9, 14, 1.5); sign(k, 'বহির্বিভাগ', -1.4, 3.52, 4.66, 3.4, 0.6); k.deco(-1.4, 0.24, 2.86, 2.6, 2.5, 0.08, 'glass');
    const w = (x: number, z: number, sx: number, sz: number, H: number, n: number, b: [number, number, number, number], st: Style, m: Mat, trim: Mat = W) => { const co = Math.cos(k.rot), si = Math.sin(k.rot), dx = x - k.ox, dz = z - k.oz; mass(k.at(dx * co - dz * si, 0, dx * si + dz * co, -k.rot), 0, 0, 0, sx, H, sz, m, n, b, st, { trim, dep: 0.35, y: 0.6, parapet: 0.9 }); };
    w(-471.7, -280.2, 44, 4.8, 28, 8, [22, 22, 2, 2], 'windows', W, T); w(-461, -295.7, 22.8, 4.4, 28, 8, [11, 11, 2, 2], 'windows', W, T); w(-466.1, -288.4, 4.6, 12, 31, 9, [0, 0, 5, 5], 'glass', T); w(-535.4, -272.9, 9.4, 11, 44, 13, [5, 5, 5, 5], 'glass', W, T);
  },
};
const birdem: LandmarkDef = {
  id: 'birdem', bn: 'বারডেম জেনারেল হাসপাতাল', en: 'BIRDEM General Hospital', osm: [32562248, 236866992], x: -420.1, z: -298.2, rot: 0, area: 'shahbagh',
  build(k) { // closed: tall ribbed slab, and the curved college block on the crossing
    mass(k, 0, 0, 0, 8.4, 54, 21.6, 'concrete', 16, [3, 3, 14, 14], 'fins', { dep: 0.5, trim: W, y: 1, parapet: 1.4 }); for (const z of [-9.4, 8.8]) mass(k, 7.4, 0, z, 9, 40, 4.6, C, 12, [5, 5, 0, 2], 'windows', { trim: W, y: 1 }); k.box(-5.2, 0, 0, 3.4, 47, 4.4, 'concrete'); k.box(0, 54, 0, 5, 3.4, 7, 'concrete');
    sign(k, 'বারডেম', -6.94, 40, 0, 4.2, 1.8, -Math.PI / 2); sign(k, 'বারডেম জেনারেল হাসপাতাল', -4.3, 5, 6.4, 7.4, 1.1, -Math.PI / 2); B(k, -7.4, -4.2, 3.6, 3.9, 3, 9.4, W); k.deco(-4.24, 0, 6.2, 0.1, 2.8, 4, 'glass');
    const q = k.at(0.7, 0, 39.1); mass(q, 1, 0, 0, 13.6, 27, 7.4, C, 8, [6, 6, 0, 3], 'grid', { dep: 0.6, trim: W, y: 1, parapet: 0.9 }); corner(q, -5.8, 0, 3.74, 27.9, -Math.PI, 0, 5, 8, 'grid', C, W, 1, 0.55); q.cyl(-5.8, 27.9, 0, 4.1, 0.35, W); sign(q, 'ইব্রাহিম মেডিকেল কলেজ', 1, 27.1, 3.8, 9.6, 1.2);
  },
};
export const shahbaghGroup: LandmarkDef[] = [museum, aziz, flowers, bmu, birdem];
