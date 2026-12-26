/** Suhrawardy Udyan: glass tower, museum plaza and mural, eternal flame, open-air theatre, Kali temple, railings and stalls. */
import { bulb, drum, pillar, prop, rail, tube, wall, type Look } from '../../structures/kit';
import { quiet } from '../quiet';
import type { LandmarkDef } from '../types';
import { clean, cols, bench, face, fence, foot, lamp, lowWall, PI, shed, tong, trunk, world, type P2 } from './parks-util';

const MX = -340.3, MZ = -63.2, MR = -2.9608; // museum frame: +Z looks north up the approach, +X west
/** Plaza deck: x from -7.6 (mural side, east) to 7 (west), z from the pool end to the head of the steps. */
const X0 = -7.6, X1 = 7, Z0 = -29.4, Z1 = 24.5, TOP = 3, TX = -0.3, TZ = -22.9, OX = 0.6, OZ = -1, HOLE = 3.4;

const museum: LandmarkDef = {
  id: 'stambha', bn: 'স্বাধীনতা স্তম্ভ', en: 'Swadhinata Stambha and Museum of Independence', osm: [12701074], x: MX, z: MZ, rot: MR, area: 'udyan',
  clear: [foot(MX, MZ, MR, -1.3, 0, 9.6, 36), foot(MX, MZ, MR, -0.3, 52, 4.4, 15)],
  build(k) {
    const pale = 'concrete', S = (x0: number, x1: number, z0: number, z1: number) => { if (x1 - x0 > 0.05 && z1 - z0 > 0.05) k.box((x0 + x1) / 2, TOP - 0.3, (z0 + z1) / 2, x1 - x0, 0.3, z1 - z0, 'plasterWhite', { text: '#pavers', tint: 1.02 }); };
    // ---- deck with the round eye and the stair opening inside the mural wall
    const sx0 = -7.38, sx1 = -5.42, sz0 = 5, sz1 = 10.4, e = HOLE;
    S(X0, X1, Z0, OZ - e); S(X0, OX - e, OZ - e, sz0); S(OX - e, OX + e, OZ + e, sz0); S(OX + e, X1, OZ - e, sz0); S(sx1, X1, sz0, sz1); S(X0, sx0, sz0, sz1); S(X0, X1, sz1, Z1);
    tube(k, OX, TOP - 0.3, OZ, e, e * 1.42, 0.325, 'concrete', { tint: 1.12, sides: 32, solid: false }); tube(k, OX, TOP, OZ, e, e + 0.36, 0.62, 'concrete', { tint: 1.1, sides: 32 });
    k.prop('parks-lights', 2.4, TOP, 13.5, 0, 1, { a: [5, 6, 1.7, 3.2] }); k.prop('parks-lights', TX, TOP, -12, 0, 1, { a: [6, 4, 1.7, 1.9] });
    // ---- outer walls of the hall underneath
    const L: Look = { wall: pale, trim: 'concrete', wood: 'metal', plain: true };
    k.box((X0 + X1) / 2, 0, Z0 + 0.15, X1 - X0, TOP - 0.3, 0.3, pale, { tint: 1.1 }); k.box(X1 - 0.15, 0, (Z0 + Z1) / 2, 0.3, TOP - 0.3, Z1 - Z0 - 0.6, pale, { tint: 1.1 });
    wall(k.at(X0, 0, -14.4, -PI / 2, 1.1), 3, 0, TOP - 0.3, 'C', L, 0.3); k.box(X0 + 0.15, 0, (Z0 - 15.9) / 2, 0.3, TOP - 0.3, -15.9 - Z0, pale, { tint: 1.1 }); k.box(X0 + 0.15, 0, (Z1 - 12.9) / 2, 0.3, TOP - 0.3, Z1 + 12.9, pale, { tint: 1.1 });
    k.box((X0 + 3.6) / 2, 0, Z1 - 0.15, 3.6 - X0, TOP - 0.3, 0.3, pale); wall(k.at(5.3, 0, Z1, 0, 1.1), 3.4, 0, TOP - 0.3, 'C', L, 0.3);
    for (const [x, z, w, d] of [[X1 - 0.16, (Z0 + Z1) / 2, 0.32, Z1 - Z0], [(X0 + X1) / 2, Z0 + 0.16, X1 - X0 - 0.64, 0.32]]) k.box(x, TOP, z, w, 0.42, d, pale, { tint: 1.12 });
    // ---- broad steps on the north side, with the entrance passage beside them
    k.ramp((X0 + 3.3) / 2, 0, Z1 + 4.5, 3.3 - X0, TOP, 9, 'plasterWhite', { rot: PI, text: '#steps' });
    k.box(3.45, 0, Z1 + 2.2, 0.3, TOP, 4.4, pale, { tint: 1.1 }); k.box(3.45, 0, Z1 + 5.9, 0.3, 1.75, 3, pale, { tint: 1.1 }); k.box(3.45, 0, Z1 + 8.4, 0.3, 0.8, 2, pale, { tint: 1.1 });
    k.box(X1 - 0.15, 0, Z1 + 3.2, 0.3, 2.3, 6.4, pale, { tint: 1.1 }); k.box(5.3, TOP - 0.3, Z1 + 0.6, 3.4, 0.9, 1.2, pale, { tint: 1.1 });
    k.deco(5.3, TOP - 0.18, Z1 + 1.23, 3.1, 0.66, 0.06, 'signage', { text: '~স্বাধীনতা জাদুঘর' }); k.deco(X1 + 0.03, 0.9, Z1 + 3.4, 0.06, 0.7, 4.4, 'concreteDark'); k.at(X1 + 0.07, 1, Z1 + 3.4, PI / 2).deco(0, 0, 0, 4.1, 0.52, 0.05, 'signage', { text: '~স্বাধীনতা জাদুঘর  MUSEUM OF INDEPENDENCE' });
    // ---- mural wall: hollow at the stair, solid elsewhere
    const m0 = -15, m1 = Z1, mh = 4.3, xc = (X0 - 5.2) / 2;
    k.box(xc, TOP, (m0 + 2.9) / 2, 2.4, mh, 2.9 - m0, pale, { tint: 1.08 }); k.box(xc, TOP, (10.6 + m1) / 2, 2.4, mh, m1 - 10.6, pale, { tint: 1.08 });
    k.box(X0 + 0.11, TOP, 6.75, 0.22, mh, 7.7, pale, { tint: 1.08 }); k.box(-5.31, TOP, 7.8, 0.22, mh, 5.6, pale, { tint: 1.08 }); wall(k.at(-5.2, 0, 3.95, PI / 2, 1.08), 2.1, TOP, mh, 'C', L, 0.22);
    k.box(xc, TOP + mh - 0.02, 6.75, 2.4, 0.14, 7.7, 'glass'); k.deco(xc, TOP + mh, (m0 + m1) / 2, 0.9, 0.22, m1 - m0 - 1, 'glass');
    k.at(-5.2, TOP, (m0 + m1) / 2, PI / 2).prop('parks-mural', 0, 1.35, 0, 0, 1, { a: [m1 - m0, mh - 1.35, 1] }); k.at(X0, TOP, (m0 + m1) / 2, -PI / 2).prop('parks-mural', 0, 1.35, 0, 0, 1, { a: [m1 - m0, mh - 1.35, 4] });
    k.ramp((sx0 + sx1) / 2, 0, (sz0 + sz1) / 2, sx1 - sx0 - 0.02, TOP, sz1 - sz0, 'concrete', { rot: PI, text: '#flight' }); rail(k.at(-5.42, 0, 9.4, PI / 2), 1.9, 'metal');
    // ---- the tower, standing in a kerbed square
    k.prop('parks-stambha', TX, 0, TZ, 0, 1, { a: [5, 45.7, 34] }); k.hide(TX, 0, TZ, 5, 45.7, 5, 'glass');
    for (const s of [-1, 1]) { k.box(TX + s * 4.05, TOP, TZ, 0.34, 0.5, 8.4, pale, { tint: 1.12 }); k.box(TX, TOP, TZ + s * 4.05, 7.8, 0.5, 0.34, pale, { tint: 1.12 }); } k.deco(TX, TOP, TZ, 7.8, 0.03, 7.8, 'glass', { tint: 0.8 });
    // stone seats: the only cover out here
    for (const [x, z, r] of [[4.6, 8.4, 0], [0.4, 12.6, PI / 2], [4.4, 17.2, 0], [-1.8, 19.6, 0], [4.7, -8.4, 0], [-1.7, -10.6, PI / 2], [3.6, -15.4, 0]]) k.box(x, TOP, z, 2.6, 0.95, 0.75, 'concreteDark', { rot: r, tint: 1.15 });
    // ---- pool edge: low kerb outside the walkway
    k.box(-10.35, -0.5, -7.9, 0.3, 0.95, 50, pale, { tint: 1.1 }); k.box(-1.2, -0.5, -33.1, 18.2, 0.95, 0.3, pale, { tint: 1.1 }); k.box(8.0, -0.5, -7.9, 0.2, 0.85, 50, pale, { tint: 1.1 });
    // ---- museum hall
    k.box((X0 + X1) / 2, -0.2, (Z0 + Z1) / 2, X1 - X0 - 0.6, 0.24, Z1 - Z0 - 0.6, 'concreteDark', { text: '#pavers', tint: 0.8 });
    const R = 5.3, g = 0.235; for (const [a, b] of [[g, PI - g], [PI + g, 1.5 * PI - g], [1.5 * PI + g, 2 * PI - g]]) tube(k, OX, 0.04, OZ, R - 0.24, R, TOP - 0.34, 'brickDark', { a0: a, a1: b, tint: 0.9 });
    tube(k, OX, 0.04, OZ, 2.35, 2.7, 0.48, 'concreteDark', { sides: 28 }); k.hide(OX, 0.04, OZ, 3.3, 0.3, 3.3, 'glass'); k.prop('parks-fall', OX, 0.36, OZ, 0, 1, { a: [1.5, 3.1, 2.36] });
    for (const [x, z] of [[-3.2, 8.2], [2.4, 8.2], [-3.2, 15], [2.4, 15], [-3.2, 21], [2.4, 21], [-4.4, -10.5], [3.8, -10.5], [-4.4, -16.8], [3.8, -16.8]]) k.box(x, 0.04, z, 0.5, TOP - 0.34, 0.5, 'concrete');
    for (const [x, z, r, v] of [[-0.4, 9.6, 0.1, 0], [4.7, 10.6, PI / 2, 1], [-0.4, 13, 0, 2], [-5.6, 14.8, PI / 2, 3], [4.4, 14.6, PI / 2, 0], [-0.4, 17.6, 0, 1], [-5.4, 19.4, PI / 2, 2], [0, 21.4, 0.1, 3], [0, -10.4, 0, 1], [-5.6, -20, PI / 2, 2], [4.9, -20.4, PI / 2, 3], [-0.3, -27.6, 0, 0]]) { k.prop('parks-panel', x, 0.04, z, r, 1, { a: [2.3, 2.1, v] }); k.at(x, 0.04, z, r).hide(0, 0, 0, 2.3, 2.3, 0.14, 'glass'); }
    for (const [x, z, w] of [[-5.9, -9.4, 1.6], [5.4, -7.8, 1.6], [5.3, -25.8, 2]]) { k.box(x, 0.04, z, w, 0.85, 0.8, 'woodDark', { text: '#grain' }); k.deco(x, 0.89, z, w - 0.1, 0.3, 0.7, 'glass'); }
    for (const [x, z] of [[-3, 11.6], [2.2, 11.6], [2, 19.2], [-3, 18.6], [-3.6, -13.6], [3.6, -13.6], [-4.8, -24], [4.4, -24], [-0.3, -28.6], [OX - 3.4, OZ], [OX + 3.4, OZ]]) bulb(k, x, TOP - 0.3, z, 0.3, 0.9);
    k.loot(-1.8, 0.04, 14.9, 1); k.loot(5.4, 0.04, 20.6, 1); k.loot(-6, 0.04, -26.8, 2); k.loot(5.6, 0.04, -14.6, 2); k.loot(TX, 0.04, -28.4, 3); k.loot(OX + 3.9, 0.04, OZ - 1.4, 1); k.loot(2.4, TOP, -17.4, 1); k.loot(-6.2, 0.04, 22.6, 1);
    // ---- brick approach from the flame, between the clipped hedges
    k.box(-0.3, -0.1, 52, 7.2, 0.15, 27.5, 'brick', { text: '#herring' }); for (const s of [-1, 1]) for (const z of [43, 52, 61]) { lamp(k, -0.3 + s * 3.9, z, s > 0 ? -PI / 2 : PI / 2, 4.2); k.box(-0.3 + s * 4.1, 0, z + 4.4, 0.5, 0.55, 6.4, 'brick'); }
    for (const [x, z, s] of [[-3, 46, 1], [2.4, 49.5, -1], [-3, 56, 1], [2.4, 59.5, -1]]) bench(k, x, z, (s * PI) / 2);
  },
};

