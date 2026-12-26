/** Central Shaheed Minar (Hamidur Rahman and Novera Ahmed), Doyel Chattar (Azizul Jalil Pasha) and the old front of Dhaka Medical College. */
import { arcade, bulb, dome, tube, type K } from '../../structures/kit';
import type { Mat } from '../../types';
import { quiet } from '../quiet';
import type { LandmarkDef } from '../types';
import { B, face, hedge, mass, palm, pierced, prop, sign, steps } from './campus-lib';

const planter = (k: K, x: number, z: number, r = 1.1) => { tube(k, x, 0, z, r - 0.24, r, 0.6, 'brick', { sides: 14, solid: false }); k.cyl(x, 0, z, r, 0.6, 'brick', { tint: -1 }); k.prop('campus-lawn', x, 0.42, z, 0, 1, { a: [r - 0.2, 0], tint: 0.8 }); };
const minar: LandmarkDef = {
  id: 'shaheedminar', bn: 'কেন্দ্রীয় শহীদ মিনার', en: 'Central Shaheed Minar', osm: [941979151, 220874197], x: -413.2, z: 230, rot: Math.PI, area: 'shaheedminar',
  clear: [{ x: -413.2, z: 224.5, hx: 13, hz: 17, rot: 0 }],
  build(k) {
    const H = 2;
    // platform and the broad steps: nobody fights up here
    k.box(0, 0, -6, 22, H, 8, 'tile', { tint: 0.95 }); k.deco(0, H, -6, 21.6, 0.03, 7.6, 'plasterWhite', { tint: 0.95 }); steps(k, 0, -2, 22, H, 5.2, 'tile'); k.prop('campus-steplines', 0, 0, 0.6, 0, 1, { a: [22, H, 5.2, 8] });
    for (const s of [-1, 1]) B(k, s > 0 ? 11 : -11.8, s > 0 ? 11.8 : -11, 0, 1.1, -10, 3.2, 'plasterWhite');
    k.prop('campus-minar', 0, H, -6.9, 0, 1); quiet(k, 0, -4, 24, 14);
    for (const x of [-2.74, 0, 2.74]) k.hide(x, H, -6.9, 0.72, 6.8, 0.62, 'concrete'); k.hide(0, H + 6.6, -5.8, 6.2, 3.8, 2.6, 'concrete', { soft: true }); k.hide(0, H, -8.15, 8.2, 8.6, 0.2, 'wood');
    for (const s of [-1, 1]) for (const [x, z, r, w, h] of [[5.9, -6, 0.3, 1.75, 7.1], [8.4, -4.6, 0.52, 1.65, 4.9]]) { const f = k.at(s * x, H, z, -s * r); for (const e of [-1, 1]) f.hide(e * (w / 2 - 0.21), 0, 0, 0.42, h, 0.5, 'concrete'); }
    // the square, widening toward the road, with painted alponas
    k.prop('campus-fan', 0, 0, 3.2, 0, 1, { a: [22, 32, 16.5, 8] }); for (const [x, z, r] of [[0, 11, 3.6], [-9, 12.6, 2.1], [9, 12.6, 2.1]]) k.prop('campus-alpona', x, 0.03, z, 0, 1, { a: [r] });
    // around it: planters under the trees, low walls, painted boundary, a notice board
    for (const s of [-1, 1]) {
      planter(k, s * 13.4, 6.4, 1.25); planter(k, s * 16.4, 13, 1.1); hedge(k, s * 14.8, 1.4, 5, 1.2 * s); k.box(s * 11.4, 0, 8.6, 2.6, 0.5, 0.6, 'concrete', { rot: s * 0.4 });
      const w = k.at(s * 15.2, 0, -4.6, s * 0.5 * -1); w.box(0, 0, 0, 7.6, 2, 0.24, 'plasterCream'); w.prop('campus-mural', 0, 0, 0.13, 0, 1, { a: [7.6, 2, s > 0 ? 2 : 5] }); w.deco(0, 2, 0, 7.8, 0.1, 0.36, 'brick');
      k.loot(s * 16.2, 0, 5.2, 1); k.loot(s * 14, 0, -2.4, s > 0 ? 2 : 1);
    }
    B(k, -11.8, 11.8, 0, 2.7, -11.2, -10.9, 'brick'); hedge(k, 0, -12.6, 16, 0, 1.2, 0.9);
    prop(k, 'cinder', -18.4, 0, 8.6, 0.4); k.box(19, 0, 9, 2.4, 1, 0.5, 'concrete', { rot: 0.7 });
    // staff quarters behind, moved a little off the monument
    const q = k.at(-13.8, 0, -12, Math.PI + 0.7156 - Math.PI); mass(q, 0, 0, 0, 25, 6.4, 5.2, 'plasterCream', 2, [8, 8, 1, 1], 'windows', { trim: 'plasterWhite' });
  },
};

