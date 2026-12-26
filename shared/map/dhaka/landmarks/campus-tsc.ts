/** Raju Memorial and the Teacher Student Centre (Constantinos Doxiadis, 1961). */
import { arcade, bulb, gable, pillar, slabHole, tube, vault, wall, type K, type Look } from '../../structures/kit';
import { quiet } from '../quiet';
import type { LandmarkDef } from '../types';
import { B, flight, GREY, hedge, lawn, mass, prop, rail, sign, walkway } from './campus-lib';

const raju: LandmarkDef = {
  id: 'raju', bn: 'রাজু ভাস্কর্য', en: 'Raju Memorial Sculpture', osm: [], x: -452.6, z: -3.1, rot: Math.PI, area: 'tsc', clear: [{ x: -452.6, z: -3.1, hx: 3, hz: 3, rot: 0 }],
  build(k) {
    tube(k, 0, 0, 0, 2.35, 2.6, 0.45, 'brick', { sides: 28 });
    k.prop('campus-lawn', 0, 0.06, 0, 0, 1, { a: [2.36, 0] });
    k.prop('campus-rajubase', 0, 0, 0, 0, 1, { a: [1.98, 1.36, 1.95], t: 'সন্ত্রাস বিরোধী রাজু স্মারক ভাস্কর্য' });
    k.cyl(0, 0, 0, 1.7, 1, 'concrete', { tint: -1 }); k.cyl(0, 1, 0, 1.4, 0.95, 'concrete', { tint: -1 });
    k.prop('campus-raju', 0, 1.95, 0, 0.2, 1.42); k.cyl(0, 1.95, 0, 1.0, 2.5, 'concrete', { tint: -1 }); quiet(k, 0, 0, 6, 6);
  },
};

/** Parabola-like glazed end of the shell with a doorway. Frame on the outside face. */
function shellEnd(k: K, span: number, base: number, rise: number, dx: number) {
  k.prop('campus-shellend', 0, 0, 0, 0, 1, { a: [span, base, rise, dx, 2.3, 2.45] });
  const h = base + rise * 0.55, a = -span / 2, l = dx - 1.15, r = dx + 1.15; k.hide((a + l) / 2, 0, -0.1, l - a, h, 0.2, 'glass'); k.hide((r - a) / 2, 0, -0.1, -a - r, h, 0.2, 'glass'); k.hide(dx, 2.45, -0.1, 2.3, h - 2.45, 0.2, 'glass'); k.hide(0, h, -0.1, span * 0.62, base + rise - h, 0.2, 'glass');
  k.door(dx, 0.15, 0, 2.3, 0.2);
}

