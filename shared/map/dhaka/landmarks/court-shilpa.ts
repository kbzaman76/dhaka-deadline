/** Shilpakala Academy, Matsya Bhaban crossing, Kakrail mosque, Institution of Engineers. */
import { arcade, bulb, prop, rail, tube, wall, type Look } from '../../structures/kit';
import { quiet } from '../quiet';
import type { LandmarkDef } from '../types';
import { bench, clean, face, fence, foot, lowWall, PI, tong, world } from './parks-util';

const NX = -24.3, NZ = -69.8, NR = 1.46 + PI; // +Z west, to the lawn
const natyashala: LandmarkDef = {
  id: 'natyashala', bn: 'জাতীয় নাট্যশালা, শিল্পকলা একাডেমি', en: 'National Theatre Hall, Shilpakala Academy', osm: [376279393], x: NX, z: NZ, rot: NR, area: 'paltan', clear: [foot(NX, NZ, NR, 0, 0.6, 15, 9), foot(NX, NZ, NR, 0, 15, 9, 6)],
  build(k) {
    const y = 0.6, m = 'plasterWhite' as const, L: Look = { wall: m, trim: 'concrete', wood: 'woodDark', plain: true }, F = 4, H = 9, zf = 7.1, zm = 2.6, zb = -7.1, X = 14.5;
    k.box(0, 0, 0, 29, y, 14.2, 'concrete', { text: '#pavers', tint: 1.1 }); k.ramp(0, 0, zf + 0.85, 17, y, 1.7, 'concrete', { rot: PI, text: '#steps', tint: 1.1 });
    // ---- shell: glass foyer in front, blind walls round the hall
    arcade(k.at(0, 0, zf), 29, y, F - 0.2, 7, m, { kind: 'flat', pier: 0.7, sill: 0, crown: 3.1, t: 0.3, trim: false, doors: false }); for (const x of [-12.43, -8.29, 8.29, 12.43]) k.box(x, y, zf - 0.15, 3.44, 3.1, 0.08, 'glass'); for (const x of [-4.14, 0, 4.14]) k.door(x, y, zf, 3.4, 0.3);
    arcade(k.at(0, 0, zf), 29, y + F, H - F, 7, m, { kind: 'flat', pier: 0.7, sill: 0.9, crown: 3.6, t: 0.3, trim: false }); for (const s of [-1, 1]) k.box(s * (X - 0.15), y, zb / 2 + zm / 2, 0.3, H, zm - zb, m); for (const s of [-1, 1]) k.box(s * (X - 0.15), y, (zm + zf) / 2, 0.3, H, zf - zm - 0.6, m);
    wall(k.at(0, 0, zb, PI), 28.4, y, H, '..C........', L, 0.3); k.at(7.75, 0, zb, PI).ramp(0, 0, 0.6, 2, y, 1.1, 'concrete', { rot: PI, text: '#steps' });
    k.box(0, y + H, 0, 29, 0.4, 14.2, m); k.box(0, y + H + 0.4, 1.1, 30, 9.6, 16, m, { tint: 1.02 }); k.box(6.6, y + H + 10, -1, 14, 3.4, 11, m); k.at(0, 0, 9.1).prop('parks-face', 0, 0, 0, 0, 1, { a: [11.4, 1, 24, 2.2, 0, 2, 24, 15.6, 9, 1.6, 2.2, 0, 0, 27], m }); for (const s of [-1, 1]) k.at(s * 15, 0, 1.1, (s * PI) / 2).prop('parks-face', 0, 0, 0, 0, 1, { a: [11.4, 3, 2.4, 6, 0, 1, 14], m }); k.at(0, 0, -6.9, PI).prop('parks-face', 0, 0, 0, 0, 1, { a: [11.4, 6, 1.8, 2.2, 0, 0, 26, 15.4, 6, 1.8, 2.2, 0, 0, 26], m });
    k.deco(0, 10.6, 9.16, 11, 1.1, 0.1, 'signage', { text: 'জাতীয় নাট্যশালা' }); k.prop('court-canopy', 0, 0, zf + 3.2, 0, 1, { a: [18, 5.4, 5.2, 0] }); k.hide(0, 5.7, zf + 3.2, 18, 0.2, 5.4, 'metal');
    // ---- foyer, two levels, stair along the inner wall
    const yu = y + F; k.box(3.6, yu - 0.2, (zm + zf) / 2 - 0.1, 21.2, 0.2, zf - zm - 0.2, 'concrete', { tint: 1.1 }); k.box(-10.6, yu - 0.2, 6, 7.2, 0.2, 1.7, 'concrete', { tint: 1.1 }); k.box(-13.8, yu - 0.2, 3.9, 0.8, 0.2, 2.5, 'concrete', { tint: 1.1 }); k.ramp(-10.2, y, 3.9, 2, F, 6.4, 'concrete', { rot: -PI / 2, text: '#flight', tint: 1.1 }); rail(k.at(-10.2, yu, 5.18), 6.4, 'metal');
    wall(k.at(0, 0, zm), 28.4, y, F, '........C..', L, 0.3); wall(k.at(0, 0, zm), 28.4, yu, H - F, '...C.......', L, 0.3);
    k.box(-2.4, y, 4, 3.4, 1, 0.8, 'woodDark', { text: '#grain' }); prop(k, 'sofa', 4.4, y, 3.4, 0); prop(k, 'sofa', 9.4, y, 5.9, PI); prop(k, 'boxes', 13.4, y, 6.2, 0.2); prop(k, 'table', 2.6, yu, 5, 0.3); prop(k, 'sofa', 8.8, yu, 3.4, 0); prop(k, 'counter', 13.2, yu, 5, PI / 2);
    // ---- auditorium: stage at the +X end, ten raked rows climbing to the upper doors
    const s0 = 6.6, dp = 1.42; for (let i = 0; i < 10; i++) { const x1 = s0 - i * dp, x0 = i === 9 ? -7.6 : x1 - dp; k.box((x0 + x1) / 2, y, -2.25, x1 - x0, 0.4 * (i + 1), 9.1, 'concreteDark', { tint: 0.9 }); if (i && i < 9) { k.prop('court-seats', (x0 + x1) / 2 - 0.12, y + 0.4 * (i + 1), -2.25, PI / 2, 1, { a: [7.2, 1.7] }); for (const e of [-1, 1]) k.hide((x0 + x1) / 2 - 0.2, y + 0.4 * (i + 1), -2.25 + e * 2.2, 0.5, 0.9, 2.6, 'wood'); } }
    k.box(-10.9, yu - 0.2, -2.25, 6.6, 0.2, 9.1, 'concreteDark'); wall(k.at(-7.6, 0, -2.25, PI / 2), 9.1, y, F - 0.2, '...', L, 0.22); prop(k, 'console', -9.2, yu, -5.6, 0); prop(k, 'crate', -12.8, yu, 0.8, 0.2);
    k.box(11.4, y, -2.25, 5.6, 0.95, 9.1, 'wood', { text: '#plank' }); k.ramp(8.6 - 0.55, y, -2.25, 2.4, 0.95, 1.1, 'wood', { rot: PI / 2, text: '#steps' }); k.box(8.8, y + 5, -2.25, 0.4, H - 5, 9.1, 'clothRed'); for (const s of [-1, 1]) k.box(8.8, y + 0.95, -2.25 + s * 4, 0.3, 4.05, 1.1, 'clothRed'); k.deco(13.9, y + 0.95, -2.25, 0.05, 6, 9, 'clothBlue', { tint: 0.7 });
    prop(k, 'crate', 12.6, y + 0.95, -5, 0.3); prop(k, 'sofa', 11.6, y + 0.95, -2, -PI / 2); prop(k, 'boxes', 10.4, y + 0.95, 0.9, 0.2);
    for (const [x, yy, z] of [[-5, y + H, -2.2], [2, y + H, -2.2], [11.4, y + H, -2.2], [0, yu - 0.2, 5], [9, yu - 0.2, 5], [0, y + H, 5]]) bulb(k, x, yy, z, yy > 9 ? 2.4 : 0.4, 1.3);
    k.loot(12.8, y + 0.95, -2.4, 3); k.loot(-10.6, yu, -2.4, 2); k.loot(0, y + 2, -2.25, 1); k.loot(6, y, 4.6, 1); k.loot(11.4, yu, 5.6, 2);
  },
};

