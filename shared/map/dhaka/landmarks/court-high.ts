/** The court quarter: Supreme Court main building and annex, Old High Court with its gate, the shrine, the Eidgah field. */
import { arcade, bulb, chhatri, dome, drum, prop, rail, tube, wall, type K, type Look } from '../../structures/kit';
import type { Mat } from '../../types';
import { quiet } from '../quiet';
import type { LandmarkDef } from '../types';
import { bench, clean, cols, fence, foot, lamp, lowWall, PI, world } from './parks-util';

const W: Mat = 'plasterWhite';
/** Stone balustrade with its collider. */
const bal = (k: K, x: number, y: number, z: number, rot: number, len: number, h = 0.9) => { k.prop('parks-bal', x, y, z, rot, 1, { a: [len, h], m: W }); k.at(x, y, z, rot).hide(0, 0, 0, len, h, 0.24, W); };
const faces = (k: K, x: number, z: number, rot: number, a: number[], m: Mat = W) => k.at(x, 0, z, rot).prop('parks-face', 0, 0, 0, 0, 1, { a, m });

const SX = -159, SZ = 68.2, SR = 1.72; // +Z east, to the lily fountain; +X north
const supreme: LandmarkDef = {
  id: 'supremecourt', bn: 'বাংলাদেশ সুপ্রিম কোর্ট', en: 'Supreme Court of Bangladesh, main building', osm: [15508050], x: SX, z: SZ, rot: SR, area: 'highcourt', clear: [foot(SX, SZ, SR, 0, 1.4, 22.4, 22.6), foot(SX, SZ, SR, 0, 43, 9, 19)],
  build(k) {
    const L: Look = { wall: W, trim: W, wood: 'woodDark', plain: true }, y0 = 0.45, u = 4.2, top = 8.2;
    // ---- entrance block with hall
    k.box(0, 0, 15.2, 13.4, y0, 17.2, 'concrete', { text: '#pavers', tint: 1.15 }); k.ramp(0, 0, 24.7, 11, y0, 1.8, 'concrete', { rot: PI, text: '#steps', tint: 1.15 });
    arcade(k.at(0, 0, 20.5), 13, y0, top - y0, 3, W, { kind: 'segment', pier: 1.7, crown: 3.5, t: 0.4 }); faces(k, 0, 20.5, 0, [5, 3, 1.8, 2.5, 0, 0, 12.4]);
    wall(k.at(0, 0, 8.3, PI), 13, y0, u - 0.2 - y0, '.C.C.', L); k.box(0, u - 0.2, 8.41, 13, top - u + 0.2, 0.22, W); faces(k, 0, 8.3, PI, [4.9, 3, 1.6, 2.4, 1, 0, 11]);
    for (const s of [-1, 1]) { k.box(s * 6.39, y0, 14.4, 0.22, u - y0, 11.8, W); wall(k.at(s * 6.5, 0, 14.25, (s * PI) / 2), 12, u, top - u, s > 0 ? '.C....' : '....C.', L); }
    // portico: four square columns between two piers, flat jutting cornice
    cols(k, y0, 7.95, 0.36, W, 3, [[-4.6, 23.1], [-1.65, 23.1], [1.65, 23.1], [4.6, 23.1]]); for (const s of [-1, 1]) k.box(s * 6.2, y0, 22.2, 0.9, 7.95, 3.2, W); k.box(0, 8.4, 16.4, 15.4, 0.55, 16.4, W, { tint: 1.03 }); k.box(0, top, 14.4, 13, 0.2, 12.4, W);
    k.deco(0, 7.2, 23.55, 8.6, 0.8, 0.1, 'signage', { text: '~বাংলাদেশ সুপ্রিম কোর্ট' }); k.box(0, 7.1, 23.2, 12.4, 1.3, 0.55, W);
    // attic with corner chhatris, drum and the big dome
    k.box(0, 8.95, 14, 10.4, 3.2, 9.6, W); k.prop('parks-band', 0, 11.75, 14, 0, 1, { a: [10.4, 9.6, 0.45, 0.35], m: W }); for (let a = 0; a < 4; a++) k.at(0, 0, 14, (a * PI) / 2).prop('parks-face', 0, 0, a % 2 ? 5.2 : 4.8, 0, 1, { a: [9.4, 3, 1.3, 1.9, 1, 0, 6], m: W });
    for (const x of [-4.6, 4.6]) for (const z of [9.8, 18.2]) chhatri(k, x, 12.2, z, 1.7, 1.7, W, { sides: 8, dome: 'hemi', solid: false }); drum(k, 0, 12.2, 14, 3.9, 2.4, W); k.prop('tube', 0, 14.35, 14, 0, 1, { a: [3.6, 4.35, 0.35, 0, PI * 2, 40, 0], m: W }); k.prop('parks-ring', 0, 12.2, 14, 0, 1, { a: [3.93, 8, PI / 8, PI * 1.875, 0.3, 1, 1, 1.7, 1, 0, 1.4], m: W }); dome(k, 0, 14.7, 14, 4.1, 4.5, W, { finial: 1, ribs: 0, tint: 1.04 });
    // hall inside: two stairs to a gallery that leads into the long verandahs
    for (const s of [-1, 1]) { k.ramp(s * 5.1, y0, 12, 1.9, u - y0, 5.2, 'concrete', { text: '#flight', tint: 1.15 }); k.box(s * 5.1, u - 0.2, 17.35, 2.36, 0.2, 5.5, 'concrete', { tint: 1.15 }); rail(k.at(s * 3.96, u, 16.3, PI / 2), 3.4, 'woodDark'); } cols(k, y0, top - y0, 0.26, W, 1, [[-2.7, 11.4], [2.7, 11.4], [-2.7, 16.4], [2.7, 16.4]]);
    k.box(0, u - 0.2, 19.05, 7.86, 0.2, 2.1, 'concrete', { tint: 1.15 }); rail(k.at(0, u, 18.04), 7.7, 'woodDark');
    prop(k, 'desk', 0, y0, 13.8, 0, 1.2); prop(k, 'bench', -2.2, y0, 18.6, 0); prop(k, 'bench', 2.2, y0, 18.6, 0); prop(k, 'shelf', 0, y0, 8.8, 0); bulb(k, 0, top, 14.4, 2.2, 1.4); bulb(k, 0, u - 0.2, 19, 0.3, 0.8);
    k.loot(0, y0, 12.4, 2); k.loot(0, u, 19, 2);
    // ---- front wings: closed ground floor, open arcaded verandah above
    for (const s of [-1, 1]) {
      const x = s * 13.6, w = 14.2; k.box(x, 0, 14.25, w, u, 8.5, W); k.box(x, u, 12.9, w, top - u, 5.8, W); faces(k, x, 18.5, 0, [1.1, 5, 1.3, 1.9, 3, 0, 13.4]); k.at(x, 0, 15.8).prop('parks-face', 0, 0, 0, 0, 1, { a: [u + 0.05, 5, 1.3, 2.5, 1, 4, 13.4], m: W });
      arcade(k.at(x, 0, 18.5), w, u, top - u, 5, W, { kind: 'cusped', pier: 0.62, sill: 0.85, crown: 3.4, t: 0.3 }); k.box(s * 20.59, u, 17, 0.22, top - u, 2.4, W); k.box(x + s * 0.2, top, 14.1, w + 0.7, 0.26, 9.6, W, { tint: 1.03 }); bal(k, x, top + 0.26, 18.6, 0, w, 0.75); k.prop('parks-band', x, u - 0.15, 14.25, 0, 1, { a: [w, 8.5, 0.25, 0.16], m: W });
      k.loot(s * 17.6, u, 17.2, s > 0 ? 3 : 1); prop(k, 'bench', s * 11, u, 16.3, 0); prop(k, 'crate', s * 19.6, u, 16.6, 0.2, 0.85);
      // side wings round the garden court
      k.box(s * 17.1, 0, -4.25, 7.2, top, 28.5, W); k.box(s * 17.1, top, -4.25, 7.8, 0.26, 28.6, W, { tint: 1.03 }); bal(k, s * 20.7, top + 0.26, -4.25, PI / 2, 28.5, 0.75);
      faces(k, s * 20.7, -4.25, (s * PI) / 2, [1.1, 9, 1.3, 1.9, 3, 0, 27, u + 0.1, 9, 2.1, 3.1, 1, 3, 27.6]); faces(k, s * 13.5, -1, (-s * PI) / 2, [0.2, 7, 2, 3.2, 1, 3, 21, u + 0.1, 7, 2, 3.1, 1, 3, 21]);
      // rear wing with the passage under the bow
      k.box(s * 7.6, 0, -15.25, 11.8, top, 6.5, W); faces(k, s * 9.2, -18.5, PI, [1.1, 3, 1.3, 1.9, 3, 0, 8.4, u + 0.1, 3, 2, 3.1, 1, 3, 8.4]); faces(k, s * 7.8, -12, 0, [0.2, 4, 1.9, 3.2, 1, 3, 11, u + 0.1, 4, 1.9, 3.1, 1, 3, 11]);
    }
    k.box(0, 3.8, -15.25, 3.4, top - 3.8, 6.5, W); k.door(0, 0, -12, 3.4, 0.3); k.at(0, 0, -18.5, PI).door(0, 0, 0, 3.4, 0.3); k.box(0, top, -15.25, 27, 0.26, 7, W, { tint: 1.03 }); faces(k, 0, -12, 0, [4.4, 1, 2, 3, 1, 3, 3]);
    tube(k, 0, top - 0.5, -18.4, 0, 5.4, 0.75, W, { a0: PI / 2, a1: 1.5 * PI, sides: 18 }); tube(k, 0, 0, -18.4, 0, 5.2, 0.18, 'concrete', { a0: PI / 2, a1: 1.5 * PI, solid: false }); cols(k, 0, top - 0.5, 0.26, W, 1, [0, 1, 2, 3, 4, 5].map((i): [number, number] => { const a = PI / 2 + ((i + 0.5) * PI) / 6; return [Math.sin(a) * 4.8, -18.4 + Math.cos(a) * 4.8]; }));
    // garden court
    tube(k, 0, 0, -1, 1.9, 2.3, 0.6, 'concrete', { tint: 1.1 }); k.cyl(0, 0, -1, 1.9, 0.35, 'glass'); drum(k, 0, 0.35, -1, 0.3, 1.1, W); for (const [x, z, r] of [[-7.4, 3, 0.2], [7, -5.6, 0.1], [-6.6, -7.4, 1.4], [6.8, 4, 1.5]]) { const f = k.at(x, 0, z, r); f.box(0, 0, 0, 3.8, 0.8, 1.3, 'brick'); f.deco(0, 0.72, 0, 3.5, 0.24, 1, 'thatch', { tint: 0.5 }); } bench(k, 0, -6.4, 0); bench(k, -10.6, -2, PI / 2); k.loot(3.4, 0, -1, 1);
    // ---- lily fountain in the drive circle
    const f = world(k, -121.1, 61.9); tube(f, 0, 0, 0, 4.3, 4.75, 0.55, W, { sides: 32, tint: 1.03 }); f.at(0, -1.3, 0).prop('court-lily', 0, 0, 0, 0, 1, { a: [3.6] }); f.hide(0, -1.6, 0, 0.8, 2.6, 0.8, 'concrete');
    for (const s of [-1, 1]) lamp(k, s * 8.4, 24.4, s, 4.4);
  },
};

