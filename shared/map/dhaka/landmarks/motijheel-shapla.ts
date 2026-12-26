/** Shapla Chattar and the buildings that look at it: Bangladesh Bank, Sena Kalyan Bhaban, Sonali Bank, the brick-red corner bank, Jiban Bima Corporation. */
import { K, wall, type Look } from '../../structures/kit';
import type { LandmarkDef } from '../types';
import { B, counter, desk, guard, lamps, prop, rail, ribbons, seg, sign, spot, tower, bulb } from './motijheel-lib';

const Y = 0.3;

function shapla(k: K) {
  k.prop('motijheel-shapla', 0, 0, 0, 0, 1, { a: [3.62, 4.95] });
  k.hide(0, 0, 0, 1.1, 2.2, 1.1, 'concrete'); k.cyl(0, 2.05, 0, 1.5, 1.2, 'concrete', { tint: -1 }); k.cyl(0, 3.25, 0, 2.3, 1.6, 'concrete', { tint: -1 });
  for (let i = 0; i < 14; i++) { const a = ((i + 0.5) / 14) * Math.PI * 2; k.hide(Math.sin(a) * 3.47, 0, Math.cos(a) * 3.47, 1.62, 1.05, 0.3, 'brick', { rot: a }); }
  k.loot(3, 0.26, 3, 2); k.loot(-3, 0.26, -3, 1);
}

