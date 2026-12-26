/** Int Bhata: trench kiln with its 30 m chimney, fields of stacked brick, coal, sheds and a loading truck. */
import type { Mat } from '../types';
import { hut } from './jele';
import { K, bulb, leanto, pole, prop, sandbags, wire } from './kit';

const pi = Math.PI;

function kiln(k: K) {
  const A = 12, R = 8.2, t = 0.9, H = 2.4, I = 3.5, m: Mat = 'brick';
  // outer wall, straight runs with loading doors
  const run = (z: number, gaps: number[]) => { let x0 = -A; for (const g of [...gaps, 99]) { const x1 = g > 90 ? A : g - 0.9; if (x1 - x0 > 0.05) k.box((x0 + x1) / 2, 0, z, x1 - x0, H, t, m); if (g < 90) { k.box(g, 0, z, 0, 0, 0, m, { solid: false, tint: -1 }); k.at(g, 0, z + (Math.sign(z) * t) / 2, z > 0 ? 0 : pi).door(0, 0, 0, 1.8, t); for (const s of [-1, 1]) k.deco(g + s * 1.0, 0, z + Math.sign(z) * (t / 2 + 0.05), 0.24, H, 0.14, 'brickDark'); } x0 = g + 0.9; } };
  run(R - t / 2, [-8.4, 7]); run(-R + t / 2, [-6, 1.8]);
  const N = 6, rm = R - t / 2, sl = 2 * rm * Math.tan(pi / N / 2) + 0.24;
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) { const a = -pi / 2 + ((i + 0.5) * pi) / N, x = s * (A + Math.cos(a) * rm), z = Math.sin(a) * rm; if ((s > 0 && i === 3) || (s < 0 && i === 2)) continue; k.box(x, 0, z, sl, H, t, m, { rot: s > 0 ? pi / 2 - a : -(pi / 2 - a) }); }
  // sloping earth bank that carries the wall
  for (const s of [-1, 1]) for (const [a, b] of s > 0 ? [[-7.2, -2.5], [0.1, 5.8]] : [[-4.8, 0.6], [3, 11]]) k.ramp((a + b) / 2, 0, s * (R + 0.85), b - a, H * 0.5, 1.7, 'sandbag', { rot: s > 0 ? pi : 0, text: '#earth', tint: 0.78 });
  // island between the trenches
  k.box(0, 0, 0, A * 2, H, I * 2, m); for (const s of [-1, 1]) k.cyl(s * A, 0, 0, I, H, m);
  k.deco(0, H, 0, A * 2, 0.04, I * 2 - 0.1, 'sandbag', { text: '#earth', tint: 0.82 });
  // filled chambers bridge the trench
  const tw = R - t - I, tz = I + tw / 2;
  k.box(-1.2, 0, tz, 5.4, H, tw, m, { text: '#stack', tint: 0.98 }); k.box(7.4, 0, -tz, 4.6, H, tw, m, { text: '#stack', tint: 0.98 }); k.box(-10.6, 0, -tz, 2.6, H, tw, m, { text: '#stack', tint: 0.98 });
  for (const [x, z, w] of [[-1.2, tz, 5.4], [7.4, -tz, 4.6], [-10.6, -tz, 2.6]]) k.deco(x, H, z, w, 0.05, tw + 0.1, 'sandbag', { text: '#earth', tint: 0.8 });
  // half-emptied stacks standing in the trench as cover
  for (const [x, z, w, h, d] of [[4.4, tz + 0.7, 1.6, 1.4, 1.2], [-6, tz - 0.9, 1.4, 1.1, 1.2], [-3.6, -tz - 0.8, 1.6, 1.4, 1.3], [3.2, -tz + 0.9, 1.4, 1.1, 1.2], [10.4, tz + 0.6, 1.4, 1.5, 1.3]]) k.box(x, 0, z, w, h, d, m, { text: '#stack' });
  // ramps to the firing floor
  k.ramp(-1.2, 0, R + 2.0, 2.6, H, 4, 'sandbag', { rot: pi, text: '#earth', tint: 0.82 }); k.ramp(9.8, 0, tz - 0.9, 1.3, H, 3.4, 'wood', { rot: -pi / 2 * 1, text: '#plank' });
  k.prop('chimney', 0, H - 0.1, 0, 0, 1, { a: [30, 2.05, 1.12] });
  k.cyl(0, H, 0, 2.75, 2.8, m, { tint: -1 }); k.cyl(0, H + 2.8, 0, 1.95, 9, m, { tint: -1 }); k.cyl(0, H + 11.8, 0, 1.65, 9, m, { tint: -1 }); k.cyl(0, H + 20.8, 0, 1.35, 9.2, m, { tint: -1 });
  for (let i = 0; i < 10; i++) for (const z of [-2.4, 2.4]) if (Math.abs(-11 + i * 2.4) > 3.4) { k.cyl(-11 + i * 2.4, H + 0.04, z, 0.2, 0.09, 'metalRust', { solid: false }); }
  // stokers' shade with coal
  const s = k.at(-8.2, H, 0.2); for (const x of [-1.7, 1.7]) for (const z of [-1.5, 1.5]) s.box(x, 0, z, 0.12, z > 0 ? 2.2 : 2.6, 0.12, 'bamboo', { text: '#grain' }); s.at(0, 2.16, 0).ramp(0, 0, 0, 4.2, 0.45, 3.9, 'tinRust', { rot: pi, text: '#sheet' });
  s.prop('coal', 0.7, 0.04, -0.6, 0, 1, { a: [1.8, 0.6, 1.6] }); prop(s, 'barrel', -1.2, 0.04, -0.9); s.loot(-0.4, 0.04, 0.9, 3); k.loot(6.4, H, 0.6, 2);
  k.loot(-5.4, 0, -tz, 2); k.loot(9, 0, tz + 0.2, 2); k.loot(-8.6, 0, tz - 0.4, 1);
  k.keepRect(0, 0, 42, 18, 1.5);
}