const annex: LandmarkDef = {
  id: 'courtannex', bn: 'সুপ্রিম কোর্ট অ্যানেক্স ভবন', en: 'Supreme Court annex', osm: [18267574], x: -200.9, z: 24, rot: 1.74, area: 'highcourt', clear: [foot(-200.9, 24, 1.74, 0, 0, 16.6, 15.6)],
  build(k) {
    const w = 32.8, d = 30.6; k.box(0, 0, 0, w, 9.4, d, W); k.box(0, 9.4, 0, w + 1.2, 0.35, d + 1.2, W, { tint: 1.03 }); k.box(0, 9.75, 0, 12, 2.4, 12, W); dome(k, 0, 12.15, 0, 4.4, 3.4, W, { finial: 1 });
    faces(k, 0, d / 2, 0, [0.3, 9, 2.4, 3.7, 1, 3, 31.6, 4.9, 9, 2.4, 3.7, 1, 3, 31.6]); faces(k, 0, -d / 2, PI, [0.3, 9, 2.4, 3.7, 1, 0, 31.6, 4.9, 9, 2.4, 3.7, 1, 0, 31.6]); for (const s of [-1, 1]) faces(k, (s * w) / 2, 0, (s * PI) / 2, [0.3, 8, 2.4, 3.7, 1, 3, 29.6, 4.9, 8, 2.4, 3.7, 1, 3, 29.6]);
    k.box(0, 0, d / 2 + 1.6, 8, 0.45, 3.2, 'concrete'); k.box(0, 4.2, d / 2 + 1.7, 8.6, 0.4, 3.6, W); for (const x of [-3.7, 3.7]) k.box(x, 0.45, d / 2 + 3, 0.5, 3.75, 0.5, W); k.deco(0, 4.6, d / 2 + 3.4, 6.4, 0.7, 0.1, 'signage', { text: '~সুপ্রিম কোর্ট অ্যানেক্স' });
  },
};