/** The banking hall: tellers in the middle, strongroom at the back, a gallery all round with a stair at either side. */
function bankHall(k: K) {
  const w = 18, d = 22, h = 3.2, y1 = Y + h, L: Look = { wall: 'concreteDark', trim: 'concrete', wood: 'metal', plain: true }, G = 5.6;
  k.box(0, 0, 0, w + 1.4, Y, d + 1.4, 'concreteDark'); k.deco(0, Y, 0, w - 0.4, 0.02, d - 0.4, 'concrete', { tint: 1.2, text: '#pavers' });
  const R = { fin: 0.14, finD: 0.5, finM: 'plasterCream' as const, bay: 1.7 }; ribbons(k, w, d, Y, h, 'plasterCream', [[[0, 2.4], [-3.4, 1.5], [3.4, 1.5]], [[-6.5, 1.4], [6.5, 1.4]], [[2.6, 1.4]], [[3.6, 1.4]]], R); ribbons(k, w, d, y1, h, 'plasterCream', [[], [], [], []], R);
  for (const y of [Y + h - 0.35, Y + 2 * h - 0.1]) { k.deco(0, y, d / 2 + 0.45, w + 1.8, 0.45, 0.9, 'plasterCream'); k.deco(0, y, -d / 2 - 0.45, w + 1.8, 0.45, 0.9, 'plasterCream'); for (const s of [-1, 1]) k.deco(s * (w / 2 + 0.45), y, 0, 0.9, 0.45, d, 'plasterCream'); }
  // gallery ring and its rails, open where the stairs land
  B(k, -w / 2, -G, y1 - 0.2, y1, -d / 2, d / 2, 'concrete'); B(k, G, w / 2, y1 - 0.2, y1, -d / 2, d / 2, 'concrete'); B(k, -G, G, y1 - 0.2, y1, -d / 2, -6.4, 'concrete'); B(k, -G, G, y1 - 0.2, y1, 8.4, d / 2, 'concrete');
  const run = 4.7, side = (s: number) => {
    const f = s < 0 ? k : k.at(0, 0, 1, Math.PI); // the right-hand stair is the left one turned round
    f.ramp(-G + 0.7, Y, 0.1 + run / 2, 1.4, h, run, 'concrete', { rot: Math.PI, text: '#flight' }); f.box(-G + 0.7, y1 - 0.2, -0.65, 1.4, 0.2, 1.5, 'concrete'); f.prop('railslope', -G + 1.36, Y, 0.1 + run, Math.PI, 1, { a: [run, h], m: 'metal' });
    rail(f.at(-G + 1.38, y1, -0.65, Math.PI / 2), 1.5); rail(f.at(-G + 0.7, y1, -1.36), 1.4);
    const lo = s < 0 ? -6.4 : -7.4, hi = s < 0 ? 8.4 : 7.4; rail(f.at(-G, y1, (lo - 1.4) / 2, Math.PI / 2), -1.4 - lo); rail(f.at(-G, y1, (0.3 + hi) / 2, Math.PI / 2), hi - 0.3);
    for (const z of [lo + 0.1, -3.4, 2.4, hi - 0.1]) f.box(-G - 0.27, Y, z, 0.5, 2 * h, 0.5, 'plasterWhite');
  };
  side(-1); side(1); rail(k.at(0, y1, -6.4), 2 * G); rail(k.at(0, y1, 8.4), 2 * G);
  k.box(0, Y + 2 * h, 0, w, 0.3, d, 'concrete');
  // tellers
  for (const [x, l] of [[-2, 3], [2, 3]]) { counter(k, x, Y, -2.4, l); k.deco(x, Y + 1.1, -2.4, l, 0.75, 0.04, 'glass', { tint: 1.6 }); } counter(k, -3.6, Y, -3.6, 1.9, Math.PI / 2); counter(k, 3.6, Y, -3.6, 1.9, Math.PI / 2);
  // strongroom, two doors
  wall(k.at(0, 0, -5.8), 8, Y, 3, '..C..', L, 0.35); wall(k.at(4, 0, -8.35, Math.PI / 2), 4.76, Y, 3, 'C.', L, 0.35); k.box(-3.83, Y, -8.35, 0.34, 3, 4.76, 'concreteDark');
  k.prop('motijheel-vaultdoor', 0.85, Y, -5.62, 0, 1); for (const x of [-3, -1.9]) prop(k, 'locker', x, Y, -10.4, 0, 1, { m: 'metal' }); prop(k, 'locker', 1.6, Y, -10.4, 0, 1, { m: 'metal' }); prop(k, 'crate', -3, Y, -7.2, 0.1, 0.8); prop(k, 'boxes', 2.6, Y, -10.1, 0.2);
  k.loot(-1.6, Y, -8.4, 3); k.loot(1.2, Y, -8.8, 3); k.loot(-0.4, Y, -4.4, 2);
  // public side and gallery
  for (const [x, z] of [[-1.7, 2.2], [1.7, 2.2], [-1.7, 4.6], [1.7, 4.6]]) prop(k, 'seat', x, Y, z, 0); prop(k, 'sofa', -7.2, Y, 8.6, Math.PI / 2); prop(k, 'rack', 7.8, Y, 8.8, -0.3); desk(k, -7.4, Y, -4, Math.PI / 2); desk(k, 7.2, Y, 1.6, -Math.PI / 2); desk(k, -7.4, Y, -8, Math.PI / 2);
  k.loot(-7.2, Y, 5.4, 1); k.loot(7.2, Y, -4.6, 1); k.loot(-7.4, y1, 8, 1); k.loot(0, y1, -9.4, 2); k.loot(7.4, y1, 5.6, 1);
  for (const [x, z, r] of [[-7.6, -6.6, 1.57], [7.6, 1.5, 1.57], [-7.6, 5, 1.57], [2.6, -8.9, 0], [-2.6, -8.9, 0]]) desk(k, x, y1, z, r); prop(k, 'locker', 0, y1, -10.4, 0); prop(k, 'boxes', 7.8, y1, -7.6, 0.4);
  lamps(k, Y + 2 * h, [[0, 5], [0, -1], [-7, 3], [7, 3], [0, -9]], 1.3); lamps(k, y1 - 0.2, [[-7, 4], [7, -2], [0, -7.6], [-7, -7]]);
  // upper floors, canopy, name
  k.hide(0, Y + 6.7, 0, w + 1.6, 14.4, d + 1.6, 'concrete'); k.hide(0, Y + 21.1, 0, w * 0.86, 3.6, d * 0.9, 'concrete'); k.prop('motijheel-bbmain', 0, 0, 0, 0, 1, { a: [w, d, Y + 6.7, Y + 20.6] });
  k.box(0, Y + 3.05, d / 2 + 2, 9, 0.28, 3.6, 'plasterCream'); for (const x of [-4, 4]) k.box(x, 0, d / 2 + 3.3, 0.4, Y + 3.05, 0.4, 'plasterWhite'); sign(k, '~বাংলাদেশ ব্যাংক', 0, Y + 3.33, d / 2 + 3.3, 7, 1.1);
  for (const x of [-7.4, 7.4]) { k.box(x, 0, d / 2 + 2.4, 2.4, 0.6, 1.4, 'brickDark'); k.prop('pots', x, 0.6, d / 2 + 2.4, 0, 1, { a: [2] }); }
}
function annex(k: K) {
  const w = 9.4, d = 16.4, H = 96, pw = 25, px = 5.4, pz = -1; // front looks west over the lawn
  tower(k, 'bbtower', [w, d, H, 13.4], [[0, 0, 0, w + 0.6, H + 1.6, d + 0.6], [0, 13, -d / 2 - 0.95, w * 0.46, H - 7, 1.9]]);
  // four-storey podium with the ceramic wall
  k.at(px, 0, pz).prop('motijheel-grid', 0, 0, 0, 0, 1, { a: [pw, 18, 12.4, 3, 9, 6, 0xc9c3a0, 0x2b3236, 3.6, 0.42] }); k.hide(px, 0, pz, pw + 0.4, 13.1, 18.4, 'concrete');
  k.prop('motijheel-mural', px, 3.4, pz + 9.6, 0, 1, { a: [pw, 3.3] }); k.box(px, 6.7, pz + 9.2, pw + 0.8, 0.5, 1.6, 'plasterCream');
}
function bankGrounds(k: K) {
  const pick = (a: [number, number], b: [number, number]) => { const [f, l] = seg(k, a, b); f.prop('motijheel-picket', 0, 0, 0, 0, 1, { a: [l, 0.8, 2.1] }); f.hide(0, 0, 0, l, 0.8, 0.36, 'concrete'); f.hide(0, 0.8, 0, l, 1.3, 0.1, 'metal', { soft: true }); };
  // west side along the avenue and the roundabout; gaps are the gates and two places where the pickets are gone
  pick([614.4, 298], [614.4, 291.6]); pick([614.4, 289.6], [614.4, 286]); pick([618, 279], [621.4, 274.2]); pick([622.2, 272.4], [623.4, 268.2]); pick([623.4, 263.4], [623, 260.2]); pick([622.8, 258.4], [629.4, 255.8]); pick([631.8, 254.9], [636.6, 252.9]);
  pick([648.8, 267.4], [651.4, 267]); pick([653.4, 266], [660.4, 261.6]); pick([615, 298.2], [624.4, 298.4]); pick([653, 308], [663, 307.6]);
  // west gate with a guard box you can use as cover
  for (const [x, z] of [[614.9, 285.6], [617.6, 279.4]]) { const f = spot(k, x, z, 0.4); f.box(0, 0, 0, 1, 2.6, 1, 'plasterCream'); f.box(0, 2.6, 0, 1.3, 0.2, 1.3, 'concrete'); }
  const g = spot(k, 619.4, 285.4, -2.1); g.box(0, 0, -0.9, 2, 2.4, 0.15, 'plasterCream'); for (const s of [-1, 1]) g.box(s * 0.93, 0, 0, 0.15, 2.4, 1.7, 'plasterCream'); g.box(0, 2.4, 0, 2.5, 0.16, 2.4, 'concrete'); g.box(0, 0, 0.8, 1.7, 1, 0.12, 'plasterCream'); sign(g, '~প্রবেশ', 0, 1.9, 0.92, 1.3, 0.4);
  const n = spot(k, 616.4, 293.4, -Math.PI / 2); n.box(0, 0, 0, 5.4, 1.5, 0.5, 'brickDark'); sign(n, '~বাংলাদেশ ব্যাংক\nপ্রধান কার্যালয়', 0, 0.4, 0.3, 4.6, 0.95);
  spot(k, 655.5, 285.6, -1.57).prop('motijheel-hands', 0, 0, 0, 0, 1); spot(k, 655.5, 285.6).hide(0, 0, 0, 3.6, 0.8, 3.6, 'concrete'); spot(k, 655.5, 285.6).hide(0, 0.8, 0, 1.4, 4.4, 1.4, 'metal');
  // lawn cover: planters, a parked cash van, palms are left to the tree planters
  for (const [x, z, r] of [[618.6, 290, 1.5], [629.4, 270.8, -0.9], [637.4, 269.6, -0.55], [650, 279.4, 0.9]]) { const f = spot(k, x, z, r); f.box(0, 0, 0, 2.8, 0.75, 1.1, 'brickDark'); f.prop('pots', 0, 0.75, 0, 0, 1, { a: [2.4] }); }
  prop(spot(k, 638.6, 258.4, 1.05), 'truck', 0, 0, 0, 0, 1, { m: 'paintBlue' }); prop(spot(k, 621.6, 287.6, 0.3), 'jersey', 0, 0, 0); prop(spot(k, 653.4, 293.8, 0.1), 'pickup', 0, 0, 0, 0);
  k.loot(634 - k.ox, 0, 257.6 - k.oz, 1); k.loot(653 - k.ox, 0, 289.8 - k.oz, 2); k.loot(616.4 - k.ox, 0, 297.4 - k.oz, 1); k.loot(651.4 - k.ox, 0, 272.6 - k.oz, 1);
}

