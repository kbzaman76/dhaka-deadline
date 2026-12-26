/** Jahajghata: a cargo ship being cut up on the beach, its severed bow, the crane that eats them and the yard behind. */
import type { Mat } from '../types';
import { K, T, bulb, container, gable, leanto, pole, prop, rail, sandbags, slabHole, storey, wall, wire, zigzag, type Look } from './kit';

const white: Look = { wall: 'plasterWhite', trim: 'plasterWhite', wood: 'paintBlue', plain: true };
const pi = Math.PI;

/** Aft half of the ship. z = 0 is the cut end facing the yard, z grows toward the sea. */
function ship(S: K) {
  const first = S.c.parts.length;
  const D = 9, R: Mat = 'hullRust';
  S.prop('hullA', 0, 0, 0);
  for (const s of [-1, 1]) S.hide(s * 6.85, -3, 15.1, 0.3, 12, 30.2, 'hullBlack');
  // aft body and run
  // (each slab a little inside the plating, stepping in as the run rises)
  for (const [z0, z1, y0, y1, w] of [[35.2, 38.2, -3, 9, 11.6], [38.2, 40.6, 0.6, 4.6, 8.8], [38.2, 40.6, 4.6, 9, 12.6], [40.6, 43, 2, 6, 6.2], [40.6, 43, 6, 9, 11.4], [43, 45.6, 4, 6.4, 3.6], [43, 45.6, 6.4, 9, 10], [45.6, 47.2, 6, 9, 8.6]]) S.hide(0, y0, (z0 + z1) / 2, w, y1 - y0, z1 - z0, 'hullBlack');
  S.hide(0, -3, 39.6, 4.4, 4.6, 2.8, 'hullRed');
  for (const s of [-1, 1]) S.box(s * 6.17, 0.1, 32.7, 0.14, 8.7, 4.9, R, { rot: -s * 0.135, tint: 0.85 });
  // tank top (hold floor) and a plate to walk in on
  S.box(0, -0.6, 15.5, 13.4, 0.9, 31, R, { text: '#rust', tint: 0.85 }); S.box(0, 0.1, 32, 12.5, 0.2, 2, R, { text: '#rust', tint: 0.85 }); S.box(0, 0.1, 34.1, 11.7, 0.2, 2.2, R, { text: '#rust', tint: 0.85 });
  S.ramp(0, 0, -0.9, 5, 0.3, 1.8, 'metalRust', { tint: 0.9 });
  // engine room behind the bulkhead
  wall(S.at(0, 0, 30.2, pi), 13.4, 0.3, 8.4, '.C..', { ...white, wall: 'hullRust' }, 0.25);
  S.prop('door', 1.68 * 0 + 1.675, 0.3, 30, pi, 1, { a: [1.4, 2.3, 0.25, 1], m: 'paintGreen' });
  S.box(0, 0.3, 35.1, 11.8, 8.4, 0.2, R);
  prop(S, 'generator', -3.6, 0.3, 33.7, 0.02, 1.2); prop(S, 'generator', 3.7, 0.3, 33.7, 0, 1.2); prop(S, 'drums', 5.3, 0.3, 31.4); prop(S, 'console', 0, 0.3, 34.4, pi);
  bulb(S, -2, 8.6, 32.2, 3.5, 1.6); bulb(S, 3, 8.6, 33, 3.5, 1.6);
  S.loot(0, 0.3, 32.8, 2); S.loot(-5.2, 0.3, 31.6, 2);

  // stairs up the port side, catwalk to starboard, shelf and tween deck aft
  const x = -5.95, r = 4.15, h = 2.9, y0 = 0.3, z0 = 4.4, L = 1.45;
  for (let i = 0; i < 3; i++) { const z = z0 + i * (r + L); S.ramp(x, y0 + i * h, z + r / 2, 1.35, h, r, 'metal', { text: i ? '#flight' : '#steps' }); S.prop('railslope', x + 0.68, y0 + i * h, z, 0, 1, { a: [r, h], m: 'paintYellow' }); }
  const zl = z0 + r + L / 2, zl2 = zl + r + L;
  S.box(x, y0 + h - 0.12, zl, 1.4, 0.12, L, 'metal'); S.box(x, y0 + 2 * h - 0.12, zl2, 1.4, 0.12, L, 'metal'); rail(S.at(x + 0.7, y0 + 2 * h, zl2, pi / 2), L, 'paintYellow');
  for (const q of [zl - 0.6, zl + 0.6]) S.deco(x + 0.6, y0, q, 0.12, h - 0.12, 0.12, 'metal'); for (const q of [zl2 - 0.6, zl2 + 0.6]) S.deco(x + 0.6, y0, q, 0.12, 2 * h - 0.12, 0.12, 'metal');
  S.box(0.7, y0 + h - 0.12, zl, 11.9, 0.12, L, 'metal'); rail(S.at(0.05, y0 + h, zl - L / 2 + 0.05), 10.6, 'paintYellow'); rail(S.at(-0.05, y0 + h, zl + L / 2 - 0.05), 10.4, 'paintYellow');
  S.box(5.9, y0 + h - 0.12, (zl + L / 2 + 24) / 2, 1.5, 0.12, 24 - zl - L / 2, 'metal'); rail(S.at(5.18, y0 + h, (zl + L / 2 + 24) / 2, pi / 2), 24 - zl - L / 2 - 0.1, 'paintYellow');
  S.box(0, y0 + h - 0.2, 27, 13.4, 0.2, 6, 'metalRust'); rail(S.at(-1, y0 + h, 24.05), 11.2, 'paintYellow');
  prop(S, 'crate', -4.6, y0 + h, 28.6, 0.2); prop(S, 'crate', -3.4, y0 + h, 28.9, 0.05, 0.8); prop(S, 'drums', 4.6, y0 + h, 28.8, 0.3); prop(S, 'locker', 0.6, y0 + h, 29.6, pi);
  S.loot(-1.6, y0 + h, 28, 2); S.loot(2.6, y0 + h, 26.2, 3);
  bulb(S, 0, 8.7, 28, 2.4, 1.6); bulb(S, 0, y0 + h - 0.2, 26.6, 0.3, 1.4);
  // work lamps left hanging from the deck beams
  for (const [bx, bz] of [[-2.6, 6], [2.8, 12.4], [-1.8, 19.6], [3.4, 23.4]]) bulb(S, bx, 8.7, bz, 2.6, 1.8);
  // hold cargo
  container(S, 3.4, 0.3, 17.4, 0.12, 6, 'paintBlue'); container(S, 1.0, 0.3, 24.2, 1.45, 6, 'paintGreen'); prop(S, 'plates', -1.6, 0.3, 6.6, 0.3); prop(S, 'crate', 2.6, 0.3, 11.2, 0.4); prop(S, 'crate', 3.7, 0.3, 11.5, 0.1); prop(S, 'crate', 3.1, 1.3, 11.4, 0.3, 0.8); prop(S, 'chain', -3, 0.3, 14.8);
  S.loot(5.4, 0.3, 21.6, 2); S.loot(-2.8, 0.3, 21, 2); S.loot(0.4, 0.3, 9.4, 1);

  // main deck: side strips, cross decks and two open hatches
  const dk = (cx: number, cz: number, w: number, d: number) => S.box(cx, D - 0.25, cz, w, 0.25, d, 'hullRed', { text: '#hull', tint: 0.92 });
  const hz = z0 + 2 * (r + L) + 0.75, ze = z0 + 3 * r + 2 * L; // stair well in the port strip
  dk(5.35, 14.9, 3.3, 29.8); dk(-5.35, hz / 2, 3.3, hz); dk(-4.48, (hz + ze) / 2, 1.56, ze - hz); dk(-5.35, (ze + 29.8) / 2, 3.3, 29.8 - ze);
  dk(0, 1.4, 7.4, 2.8); dk(0, 15.4, 7.4, 2.4); dk(0, 28.6, 7.4, 2.4); dk(0, 35.7, 13.6, 11.8); dk(0, 42.9, 12.2, 2.6); dk(0, 45.7, 10, 3);
  for (const [a, b] of [[2.8, 14.2], [16.6, 27.4]] as const) {
    const m = (a + b) / 2, l = b - a;
    S.box(3.62, D, m, 0.18, 0.75, l, 'paintGreen'); S.box(-3.62, D, m, 0.18, 0.75, l, 'paintGreen'); S.box(0, D, a - 0.09, 7.4, 0.75, 0.18, 'paintGreen'); S.box(0, D, b + 0.09, 7.4, 0.75, 0.18, 'paintGreen');
    for (let q = 1; q < 4; q++) S.deco(0, D - 0.4, a + (l * q) / 4, 7.1, 0.3, 0.14, 'metalRust');
  }
  rail(S.at(-3.75, D, (hz + ze) / 2 - 0.2, pi / 2), 0.1, 'paintYellow'); rail(S.at(-5.27, D, (hz + ze) / 2 - 0.3, pi / 2), ze - hz - 0.4, 'paintYellow');
  for (const s of [-1, 1]) for (const [a, b] of s < 0 ? [[1.5, 9], [12.5, 24], [26, 36]] : [[0.6, 6.5], [8.5, 20], [23, 36]]) rail(S.at(s * 6.72, D, (a + b) / 2, pi / 2), b - a, 'metal', 1);
  for (const s of [-1, 1]) { rail(S.at(s * 6.45, D, 39.3, pi / 2 + s * 0.09), 5.8, 'metal', 1); rail(S.at(s * 5.4, D, 44.6, pi / 2 + s * 0.34), 4.9, 'metal', 1); }
  rail(S.at(0, D, 46.95), 9, 'metal', 1);
  for (const [px, pz, q] of [[-5.6, 25, 0.3], [5.8, 7.5, 0], [5.4, 22, 0.2], [2.6, 15.4, 0.1]]) prop(S, 'crate', px, D, pz, q); prop(S, 'winch', 0.2, D, 1.35, 0); prop(S, 'winch', -1.6, D, 15.4, 0, 0.9);
  S.loot(5.4, D, 12, 2); S.loot(0.4, D, 28.8, 2); S.loot(-5.2, D, 41, 2); S.loot(0, D, 45.4, 3);

  // accommodation block: three decks, bridge on top, stairs across the front
  const A = S.at(0, D, 0);
  storey(A.at(0, 0, 36, pi), 10.4, 10, 0, 2.8, ['V.DV', '.D.V', 'V.V', 'V.V'], white);
  slabHole(A, 2.8, 0.2, -5.4, 5.4, 30.6, 41.2, 0, 0, 36, 36, 'plasterWhite', { text: '#hull' });
  wall(A.at(0.4, 0, 36, pi), 9.9, 0, 2.8, 'D..D', white, 0.18);
  prop(A, 'bed', -4.2, 0, 38.8, 0); prop(A, 'bed', 4.2, 0, 38.9, 0); prop(A, 'table', 1.0, 0, 33.6, 0); prop(A, 'locker', -4.8, 0, 32.4, pi / 2); prop(A, 'sofa', -3.2, 0, 34.9, pi);
  bulb(A, 0, 2.8, 33.4, 0.2, 1.2); bulb(A, 0, 2.8, 38.6, 0.2, 1.2); A.loot(-1.6, 0, 32.6, 2); A.loot(-1.8, 0, 38.6, 3);
  // flight 1 along the front, climbing to port
  A.ramp(2.75, 0, 29.95, 1.25, 3, 4.3, 'metal', { rot: -pi / 2, text: '#steps' }); A.prop('railslope', 4.9, 0, 29.33, -pi / 2, 1, { a: [4.3, 3], m: 'paintYellow' });
  A.box(-0.15, 2.88, 29.95, 1.5, 0.12, 1.3, 'metal'); rail(A.at(-0.15, 3, 29.33), 1.5, 'paintYellow'); rail(A.at(-0.88, 3, 29.95, pi / 2), 1.2, 'paintYellow');
  const B = A.at(0, 3, 0);
  storey(B.at(0, 0, 37, pi), 8, 7.4, 0, 2.8, ['D.V.', 'V.V.', '.V', 'V.'], white);
  B.box(0, 2.8, 36.72, 8.6, 0.2, 6.94, 'plasterWhite', { text: '#hull' });
  prop(B, 'bed', 3.2, 0, 39.3, 0); prop(B, 'desk', -2.4, 0, 40.1, pi); prop(B, 'rack', -3.5, 0, 37, pi / 2, 1, { a: [0] }); bulb(B, 0, 2.8, 37, 0.2, 1.3); B.loot(0, 0, 38.4, 3);
  for (const s of [-1, 1]) rail(B.at(s * 5.3, 0, 35.9, pi / 2), 10.4, 'metal'); rail(B.at(3, 0, 30.7), 4.6, 'metal'); rail(B.at(-3.2, 0, 30.7), 4.2, 'metal'); rail(B.at(0, 0, 41.1), 10.6, 'metal');
  B.ramp(-1.55, 0, 32.55, 1.25, 3, 4.3, 'metal', { rot: pi / 2, text: '#steps' }); B.prop('railslope', -3.7, 0, 31.93, pi / 2, 1, { a: [4.3, 3], m: 'paintYellow' });
  B.box(1.35, 2.88, 32.48, 1.5, 0.12, 1.68, 'metal'); rail(B.at(1.35, 3, 31.7), 1.5, 'paintYellow'); rail(B.at(2.08, 3, 32.35, pi / 2), 1.3, 'paintYellow');
  const C = B.at(0, 3, 0);
  storey(C.at(0, 0, 37.6, pi), 6.8, 4.8, 0, 2.6, ['VDVV', 'V.V', 'VV', 'VV'], { ...white, trim: 'paintBlue' });
  C.box(0, 2.6, 37.3, 8, 0.18, 6, 'plasterWhite', { text: '#hull' });
  prop(C, 'console', -2.0, 0, 35.9, pi, 1); prop(C, 'locker', 2.7, 0, 39.4, pi); bulb(C, 0, 2.6, 37.6, 0.2, 1.3); C.loot(1.6, 0, 38, 3);
  for (const s of [-1, 1]) { rail(C.at(s * 4.2, 0, 36.7, pi / 2), 6.8, 'metal'); rail(C.at(s * 3.8, 0, 40.08), 0.8, 'metal'); } rail(C.at(3.15, 0, 33.34), 2.0, 'metal'); rail(C.at(-1.85, 0, 33.34), 4.7, 'metal');
  C.prop('mast', 0, 2.78, 37.6, 0, 1, { a: [7] });
  // funnel
  A.box(0, 0, 43.6, 2.8, 6.4, 3, 'paintBlue'); A.deco(0, 6.4, 43.6, 3, 0.9, 3.2, 'hullBlack', { text: '#plain' }); A.deco(0, 4.2, 43.6, 2.84, 1, 3.04, 'paintYellow'); for (const q of [-0.6, 0.6]) A.cyl(q, 7.3, 43.6, 0.28, 0.9, 'metalRust', { solid: false });
  // boats on davits
  for (const s of [-1, 1]) { B.prop('boat', s * 6.1, -0.6, 36.6, 0, 1, { a: [5, 1.7, 0] }); B.deco(s * 5.6, -0.8, 34.8, 1.4, 0.12, 0.12, 'metal'); B.deco(s * 5.6, -0.8, 38.4, 1.4, 0.12, 0.12, 'metal'); }
  S.prop('propeller', 0, 1.4, 45.6, 0, 1, { a: [1.7] }); S.deco(0, -2.4, 46.6, 0.25, 6.4, 1.8, 'hullRed');
  S.keepRect(0, 23, 15, 50, 2);
  // the house on deck is welded plate, not masonry
  for (let i = first; i < S.c.parts.length; i++) { const p = S.c.parts[i]; if (p.mat === 'plasterWhite' && !p.text) p.text = '#hull'; }
}