const doyel: LandmarkDef = {
  id: 'doyel', bn: 'দোয়েল চত্বর', en: 'Doyel Chattar', osm: [], x: -264.4, z: 203.6, rot: 2.6, area: 'curzon', clear: [{ x: -264.4, z: 203.6, hx: 6, hz: 6, rot: 0 }],
  build(k) {
    tube(k, 0, 0, 0, 5.15, 5.45, 0.5, 'brick', { sides: 36 }); k.prop('campus-lawn', 0, 0.02, 0, 0, 1, { a: [5.2, 0] });
    tube(k, 0, 0, 0, 2.75, 3.03, 0.9, 'plasterWhite', { sides: 28, solid: false }); k.cyl(0, 0, 0, 3.05, 0.9, 'concrete', { tint: -1 }); for (let i = 0; i < 10; i++) k.at(0, 0, 0, (i * Math.PI) / 5).prop('campus-mural', 0, 0.02, 3.07, 0, 1, { a: [1.9, 0.84, i] }); k.prop('campus-lawn', 0, 0.78, 0, 0, 1, { a: [2.8, 0], tint: 0.75 });
    k.prop('campus-doyel', 0, 0.75, 0, 0, 1.12, { a: [1.5, 1.5] }); k.cyl(0, 0.75, 0, 1.6, 1.8, 'concrete', { tint: -1 }); k.hide(0, 2.5, 0, 2.6, 3.4, 1.6, 'concrete');
    for (let i = 0; i < 4; i++) { const a = 0.6 + (i * Math.PI) / 2; hedge(k, Math.sin(a) * 4.1, Math.cos(a) * 4.1, 2.4, a, 0.7, 0.6); }
  },
};