const shilpakala: LandmarkDef = {
  id: 'shilpakala', bn: 'বাংলাদেশ শিল্পকলা একাডেমি', en: 'Shilpakala Academy: music and dance hall, open stage, gate', osm: [297635735], x: -80, z: -64.6, rot: -0.8 + PI, area: 'paltan', clear: [foot(-80, -64.6, -0.8, 0, 0, 13.4, 9), foot(-52, -72, 0.12, 0, 0, 5, 4), foot(-66.6, -51.8, 0.12, 0, 0, 5, 1.6)],
  build(k) {
    // round hall between boxy wings, all closed
    k.cyl(0, 0, 0, 6.6, 12.5, 'plasterWhite', { text: '#plain', tint: 0.97 }); tube(k, 0, 12.5, 0, 0, 7, 0.4, 'plasterWhite', { solid: false }); tube(k, 0, 4, 0, 6.4, 7, 0.35, 'plasterWhite', { solid: false }); k.prop('parks-ring', 0, 0, 0, 0, 1, { a: [6.64, 9, -PI * 0.62, PI * 0.62, 5, 1, 1.2, 5.6, 0, 6, 2], m: 'plasterWhite' }); k.prop('parks-face', 0, 0, 6.68, 0, 1, { a: [0.2, 1, 1.9, 2.8, 0, 4, 2], m: 'plasterWhite' });
    k.box(8.4, 0, -2.4, 7, 9, 8, 'plasterWhite'); k.box(-8, 0, -1.8, 6.4, 7.4, 7, 'tile'); k.at(8.4, 0, 1.6).prop('parks-face', 0, 0, 0, 0, 1, { a: [0.8, 3, 1.4, 2.2, 0, 0, 6.6, 4.8, 3, 1.4, 2.2, 0, 0, 6.6], m: 'plasterCream' }); k.at(-8, 0, 1.7).prop('parks-face', 0, 0, 0, 0, 1, { a: [0.8, 1, 4.6, 2.4, 0, 2, 5, 4.2, 1, 4.6, 2.2, 0, 2, 5], m: 'plasterCream' }); k.at(0, 3, 6.95).deco(0, 0, 0, 4.6, 0.66, 0.1, 'signage', { text: 'সঙ্গীত ও নৃত্যকলা ভবন' });
    // gate on the avenue with the dark overhead board
    const g = world(k, -66.4, -52.2, 0.1); for (const s of [-1, 1]) { g.box(s * 3.2, 0, 0, 0.9, 4.4, 0.9, 'tile'); } g.box(0, 4.4, 0, 8.4, 1, 0.7, 'hullBlack', { text: '#plain' }); g.door(0, 0, 0.45, 5.4, 0.9); for (const s of [1, -1]) g.at(0, 4.5, s * 0.38, s > 0 ? 0 : PI).deco(0, 0, 0, 7.8, 0.8, 0.05, 'signage', { text: '@বাংলাদেশ শিল্পকলা একাডেমি' });
    fence(k, [[-93.6, -56.4], [-72, -54]], { kind: 2, h: 1.5, closed: true }); fence(k, [[-61, -53], [-18, -48.8]], { kind: 2, h: 1.5, every: 24, closed: true });
    // open stage by the pool, lawn furniture
    const st = world(k, -52, -73, 0.12); st.box(0, 0, 0, 9, 0.8, 6, 'brick'); st.ramp(0, 0, 3.7, 4, 0.8, 1.4, 'concrete', { rot: PI, text: '#steps' }); st.prop('court-canopy', 0, 0.8, 0, 0, 1, { a: [9, 6, 4, 1] }); st.hide(0, 5.35, 0, 9, 0.16, 6, 'metal'); st.box(0, 0.8, -2.8, 6, 2.6, 0.25, 'plasterCream'); prop(st, 'crate', -3, 0.8, 0.4, 0.3); prop(st, 'boxes', 2.6, 0.8, -1.4, 0.1); st.loot(0.4, 0.8, -1.6, 2);
    for (const [x, z, r, l] of [[-46, -82, 0.3, 4.4], [-60, -84, 1.4, 4], [-74, -90, 0.4, 4.4], [-76, -80, 1.6, 4], [-44, -64.6, 1.5, 3.6]]) lowWall(world(k, x, z, r), 0, 0, 0, l, 0.95, 'concrete'); for (const [x, z, r] of [[-56, -90, 0.1], [-70, -84, 1.6], [-40, -75, -1.6]]) bench(world(k, x, z, r), 0, 0, 0); tong(world(k, -72, -96, 0.1), 0, 0, 0, 1, 'ক্যাফে ও চা');
  },
};

