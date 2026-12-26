/** Shishu Park behind its building-site fence, the National Tennis Complex and the front of Dhaka Club. */
import { arcade, chhatri, prop, rail, sandbags, tube } from '../../structures/kit';
import type { LandmarkDef } from '../types';
import { bench, fence, foot, lamp, lowWall, PI, shed, tong, world } from './parks-util';

const shishu: LandmarkDef = {
  id: 'shishupark', bn: 'শিশু পার্ক', en: 'Shishu Park (closed, being rebuilt)', osm: [], x: -356, z: -186, rot: 0, area: 'shahbagh', clear: [foot(-356, -186, 0, 0, 0, 8, 6), foot(-392, -196, 0, 0, 0, 7, 7), foot(-376, -164, 0, 0, 0, 9, 6), foot(-330, -200, 0, 0, 0, 8, 6), foot(-416, -170, 0, 0, 0, 6, 6)],
  build(k) {
    const W = (x: number, z: number, r = 0, y = 0) => world(k, x, z, r, y);
    // sheet fence with gaps where people slip through
    fence(k, [[-411, -238.4], [-383.5, -238.2], [-366.2, -234.8], [-356.4, -232], [-331.7, -222.8], [-315.5, -213.6], [-308.6, -207.6], [-301.7, -197], [-285, -163]], { kind: 3, h: 2.6, every: 38 });
    fence(k, [[-429.4, -136], [-427.7, -158.2], [-418.1, -218], [-412.4, -236]], { kind: 3, h: 2.6, every: 34 });
    fence(k, [[-424, -136.4], [-292, -159.4]], { kind: 2, h: 1.7, every: 30 });
    // entrance pylon and the old ticket gate near the Shahbagh corner
    const e = W(-399, -232, 0); e.prop('parks-pylon', 6.4, 0, 1.4, 0.3, 1, { a: [13] }); e.hide(6.4, 0, 1.4, 3, 6, 3, 'metal'); e.box(0, 2.9, 0, 8.6, 0.8, 1.6, 'plasterCream'); for (const x of [-3.9, -1.3, 1.3, 3.9]) e.box(x, 0, 0, 0.5, 2.9, 1.2, x > 0 ? 'paintGreen' : 'paintYellow', { text: '#plain' }); e.at(0, 2.98, -0.84, PI).deco(0, 0, 0, 7.6, 0.62, 0.06, 'signage', { text: 'শিশু পার্ক  সংস্কার কাজ চলছে' }); for (const x of [-2.6, 0, 2.6]) e.door(x, 0, 0.6, 2.1, 1.2);
    // rides
    const f = W(-356, -186, -0.25); f.prop('parks-ferris', 0, 0, 0, 0, 1, { a: [9.2, 11] }); f.box(0, 0, 0, 12, 0.35, 6, 'concrete'); for (const x of [-4.4, 4.4]) for (const z of [-2.4, 2.4]) f.hide(x, 0.35, z, 0.5, 2.6, 0.5, 'metal'); f.hide(0, 9.5, 0, 1.2, 3, 3.4, 'metal'); rail(f.at(-3.4, 0.35, 2.9), 4.6, 'paintYellow'); rail(f.at(3.4, 0.35, 2.9), 4.6, 'paintYellow'); rail(f.at(0, 0.35, -2.9), 11.4, 'paintYellow');
    const u = W(-392, -196); tube(u, 0, 0, 0, 0, 5.4, 0.25, 'concrete'); u.prop('parks-flyers', 0, 0.25, 0, 0, 1, { a: [6.6, 4.4] }); u.cyl(0, 0.25, 0, 1.5, 0.9, 'metal', { tint: -1 }); u.cyl(0, 1.1, 0, 0.55, 6, 'metal', { tint: -1 }); u.loot(2.6, 0.25, 1.4, 1);
    const t = W(-376, -164, 1.45); t.prop('parks-toytrain', 0, 0, 0, 0, 1, { a: [5] }); t.hide(0, 0.1, 0, 1.15, 1, 11.2, 'metal'); t.hide(0, 1.1, 4, 1.15, 0.8, 0.9, 'metal');
    // dodgem shed: open sides, low walls, cars left inside
    const d = W(-330, -200, 0.5); d.box(0, 0, 0, 13, 0.25, 9, 'concreteDark'); for (const x of [-6, 0, 6]) for (const z of [-4.1, 4.1]) d.box(x, 0.25, z, 0.3, 3.2, 0.3, 'paintRed'); d.box(0, 3.45, 0, 14, 0.2, 10, 'tinBlue'); for (const s of [-1, 1]) { d.box(-3.6, 0.25, s * 4.1, 4.5, 0.75, 0.25, 'plasterCream'); d.box(3.6, 0.25, s * 4.1, 4.5, 0.75, 0.25, 'plasterCream'); } for (const [x, z, r] of [[-3.4, -1, 0.5], [2.8, 1.4, 2.2], [0.4, -2.4, 1.2], [4.6, -1.6, 0]]) { d.box(x, 0.25, z, 1.2, 0.55, 1.8, x > 0 ? 'paintYellow' : 'paintRed', { rot: r }); d.box(x, 0.8, z, 0.9, 0.35, 0.5, 'hullBlack', { rot: r }); } d.loot(0.4, 0.25, 1.4, 2); d.at(0, 2.8, 4.6).deco(0, 0, 0, 5, 0.6, 0.06, 'signage', { text: 'ব্যাটারি গাড়ি' });
    // carousel stripped to its deck, and the works around the pit
    const c = W(-416, -170); chhatri(c, 0, 0.35, 0, 7, 2.8, 'paintYellow', { sides: 8, roof: 'pyramid', roofMat: 'clothRed' }); tube(c, 0, 0, 0, 0, 3.8, 0.35, 'wood'); c.loot(0, 0.35, 0.6, 1);
    const Y = W(-338, -166, 0.2); prop(Y, 'bricks', 0, 0, 0, 0.1); prop(Y, 'bricks', 1.5, 0, 0.2, -0.1); prop(Y, 'bricks', 0.6, 0, 1.5, 1.5); prop(Y, 'sacks', -3, 0, 1, 0.4); prop(Y, 'pipes', 4.6, 0, 1.6, 0.5); Y.prop('rubble', -2.4, 0, -3.4, 0, 1, { a: [2.2] }); prop(Y, 'cinder', 5.6, 0, -3, 0.3); prop(Y, 'machine', 2.6, 0, -4, 0.4, 0.9); Y.loot(1, 0, -2, 2);
    // unfinished pavilion: columns, a slab and a stair
    const p = W(-362, -210, 0.1); p.box(0, 0, 0, 10, 0.3, 7, 'concrete'); for (const x of [-4.6, 0, 4.6]) for (const z of [-3.1, 3.1]) { p.box(x, 0.3, z, 0.36, 3, 0.36, 'concrete'); p.prop('rebar', x, 3.55, z); } p.box(-1.1, 3.3, 0, 7.8, 0.25, 7, 'concrete'); p.ramp(3.95, 0.3, 0.2, 1.5, 3.25, 5.4, 'concrete', { text: '#flight' }); p.box(3.95, 3.3, 3.15, 2.2, 0.25, 0.7, 'concrete'); sandbags(p, -2.6, 3.0, 2.4, 0, 0.9, 3.55); p.loot(-3.4, 3.55, -1.4, 2); prop(p, 'cinder', -2.6, 0.3, 0.4, 0.2);
    shed(W(-420, -206, 1.4), 5.4, 4.6, 'plasterBlue', 'সাইট অফিস', 'guard'); for (const [x, z, r, l] of [[-402, -178, 0.4, 4.4], [-344, -206, 1.2, 4], [-316, -182, 0.2, 4.4], [-386, -222, 0, 5], [-396, -152, 1.5, 4]]) lowWall(W(x, z, r), 0, 0, 0, l, 0.95, 'concrete');
    for (const [x, z, r] of [[-380, -178, 0.4], [-346, -176, -0.3], [-370, -198, 2.8]]) bench(W(x, z, r), 0, 0, 0); tong(W(-420, -148, 1.4), 0, 0, 0, 2, 'চায়ের টং'); for (const [x, z] of [[-404, -214], [-344, -194], [-384, -174]]) lamp(k, x + 356, z + 186, x);
  },
};