const HX = -185.3, HZ = 136.4, HR = 0.52; // +Z south-east, to the old gate
const oldcourt: LandmarkDef = {
  id: 'oldhighcourt', bn: 'পুরাতন হাইকোর্ট ভবন', en: 'Old High Court building', osm: [3224556], x: HX, z: HZ, rot: HR, area: 'highcourt', clear: [foot(HX, HZ, HR, 0, 1.6, 13, 19.4), foot(HX, HZ, HR, 0, -8.4, 25.4, 2.8), foot(HX, HZ, HR, 0, 32, 7.5, 11)],
  build(k) {
    const L: Look = { wall: W, trim: W, wood: 'paintGreen', plain: true }, y0 = 0.6, G = 4.6, u = y0 + 4.8, U = 4.2, R = u + U, zc = 10.2, D = 10.4;
    k.box(0, 0, zc, 24.4, y0, D + 0.4, 'concrete', { tint: 1.1 });
    // ---- front: tall arches below and above, columned porch in the middle
    for (const s of [-1, 1]) {
      const x = s * 8.25; arcade(k.at(x, 0, 15.4), 7.5, y0, G, 3, W, { kind: 'segment', sill: 0.9, pier: 0.95, crown: 3.3 }); arcade(k.at(x, 0, 15.4), 7.5, u, U, 3, W, { kind: 'round', sill: 0.9, pier: 0.95, crown: 3.3 });
      // ends: a door and arches at the ground, arches above
      const e = k.at(s * 12, 0, zc, (s * PI) / 2); wall(e, D - 0.7, y0, G, 'V.C.V', L); arcade(e, D - 0.7, u, U, 4, W, { kind: 'round', sill: 0.9, pier: 0.95, crown: 3.3 }); e.ramp(0, 0, 0.75, 2.4, y0, 1.4, 'concrete', { rot: PI, text: '#steps' });
      // back of the rooms, and the partitions to the stair hall
      wall(k.at(x, 0, 5, PI), 7.5, y0, G, 'VCV', L); k.at(x, 0, 5, PI).ramp(0, 0, 0.65, 2.2, y0, 1.2, 'concrete', { rot: PI, text: '#steps' }); arcade(k.at(x, 0, 5, PI), 7.5, u, U, 3, W, { kind: 'round', sill: 0.9, pier: 0.95, crown: 3.3 });
      const q = k.at(s * 4.6, 0, zc, (s * PI) / 2), bays = s > 0 ? '.C...' : '...C.'; wall(q, D - 0.6, y0, G, bays, L); wall(q, D - 0.6, u, U, bays, L);
      k.box(x, u - 0.2, zc, 7.5, 0.2, D, 'wood', { text: '#plank' }); k.prop('pediment', s * 9.4, R + 0.25, 15.3, 0, 1, { a: [4, 1.5], m: W }); k.box(s * 11.6, y0, 15.5, 0.9, R - y0, 0.34, W); k.box(s * 7, y0, 15.5, 0.5, R - y0, 0.3, W);
    }
    arcade(k.at(0, 0, 15.4), 9, y0, G, 3, W, { kind: 'round', crown: 3.7, pier: 0.95 }); arcade(k.at(0, 0, 15.4), 9, u, U, 3, W, { kind: 'round', crown: 3.4, pier: 0.95 }); wall(k.at(0, 0, 5, PI), 9, y0, G, '.C.', L); k.at(0, 0, 5, PI).ramp(0, 0, 0.65, 2.4, y0, 1.2, 'concrete', { rot: PI, text: '#steps' }); wall(k.at(0, 0, 5, PI), 9, u, U, '...', L); faces(k, 0, 5, PI, [u + 0.8, 3, 1.5, 2.6, 1, 0, 8.4]);
    k.prop('parks-band', 0, u - 0.35, zc, 0, 1, { a: [24, D, 0.35, 0.18], m: W }); k.box(0, R, zc, 24.8, 0.25, D + 0.8, W, { tint: 1.03 }); bal(k, 0, R + 0.25, 15.5, 0, 24, 0.85); bal(k, 0, R + 0.25, 4.9, 0, 24, 0.85); for (const s of [-1, 1]) bal(k, s * 12, R + 0.25, zc, PI / 2, D - 0.4, 0.85);
    // ---- porch: arches below, tall columns and pediment above; its roof is a balcony
    k.box(0, 0, 17.7, 9.6, y0, 4.4, 'concrete', { tint: 1.12 }); arcade(k.at(0, 0, 19.8), 9.4, y0, G, 3, W, { kind: 'round', crown: 3.7, pier: 1.1, t: 0.5 }); for (const s of [-1, 1]) arcade(k.at(s * 4.7, 0, 17.35, (s * PI) / 2), 3.9, y0, G, 1, W, { kind: 'round', crown: 3.7, pier: 1.1, t: 0.5 }); k.box(0, u - 0.2, 17.6, 9.8, 0.2, 4.6, 'concrete', { tint: 1.12 });
    k.ramp(0, 0, 20.75, 8.4, y0, 1.7, 'concrete', { rot: PI, text: '#steps', tint: 1.12 }); for (const s of [-1, 1]) k.ramp(s * 5.6, 0, 17.4, 2.4, y0, 1.6, 'concrete', { rot: (-s * PI) / 2, text: '#steps', tint: 1.12 });
    cols(k, u, 4, 0.3, W, 2, [[-4.2, 19.3], [-1.45, 19.3], [1.45, 19.3], [4.2, 19.3], [-4.2, 16.4], [4.2, 16.4]]); for (const s of [-1, 1]) { bal(k, s * 4.5, u, 17.85, PI / 2, 2.4, 0.85); } for (const x of [-2.82, 0, 2.82]) bal(k, x, u, 19.5, 0, 2.1, 0.85);
    k.box(0, u + 4, 17.5, 9.8, 0.75, 4.7, W, { tint: 1.03 }); k.prop('parks-pediment', 0, u + 4.93, 17.5, 0, 1, { a: [9.8, 2, 4.6, 0], m: W }); k.hide(0, u + 4.75, 17.5, 5.4, 1.3, 4.6, W); k.deco(0, u + 4.08, 19.9, 7.4, 0.58, 0.08, 'signage', { text: '~পুরাতন হাইকোর্ট ভবন' });
    // ---- cupola over the stair hall
    k.box(0, R + 0.25, 10, 5.4, 1.5, 5.4, W); k.prop('parks-band', 0, R + 1.5, 10, 0, 1, { a: [5.4, 5.4, 0.3, 0.2], m: W }); chhatri(k, 0, R + 1.75, 10, 4.7, 2.7, W, { sides: 8, dome: 'hemi' });
    // ---- grand stair
    k.ramp(0, y0, 10.4, 2.7, 2.7, 4.4, 'concrete', { rot: PI, text: '#flight', tint: 1.2 }); k.box(0, y0 + 2.55, 7.5, 8.9, 0.15, 1.4, 'concrete', { tint: 1.2 }); for (const s of [-1, 1]) { k.ramp(s * 3.45, y0 + 2.7, 9.9, 1.8, 2.1, 3.4, 'concrete', { text: '#flight', tint: 1.2 }); k.prop('railslope', s * 2.52, y0 + 2.7, 8.2, 0, 1, { a: [3.4, 2.1], m: 'woodDark' }); k.prop('railslope', s * 1.38, y0, 12.6, PI, 1, { a: [4.4, 2.7], m: 'woodDark' }); }
    k.box(0, u - 0.2, 13.4, 9, 0.2, 3.6, 'concrete', { tint: 1.2 }); rail(k.at(0, u, 11.66), 5, 'woodDark'); rail(k.at(0, y0 + 2.7, 6.85), 8.8, 'woodDark');
    // ---- rooms: a court room, a record room, the ballroom, an office
    prop(k, 'desk', 10.4, y0, 6.4, PI, 1.2); prop(k, 'bench', 7.2, y0, 9.6, 0); prop(k, 'bench', 9.6, y0, 9.6, 0); k.box(8.4, y0, 11, 4.6, 0.95, 0.16, 'woodDark', { text: '#grain' }); prop(k, 'desk', 6.2, y0, 13.6, 0.2);
    for (const [x, z, r] of [[-6, 7.4, PI / 2], [-8, 7.4, PI / 2], [-6, 10.2, PI / 2], [-10.9, 13.9, 0]]) prop(k, 'shelf', x, y0, z, r); prop(k, 'boxes', -7.2, y0, 13.4, 0.3);
    prop(k, 'sofa', -8, u, 6, 0); prop(k, 'table', -8.4, u, 10, 0.2, 1.1); prop(k, 'sofa', -10.9, u, 9.4, PI / 2); prop(k, 'locker', 11.3, u, 7.4, -PI / 2); prop(k, 'desk', 7.4, u, 7.2, 0); prop(k, 'desk', 9.4, u, 11.4, 1.5); prop(k, 'shelf', 6, u, 9.6, PI / 2);
    for (const [x, y, z] of [[0, R, 13.4], [8.2, u - 0.2, 9.6], [-8.2, u - 0.2, 9.6], [8.2, R, 9.6], [-8.2, R, 9.6], [0, u - 0.2, 14]]) bulb(k, x, y, z, y > 9 ? 1 : 0.5, 1.1);
    k.loot(10.4, y0, 8, 2); k.loot(-9.8, y0, 11.2, 1); k.loot(-9.8, u, 12.6, 3); k.loot(9.6, u, 8.8, 2); k.loot(0, u, 17.8, 1); k.loot(0, y0, 6, 1);
    // ---- closed wings round the back court, with a passage
    for (const s of [-1, 1]) { k.box(s * 10.3, 0, -5, 3.4, R, 20, W); k.box(s * 10.3, R, -5, 3.9, 0.25, 20, W, { tint: 1.03 }); faces(k, s * 12, -1.6, (s * PI) / 2, [1.4, 4, 1.5, 2.7, 3, 0, 12, u + 0.5, 4, 1.5, 2.8, 1, 0, 12]); faces(k, s * 8.6, -4, (-s * PI) / 2, [0.4, 5, 2, 3.8, 1, 3, 14, u + 0.1, 5, 2, 3.5, 1, 3, 14]); k.box(s * 5.2, 0, -13.2, 6.8, R, 3.6, W); faces(k, s * 5.2, -15, PI, [1.4, 2, 1.5, 2.7, 3, 0, 6, u + 0.5, 2, 1.5, 2.8, 1, 0, 6]); k.box(s * 18.2, 0, -8.4, 12.4, 4.8, 4, W); k.box(s * 18.2, 4.8, -8.4, 12.6, 0.22, 4.5, W); faces(k, s * 18.2, -6.4, 0, [0.4, 5, 1.7, 3.5, 1, 3, 11.8]); faces(k, s * 18.2, -10.4, PI, [1.4, 5, 1.4, 2.2, 1, 0, 11.8]); }
    k.box(0, 4, -13.2, 3.6, R - 4, 3.6, W); k.door(0, 0, -11.4, 3.6, 0.3); k.at(0, 0, -15, PI).door(0, 0, 0, 3.6, 0.3); k.box(0, R, -13.2, 17.6, 0.25, 4, W, { tint: 1.03 }); lowWall(k, -3.6, -2.4, 0.2, 3.6, 0.85, 'concrete'); lowWall(k, 4, -7, 1.3, 3.6, 0.85, 'concrete'); drum(k, 0, 0, 0.4, 1.3, 0.7, 'brick');
    for (const s of [-1, 1]) lamp(k, s * 8, 20.6, s, 4.4);
  },
};

