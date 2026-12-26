/** Residential halls: Salimullah Muslim Hall and Fazlul Huq Hall (open), Shahidullah, Jagannath and Rokeya (outside only), Nilkhet's book stalls. */
import { arcade, bulb, chhatri, dome, slabHole, type K } from '../../structures/kit';
import type { Mat } from '../../types';
import { quiet } from '../quiet';
import type { LandmarkDef } from '../types';
import { B, flight, hedge, lattice, mass, palm, pierced, prop, rail, sign, steps } from './campus-lib';

const W: Mat = 'plasterWhite', C: Mat = 'plasterCream', R: Mat = 'brickDark', PI = Math.PI;
type Hole = [number, number, number?];
/** Doorways given as x of the building, for a wall that looks north (rot = PI) with its middle at cx. */
const back = (cx: number, xs: number[], w: number, h = 2.5): Hole[] => xs.map((x): Hole => [cx - x, w, h]).sort((a, b) => a[0] - b[0]);

const sm: LandmarkDef = {
  id: 'smhall', bn: 'সলিমুল্লাহ মুসলিম হল', en: 'Salimullah Muslim Hall', osm: [14551135, 1086441428], x: -655, z: 143.3, rot: 0, area: 'kolabhaban',
  clear: [{ x: -655, z: 169.4, hx: 30, hz: 5, rot: 0 }, { x: -655, z: 147, hx: 4, hz: 20, rot: 0 }, { x: -649, z: 129.4, hx: 6, hz: 2.4, rot: 0 }, { x: -656, z: 183, hx: 6, hz: 9, rot: 0 }],
  build(k) { // front south
    const P = 0.45, Y1 = 4.45, Y2 = 8.45, H = 3.8;
    B(k, -29, 29, 0, P, 21.8, 29.2, 'concrete'); B(k, -6, 6, 0, P, 29.2, 30.3, 'concrete'); steps(k, 0, 30.3, 8, P, 1.1, 'concrete'); B(k, -2.3, 2.3, 0, P, -15, 21.8, 'tile');
    for (const [y, up] of [[P, 0], [Y1, 1]] as const) for (const s of [-1, 1]) {
      arcade(k.at(s * 18.8, 0, 29), 20.4, y, H, 5, C, { kind: 'pointed', pier: 1.9, t: 0.34, sill: 0.9, crown: 3, trim: W });
      pierced(k.at(s * 17.5, 0, 24.6, PI), 23, y, H, back(s * 17.5, [s * 10.6, s * 18.8, s * 25.6], 1.5), C, 0.24, false);
      arcade(k.at(s * 14, 0, 22, PI), 24, y, H, 8, C, { kind: 'pointed', pier: 0.8, t: 0.3, sill: up ? 0.9 : 0, crown: 3.2, trim: W, doors: false });
      for (const x of [15.4, 22.2]) B(k, s * x - 0.08, s * x + 0.08, y, y + H, 24.84, 28.66, W);
      const e = k.at(s * 29, 0, 25.5, (s * PI) / 2); pierced(e, 7, y, H, up ? [] : [[2.2 * s, 1.4, 2.6]], C, 0.34, false);
      // rooms: a bed, a desk and a locker or two in each
      prop(k, 'bed', s * 13.9, y, 26.9, 0.05); prop(k, 'desk', s * 18.6, y, 28.1, PI); prop(k, up ? 'locker' : 'bed', s * 21.5, y, 26.4, up ? (-s * PI) / 2 : 0); if (!up) prop(k, 'table', s * 25.6, y, 27.4, 0); else prop(k, 'bed', s * 27.6, y, 26.6, 0);
      k.loot(s * 11.6, y, 27.6, up ? 2 : 1); k.loot(s * 27.4, y, 28, up ? 1 : 2); if (up) k.loot(s * 19.6, y, 26.6, 1);
    }
    // gate pavilion: three pointed arches between two square towers, stair on the east side
    arcade(k.at(0, 0, 30), 12, P, H + 0.2, 3, C, { kind: 'pointed', pier: 1, t: 0.6, crown: 3.4, trim: W, doors: false }); for (const x of [-4, 0]) k.door(x, P, 30, 2.8, 0.6); arcade(k.at(0, 0, 30), 12, Y1, H + 0.2, 3, C, { kind: 'pointed', pier: 1.3, t: 0.4, sill: 0.9, crown: 3.2, trim: W });
    for (const [y, h] of [[P, H], [Y1, H]]) { pierced(k.at(-6, 0, 26.6, -PI / 2), 5.6, y, h, [[-0.4, 1.6, 2.6]], C, 0.24, false); B(k, 5.76, 6, y, y + h, 23.8, 29.4, C); }
    for (const s of [-1, 1]) { k.box(s * 7.3, 0, 28.9, 2.6, 12.4, 2.6, C); k.box(s * 7.3, 8.6, 28.9, 2.9, 0.3, 2.9, W); k.box(s * 7.3, 12.4, 28.9, 3, 0.35, 3, W); dome(k, s * 7.3, 12.75, 28.9, 1.35, 2.1, W, { kind: 'onion', finial: 1, solid: false }); }
    slabHole(k, Y1 - 0.2, 0.2, -6, 6, 22, 30, 4, 5.5, 25, 28.7, 'concrete'); flight(k, 4.75, P, 23.3, 1.4, Y1 - P, 5.4, 'concrete', { rails: true }); rail(k.at(3.94, Y1, 26.85, PI / 2), 3.7); rail(k.at(4.75, Y1, 24.96), 1.5);
    for (const s of [-1, 1]) B(k, s > 0 ? 6 : -29, s > 0 ? 29 : -6, Y1 - 0.2, Y1, 22, 29, 'concrete'); B(k, -29.2, 29.2, Y2 - 0.2, Y2, 21.8, 29.2, W); B(k, -6, 6, Y2 - 0.2, Y2, 29.2, 30.2, W); B(k, -6, 6, Y2, Y2 + 1.7, 29.5, 30, C); for (const s of [-1, 1]) { B(k, s > 0 ? 8.6 : -29, s > 0 ? 29 : -8.6, Y2, Y2 + 0.9, 28.8, 29, C); k.prop('campus-eave', s * 18.8, Y2 - 0.1, 29, 0, 1, { a: [20.4, 0.9, 1], m: W }); } B(k, -29, 29, Y2, Y2 + 0.9, 22, 22.2, C); k.prop('campus-eave', 0, Y2 - 0.1, 22, PI, 1, { a: [52, 0.8, 1.2], m: W });
    sign(k, 'সলিমুল্লাহ মুসলিম হল', 0, Y2 + 0.35, 30.06, 7.4, 1); prop(k, 'desk', -4.9, P, 27.6, PI / 2); bulb(k, 0, Y1 - 0.2, 26, 0.6); bulb(k, 0, Y2 - 0.2, 26, 0.6); k.loot(-4.6, P, 25, 1); k.loot(-3.6, Y1, 28.4, 3);
    // arched walk between the two courts with a terrace on top, stair down at its far end
    for (const s of [-1, 1]) arcade(k.at(s * 2.2, 0, 3.4, (s * PI) / 2), 36.8, P, Y1 - P - 0.2, 10, C, { kind: 'pointed', pier: 0.8, t: 0.3, crown: 3.1, trim: W, doors: false }); B(k, -2.3, 2.3, Y1 - 0.2, Y1, -15, 22, 'concrete');
    lattice(k, -2.15, Y1, 3.5, 37, PI / 2); lattice(k, 2.15, Y1, 4.4, 35.2, PI / 2); flight(k, 8.3, 0, -14.2, 1.4, Y1, 6, 'concrete', { rot: -PI / 2, rails: true }); k.loot(-1.2, Y1, -13.6, 2); k.loot(0, P, -13, 1); k.box(-1.2, Y1, 4, 1.4, 0.45, 0.6, 'wood');
    // closed ranges: sides with a passage through, dining hall under the big dome behind
    for (const s of [-1, 1]) { for (const [a, b] of [[-15, 2], [5, 22]]) mass(k, s * 27.7, 0, (a + b) / 2, 3.4, Y2, b - a, C, 2, [0, 0, 5, 5], 'arched', { trim: W, y: 0.45, parapet: 0.9 }); B(k, s * 27.7 - 1.7, s * 27.7 + 1.7, 3.3, Y2 + 0.9, 2, 5, C); mass(k, s * 18.9, 0, -20.6, 21.2, Y2, 11.2, C, 2, [7, 7, s < 0 ? 4 : 0, s > 0 ? 4 : 0], 'arched', { trim: W, y: 0.45, parapet: 0.9 }); }
    mass(k, 0, 0, -23, 16.6, 10, 16, C, 2, [0, 5, 0, 0], 'arched', { trim: W, y: 0.45, parapet: 1 }); B(k, -5, 5, 10, 11.4, -28, -18, C); dome(k, 0, 11.4, -23, 4.4, 4.6, W, { ribs: 12, finial: 1, solid: false }); k.cyl(0, 11.4, -23, 3.6, 3, 'concrete', { tint: -1 });
    for (const x of [-27.6, 27.6]) for (const z of [-24.6, 23.6]) { k.box(x, Y2, z, 3, 2.2, 3, C); dome(k, x, Y2 + 2.2, z, 1.35, 1.9, W, { kind: 'onion', finial: 1, solid: false }); }
    // later block beside the lawn, kept lower than it is and moved a little east so the gate stays in view
    mass(k, 19.4, 0, 38.4, 13, 6.6, 7, R, 2, [6, 6, 2, 0], 'windows', { trim: W });
    // garden courts
    for (const s of [-1, 1]) { hedge(k, s * 13.6, 11, 8); hedge(k, s * 13.6, -3, 8); k.box(s * 20, 0, 4, 0.6, 0.45, 2.4, 'concrete'); k.cyl(s * 13.6, 0, 4, 1.3, 0.7, 'brick'); k.loot(s * 13.6, 0, 7.6, 1); k.loot(s * 22.6, 0, -11, s > 0 ? 2 : 1); }
  },
};