const TX = -343, TZ = -276.2, TR = -1.6 + PI; // +Z looks east over the courts
const tennis: LandmarkDef = {
  id: 'tennis', bn: 'জাতীয় টেনিস কমপ্লেক্স', en: 'National Tennis Complex, Ramna', osm: [296803788], x: TX, z: TZ, rot: TR, area: 'shahbagh', clear: [foot(TX, TZ, TR, 0, 11, 24.4, 15)],
  build(k) {
    // long white gallery: three tiers of seats under a flat roof, rooms behind
    k.box(0, 0, -2.1, 46, 3.9, 3, 'plasterWhite'); k.at(0, 0, -3.6, PI).prop('parks-face', 0, 0, 0, 0, 1, { a: [0.9, 14, 1.4, 1.5, 0, 0, 44], m: 'plasterCream' }); for (let i = 0; i < 3; i++) k.box(0, 0, 0.1 + i * 1.05, 45, 1.35 - i * 0.45, 1.05, 'concrete', { tint: 1.1 }); for (const s of [-1, 1]) k.ramp(s * 23.2, 0, 1.2, 1.3, 1.35, 3.2, 'concrete', { rot: PI, text: '#steps' });
    k.box(0, 3.9, -0.6, 47, 0.26, 7, 'plasterWhite', { tint: 1.03 }); for (let i = 0; i < 9; i++) k.box(-22 + i * 5.5, i % 8 ? 0.9 : 0, 1.15, 0.24, i % 8 ? 3 : 3.9, 0.24, 'plasterWhite'); k.deco(0, 4.16, 2.7, 13, 0.8, 0.1, 'signage', { text: 'জাতীয় টেনিস কমপ্লেক্স' });
    for (const x of [-14, 3]) { prop(k, 'bench', x, 1.35, 0.15); } k.loot(-10, 1.35, 0.1, 1); k.loot(16, 0.45, 2.3, 2);
    for (const [x, c] of [[-12, 0], [11.4, 1]] as const) { k.at(x, 0, 14.6, PI / 2).prop('parks-court', 0, 0, 0, 0, 1, { a: [17, 22, c] }); const n = k.at(x, 0, 14.6); n.hide(0, 0.05, 0, 0.1, 1, 12.6, 'clothRed', { soft: true }); n.prop('parks-umpire', 0, 0.05, 7.2, PI); n.hide(0, 0.05, 7.2, 0.9, 1.75, 0.9, 'metal'); bench(n, 4, -8, 0, 1.8); bench(n, -5, 7.8, PI, 1.8); }
    // mesh round the courts, open at the gallery and the corners
    for (const [x, z, w, r] of [[-12, 25.2, 21, 0], [12, 25.2, 21, 0], [-24, 17, 12, PI / 2], [24, 17, 12, PI / 2]]) { const f = k.at(x, 0, z, r); f.prop('fence', 0, 0, 0, 0, 1, { a: [w, 3, 0] }); f.hide(0, 0, 0, w, 3, 0.1, 'metal', { soft: true }); }
    // white gate portal on the club drive
    const g = world(k, -350.6, -243.4, -0.15); arcade(g.at(0, 0, 0.35), 6.4, 0, 3.9, 1, 'plasterWhite', { kind: 'flat', pier: 1.6, t: 0.7, crown: 3.1 }); for (const s of [1, -1]) g.at(0, 3.2, s * 0.4, s > 0 ? 0 : PI).deco(0, 0, 0, 5.8, 0.6, 0.05, 'signage', { text: 'টেনিস কমপ্লেক্স' });
  },
};

