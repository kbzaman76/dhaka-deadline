/** Bangladesh Secretariat, National Press Club and the General Post Office. */
import { K, T, bulb, house, prop, rail, sandbags, wall, type Look } from './paltan-kit';
import type { LandmarkDef } from '../types';
import { B, D, H, block, dress, fence, gallery, office, sign, store, tea, wallTo, world, type Dress } from './paltan-lib';

const PI = Math.PI, C = 'plasterCream' as const, W = 'plasterWhite' as const;
const OFFICE: Look = { wall: C, trim: W, wood: 'paintGreen' };
/** Conference room: long table with chairs, a cupboard, a lectern. */
const meeting = (tier: 1 | 2 | 3) => (f: K, w: number, d: number) => {
  for (const x of [-1.3, 1.3]) { prop(f, 'table', x, 0, -0.4, 0, 1.15); for (const z of [-1.35, 0.55]) for (const q of [-0.5, 0.5]) f.prop('chair', x + q, 0, z, z > 0 ? PI : 0); }
  prop(f, 'locker', -w / 2 + 0.7, 0, -d / 2 + 0.52); prop(f, 'console', w / 2 - 0.55, 0, -0.6, -PI / 2, 0.85); f.loot(0, 0, -d / 2 + 0.8, tier); f.loot(w / 2 - 1.6, 0, 1.3, 1);
};
/** Files tied in red tape on rows of shelves. */
const files = (tier: 1 | 2 | 3) => (f: K, w: number, d: number) => { const n = Math.max(1, Math.round(w / 2.6)); for (let i = 0; i < n; i++) prop(f, 'shelf', -w / 2 + ((i + 0.5) * w) / n, 0, -0.75, PI / 2, 1, { a: [3 + i] }); prop(f, 'boxes', w / 2 - 0.75, 0, -d / 2 + 0.85, 0.2); f.loot(-w / 2 + 0.7, 0, -d / 2 + 0.8, tier); };
const fit = (r: K, name: string, floor: number, w: number, d: number) => { if (name === 'm') meeting(floor ? 3 : 2)(r, w, d); else if (name === 's') files(floor ? 2 : 1)(r, w, d); else if (name === 't') tea()(r, w, d); else if (name === 'b') store(1)(r, w, d); else office(floor ? 2 : 1)(r, w, d); };
/** An old two-storey ministry block with verandas on both floors. */
function ministry(f: K, n: number, bw: number, rooms: [string, string], front: [string, string], back: [string, string], name: string) {
  const g = gallery(f, { n, bw, V: 2, R: 5.4, F: 3.25, look: OFFICE, parapet: C, slab: W, rooms, front, back, fit, floor: 'concrete',
    shut(a, b, w) { const q = Math.round(w / bw); for (const e of [a, b]) for (let i = 0; i < q; i++) e.prop('win', -w / 2 + (i + 0.5) * bw, 0.95, 0, 0, 1, { a: [1.5, 1.35, 0, 1], m: 'paintGreen' }); } });
  f.prop('paltan-posts', 0, 0.25, 0, 0, 1, { a: [g.W, 3.05, n, 0.36, 0, 0.3], m: W }); f.prop('paltan-posts', 0, g.y1 + 0.95, 0, 0, 1, { a: [g.W, 2.1, n, 0.3, 0, 0.3], m: W });
  for (let i = 0; i <= n; i++) H(f, g.X(i) - 0.2, g.X(i) + 0.2, 0.25, 3.3, -0.36, 0, W);
  for (const y of [3.3, 6.55]) f.deco(0, y, 0.45, g.W + 0.6, 0.12, 0.8, W); sign(f, name, 0, 3.55, 0.12, Math.min(8, g.W * 0.4), 0.75);
  prop(f, 'tank', g.X(n) - 3, g.roof, -4.6, 0.4); f.box(g.X(0) + 2, g.roof, -3.4, 2.4, 1.05, 0.6, C); f.prop('laundry', g.X(n) - 9, g.roof, -5.4, 0, 1, { a: [5, 2] }); f.loot(g.X(n) - 5.5, g.roof, -3, 2); f.loot(g.X(0) + 0.9, g.y1, -1, 1); prop(f, 'crate', g.X(n) - 1.2, g.y1, -0.7, 0.2, 0.7); prop(f, 'boxes', g.X(1), 0.25, -1.45, 0.1, 0.8);
  return g;
}
/** Gate in the compound wall: piers, name board over it, an open guard post and a barrier. The frame looks out along +Z. */
function gate(k: K, x: number, z: number, rot: number, w: number, name: string, side = 1) {
  const f = k.at(x, 0, z, rot); for (const s of [-1, 1]) f.box(s * (w / 2 + 0.4), 0, 0, 0.8, 3.6, 0.8, C);
  f.box(0, 3.6, 0, w + 2.2, 1.1, 0.5, W); sign(f, name, 0, 3.7, 0.3, w + 1.4, 0.9); f.door(0, 0, 0.4, w - 0.6, 0.8);
  const q = f.at(side * (w / 2 + 2.3), 0, -1.7); q.box(0, 0, 1.25, 2.6, 1, 0.16, C); q.box(-1.3 * side, 0, 0.75, 0.16, 2.6, 1.1, C); q.box(1.3 * side, 0, 0, 0.16, 2.6, 2.6, C); q.box(0, 2.6, 0, 3.1, 0.16, 3.1, W); q.loot(0.3 * side, 0, 0.3, 1);
  f.prop('jersey', -side * (w / 2 - 0.5), 0, -2.6, 0.5); f.at(-side * (w / 2 - 0.5), 0, -2.6, 0.5).hide(0, 0, 0, 2, 0.85, 0.5, 'concrete');
}

