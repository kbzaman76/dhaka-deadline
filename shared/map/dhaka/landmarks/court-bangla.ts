/** Mausoleum of Three Leaders, Khwaja Shahbaz mosque, Shishu Academy, Bangla Academy. */
import { dome, drum, pillar, tube, type Look } from '../../structures/kit';
import { house } from '../../structures/house';
import { quiet } from '../quiet';
import type { LandmarkDef } from '../types';
import { bench, clean, cols, face, fence, foot, lamp, lowWall, PI, tong, world } from './parks-util';

const LX = -279.3, LZ = 154.1, LR = -1.34;
const leaders: LandmarkDef = {
  id: 'threeleaders', bn: 'তিন নেতার মাজার', en: 'Mausoleum of Three Leaders', osm: [296802766], x: LX, z: LZ, rot: LR, area: 'udyan', clear: [foot(LX, LZ, LR, 0, 1, 13, 9), foot(LX, LZ, LR, 0, 14, 11, 5)],
  build(k) {
    quiet(k, 0, 0, 24.4, 12.9); quiet(k, -2.5, 8, 17, 3.2); // plinth, then the steps
    // red-edged plinth with pale panels, broad steps in front
    for (const [w, d, y, h] of [[24, 13.4, 0, 0.45], [22.6, 11.8, 0.45, 0.45]]) { k.box(0, y, 0, w, h, d, 'tile', { tint: 0.95 }); k.deco(0, y + 0.08, 0, w + 0.06, h - 0.16, d + 0.06, 'plasterWhite'); } k.box(0, 0.9, 0, 21.8, 0.06, 11, 'concrete', { text: '#pavers', tint: 1.2 });
    k.ramp(0, 0, 7.5, 12, 0.93, 3, 'concrete', { rot: PI, text: '#steps', tint: 1.15 }); k.ramp(0, 0, -7.3, 5, 0.93, 2.6, 'concrete', { text: '#steps', tint: 1.15 });
    k.prop('court-hypar', 0, 0.96, 0, 0, 1, { a: [3, 6.2, 12.6, 1, 4] }); for (const x of [-9.3, -3.1, 3.1, 9.3]) { k.hide(x, 0.96, 0, 0.8, 2.6, 2.6, 'concrete'); k.hide(x, 3.56, 0, 0.5, 4, 3.6, 'concrete'); }
    for (const x of [-6.2, 0, 6.2]) { k.prop('court-tomb', x, 0.96, 0); k.hide(x, 0.96, 0, 1.5, 0.65, 2.7, 'concrete'); }
    k.prop('parks-plate', 8.6, 0, 9.6, 0, 1, { a: [2.8, 1.1], t: '~তিন নেতার মাজার' }); k.hide(8.6, 0, 9.6, 2.8, 1.6, 0.2, 'concrete');
    fence(k, [[-303, 151], [-293, 164.4], [-283, 175.4]], { kind: 0, h: 1.9, every: 14 }); for (const s of [-1, 1]) { k.box(s * 9.4, 0, 8.4, 3.4, 0.7, 1.2, 'brick'); lamp(k, s * 11.8, 9.6, s); }
  },
};