const fh: LandmarkDef = {
  id: 'fhhall', bn: 'ফজলুল হক মুসলিম হল', en: 'Fazlul Huq Muslim Hall', osm: [16667639], x: -134.6, z: 280, rot: 0, area: 'curzon', clear: [{ x: -134.6, z: 281, hx: 15.6, hz: 16.4, rot: 0 }],
  build(k) { // front south, court behind, rooms along verandas on two floors, flat roof above
    const P = 0.45, Y1 = 3.95, Y2 = 7.45, H = 3.3;
    B(k, -14.7, 14.7, 0, P, 6.9, 15.2, 'concrete'); steps(k, 0, 15.2, 4.4, P, 1, 'concrete');
    for (const [y, up] of [[P, 0], [Y1, 1]] as const) {
      for (const s of [-1, 1]) {
        arcade(k.at(s * 8.4, 0, 15), 12.2, y, H, 6, R, { kind: 'segment', pier: 0.9, t: 0.26, sill: 0.9, crown: 2.6, trim: W }); pierced(k.at(s * 8.4, 0, 9.4, PI), 12.2, y, H, back(s * 8.4, [s * 4.3, s * 8.5, s * 12.5], 1.3, 2.4), R, 0.2, false);
        for (const x of [6.4, 10.5]) B(k, s * x - 0.07, s * x + 0.07, y, y + H, 9.6, 14.74, W); pierced(k.at(s * 14.5, 0, 11, (s * PI) / 2), 8, y, H, up ? [] : [[2.7 * s, 1.4, 2.5]], R, 0.26, false);
        B(k, s * 2.3 - 0.1, s * 2.3 + 0.1, y, y + H, 9.6, 14.74, W);
        prop(k, 'bed', s * 5.7, y, 13.5, 0); prop(k, 'bed', s * 9.8, y, 13.5, 0); prop(k, 'desk', s * 8, y, 14.1, PI); prop(k, 'locker', s * 14, y, 13.2, (-s * PI) / 2); if (up) prop(k, 'bed', s * 11.4, y, 13.5, 0); k.loot(s * 4, y, 13.8, up ? 2 : 1); k.loot(s * 12.6, y, 13.8, up ? 1 : 2);
      }
      arcade(k.at(0, 0, 7, PI), 29, y, H, 9, R, { kind: 'segment', pier: 0.8, t: 0.26, crown: 2.8, trim: W, doors: false }); bulb(k, 0, y + H, 8.2, 0.3);
      if (up) { rail(k.at(-8.85, y, 6.86), 11.3, 'metal'); rail(k.at(8.85, y, 6.86), 11.3, 'metal'); arcade(k.at(0, 0, 15.2), 4.6, y, H, 1, R, { kind: 'cusped', pier: 1.5, t: 0.4, sill: 0.9, crown: 2.8, trim: W }); } else arcade(k.at(0, 0, 15.2), 4.6, y, H, 1, W, { kind: 'cusped', pier: 1.3, t: 0.6, crown: 2.9 });
    }
    k.loot(0, Y1, 13.6, 2); B(k, -14.6, 14.6, Y1 - 0.2, Y1, 6.8, 15.1, 'concrete'); B(k, -14.6, 14.6, Y2 - 0.2, Y2, 6.8, 15.1, 'concrete'); k.prop('campus-eave', 0, Y1 - 0.15, 15.05, 0, 1, { a: [29.2, 0.6, 1], m: W }); k.prop('campus-eave', 0, Y2 - 0.1, 15.05, 0, 1, { a: [29.2, 0.7, 1], m: W });
    // stair tower in the court: up to the first floor one way, on to the roof the other
    flight(k, -7.8, 0, 6.05, 1.4, Y1, 5, 'concrete', { rot: PI / 2, rails: true }); B(k, -2.8, 3.2, Y1 - 0.2, Y1, 5.2, 6.8, 'concrete'); rail(k.at(0.2, Y1, 5.26), 6, 'metal'); flight(k, 3.2, Y1, 6.05, 1.4, Y2 - Y1, 4.7, 'concrete', { rot: PI / 2, rails: true, hang: true }); B(k, 7.9, 9.1, Y2 - 0.2, Y2, 5.2, 6.8, 'concrete'); rail(k.at(8.5, Y2, 5.26), 1.2, 'metal'); for (const x of [-2.5, 2.9, 8.8]) k.box(x, 0, 5.4, 0.24, (x > 5 ? Y2 : Y1) - 0.2, 0.24, 'concrete');
    // roof: parapet, water tanks, washing lines
    B(k, -14.6, 14.6, Y2, Y2 + 0.95, 14.9, 15.1, R); for (const s of [-1, 1]) B(k, s > 0 ? 14.4 : -14.6, s > 0 ? 14.6 : -14.4, Y2, Y2 + 0.95, 6.8, 14.9, R); B(k, -14.4, 7.8, Y2, Y2 + 0.95, 6.8, 7, R); B(k, 9.2, 14.4, Y2, Y2 + 0.95, 6.8, 7, R); prop(k, 'tank', -10.4, Y2, 13.4, 0.2); prop(k, 'tank', 5, Y2, 13.2, 0.9); k.box(-3, Y2, 10.6, 3, 1.1, 0.4, R); k.loot(-12.6, Y2, 9, 3); k.loot(11.8, Y2, 13, 1);
    // gate turrets with domed kiosks
    for (const s of [-1, 1]) { k.prop('campus-shaft', s * 2.9, 0, 15.5, 0, 1, { a: [0.72, 8.8, 3.8, 7.3], m: R }); k.hide(s * 2.9, 0, 15.5, 1.4, 8.8, 1.4, R); chhatri(k, s * 2.9, 8.8, 15.5, 1.7, 1.9, W, { sides: 8, solid: false }); } B(k, -2.2, 2.2, Y2 + 0.9, Y2 + 1.9, 15, 15.3, R); sign(k, 'ফজলুল হক মুসলিম হল', 0, Y2 + 0.35, 15.36, 4.2, 0.7);
    // closed ranges round the court, a passage out to the north
    for (const s of [-1, 1]) { mass(k, s * 11.8, 0, -1.1, 5.4, Y2, 16.2, R, 2, [0, 0, 6, 6], 'arched', { trim: W, y: 0.3 }); mass(k, s * 8, 0, -11.9, 13, Y2, 5.4, R, 2, [5, 5, 0, 0], 'arched', { trim: W, y: 0.3 }); } B(k, -1.5, 1.5, 3.2, Y2 + 0.8, -14.6, -9.2, R);
    hedge(k, -5.4, -3, 4.4); hedge(k, 5.4, -3, 4.4); k.cyl(0, 0, -2.6, 1.2, 0.7, 'brick'); k.box(-5, 0, 1.4, 2.2, 0.45, 0.6, 'concrete'); k.loot(6.6, 0, 0.4, 1); k.loot(-6.8, 0, -7, 2);
  },
};

