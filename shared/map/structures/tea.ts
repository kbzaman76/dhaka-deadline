/** Cha Bagan: planter's bungalow with a deep veranda, the tea factory, a lookout and a water tower. */
import { K, T, bulb, gable, pole, prop, rail, sandbags, slabHole, storey, wall, wire, zigzag, type Look } from './kit';

const pi = Math.PI;

function bungalow(k: K) {
  const w = 12.4, d = 7.2, v = 2.4, P = 0.8, H = 3, W = w + v * 2, D = d + v * 2, L: Look = { wall: 'plasterCream', trim: 'plasterWhite', wood: 'paintGreen', plain: true };
  k.box(0, -0.4, 0, W, P + 0.4, D, 'brick'); k.deco(0, P, 0, W + 0.12, 0.05, D + 0.12, 'wood');
  k.box(0, 0, D / 2 + 0.55, 4.2, 0.4, 1.1, 'concrete'); k.box(0, 0, -D / 2 - 0.4, 2, 0.4, 0.8, 'concrete'); k.box(W / 2 + 0.4, 0, 0, 0.8, 0.4, 2, 'concrete');
  storey(k, w, d, P, H, ['WDWDWDW', 'W.D.W', 'WD', '.D.'], L);
  for (const s of [-1, 1]) wall(k.at(s * 2.3, 0, 0, (s * pi) / 2), d - 2 * T, P, H, s > 0 ? 'D..' : '..D', L, 0.18);
  // veranda posts, frieze and rails
  const nx = 7, nz = 5;
  for (const s of [-1, 1]) for (let i = 0; i < nx; i++) { const x = -W / 2 + 0.18 + (i * (W - 0.36)) / (nx - 1); k.box(x, P, s * (D / 2 - 0.18), 0.18, H, 0.18, 'plasterWhite', { text: '#grain', solid: false }); }
  for (const s of [-1, 1]) for (let i = 1; i < nz - 1; i++) k.box(s * (W / 2 - 0.18), P, -D / 2 + 0.18 + (i * (D - 0.36)) / (nz - 1), 0.18, H, 0.18, 'plasterWhite', { text: '#grain', solid: false });
  for (const s of [-1, 1]) { k.prop('valance', 0, P + H - 0.42, s * (D / 2 - 0.12), 0, 1, { a: [W - 0.3], m: 'plasterWhite' }); k.prop('valance', s * (W / 2 - 0.12), P + H - 0.42, 0, pi / 2, 1, { a: [D - 0.3], m: 'plasterWhite' }); }
  const st = (W - 0.36) / (nx - 1);
  for (const i of [0, 1, 4, 5]) rail(k.at(-W / 2 + 0.18 + st * (i + 0.5), P, D / 2 - 0.18), st - 0.2, 'plasterWhite', 0.85, 1);
  for (const i of [0, 1, 4, 5]) rail(k.at(-W / 2 + 0.18 + st * (i + 0.5), P, -D / 2 + 0.18), st - 0.2, 'plasterWhite', 0.85, 1);
  // hipped tile roof; hidden wedges follow the four slopes
  const rise = 3.4, ov = 0.7, y = P + H; k.prop('hip', 0, y, 0, 0, 1, { a: [W, D, rise, ov], m: 'tile' });
  k.ramp(0, y, D / 4, W - D * 0.45, rise, D / 2, 'tile', { tint: -1, rot: pi }); k.ramp(0, y, -D / 4, W - D * 0.45, rise, D / 2, 'tile', { tint: -1 });
  for (const s of [-1, 1]) k.ramp(s * (W / 2 - D * 0.1125), y, 0, D * 0.55, rise * 0.45, D * 0.225, 'tile', { tint: -1, rot: (-s * pi) / 2 });
  k.box(3.6, y + 1.4, -1.6, 0.8, 3, 0.8, 'brick', { solid: false }); k.deco(3.6, y + 4.4, -1.6, 1, 0.16, 1, 'plasterWhite');
  prop(k, 'desk', 0, P, -1.9, 0); prop(k, 'rack', -1.75, P, -2.9, 0, 1, { a: [1] }); prop(k, 'sofa', -4.4, P, 2.6, pi); prop(k, 'table', -4.3, P, 0.7, 0, 0.8); prop(k, 'locker', -5.7, P, -1.2, pi / 2, 1, { m: 'woodDark' }); prop(k, 'bed', 5.2, P, -2.1, 0, 1, { a: [4] }); prop(k, 'locker', 2.75, P, -2.6, pi / 2, 1, { m: 'woodDark' });
  prop(k, 'bench', -6.6, P, D / 2 - 1.7, 0.1); prop(k, 'table', 6.4, P, D / 2 - 1.3, 0, 0.8); k.prop('pots', -W / 2 + 0.9, P, D / 2 - 0.6, 0, 1, { a: [2.2] }); k.prop('pots', 5.6, P, D / 2 - 0.55, 0, 1, { a: [2.2] });
  for (const x of [-4.2, 0, 4.2]) bulb(k, x, y, 0, 0.5, 1.2); for (const x of [-5, 0, 5]) bulb(k, x, y, D / 2 - 1.2, 0.35, 0.8);
  k.loot(0, P, 0.8, 2); k.loot(-3.4, P, -2.4, 2); k.loot(4, P, 0.4, 3); k.loot(-7.2, P, -2, 1); k.keepRect(0, 0, W, D, 2);
}