const oldgate: LandmarkDef = {
  id: 'oldcourtgate', bn: 'পুরাতন হাইকোর্ট তোরণ', en: 'Old High Court gate', osm: [], x: -128.4, z: 172.6, rot: 0.235, area: 'highcourt', clear: [foot(-128.4, 172.6, 0.235, 0, 0, 12, 2.6)],
  build(k) {
    arcade(k.at(0, 0, 1.1), 7.6, 0, 7, 1, W, { kind: 'round', pier: 3.2, crown: 5.6, t: 2.2 }); k.prop('parks-band', 0, 6.3, 0, 0, 1, { a: [7.6, 2.2, 0.55, 0.3], m: W }); k.box(0, 7, 0, 6.2, 0.9, 2, W); k.box(0, 7.9, 0, 4.4, 0.8, 1.7, W); k.box(0, 8.7, 0, 2.4, 0.5, 1.4, W);
    k.prop('parks-cols', 0, 0, 0, 0, 1, { a: [6.3, 0.27, 1, -3, 1.3, 3, 1.3, -3, -1.3, 3, -1.3], m: W });
    for (const s of [-1, 1]) { arcade(k.at(s * 5.5, 0, 0.7), 3.4, 0, 4.5, 1, W, { kind: 'round', pier: 1.3, crown: 3.4, t: 1.4 }); k.box(s * 5.5, 4.5, 0, 3.6, 0.3, 1.7, W); cols(k, 0, 3.1, 0.2, W, 1, [[s * 8, 0], [s * 9.6, 0], [s * 11.2, 0]]); k.box(s * 9.4, 3.1, 0, 4.6, 0.5, 0.8, W); }
  },
};