const C: Mat = 'plasterCream';
const dmch: LandmarkDef = {
  id: 'dmch', bn: 'ঢাকা মেডিকেল কলেজ হাসপাতাল', en: 'Dhaka Medical College Hospital', osm: [1036301057], x: -356.4, z: 305, rot: 2.304, area: 'shaheedminar',
  clear: [{ x: -347, z: 296.6, hx: 37, hz: 9, rot: 2.304 }],
  build(k) {
    const wing = (x0: number, x1: number, z0: number, z1: number, n: number, bays: [number, number, number, number]) => mass(k, (x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, 9.4, z1 - z0, C, 2, bays, 'arched', { trim: 'plasterWhite', y: 0.35, parapet: 0.9 });
    // long two-storey range with projecting ends, a domed middle, an arched carriage porch
    wing(6, 32.6, -4.4, 3.6, 2, [11, 11, 0, 3]); wing(-26, -6, -4.4, 3.6, 2, [8, 8, 0, 0]); wing(23.6, 32.6, 3.6, 7.6, 2, [4, 0, 2, 2]);
    k.box(0, 0, -0.1, 12, 11.4, 10, C); face(k.at(0, 0, 4.9), 12, 11, 2, 5, 'arched', C, { trim: 'plasterWhite', y: 0.35, v: 1 }); face(k.at(0, 0, -5.1, Math.PI), 12, 11, 2, 4, 'arched', C, { trim: 'plasterWhite', y: 0.35 }); k.prop('campus-eave', 0, 11.3, 4.9, 0, 1, { a: [12.4, 0.8, 1], m: 'plasterWhite' });
    k.cyl(0, 11.4, -0.1, 4.6, 1.5, C, { tint: 1.03 }); dome(k, 0, 12.9, -0.1, 4.6, 3.2, 'plasterWhite', { ribs: 16, finial: 1, solid: false }); k.cyl(0, 12.9, -0.1, 3.4, 2.6, 'concrete', { tint: -1 });
    for (const s of [-1, 1]) for (const z of [4.5, -4.7]) { k.box(s * 5.6, 11.4, z, 1.1, 1.6, 1.1, C); dome(k, s * 5.6, 13, z, 0.6, 0.8, 'plasterWhite', { kind: 'bulb', finial: 1, solid: false }); }
    const pz = 10; for (const [x, z, r, l, n] of [[0, pz, 0, 7.6, 3], [-3.8, (pz + 4.9) / 2, -Math.PI / 2, 5.1, 2], [3.8, (pz + 4.9) / 2, Math.PI / 2, 5.1, 2]] as const) arcade(k.at(x, 0, z, r), l, 0, 4.9, n, C, { kind: 'pointed', pier: 0.72, t: 0.5, crown: 4, spring: 2.4, trim: 'plasterWhite', doors: r === 0 });
    B(k, -3.8, 3.8, 4.7, 4.95, 4.9, pz, 'concrete'); k.prop('campus-lattice', 0, 4.95, pz - 0.2, 0, 1, { a: [7.6, 0.95, 1.6], m: 'plasterWhite' }); k.deco(0, 0, 5.02, 2.2, 3.1, 0.12, 'woodDark'); sign(k, 'ঢাকা মেডিকেল কলেজ হাসপাতাল', 0, 5.1, pz + 0.05, 6, 0.8);
    // emergency hall in the south wing: the one open part
    const ex = -33.6, ew = 15, ez0 = -6, ez1 = 7.6, L: Mat = 'plasterWhite'; B(k, ex - ew / 2 - 0.2, ex + ew / 2 + 0.2, 0, 0.2, ez0 - 0.2, ez1 + 0.2, 'tile', { tint: 1.15 });
    arcade(k.at(ex, 0, ez1), ew, 0.2, 4.4, 4, C, { kind: 'pointed', pier: 1.9, t: 0.34, crown: 3.3, spring: 2.1, trim: L }); arcade(k.at(ex, 0, ez0, Math.PI), ew, 0.2, 4.4, 4, C, { kind: 'pointed', pier: 2.1, t: 0.34, sill: 0.9, crown: 3.1, spring: 2.1, trim: L });
    pierced(k.at(ex - ew / 2, 0, 0.8, -Math.PI / 2), 12.9, 0.2, 4.4, [[0, 1.6]], C, 0.3); B(k, ex + ew / 2 - 0.3, ex + ew / 2, 0.2, 4.6, ez0 + 0.34, ez1 - 0.34, C);
    B(k, ex - ew / 2, ex + ew / 2, 4.6, 9.8, ez0, ez1, C); for (const [x, z, r, l, n] of [[ex, ez1, 0, ew, 6], [ex, ez0, Math.PI, ew, 6], [ex - ew / 2, 0.8, -Math.PI / 2, 13.6, 5]] as const) face(k.at(x, 4.7, z, r), l, 5, 1, n, 'arched', C, { trim: L }); k.prop('campus-lattice', ex, 9.8, ez1 - 0.15, 0, 1, { a: [ew, 0.9, 1.9], m: L });
    pierced(k.at(ex, 0, -0.4), ew - 0.6, 0.2, 4.4, [[-3.6, 1.8], [3.6, 1.8]], L, 0.2); B(k, ex - 0.1, ex + 0.1, 0.2, 4.6, ez0 + 0.34, -0.6, L); k.box(ex, 0.2, 4.4, 4.4, 1.05, 0.6, 'wood'); sign(k, '!জরুরি বিভাগ', ex, 3.72, ez1 + 0.06, 3.6, 0.7);
    for (const [x, z] of [[-5, -3], [-3, -3.4], [3, -3], [5.4, -3.2]]) prop(k, 'bed', ex + x, 0.2, z, 0, 1, { a: [2] }); prop(k, 'rack', ex + 6.7, 0.2, 5, -Math.PI / 2, 1, { a: [1] }); for (const x of [-4.8, -3]) prop(k, 'bench', ex + x, 0.2, 3, 0, 1); prop(k, 'locker', ex - 6.8, 0.2, 5.6, Math.PI / 2);
    k.loot(ex - 1.4, 0.2, -4.6, 2); k.loot(ex + 1.4, 0.2, -2, 2); k.loot(ex + 4, 0.2, 4, 1); k.loot(ex - 5.6, 0.2, 1.2, 1); bulb(k, ex - 3.4, 4.6, 4, 0.6); bulb(k, ex + 3.4, 4.6, 4, 0.6); bulb(k, ex, 4.6, -3, 0.6);
    // palms along the drive, beds, gate piers
    for (const x of [-22, -14.4, -7.6, 7.6, 14.4]) palm(k, x, 6.6, 8.6 + (Math.abs(x) % 3) * 0.6); hedge(k, -16, 5.2, 10); hedge(k, 15.4, 5.2, 9); k.loot(-11, 0, 5, 1); k.loot(9, 0, 5.2, 1); prop(k, 'cart', 21, 0, 6, 0.2);
  },
};
export const minarGroup: LandmarkDef[] = [minar, doyel, dmch];