/** Sonali Bank: long double-height hall with galleries, green columns, rows of desks; a stair at each end. */
function sonali(k: K) {
  const w = 32.6, d = 9.4, h = 3.2, y1 = Y + h, zi = d / 2 - 0.22, xi = w / 2 - 0.22, run = 4.7;
  k.box(0, 0, 0, w + 0.6, Y, d + 0.8, 'concreteDark'); k.deco(0, Y, 0, w - 0.4, 0.02, d - 0.4, 'concrete', { tint: 1.15, text: '#pavers' });
  const R = { fin: 0.2, finD: 0.18, bay: 1.95 }; ribbons(k, w, d, Y, h, 'plasterWhite', [[[-6.5, 2.4], [0, 2.4], [6.5, 2.4]], [[-8.6, 1.5], [8.6, 1.5]], null, null], R); ribbons(k, w, d, y1, h, 'plasterWhite', [[], [], null, null], R);
  const hx = 10.4, hz = 2.3, x0 = xi - 1.4; // gallery ring, stair wells at the ends
  B(k, -hx, hx, y1 - 0.2, y1, hz, zi, 'concrete'); B(k, -hx, hx, y1 - 0.2, y1, -zi, -hz, 'concrete');
  for (const s of [0, 1]) {
    const f = k.at(0, 0, 0, s * Math.PI), z0 = -run / 2; f.ramp(xi - 0.7, Y, 0, 1.4, h, run, 'concrete', { rot: Math.PI, text: '#steps' });
    B(f, hx, x0, y1 - 0.2, y1, -zi, zi, 'concrete'); B(f, x0, xi, y1 - 0.2, y1, -zi, z0, 'concrete'); B(f, x0, xi, y1 - 0.2, y1, run / 2 - 1, zi, 'concrete'); guard(f, y1, [x0, xi, z0, run / 2 - 1], 'lf'); rail(f.at(hx, y1, 0, Math.PI / 2), 2 * hz); rail(f.at(0, y1, hz), 2 * hx);
    for (const x of [-10.4, -6.24, -2.08, 2.08, 6.24, 10.4]) f.box(x, Y, hz + 0.26, 0.5, 2 * h, 0.5, 'paintGreen', { tint: 0.5, text: '#plain' });
    for (const x of [-8.2, -4.1, 4.1, 8.2]) { desk(f, x, Y, 1.35); f.box(x, Y, 0.5, 2.6, 1.15, 0.08, 'woodDark', { text: '#grain' }); }
    counter(f, 3.4, Y, 3.4, 3.4); f.loot(13.4, Y, 3.2, 1); f.loot(8, y1, 3.5, s ? 2 : 1); prop(f, 'locker', 9.4, y1, -zi + 0.3, 0); prop(f, 'rack', -9, y1, -zi + 0.5, 0); desk(f, 4, y1, -3.7); desk(f, -4, y1, -3.7); prop(f, 'sofa', 12.3, Y, -3.9, 0);
  }
  k.loot(0, Y, 0, 2); k.loot(-6, y1, -3.4, 2); prop(k, 'boxes', 0.6, y1, -4.2, 0.2);
  k.box(0, Y + 2 * h, 0, w, 0.3, d, 'concrete'); lamps(k, Y + 2 * h, [[-9, 0], [-3, 0], [3, 0], [9, 0]], 1.4); lamps(k, y1 - 0.2, [[-6, 3.6], [6, 3.6], [-14, -3.4], [14, 3.4], [0, -3.6]]);
  k.hide(0, Y + 6.7, 0, w + 0.6, 24, d + 0.6, 'concrete'); k.prop('motijheel-sonali', 0, 0, 0, 0, 1, { a: [w, d, Y + 6.7, 29.5] });
  k.prop('motijheel-folds', 0, 3.15, d / 2, 0, 1, { a: [27, 3, 13] }); for (let i = 0; i < 6; i++) k.box(-12.45 + i * 4.98, 0, d / 2 + 2.8, 0.16, 3.2, 0.16, 'metal'); k.hide(0, 3.15, d / 2 + 1.5, 27, 0.5, 3, 'concrete');
  sign(k, 'সোনালী ব্যাংক — প্রধান কার্যালয়', 0, 4.4, d / 2 + 0.3, 13, 1.1);
}
function corner(k: K) {
  tower(k, 'bow', [29], [[0, 0, -4.3, 12.4, 29.8, 8.2], [0, 0, 0.6, 11, 29.8, 4], [0, 0, 2.9, 7.4, 29.8, 2.4]]); sign(k, 'জনতা ব্যাংক', 0, 3.5, 5.65, 5, 0.9);
}