const cream = (o: Partial<Dress> = {}): Dress => ({ style: 0, wall: C, trim: W, ...o });
function secretariat(k: K) {
  const w = world(k);
  // closed blocks, each where OpenStreetMap has it
  dress(w, 498532676, cream({ wall: W, levels: 20, tint: 1.02, board: [0, 'বাংলাদেশ সচিবালয়'] }));
  dress(w, 397316520, cream({ levels: 4, wall: W })); dress(w, 498532675, (i) => cream({ style: i % 2 ? 0 : 3, levels: i === 3 ? 3 : 4, tint: 0.96, head: false })); dress(w, 397316517, cream({ wall: W, levels: 9, tint: 0.98 }));
  dress(w, 397316516, (i) => cream({ style: 3, levels: 4, head: i === 0 })); dress(w, 397316514, (i) => cream({ style: i ? 3 : 0, levels: 5, head: i === 0 })); dress(w, 397316515, cream({ levels: 6, wall: W, tint: 0.95 })); dress(w, 1043406007, cream({ style: 3, levels: 3 }));
  dress(w, 498540889, cream({ style: 2, wall: W, levels: 12 })); dress(w, 498532679, cream({ levels: 6, wall: 'plasterGreen', tint: 1.05 })); dress(w, 490303144, cream({ style: 3, levels: 4 })); dress(w, 498540892, cream({ style: 3, levels: 2, head: false }));
  dress(w, 498532667, cream({ levels: 3 })); dress(w, 498540894, cream({ style: 3, levels: 2, head: false })); dress(w, 498532672, cream({ style: 3, levels: 3 })); dress(w, 498532673, cream({ style: 3, levels: 3, head: false })); dress(w, 498532683, cream({ style: 3, levels: 3 })); dress(w, 498532666, cream({ style: 3, levels: 2 }));
  // the compound's round-roofed prayer house beside the west wall (closed)
  const m = w.at(35.1, 0, 161.2, -1.61); block(m, 10.6, 7.4, 1, cream({ style: 3, wall: W, levels: 1, fh: 4, head: false })); m.prop('dome', 0, 4.6, 0, 0, 1, { a: [2.9, 2.5, 0, 0, 2, 0, 0], m: W });
  // two blocks with open doors
  ministry(w.at(109.8, 0, 149.4, -0.04), 9, 3.6, ['oopxmmmpb', 'sspooxxpm'], ['DW..WDW.D', 'WD.DW...D'], ['WD..WWW.W', 'WW.WW...W'], 'বাণিজ্য শাখা');
  ministry(w.at(52.2, 0, 129.5, -0.01), 6, 3.6, ['tpxsoo', 'xpoosx'], ['D..DWD', '..DWD.'], ['D..W.D', '..WWW.'], 'প্রবেশপত্র শাখা');
  // wall with five gates
  const h = 2.7, L = (a: number, b: number, c: number, d: number) => { wallTo(w, a, b, c, d, h, C, 0.24, { text: '#clean' }); const q = wallTo(w, a, b, c, d, 0.14, W, 0.4, { solid: false }); q.y += h; };
  L(33.4, 123.6, 41.2, 123.4); L(63.2, 122.9, 85.4, 121.6); L(89.6, 121.2, 119.2, 118.1); L(130.4, 117.6, 132.8, 137.6); L(132.8, 137.6, 136.6, 163.5); L(136.6, 163.5, 137.8, 171.2); L(138.9, 176.6, 141, 193); L(141.5, 198.8, 142.6, 208.4); L(142.6, 208.4, 72.4, 205.4);
  L(65.6, 202.6, 26.6, 201.2); L(26.6, 201.2, 30.6, 160); L(30.6, 160, 32.4, 138.8); L(33, 133.6, 33.4, 123.6);
  gate(w, 87.5, 121.4, PI - 0.1, 3.2, 'গেট ৫'); gate(w, 138.3, 173.9, PI / 2 - 0.12, 4.4, 'বাংলাদেশ সচিবালয়', 1); gate(w, 141.2, 195.9, PI / 2 - 0.1, 4.6, 'গেট ২'); gate(w, 69, 204.4, 0.03, 5, 'বাংলাদেশ সচিবালয়', 1); gate(w, 32.7, 136.2, -PI / 2 + 0.05, 4, 'গেট ৪');
  // courts: jeeps, beds, cover
  for (const [x, z, r, c] of [[72, 140.4, 1.5, 0], [104, 137, 1.6, 1], [48, 134.2, 1.55, 1], [44.6, 142, 0.05, 0], [121, 155.5, -0.1, 1], [96, 155, 0.1, 0], [91, 178, 1.7, 1], [114, 178.6, 1.5, 0], [75, 178.4, 0.2, 1], [58.6, 187.6, 1.6, 0], [130, 170.6, 1.5, 1], [84, 197.6, 1.65, 0]]) if (c) prop(w, 'pickup', x, 0, z, r, 1, { t: 'white' }); else { w.prop('paltan-van', x, 0, z, r, 1, { a: [4.3], t: 'white' }); w.hide(x, 0.3, z, 1.8, 0.8, 4.3, 'metal', { rot: r }); w.at(x, 0, z, r).hide(0, 1.1, -0.9, 1.7, 0.75, 2.4, 'metal'); }
  for (const [x, z, a, b, r] of [[70, 155.5, 9, 3, 0.03], [70, 150.4, 9, 2.4, 0.03], [104.5, 158.4, 9, 2, 0], [115.5, 158.4, 8, 2, 0], [57.5, 134.4, 1.6, 1.6, 0], [101, 176.8, 9, 1.4, 0]]) { w.prop('paltan-bed', x, 0, z, r, 1, { a: [a, b] }); w.hide(x, 0, z, a, 0.24, b, 'brick', { rot: r }); }
  w.prop('paltan-flag', 70, 0, 160.5, 0, 1, { a: [11] }); w.hide(70, 0, 160.5, 0.2, 6, 0.2, 'metal');
  for (const [x, z, r] of [[124.5, 146, 0.1], [87.5, 150, 0.4], [60, 175.6, 1.2], [120, 191, 0.3], [84, 170.4, 0]]) sandbags(w, x, z, 2.6, r);
  for (const [x, z, t] of [[70, 153, 2], [97.2, 160.6, 1], [122, 191.8, 1], [84, 188.8, 2], [44, 171, 1], [60.5, 185, 1], [126, 152, 1]]) w.loot(x, 0, z, t as 1 | 2);
  for (const [x, z] of [[62, 139.5], [90, 176.6], [124, 175.8], [60, 190.6]]) { w.prop('lampPost', x, 0, z, 0, 1, { a: [4] }); w.hide(x, 0, z, 0.2, 3.5, 0.2, 'metal'); }
}