const shahid: LandmarkDef = {
  id: 'shahidullah', bn: 'ড. মুহম্মদ শহীদুল্লাহ্ হল', en: 'Dr. Muhammad Shahidullah Hall', osm: [12791249], x: -210, z: 299.6, rot: 0, area: 'curzon', clear: [{ x: -210, z: 304, hx: 15, hz: 8, rot: 0 }, { x: -210, z: 290, hx: 15, hz: 3.4, rot: 0 }],
  build(k) { // closed; the court stays open on both sides of the gate
    const o = { trim: W, y: 0.4, parapet: 0.9 }; for (const s of [-1, 1]) { mass(k, s * 8.9, 0, 9.6, 12.4, 11, 6, R, 3, [6, 6, s < 0 ? 2 : 0, s > 0 ? 2 : 0], 'arched', o); mass(k, s * 12.8, 0, -3.3, 4.6, 11, 13.8, R, 3, [0, 0, 6, 6], 'arched', o); }
    arcade(k.at(0, 0, 13.4), 5.4, 0, 6.2, 1, R, { kind: 'cusped', pier: 1.8, t: 0.8, crown: 4.9, spring: 2.7, trim: W, doors: false }); B(k, -2.7, 2.7, 6.2, 11.9, 6.6, 13.4, R); k.prop('campus-face', 0, 6.2, 13.4, 0, 1, { a: [3.4, 4.8, 1, 2, 3, 0.3, 0, 0], m: R, t: W }); sign(k, 'শহীদুল্লাহ্ হল', 0, 5.45, 13.46, 3.6, 0.6);
    for (const s of [-1, 1]) { k.prop('campus-shaft', s * 3.4, 0, 13.6, 0, 1, { a: [1.05, 13, 4.4, 8, 11.4], m: R }); k.hide(s * 3.4, 0, 13.6, 2, 13, 2, R); chhatri(k, s * 3.4, 13, 13.6, 2.4, 2.2, W, { sides: 8, solid: false }); }
    palm(k, -6.6, 15.2, 9.4); palm(k, 6.6, 15.2, 8.8); k.cyl(0, 0, -1.6, 1.4, 0.6, 'brick'); hedge(k, -5, 3.4, 4); hedge(k, 5, 3.4, 4); k.loot(-8.4, 0, -4, 1); k.loot(8, 0, 2, 2);
  },
};