const shahbaz: LandmarkDef = {
  id: 'shahbazmosque', bn: 'হাজী খাজা শাহবাজ মসজিদ', en: 'Hazi Khwaja Shahbaz mosque (1679)', osm: [297592460], x: -262.6, z: 145.6, rot: PI / 2 + 0.03, area: 'udyan', clear: [foot(-262.6, 145.6, PI / 2 + 0.03, 0, 1.5, 6.4, 5), foot(-262.6, 145.6, PI / 2 + 0.03, 0, 10, 6, 4)],
  build(k) {
    quiet(k, -0.65, 2.6, 12.7, 15);
    const w = 10.6, d = 5, h = 4.7, t = 0.76, R = 'plasterPink' as const; k.box(0, 0, 1.6, w + 1.6, 0.35, d + 4, 'brick', { text: '#herring' }); k.box(0, 0.35, 0, w, h, d, R, { tint: t, text: '#earth' }); k.prop('parks-band', 0, h - 0.2, 0, 0, 1, { a: [w, d, 0.28, 0.14], m: R, tint: 0.7 }); k.prop('parks-band', 0, 0.35, 0, 0, 1, { a: [w, d, 0.3, 0.1], m: R, tint: 0.66 }); k.box(0, h + 0.35, 0, w + 0.1, 0.45, d + 0.1, R, { tint: t, text: '#earth' });
    k.at(0, 0.35, d / 2).prop('parks-face', 0, 0, 0, 0, 1, { a: [0.02, 3, 1.35, 2.7, 2, 4, 9.6], m: R, tint: 0.7 }); for (const x of [-4.7, -1.62, 1.62, 4.7]) k.at(x, 0.35, d / 2).prop('parks-face', 0, 0, 0, 0, 1, { a: [0.5, 1, 0.62, 1.4, 2, 6, 1, 2.3, 1, 0.62, 1.3, 2, 6, 1], m: R, tint: 0.7 }); for (const [x, r, n, s] of [[-w / 2, -PI / 2, 2, 4], [w / 2, PI / 2, 2, 4]]) k.at(x, 0.35, 0, r).prop('parks-face', 0, 0, 0, 0, 1, { a: [0.4, n, 1, 2.6, 2, 6, s], m: R, tint: 0.7 }); k.at(0, 0.35, -d / 2, PI).prop('parks-face', 0, 0, 0, 0, 1, { a: [0.4, 6, 0.9, 2.8, 2, 6, 9.8], m: R, tint: 0.7 });
    for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) { pillar(k, x, 0, z, 6.2, 0.46, R, 'octagon', { tint: t }); dome(k, x, 6.2, z, 0.5, 0.75, R, { kind: 'onion', finial: 1, solid: false, tint: t }); } drum(k, 0, h + 0.8, 0, 1.95, 0.5, R, { tint: t }); dome(k, 0, h + 1.3, 0, 2, 2.5, R, { kind: 'bulb', finial: 1, tint: 0.88 }); for (const s of [-1, 1]) { drum(k, s * 3.6, h + 0.8, 0, 1.45, 0.4, R, { tint: t }); dome(k, s * 3.6, h + 1.2, 0, 1.5, 1.9, R, { kind: 'bulb', finial: 1, tint: 0.88 }); }
  },
};