function press(k: K) { // frame: centre of the front lawn's building, +Z toward Topkhana Road
  const w = world(k), GREY: Look = { wall: 'concrete', trim: W, wood: 'woodDark', plain: true };
  const r = house(k, { w: 15.4, d: 10.6, look: GREY, stair: 'in', parapet: 'plain', roof: 'ta', floor: 'tile', bays: [['VCCCV', 'V.D.V', '.D.', '...'], ['AAAAA', 'A.A.A', '...', '...'], ['AAAAA', 'A.A.A', '...', '...']], fit: ['tea', 'office', 'office'], part: [false, true] });
  const f = k.at(0, 0, 5.3); // the deep concrete frame hung before the upper floors
  f.deco(0, 9.3, 0.75, 16.2, 0.4, 1.7, W); f.deco(0, 3.05, 0.6, 16.2, 0.3, 1.4, W); for (let i = 0; i <= 10; i++) f.deco(-7.95 + i * 1.59, 3.35, 0.75, 0.2, 5.95, i % 5 ? 0.9 : 1.5, W);
  for (const x of [-4.62, -1.54, 1.54, 4.62]) f.box(x, 0, 2.6, 0.34, 3.05, 0.34, W); f.box(0, 3.05, 1.95, 10.4, 0.25, 2.6, 'concrete'); sign(f, 'জাতীয় প্রেস ক্লাব', 0, 3.35, 3.3, 8.4, 1.15);
  for (const s of [-1, 1]) k.deco(-7.78, 0.25, s * 2.9, 0.08, 9, 3.4, 'brick'); k.deco(-7.78, 3.2, 0, 0.08, 6.05, 2.4, 'brick'); // brick flank round the side door
  // low brick wing and the old members' lounge, closed
  block(k.at(12.75, 0, 0.6), 10, 7.6, 2, { style: 3, wall: 'brick', trim: W, bits: 7 }); block(k.at(13.4, 0, -8.6), 9, 6, 3, { style: 2, wall: 'concrete', trim: W });
  // lawn, beds, drive, wall with gate
  w.prop('paltan-lawn', -11, 0, 126.2, 0, 1, { a: [24, 6.6] }); w.prop('paltan-lawn', 5.4, 0, 128.6, 0, 1, { a: [8, 3.6] });
  for (const [x, z, a, b] of [[-11, 128.4, 12, 1.2], [-11, 124, 12, 1.2], [1.4, 127.6, 3.6, 1.3], [2, 124.2, 6, 1.2]]) { w.prop('paltan-bed', x, 0, z, 0, 1, { a: [a, b] }); w.hide(x, 0, z, a, 0.24, b, 'brick'); }
  wallTo(w, -25.4, 122.2, 6.8, 122.4, 0.8, 'brick'); fence(w.at(0, 0.8, 0), -25.4, 122.2, 6.8, 122.4, 1.1); wallTo(w, 15.8, 122.9, 21.4, 123.1, 0.8, 'brick'); fence(w.at(0, 0.8, 0), 15.8, 122.9, 21.4, 123.1, 1.1); wallTo(w, 21.6, 123.3, 19.6, 154.8, 2.3, 'brick'); wallTo(w, -25.4, 122.2, -28.4, 149.6, 2.3, 'brick'); wallTo(w, -28.4, 149.6, -6, 152.2, 2.3, 'brick'); wallTo(w, -2.6, 152.6, 19.6, 154.8, 2.3, 'brick');
  const g = w.at(11.4, 0, 122.6, PI); for (const s of [-1, 1]) g.box(s * 4.1, 0, 0, 0.9, 3.6, 0.9, 'brick'); g.box(0, 3.6, 0, 9.4, 0.9, 0.6, 'concrete'); sign(g, 'জাতীয় প্রেস ক্লাব', 0, 3.65, 0.36, 6.4, 0.8); g.door(0, 0, 0.45, 6.6, 0.9);
  for (const [x, z, q] of [[-13, 138.6, 0.1], [17.8, 137.6, 0.1]]) prop(w, 'pickup', x, 0, z, q, 1, { t: 'white' }); w.prop('paltan-flag', -1.6, 0, 126.6, 0, 1, { a: [9] });
  prop(k, 'table', 4.6, 0, -8.2, 0.2); k.prop('bench', 4.6, 0, -9, 0.2); prop(k, 'crate', -4, 0, -7.6, 0.4); k.loot(4, 0, -7, 1); k.loot(3, r.R, -2, 2); k.loot(10.4, 0, -4.4, 1); w.loot(-14, 0, 126.2, 1);
}