const matsya: LandmarkDef = {
  id: 'matsyabhaban', bn: 'মৎস্য ভবন', en: 'Matsya Bhaban, fish fountain and footbridge', osm: [297636209], x: -99, z: -88.2, rot: 1.49 + PI, area: 'ramna', clear: [foot(-99, -88.2, 1.49, 0, 0, 13.4, 13.4)],
  build(k) {
    // slab on a podium, front to the park
    k.box(0, 0, 0, 26, 7, 23, 'plasterWhite'); k.at(0, 0, 11.5).prop('parks-face', 0, 0, 0, 0, 1, { a: [0.3, 7, 2.8, 2.9, 0, 2, 25, 3.9, 7, 2.8, 2.3, 0, 0, 25], m: 'plasterWhite' }); for (const s of [-1, 1]) k.at(s * 13, 0, 0, (s * PI) / 2).prop('parks-face', 0, 0, 0, 0, 1, { a: [0.9, 6, 2, 1.9, 0, 0, 22, 3.9, 6, 2, 2.2, 0, 0, 22], m: 'plasterWhite' });
    k.box(0, 7, 1.5, 24.6, 29, 13, 'plasterWhite'); k.prop('court-bands', 0, 7, 1.5, 0, 1, { a: [24.6, 13, 29, 9] }); k.box(0, 36, 1.5, 25.4, 0.5, 13.8, 'plasterWhite'); k.box(-5, 36.5, 0, 6, 3, 6, 'plasterWhite'); k.box(0, 3.3, 12.6, 8, 0.35, 2.6, 'concrete'); k.deco(0, 3.66, 13.8, 6.4, 0.8, 0.1, 'signage', { text: 'মৎস্য ভবন' });
    // fish fountain on the corner of the crossing
    const f = world(k, -113.4, -72.6); tube(f, 0, 0, 0, 1.75, 2.05, 0.6, 'tile', { sides: 24 }); f.cyl(0, 0, 0, 1.75, 0.35, 'glass'); f.prop('court-fish', 0, 0.35, 0, 0.6, 1, { a: [2.3] }); f.hide(0, 0.35, 0, 1, 1.8, 1, 'metal');
  },
};