const FX = -352.6, FZ = -133.2;
const flame: LandmarkDef = {
  id: 'shikha', bn: 'শিখা চিরন্তন', en: 'Shikha Chirantan', osm: [12762748, 941978155, 941978154], x: FX, z: FZ, rot: 0.18, area: 'udyan', clear: [foot(FX, FZ, 0.18, 0, 0, 9, 8.4)],
  build(k) {
    quiet(k, 0, 0.8, 15.6, 14.6);
    drum(k, 0, 0, 0, 4.6, 0.15, 'concrete'); drum(k, 0, 0.15, 0, 3.6, 0.15, 'concrete', { tint: 1.1 }); drum(k, 0, 0.3, 0, 2.6, 0.15, 'concrete', { tint: 1.18 });
    k.prop('parks-flame', 0, 0.45, 0); k.hide(0, 0.45, 0, 2.1, 1.05, 2.1, 'concrete');
    for (const [a, b] of [[1.95, 2.85], [2 * PI - 2.85, 2 * PI - 1.95]]) { tube(k, 0, 0, 0, 6.6, 7.05, 1.2, 'brick', { a0: a, a1: b }); tube(k, 0, 1.2, 0, 6.5, 7.15, 0.1, 'concrete', { a0: a, a1: b, solid: false }); }
    k.prop('parks-flag', -5.6, 0, 1.5, 0, 1, { a: [9.5] }); k.hide(-5.6, 0, 1.5, 0.3, 9.5, 0.3, 'metal');
    k.prop('parks-plate', 4.9, 0, 3.4, -0.5, 1, { a: [2, 1], t: '~শিখা চিরন্তন' }); k.at(4.9, 0, 3.4, -0.5).hide(0, 0, 0, 2, 1.5, 0.2, 'concrete');
    // red brick wing walls either side, along the drive
    for (const [x, z, r, w, h] of [[-371.6, -134, 0.19, 17, 1.5], [-335.8, -141.3, 0.18, 13.5, 1.5]]) { const f = world(k, x, z, r); f.box(0, 0, 0, w, h, 0.5, 'brick'); f.box(0, h, 0, w + 0.2, 0.12, 0.7, 'concrete'); f.box(0, 0, 1.3, w * 0.7, 0.5, 1.6, 'brick'); f.deco(0, 0.42, 1.3, w * 0.7 - 0.4, 0.12, 1.2, 'thatch', { tint: 0.55 }); }
  },
};