/** The General Post Office: public hall with a gallery under three closed floors; wings and yard behind. */
function gpo(k: K) { // frame: middle of the south front, +Z toward Bangabandhu Avenue side
  const w = world(k), y = 0.15, wd = 30.4, d = 16.6, h1 = 2.95, h2 = 2.5, top = y + h1 + h2, P: Look = { wall: 'plasterPink', trim: W, wood: 'paintRed', plain: true };
  B(k, -wd / 2, wd / 2, 0, y, -d, 0, 'tile');
  wall(k, wd, y, h1, 'VVVCCCVVV', P); wall(k.at(0, 0, -d, PI), wd, y, h1, 'V..C.C..V', P); wall(k.at(-wd / 2, 0, -d / 2, -PI / 2), d - 2 * T, y, h1, 'V.C.V', P); wall(k.at(wd / 2, 0, -d / 2, PI / 2), d - 2 * T, y, h1, 'V.C.V', P);
  B(k, -wd / 2, wd / 2, y + h1, top, -T, 0, 'plasterPink'); B(k, -wd / 2, wd / 2, y + h1, top, -d, -d + T, 'plasterPink'); for (const s of [-1, 1]) B(k, s < 0 ? -wd / 2 : wd / 2 - T, s < 0 ? -wd / 2 + T : wd / 2, y + h1, top, -d + T, -T, 'plasterPink');
  B(k, -wd / 2, wd / 2, top, 12.6, -d, 0, 'plasterPink'); k.prop('paltan-slab', 0, 0, -d / 2, 0, 1, { a: [wd, d, 12.6, 3, 1, 3.1], m: 'plasterPink' });
  B(k, 4, 9, 12.6, 15, -10, -5, 'plasterPink');
  // canopy of folded concrete on dark columns
  k.prop('paltan-folds', 0, 3.05, 0, 0, 1, { a: [12.6, 4.6, 7] }); k.hide(0, 3.05, 2.3, 12.6, 0.7, 4.6, 'concreteDark'); for (const x of [-5.6, -1.9, 1.9, 5.6]) k.box(x, 0, 3.9, 0.3, 3.1, 0.3, 'concreteDark'); sign(k, 'ঢাকা জেনারেল পোস্ট অফিস', 0, 4.95, 0.55, 11, 1.25);
  for (const x of [-7.4, 7.4, 8.3]) { k.cyl(x, 0, 1.1, 0.3, 1.35, 'paintRed'); k.deco(x, 1.35, 1.1, 0.75, 0.12, 0.75, 'paintRed'); k.deco(x, 0.95, 1.42, 0.34, 0.07, 0.04, 'hullBlack'); }
  // hall
  const G = y + 2.95; for (const x of [-9.2, -3.1, 3.1, 9.2]) for (const z of [-5.2, -12.7]) k.box(x, y, z, 0.45, z < -10 ? 2.75 : top - y, 0.45, W, { text: '#plain' }); D(k, -wd / 2 + T, wd / 2 - T, top - 0.03, top, -d + T, -T, W, { text: '#plain' });
  const t = ['ডাকটিকিট|রেজিস্ট্রি|পার্সেল', 'মানি অর্ডার|সঞ্চয় ব্যাংক|ইএমএস', 'জিইপি|অনুসন্ধান|ডাক জীবন বীমা']; [-9.2, 0, 9.2].forEach((x, i) => { k.prop('paltan-teller', x, y, -8.6, 0, 1, { a: [6.6, 3], t: t[i] }); H(k, x - 3.3, x + 3.3, y, y + 1.08, -8.95, -8.25, 'wood'); H(k, x - 3.3, x + 3.3, y + 1.08, y + 2, -8.65, -8.55, 'metal', true); });
  B(k, -wd / 2 + T, wd / 2 - T, G - 0.2, G, -d + T, -12.5, 'concrete'); // gallery and its two stairs
  for (const s of [-1, 1]) { k.ramp(s * (wd / 2 - T - 0.85), y, -10.4, 1.7, G - y, 4.2, 'concrete', { rot: PI, text: '#steps' }); rail(k.at(s * (wd / 2 - T - 1.74), y, -10.4, PI / 2), 0.1); k.prop('railslope', s * (wd / 2 - T - 1.72), y, -8.3, PI, 1, { a: [4.2, G - y], m: 'metal' }); }
  rail(k.at(0, G, -12.55), wd - 2 * T - 3.5);
  for (const [x, z, r] of [[-6, -11, 0], [6, -11.2, 0.1], [0.5, -11.4, PI]]) prop(k, 'table', x, y, z, r, 1); for (const [x, z, r] of [[-10.4, -15.5, 0], [-13.2, -15.3, 0.2], [11.4, -15.6, -0.1]]) prop(k, 'sacks', x, y, z, r); for (const x of [-7.4, -6.4, 7.6, 8.6]) prop(k, 'locker', x, y, -d + 0.52, 0, 1, { m: 'paintRed' });
  for (const [x, z] of [[-9.2, -3.2], [-3.4, -2.6], [9.2, -3.2]]) { k.prop('bench', x, y, z); k.prop('bench', x, y, z - 0.9); } prop(k, 'table', 3.6, y, -3, 0.1); prop(k, 'boxes', 13.6, y, -3.6, 0.3); prop(k, 'boxes', -13.8, y, -2, 0.1); prop(k, 'crate', 0, y, -6.3, 0.3, 0.9);
  for (const [x, z] of [[-9, -14.6], [9, -14.8]]) prop(k, 'desk', x, G, z, 0.1); prop(k, 'shelf', -4.2, G, -d + 0.5, 0, 1, { a: [2] }); prop(k, 'shelf', 4.2, G, -d + 0.5, 0, 1, { a: [6] }); prop(k, 'boxes', 0.4, G, -13.4, 0.2);
  for (const x of [-10, -3.4, 3.4, 10]) for (const z of [-3.5, -10.4]) bulb(k, x, top, z, 0.9); for (const x of [-7, 7]) bulb(k, x, G - 0.2, -14.6, 0.2);
  k.loot(-9.2, y, -10.6, 2); k.loot(3, y, -13.4, 1); k.loot(9.2, y, -10.6, 1); k.loot(0, G, -15, 3); k.loot(-11.6, G, -14.4, 1); k.loot(-6, y, -5, 1); k.loot(12, y, -14.6, 1);
  // front garden
  for (const s of [-1, 1]) { k.prop('paltan-bed', s * 10.6, 0, 3, 0, 1, { a: [8, 2.6] }); H(k, s * 10.6 - 4, s * 10.6 + 4, 0, 0.24, 1.7, 4.3, 'brick'); } fence(k, -15.2, 5.6, -6.2, 5.6, 1.1); fence(k, 6.2, 5.9, 15, 6.2, 1.1); k.prop('paltan-flag', -6.6, 0, 3, 0, 1, { a: [10] });
  // wings and the van yard
  const o = (n: number, extra: Partial<Dress> = {}): Dress => ({ style: 1, wall: 'plasterPink', trim: W, levels: n, ...extra }); dress(w, 223081768, (i) => (i === 0 ? null : i === 1 ? o(3) : i === 2 ? o(4, { style: 3, wall: C, shops: [[1, 'মুদ্রা ও ডাকটিকিট|স্টেশনারি|ফটোকপি|কুরিয়ার সেবা']] }) : o(3, { style: 3, wall: C })));
  for (const [x, z, r] of [[174.4, 176, 1.57], [174.4, 172.6, 1.57], [174.4, 169.2, 1.6], [180.2, 168.4, 0.05], [183.6, 174.8, 1.5], [180, 180.6, 1.2], [174.4, 160, 1.57], [174.4, 156.6, 1.52]]) { w.prop('paltan-van', x, 0, z, r, 1, { a: [4.3] }); w.hide(x, 0.3, z, 1.8, 1.7, 4.3, 'metal', { rot: r }); }
  w.loot(178.4, 0, 177.6, 2); w.loot(177.6, 0, 158, 1); prop(w, 'sacks', 178.4, 0, 184.2, 0.2);
}