const shishuacademy: LandmarkDef = {
  id: 'shishuacademy', bn: 'বাংলাদেশ শিশু একাডেমি', en: 'Bangladesh Shishu Academy and the Duronto sculpture', osm: [239079243], x: -221.7, z: 152.6, rot: 0.02, area: 'curzon', clear: [foot(-221.7, 152.6, 0.02, 0, 0, 5.4, 10), foot(-234, 169.4, 0, 0, 0, 2.6, 2.6), foot(-229, 187, 0, 0, 0, 4.4, 1.6)],
  build(k) {
    const w = 9.8, d = 19; k.box(0, 0, 0, w, 13.4, d, 'plasterCream'); for (const y of [3.3, 6.6, 9.9, 13.1]) k.prop('parks-band', 0, y, 0, 0, 1, { a: [w, d, 0.3, 0.3], m: 'plasterGreen' }); k.at(0, 0, d / 2).prop('parks-face', 0, 0, 0, 0, 1, { a: [0.2, 1, 3.4, 2.7, 0, 2, 4, 4.2, 3, 1.7, 1.9, 0, 0, 9, 7.5, 3, 1.7, 1.9, 0, 0, 9, 10.8, 3, 1.7, 1.9, 0, 0, 9], m: 'plasterWhite' }); for (const s of [-1, 1]) k.at((s * w) / 2, 0, 0, (s * PI) / 2).prop('parks-face', 0, 0, 0, 0, 1, { a: [0.9, 6, 1.7, 1.8, 0, 0, 18, 4.2, 6, 1.7, 1.9, 0, 0, 18, 7.5, 6, 1.7, 1.9, 0, 0, 18, 10.8, 6, 1.7, 1.9, 0, 0, 18], m: 'plasterWhite' });
    k.deco(0, 3.45, d / 2 + 0.34, 7.4, 0.7, 0.08, 'signage', { text: 'বাংলাদেশ শিশু একাডেমি' }); const s = world(k, -234, 169.4, 0.3); s.prop('court-duronto', 0, 0, 0); s.cyl(0, 0, 0, 1.9, 0.45, 'concrete', { tint: -1 }); s.hide(-0.6, 0.45, 0, 1.2, 1.2, 0.8, 'metal');
    const g = world(k, -229, 187); for (const q of [-1, 1]) { g.box(q * 3, 0, 0, 0.9, 4, 0.9, 'plasterGreen'); g.deco(q * 3, 4, 0, 1.2, 0.18, 1.2, 'concrete'); } g.box(0, 3.4, 0, 5.2, 0.9, 0.5, 'plasterGreen'); g.door(0, 0, 0.45, 5, 0.9); for (const q of [1, -1]) g.at(0, 3.5, q * 0.28, q > 0 ? 0 : PI).deco(0, 0, 0, 4.8, 0.66, 0.05, 'signage', { text: 'শিশু একাডেমি' }); for (const [x, z, r] of [[-240, 176, 0.3], [-218, 176, -0.4]]) bench(world(k, x, z, r), 0, 0, 0);
  },
};

const BX = -379.6, BZ = 115.2, BR = -0.4 + PI;
const burdwan: LandmarkDef = {
  id: 'burdwanhouse', bn: 'বর্ধমান হাউস, বাংলা একাডেমি', en: 'Burdwan House, Bangla Academy', osm: [381049769], x: BX, z: BZ, rot: BR, area: 'tsc', clear: [foot(BX, BZ, BR, 0, 1.4, 8, 6.2), foot(BX, BZ, BR, 0, 15, 7, 9)],
  build(k) {
    const w = 14.4, d = 8.2, L: Look = { wall: 'plasterWhite', trim: 'plasterWhite', wood: 'paintGreen', plain: true };
    house(k, { w, d, bays: [['WWDWW', 'W.D.W', 'WW', 'WW'], ['WWDWW', 'WWWWW', 'WW', 'WW']], look: L, stair: 'in', cabin: true, parapet: 'plain', part: [true, true], fit: ['office', 'office'], floor: 'tile' });
    // quoins, mouldings, the moon over the middle and the board
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05), 0.75, 6.5, 0.75, 'plasterWhite', { tint: 0.94, solid: false }); k.prop('parks-band', 0, 3.1, 0, 0, 1, { a: [w, d, 0.24, 0.2], m: 'plasterWhite' }); k.prop('parks-band', 0, 6.15, 0, 0, 1, { a: [w, d, 0.32, 0.34], m: 'plasterWhite' });
    k.box(0, 6.6, d / 2 - 0.2, 4.6, 2.4, 0.36, 'plasterWhite'); k.prop('parks-pediment', 0, 9, d / 2 - 0.2, 0, 1, { a: [4.6, 1.1, 0.36, 0], m: 'plasterWhite' }); k.prop('court-moon', 0, 8.15, d / 2 - 0.02, 0, 1, { a: [0.62] }); k.deco(0, 6.85, d / 2 + 0.03, 4, 0.6, 0.08, 'signage', { text: '~বাংলা একাডেমি' });
    // half-round porch carrying a balcony
    tube(k, 0, 0, d / 2, 0, 3, 0.28, 'concrete', { a0: -PI / 2, a1: PI / 2, sides: 16, tint: 1.1 }); cols(k, 0.28, 2.75, 0.17, 'plasterWhite', 1, [0, 1, 2, 3, 4, 5].map((i): [number, number] => { const a = -PI / 2 + ((i + 0.5) * PI) / 6; return [Math.sin(a) * 2.6, d / 2 + Math.cos(a) * 2.6]; })); tube(k, 0, 3.03, d / 2, 0, 3, 0.25, 'plasterWhite', { a0: -PI / 2, a1: PI / 2, sides: 16 }); tube(k, 0, 3.28, d / 2, 2.8, 2.98, 0.85, 'plasterWhite', { a0: -PI / 2, a1: PI / 2, sides: 16 });
  },
};