function factory(k: K) {
  const w = 21, d = 9.4, H = 5.3, L: Look = { wall: 'plasterWhite', trim: 'plasterWhite', wood: 'paintGreen', plain: true };
  k.box(0, -0.3, 0, w + 0.5, 0.55, d + 0.5, 'concreteDark');
  storey(k, w, d, 0.25, H, ['WWG.WWW', 'W.WDW.W', 'WGW', 'W.W'], L, 0.24);
  for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const x = -9 + i * 3; if (s > 0 && Math.abs(x + 3) < 3.6) continue; k.prop('win', x, 3.65, s * (d / 2), s > 0 ? 0 : pi, 1, { a: [1.1, 1.05, 0, 1], m: 'paintGreen' }); }
  gable(k, 0, 0.25 + H, 0, w, d, 2.2, 'tinGreen', { end: 'plasterWhite', over: 0.6 });
  // ridge vent
  for (const s of [-1, 1]) k.deco(0, 0.25 + H + 1.85, s * 0.8, w * 0.7, 0.75, 0.06, 'tinGrey', { text: '#shutter' }); gable(k, 0, 0.25 + H + 2.6, 0, w * 0.72, 1.7, 0.5, 'tinGreen', { over: 0.25, end: 'tinGrey', solid: false });
  k.prop('truss', 0, 0.2 + H, 0, 0, 1, { a: [w - 0.6, d - 0.6, 2.1, 7], m: 'metal' });
  k.deco(-3, 3.2, d / 2 + 0.07, 6.4, 0.95, 0.12, 'signage', { text: 'কালদ্বীপ চা কারখানা' });
  // loft over the east end, reached by a stair along the back wall
  const y = 3.25, x0 = 4.2, x1 = w / 2 - 0.24; slabHole(k, y - 0.18, 0.18, x0, x1, -d / 2 + 0.24, d / 2 - 0.24, x0, x0, 0, 0, 'wood');
  k.ramp(x0 - 2.15, 0.25, -d / 2 + 0.24 + 0.7, 1.35, y - 0.25, 4.3, 'wood', { rot: pi / 2, text: '#steps' }); k.prop('railslope', x0 - 4.3, 0.25, -d / 2 + 1.6, pi / 2, 1, { a: [4.3, 3], m: 'wood' }); rail(k.at(x0 + 0.05, y, 0.8, pi / 2), d - 2.1 - 0.6, 'wood');
  for (const z of [-1.4, 3]) k.box(x0 + 0.1, 0.25, z, 0.18, y - 0.43, 0.18, 'wood');
  k.prop('teaRack', -5.6, 0.25, -2.6, 0, 1, { a: [5] }); k.hide(-5.6, 0.25, -2.6, 5, 0.95, 1.2, 'wood'); k.prop('teaRack', -6.4, 0.25, 0.4, 0, 1, { a: [4] }); k.hide(-6.4, 0.25, 0.4, 4, 0.95, 1.2, 'wood');
  prop(k, 'machine', 0.4, 0.25, 2.2, 0.2); prop(k, 'machine', 2.6, 0.25, 0.2, 0.7); prop(k, 'machine', 6.6, 0.25, 2.4, 0.1); prop(k, 'sacks', 8.6, 0.25, -2.8, 0); prop(k, 'crate', 9.5, 0.25, 0.4, 0.1); prop(k, 'crate', 8.4, 0.25, 0.3, 0.3, 0.85); prop(k, 'sacks', 6.6, y, 2.6, 0.2); prop(k, 'crate', 9.4, y, 3.4, 0.1); prop(k, 'boxes', 9.2, y, -3.6, 0.3);
  for (const x of [-7, -1, 5]) bulb(k, x, 0.2 + H, 0.8, 0.8, 1.6); bulb(k, 7.4, y - 0.18, 0, 0.3, 1.2);
  k.loot(-8.2, 0.25, 2.6, 1); k.loot(4.6, 0.25, 2.6, 1); k.loot(7.6, y, -0.6, 3); k.loot(-3, 0.25, -0.9, 2); k.keepRect(0, 0, w, d, 1.8);
}