export const offices: LandmarkDef[] = [
  { id: 'secretariat', bn: 'বাংলাদেশ সচিবালয়', en: 'Bangladesh Secretariat', osm: [498532675, 397316520, 397316517, 397316516, 397316514, 397316515, 1043406007, 498540889, 436341825, 298759455, 498532679, 490303144, 498532678, 498540892, 498532667, 498540894, 498532676, 498532672, 498532673, 498532683, 498532671, 498532666], clear: [{ x: 109.8, z: 151, hx: 18, hz: 6, rot: -0.04 }, { x: 52.2, z: 130, hx: 12.5, hz: 6, rot: 0 }, { x: 87.5, z: 122, hx: 6, hz: 4, rot: 0 }, { x: 138, z: 174, hx: 4, hz: 6, rot: 0 }, { x: 140.5, z: 196, hx: 4, hz: 6, rot: 0 }, { x: 69, z: 203, hx: 7, hz: 4, rot: 0 }, { x: 34, z: 136, hx: 4, hz: 6, rot: 0 }], x: 82, z: 163, rot: 0, area: 'secretariat', build: secretariat },
  { id: 'press-club', bn: 'জাতীয় প্রেস ক্লাব', en: 'National Press Club', osm: [297635278, 507710009], clear: [{ x: -3, z: 137, hx: 24, hz: 15, rot: -0.05 }], x: 8.4, z: 141.2, rot: PI - 0.05, area: 'secretariat', build: press },
  { id: 'gpo', bn: 'জিপিও', en: 'General Post Office', osm: [223081768], clear: [{ x: 178.2, z: 198, hx: 16, hz: 12, rot: 0 }, { x: 179, z: 165, hx: 8, hz: 21, rot: 0 }], x: 178.2, z: 203.2, rot: 0, area: 'baitul', build: gpo },
];