export function bhata(k: K) {
  kiln(k.at(0, 0, -1.5, 0.16));
  // ---- raw brick rows: long low walls with straw caps, lanes 1.7 m wide
  const row = (f: K, x: number, z: number, len: number, h: number, fired: boolean, cap: boolean) => { f.box(x, 0, z, len, h, 0.95, fired ? 'brick' : 'concreteDark', { text: '#stack', tint: fired ? 1 : 1.12 }); if (cap) f.prop('strawcap', x, h + 0.02, z, 0, 1, { a: [len, 0.95] }); };
  const S = k.at(2, 0, 20, 0.1); let q = 0;
  for (let r = 0; r < 4; r++) for (let i = 0; i < 4 - (r > 2 ? 2 : 0); i++) { const len = [5.4, 4.2, 6, 4.8][(r + i * 2) % 4], x = -12 + i * 7.4 + (r % 2) * 2.6 + (r > 2 ? 5 : 0), z = -6 + r * 2.7; if (Math.abs(x + 3) < 3.4 && r === 0) continue; row(S, x, z, len, [1.55, 1.2, 1.75, 1.4][(q * 3 + r) % 4], q % 5 === 0, q % 3 !== 1); q++; }
  const Nn = k.at(13, 0, -21, -0.25);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 2; i++) { row(Nn, -4 + i * 6.6 + (r % 2) * 1.8, -3.4 + r * 2.8, [5, 4.4, 5.6][(r + i) % 3], [1.6, 1.25, 1.75][(r * 2 + i) % 3], (r + i) % 3 === 2, (r + i) % 2 === 0); }
  S.keepRect(0, -1, 32, 14, 0); Nn.keepRect(0, 0, 15, 10, 0);
  for (const [x, z, r] of [[-19.6, 10.6, 0.3], [-17.8, 12.4, 0.9], [21.6, 8.4, 0.2], [23.2, 6.4, 1.1], [16.4, -10.8, 0.4], [-16.4, -13.4, 0.2], [-24, 4.6, 0.6]]) prop(k, 'bricks', x, 0, z, r, 1.1);
  // ---- mud and coal
  k.prop('mudheap', -23.6, 0, 12.6, 0, 1, { a: [3, 2] }); k.cyl(-23.6, 0, 12.6, 2.3, 0.9, 'sandbag', { tint: -1 }); k.cyl(-23.6, 0, 12.6, 1.3, 1.6, 'sandbag', { tint: -1 }); k.keep(-23.6, 12.6, 4);
  k.prop('mudheap', 24.6, 0, -3.4, 1, 1, { a: [2.4, 1.6] }); k.cyl(24.6, 0, -3.4, 1.8, 0.8, 'sandbag', { tint: -1 }); k.keep(24.6, -3.4, 3.4);
  k.prop('coal', -12.4, 0, -18.4, 0.5, 1, { a: [4.6, 1.7, 5] }); k.hide(-12.4, 0, -18.4, 3.2, 0.95, 3.6, 'concrete', { rot: 0.5 }); k.keep(-12.4, -18.4, 3.6);
  // ---- workers' line and the counting office
  const W = (x: number, z: number, r: number, wall: Mat, d: string, tier: 1 | 2) => hut(k.at(x, 0, z, r), { w: 5.4, d: 4, wall, roof: 'tinRust', bays: [d, '.W', '.W', 'W.'], fit: tier === 2 ? 0 : 2, tier });
  W(-23.4, -7.4, 1.35, 'tinRust', '.D.', 1); W(-20.4, -14.2, 1.0, 'bamboo', 'WD', 2); W(24, -12, -1.05, 'tinBlue', '.D.', 2);
  const O = k.at(-4.4, 0, -24.2, 0.05); O.box(0, -0.2, 0, 5, 0.42, 4, 'concreteDark'); O.box(0, 0.22, -1.8, 4.6, 2.5, 0.2, 'brick'); for (const s of [-1, 1]) O.box(s * 2.2, 0.22, 0.1, 0.2, 2.5, 3.6, 'brick'); O.box(-1.3, 0.22, 1.8, 1.6, 2.5, 0.2, 'brick'); O.box(1.7, 0.22, 1.8, 0.8, 2.5, 0.2, 'brick'); O.box(0.4, 2.52, 1.8, 1.8, 0.2, 0.2, 'brick'); O.door(0.4, 0.22, 1.9, 1.8, 0.2); leanto(O, 0, 2.72, 0.1, 5.2, 4.8, 0.7, 'tinRust'); O.deco(0, 2.05, 1.94, 0.01, 0.01, 0.01, 'brick', { tint: -1 }); O.deco(-1.3, 2.0, 1.93, 1.5, 0.5, 0.06, 'signage', { text: 'ইটভাটা অফিস' }); prop(O, 'desk', -1.1, 0.22, -0.9, 0); bulb(O, 0, 2.7, 0, 0.3); O.loot(1.2, 0.22, -0.6, 2); O.keep(0, 0, 3.6);
  prop(k, 'truck', 6.6, 0, -13.8, 1.9); prop(k, 'cart', -9.4, 0, 9.8, 0.5); prop(k, 'cart', 15.6, 0, 9.6, 2.2); prop(k, 'cart', 2.4, 0, -12.4, 1.3); prop(k, 'barrel', -18.8, 0, -4.4); prop(k, 'drums', 20, 0, -7.4, 0.2); prop(k, 'tubewell', -25, 0, -1.4, 0.2); prop(k, 'cinder', 10.4, 0, 10.6, 0.7);
  sandbags(k, -4.8, -28.4, 3, 0.1); sandbags(k, 27, 0.6, 3, 1.5);
  const a = pole(k, 2.6, -26.6, 7.4, 1, 0), b = pole(k, -17, -9, 7.4, 1, 0.8), c = pole(k, 19.4, -4.6, 7.4, 1, -0.8); wire(k.c, a, b, 0.9, 2); wire(k.c, a, c, 0.9, 2);
  k.loot(-3.4, 0, 16.2, 1); k.loot(9.4, 0, 22.4, 2); k.loot(14, 0, -19.4, 1); k.loot(-14, 0, 24.6, 1); k.loot(21.4, 0, 3.4, 1);
}