const CX = -390.3, CZ = -273.8, CR = -0.45;
const club: LandmarkDef = {
  id: 'dhakaclub', bn: 'ঢাকা ক্লাব', en: 'Dhaka Club, front', osm: [1517557699], x: CX, z: CZ, rot: CR, area: 'shahbagh', clear: [foot(CX, CZ, CR, 0, 2, 7.6, 13)],
  build(k) {
    const w = 14.2, d = 20.2, m = 'plasterWhite' as const; k.box(0, 0, 0, w, 10.4, d, m); k.box(-2.4, 10.4, -3, 7, 2.8, 9, m); k.box(0, 10.4, d / 2 - 0.15, w, 0.9, 0.3, m); for (const s of [-1, 1]) k.box(s * (w / 2 - 0.15), 10.4, 0, 0.3, 0.9, d - 0.6, m);
    for (const y of [3.4, 6.9]) k.prop('parks-band', 0, y, 0, 0, 1, { a: [w, d, 0.32, 0.28], m });
    k.at(0, 0, d / 2).prop('parks-face', 0, 0, 0, 0, 1, { a: [0.2, 1, 5.4, 3, 0, 2, 5.4, 3.9, 2, 5.4, 2.7, 0, 2, 12.6, 7.4, 2, 5.4, 2.6, 0, 2, 12.6], m }); for (const s of [-1, 1]) k.at((s * w) / 2, 0, 0, (s * PI) / 2).prop('parks-face', 0, 0, 0, 0, 1, { a: [0.9, 6, 1.6, 1.7, 0, 0, 18.6, 4.2, 6, 1.8, 2, 0, 0, 18.6, 7.7, 6, 1.8, 2, 0, 0, 18.6], m });
    // red columned porch
    k.box(0, 3.5, d / 2 + 2, 9, 0.4, 4, m); for (const x of [-4, -1.5, 1.5, 4]) k.cyl(x, 0, d / 2 + 3.4, 0.28, 3.5, 'tile', { text: '#worn' }); k.box(0, 0, d / 2 + 2.1, 9.6, 0.2, 4.4, 'concrete'); k.deco(0, 3.9, d / 2 + 4, 6, 0.8, 0.12, 'signage', { text: 'ঢাকা ক্লাব' });
    for (const x of [-5.6, 5.6]) { k.box(x, 0, d / 2 + 2.6, 1.6, 0.75, 1.6, 'brick'); k.deco(x, 0.7, d / 2 + 2.6, 1.3, 0.2, 1.3, 'thatch', { tint: 0.55 }); }
  },
};
export const shishuPlaces: LandmarkDef[] = [shishu, tennis, club];