function bowPiece(k: K) {
  k.prop('hullB', 0, 0, 0);
  // sides as four pairs of slabs, then solid forepeak
  for (const s of [-1, 1]) {
    k.hide(s * 5.85, -1, 2.5, 0.3, 9, 5, 'hullBlack'); k.hide(s * 5.35, -1, 6.9, 0.35, 9, 4.2, 'hullBlack', { rot: -s * 0.17 });
  }
  k.hide(0, -1, 10.6, 9.2, 9, 3.4, 'hullBlack'); k.hide(0, -1, 13.4, 6, 9, 2.4, 'hullBlack'); k.hide(0, -1, 15.4, 3, 9.4, 2, 'hullBlack'); k.hide(0, 1, 16.8, 1.2, 8.4, 1.2, 'hullBlack');
  k.box(0, -0.6, 2.1, 11.4, 0.9, 4.2, 'hullRust', { text: '#rust', tint: 0.85 }); k.box(0, 0.05, 5.3, 10.5, 0.25, 2.2, 'hullRust', { text: '#rust', tint: 0.85 }); k.box(0, 0.05, 7.6, 9.3, 0.25, 2.4, 'hullRust', { text: '#rust', tint: 0.85 }); k.ramp(0, 0, -0.8, 5, 0.3, 1.6, 'metalRust');
  k.box(0, 0.3, 8.75, 8.8, 7.45, 0.2, 'hullRust');
  k.box(0, 7.75, 2.6, 11.7, 0.25, 5.2, 'hullRed', { text: '#hull', tint: 0.92 }); k.box(0, 7.75, 7, 10.7, 0.25, 3.6, 'hullRed', { text: '#hull', tint: 0.92 });
  for (const [z0, z1, w] of [[8.7, 10.2, 9.3], [10.2, 11.5, 8.4], [11.5, 12.7, 7], [12.7, 13.9, 5.6], [13.9, 15, 4.2], [15, 16, 2.7]]) k.deco(0, 7.9, (z0 + z1) / 2, w, 0.12, z1 - z0, 'hullRed', { text: '#hull', tint: 0.92 });
  prop(k, 'winch', 0, 8, 7.4, pi / 2, 1.1); prop(k, 'chain', 0.4, 8, 10.6); prop(k, 'crate', 3.6, 8, 2, 0.3);
  k.prop('anchor', -4.4, 4.6, 11.7, -0.5, 1); k.prop('anchor', 4.6, 0.3, 2.4, 1.2, 1);
  prop(k, 'drums', -3.6, 0.3, 6.4); prop(k, 'crate', 3.4, 0.3, 6.6, 0.3); prop(k, 'crate', 2.3, 0.3, 7, 0, 0.8); bulb(k, 0, 7.75, 5, 3, 1.4);
  k.loot(0, 0.3, 6, 2); k.loot(-3, 8, 3, 2); k.loot(1.6, 8, 12.4, 3);
  // plate bulwark with a gap at the stair head
  for (const s of [-1, 1]) { if (s > 0) k.box(5.9, 8, 2.6, 0.18, 0.85, 5, 'hullBlack'); else k.box(-5.9, 8, 0.6, 0.18, 0.85, 1.2, 'hullBlack'); k.box(s * 5.35, 8, 7.2, 0.18, 0.95, 4.4, 'hullBlack', { rot: -s * 0.16 }); k.box(s * 4, 8.05, 11, 0.18, 1.1, 4, 'hullBlack', { rot: -s * 0.4 }); k.box(s * 1.95, 8.1, 14.5, 0.18, 1.3, 4.2, 'hullBlack', { rot: -s * 0.56 }); }
  rail(k.at(0, 8, 0.1), 11.4, 'paintYellow');
  const z = zigzag(k.at(-7.65, 0, 0.2), 3, 8 / 3, 1.25, 'wood', { frame: 'bamboo', rail: true });
  k.box(-6.2, 7.88, 0.2 + z.run / 2 + 0.65, 0.9, 0.12, 1.3, 'wood');
  k.keepRect(0, 8, 13, 19, 1.5); k.keep(-7.6, 0, 4);
}