const mancha: LandmarkDef = {
  id: 'muktamancha', bn: 'মুক্তমঞ্চ', en: 'Open-air theatre, Suhrawardy Udyan', osm: [], x: -402, z: -8, rot: -0.785, area: 'udyan', clear: [foot(-402, -8, -0.785, 0, 4, 12.5, 11)],
  build(k) {
    tube(k, 0, 0, 0, 0, 4, 0.6, 'concrete', { sides: 28 }); k.ramp(-4.5, 0, -0.4, 1.6, 0.6, 1.2, 'concrete', { rot: PI / 2, text: '#steps' }); k.ramp(4.5, 0, -0.4, 1.6, 0.6, 1.2, 'concrete', { rot: -PI / 2, text: '#steps' });
    tube(k, 0, 0, 0, 4.25, 4.6, 3.1, 'brick', { a0: PI - 0.75, a1: PI + 0.75 }); tube(k, 0, 3.1, 0, 4.15, 4.7, 0.14, 'concrete', { a0: PI - 0.75, a1: PI + 0.75, solid: false });
    // fan of brick seats, cut by two stairs
    for (let i = 0; i < 4; i++) for (const [a, b] of [[-1.12, -0.42], [-0.3, 0.3], [0.42, 1.12]]) tube(k, 0, 0, 0, 6.6 + i * 1.7, 6.6 + (i + 1) * 1.7 + (i < 3 ? 0.02 : 0), 0.45 * (i + 1), 'brick', { a0: a, a1: b, tint: 1 - i * 0.03 });
    for (const s of [-1, 1]) k.at(0, 0, 0, s * 0.36).ramp(0, 0, 10, 1.25, 1.8, 6.8, 'concrete', { text: '#steps' });
    for (const s of [-1, 0, 1]) k.at(0, 0, 0, s * 0.72).box(0, 1.8, 13.1, 4.6, 0.75, 0.3, 'brick');
    for (const x of [-1.7, 1.5]) prop(k, 'crate', x, 0.6, -1.9, x, 0.95); k.loot(0, 0.6, -2.6, 2); k.loot(-6.4, 1.8, 10.2, 1);
    lamp(k, -8.4, 0.5, 0.8); lamp(k, 8.4, 0.5, -0.8);
  },
};