const tsc: LandmarkDef = {
  id: 'tsc', bn: 'ছাত্র-শিক্ষক কেন্দ্র (টিএসসি)', en: 'Teacher Student Centre (TSC)', osm: [655714604, 447734507, 1560050747], x: -448.2, z: 36, rot: -2.984, area: 'tsc',
  clear: [{ x: -447.4, z: 32, hx: 17, hz: 12, rot: -2.984 }, { x: -428, z: 38, hx: 13, hz: 15, rot: -2.984 }],
  build(k) {
    const L: Look = GREY, G = 3.5, F = 3.3;
    // ---- five-storey block: open ground floor on columns, one floor of rooms, closed floors above
    const x0 = -13.8, x1 = 10.2, z0 = 7.6, z1 = 14.0, zc = (z0 + z1) / 2, xc = (x0 + x1) / 2, w = x1 - x0, d = z1 - z0;
    B(k, x0 - 0.4, x1 + 0.4, 0, 0.15, z0 - 0.4, z1 + 0.3, 'tile');
    for (const x of [-7.4, -3.6, 0.2, 4]) for (const z of [z0 + 0.3, z1 - 0.3]) k.box(x, 0.15, z, 0.4, G - 0.15, 0.4, 'concrete');
    // west room: office and games, east room: bank of the workers' club
    for (const [a, b, s] of [[4.2, x1, 1], [x0, -7.6, -1]] as const) {
      const c = (a + b) / 2, l = b - a; wall(k.at(c, 0.15, z1), l, 0, G - 0.35, 'WW', L); wall(k.at(c, 0.15, z0, Math.PI), l, 0, G - 0.35, s > 0 ? 'WD' : 'DW', L);
      wall(k.at(s > 0 ? a : b, 0.15, zc, s > 0 ? -Math.PI / 2 : Math.PI / 2), d - 0.44, 0, G - 0.35, '.D.', L); B(k, s > 0 ? b - 0.22 : a, s > 0 ? b : a + 0.22, 0.15, G - 0.2, z0 + 0.22, z1 - 0.22, 'concrete');
      bulb(k, c, G - 0.2, zc);
    }
    prop(k, 'table', 7.4, 0.15, 12, 0.1); prop(k, 'locker', 9.6, 0.15, 9, -Math.PI / 2); prop(k, 'desk', -10.6, 0.15, 12.2, Math.PI); prop(k, 'rack', -13.2, 0.15, 9.2, Math.PI / 2, 1, { a: [1] }); k.loot(7.2, 0.15, 9.6, 1); k.loot(-11, 0.15, 10.4, 2);
    sign(k, '~টিএসসি', -1.7, 2.75, z1 + 0.02, 3.4, 0.62);
    // first floor slab with the stair well at the back of the lobby
    const sx = -5.6; slabHole(k, G - 0.2, 0.2, x0, x1, z0, z1, sx, sx + 4.6, z0 + 0.5, z0 + 1.95, 'concrete');
    flight(k, sx, 0.15, z0 + 1.22, 1.35, G - 0.15, 4.65, 'concrete', { rot: Math.PI / 2, rails: true });
    rail(k.at(sx + 2.3, G, z0 + 2.0), 4.6); rail(k.at(sx, G, z0 + 1.22, Math.PI / 2), 1.4);
    // first floor: corridor hall with rooms at both ends, wide windows
    arcade(k.at(xc, 0, z1), w, G, F - 0.2, 8, 'concrete', { kind: 'flat', sill: 0.9, crown: 2.45, pier: 0.7, t: 0.24, trim: false });
    for (const [a, b, n] of [[x0, -8.3, 2], [-5.9, x1, 5]]) arcade(k.at((a + b) / 2, 0, z0, Math.PI), b - a, G, F - 0.2, n, 'concrete', { kind: 'flat', sill: 0.9, crown: 2.45, pier: 0.8, t: 0.24, trim: false });
    wall(k.at(-7.1, 0, z0, Math.PI), 2.4, G, F - 0.2, 'C', L, 0.24);
    for (const [x, r] of [[x0, -Math.PI / 2], [x1, Math.PI / 2]] as const) k.at(x, 0, zc, r).box(0, G, -0.12, d - 0.48, F - 0.2, 0.24, 'concrete');
    for (const x of [-8.5, 3.4]) wall(k.at(x, 0, zc, Math.PI / 2), d - 0.48, G, F - 0.2, '.D.', L, 0.16);
    prop(k, 'table', -11, G, 12.6, 0); prop(k, 'shelf', -13.2, G, 10.4, Math.PI / 2, 1, { a: [3] }); prop(k, 'sofa', 6.2, G, 13.1, Math.PI); prop(k, 'boxes', 0.6, G, 13.1, 0.3); prop(k, 'desk', 6.4, G, 10.4, 0.05);
    k.loot(-10.8, G, 10.2, 2); k.loot(5, G, 11.8, 2); k.loot(-1, G, 13, 1); for (const x of [-10.6, -2, 6.8]) bulb(k, x, G + F - 0.2, zc + 1);
    mass(k, xc, G + F - 0.2, zc, w, 9.8, d, 'concrete', 3, [6, 6, 1, 1], 'louvres', { dep: 0.5, parapet: 0.9, v: 3 });
    prop(k, 'tank', 6, G + F + 9.6, zc, 0); k.prop('antenna', -9, G + F + 9.6, zc, 0.6);
    // ---- auditorium: concrete barrel shell with red glazed ends
    const ax = 4.6, az = -1.6, al = 19, sp = 10.4, base = 1.3, rise = 5.2; B(k, ax - al / 2 - 0.4, ax + al / 2 + 0.4, 0, 0.15, az - sp / 2 - 0.35, az + sp / 2 + 0.35, 'concrete');
    for (const s of [-1, 1]) k.box(ax, 0.15, az + s * (sp / 2 - 0.12), al, base - 0.15, 0.3, 'concrete');
    vault(k, ax, base, az, al + 0.9, sp, rise, 'concrete', { t: 0.22, sides: 16 });
    shellEnd(k.at(ax - al / 2 + 0.5, 0, az, -Math.PI / 2), sp, base, rise, 0); shellEnd(k.at(ax + al / 2 - 0.5, 0, az, Math.PI / 2), sp, base, rise, -2.9);
    B(k, 10.2, 13.4, 0.15, 1.05, az - 4.6, az + 1.2, 'wood'); flight(k, 9.0, 0.15, az - 3.6, 1.3, 0.9, 1.3, 'wood', { rot: Math.PI / 2 }); B(k, 10.2, 10.32, 1.05, 3.6, az - 4.5, az - 2.9, 'clothRed', { solid: false }); B(k, 10.2, 10.32, 3.6, 4.8, az - 3.6, az + 3.6, 'clothRed', { solid: false });
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = -1.2 + i * 2.3; k.prop('campus-seats', x, 0.15, az + s * 2.75, -Math.PI / 2, 1, { a: [3.6] }); k.hide(x, 0.15, az + s * 2.75, 0.55, 0.85, 3.6, 'wood'); }
    prop(k, 'crate', 12.6, 1.05, az - 4, 0.2, 0.9); k.loot(11.8, 1.05, az - 1.4, 2); k.loot(-2.6, 0.15, az, 1); bulb(k, 0, 5.6, az, 1.2); bulb(k, 8, 5.6, az, 1.2);
    // ---- cafeteria under a folded roof
    const cx = -10.6, cz = -15.2, cw = 12.6, cd = 8.6, H = 3; B(k, cx - cw / 2, cx + cw / 2, 0, 0.15, cz - cd / 2, cz + cd / 2, 'tile');
    for (let i = 0; i < 3; i++) gable(k, cx - 4.2 + i * 4.2, H, cz, cd - 0.1, 4.2, 1.15, 'concrete', { over: 0, rot: Math.PI / 2 });
    for (let i = 0; i <= 3; i++) { k.box(cx - 6.2 + i * 4.13, 0.15, cz + cd / 2 - 0.25, 0.26, H - 0.15, 0.26, 'concrete'); }
    for (const s of [-1, 1]) k.box(cx, H - 0.22, cz + s * (cd / 2 - 0.25), cw, 0.22, 0.3, 'concrete');
    wall(k.at(cx, 0.15, cz - cd / 2, Math.PI), cw, 0, H - 0.3, '.VD.V.', { ...L, wall: 'brick' }); B(k, cx - cw / 2, cx - cw / 2 + 0.22, 0.15, 1.1, cz - 2, cz + cd / 2 - 0.5, 'brick'); B(k, cx + cw / 2 - 0.22, cx + cw / 2, 0.15, H, cz - cd / 2 + 0.22, cz - 0.6, 'brick');
    wall(k.at(cx - 3.6, 0.15, cz - 1.4), 5.4, 0, H - 0.2, '.D.', { ...L, wall: 'plasterWhite' }, 0.16); B(k, cx - 0.98, cx - 0.82, 0.15, H, cz - cd / 2 + 0.22, cz - 1.56, 'plasterWhite'); // kitchen
    prop(k, 'counter', cx + 1.1, 0.15, cz - 2.2, 0, 1, { t: 'goods', a: [2] }); prop(k, 'stove', cx - 4.8, 0.15, cz - 3.4, 0); prop(k, 'sacks', cx - 2.2, 0.15, cz - 3.3, 0); k.loot(cx - 3.4, 0.15, cz - 2.7, 2); k.loot(cx + 3.6, 0.15, cz - 3.2, 1);
    for (const [x, z] of [[-4, 0.6], [-0.4, 0.9], [3.2, 0.5], [3.6, 2.8], [-2.2, 2.8]]) { prop(k, 'table', cx + x, 0.15, cz + z, 0.05); prop(k, 'bench', cx + x, 0.15, cz + z + 0.75, 0); } sign(k, 'টিএসসি ক্যাফেটেরিয়া', cx, H - 0.2, cz + cd / 2 + 0.06, 4, 0.6);
    // ---- covered ways round the lawn, guest house, gardens
    walkway(k.at(-7.1, 0, -1.4, Math.PI / 2), 18, 1.9, 2.84); walkway(k.at(-15.3, 0, -9.3), 17.4, 1.9, 2.84);
    lawn(k, -13.4, -0.6, 10, 14.4); lawn(k, -21.4, -4, 6, 7.6); for (const [x, z] of [[-20.2, 3.3], [-24.4, -3.2]]) hedge(k, x, z, 5.6, -0.985); hedge(k, -13.2, 5.6, 6);
    mass(k, -23.6, 0, -13.2, 12.6, 3.6, 4.4, 'brick', 1, [4, 4, 1, 1], 'windows', { trim: 'plasterWhite', parapet: 0.5 });
    for (const [x, z, r] of [[-12.5, 2.6, 0.4], [-19.5, -4.4, 1.9]]) { k.box(x, 0, z, 2.2, 0.5, 0.7, 'concrete', { rot: r }); }
    tube(k, 1.2, 0, -9.3, 0.95, 1.2, 0.5, 'concrete', { sides: 16 }); k.prop('campus-lawn', 1.2, 0.28, -9.3, 0, 1, { a: [0.98, 0], tint: 0.6 }); k.loot(-17.4, 0, 2.4, 1); k.loot(5.5, 0, 5.4, 1);
    // ---- small Greek tomb of the traders' cemetery, 1800s
    const g = k.at(-26.6, 0, -6); g.box(0, 0, 0, 3.7, 0.35, 3.7, 'plasterCream'); g.box(0, 0.35, 0, 2.3, 2.5, 2.3, 'plasterCream', { tint: 0.96 }); for (const x of [-1.4, 1.4]) for (const z of [-1.4, 1.4]) pillar(g, x, 0.35, z, 2.5, 0.17, 'plasterCream', 'tuscan'); for (const [x, z] of [[-0.5, 1.45], [0.5, 1.45], [-0.5, -1.45], [0.5, -1.45]]) pillar(g, x, 0.35, z, 2.5, 0.15, 'plasterCream', 'tuscan', { solid: false });
    g.box(0, 2.85, 0, 3.4, 0.4, 3.4, 'plasterCream'); for (const r of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) g.at(0, 3.25, 0, r).prop('gable', 0.1, 0, 0, Math.PI / 2, 1, { a: [3.3, 3.4, 0.8], m: 'plasterCream' }); g.box(0, 3.25, 0, 2.4, 0.85, 2.4, 'plasterCream'); g.deco(0, 0.35, 1.17, 0.75, 1.9, 0.06, 'woodDark');
    // ---- street front: low wall, gate, painted boundary
    for (const [x, l] of [[-7.4, 7], [3.4, 7]] as const) { k.box(x, 0, 22, l, 1.25, 0.24, 'plasterCream'); k.prop('campus-mural', x, 0, 22.13, 0, 1, { a: [l, 1.25, x > 0 ? 3 : 1] }); k.deco(x, 1.25, 22, l + 0.1, 0.08, 0.34, 'brick'); }
    prop(k, 'cart', -12.6, 0, 19.6, 1.5);
  },
};
export const tscGroup: LandmarkDef[] = [raju, tsc];