export function tea(k: K) {
  bungalow(k.at(5.6, 0, -11.4, -0.06));
  factory(k.at(4, 0, 12.6, 0.05));
  // ---- lookout on stilts
  const L = k.at(-17.4, 0, -10, 0.5), H = 5; for (const sx of [-1, 1]) for (const sz of [-1, 1]) L.box(sx * 1.45, -0.6, sz * 1.45, 0.2, H + 2.9, 0.2, 'woodDark', { text: '#grain' });
  L.box(0, H - 0.14, 0, 3.4, 0.14, 3.4, 'wood'); for (const [x, z, r, l] of [[0, 1.55, 0, 3.1], [1.55, 0, pi / 2, 3.1], [0, -1.55, 0, 3.1]]) L.box(x, H, z, l, 0.9, 0.18, 'bamboo', { rot: r }); gable(L, 0, H + 2.3, 0, 3, 3, 1.3, 'thatch', { over: 0.45, end: 'bamboo' }); L.prop('truss2', 0, 0.6, 1.4, 0, 1, { a: [2.8, 3.6, 2.8], m: 'woodDark' }); L.prop('truss2', 0, 0.6, -1.4, 0, 1, { a: [2.8, 3.6, 2.8], m: 'woodDark' });
  zigzag(L.at(-3, 0, 0.8), 2, H / 2, 1.25, 'wood', { frame: 'woodDark' }); L.loot(0.4, H, 0, 3); bulb(L, 0, H + 2.3, 0, 0.2); L.keep(-1.4, 0, 5);
  // ---- water tower, gate, yard
  k.prop('watertower', 19.4, 0, 0.6, 0.2, 1, { a: [5.6, 1.7, 2], m: 'tinBlue' }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.at(19.4, 0, 0.6, 0.2).box(sx * 1.66, 0, sz * 1.66, 0.24, 5.6, 0.24, 'metal', { tint: -1 }); k.cyl(19.4, 5.6, 0.6, 1.8, 2.6, 'metal', { tint: -1 }); k.keep(19.4, 0.6, 3);
  const G = k.at(-17.6, 0, 12.4, -0.95); for (const s of [-1, 1]) { G.box(s * 2.9, 0, 0, 0.8, 3.1, 0.8, 'brick'); G.deco(s * 2.9, 3.1, 0, 1, 0.16, 1, 'plasterCream'); G.box(s * 5, 0, 0, 3.4, 1.05, 0.3, 'brick'); G.deco(s * 5, 1.05, 0, 3.5, 0.1, 0.42, 'plasterCream'); } G.deco(0, 3.3, 0, 5.6, 0.95, 0.12, 'signage', { text: 'কালদ্বীপ চা বাগান' }); G.deco(0, 3.3, -0.12, 5.6, 0.95, 0.1, 'signage', { text: 'কালদ্বীপ চা বাগান', rot: pi }); G.keep(0, 0, 6);
  prop(k, 'pickup', -8.4, 0, 0.6, 1.9); prop(k, 'cart', -2.4, 0, 3.8, 1.3); prop(k, 'sacks', -8.2, 0, 7.4, 0.3); prop(k, 'crate', 16.6, 0, 7.6, 0.2); prop(k, 'crate', 17.8, 0, 7.9, 0.5, 0.85); prop(k, 'drums', -8.6, 0, 16.4, 0.3); prop(k, 'tubewell', 15.4, 0, -2.4, 0.3); prop(k, 'bench', -5.4, 0, -4.4, 1.2); prop(k, 'pipes', 13.6, 0, 20.4, 1.5);
  sandbags(k, -11.4, 9.4, 3.2, 0.5); sandbags(k, 9, 1.4, 3.2, 0.1); sandbags(k, -5.6, -18.8, 3, 0.2); k.prop('laundry', 16.4, 0, -15.6, -1.3, 1, { a: [4.4, 6] });
  // brick kerbs around the lawn double as crouch cover
  for (const [x, z, l, r] of [[-7.6, -9.6, 5, pi / 2], [-1.4, -1.2, 5, 0], [12.6, -0.6, 4, 0]]) { k.box(x, 0, z, l, 0.7, 0.4, 'brick', { rot: r }); k.deco(x, 0.7, z, l + 0.1, 0.08, 0.5, 'plasterCream', { rot: r }); }
  const a = pole(k, -14.6, 5.6, 7.4, 1, pi / 2), b = pole(k, -9.4, -14.4, 7.4, 1, pi / 2), c = pole(k, 17, 4.4, 7.4, 1, -pi / 2); wire(k.c, a, b, 0.9, 2); wire(k.c, a, c, 1.2, 2); k.prop('lampPost', -3.2, 0, -3, 0, 1, { a: [3.2] }); k.hide(-3.2, 0, -3, 0.2, 3, 0.2, 'metal');
  k.loot(-9.6, 0, 3.4, 1); k.loot(18.4, 0, 9.8, 1); k.loot(-13.6, 0, -18, 1); k.loot(9.6, 0, 3, 1);
  k.keep(-2, 0, 8);
}