const kakrail: LandmarkDef = {
  id: 'kakrailmosque', bn: 'কাকরাইল মসজিদ', en: 'Kakrail Mosque', osm: [644413036], x: -131.6, z: -190.5, rot: 3.13 - PI / 2, area: 'ramna', clear: [foot(-131.6, -190.5, 3.13, 0, 0, 8, 17), foot(-131.6, -190.5, 3.13 - PI / 2, 0, 10, 8, 3.4)],
  build(k) {
    quiet(k, 2.2, -1, 29.6, 15.6); quiet(k, -14.8, -1.4, 4.4, 14.8); quiet(k, 5, 7.8, 18, 2.4); // building, then the porch
    // long block; +Z is the road side
    const w = 30.4, d = 13.2, h = 14.6, m = 'plasterCream' as const; k.box(0, 0, 0, w, h, d, m, { text: '#plain' }); for (const y of [4.6, 9.4]) k.prop('parks-band', 0, y, 0, 0, 1, { a: [w, d, 0.3, 0.45], m: 'plasterPink' }); k.box(0, h, 0, w + 2, 0.4, d + 2, 'plasterPink', { tint: 1.05, text: '#plain' }); k.box(0, h + 0.4, 0, w, 0.8, d, m, { text: '#plain' }); k.box(0, 0, d / 2 + 0.9, 7, 0.4, 1.8, 'concrete', { tint: 1.1 }); k.box(0, 4.5, d / 2 + 1.1, 7.6, 0.4, 2.4, 'plasterPink', { text: '#plain' }); for (const s of [-1, 1]) k.box(s * 3.4, 0.4, d / 2 + 1.5, 0.5, 4.1, 0.5, m, { text: '#plain' }); k.prop('parks-face', 0, 0.4, d / 2 + 0.06, 0, 1, { a: [0.02, 3, 1.5, 3.4, 2, 4, 6], m });
    k.at(0, 0, d / 2).prop('parks-face', 0, 0, 0, 0, 1, { a: [5.6, 9, 1.7, 3.4, 2, 5, w - 1.4, 10.1, 9, 1.7, 3.9, 2, 5, w - 1.4], m }); for (const s of [-1, 1]) k.prop('parks-face', s * 9.6, 0, d / 2, 0, 1, { a: [0.5, 3, 1.7, 3.7, 2, 5, 9.6], m });
    for (const [r, W, D, n] of [[PI, w, d, 9], [PI / 2, d, w, 4], [-PI / 2, d, w, 4]]) k.at(0, 0, 0, r).prop('parks-face', 0, 0, D / 2, 0, 1, { a: [0.5, n, 1.7, 3.7, 2, 5, W - 1.4, 5.3, n, 1.7, 3.7, 2, 5, W - 1.4, 10.1, n, 1.7, 3.9, 2, 5, W - 1.4], m }); k.deco(0, 4.9, d / 2 + 2.2, 6.4, 0.8, 0.08, 'signage', { text: '~কাকরাইল মসজিদ' });
  },
};

const ieb: LandmarkDef = {
  id: 'iebgate', bn: 'ইঞ্জিনিয়ার্স ইনস্টিটিউশন, বাংলাদেশ', en: 'Institution of Engineers gate', osm: [], x: -237.6, z: -80.4, rot: face(-0.5, -0.87), area: 'udyan', clear: [foot(-237.6, -80.4, face(-0.5, -0.87), 0, 0, 4.6, 1.4)],
  build(k) { for (const s of [-1, 1]) { k.box(s * 3.2, 0, 0, 1, 4, 1, 'brick'); k.box(s * 3.2, 4, 0, 1.24, 0.2, 1.24, 'concrete'); } k.box(0, 3.6, 0, 5.4, 0.9, 0.5, 'concrete', { tint: 1.1 }); k.door(0, 0, 0.5, 5.2, 1); for (const s of [1, -1]) k.at(0, 3.68, s * 0.27, s > 0 ? 0 : PI).deco(0, 0, 0, 5, 0.7, 0.05, 'signage', { text: 'ইঞ্জিনিয়ার্স ইনস্টিটিউশন' }); },
};
export const shilpaPlaces: LandmarkDef[] = [natyashala, shilpakala, matsya, kakrail, ieb].map(clean);

