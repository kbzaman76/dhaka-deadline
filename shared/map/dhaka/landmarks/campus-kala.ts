/** Kala Bhaban (Faculty of Arts) with Aparajeyo Bangla and the banyan seat, and the Central Library. */
import { arcade, bulb, slabHole, tube } from '../../structures/kit';
import type { Mat } from '../../types';
import { quiet } from '../quiet';
import type { LandmarkDef } from '../types';
import { B, face, flight, hedge, mass, pierced, prop, rail, sign, steps } from './campus-lib';

const W: Mat = 'plasterWhite';
const kala: LandmarkDef = {
  id: 'kalabhaban', bn: 'কলা ভবন', en: 'Kala Bhaban (Faculty of Arts)', osm: [22582525], x: -569.8, z: -73.2, rot: 0, area: 'kolabhaban',
  clear: [{ x: -569.8, z: -73.2, hx: 29, hz: 13.4, rot: 0 }, { x: -581.6, z: -52.6, hx: 3, hz: 2.6, rot: 0 }],
  build(k) {
    const P = 0.3, Y1 = 3.7, Y2 = 7.1, h = 3.2;
    B(k, -24.3, 24.3, 0, P, 3.7, 12.4, 'concrete'); B(k, -5.4, 5.4, 0, P, 12.4, 13.7, 'concrete'); B(k, -2.2, 2.2, 0, P, -12.3, 3.7, 'concrete');
    // two open storeys of classrooms along a corridor that looks into the courts
    for (const [y, up] of [[P, 0], [Y1, 1]] as const) {
      for (const s of [-1, 1]) {
        const X = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]), side = (s * Math.PI) / 2;
        arcade(k.at(s * 14.5, 0, 12), 19, y, h, 6, W, { kind: 'flat', pier: 1.1, t: 0.26, sill: 0.9, crown: 2.5, trim: false });
        pierced(k.at(s * 14, 0, 6.6, Math.PI), 20, y, h, [[-6.6 * s, 1.4, 2.4], [0.2 * s, 1.4, 2.4], [6.8 * s, 1.4, 2.4]].sort((a, b) => a[0] - b[0]) as [number, number, number][], W, 0.18, 'concrete');
        arcade(k.at(s * 14, 0, 4, Math.PI), 20, y, h, 5, W, { kind: 'flat', pier: 0.5, t: 0.3, crown: 2.7, trim: false, doors: false }); if (up) for (const [a, b] of s > 0 ? [[4, 20.3], [21.9, 24]] : [[-24, -4]]) rail(k.at((a + b) / 2, y, 3.86), b - a, 'metal');
        for (const x of [10.6, 17.3]) { const [a, b] = X(x - 0.08, x + 0.08); B(k, a, b, y, y + h, 6.78, 11.74, W); }
        { const [a, b] = X(4, 4.2); B(k, a, b, y, y + h, 6.78, 12, W); } { const [a, b] = X(23.76, 24); B(k, a, b, y, y + h, 6.6, 11.74, W); if (up) B(k, a, b, y, y + h, 4, 6.6, W); else pierced(k.at(s * 24, 0, 5.3, side), 2.6, y, h, [[0, 1.4, 2.4]], W, 0.24, 'concrete'); }
        // benches, desks, notice boards
        for (const [x, n] of [[7.4, 3], [14, 3], [20.6, up ? 2 : 0]]) for (let i = 0; i < n; i++) { k.prop('campus-bench', s * x, y, 7.9 + i * 1.3, 0, 1, { a: [3.4] }); k.hide(s * x, y, 7.95 + i * 1.3, 3.4, 0.74, 0.44, 'wood'); }
        if (!up) { prop(k, 'desk', s * 20.8, y, 9.6, side); prop(k, 'rack', s * 22.9, y, 11, -side, 1, { a: [1] }); } else prop(k, 'boxes', s * 12, y, 11.2, 0.3);
        bulb(k, s * 14, y + h, 9.4, 0.4); bulb(k, s * 14, y + h, 5.2, 0.4); k.loot(s * (up ? 16.4 : 22), y, up ? 10.9 : 8.2, up ? 2 : 1); k.loot(s * 8.6, y, 11.2, 1);
        if (!up) { const [a, b] = X(4, 24.2); B(k, a, b, Y1 - 0.2, Y1, 3.8, 12, 'concrete'); }
      }
    }
    // second way up: open stair in the east court, landing at the far end of the corridor
    flight(k, 15.2, 0, 2.9, 1.4, Y1, 5, 'concrete', { rot: Math.PI / 2, rails: true }); B(k, 20.2, 22, Y1 - 0.2, Y1, 2.2, 3.8, 'concrete'); k.box(21.8, 0, 2.36, 0.24, Y1 - 0.2, 0.24, 'concrete'); rail(k.at(21.1, Y1, 2.26), 1.8, 'metal'); rail(k.at(21.94, Y1, 3.05, Math.PI / 2), 1.6, 'metal');
    // hall with the stair to the first floor
    slabHole(k, Y1 - 0.2, 0.2, -4, 4, 3.8, 13.4, -3.95, -2.55, 6.1, 9.3, 'concrete'); flight(k, -3.25, P, 10.9, 1.35, Y1 - P, 4.8, 'concrete', { rot: Math.PI, rails: true }); rail(k.at(-2.5, Y1, 7.7, Math.PI / 2), 3.2); rail(k.at(-3.25, Y1, 9.34), 1.4);
    pierced(k.at(0, 0, 4, Math.PI), 8, P, h, [[0, 2.2, 2.6]], W, 0.24, 'concrete'); arcade(k.at(0, 0, 4, Math.PI), 8, Y1, h, 2, W, { kind: 'flat', pier: 0.8, t: 0.24, sill: 0.9, crown: 2.5, trim: false }); prop(k, 'desk', 2.4, P, 8.6, -Math.PI / 2); sign(k, '~নোটিশ বোর্ড', 3.94, P + 1.2, 9.6, 1.6, 0.9, -Math.PI / 2); k.loot(1.2, Y1, 6.2, 1); bulb(k, 0.6, P + h, 8, 0.4); bulb(k, 0.6, Y1 + h, 8, 0.4);
    // frontispiece: dark arched door, long slits, relief
    arcade(k.at(0, 0, 13.4), 10, P, h, 1, W, { kind: 'segment', pier: 6.2, t: 1.4, crown: 2.8, spring: 2.2, trim: false }); k.box(0, Y1, 13.05, 10, 14.8, 0.7, W); for (const s of [-1, 1]) B(k, s > 0 ? 4.4 : -5, s > 0 ? 5 : -4.4, Y1, Y2, 12, 12.7, W); k.prop('campus-relief', 0, Y1 + 1, 13.4, 0, 1, { a: [7.4, 12.6] }); steps(k, 0, 13.7, 7, P, 0.8, 'concrete');
    B(k, -3.2, 3.2, 2.95, 3.15, 13.4, 14.5, 'concrete', { solid: false }); sign(k, 'কলাভবন', 0, 3.16, 14.4, 3.2, 0.75);
    // closed storeys above, end blocks, back range with a passage
    mass(k, 0, Y2 - 0.2, 8, 48.4, 10.2, 8.2, W, 3, [46, 46, 1, 1], 'fins', { dep: 0.62, parapet: 0.8 });
    for (const s of [-1, 1]) { mass(k, s * 26.2, 0, -4.2, 4.2, 13.7, 15.6, W, 4, [5, 5, s < 0 ? 14 : 0, s > 0 ? 14 : 0], 'fins', { dep: 0.4 }); mass(k, s * 13.1, 0, -9, 21.8, 13.7, 6, W, 4, [20, 20, 0, 0], 'fins', { dep: 0.4 }); }
    k.box(0, 3.1, -9, 4.4, 10.6, 6, W); face(k.at(0, 3.1, -12, Math.PI), 4.4, 10.6, 3, 4, 'fins', W, { dep: 0.4 }); k.box(0, 2.95, -1.1, 3, 0.16, 10, 'concrete'); for (const x of [-1.35, 1.35]) for (const z of [-4.4, 2.4]) k.box(x, P, z, 0.14, 2.65, 0.14, 'metal'); k.door(0, P, -12, 4, 0.3);
    prop(k, 'tank', -12, Y2 + 10, 8, 0.3); prop(k, 'tank', 14, Y2 + 10, 7, 1); prop(k, 'cinder', 12.4, 0, -3.6, 0.2); k.box(-13, 0, -2, 2.4, 0.5, 0.7, 'concrete'); k.box(9, 0, 0.6, 2.4, 0.5, 0.7, 'concrete', { rot: 1.3 }); k.loot(-15.4, 0, -1, 2); k.loot(14.6, 0, -4.2, 1); hedge(k, -13.4, 1.4, 7, 0, 0.8);
    // Aparajeyo Bangla on its ribbed plinth
    const a = k.at(-11.8, 0, 20.6, 0.35); a.cyl(0, 0, 0, 3.4, 0.12, 'brick'); a.prop('campus-ribbase', 0, 0.1, 0, 0, 1, { a: [4.6, 3.6, 1.15] }); a.hide(0, 0, 0, 3.6, 1.25, 2.6, 'concrete'); a.prop('campus-aparajeyo', 0, 1.25, -0.05, 0, 1.95); a.hide(0, 1.25, 0, 2.8, 3.3, 0.9, 'concrete'); a.deco(0, 0.35, 1.72, 1.7, 0.42, 0.06, 'signage', { text: '~অপরাজেয় বাংলা' }); quiet(a, 0, 0, 7, 7);
    // banyan seat (the tree itself is planted with the city's trees)
    tube(k, -18.2, 0, 29.2, 1.7, 2.6, 0.5, 'brick', { sides: 18 }); k.loot(-15.2, 0, 27, 1);
    for (const [x, z, r] of [[18, 22, 0.5], [22, 30, -0.2], [-25.6, 24, 1.4]]) k.box(x, 0, z, 2.2, 0.48, 0.6, 'concrete', { rot: r });
  },
};