const jagannath: LandmarkDef = {
  id: 'jagannath', bn: 'জগন্নাথ হল', en: 'Jagannath Hall', osm: [296838607, 296837996], x: -541.4, z: 121.2, rot: PI / 2, area: 'kolabhaban', clear: [{ x: -541, z: 121, hx: 5, hz: 14, rot: 0 }, { x: -519, z: 148, hx: 5, hz: 10, rot: 0 }],
  build(k) { // the old hall looks east over the drive; pink walls, white trims; local +X = north
    const M: Mat = 'plasterPink', o = { trim: W, y: 0.4, parapet: 0.9 }; mass(k, 0, 0, -0.8, 24, 11, 5, M, 3, [11, 11, 2, 2], 'verandas', o); for (const s of [-1, 1]) mass(k, s * 10.2, 0, 3.8, 3.8, 11, 4.4, M, 3, [2, 0, 2, 2], 'windows', o);
    arcade(k.at(0, 0, 4.4), 7.2, 0, 4.6, 3, W, { kind: 'round', pier: 0.6, t: 0.4, crown: 3.7, doors: false }); B(k, -3.8, 3.8, 4.6, 5, 1.7, 4.6, W); B(k, -3, 3, 11, 13, 1.2, 1.7, M); sign(k, 'জগন্নাথ হল', 0, 11.4, 1.76, 4.6, 1); hedge(k, -6, 4.8, 4); hedge(k, 6, 4.8, 4); k.loot(6.2, 0, 3.2, 1);
    // hall temple across the drive: closed, nobody posted here
    const t = k.at(-27, 0, 22.4, PI); B(t, -8.4, 8.4, 0, 0.5, -3.8, 3.8, 'tile'); mass(t, 2.6, 0.5, 0, 10.6, 4.2, 5.8, M, 1, [5, 5, 0, 2], 'arched', { trim: W, parapet: 0.6 }); t.box(-5.2, 0.5, 0, 5.2, 4.8, 6, M); [[4.4, 2], [3.9, 1.8], [3.2, 1.6], [2.4, 1.3], [1.5, 0.9]].reduce((y, [w, h], i) => { t.box(-5.2, y, 0, w, h, w, i % 2 ? W : M); t.deco(-5.2, y + h * 0.4, 0, w + 0.24, 0.16, w + 0.24, W); return y + h; }, 5.3); dome(t, -5.2, 12.9, 0, 0.55, 0.7, W, { kind: 'bulb', finial: 1, solid: false }); quiet(t, 0, 0, 19, 10);
    const v = k.at(-41.2, 0, 15.2, -PI); v.box(0, 0, 0, 2.4, 1.3, 2.4, W); v.prop('campus-swami', 0, 1.3, 0, 0, 1.4); v.hide(0, 1.3, 0, 0.9, 2.7, 0.8, 'metal'); quiet(v, 0, 0, 5, 5);
  },
};