const KX = -295, KZ = 61.3, KR = -0.53;
const kali: LandmarkDef = {
  id: 'kalimandir', bn: 'রমনা কালী মন্দির', en: 'Ramna Kali Mandir and Ma Anandamayi Ashram', osm: [1151616624, 1151616627, 507710013, 1151616625], x: KX, z: KZ, rot: KR, area: 'udyan',
  clear: [foot(KX, KZ, KR, 0, 0.5, 9.5, 10), { x: -294.6, z: 78.2, hx: 7, hz: 4.6, rot: 1.88 }, { x: -284.4, z: 77.5, hx: 4, hz: 5, rot: 0 }],
  build(k) {
    quiet(k, 0, 0.5, 21, 20.5); const yard = world(k, -292.2, 78.5); quiet(yard, 0, 0, 23.4, 17); quiet(yard, -1.8, 11.6, 19.8, 6.4); // temple, then ashram, small temples and ghat
    k.box(0, 0, 0, 15.6, 0.6, 15.6, 'plasterWhite', { text: '#pavers' }); k.ramp(0, 0, 8.7, 7, 0.6, 1.8, 'concrete', { rot: PI, text: '#steps' }); for (const s of [-1, 1]) k.ramp(s * 8.7, 0, 0, 4, 0.6, 1.8, 'concrete', { rot: (-s * PI) / 2, text: '#steps' });
    k.prop('parks-kali', 0, 0.6, 0, 0, 1, { a: [29, 6.6, 4.2] }); k.hide(0, 0.6, 0, 8.6, 7, 8.6, 'plasterCream'); k.hide(0, 7.6, 0, 6.4, 9, 6.4, 'plasterCream'); k.hide(0, 16.6, 0, 3, 9, 3, 'plasterCream'); k.hide(0, 4.8, 0, 13.6, 1, 13.6, 'plasterCream');
    // closed sanctuary: glass doors in cream arches
    k.box(0, 0.6, 0, 8.6, 4.6, 8.6, 'plasterCream'); for (let a = 0; a < 4; a++) k.at(0, 0.6, 4.3, 0).at(0, 0, -4.3, (a * PI) / 2).prop('parks-face', 0, 0, 4.3, 0, 1, { a: [0.05, 3, 2, 3.4, 1, a ? 2 : 4, 8.2], m: 'plasterWhite' });
    for (let a = 0; a < 4; a++) { const f = k.at(0, 0.6, 0, (a * PI) / 2); cols(f, 0, 4, 0.24, 'plasterCream', 2, [[-6.5, 6.5], [-2.2, 6.5], [2.2, 6.5]]); }
    k.deco(0, 4.55, 6.98, 4.4, 0.6, 0.08, 'signage', { text: 'শ্রী শ্রী রমনা কালী মন্দির' });
    // ashram and the two small temples, all closed
    const as = world(k, -294.6, 78.2, 1.88 - PI / 2); as.box(0, 0, 0, 7.4, 9.2, 12, 'plasterWhite'); as.prop('parks-band', 0, 8.9, 0, 0, 1, { a: [7.4, 12, 0.35, 0.3], m: 'plasterCream' }); as.prop('parks-band', 0, 3.6, 0, 0, 1, { a: [7.4, 12, 0.2, 0.14], m: 'plasterCream' });
    for (const s of [-1, 1]) as.at(s * 3.7, 0, 0, (s * PI) / 2).prop('parks-face', 0, 0, 0, 0, 1, { a: [0.3, 4, 1.5, 2.8, 1, 4, 11, 4.4, 4, 1.5, 3, 1, 1, 11], m: 'plasterCream' }); as.at(0, 0, 6).prop('parks-face', 0, 0, 0, 0, 1, { a: [0.3, 1, 1.8, 2.9, 1, 4, 3, 4.4, 2, 1.4, 3, 1, 1, 6], m: 'plasterCream' });
    as.prop('parks-temple', 0, 9.2, 2.4, 0, 1, { a: [3, 1.6, 5.5] }); as.deco(0, 3.2, 6.06, 5.2, 0.5, 0.08, 'signage', { text: 'শ্রীমা আনন্দময়ী আশ্রম' });
    for (const [x, z, r, s] of [[-284.4, 77.5, -PI / 2, 4.6], [-286.6, 90.3, -1.65, 4]]) { const t = world(k, x, z, r); t.box(0, 0, 0, s + 1.6, 0.45, s + 1.6, 'concrete'); t.prop('parks-temple', 0, 0.45, 0, 0, 1, { a: [s, 3.6, 5] }); t.hide(0, 0.45, 0, s, 6.4, s, 'plasterCream'); }
    // steps down to the pond, lotus on it
    const gh = world(k, -297.2, 89, -PI / 2 + 0.08); gh.ramp(0, -1.7, 1.1, 5, 1.72, 3.8, 'concrete', { rot: PI, text: '#steps' }); for (const s of [-1, 1]) gh.box(s * 2.7, -1.2, 0.6, 0.4, 1.75, 3, 'plasterWhite'); world(k, -314, 92, 0, -1.33).prop('parks-lotus', 0, 0, 0, 0, 1, { a: [7, 40] });
    // painted gate on the walk from the TSC road
    const g = world(k, -318.6, 112.9, face(-0.92, 0.38)); for (const s of [-1, 1]) { g.box(s * 2.3, 0, 0, 0.9, 4, 1, 'plasterCream'); g.prop('parks-temple', s * 2.3, 4, 0, 0, 1, { a: [0.9, 0.5, 1.7] }); g.box(s * 4.4, 0, 0, 3.4, 1.7, 0.3, 'plasterCream'); g.deco(s * 4.4, 1.7, 0, 3.5, 0.12, 0.44, 'tile'); }
    g.box(0, 3.1, 0, 3.7, 0.9, 0.7, 'plasterCream'); g.door(0, 0, 0.35, 3.6, 0.7); for (const s of [1, -1]) g.at(0, 3.16, s * 0.38, s > 0 ? 0 : PI).deco(0, 0, 0, 3.5, 0.74, 0.06, 'signage', { text: 'শ্রী শ্রী রমনা কালী মন্দির ও শ্রীমা আনন্দময়ী আশ্রম' });
  },
};

