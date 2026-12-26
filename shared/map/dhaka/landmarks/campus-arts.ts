/** Charukala (Faculty of Fine Arts, Muzharul Islam 1953-56), the university mosque and the poet's grave beside it. */
import { arcade, bulb, dome, tube, type K } from '../../structures/kit';
import type { Mat } from '../../types';
import { quiet } from '../quiet';
import type { LandmarkDef } from '../types';
import { B, hedge, lattice, mass, pier, pierced, prop, railing, sign } from './campus-lib';

const W: Mat = 'plasterWhite';
/** Easel, mask or clay figure in the yard. */
const easel = (k: K, x: number, y: number, z: number, r: number, v: number) => k.prop('campus-easel', x, y, z, r, 1, { a: [v] });

const charukala: LandmarkDef = {
  id: 'charukala', bn: 'চারুকলা অনুষদ', en: 'Faculty of Fine Arts (Charukala)', osm: [507234202], x: -482, z: -138, rot: Math.PI / 2, area: 'shahbagh',
  clear: [{ x: -480, z: -137.6, hx: 12.6, hz: 5.6, rot: 0 }, { x: -492, z: -129.4, hx: 8, hz: 3, rot: 0 }],
  build(k) { // front east to the street, local +X = north
    const Y = 3.3, Y2 = 6.5;
    // ---- studio on white columns
    B(k, -4.4, 5.4, 0, 0.15, -8.4, 13.4, 'concrete'); B(k, -4, 5, Y - 0.24, Y, -8, 13, W); B(k, -5, 6, Y2, Y2 + 0.42, -9, 14.2, W); lattice(k, 0.5, Y2 + 0.42, 14, 10.6, 0, 0.5, true);
    for (const z of [0.4, 4.4, 8.4, 12.4]) for (const x of [-3.4, 4.4]) k.cyl(x, 0.15, z, 0.15, Y - 0.39, W);
    pierced(k.at(0.5, 0, -1), 9, 0.15, Y - 0.39, [[-2.4, 1.5], [2.4, 1.5]], 'brick', 0.24); pierced(k.at(0.5, 0, -8, Math.PI), 9, 0.15, Y - 0.39, [[0, 1.6]], 'brick', 0.24); for (const x of [-4, 4.76]) B(k, x, x + 0.24, 0.15, Y - 0.24, -7.76, -1.24, 'brick');
    for (const [x, z, r] of [[-3.7, -4.4, 1.571], [4.7, -4.4, -1.571]]) for (let i = -1; i < 2; i++) easel(k, x * 0.9, 0.15, z + i * 1.8, r, i + 4); k.box(0.5, 0.15, -4.4, 1.2, 0.9, 1.2, W); k.prop('campus-swami', 0.5, 1.05, -4.4, Math.PI, 0.75, {}); k.loot(-1.6, 0.15, -6, 2); k.loot(2.8, 0.15, -3, 1); bulb(k, 0.5, Y - 0.24, -4.4, 0.3);
    // first floor: timber louvres to the street, open windows to the court
    arcade(k.at(5, 0, 2.5, Math.PI / 2), 21, Y, Y2 - Y, 6, W, { kind: 'flat', pier: 1.3, t: 0.22, sill: 0.9, crown: 2.6, trim: false });
    arcade(k.at(-4, 0, 2.95, -Math.PI / 2), 7.9, Y, Y2 - Y, 3, W, { kind: 'flat', pier: 0.6, t: 0.22, sill: 0.9, crown: 2.6, trim: false }); B(k, -4, -3.78, Y, Y2, -8, -1, 'woodDark'); pierced(k.at(-4, 0, 9.95, -Math.PI / 2), 6.1, Y, Y2 - Y, [[-1.45, 1.5]], W, 0.22);
    B(k, -4, 5, Y, Y2, -8, -7.78, 'brick'); arcade(k.at(0.5, 0, 13), 9, Y, Y2 - Y, 4, W, { kind: 'flat', pier: 0.35, t: 0.22, sill: 0.9, crown: 2.7, trim: false });
    k.prop('campus-louvres', 0.5, Y, 13.45, 0, 1, { a: [9.4, Y2 - Y, 22, 0.5, 0.5] }); k.prop('campus-louvres', -4.45, Y, -4.5, Math.PI / 2, 1, { a: [7, Y2 - Y, 16, 0.5, 0.5] }); k.prop('campus-louvres', 5.45, Y, 2.5, Math.PI / 2, 1, { a: [21, Y2 - Y, 26, 0.5, 0.5] });
    pierced(k.at(0.5, 0, 1.4), 8.56, Y, Y2 - Y, [[-1.8, 1.6]], W, 0.16); for (const [x, z, r] of [[3.4, 4, 2.4], [3.2, 7.4, 1.9], [1, 10.6, 2.8], [-1.6, 5.4, 0.7], [3.4, -2, 2.2], [0.6, -5.4, 0.4]]) easel(k, x, Y, z, r, x + 6); prop(k, 'table', 0.6, Y, 7.6, 0.3); prop(k, 'boxes', 4, Y, 11.8, 0.2); prop(k, 'shelf', 4.4, Y, -6, -Math.PI / 2, 1, { a: [6] }); prop(k, 'table', -1, Y, -2.6, 1.4);
    k.loot(1.6, Y, 5.4, 2); k.loot(-2.4, Y, -6, 2); k.loot(3.6, Y, 9.4, 1); for (const z of [-4, 5, 10]) bulb(k, 0.5, Y2, z, 0.4);
    // stair winding round a single column
    const cx = -6.15, cz = 8.5; k.cyl(cx, 0, cz, 0.3, Y + 0.95, W); for (let i = 0; i < 9; i++) { const a = Math.PI / 2 - (8 - i) * 0.628, r = i === 8 ? 1.3 : 1.12, l = i === 8 ? 1.75 : 1.5; k.box(cx + Math.sin(a) * r, (i + 1) * (Y / 9) - 0.18, cz + Math.cos(a) * r, 1.02, 0.18, l, 'concrete', { rot: a }); }
    // ---- brick classrooms, two storeys, balconies above
    const x0 = -11, x1 = -6, z0 = -17, z1 = -3; B(k, x0 - 0.2, x1 + 1.6, 0, 0.15, z0 - 0.2, z1 + 0.2, 'tile'); pierced(k.at(x1, 0, -10, Math.PI / 2), 14, 0.15, 3.05, [[-4.6, 1.4], [0, 1.4], [4.6, 1.4]], 'brick'); arcade(k.at(x0, 0, -10, -Math.PI / 2), 14, 0.15, 3.05, 6, 'brick', { kind: 'flat', pier: 1, t: 0.24, sill: 0.9, crown: 2.5, trim: false });
    for (const z of [z0, z1 - 0.24]) B(k, x0 + 0.24, x1 - 0.24, 0.15, 3.2, z, z + 0.24, 'brick'); for (const z of [-12.3, -7.7]) B(k, x0 + 0.24, x1 - 0.24, 0.15, 3.2, z - 0.08, z + 0.08, W);
    k.box((x0 + x1) / 2 + 0.7, 3.2, -10, 6.4, 0.2, 14.4, 'concrete'); mass(k, (x0 + x1) / 2, 3.4, -10, 5, 3.2, 14, 'brick', 1, [0, 0, 6, 6], 'verandas', { dep: 0.9, trim: W, parapet: 0.7 }); for (const z of [-16.8, -10, -3.2]) k.box(x1 + 1.4, 0.15, z, 0.22, 3.05, 0.22, W);
    k.prop('campus-mask', -8.4, 0.15, -5.2, 1.2, 0.7, { a: [1] }); prop(k, 'table', -8.8, 0.15, -10, 1.571); easel(k, -7.6, 0.15, -9, 0.5, 3); easel(k, -9.6, 0.15, -14.4, 1, 6); prop(k, 'crate', -10.2, 0.15, -16, 0.2, 0.8); k.loot(-8.6, 0.15, -14.2, 1); k.loot(-9.4, 0.15, -6.4, 2); k.loot(-9.6, 0.15, -11.2, 1);
    // ---- round lecture room under a flat disc
    const rx = 9, rz = -14.2; for (const [a, b] of [[0.45, 2.7], [3.25, 6.0]]) tube(k, rx, 0.15, rz, 3, 3.24, 2.95, 'brick', { a0: a, a1: b, sides: 14 }); k.cyl(rx, 0, rz, 3.5, 0.15, 'tile'); k.cyl(rx, 3.1, rz, 3.8, 0.28, W); k.box(rx, 0.15, rz, 1.4, 0.5, 1.4, 'concrete'); k.loot(rx + 1.7, 0.15, rz - 0.6, 2); bulb(k, rx, 3.1, rz, 0.3);
    // ---- round pond with curved screens, seat round the bokul tree
    const px = -11.6, pz = 5.2; tube(k, px, 0, pz, 2.3, 2.6, 0.5, 'brick', { sides: 26 }); k.prop('tube', px, 0.05, pz, 0, 1, { a: [0, 2.3, 0.28, 0, Math.PI * 2, 20, 0], m: 'glass', tint: 0.35 }); tube(k, px, 0, pz, 4.5, 4.74, 1.9, 'brick', { a0: 2.7, a1: 4.4, sides: 10 }); tube(k, px, 0, pz, 4.5, 4.74, 1.9, W, { a0: 5.2, a1: 6.1, sides: 6 });
    tube(k, 9, 0, -3, 1.9, 2.6, 0.45, 'brick', { sides: 20 }); for (const [x, z, r] of [[8.6, 8.6, 0.3], [11, 4.8, 1.2]]) k.box(x, 0, z, 2, 0.45, 0.6, 'concrete', { rot: r });
    for (const [x, z, r, v] of [[-6.8, 13.4, 0.3, 0], [9.6, 11.6, -0.3, 1], [-15.6, 11.2, 0.6, 2]]) { k.prop('campus-mask', x, 0, z, r, 1, { a: [v] }); k.hide(x, 0, z, 0.12, 2.2, 0.12, 'bamboo'); } k.loot(9.4, 0, 1.6, 1); k.loot(-14.6, 0, 0.6, 1);
    // ---- painted street wall and gate
    for (const [a, b, v] of [[-18.4, -2.6, 0], [2.6, 14.6, 3]]) { const l = b - a, c = (a + b) / 2; k.box(c, 0, 16.4, l, 2.1, 0.24, 'plasterCream'); k.prop('campus-mural', c, 0, 16.53, 0, 1, { a: [l, 2.1, v] }); k.prop('campus-mural', c, 0, 16.27, Math.PI, 1, { a: [l, 2.1, v + 4] }); k.deco(c, 2.1, 16.4, l, 0.1, 0.36, 'brick'); }
    for (const x of [-2.3, 2.3]) k.box(x, 0, 16.4, 0.5, 3.4, 0.6, W); k.box(0, 3.4, 16.4, 6.4, 0.24, 1, W); sign(k, 'চারুকলা অনুষদ', 0, 3.64, 16.9, 4, 0.7);
  },
};