const academy: LandmarkDef = {
  id: 'banglaacademy', bn: 'বাংলা একাডেমি, মোদের গরব', en: 'Bangla Academy grounds: Moder Gorob memorial, gate, book-fair stalls', osm: [], x: -392.8, z: 105.2, rot: face(0.72, -0.69), area: 'tsc', clear: [foot(-392.8, 105.2, 0, 0, 0, 3.4, 3.4), { x: -368.6, z: 88.8, hx: 4, hz: 4, rot: 0 }],
  build(k) {
    k.box(0, 0, 0, 6.4, 0.2, 6.4, 'brick', { text: '#herring' }); k.prop('court-gorob', 0, 0.2, 0); k.cyl(0, 0.2, 0, 1.9, 1.6, 'concrete', { tint: -1 }); k.hide(0, 1.8, -0.75, 3.2, 3.9, 0.4, 'concrete');
    const g = world(k, -369, 89.4, face(0.75, -0.66)); for (const s of [-1, 1]) { g.box(s * 2.9, 0, 0, 0.9, 3.8, 0.9, 'tile'); g.deco(s * 2.9, 3.8, 0, 1.2, 0.16, 1.2, 'concrete'); } g.box(0, 3.5, 0, 5, 0.8, 0.5, 'plasterWhite'); g.door(0, 0, 0.45, 4.8, 0.9); for (const s of [1, -1]) g.at(0, 3.56, s * 0.27, s > 0 ? 0 : PI).deco(0, 0, 0, 4.6, 0.66, 0.05, 'signage', { text: 'বাংলা একাডেমি' });
    // book stalls left up after the fair
    ['বইমেলা', 'নতুন বই', 'ছড়া ও ছবি', 'কবিতার বই'].forEach((t, i) => { const [x, z, r] = [[-366, 122, -0.6], [-371.6, 126.4, -0.6], [-396, 126.6, 0.2], [-363, 104, 2.4]][i], f = world(k, x, z, r); f.box(0, 0, 1, 3.4, 0.95, 0.5, 'wood'); f.box(0, 0, -1, 3.4, 2.5, 0.12, 'clothBlue', { text: '#plank' }); f.box(1.7, 0, 0, 0.12, 2.5, 2.1, i % 2 ? 'clothRed' : 'clothYellow'); f.box(-1.75, 0, -1, 0.12, 2.5, 0.12, 'wood'); f.box(-1.75, 0, 1.2, 0.12, 2.5, 0.12, 'wood'); f.box(0, 2.5, 0.1, 3.8, 0.08, 2.8, 'tinGrey'); f.prop('shelf', 0, 0, -0.72, 0, 1); f.deco(0, 2.02, 1.3, 3.2, 0.46, 0.06, 'signage', { text: t }); f.loot(-0.9, 0, -0.1, i ? 1 : 2); });
    const st = world(k, -404, 97, 0.9); tube(st, 0, 0, 0, 0, 2.6, 0.7, 'brick', { sides: 18 }); bench(world(k, -388.6, 98, 2.4), 0, 0, 0); bench(world(k, -386.4, 106, -2), 0, 0, 0); lowWall(world(k, -364.6, 97, 0.9), 0, 0, 0, 3.6); tong(world(k, -376, 84.4, face(0.75, -0.66)), 0, 0, 0, 3, 'চা ও কফি');
  },
};
export const banglaPlaces: LandmarkDef[] = [leaders, shahbaz, shishuacademy, burdwan, academy].map(clean);

