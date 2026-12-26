/** Ramna Park: Batamul, lakeside restaurant and deck, bridges, pavilions, gates, railings. */
import { arcade, bulb, chhatri, prop, rail, tube, wall, type K, type Look } from '../../structures/kit';
import type { LandmarkDef } from '../types';
import { bench, clean, cols, face, fence, foot, lamp, lowWall, PI, shed, tong, trunk, world, type P2 } from './parks-util';

/** Wooden walkway on posts along the lake: planks level with the land, railing on the water side (side +1 = right hand of the way it runs). */
function deck(k: K, pts: P2[], side: 1 | -1, w = 2.4) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), r = face(b[0] - a[0], b[1] - a[1]), f = world(k, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, r);
    f.box(0, -0.12 + (i % 2) * 0.012, 0, w, 0.17, L + w * 0.55, 'wood', { text: '#plank', tint: 0.92 }); f.prop('jettyPosts', 0, -0.1, 0, 0, 1, { a: [L, w - 0.3, 1.9] }); rail(f.at(-side * (w / 2 - 0.06), 0.05, 0, PI / 2), Math.max(0.5, L - 0.1), 'woodDark', 1);
  }
}
/** Gate of the park: arch under a pitched pediment, flat side bays on round columns. */
function gate(k: K, x: number, z: number, r: number, name: string) {
  const g = world(k, x, z, r); arcade(g.at(0, 0, 0.45), 5.6, 0, 4.5, 1, 'plasterWhite', { kind: 'round', pier: 1.7, t: 0.9, crown: 3.75, trim: 'plasterCream' }); g.prop('parks-pediment', 0, 4.68, 0, 0, 1, { a: [5.7, 1.5, 1, 1], m: 'plasterWhite' }); g.hide(0, 4.5, 0, 5.6, 0.5, 0.9, 'plasterWhite');
  for (const s of [-1, 1]) { g.box(s * 4.5, 3, 0, 3.5, 0.42, 1.2, 'plasterWhite'); } cols(g, 0, 3, 0.2, 'plasterWhite', 1, [[-3.9, 0], [-5.9, 0], [3.9, 0], [5.9, 0]]);
  for (const s of [1, -1]) g.at(0, 3.88, s * 0.52, s > 0 ? 0 : PI).deco(0, 0, 0, 4.6, 0.52, 0.06, 'signage', { text: name });
}

const BX = -243.6, BZ = -205, BR = 1.834;
const batamul: LandmarkDef = {
  id: 'batamul', bn: 'রমনা বটমূল', en: 'Ramna Batamul', osm: [], x: BX, z: BZ, rot: BR, area: 'ramna', clear: [foot(BX, BZ, BR, 0, 2, 9, 8.5), foot(BX, BZ, BR, 0, 15, 8, 6)],
  build(k) {
    // tiers of the singing platform open toward the avenue
    tube(k, 0, 0, 0, 0, 5.6, 0.3, 'concrete', { a0: -PI / 2, a1: PI / 2, tint: 1.1 }); tube(k, 0, 0, 0, 0, 4.6, 0.6, 'brick', { a0: -PI / 2, a1: PI / 2 }); tube(k, 0, 0, 0, 0, 3.6, 0.9, 'concrete', { tint: 1.12 }); tube(k, 0, 0.9, 0, 2.1, 2.5, 0.42, 'brick'); k.deco(0, 0.9, 0, 2.9, 0.3, 2.9, 'thatch', { tint: 0.5 });
    k.cyl(0, 0.9, 0, 1.25, 5, 'wood', { tint: -1 }); // stops bullets; the banyan itself is planted in ../trees.ts
    k.prop('parks-plate', -5.6, 0, 4.6, 0.5, 1, { a: [1.9, 0.9], t: '~রমনা বটমূল' }); k.at(-5.6, 0, 4.6, 0.5).hide(0, 0, 0, 1.9, 1.4, 0.2, 'concrete');
    for (const [x, z, r] of [[-7.4, 2.4, 0.9], [7.4, 2.4, -0.9], [6.6, 6.4, -2.6]]) bench(k, x, z, r); k.loot(3, 0.9, -1.2, 2); lowWall(k, 7.6, -2.4, 0.5, 3.6, 0.8, 'concrete');
  },
};