const library: LandmarkDef = {
  id: 'dulibrary', bn: 'কেন্দ্রীয় গ্রন্থাগার', en: 'Central Library', osm: [295394032, 1152628065], x: -485.2, z: -55.4, rot: -Math.PI / 2, area: 'kolabhaban',
  build(k) { // front to the west; local +X = south
    mass(k, 0, 0, 0, 30.4, 10.6, 7.8, 'concrete', 3, [15, 15, 2, 2], 'grid', { dep: 0.55, y: 0.4 }); mass(k, -11.3, 0, -7.2, 8.2, 7.4, 6.8, 'concrete', 2, [0, 4, 3, 3], 'grid', { dep: 0.4 });
    k.box(-2, 0, 4.4, 5.2, 3.3, 1.6, 'concrete'); k.deco(-2, 0.05, 5.22, 3, 2.5, 0.08, 'wood'); k.box(-2, 2.9, 5.6, 6.4, 0.2, 2.6, 'concrete'); for (const s of [-1, 1]) k.box(-2 + s * 2.9, 0, 6.6, 0.22, 2.9, 0.22, 'concrete'); sign(k, 'ঢাকা বিশ্ববিদ্যালয় গ্রন্থাগার', -2, 3.12, 6.86, 5, 0.6);
    // the older wing by Muzharul Islam: white columns round a deep flat roof, brick screen behind
    const m = k.at(16.4, 0, -14.6); m.box(0, 0, 0, 5.8, 6.4, 17.4, 'brick'); m.box(0, 6.4, 0, 8.6, 0.5, 20, W); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) m.box(s * 3.9, 0, -9 + i * 3.6, 0.3, 6.4, 0.3, W); for (const s of [-1, 1]) m.prop('campus-jaali', s * 3, 0.6, 0, Math.PI / 2, 1, { a: [15, 4.6], m: 'brick' });
    mass(k, 17.6, 0, -2.4, 4.6, 6.8, 9.6, 'brick', 2, [2, 2, 4, 4], 'windows', { trim: W }); hedge(k, 8.8, 5.6, 9); k.loot(-6.6, 0, 5.6, 1);
  },
};
export const kalaGroup: LandmarkDef[] = [kala, library];