function crane(k: K) {
  const H = 11.4, Y: Mat = 'paintYellow';
  for (const s of [-1, 1]) {
    for (const z of [-2.6, 2.6]) { k.box(s * 11, 0.5, z, 0.7, H - 1.4, 0.7, Y); k.box(s * 11, 0, z, 0.9, 0.5, 1.5, 'metal'); }
    k.box(s * 11, 0.62, 0, 0.5, 0.55, 5.2, Y); k.deco(s * 11, 6, 0, 0.4, 0.45, 4.5, Y); k.prop('truss2', s * 11, 1.2, 0, pi / 2, 1, { a: [4.6, 4.8, 4.6], m: 'paintYellow' }); k.prop('truss2', s * 11, 6.5, 0, pi / 2, 1, { a: [4.6, 3.6, 4.6], m: 'paintYellow' });
    k.box(s * 11, H - 0.95, 0, 0.9, 0.7, 6, Y); k.prop('stripes', s * 11, 0.62, 2.96, 0, 1, { a: [0.7, 0.55] });
  }
  k.box(0, H - 0.25, 0, 27, 0.25, 1.9, 'metal');
  for (const z of [-1.1, 1.1]) { k.box(0, H - 0.55, z, 27, 1.35, 0.3, Y); k.prop('stripes', 0, H - 0.5, z + (z > 0 ? 0.16 : -0.16), z > 0 ? 0 : pi, 1, { a: [26, 0.5] }); }
  rail(k.at(-13.45, H, 0, pi / 2), 1.9, 'metal'); k.box(-8.2, H, 0.55, 1.6, 1.1, 0.8, 'paintRed'); prop(k, 'crate', 4, H, -0.55, 0.1, 0.75);
  k.prop('craneBits', 0, 0, 0, 0, 1, { a: [H - 2.2, 2.6, 4.6] });
  // operator's cab under the girders
  k.box(-7.6, H - 3.1, 0, 2.2, 2.4, 2.2, 'plasterWhite', { text: '#plain' }); k.deco(-7.6, H - 2.2, 0, 2.24, 1.1, 2.24, 'glass'); for (const x of [-1, 1]) for (const z of [-1, 1]) k.deco(-7.6 + x * 1.08, H - 2.2, z * 1.08, 0.12, 1.1, 0.12, 'plasterWhite', { text: '#plain' });
  const z = zigzag(k.at(14.9, 0, 0, 0), 4, H / 4, 1.25, 'metal', { frame: 'paintYellow' }), zc = z.run / 2 + 0.65; void zc;
  k.box(13.55, H - 0.12, -(z.run / 2 + 0.65) / 2, 0.9, 0.12, z.run / 2 + 0.65 + 1.3, 'metal'); rail(k.at(13.1, H, -2.2, pi / 2), 2.2, 'metal');
  k.loot(-11.4, H, 0, 3); k.loot(8, H, 0, 3);
  for (const s of [-1, 1]) k.box(s * 11, -0.3, 0, 0.5, 0.36, 26, 'concreteDark', { solid: false });
  k.keep(-11, 0, 4); k.keep(12, 0, 5); k.keep(0, 0, 6);
}