const mosque: LandmarkDef = {
  id: 'dumosque', bn: 'বিশ্ববিদ্যালয় কেন্দ্রীয় মসজিদ ও কবি নজরুলের সমাধি', en: 'University Mosque and Nazrul Mausoleum', osm: [295551829, 295551530, 949696490, 949696486, 993912498], x: -491.7, z: -92.2, rot: Math.PI / 2, area: 'kolabhaban',
  clear: [{ x: -490, z: -101, hx: 8, hz: 15, rot: 0 }],
  build(k) { // front east, local +X = north; everything here stays closed and quiet
    B(k, -6.8, 6.8, 0, 0.3, -6.4, 6.9, W); k.box(0, 0.3, -1.4, 13, 5, 10, W); arcade(k.at(0, 0, 6.4), 13, 0.3, 4.6, 5, W, { kind: 'pointed', pier: 0.7, t: 0.35, crown: 3.7, spring: 2, doors: false }); k.box(0, 4.9, 1.3, 13.4, 0.35, 10.6, W);
    for (const s of [-1, 1]) arcade(k.at(s * 6.5, 0, 4.9, (s * Math.PI) / 2), 2.7, 0.3, 4.6, 1, W, { kind: 'pointed', pier: 0.7, t: 0.3, crown: 3.7, spring: 2, doors: false }); for (let i = -2; i <= 2; i++) k.deco(i * 2.6, 0.3, 3.63, 1.5, 2.7, 0.08, i ? 'paintGreen' : 'woodDark');
    k.prop('campus-lattice', 0, 5.25, 6.4, 0, 1, { a: [13.2, 0.75, 1.3], m: W }); for (const s of [-1, 1]) k.prop('campus-face', s * 6.5, 0.6, -1.4, (s * Math.PI) / 2, 1, { a: [10, 4.4, 1, 5, 3, 0.3, 0, 1], m: W, t: W }); sign(k, '~ঢাকা বিশ্ববিদ্যালয় কেন্দ্রীয় মসজিদ', 0, 4.32, 6.42, 6.4, 0.5);
    for (const [x, z, h, r] of [[3.7, 9.6, 19, 0.95], [-9.7, 7.5, 12.5, 0.75]]) { k.cyl(x, 0, z, r * 1.5, 1, W); k.cyl(x, 1, z, r, h - 1, W); for (const y of [h * 0.62, h * 0.86]) { k.cyl(x, y, z, r * 1.65, 0.24, W, { solid: false }); tube(k, x, y + 0.24, z, r * 1.5, r * 1.6, 0.7, W, { sides: 14, solid: false }); } dome(k, x, h, z, r * 1.05, r * 2, W, { kind: 'bulb', finial: 2, solid: false }); }
    quiet(k, 0, 0.6, 15, 15);
    // the national poet's grave: brick terrace, white marble, brick wall behind; painters' graves beside it
    const g = k.at(18.3, 0, 1.3); g.box(0, 0, 0, 7.6, 0.35, 7.6, 'brickDark'); g.box(0, 0.35, -0.4, 5.8, 0.35, 5.6, 'brickDark'); g.box(0, 0.7, -0.4, 1.5, 0.45, 2.9, W, { tint: 1.08 }); g.box(0, 1.15, -0.4, 1, 0.3, 2.3, W, { tint: 1.12 }); g.box(0, 0.35, -3.5, 7.2, 2.6, 0.35, 'brickDark'); for (const s of [-1, 1]) { g.box(s * 3.5, 0.35, -2.2, 0.3, 1.5, 2.6, 'brickDark'); g.prop('campus-hedge', s * 3.4, 0.35, 1.4, Math.PI / 2, 1, { a: [3.6, 0.5, 0.5] }); }
    sign(g, '~কাজী নজরুল ইসলাম', 0, 1.9, -3.28, 3, 0.55); for (const x of [6, 8]) { k.box(18.3 + x, 0, 0, 1.6, 0.3, 3, 'brickDark'); k.box(18.3 + x, 0.3, 0, 1, 0.35, 2.3, W); } quiet(k, 20.4, 0.8, 13, 10);
    // street railing with the cemetery gate
    railing(k, 5, 26.4, 26); railing(k, 23.2, 26.4, 4.6); for (const x of [18.4, 20.6]) pier(k, x, 26.4, 2.8, 0.6, 'brick'); hedge(k, 14, 12, 7); hedge(k, 4, 17.4, 8, Math.PI / 2); k.loot(-7, 0, 16, 1); k.loot(11, 0, 20, 1);
  },
};
export const artsGroup: LandmarkDef[] = [charukala, mosque];