const PX = -158.8, PZ = 127.2, PR = 0.23;
const shrine: LandmarkDef = {
  id: 'courtshrine', bn: 'হাইকোর্ট মাজার ও মসজিদ', en: 'Shrine of Khwaja Sharfuddin Chishti and mosque', osm: [297589572], x: PX, z: PZ, rot: PR, area: 'highcourt', clear: [foot(PX, PZ, PR, 0, 0.6, 12.4, 9), foot(PX, PZ, PR, 0, 14, 7, 5)],
  build(k) {
    quiet(k, -0.25, 3.2, 24.3, 21.6);
    const w = 23, d = 14; k.box(0, 0, -0.9, w, 4.9, d - 3, W); k.box(0, 0, 5.7, w, 0.3, 2.6, 'tile', { tint: 1.1 }); arcade(k.at(0, 0, 6.9), w, 0.3, 4.4, 7, 'plasterBlue', { kind: 'pointed', pier: 0.75, crown: 3.5, t: 0.4, doors: false, trim: W }); k.box(0, 4.7, 0.4, w + 0.8, 0.35, d + 0.2, W, { tint: 1.03 }); faces(k, 0, 4.62, 0, [0.35, 7, 1.7, 3, 2, 4, 22]);
    for (const s of [-1, 1]) { faces(k, (s * w) / 2, -0.9, (s * PI) / 2, [0.8, 3, 1.5, 2.7, 2, 0, 9]); k.box(s * 11.2, 0.3, 5.6, 0.4, 4.4, 2.2, 'plasterBlue'); }
    const Y = 5.05; k.box(4, Y, -1.4, 9.4, 1.3, 8.4, W); drum(k, 4, Y + 1.3, -1.4, 3.5, 1, W); dome(k, 4, Y + 2.3, -1.4, 3.6, 3.5, 'plasterBlue', { kind: 'bulb', finial: 2, tint: 1.25 }); drum(k, -6.4, Y, -1.4, 2.2, 0.8, W); dome(k, -6.4, Y + 0.8, -1.4, 2.3, 2.2, W, { kind: 'bulb', finial: 2 });
    for (const x of [-11, 11]) for (const z of [-6.6, 6.6]) { chhatri(k, x, Y, z, 1.4, 1.6, W, { sides: 8, dome: 'onion', solid: false }); } k.prop('parks-bal', 0, Y, 7.3, 0, 1, { a: [20, 0.6], m: W }); k.deco(0, 4.02, 6.98, 9.6, 0.62, 0.08, 'signage', { text: '~হযরত খাজা শরফুদ্দীন চিশতী (রঃ) মাজার শরীফ' });
  },
};

