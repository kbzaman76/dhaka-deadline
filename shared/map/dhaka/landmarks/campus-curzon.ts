/** Curzon Hall, 1904-08: red brick, cusped arcades, chhatris. */
import { arcade, bulb, chhatri, pillar, slabHole, type K } from '../../structures/kit';
import type { Mat } from '../../types';
import type { LandmarkDef } from '../types';
import { B, face, flight, hedge, lattice, lawn, palm, pier, pierced, prop, railing, sign, steps } from './campus-lib';

const R: Mat = 'brickDark', W: Mat = 'plasterWhite';
const P = 0.5, Y1 = 5.1, Y2 = 9.5, H1 = Y1 - 0.25 - P, H2 = Y2 - 0.25 - Y1;
/** Octagonal corner shaft with a little domed pavilion on top. */
const turret = (k: K, x: number, z: number, y: number, r: number, w: number, h: number) => { k.cyl(x, 0, z, r, y, R); chhatri(k, x, y, z, w, h, W, { sides: 8, dome: 'bulb', eave: 0.3, solid: false, roofMat: R }); };

const curzon: LandmarkDef = {
  id: 'curzon', bn: 'কার্জন হল', en: 'Curzon Hall', osm: [264272612], x: -198.3, z: 231, rot: Math.PI, area: 'curzon',
  clear: [{ x: -198.3, z: 230.4, hx: 20.5, hz: 11.4, rot: 0 }, { x: -198.3, z: 212, hx: 13, hz: 9, rot: 0 }],
  build(k) {
    B(k, -19.2, 19.2, 0, P, -8.8, 5.25, 'tile'); B(k, -5.7, 5.7, 0, P, 5.25, 9.9, 'tile'); for (const s of [-1, 1]) B(k, Math.min(s * 14.3, s * 19.2), Math.max(s * 14.3, s * 19.2), 0, P, 5.25, 8.2, 'tile');
    steps(k, 0, 9.9, 6, P, 1.3, 'tile');
    // ---- the two wings
    for (const s of [-1, 1]) {
      const X = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]), side = (s * Math.PI) / 2;
      for (const [y, h, up] of [[P, H1, 0], [Y1, H2, 1]] as const) {
        arcade(k.at(s * 10, 0, 5), 9, y, h, 4, R, { kind: 'cusped', pier: 0.66, t: 0.5, crown: 3.45, spring: 2.05, doors: !up });
        arcade(k.at(s * 12.25, 0, -8.5, Math.PI), 13.5, y, h, 6, R, { kind: 'cusped', pier: 0.66, t: 0.42, crown: 3.45, spring: 2.05, doors: false }); if (!up) for (const x of [15.6, 17.9]) k.at(s * x, 0, -8.5, Math.PI).door(0, P, 0, 1.55, 0.42);
        if (up) { lattice(k, s * 10, y, 4.75, 9, 0, 0.95, true); lattice(k, s * 12.25, y, -8.3, 13.5, 0, 0.95, true); }
        arcade(k.at(s * 10, 0, 2.3), 9, y, h, 2, W, { kind: 'pointed', pier: 2.9, t: 0.26, crown: 2.8, spring: 1.9, trim: false });
        arcade(k.at(s * 12.25, 0, -5.2, Math.PI), 13.5, y, h, 2, W, { kind: 'pointed', pier: 5.1, t: 0.26, crown: 2.8, spring: 1.9, trim: false });
        // end pavilion: great windows, open sills
        arcade(k.at(s * 16.75, 0, 8), 4.5, y, h, 1, R, { kind: 'pointed', pier: 2.5, t: 0.4, sill: 0.9, crown: 3.5, spring: 2.2, trim: W });
        arcade(k.at(s * 19, 0, -0.25, side), 16.5, y, h, 3, R, { kind: 'pointed', pier: 3.7, t: 0.4, sill: 0.9, crown: 3.5, spring: 2.2, trim: W });
        // wall between the pavilion and the wing: into the arcade, into the long room
        pierced(k.at(s * 14.5, 0, 1.4, side), 13.2, y, h, s > 0 ? [[-2.35, 1.6, 2.6], [2.9, 1.5, 2.5]] : [[-2.9, 1.5, 2.5], [2.35, 1.6, 2.6]], R, 0.3, W);
        // wall of the great hall
        pierced(k.at(s * 5.5, 0, -0.25, side), 16.5, y, h, s > 0 ? [[-4, 1.7, 2.7], [6.4, 1.7, 2.7]] : [[-6.4, 1.7, 2.7], [4, 1.7, 2.7]], R, 0.36, W);
        for (const [x, z] of [[8.6, -1.5], [16.7, -0.5], [10, 3.7], [10, -6.7]]) bulb(k, s * x, y + h, z, 0.5);
      }
      // floors: stair well in the back veranda, roof hatch in one pavilion
      { const [a, b] = X(5.5, 19), [c, d] = X(10.1, 13.4); slabHole(k, Y1 - 0.25, 0.25, a, b, -8.5, 5, c, d, -8.05, -6.7, 'concrete'); const [e, f] = X(14.5, 19); B(k, e, f, Y1 - 0.25, Y1, 5, 8, 'concrete'); }
      if (s > 0) { B(k, 5.5, 19, Y2 - 0.25, Y2, -8.5, 5, 'concrete'); B(k, 14.5, 19, Y2 - 0.25, Y2, 5, 8, 'concrete'); }
      else { B(k, -14.5, -5.5, Y2 - 0.25, Y2, -8.5, 5, 'concrete'); slabHole(k, Y2 - 0.25, 0.25, -19, -14.5, -8.5, 8, -18.5, -17.1, -2.3, 1.6, 'concrete'); }
      flight(k, s * 7.05, P, -7.37, 1.3, Y1 - P, 6.35, 'concrete', { rot: side, rails: true });
      k.prop('rail', s * 11.75, Y1, -6.66, 0, 1, { a: [3.3, 0.95, 0], m: 'metal' }); k.hide(s * 11.75, Y1, -6.66, 3.3, 0.95, 0.08, 'metal', { soft: true }); k.hide(s * 10.05, Y1, -7.4, 0.08, 0.95, 1.3, 'metal', { soft: true });
      // eaves, roof parapets, corner pavilions
      for (const [x, z, l, r] of [[10, 5, 9, 0], [16.75, 8, 5.6, 0], [19, -0.25, 17.6, side], [12.25, -8.5, 13.6, Math.PI]] as const) { k.prop('campus-eave', s * x, Y2 - 0.12, z, r, 1, { a: [l, 0.85, 1.12], m: W }); k.prop('campus-eave', s * x, Y1 - 0.25, z, r, 1, { a: [l, 0.4, 1.12], m: W }); }
      for (const [x, z, l, r] of [[10, 4.88, 9, 0], [16.75, 7.88, 4.5, 0], [18.88, -0.25, 16.4, Math.PI / 2], [12.25, -8.38, 13.4, 0], [14.6, 6.5, 3, Math.PI / 2]] as const) lattice(k, s * x, Y2, z, l, r);
      turret(k, s * 18.8, 7.8, Y2 + 0.9, 0.5, 1.35, 1.35); turret(k, s * 14.6, 7.8, Y2 + 0.9, 0.42, 1.15, 1.2); turret(k, s * 18.8, -8.3, Y2 + 0.9, 0.5, 1.35, 1.35);
      // laboratory and lecture rooms
      prop(k, 'table', s * 8, P, -1.4, 0.03, 1.1); prop(k, 'table', s * 11, P, -1.6, -0.04, 1.1); prop(k, 'shelf', s * 14.1, P, 0.6, -side, 1, { a: [4] }); prop(k, 'locker', s * 6.05, P, -2.6, side); prop(k, 'desk', s * 17, P, 3.6, side);
      for (const z of [-3.2, -1.7, -0.2]) { k.prop('campus-bench', s * 9.4, Y1, z, 0, 1, { a: [4.6] }); k.hide(s * 9.4, Y1, z, 4.6, 0.75, 0.4, 'wood'); } prop(k, 'desk', s * 12.9, Y1, -1.6, side);
      k.loot(s * 9.6, P, 0.6, 1); k.loot(s * 16.6, P, 5.8, 2); k.loot(s * 12.4, Y1, 0.8, 1); k.loot(s * 16.4, Y1, 5.6, 2);
      steps(k, s * 16.75, -8.8, 4.6, P, 1, 'tile', 0, Math.PI); hedge(k, s * 9.8, 7.2, 7.4); lawn(k, s * 10, 8.8, 8, 2.6); palm(k, s * 5.2, 11.3, 10.5); lawn(k, s * 9.6, 21, 13, 7.6); palm(k, s * 9, 19.4, 9.4); hedge(k, s * 4.6, 21, 5.4, Math.PI / 2, 0.8, 0.6); railing(k, s * 10.5, 25.6, 13); pier(k, s * 3.6, 25.6, 2.7, 0.8, R); k.loot(s * 12.6, 0, 9, 1);
    }
    // ---- roof hatch and the stair up to the higher roof of the hall
    flight(k, -17.8, Y1, -4.6, 1.3, Y2 - Y1, 6.2, 'concrete', { rails: true }); for (const [x, z, l, r] of [[-17.04, -0.35, 3.9, Math.PI / 2], [-17.8, -2.36, 1.4, 0]] as const) { k.prop('rail', x, Y2, z, r, 1, { a: [l, 0.95, 0], m: 'metal' }); k.hide(x, Y2, z, l, 0.95, 0.08, 'metal', { rot: r, soft: true }); }
    for (const s of [-1, 1]) flight(k, s * 8.3, Y2, -2, 1.3, 1.9, 2.8, 'concrete', { rot: (-s * Math.PI) / 2 }); k.loot(11, Y2, 0, 2); k.loot(-10, Y2, 2, 1);
    // ---- hall: two storeys under one roof with galleries on columns
    const T = Y2 + 1.9; for (const s of [-1, 1]) B(k, s > 0 ? 5.14 : -5.5, s > 0 ? 5.5 : -5.14, Y2 - 0.25, T - 0.2, -8.5, 8, R); B(k, -5.14, 5.14, Y2 - 0.25, T - 0.2, -8.5, -8.1, R); B(k, -5.5, 5.5, T - 0.2, T, -8.5, 8, 'concrete');
    arcade(k.at(0, 0, -8.5, Math.PI), 11, P, H1, 3, R, { kind: 'pointed', pier: 1.9, t: 0.4, crown: 3.5, spring: 2.1, trim: W }); arcade(k.at(0, 0, -8.5, Math.PI), 11, Y1, H2, 3, R, { kind: 'pointed', pier: 1.9, t: 0.4, sill: 0.9, crown: 3.4, spring: 2.1, trim: W }); steps(k, 0, -8.8, 9, P, 1.2, 'tile', 0, Math.PI);
    for (const s of [-1, 1]) {
      B(k, s > 0 ? 3.5 : -5.5, s > 0 ? 5.5 : -3.5, Y1 - 0.25, Y1, -8.5, 5.6, 'concrete'); lattice(k, s * 3.55, Y1, -0.35, 11.7, Math.PI / 2, 0.95, true); for (const z of [-6.2, -2.3, 1.6, 5.5]) pillar(k, s * 3.55, P, z, H1, 0.2, W, 'lotus');
      // front bays beside the gate, with the big octagonal turrets
      B(k, s > 0 ? 3.1 : -5.5, s > 0 ? 5.5 : -3.1, P, T - 0.2, 7.6, 8, R); face(k.at(s * 4.05, P, 8), 1.7, 8.6, 2, 1, 'arched', R, { v: 1, trim: W }); lattice(k, s * 4.2, T, 7.9, 2.2);
      k.prop('campus-shaft', s * 5.5, 0, 8, 0, 1, { a: [0.85, T + 1.3, Y1 - 0.2, Y2, T], m: R }); k.cyl(s * 5.5, 0, 8, 0.85, T + 1.3, R, { tint: -1 }); chhatri(k, s * 5.5, T + 1.3, 8, 2, 2, W, { sides: 8, dome: 'bulb', eave: 0.45, solid: false, roofMat: R });
      for (const [z, l] of [[-5.55, 5.6], [3.2, 9]]) lattice(k, s * 5.4, T, z, l, Math.PI / 2);
    }
    B(k, -3.5, 3.5, Y1 - 0.25, Y1, -8.5, -6.3, 'concrete'); B(k, -5.5, 5.5, Y1 - 0.25, Y1, 5.6, 8, 'concrete'); lattice(k, 0, Y1, -6.35, 7, 0, 0.95, true); lattice(k, 0, Y1, 5.65, 7, 0, 0.95, true); lattice(k, 0, T, -8.4, 10.6);
    // ---- gate block: deep arch, balcony of three cusped windows, tower with battlements
    arcade(k.at(0, 0, 9.8), 6.2, P, H1, 1, R, { kind: 'pointed', pier: 3.1, t: 1.8, crown: 4, spring: 2.1, trim: W }); B(k, -3.1, 3.1, Y1 - 0.25, Y1, 8, 9.8, 'concrete');
    arcade(k.at(0, 0, 9.8), 6.2, Y1, H2, 3, W, { kind: 'cusped', pier: 0.75, t: 0.36, crown: 3.1, spring: 1.9, doors: false }); lattice(k, 0, Y1, 9.6, 5.6, 0, 0.95, true); for (const s of [-1, 1]) B(k, s > 0 ? 2.74 : -3.1, s > 0 ? 3.1 : -2.74, Y1, Y2 - 0.25, 8, 9.44, R);
    B(k, -3.1, 3.1, Y2 - 0.25, 14.6, 6.4, 9.8, R); k.prop('campus-gate', 0, 0, 8.1, 0, 1, { a: [6.2, 3.4, 14.6, P, 8.9], m: R }); for (const x of [-2.9, 2.9]) for (const z of [6.6, 9.6]) chhatri(k, x, 14.5, z, 1.25, 1.35, W, { sides: 6, dome: 'bulb', eave: 0.25, solid: false, roofMat: R });
    // hall: exhibits, long table, the best find on the balcony
    k.prop('campus-case', -2, P, 1, 1.57, 1, { a: [0] }); k.hide(-2, P, 1, 0.7, 1.5, 1.4, 'wood'); k.prop('campus-case', 2, P, 1, 1.57, 1, { a: [2] }); k.hide(2, P, 1, 0.7, 1.5, 1.4, 'wood'); prop(k, 'table', 0, P, -3.6, 0, 1.3); for (const s of [-1, 1]) prop(k, 'bench', s * 1.8, P, -3.6, Math.PI / 2, 1.1);
    k.loot(0, P, -1, 1); k.loot(0, Y1, 8.8, 3); k.loot(4.4, Y1, -3, 1); k.loot(1.5, T, 0, 2); bulb(k, 0, T - 0.6, 2, 2.4, 1.4); bulb(k, 0, T - 0.6, -4, 2.4, 1.4);
    sign(k, '~কার্জন হল', 0, 4.72, 9.86, 1.6, 0.36); sign(k, 'কার্জন হল', -3.6, 1.6, 26.05, 0.75, 0.75);
  },
};
export const curzonGroup: LandmarkDef[] = [curzon];