const rokeya: LandmarkDef = {
  id: 'rokeyahall', bn: 'রোকেয়া হল', en: 'Rokeya Hall gate', osm: [], x: -508.8, z: -5.2, rot: 2.69, area: 'tsc', clear: [{ x: -506.6, z: -9.6, hx: 9, hz: 2.4, rot: 2.69 }],
  build(k) { // big white arch with a brick band, small arches beside it; closed iron leaves
    arcade(k.at(0, 0, 0.5), 7.4, 0, 5.2, 1, W, { kind: 'segment', pier: 1.2, t: 1, crown: 4.4, spring: 3, trim: 'brick', doors: false }); k.box(0, 5.2, 0, 7.8, 1.3, 1.2, 'brick'); k.box(0, 6.5, 0, 8.2, 0.3, 1.5, W); sign(k, 'রোকেয়া হল', 0, 5.32, 0.64, 5, 1); for (const s of [-1, 1]) { arcade(k.at(s * 5.2, 0, 0.4), 3, 0, 3.5, 1, W, { kind: 'round', pier: 1.2, t: 0.8, crown: 2.7, doors: false }); k.box(s * 5.2, 3.5, 0, 3.2, 0.4, 1, 'brick'); k.box(s * 10, 0, 0, 6.6, 2.3, 0.26, 'plasterPink'); k.deco(s * 10, 2.3, 0, 6.7, 0.12, 0.4, W); }
    k.box(0, 0, -0.1, 6.2, 2.9, 0.1, 'paintGreen'); k.loot(9.4, 0, 1.4, 1);
  },
};