const RX = -190.5, RZ = -113.6, RR = 2.25 - PI;
const lakehouse: LandmarkDef = {
  id: 'ramnarestaurant', bn: 'রমনা রেস্তোরাঁ', en: 'Lakeside restaurant, Ramna Park', osm: [297592714], x: RX, z: RZ, rot: RR, area: 'ramna', clear: [foot(RX, RZ, RR, 0.8, -1.4, 10.4, 9)],
  build(k) {
    const L: Look = { wall: 'plasterWhite', trim: 'plasterCream', wood: 'paintBlue', plain: true }, y = 0.3, h = 3.3, z0 = -5.4, z1 = 4, d = z1 - z0, zc = (z0 + z1) / 2, W = 15.4;
    k.box(0, y - 0.3, zc, W, 0.3, d, 'tile'); k.box(0, y - 0.22, z0 - 2, W + 2.4, 0.22, 4, 'wood', { text: '#plank', tint: 0.92 });
    for (const x of [-7.2, -2.4, 2.4, 7.2]) for (const z of [z0 - 3.6, z0 - 0.2]) k.box(x, -2.6, z, 0.34, 2.7, 0.34, 'concrete');
    // walls: doors to the drive, wide openings to the water
    wall(k.at(0, 0, z1), W, y, h, 'V.DVDV', L); wall(k.at(0, 0, z0, PI), W, y, h, 'VCVVCVV', L); wall(k.at(-W / 2, 0, zc, -PI / 2), d - 0.44, y, h, 'VV', L); wall(k.at(W / 2, 0, zc, PI / 2), d - 0.44, y, h, 'VC', L);
    wall(k.at(-3.6, 0, zc, PI / 2), d - 0.44, y, h, '.C.', L); // kitchen wall
    k.box(0, y + h, zc - 0.4, W + 1.6, 0.22, d + 2, 'concrete', { tint: 1.1 }); for (const s of [-1, 1]) k.box(0, y + h + 0.22, zc - 0.4 + s * (d / 2 + 0.85), W + 1.6, 0.75, 0.2, 'plasterWhite'); k.box(-W / 2 - 0.7, y + h + 0.22, zc - 0.4, 0.2, 0.75, d + 1.6, 'plasterWhite'); k.box(W / 2 + 0.7, y + h + 0.22, zc - 2.4, 0.2, 0.75, d - 2.4, 'plasterWhite');
    k.deco(0, y + h + 0.3, z1 + 0.7, 6.6, 0.6, 0.08, 'signage', { text: 'রমনা রেস্তোরাঁ' }); k.box(0, 0, z1 + 0.75, 9, 0.16, 1.5, 'concrete');
    // outside stair to the flat roof
    k.ramp(W / 2 + 1.65, 0, z1 - 3.1, 1.3, y + h + 0.22, 6, 'concrete', { rot: PI, text: '#steps' }); k.box(W / 2 + 1.35, y + h, z0 + 2.65, 1.9, 0.22, 1.5, 'concrete'); rail(k.at(W / 2 + 2.25, y + h + 0.22, z0 + 2.65, PI / 2), 1.5, 'metal'); rail(k.at(W / 2 + 1.35, y + h + 0.22, z0 + 1.95, 0), 1.9, 'metal');
    rail(k.at(0, y, z0 - 3.92), W + 2.4, 'woodDark'); for (const s of [-1, 1]) rail(k.at(s * (W / 2 + 1.14), y, z0 - 2, PI / 2), 3.7, 'woodDark');
    // dining room and kitchen
    for (const [x, z, r] of [[-1.2, 1.6, 0.1], [2, 1.9, 1.5], [5.4, 1.4, 0], [-1, -2.9, 1.57], [2.4, -2.7, 0.1], [5.6, -3, 0]]) { prop(k, 'table', x, y, z, r); prop(k, 'bench', x + Math.sin(r) * 0.85, y, z + Math.cos(r) * 0.85, r); }
    prop(k, 'counter', -2.6, y, 1.2, PI / 2); prop(k, 'stove', -6.9, y, -1.4, PI / 2); prop(k, 'counter', -5.6, y, -4.6, 0); prop(k, 'shelf', -6.9, y, 1.8, PI / 2); prop(k, 'sacks', -5, y, 2.9, 0.1, 0.8);
    for (const [x, z] of [[0.4, -0.6], [4.6, -0.6], [-5.4, -0.8]]) bulb(k, x, y + h, z, 0.5, 1);
    for (const [x, z, r] of [[-4.6, z0 - 2.2, 0.3], [0.8, z0 - 2.4, 0], [5.6, z0 - 2.1, 0.2]]) prop(k, 'table', x, y, z, r, 0.9);
    k.loot(3.8, y, -0.7, 2); k.loot(-6, y, 0.4, 2); k.loot(7, y, z0 - 2.4, 1); k.loot(2, y + h + 0.22, -1.6, 2); k.loot(-3, y, z0 - 2.6, 1); prop(k, 'crate', -4.4, y + h + 0.22, 0.6, 0.3); prop(k, 'tank', 4.8, y + h + 0.22, -3.6, 0.2);
  },
};

