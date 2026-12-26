/** Rail Station "Kaldwip": colonial brick building, canopied platform, coaches, goods wagons, signal box, goods shed. */
import type { Mat } from '../types';
import { K, T, bulb, gable, pole, prop, rail, sandbags, stall, storey, wall, wire, type Look } from './kit';

const pi = Math.PI;

/** Passenger coach along local Z, floor 1.05 m, doors both sides near both ends. */
function coach(k: K, lo: Mat, up: Mat, o: { loot?: 1 | 2 | 3; plat?: 1 | -1 } = {}) {
  const L = 14.6, W = 2.9, f = 1.05, h = 2.35, Lk: Look = { wall: lo, trim: 'metal', wood: 'woodDark', plain: true };
  k.prop('bogies', 0, 0, 0, 0, 1, { a: [L, W] });
  k.hide(0, 0.45, 0, W - 0.2, 0.6, L - 0.2, 'metal'); k.box(0, f - 0.09, 0, W, 0.09, L, 'metal');
  for (const s of [-1, 1]) {
    const w = k.at((s * W) / 2, 0, 0, (s * pi) / 2);
    wall(w, L, f, h, 'CVVVVVVVC', Lk, 0.18);
    w.deco(0, f + 2.25, 0.02, L + 0.02, 0.22, 0.05, up); w.deco(0, f + 0.86, 0.02, L - 3.6, 0.09, 0.05, up); w.deco(0, f - 0.02, 0.02, L, 0.12, 0.05, 'metal');
    for (const q of [-1, 1]) { if (o.plat !== s) { w.box(q * (L / 2 - 0.82), -0.1, 0.17, 1.3, 0.82, 0.34, 'metal'); w.box(q * (L / 2 - 0.82), -0.1, 0.5, 1.3, 0.46, 0.34, 'metal'); } w.prop('rail', q * (L / 2 - 1.62), f, 0.08, pi / 2, 1, { a: [0.06, 1.7, 0], m: 'metal' }); }
  }
  for (const s of [-1, 1]) wall(k.at(0, 0, (s * L) / 2, s > 0 ? 0 : pi), W - 0.36, f, h, '.', Lk, 0.18);
  k.box(0, f + h, 0, W + 0.1, 0.12, L + 0.1, up); k.prop('coachRoof', 0, f + h + 0.12, 0, 0, 1, { a: [L + 0.2, W + 0.16, 0.42] });
  for (let i = 0; i < 5; i++) { const z = -4.4 + i * 2.2; prop(k, 'seat', i % 2 ? -0.72 : 0.72, f, z, i % 2 ? 0 : pi, 0.9); }
  bulb(k, 0, f + h, -3.6, 0.12, 0.8); bulb(k, 0, f + h, 3.6, 0.12, 0.8);
  k.loot(-0.3, f, -5.9, o.loot ?? 2); k.loot(0.3, f, 3.4, 1);
}
/** Covered goods van with both side doors slid open. */
function van(k: K, m: Mat, tier: 1 | 2 | 3) {
  const L = 8.4, W = 2.8, f = 1.1, h = 2.35;
  k.prop('bogies', 0, 0, 0, 0, 1, { a: [L, W] }); k.hide(0, 0.45, 0, W - 0.2, 0.65, L - 0.2, 'metal'); k.box(0, f - 0.1, 0, W, 0.1, L, 'wood');
  for (const s of [-1, 1]) {
    const w = k.at((s * W) / 2, 0, 0, (s * pi) / 2); wall(w, L, f, h, '.G.', { wall: m, trim: 'metal', wood: 'metal', plain: true }, 0.18);
    for (let i = 0; i < 7; i++) if (i !== 3) w.deco(-L / 2 + 0.35 + (i * (L - 0.7)) / 6, f, 0.03, 0.09, h, 0.07, 'metalRust');
    w.deco(-2.5, f + 0.06, 0.09, 2.3, 2.15, 0.06, m, { tint: 0.88 }); w.deco(-0.9, f + 2.28, 0.1, 5.4, 0.08, 0.09, 'metal');
    k.box((s * W) / 2 + s * 0.17, -0.1, 0, 0.34, 0.85, 1.7, 'wood'); k.box((s * W) / 2 + s * 0.5, -0.1, 0, 0.34, 0.47, 1.7, 'wood');
  }
  for (const s of [-1, 1]) k.box(0, f, (s * L) / 2 - s * 0.09, W - 0.36, h, 0.18, m);
  k.box(0, f + h, 0, W + 0.08, 0.1, L + 0.08, m); k.prop('coachRoof', 0, f + h + 0.1, 0, 0, 1, { a: [L + 0.2, W + 0.16, 0.36], m: 'tinGrey', tint: 0.7 });
  prop(k, 'crate', -0.7, f, -3.2, 0.1); prop(k, 'sacks', 0.3, f, 3.1, 0); prop(k, 'crate', 0.6, f, -3.0, 0.2, 0.8);
  k.loot(-0.2, f, -1.8, tier);
}