const EDGE: P2[][] = [
  [[-452.5, -126], [-453.3, -78.4], [-451.3, -51.5], [-447.2, -20]],
  [[-440, -6], [-404, 34.7], [-334.2, 116.7], [-314.2, 137.6]],
  [[-306.8, 143.4], [-296.6, 135.4], [-265.2, 130.6], [-262.3, 133.6], [-243.4, 131.6], [-243.8, 127.3], [-237.8, 117.2], [-227.8, 96.6], [-231, 62.8], [-240.6, -7.3], [-241, -27.1], [-246, -80]],
  [[-251.5, -101], [-280, -152]],
];
const udyan: LandmarkDef = {
  id: 'udyan', bn: 'সোহরাওয়ার্দী উদ্যান', en: 'Suhrawardy Udyan: gates, railings, stalls and sheds', osm: [1557907948, 1557907950, 1557907952, 1557907951, 656470362], x: -372, z: -20, rot: 0, area: 'udyan',
  clear: [{ x: -446.5, z: -18, hx: 3, hz: 4, rot: 0 }, { x: -355.6, z: 68.7, hx: 4, hz: 3.4, rot: 0.55 }, { x: -277.8, z: -56.7, hx: 4, hz: 3.4, rot: 2.12 }, { x: -396.1, z: 12.5, hx: 4, hz: 3.4, rot: -0.97 }],
  build(k) {
    for (const l of EDGE) fence(k, l, { kind: 0, h: 1.9, every: 46 });
    // gate posts: brick piers with a board where the main walks come in
    const gate = (x: number, z: number, r: number, w: number, t: string) => { const g = world(k, x, z, r); for (const s of [-1, 1]) { g.box(s * (w / 2 + 0.5), 0, 0, 1, 3.6, 1, 'brick'); g.box(s * (w / 2 + 0.5), 3.6, 0, 1.24, 0.2, 1.24, 'concrete'); } g.box(0, 3.8, 0, w + 2.2, 0.7, 0.5, 'concrete', { tint: 1.1 }); g.door(0, 0, 0.5, w, 1); for (const s of [1, -1]) g.at(0, 3.84, s * 0.26, s > 0 ? 0 : PI).deco(0, 0, 0, Math.min(w + 1.8, 5), 0.62, 0.05, 'signage', { text: t }); };
    gate(-447.2, -17.6, -PI / 2 - 0.1, 3.6, 'সোহরাওয়ার্দী উদ্যান'); gate(-253.6, -83.2, face(0.95, -0.3), 3.6, 'সোহরাওয়ার্দী উদ্যান'); gate(-359.2, 82.2, face(-0.75, 0.66), 3.6, 'সোহরাওয়ার্দী উদ্যান');
    // small park buildings
    shed(world(k, -433.3, -122.5, 0.38 - PI / 2), 5.2, 4.4, 'plasterCream', 'নিরাপত্তা কক্ষ', 'guard'); shed(world(k, -277.8, -56.7, 2.12 + PI), 5.6, 4.6, 'brick', 'উদ্যান রক্ষণাবেক্ষণ', 'tools', 2);
    shed(world(k, -396.1, 12.5, -0.97 + PI), 5.4, 4.6, 'plasterGreen', 'পাম্প ঘর', 'pump'); shed(world(k, -355.6, 68.7, 0.55), 5.4, 4.4, 'brick', 'নার্সারি', 'tools');
    // tea stalls near the walks
    let v = 0; for (const [x, z, r] of [[-438, -84, PI / 2], [-438.6, -48, PI / 2], [-388, -122.6, 0], [-368, 56, 0.7], [-386, -30, -PI / 2], [-298, 20, 0.4], [-262, -44, -PI / 2], [-340, 108, -0.8]]) tong(world(k, x, z, r), 0, 0, 0, v++, ['চায়ের টং', 'মামার চা', 'চা বিস্কুট', 'উদ্যান টি স্টল'][v % 4]);
    // rides the eye and stops bullets: trunks, garden walls, benches, a stage frame
    for (const [x, z, r, l] of [[-418, -96, 0.5, 5], [-398, -62, 1.9, 4.4], [-424, -34, 2.6, 4], [-386, 44, 0.3, 5], [-322, 34, 1.2, 4.6], [-272, -104, 2.4, 5], [-292, -22, 0.8, 4.2], [-258, 24, 2, 4.8], [-268, 100, 0.4, 4.4], [-340, 88, 1.4, 4], [-384, -92, 2.7, 4.6]]) trunk(world(k, x, z, r), 0, 0, 0, l);
    for (const [x, z, r, l] of [[-428, -70, 0.2, 4.4], [-410, -112, 1.4, 5], [-376, -108, 0, 4], [-384, -4, 1.1, 4], [-364, 30, 2.2, 4.4], [-300, -120, 0.5, 5], [-278, -84, 1.5, 4], [-286, 6, 0.4, 4.4], [-252, 60, 1.5, 4.6], [-252, 96, 0.3, 4], [-304, 122, 1.2, 4.4], [-336, 60, 0.3, 4.4], [-262, -8, 0, 4], [-402, 24, 2.4, 4.4]]) lowWall(world(k, x, z, r), 0, 0, 0, l);
    for (const [x, z, r] of [[-376, -52, PI / 2], [-374, -20, PI / 2], [-303, -60, -PI / 2], [-289, -34, -PI / 2], [-351, 14, 0], [-440, -70, PI / 2], [-396, -124, PI]]) bench(world(k, x, z, r), 0, 0, 0);
    // bamboo stage left from a fair, between the pool and the theatre
    const st = world(k, -416, 0, 1.9); st.box(0, 0, 0, 6.4, 0.9, 4.2, 'wood', { text: '#plank' }); st.ramp(-3.9, 0, 0.6, 1.6, 0.9, 1.5, 'wood', { rot: PI / 2, text: '#plank' }); for (const x of [-3, 3]) for (const z of [-1.9, 1.9]) st.box(x, 0, z, 0.12, 3.6, 0.12, 'bamboo'); st.box(0, 3.6, 0, 6.8, 0.08, 4.6, 'clothYellow', { solid: false }); st.deco(0, 0.9, -2, 6, 2.6, 0.05, 'clothRed'); prop(st, 'boxes', 1.8, 0.9, -1, 0.3); st.loot(-1, 0.9, -1, 1);
    k.loot(-384 + 372, 0, -92 + 20 + 1.4, 1); k.loot(-268 + 372 + 1.6, 0, 100 + 20, 1);
  },
};
/** Long walls of the plaza are faced with stone slabs. */
const faced = (d: LandmarkDef): LandmarkDef => ({ ...d, build(k, c) { const n = c.parts.length; d.build(k, c); for (let q = n; q < c.parts.length; q++) { const p = c.parts[q]; if (p.mat === 'concrete' && p.t === 'box' && !p.text && p.hy > 0.3 && Math.max(p.hx, p.hz) > 1.4) p.text = '#pavers'; } } });
export const udyanPlaces: LandmarkDef[] = [faced(museum), flame, mancha, clean(kali), udyan];