export function shipyard(k: K) {
  const S = k.at(5, 0, 1.4, 1.0517);
  ship(S);
  crane(S.at(0, 0, -11));
  bowPiece(k.at(-5, 0, 30, -1.79));

  // ---- container yard
  const y = k.at(22, 0, -23, 0.22), H = 2.6;
  container(y, -11, 0, 0, 0, 12, 'paintBlue'); container(y, -8.4, 0, 1.2, 0, 12, 'paintRed'); container(y, -11, H, 1, 0, 12, 'paintGreen'); container(y, -8.4, H, -2.6, 0.02, 6, 'paintYellow');
  container(y, -2.4, 0, -3.8, 0, 6, 'paintGreen', true); container(y, -2.4, 0, 6.4, 0.06, 6, 'metalRust'); container(y, -2.4, H, -3.8, 0, 6, 'metalRust');
  container(y, 3.6, 0, 2.2, 0, 12, 'paintYellow'); container(y, 6.2, 0, 2.2, 0, 12, 'paintBlue'); container(y, 6.2, H, 2.2, 0, 12, 'paintRed'); container(y, 6.2, 2 * H, -0.8, 0, 6, 'paintBlue');
  container(y, 4.8, 0, -9.4, pi / 2 + 0.05, 6, 'paintRed', true); container(y, 12, 0, -2, 0.3, 6, 'paintBlue', true);
  const plank = (px: number, py: number, pz: number, r: number, rise: number, run: number) => y.at(px, py, pz, r).ramp(0, 0, 0, 1.2, rise, run, 'wood', { text: '#plank' });
  plank(-8.4, 0, 9.4, pi, H, 4.3); plank(-8.3, H, 2.52, pi, H, 4.2); plank(3.6, 0, 10.5, pi, H, 4.4); plank(4.28, H, 4, 0, H, 4.3); plank(6.4, 2 * H, 4.4, pi, H, 4.3);
  prop(y, 'crate', 0.4, 0, 0.6, 0.3); prop(y, 'crate', 0.6, 0, 1.8, 0.1, 0.9); prop(y, 'barrel', -5.6, 0, -4.4); prop(y, 'barrel', -5.2, 0, -3.6); prop(y, 'drums', 9.2, 0, 7.4, 0.3);
  y.loot(-2.4, 0.16, -4.4, 2); y.loot(5.4, 0.16, -9.4, 2); y.loot(12.2, 0.16, -2.6, 2); y.loot(6.2, 3 * H, -0.8, 3); y.loot(-11, 2 * H, 4, 3); y.loot(0.8, 0, 4.6, 1);
  y.keepRect(-2, 0, 30, 20, 1);

  // ---- scrap
  for (const [x, z, r, h] of [[-17, 9, 3.4, 2.6], [-24.5, 15, 2.8, 2.1], [-14, 18.5, 2.4, 1.7], [14, -9.6, 2.6, 1.9], [-8.6, -30, 3, 2.2], [8, 34, 2.6, 1.9]] as const) {
    k.prop('scrap', x, 0, z, x * 0.7, 1, { a: [r, h] }); k.hide(x, 0, z, r * 1.45, h * 0.36, r * 1.45, 'metalRust', { rot: 0.4 }); k.cyl(x, 0, z, r * 0.52, h * 0.72, 'metalRust', { tint: -1 }); k.keep(x, z, r + 1);
  }
  prop(k, 'plates', -22, 0, -2.4, 0.4); prop(k, 'plates', -10.6, 0, 11.4, 1.1); prop(k, 'pipes', -26, 0, 5.4, 0.9); prop(k, 'pipes', -12, 0, -24, 0.3); prop(k, 'chain', -9, 0, -19.6); prop(k, 'cinder', -31.4, 0, 14.4, 0.4); prop(k, 'drums', -17.8, 0, -4.8);
  k.prop('propeller', -23.4, 1.9, -14.6, 0.5, 1, { a: [1.9] }); k.box(-23.4, 0, -14.6, 1.5, 0.35, 1.3, 'concrete', { rot: 0.5 }); k.box(-23.4, 0.35, -14.7, 0.5, 1.5, 0.5, 'concrete', { rot: 0.5 });

  // ---- yard office, winch house, workers' shed
  const O = k.at(-28, 0, -24, 0.62);
  O.box(0, 0, 0, 9.3, 0.25, 6.3, 'concreteDark'); storey(O, 9, 6, 0.25, 2.8, ['WDW', '.W.', 'W.', '.D'], { wall: 'brick', trim: 'plasterCream', wood: 'paintBlue' });
  gable(O, 0, 3.05, 0, 9, 6, 1.7, 'tinRust', { end: 'brick' }); O.deco(0, 2.62, 3.12, 5.4, 0.7, 0.1, 'signage', { text: 'জাহাজঘাটা ইয়ার্ড অফিস' }); wall(O.at(-0.6, 0, 0, pi / 2), 5.56, 0.25, 2.8, 'D.', { wall: 'brick', trim: 'plasterCream', wood: 'paintBlue', plain: true }, 0.18);
  prop(O, 'desk', -2.7, 0.25, -1.4, 0.05); prop(O, 'rack', -4.3, 0.25, 1.2, pi / 2, 1, { a: [1] }); prop(O, 'bed', 3.6, 0.25, -1.7, 0); prop(O, 'locker', 0.6, 0.25, -2.4, 0, 1, { m: 'metal' }); bulb(O, -2.6, 3.05, 0, 0.3); bulb(O, 2.2, 3.05, 0, 0.3);
  O.loot(-2.7, 0.25, 0.4, 2); O.loot(2, 0.25, -1.2, 1); O.keepRect(0, 0, 9, 6, 1.5);
  const Wn = k.at(-31.5, 0, -4.5, 1.35);
  Wn.box(0, 0, 0, 5.4, 0.2, 4.4, 'concreteDark'); wall(Wn.at(0, 0, -2, pi), 5, 0.2, 2.7, '.V.', { ...white, wall: 'tinRust', trim: 'metal' }, 0.18); for (const s of [-1, 1]) Wn.box(s * 2.41, 0.2, -0.1, 0.18, 2.7, 3.7, 'tinRust'); for (const s of [-1, 1]) Wn.box(s * 2.35, 0.2, 1.9, 0.25, 2.7, 0.25, 'wood');
  leanto(Wn, 0, 2.9, 0.1, 5.8, 5, 0.9, 'tinRust', pi); prop(Wn, 'winch', 0.4, 0.2, -0.1, 0, 1.25); prop(Wn, 'drums', -1.7, 0.2, -1.2); bulb(Wn, 0, 2.9, 0.4, 0.2); Wn.loot(-1.4, 0.2, 0.6, 1); Wn.keep(0, 0, 4);
  { const a = [Wn.wx(0.4, 1.2), Wn.oy + 1.2, Wn.wz(0.4, 1.2)], b = [S.wx(-3, -0.2), S.oy + 2.4, S.wz(-3, -0.2)]; k.c.props.push({ k: 'rope', x: a[0], y: a[1], z: a[2], rot: 0, s: 1, a: [b[0] - a[0], b[1] - a[1], b[2] - a[2], 0.9, 0.035] }); }
  const G = k.at(-33, 0, 8.6, 1.75);
  G.box(0, 0, 0, 8.3, 0.2, 5.3, 'concreteDark'); storey(G, 8, 5, 0.2, 2.6, ['.DV.', '.V.V', 'V.', '..'], { wall: 'tinBlue', trim: 'woodDark', wood: 'woodDark', plain: true }, 0.18); gable(G, 0, 2.8, 0, 8, 5, 1.4, 'tinRust', { end: 'tinBlue' });
  prop(G, 'bed', -3.2, 0.2, -1.2, 0); prop(G, 'bed', 3.2, 0.2, -1.2, 0); prop(G, 'table', 0.8, 0.2, -1.6, 0, 0.9); bulb(G, 0, 2.8, 0, 0.3); G.loot(0.8, 0.2, -0.3, 1); G.keepRect(0, 0, 8, 5, 1.4);
  // tin hoarding along the landward side, open at the road
  for (const [x, z, l, r] of [[-38.6, -13.5, 7, 1.42], [-39.8, -3, 9, 1.62], [-27, -31.8, 8, -0.72], [-15.5, -37, 11, -0.28], [-36, 19.6, 8, 1.95]] as const) { k.box(x, 0, z, l, 2.3, 0.18, 'tinRust', { rot: r }); k.deco(x, 2.3, z, l, 0.08, 0.26, 'woodDark', { rot: r }); }
  sandbags(k, -33, -18.5, 3.4, 0.9); sandbags(k, -4, -14, 3.6, 0.2); prop(k, 'jersey', -36.6, 0, -19.6, 0.9); prop(k, 'truck', -20, 0, -27.4, 2.3);
  prop(k, 'jersey', 28, 0, -7.4, 0.5); prop(k, 'jersey', 30.6, 0, -8.6, 0.4); prop(k, 'crate', -2.6, 0, -8.8, 0.3); prop(k, 'crate', -20.6, 0, 22.4, 0.6);
  const a = pole(k, -32.6, -13.4, 7.6, 1, 0.8), b = pole(k, -19.4, -18.6, 7.6, 1, 0.2), c = pole(k, -25.4, 10.6, 7.6, 1, 1.4), d = pole(k, 3.8, -33.8, 7.6, 1, -0.2); wire(k.c, a, b, 0.7, 2); wire(k.c, a, c, 0.9, 2); wire(k.c, b, d, 0.9, 2);
  k.prop('buoy', 33, 0, 31, 0.3, 1.2); k.prop('buoy', 30.6, 0, 33, 1.3, 1);
  k.loot(-19.6, 0, 13.4, 1); k.loot(12, 0, -12.6, 1); k.loot(-11, 0, -27.6, 1); k.loot(-19.4, 0, -11.4, 1); k.loot(4, 0, 28, 1);
  void T;
}