export const SHAPLA: LandmarkDef[] = [
  { id: 'shapla', bn: 'শাপলা চত্বর', en: 'Shapla Chattar', osm: [], clear: [{ x: 605.4, z: 266.6, hx: 5.4, hz: 5.4, rot: 0 }], x: 605.4, z: 266.6, rot: 0, area: 'motijheel', build: shapla },
  { id: 'bangladeshbank', bn: 'বাংলাদেশ ব্যাংক', en: 'Bangladesh Bank', osm: [498175915, 498175914], clear: [{ x: 638.6, z: 284.6, hx: 14, hz: 16, rot: -2.101 }], x: 639.6, z: 285.4, rot: -2.101, area: 'motijheel', build: bankHall },
  { id: 'bbannex', bn: 'বাংলাদেশ ব্যাংক টাওয়ার', en: 'Bangladesh Bank annex tower', osm: [498175910, 297868959], clear: [{ x: 675, z: 278, hx: 14, hz: 14, rot: 0 }], x: 673.4, z: 272.4, rot: -Math.PI / 2, area: 'motijheel', build: annex },
  { id: 'bbgrounds', bn: 'বাংলাদেশ ব্যাংক চত্বর', en: 'Bangladesh Bank grounds', osm: [], clear: [{ x: 619, z: 290, hx: 6.5, hz: 11, rot: 0 }, { x: 631, z: 263, hx: 9, hz: 6, rot: 0.33 }], x: 636, z: 284, rot: 0, area: 'motijheel', build: bankGrounds },
  { id: 'senakalyan', bn: 'সেনা কল্যাণ ভবন', en: 'Sena Kalyan Bhaban', osm: [297868939], x: 653.4, z: 254.6, rot: 0.59, area: 'motijheel', clear: [{ x: 652.6, z: 254.6, hx: 11, hz: 9, rot: 0.59 }], build: (k) => { tower(k, 'sena', [67], [[0, 0, -0.4, 19.4, 68, 6.4], [0, 0, 0.3, 12.4, 68, 15.6]]); } },
  { id: 'sonalibank', bn: 'সোনালী ব্যাংক', en: 'Sonali Bank head office', osm: [369958241], clear: [{ x: 584.3, z: 278.6, hx: 18.5, hz: 8.6, rot: 2.078 }], x: 584, z: 278.6, rot: 2.078, area: 'motijheel', build: sonali },
  { id: 'janatacorner', bn: 'জনতা ব্যাংক', en: 'Janata Bank, Shapla corner', osm: [497984075], clear: [{ x: 597.4, z: 242.6, hx: 7, hz: 8, rot: 0.3 }], x: 596.6, z: 243.4, rot: 0.3, area: 'motijheel', build: corner },
  { id: 'jibanbimacorp', bn: 'জীবন বীমা কর্পোরেশন', en: 'Jiban Bima Corporation', osm: [369956064, 369956045], clear: [{ x: 621.4, z: 306.4, hx: 8, hz: 4, rot: 0 }], x: 621.8, z: 306.2, rot: -Math.PI / 2, area: 'motijheel', build: (k) => { tower(k, 'yfront', [5, 14, 32], [[0, 0, 0, 5.4, 33.3, 14.4]]); sign(k, '~জীবন বীমা কর্পোরেশন', 0, 3.45, 8.46, 5, 0.86); } },
];
void bulb;