export function station(k: K) {
  const P = 0.9; // platform height
  // ---- track
  const x1 = -13.7, x2 = -19.2;
  k.prop('track', x1, 0, 0, 0, 1, { a: [66] }); k.prop('track', x2, 0, 0, 0, 1, { a: [58] });
  k.hide(x1, -0.1, 0, 2.7, 0.23, 66, 'concrete'); k.hide(x2, -0.1, 0, 2.7, 0.23, 58, 'concrete');
  prop(k.at(x1, 0.1, 33, pi), 'jersey', 0, -5, 0); // dead weight under the buffer stop
  for (const [x, z, r] of [[x1, 33.2, pi], [x1, -33.2, 0], [x2, 29.2, pi], [x2, -29.2, 0]]) { k.prop('buffer', x, 0.12, z, r); k.hide(x, 0.1, z, 2.5, 1.15, 0.4, 'metalRust'); }
  k.keepRect(-16.7, 0, 9, 68, 1);
  coach(k.at(x1, 0.12, -14.5), 'paintGreen', 'paintYellow', { loot: 2, plat: 1 }); coach(k.at(x1, 0.12, 1.4), 'paintGreen', 'paintYellow', { loot: 1, plat: 1 });
  { const l = k.at(x1, 0.12, 18.4); l.prop('loco', 0, 0, 0, pi); l.prop('bogies', 0, 0, 0, 0, 1, { a: [13, 2.8] }); l.hide(0, 0.4, 0, 2.7, 0.8, 12.6, 'metal'); l.hide(0, 1.2, 2.1, 1.95, 1.95, 7.6, 'metal'); l.hide(0, 1.2, -3.1, 2.72, 2.45, 2.8, 'metal'); l.hide(0, 1.2, -5.3, 1.9, 1.3, 1.6, 'metal'); }
  van(k.at(x2, 0.12, -21), 'paintRed', 2); van(k.at(x2, 0.12, -11.4), 'paintRed', 2);
  { // open coal wagon
    const c = k.at(x2, 0.12, -1.6), L = 8.4, W = 2.8; c.prop('bogies', 0, 0, 0, 0, 1, { a: [L, W] }); c.hide(0, 0.45, 0, W - 0.2, 0.65, L - 0.2, 'metal'); c.box(0, 1.0, 0, W, 0.1, L, 'metalRust');
    for (const s of [-1, 1]) { c.box((s * W) / 2 - s * 0.09, 1.1, 0, 0.18, 0.95, L, 'metalRust'); c.box(0, 1.1, (s * L) / 2 - s * 0.09, W - 0.36, 0.95, 0.18, 'metalRust'); for (let i = 0; i < 7; i++) c.deco((s * W) / 2 + s * 0.03, 1.1, -L / 2 + 0.3 + (i * (L - 0.6)) / 6, 0.07, 0.95, 0.1, 'metal'); }
    c.prop('coal', 0, 1.1, -1.5, 0, 1, { a: [2.4, 0.95, 5] }); c.hide(0, 1.1, -1.5, 2.2, 0.55, 4.6, 'concrete'); c.loot(0, 1.1, 2.6, 3); c.ramp(-W / 2 - 0.62, -0.12, 1.1, 1.24, 2.17, 3.1, 'wood', { text: '#plank' });
  }
  { const t = k.at(x2, 0.12, 9.2); t.prop('tanker', 0, 0, 0); t.prop('bogies', 0, 0, 0, 0, 1, { a: [8.8, 2.4] }); t.hide(0, 0.45, 0, 2.2, 0.5, 8.6, 'metal'); t.hide(0, 0.95, 0, 2.1, 2.25, 8.2, 'metal'); }
  van(k.at(x2, 0.12, 21), 'paintBlue', 2);

  // ---- platform
  k.box(-8, -0.3, 0, 8, P + 0.3, 52, 'brick', { text: '#worn' }); k.deco(-8, P, 0, 8.16, 0.05, 52.1, 'concrete', { text: '#pavers' }); k.deco(-11.86, P + 0.05, 0, 0.4, 0.012, 52, 'paintYellow');
  for (const s of [-1, 1]) k.ramp(-8, 0, s * 28, 8, P, 4, 'concrete', { rot: s > 0 ? pi : 0 });
  k.keepRect(-8, 0, 9, 60, 1);
  // canopy
  const C = k.at(-7.9, P, 0);
  for (let i = 0; i < 7; i++) { const z = -19.5 + i * 6.5; C.box(0, 0, z, 0.22, 3.3, 0.22, 'paintGreen'); C.deco(0, 0, z, 0.42, 0.5, 0.42, 'paintGreen'); C.prop('bracket', 0, 2.3, z, 0, 1, { a: [1.9, 0.95] }); C.deco(0, 3.22, z, 6.6, 0.12, 0.12, 'paintGreen'); if (i % 2) prop(C, 'bench', 0.62, 0, z + 1.6, pi / 2); bulb(C, 0, 3.3, z + 3.2, 0.25, 1.2); }
  gable(C, 0, 3.34, 0, 43, 7, 1.15, 'tinRust', { over: 0.2, rot: pi / 2 }); for (const s of [-1, 1]) C.prop('valance', s * 3.72, 2.93, 0, pi / 2, 1, { a: [43.4], m: 'plasterCream' });
  prop(C, 'trolley', -1.6, 0, -12.2, 0.4); prop(C, 'trolley', 1.6, 0, 14.6, -0.3); prop(C, 'crate', -1.4, 0, 8.4, 0.2); prop(C, 'crate', -0.5, 0, 8.7, 0.1, 0.8); prop(C, 'sacks', 1.4, 0, -17.4, 0.3); prop(C, 'sacks', -1.6, 0, 18.2, 1.4);
  C.loot(1.8, 0, -8, 1); C.loot(-1.8, 0, 4, 1); C.loot(1.6, 0, 19, 1);
  for (const z of [-23.6, 23.6]) { k.deco(-6, P + 1.35, z, 3.4, 1.1, 0.1, 'signage', { text: '!কালদ্বীপ' }); k.deco(-6, P + 1.35, z - 0.09, 3.4, 1.1, 0.06, 'signage', { text: '!কালদ্বীপ', rot: pi }); for (const s of [-1, 1]) k.box(-6 + s * 1.5, P, z - 0.05, 0.14, 1.5, 0.14, 'concrete'); }

  // ---- station building
  const B = k.at(0.6, 0, 0, pi / 2), Lk: Look = { wall: 'brick', trim: 'plasterCream', wood: 'paintGreen' }; // front looks at the forecourt (+X world)
  const W = 21, D = 8.4;
  B.box(0, -0.2, 0, W + 0.3, P + 0.2, D + 0.3, 'concreteDark'); B.deco(0, P, 0, W - 2 * T, 0.02, D - 2 * T, 'tile');
  wall(B.at(0, 0, D / 2), W, P, 3.4, 'WWDCDWW', Lk); wall(B.at(0, 0, -D / 2, pi), W, P, 3.4, 'WDWCWDW', Lk); wall(B.at(-W / 2, 0, 0, -pi / 2), D - 2 * T, P, 3.4, 'W.W', Lk); wall(B.at(W / 2, 0, 0, pi / 2), D - 2 * T, P, 3.4, 'W.W', Lk);
  for (const s of [-1, 1]) wall(B.at(s * 4.5, 0, 0, (s * pi) / 2), D - 2 * T, P, 3.4, '.D.', { ...Lk, wall: 'plasterCream', plain: true }, 0.2);
  gable(B, 0, P + 3.4, 0, W, D, 2.5, 'tinRust', { end: 'brick', over: 0.6 });
  B.prop('cornice', 0, P + 3.4, 0, 0, 1, { a: [W, D], m: 'plasterCream' });
  // entrance gable, clock and steps
  B.box(0, P + 3.4, D / 2 + 0.05, 5, 1.1, 0.24, 'brick', { solid: false }); B.prop('pediment', 0, P + 4.5, D / 2 + 0.05, 0, 1, { a: [5, 1.9], m: 'brick', t: '১৯২৮' }); B.deco(0, P + 3.05, D / 2 + 0.12, 5.4, 0.85, 0.12, 'signage', { text: '!কালদ্বীপ রেল স্টেশন' });
  B.box(0, 0, D / 2 + 0.95, 12.6, 0.45, 1.6, 'concrete'); B.box(0, 0, D / 2 + 2.0, 13.4, 0.22, 0.7, 'concrete'); B.box(0, 0.45, D / 2 + 0.5, 11.8, 0.23, 0.7, 'concrete');
  B.at(0, 0, -D / 2).prop('clock', 0, P + 2.5, -0.13, pi, 1, { a: [0.42] });
  prop(B, 'bench', -2.8, P, 2.6, 0); prop(B, 'bench', 2.8, P, 2.6, 0); prop(B, 'bench', -2.8, P, -2.6, pi); prop(B, 'counter', 6.4, P, -0.8, -pi / 2); prop(B, 'locker', 9.9, P, 1.4, -pi / 2); prop(B, 'desk', 8.4, P, 0.2, -pi / 2); prop(B, 'rack', 9.8, P, -3.3, pi / 2 * 2, 1, { a: [1] });
  prop(B, 'desk', -7.6, P, 0.6, pi / 2); prop(B, 'sofa', -9.6, P, 1.2, pi / 2, 0.9); prop(B, 'locker', -9.9, P, -1.4, pi / 2, 1, { m: 'woodDark' }); prop(B, 'rack', -5.1, P, -3.3, pi, 1, { a: [0] });
  for (const x of [-7.5, 0, 7.5]) bulb(B, x, P + 3.4, 0, 0.6, 1.3); B.loot(-8.6, P, -2.6, 2); B.loot(8.9, P, 2.8, 2); B.loot(0, P, -1.2, 1); B.keepRect(0, 0, W, D + 4, 1.5);

  // ---- goods shed
  const G = k.at(17, 0, -21, 0.35);
  G.box(0, -0.2, 0, 13.4, 0.45, 8.9, 'concreteDark'); storey(G, 13, 8.5, 0.25, 3.6, ['.G.G.', '.w.w.', '.D.', 'w.w'], { wall: 'brick', trim: 'plasterCream', wood: 'woodDark' }); gable(G, 0, 3.85, 0, 13, 8.5, 2.2, 'tinRust', { end: 'tinRust', over: 0.7 }); G.prop('truss', 0, 3.7, 0, 0, 1, { a: [12.6, 8, 2.1, 5], m: 'wood' });
  G.deco(0, 2.7, 4.33, 4.6, 0.7, 0.1, 'signage', { text: 'মালগুদাম' });
  prop(G, 'sacks', -4.8, 0.25, -3, 0.1); prop(G, 'sacks', -2.9, 0.25, -3.2, 0); prop(G, 'crate', 5, 0.25, -3, 0.2); prop(G, 'crate', 5.1, 1.25, -3, 0.5, 0.8); prop(G, 'crate', 3.8, 0.25, -3.2, 0.05); prop(G, 'barrel', 5.7, 0.25, 0.6); prop(G, 'crate', 0.2, 0.25, 0.2, 0.7, 1.1); prop(G, 'boxes', -5.2, 0.25, 2.8, 0.2);
  bulb(G, -3, 3.9, 0, 0.6, 1.4); bulb(G, 3, 3.9, 0, 0.6, 1.4); G.loot(-3.8, 0.25, -1.4, 2); G.loot(4.6, 0.25, -1.2, 2); G.loot(0.4, 0.25, -3, 1); G.keepRect(0, 0, 13, 8.5, 1.5);

  // ---- signal box: brick base, glazed cabin on top
  const S = k.at(-6.4, 0, 33.4, pi / 2 * 0);
  S.box(0, 0, 0, 4.4, 2.8, 4, 'brick'); S.box(0, 2.8, 0.55, 5.8, 0.18, 5.8, 'wood'); storey(S.at(0, 2.98, 0), 4.4, 4, 0, 2.6, ['V.D', 'VVV', 'VV', 'VV'], { wall: 'paintGreen', trim: 'plasterWhite', wood: 'paintGreen', plain: true }, 0.18);
  gable(S, 0, 5.58, 0, 4.4, 4, 1.2, 'tinRust', { end: 'paintGreen' }); prop(S.at(0, 2.98, 0), 'lever', 0, 0, -1.4); bulb(S, 0, 5.58, 0, 0.3); S.loot(0.4, 2.98, 0.6, 3);
  S.ramp(4.35, 0, 1.45, 1.3, 2.98, 4.3, 'wood', { rot: -pi / 2, text: '#steps' });
  rail(S.at(-0.4, 2.98, 3.4), 5, 'paintGreen'); rail(S.at(-2.86, 2.98, 2.7, pi / 2), 1.4, 'paintGreen'); rail(S.at(2.86, 2.98, 2.8, pi / 2), 1.2, 'paintGreen'); S.deco(0, 5.0, 2.12, 2.6, 0.5, 0.06, 'signage', { text: '!কেবিন দক্ষিণ' }); S.keep(1, 0, 5);

  // ---- yard
  k.prop('watertower', 27.6, 0, 7.6, 0.4, 1, { a: [6.4, 2, 2.3] }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.at(27.6, 0, 7.6, 0.4).box(a * 1.95, 0, b * 1.95, 0.25, 6.4, 0.25, 'metal', { tint: -1 }); k.cyl(27.6, 6.4, 7.6, 2.1, 2.9, 'metal', { tint: -1 }); k.keep(27.6, 7.6, 3.4);
  for (const [x, z, u] of [[-11.2, 30.4, 1], [-16.8, -31.2, 0], [-22.4, 27.4, 0]]) { k.prop('semaphore', x, 0, z, u ? 0 : pi, 1, { a: [u] }); k.hide(x, 0, z, 0.4, 6.4, 0.4, 'metal'); }
  prop(k, 'sleepers', -23.2, 0, -14, 0.1); prop(k, 'sleepers', -23.6, 0, 3.6, 1.4); prop(k, 'pipes', -24.4, 0, 14.6, 0.2); prop(k, 'cinder', -23.2, 0, -4.8, 0.4);
  prop(k, 'sleepers', 6.4, 0, -20.4, 0.7);
  stall(k, 15.4, 9.6, -1.9, 2.6, 'clothRed', 2); stall(k, 16.4, 13.4, -1.6, 2.4, 'clothBlue', 0); prop(k, 'rickshaw', 11.6, 0, 5.6, 1.4); prop(k, 'rickshaw', 11.4, 0, 7.2, 1.6); prop(k, 'rickshaw', 18.8, 0, -4.2, -0.4); prop(k, 'bench', 13, 0, 11.6, 0.3); prop(k, 'pickup', 21.6, 0, -8.4, 1.25, 1, { t: 'white' });
  // staff quarter
  const Q = k.at(14.6, 0, 24, -2.5); Q.box(0, -0.2, 0, 8.3, 0.45, 6.3, 'concreteDark'); storey(Q, 8, 6, 0.25, 2.8, ['WDW', '.D.', 'W.', '.W'], { wall: 'plasterCream', trim: 'plasterWhite', wood: 'paintGreen' }); gable(Q, 0, 3.05, 0, 8, 6, 1.7, 'tinRust', { end: 'plasterCream' }); wall(Q.at(1, 0, 0, pi / 2), 5.56, 0.25, 2.8, 'D..', { wall: 'plasterCream', trim: 'plasterWhite', wood: 'paintGreen', plain: true }, 0.18);
  prop(Q, 'bed', 3.2, 0.25, -1.6, 0); prop(Q, 'locker', -3.5, 0.25, 1.6, pi / 2, 1, { m: 'woodDark' }); prop(Q, 'table', -2.7, 0.25, -2.1, 0, 0.9); bulb(Q, -1.6, 3.05, 0, 0.3); bulb(Q, 2.6, 3.05, 0, 0.3); Q.loot(2.2, 0.25, 0.6, 1); Q.loot(-2.4, 0.25, -0.8, 1); Q.keepRect(0, 0, 8, 6, 1.4);
  k.prop('laundry', 19.6, 0, 18.4, 0.5, 1, { a: [4.4, 2] }); prop(k, 'tubewell', 8.6, 0, 19.4, 0.3);
  const a = pole(k, 31, -2.6, 7.6, 1, -pi / 2), b = pole(k, 11.6, -9.6, 7.6, 1, -pi / 2), c = pole(k, 10.2, 16.4, 7.6, 1, -pi / 2), d = pole(k, -4.2, 29.4, 7.6, 0); wire(k.c, a, b, 0.8, 3); wire(k.c, b, c, 0.9, 3); wire(k.c, c, d, 0.7, 3);
  sandbags(k, 29.4, 2.2, 3.4, 1.5); sandbags(k, 7.4, 31.4, 3.4, 0.1); prop(k, 'jersey', 24.6, 0, 15.6, 0.6); prop(k, 'jersey', 26, 0, -15.4, 1.3);
  k.loot(16.6, 0, 8, 1); k.loot(-23.4, 0, -9.4, 1); k.loot(25.2, 0, 7.4, 1);
  k.keepRect(16, 1, 26, 14, 0);
}