const eidgah: LandmarkDef = {
  id: 'eidgah', bn: 'জাতীয় ঈদগাহ', en: 'National Eidgah field', osm: [], x: -110, z: 118, rot: 0, area: 'highcourt', clear: [{ x: -132.4, z: 116, hx: 10, hz: 1.6, rot: PI / 2 + 0.17 }, { x: -81.4, z: 109, hx: 6, hz: 3, rot: PI / 2 + 0.1 }],
  build(k) {
    for (const [x0, x1, z0, z1] of [[-124, -88, 72, 107], [-140, -84.5, 107, 131], [-136.4, -90.5, 131, 144], [-133.6, -98.5, 144, 154], [-130, -107.5, 154, 164]]) quiet(k, (x0 + x1) / 2 + 110, (z0 + z1) / 2 - 118, x1 - x0, z1 - z0); // the prayer field, between the drives and the railing
    // mihrab wall on the west edge, facing east over the field
    const m = world(k, -132.4, 116, PI / 2 + 0.17), pink: Mat = 'plasterPink'; m.box(0, 0, 0, 19, 0.35, 2.4, 'concrete'); for (const [x, w, h] of [[0, 4.6, 5.8], [3.6, 2.6, 4.6], [-3.6, 2.6, 4.6], [6.4, 3, 3.6], [-6.4, 3, 3.6], [8.6, 1.4, 2.8], [-8.6, 1.4, 2.8]]) m.box(x, 0.35, -0.2, w, h, x ? 0.6 : 0.8, W);
    m.prop('parks-face', 0, 0.35, 0.2, 0, 1, { a: [0.1, 1, 2.6, 4.6, 2, 7, 3], m: pink }); for (const s of [-1, 1]) { m.prop('parks-face', s * 3.6, 0.35, 0.1, 0, 1, { a: [0.1, 1, 1.5, 3.6, 2, 7, 2], m: pink }); m.prop('parks-face', s * 6.4, 0.35, 0.1, 0, 1, { a: [0.1, 1, 1.6, 2.8, 2, 7, 2], m: pink }); }
    // gate on the avenue side
    const g = world(k, -81.4, 109, PI / 2 + 0.1); arcade(g.at(0, 0, 0.5), 8.4, 0, 5, 1, W, { kind: 'pointed', pier: 3.2, crown: 4, t: 1 }); g.box(0, 5, 0, 5.4, 0.8, 0.9, W); for (const s of [-1, 1]) dome(g, s * 3.4, 5, 0, 0.6, 0.9, 'plasterGreen', { kind: 'onion', finial: 1, solid: false }); for (const s of [1, -1]) g.at(0, 5.1, s * 0.48, s > 0 ? 0 : PI).deco(0, 0, 0, 4.8, 0.6, 0.06, 'signage', { text: '~জাতীয় ঈদগাহ' });
    // bamboo and boards stacked at the edges for the next prayer tent
    for (const [x, z, r] of [[-92, 140, 0.8], [-124, 94, 0.2], [-97, 88, 1.4], [-112, 152, 0.4], [-122, 138, 1.3]]) { const f = world(k, x, z, r); f.box(0, 0, 0, 5.4, 0.55, 1.1, 'bamboo'); f.box(0.2, 0.55, 0, 5, 0.4, 0.7, 'bamboo'); }
    // ---- railings of the court quarter, open at the drives
    fence(k, [[-106, -14], [-103.8, 0], [-98.8, 20], [-89.5, 50], [-84.6, 80], [-81.4, 101]], { kind: 1, h: 2, every: 44, gates: [[-81.4, 109, 5]] }); fence(k, [[-81, 117], [-80.4, 128], [-94, 151], [-108, 166], [-116, 173]], { kind: 1, h: 2, every: 40 });
    for (const [x, z, r] of [[-97.6, 7.6, PI / 2 + 0.2], [-86, 56.4, PI / 2 + 0.17]]) { const q = world(k, x, z, r); for (const s of [-1, 1]) { q.box(s * 3, 0, 0, 1, 3.4, 1, W); q.box(s * 3, 3.4, 0, 1.3, 0.2, 1.3, W); dome(q, s * 3, 3.6, 0, 0.45, 0.5, W, { solid: false }); } q.deco(3, 1.6, 0.54, 0.86, 0.5, 0.06, 'signage', { text: '~প্রবেশ' }); }
    const pl = world(k, -92.6, 62.4, PI / 2 + 0.17); pl.prop('parks-plate', 0, 0, 0, 0, 1, { a: [4.4, 1.3], t: '~বাংলাদেশ সুপ্রিম কোর্ট' }); pl.hide(0, 0, 0, 4.4, 1.8, 0.2, 'concrete');
    for (const [x, z, r, l] of [[-112, 40, 0.3, 4.4], [-118, 24, 1.4, 4], [-104, 34, 1.9, 4], [-150, 22, 0.2, 4.4], [-100, 70, 0.3, 4], [-146, 158, 0.6, 4.2], [-160, 164, 1.4, 4], [-172, 172, 0.5, 4.4]]) lowWall(world(k, x, z, r), 0, 0, 0, l, 0.95, l > 4.3 ? 'concrete' : 'brick'); for (const [x, z, r] of [[-108, 60, PI / 2], [-134, 30, 0.3], [-154, 152, 2.6]]) bench(world(k, x, z, r), 0, 0, 0);
  },
};
export const highPlaces: LandmarkDef[] = [supreme, annex, oldcourt, oldgate, shrine, eidgah].map(clean);