const nilkhet: LandmarkDef = {
  id: 'nilkhetbooks', bn: 'নীলক্ষেত বইয়ের দোকান', en: 'Nilkhet book stalls', osm: [], x: -606.6, z: -21.6, rot: PI - 0.08, area: 'kolabhaban', clear: [{ x: -606.6, z: -21.6, hx: 10.4, hz: 2.4, rot: -0.08 }],
  build(k) { // second-hand books stacked against the wall, buyers on the pavement
    k.box(0, 0, -1.2, 19.6, 2.5, 0.22, 'brick'); for (let i = 0; i < 7; i++) { const x = -8.4 + i * 2.8; k.prop('campus-books', x, 0, -0.55, 0, 1, { a: [2.6, i * 3] }); k.hide(x, 0, -0.98, 2.6, 2.1, 0.12, 'wood'); k.hide(x, 0, -0.2, 2.5, 0.62, 0.8, 'wood'); if (i % 3 === 0) k.loot(x + 0.4, 0.62, -0.2, 1); }
    ['পুরাতন বই', 'নোট ও গাইড', 'বই বিচিত্রা', 'ফটোকপি'].forEach((t, i) => sign(k, (i % 2 ? '!' : '') + t, -8.4 + i * 5.6, 2.55, -1.04, 2.5, 0.55)); k.loot(9.6, 0, 1.4, 1);
  },
};
export const hallsGroup: LandmarkDef[] = [sm, fh, shahid, jagannath, rokeya, nilkhet];