const NAMES = { se: 'রমনা পার্ক  অরুণোদয় গেট', w: 'রমনা পার্ক  অস্তাচল গেট', e: 'রমনা পার্ক  শ্যামলিমা গেট', n: 'রমনা পার্ক  উত্তরায়ণ গেট', plain: 'রমনা পার্ক' };
const GATES: [number, number, number, string][] = [[-131.6, -61.2, face(0.75, 0.66), NAMES.se], [-243.2, -104.6, face(-0.88, 0.48), NAMES.w], [-127.2, -164.4, PI / 2, NAMES.e], [-306.6, -222.4, face(-0.72, 0.7), NAMES.plain], [-122.6, -224.2, face(1, 0.18), NAMES.plain], [-256, -341, face(-0.45, -0.9), NAMES.n]];
const ramna: LandmarkDef = {
  id: 'ramnapark', bn: 'রমনা পার্ক', en: 'Ramna Park: gates, lakeside deck, bridges, pavilions, railings', osm: [479899050, 941966396, 1084440049], x: -210, z: -190, rot: 0, area: 'ramna',
  clear: [{ x: -240, z: -256, hx: 4.4, hz: 4.4, rot: 0 }, { x: -237.6, z: -243.3, hx: 4, hz: 4, rot: 0 }, { x: -249.7, z: -276.3, hx: 4, hz: 4, rot: 0 }, { x: -296.4, z: -239.7, hx: 4, hz: 4, rot: 0 }, ...GATES.map(([x, z, r]) => ({ x, z, hx: 6.6, hz: 2.4, rot: r }))],
  build(k) {
    // ---- railings all round, with the gates in them
    const gs = GATES.map(([x, z]): [number, number, number] => [x, z, 6.5]), o = { kind: 0 as const, h: 1.9, every: 46, gates: gs };
    fence(k, [[-312.6, -300], [-312.6, -231]], o); fence(k, [[-302.6, -213], [-295.9, -204], [-246.6, -108.3]], o); fence(k, [[-235.9, -92], [-219.3, -80.6], [-193.3, -67.4], [-178.9, -61.9], [-143.4, -56.6]], o); fence(k, [[-126.6, -70], [-126, -158]], o);
    fence(k, [[-140.6, -170], [-139.6, -222]], { ...o, closed: true }); fence(k, [[-114.8, -229], [-121.6, -246.5], [-137, -266], [-157.6, -285.6], [-173, -298.3], [-200.7, -315.2], [-223, -327.3], [-247, -338.6]], o);
    for (const [x, z, r, n] of GATES) gate(k, x, z, r, n);
    // ---- deck along the lake (2021), with its thatched hut
    deck(k, [[-276.2, -240], [-276.4, -224.2], [-273.9, -206.6], [-270.1, -193.1], [-264.4, -180.6], [-263.2, -176.8]], -1); deck(k, [[-263.2, -176.8], [-267.4, -174.6]], -1);
    deck(k, [[-201.6, -156.9], [-210.8, -157.6], [-224.5, -156.9], [-230.1, -157.2], [-233.4, -158.5], [-236.7, -162.1], [-238.1, -165.5], [-240.9, -174.7], [-246.2, -194.8], [-252.2, -217.5]], -1); deck(k, [[-252.2, -217.5], [-243.7, -220.2]], -1);
    const hut = world(k, -246.4, -183.6, face(-0.96, 0.26)); hut.box(0, -0.12, 0, 5.4, 0.16, 4.6, 'wood', { text: '#plank', tint: 0.92 }); for (const x of [-2.4, 2.4]) for (const z of [-2, 2]) hut.box(x, -2.4, z, 0.24, 2.3, 0.24, 'woodDark'); chhatri(hut, 0, 0.04, 0.1, 4, 2.5, 'woodDark', { sides: 6, roof: 'pyramid', roofMat: 'thatch', eave: 0.9 }); prop(hut, 'bench', 0, 0.04, 1.3, 0); hut.hide(0, 0.04, 1.3, 1.6, 0.44, 0.34, 'wood'); hut.loot(-1, 0.04, 0.4, 2);
    // ---- arched footbridges
    for (const [x, z, r, len] of [[-155.8, -117, face(-3.6, 9.8), 4.2], [-267, -265.2, face(6.6, -3.5), 4]] as const) { const b = world(k, x, z, r); b.box(0, 0.5, 0, 2.2, 0.24, len, 'concrete', { tint: 1.1 }); for (const s of [-1, 1]) { b.ramp(0, 0, s * (len / 2 + 1.3), 2.2, 0.74, 2.6, 'concrete', { rot: s > 0 ? PI : 0, tint: 1.1, text: '#steps' }); rail(b.at(s * 1.02, 0.74, 0, PI / 2), len, 'plasterWhite', 0.95); } }
    // ---- pavilions and walkers' shelters
    const pc = world(k, -240, -256); tube(pc, 0, 0, 0, 0, 4, 0.3, 'concrete', { tint: 1.1 }); chhatri(pc, 0, 0.3, 0, 6, 3, 'plasterWhite', { sides: 8, roof: 'pyramid', roofMat: 'tile' }); for (const a of [0.6, 2.7, 4.8]) bench(pc, Math.sin(a) * 1.9, Math.cos(a) * 1.9, a, 1.6, 0.3); pc.loot(0, 0.3, 0, 2);
    for (const [x, z, r, v] of [[-208, -174.6, 0.4, 0], [-160.6, -146, 0.2, 1], [-182, -89.6, 0.5, 0], [-296, -210.6, 1.1, 1], [-194, -238, 0.3, 0], [-146, -246, 0.9, 1], [-282, -292, 0.2, 0], [-148, -86, 0, 1]]) { const s = world(k, x, z, r); s.box(0, 0, 0, 4, 0.16, 4, 'concrete'); chhatri(s, 0, 0.16, 0, 3.6, 2.6, v ? 'brick' : 'plasterWhite', { sides: v ? 4 : 6, roof: 'pyramid', roofMat: v ? 'tile' : 'tinGreen' }); bench(s, 0, -0.9, 0, 1.9, 0.16); }
    // ---- water tank, toilets, nursery hut
    const tk = world(k, -249.7, -276.3); tk.prop('parks-tank', 0, 0, 0, 0, 1, { a: [17, 3.4] }); tk.cyl(0, 0, 0, 0.7, 12, 'concrete', { tint: -1 }); tk.cyl(0, 11.8, 0, 3.4, 4.6, 'concrete', { tint: -1 }); for (let i = 0; i < 8; i += 1) { const a = (i / 8) * 2 * PI; tk.hide(Math.sin(a) * 2.72, 0, Math.cos(a) * 2.72, 0.36, 12, 0.36, 'concrete'); }
    shed(world(k, -237.6, -243.3, 2.62), 6, 4.8, 'plasterCream', 'গণশৌচাগার', 'pump'); shed(world(k, -296.4, -239.7, -2.31 + PI), 5.2, 4.6, 'plasterGreen', 'রমনা নার্সারি', 'tools', 2); shed(world(k, -146, -196, -PI / 2), 5.4, 4.6, 'brick', 'মালি ঘর', 'tools');
    // ---- stage at the east lawn, children's corner
    const st = world(k, -168, -214, 0.6); st.box(0, 0, 0, 7.6, 0.9, 5, 'brick'); st.box(0, 0.9, -2.35, 7.6, 2.3, 0.3, 'plasterWhite'); for (const s of [-1, 1]) st.ramp(s * 4.5, 0, 0.6, 1.8, 0.9, 1.4, 'concrete', { rot: (-s * PI) / 2, text: '#steps' }); st.loot(1.4, 0.9, -1, 1); prop(st, 'crate', -2, 0.9, -1.2, 0.2);
    const ch = world(k, -190, -262, 0.3); ch.prop('parks-slide', -2.6, 0, 0); ch.hide(-2.6, 0, 0.1, 0.7, 1.4, 2.6, 'metal'); ch.prop('parks-swings', 2, 0, -0.4); for (const x of [0, 4]) ch.hide(x, 0, -0.4, 0.2, 2.5, 1.6, 'metal'); tube(ch, 0, 0, -4.6, 1.7, 2, 0.4, 'brick'); prop(ch, 'pipes', -5.4, 0, -3.4, 0.6);
    // ---- cover between the trees
    for (const [x, z, r, l] of [[-206, -206, 0.4, 5], [-176, -196, 2, 4.4], [-226, -228, 1.1, 5], [-164, -168.6, 0.2, 4.2], [-268, -290, 0.7, 5], [-150, -108, 2.4, 4.6], [-206, -112, 1.6, 4.4], [-172, -76, 0.7, 4.4], [-222, -302, 1.2, 5], [-186, -290, 2.5, 4.4], [-286, -226, 0.3, 4], [-248, -148, 1.8, 4.6], [-214, -140, 0.4, 4.2]]) trunk(world(k, x, z, r), 0, 0, 0, l);
    for (const [x, z, r, l] of [[-222, -184, 0.2, 4.2], [-194, -186, 1.3, 4.4], [-216, -266, 0.5, 5], [-232, -290, 1.8, 4.4], [-176, -250, 0.1, 4.6], [-160, -262, 1.2, 4.2], [-148, -140, 1.5, 4.4], [-140, -96, 0, 4], [-200, -92, 0.5, 4.6], [-222, -106.6, 0, 4], [-164, -96, 1, 4], [-294, -258, 1.5, 4.6], [-300, -284, 0.2, 4.2], [-256, -302, 0.6, 4.4], [-216, -196, 1.5, 3.8], [-196, -222, 0.8, 4], [-240, -124.6, 0.6, 3.6]]) lowWall(world(k, x, z, r), 0, 0, 0, l, 0.95, l > 4.4 ? 'concrete' : 'brick');
    for (const [x, z, r] of [[-232, -190, -1.3], [-240, -230, -1.3], [-226.6, -172, -1.3], [-187, -164.6, PI], [-200, -167, 0.1], [-180, -103, 0], [-168, -110, 0.5], [-133, -100, -PI / 2], [-162, -64.8, PI], [-254, -132, -1], [-270, -168, -1.1], [-212, -234, 0.8], [-152, -218, PI / 2], [-160, -276, 0.7], [-258, -272, 0.6]]) bench(world(k, x, z, r), 0, 0, 0);
    let v = 1; for (const [x, z, r] of [[-138, -70, -0.7], [-236, -112, 1.9], [-132.6, -158, -PI / 2], [-298, -226.6, 0.7], [-226, -165.6, 0], [-134, -228, 0]]) tong(world(k, x, z, r), 0, 0, 0, v++, ['বাদাম ও চা', 'ডাবের পানি', 'চায়ের টং', 'ঝালমুড়ি ও চা'][v % 4]);
    for (const [x, z, r] of [[-231, -186, 1.3], [-238, -212, 1.3], [-245, -238, 1.3], [-227, -166, 1.3], [-182, -98, 0], [-134, -80, 0], [-210, -98, 0], [-164, -184, 0]]) lamp(k, x + 210, z + 190, r);
    for (const [x, z, r] of [[-186, -121, 0.7], [-181, -118.6, 1.1]]) { const b = world(k, x, z, r, -1.4); b.prop('boat', 0, 0, 0, 0, 1, { a: [3.4, 1.3, 0] }); b.hide(0, 0, 0, 1.1, 0.5, 3, 'wood'); }
    k.loot(-206 + 210 + 1.8, 0, -206 + 190, 1); k.loot(-216 + 210, 0, -266 + 190 + 1.2, 1); k.loot(-148 + 210 + 1.2, 0, -140 + 190, 1);
  },
};
export const ramnaPlaces: LandmarkDef[] = [batamul, clean(lakehouse), clean(ramna)];
