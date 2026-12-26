/** Purano Bazar: dense old town around a clock-tower square. */
import type { Mat } from '../types';
import { block, house, type HouseSpec } from './house';
import { Ctx, K, bulb, gable, pole, prop, rail, sandbags, slabHole, stall, wire, type Look } from './kit';

const look = (wall: Mat, trim: Mat, wood: Mat, signs?: string[], awn?: Mat): Look => ({ wall, trim, wood, signs, awn });

/** The island's landmark: brick clock tower with an inner stair, a lookout and four faces that all say five o'clock. */
function clockTower(k: K) {
  const W = 5.8, t = 0.42, H = 6.8, L = 1.24, q = W / 2 - t, m: Mat = 'brick';
  k.keepRect(0, 0, W, W, 2);
  k.box(0, 0, 0, 8.4, 0.18, 8.4, 'concrete'); k.box(0, 0.18, 0, 7.2, 0.16, 7.2, 'concrete');
  const f = k.at(0, 0.34, 0);
  // shell: doors front (+Z) and right (+X)
  const door = 1.6, dh = 2.6, side = (W - door) / 2;
  for (const [rot, open] of [[0, 1], [Math.PI / 2, 1], [Math.PI, 0], [-Math.PI / 2, 0]] as const) {
    const s = f.at(0, 0, 0, rot), full = rot === 0 || rot === Math.PI, ww = full ? W : W - 2 * t;
    if (open) {
      const sd = (ww - door) / 2;
      for (const e of [-1, 1]) s.box(e * (door / 2 + sd / 2), 0, W / 2 - t / 2, sd, dh, t, m);
      s.box(0, dh, W / 2 - t / 2, ww, H - dh, t, m);
      s.prop('arch', 0, 0, W / 2, 0, 1, { a: [door, dh, 0.5], m: 'plasterCream' });
      s.door(0, 0, W / 2, door, t);
    } else {
      s.box(0, 0, W / 2 - t / 2, ww, H, t, m);
      s.prop('niche', 0, 1, W / 2, 0, 1, { a: [1.5, 2.6], m: 'plasterCream' });
    }
    s.prop('niche', -1.45, 3.9, W / 2, 0, 1, { a: [0.8, 1.9], m: 'plasterCream' });
    s.prop('niche', 1.45, 3.9, W / 2, 0, 1, { a: [0.8, 1.9], m: 'plasterCream' });
    s.prop('niche', 0, 3.9, W / 2, 0, 1, { a: [0.8, 1.9], m: 'plasterCream' });
  }
  void side;
  // inner stair: four short flights round the walls
  const c = q - L / 2, run = 2 * (q - L), rise = H / 4;
  const legs: [number, number, number][] = [[-c, 0, Math.PI], [0, -c, Math.PI / 2], [c, 0, 0], [0, c, -Math.PI / 2]];
  legs.forEach(([x, z, r], i) => f.ramp(x, i * rise, z, L, rise, run, 'concrete', { rot: r, text: '#steps' }));
  f.box(-c, 0, -c, L, rise, L, 'concrete'); f.box(L / 2, 0, -c, 2 * q - L, rise, L, 'concrete', { tint: 0.96 });
  f.box(c, rise * 2 - 0.16, -c, L, 0.16, L, 'concrete'); f.box(c, rise * 3 - 0.16, c, L, 0.16, L, 'concrete');
  // lookout floor, open above the last two flights
  f.box(-L / 2, H - 0.2, -L / 2, 2 * q - L, 0.2, 2 * q - L, 'concrete');
  f.box(c, H - 0.2, -c + 0.35, L, 0.2, L + 0.7, 'concrete'); f.box(-c, H - 0.2, c, L, 0.2, L, 'concrete');
  rail(f.at(-c + L / 2 + run / 2, H, c - L / 2 - 0.05), run + 0.1, 'paintGreen');
  rail(f.at(c - L / 2 - 0.05, H, 0.65, Math.PI / 2), 1.2, 'paintGreen');
  f.prop('band', 0, H - 0.25, 0, 0, 1, { a: [W, W, 0.36, 0.22], m: 'plasterCream' });
  // open arches
  const p = 1.15, U = 3.1;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { f.box(sx * (W / 2 - p / 2), H, sz * (W / 2 - t / 2), p, U, t, m); f.box(sx * (W / 2 - t / 2), H, sz * (W / 2 - t - (p - t) / 2), t, U, p - t, m); }
  for (let i = 0; i < 4; i++) {
    const s = f.at(0, H, 0, (i * Math.PI) / 2), g = W - 2 * p;
    s.box(0, 0, W / 2 - 0.18, g, 0.9, 0.22, 'plasterCream');
    s.prop('arch', 0, 0.9, W / 2 - 0.03, 0, 1, { a: [g, 2.2, 0.3, 1], m: 'plasterCream' });
  }
  bulb(f, 0, H + U, 0, 0.4, 1.3); bulb(f, 0, H - 0.2, 0.2, 0.3, 1);
  // clock stage
  const y = H + U;
  f.box(0, y, 0, W, 0.25, W, 'concrete');
  f.prop('band', 0, y - 0.05, 0, 0, 1, { a: [W, W, 0.4, 0.3], m: 'plasterCream' });
  f.box(0, y + 0.25, 0, W - 0.7, 3.7, W - 0.7, m);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.deco(sx * (W / 2 - 0.5), y + 0.25, sz * (W / 2 - 0.5), 0.55, 3.7, 0.55, 'plasterCream');
  for (let i = 0; i < 4; i++) f.at(0, 0, 0, (i * Math.PI) / 2).prop('clock', 0, y + 2.1, (W - 0.7) / 2 + 0.02, 0, 1, { a: [1.45] });
  f.prop('band', 0, y + 3.75, 0, 0, 1, { a: [W - 0.3, W - 0.3, 0.34, 0.3], m: 'plasterCream' });
  f.prop('cupola', 0, y + 4.05, 0, 0, 1, { a: [W - 0.6, 3.9] });
  f.hide(0, y + 3.95, 0, W - 0.8, 0.5, W - 0.8, 'tinGreen'); f.hide(0, y + 4.45, 0, 2.4, 2.4, 2.4, 'tinGreen');
  f.loot(-0.6, H, -0.6, 3); f.loot(-1.6, H, 0.4, 3); f.loot(0.8, 0, 0.2, 1);
}

export function bazar(k: K) {
  const c: Ctx = k.c;
  // paving: brick-on-edge streets and a concrete square
  k.box(-26.2, -0.4, 0, 28, 0.46, 6, 'brickDark', { text: '#herring', solid: false });
  k.box(27.4, -0.4, 2.1, 30, 0.46, 6, 'brickDark', { text: '#herring', solid: false, rot: -0.137 });
  k.box(-3.5, -0.4, -26, 4.6, 0.46, 31, 'brickDark', { text: '#herring', solid: false });
  k.box(1.4, -0.4, 26, 4.8, 0.46, 32, 'brickDark', { text: '#herring', solid: false });
  k.box(0.8, -0.4, 0.2, 26, 0.48, 20.4, 'concrete', { text: '#pavers', solid: false });

  clockTower(k.at(1.6, 0, -0.6, 0.0));

  const H = (x: number, z: number, rot: number, s: HouseSpec) => house(k.at(x, 0, z, rot), s);
  const pi = Math.PI;
  // ---- west row
  H(-17, -7.2, 0, { w: 8.4, d: 8, stair: 'in', look: look('plasterCream', 'plasterWhite', 'paintGreen', ['মায়ের দোয়া স্টোর', 'আলোক ইলেকট্রিক'], 'clothRed'), bays: [['SS', '.WD.', 'X.X', 'X.X'], ['WDW', '.W.', 'X.X', 'W.X']], balcony: [0, 6.4], parapet: 'fancy', year: '১৯৩২', part: [true, false], fit: ['shop', 'home'], roof: 'lp' });
  H(-27, -7, 0, { w: 8, d: 7.6, stair: 'out', look: look('plasterBlue', 'plasterWhite', 'woodDark', ['ভাই ভাই হোটেল', 'মুদি দোকান']), bays: [['SS', '.W.', 'W.W', 'W.']], parapet: 'bars', fit: ['tea'], roof: 'rc' });
  block(k.at(-36, 0, -6.9), 7, 7.4, 3.6, look('brick', 'plasterCream', 'paintBlue', ['লাকি সাইকেল', 'ধান চাল আড়ত']), ['SS'], 'XX', { roof: 'r', fancy: '১৩৪৫' });
  H(-16, 7.2, pi, { w: 9, d: 8, stair: 'in', look: look('brick', 'plasterCream', 'paintBlue', ['নিউ চা বিতান', 'রূপসী টেইলার্স', 'কাপড় ঘর'], 'clothBlue'), bays: [['SDS', 'W.D', 'X.X', 'X.X'], ['W.DW', '.X.W', 'X.X', 'W.X']], balcony: [1.1, 3.8], parapet: 'plain', part: [false, true], fit: ['tea', 'home'], roof: 'ta' });
  H(-26.2, 7.2, pi, { w: 8.2, d: 8, stair: 'none', look: look('plasterPink', 'plasterWhite', 'paintGreen', ['রসগোল্লা মিষ্টান্ন', 'আধুনিক সেলুন'], 'clothYellow'), bays: [['SS', 'D.W', 'W.', '.W']], parapet: 'fancy', year: '১৯৪১', part: [true, false], fit: ['shop'], roof: 'r' });
  block(k.at(-35.5, 0, 6.8, pi), 7.4, 7, 6.5, look('plasterGreen', 'plasterWhite', 'woodDark', ['বীজ ভান্ডার', 'তালা চাবি']), ['SS', 'XOX'], 'XX', { roof: 't' });
  // ---- east row
  H(18.1, -6.7, -0.07, { w: 8.4, d: 8, stair: 'in', look: look('plasterGreen', 'plasterWhite', 'woodDark', ['কালদ্বীপ ফার্মেসি', 'বাংলা রেডিও'], 'clothYellow'), bays: [['SS', 'W.D', 'X.X', 'X.X'], ['WD.', 'X.W', 'X.X', '.W.']], balcony: [0, 3.2], parapet: 'bars', part: [false, true], fit: ['shop', 'office'], roof: 'al' });
  block(k.at(28.1, 0, -5.2, -0.137), 8, 7.4, 6.5, look('plasterCream', 'brick', 'paintBlue', ['চাঁদনী গহনা', 'বই বিতান']), ['SS', 'XXX'], 'XX', { roof: 'rl', fancy: 'মিতালী' });
  H(37, -3.7, -0.137, { w: 7, d: 7.2, stair: 'none', look: look('brick', 'concrete', 'paintGreen', ['ভাতের হোটেল']), bays: [['SD', 'W.', '.W', 'W.']], fit: ['tea'], parapet: 'broken', roof: 'r' });
  block(k.at(18, 0, 8, pi - 0.07), 8.4, 8, 6.5, look('brick', 'plasterCream', 'paintGreen', ['সময় ঘড়ি ঘর', 'মোবাইল ঘর']), ['SS', 'XOX'], 'XX', { roof: 't', fancy: '১৯৩৮' });
  H(28.2, 9.5, pi - 0.137, { w: 8, d: 7.8, stair: 'none', look: look('plasterBlue', 'plasterWhite', 'paintRed', ['হার্ডওয়্যার', 'রঙের দোকান'], 'clothRed'), bays: [['SS', 'W.D', '.W', '..']], parapet: 'fancy', year: '১৯৪৭', fit: ['store'], part: [false, false], roof: 'pc' });
  block(k.at(36.9, 0, 10.2, pi - 0.137), 6.6, 6.8, 3.6, look('plasterCream', 'concrete', 'woodDark', ['ডিম ঘর', 'পান সুপারি']), ['SS'], 'X.', { roof: 'r' });
  // ---- north side of the square and the street behind it
  H(6.2, -14.4, 0, { w: 11.2, d: 8.6, stair: 'in', look: look('plasterPink', 'plasterWhite', 'paintGreen', ['পুরান বাজার লাইব্রেরি', 'মিতালী বস্ত্রালয়'], undefined), bays: [['S.DS', '.WD.', 'X.X', 'X.X'], ['WWDW', 'X.WW', 'X.X', 'W.X']], balcony: [1.4, 7.6], parapet: 'fancy', year: '১৯২৭', part: [true, true], fit: ['shop', 'office'], roof: 'pl', sign2: undefined });
  block(k.at(-10.4, 0, -16.7), 7.2, 7.4, 6.5, look('plasterCream', 'plasterWhite', 'paintBlue', ['কাচ্চি ঘর', 'জুতার দোকান']), ['SS', 'XXX'], 'XX', { roof: 'tr' });
  block(k.at(-10.7, 0, -27, pi / 2), 8, 8, 6.5, look('plasterCream', 'brick', 'woodDark', ['ছাপাখানা', 'কাগজ ঘর']), ['SS', 'XXX'], 'XX', { roof: 'rl' });
  block(k.at(3.4, 0, -26, -pi / 2), 9, 8, 6.5, look('plasterGreen', 'plasterWhite', 'paintGreen', ['বাঁশ বেত ঘর', 'আটা চাক্কি', 'তেল ঘর']), ['SSS', 'XXXX'], 'XX', { roof: 'rl' });
  block(k.at(-10.4, 0, -36), 6.6, 6.6, 3.6, look('brick', 'concrete', 'paintRed'), ['XX'], 'XD', { roof: 'r' });
  H(4, -35.8, -pi / 2, { w: 7, d: 7.4, stair: 'none', look: look('plasterBlue', 'concrete', 'paintGreen', ['নাপিত ঘর']), bays: [['DS', '.W', 'W.', '.W']], fit: ['home'], parapet: 'plain', roof: 'r' });
  // ---- north east yard
  H(18.6, -18.6, 0, { w: 8.2, d: 8, stair: 'in', look: look('brick', 'plasterCream', 'paintBlue'), bays: [['W.D', 'D.W', 'X.X', 'X.X'], ['WDW', 'X.W', 'X.X', '.W.']], balcony: [0, 3.4], parapet: 'bars', fit: ['home', 'home'], part: [true, false], roof: 'lp' });
  H(28.8, -17, -0.1, { w: 8.2, d: 7.6, stair: 'out', look: look('plasterCream', 'plasterWhite', 'woodDark'), bays: [['WD.', '.W.', 'W.W', '..']], fit: ['home'], parapet: 'plain', roof: 'tr' });
  block(k.at(17.4, 0, -30), 8.6, 7.4, 6.5, look('plasterPink', 'plasterWhite', 'woodDark'), ['XDX', 'XXX'], 'XX', { roof: 't' });
  // ---- north west
  H(-22, -18.6, 0, { w: 9, d: 8, stair: 'out', look: look('plasterBlue', 'plasterWhite', 'woodDark'), bays: [['WD.W', 'W.D', 'W.w', '..']], parapet: 'fancy', year: '১৯৫০', fit: ['home'], part: [true, false], roof: 'a' });
  block(k.at(-32, 0, -17.4, 0.12), 7.4, 7, 3.6, look('brick', 'plasterCream', 'paintGreen'), ['XDX'], 'X.', { roof: 'rl' });
  block(k.at(-21, 0, -30.6, 0.1), 8, 7, 6.5, look('plasterCream', 'concrete', 'paintBlue'), ['XDX', 'XXX'], 'XX', { roof: 'tr' });
  // ---- south side of the square and south street
  H(-6.3, 14.8, pi, { w: 9, d: 8.4, stair: 'in', look: look('plasterCream', 'plasterWhite', 'paintBlue', ['দৈনিক সংবাদ', 'শাড়ি মেলা'], 'clothGreen'), bays: [['SDS', '.W.D', 'X.X', 'X.X'], ['WDW', 'X.W', 'X.X', 'W.X']], balcony: [0, 5.4], parapet: 'fancy', year: '১৯৩৬', fit: ['shop', 'home'], part: [true, false], roof: 'tp' });
  block(k.at(8.6, 0, 14.8, pi), 8.4, 8.2, 6.5, look('plasterBlue', 'plasterWhite', 'woodDark', ['ঘড়ি মেরামত', 'মাটির হাঁড়ি']), ['SS', 'XOX'], 'XX', { roof: 'l', fancy: '১৯২৯' });
  block(k.at(-6, 0, 26, pi / 2), 8.6, 8, 6.5, look('brick', 'plasterCream', 'woodDark', ['লোহার দোকান', 'কাঠের আসবাব']), ['SS', 'XXX'], 'XX', { roof: 'rt' });
  H(8.6, 25.8, -pi / 2, { w: 8.4, d: 8, stair: 'in', look: look('plasterGreen', 'plasterWhite', 'paintRed', ['গরম সিঙ্গারা', 'মাছের আড়ত'], 'clothBlue'), bays: [['SS', 'W.D', 'X.X', 'X.X'], ['WDW', 'X.W', 'X.X', '.W.']], balcony: [0, 3], parapet: 'plain', fit: ['tea', 'store'], part: [true, false], roof: 'lr' });
  H(-5.6, 35.4, pi / 2, { w: 7, d: 7, stair: 'none', look: look('plasterPink', 'concrete', 'woodDark', ['ডাক্তার খানা']), bays: [['DS', '.W', '.W', 'W.']], fit: ['office'], parapet: 'plain', roof: 'r' });
  block(k.at(8.2, 0, 35, -pi / 2), 6.8, 6.8, 3.6, look('plasterCream', 'concrete', 'paintGreen', ['কেরোসিন', 'সার ও বীজ']), ['SS'], 'XX', { roof: 'r' });
  // ---- south west
  H(-18, 18.6, pi, { w: 8.6, d: 8, stair: 'in', look: look('brick', 'plasterWhite', 'paintGreen'), bays: [['W.D', 'D.W', 'X.X', 'X.X'], ['WDW', '.W.', 'X.X', 'W.X']], balcony: [0, 3.2], parapet: 'plain', fit: ['store', 'home'], part: [false, true], roof: 'al' });
  block(k.at(-28.4, 0, 18, pi + 0.08), 8, 7.4, 3.6, look('plasterCream', 'plasterWhite', 'woodDark'), ['XDX'], 'XX', { roof: 'rl' });
  block(k.at(-19, 0, 30, 0.05), 8.6, 7.2, 6.5, look('plasterGreen', 'plasterWhite', 'paintBlue'), ['XDX', 'XXX'], 'XX', { roof: 't' });

  haat(k.at(22.5, 0, 25.5, -0.06));
  square(k);
  lanes(k);
  void c;
}

/** Covered market: brick piers, long tin roof, rows of stalls. */
function haat(k: K) {
  const W = 17, D = 11;
  k.keepRect(0, 0, W, D, 1.5);
  k.box(0, 0, 0, W + 0.8, 0.22, D + 0.8, 'concrete', { text: '#pavers' });
  for (let i = 0; i < 5; i++) for (const z of [-1, 1]) {
    const x = -W / 2 + 0.4 + (i * (W - 0.8)) / 4;
    k.box(x, 0.22, z * (D / 2 - 0.4), 0.42, 3.1, 0.42, 'brick'); k.deco(x, 0.22, z * (D / 2 - 0.4), 0.56, 0.3, 0.56, 'plasterCream');
  }
  for (const z of [-1, 1]) k.box(0, 3.32, z * (D / 2 - 0.4), W, 0.26, 0.26, 'wood');
  k.prop('truss', 0, 3.55, 0, 0, 1, { a: [W, D - 0.6, 2, 5], m: 'wood' });
  gable(k, 0, 3.58, 0, W, D, 2.2, 'tinRust', { over: 0.7 });
  const goods = [0, 1, 2, 3, 4, 5];
  for (let i = 0; i < 4; i++) { const x = -6.2 + i * 4.1; stall(k, x, 1.9, i % 2 ? 0.05 : -0.04, 2.5, (['clothBlue', 'clothYellow', 'clothRed', 'clothGreen'] as Mat[])[i], goods[i], 0.22); }
  for (let i = 0; i < 3; i++) { const x = -5 + i * 4.6; stall(k, x, -2.2, Math.PI + (i - 1) * 0.05, 2.5, (['clothYellow', 'clothRed', 'clothBlue'] as Mat[])[i], goods[(i + 4) % 6], 0.22); }
  prop(k, 'sacks', 7, 0.22, -3.8, 0.1); prop(k, 'cage', -7.2, 0.22, -3.6, 0.2); prop(k, 'cage', -7.1, 0.22, -2.4, -0.1);
  for (const x of [-4.2, 4.2]) bulb(k, x, 3.5, 0, 0.7, 1.4);
  k.loot(-4, 0.22, 0, 1); k.loot(4.4, 0.22, 0, 2); k.loot(7, 0.22, -2.6, 1);
}

function square(k: K) {
  // market around the tower
  stall(k, -6.6, 5.6, 0.35, 2.6, 'clothRed', 0); stall(k, -3.4, 7.2, 0.15, 2.4, 'clothYellow', 1);
  stall(k, 7.2, 5.8, -0.4, 2.6, 'clothBlue', 3); stall(k, 9.6, -4.2, -1.45, 2.5, 'clothGreen', 2);
  stall(k, -7.6, -6.2, 0.9, 2.5, 'clothYellow', 5);
  prop(k, 'rickshaw', 5.4, 0, -7.4, 1.1); prop(k, 'rickshaw', 7.2, 0, -7.9, 1.35); prop(k, 'cart', -8.6, 0, -1.2, 0.4);
  prop(k, 'pickup', 9.8, 0, 1.6, 0.18, 1, { t: 'blue' });
  prop(k, 'tubewell', -9.8, 0, 8.4, 0.6);
  prop(k, 'sacks', -5.2, 0, 4.2, 0.4); prop(k, 'crate', 6.4, 0, 3.8, 0.2, 0.85); prop(k, 'crate', 7.3, 0, 3.4, 0.7, 0.7);
  prop(k, 'bench', -1.8, 0, 4.4, 0.1); prop(k, 'bench', 5.2, 0, 4.6, -0.2);
  k.loot(-6.6, 0, 4.0, 1); k.loot(8.2, 0, -4.4, 1); k.loot(5.6, 0, 7.8, 1);
  // festival bulbs from the tower to the eaves
  const top: [number, number] = [1.6, -0.6];
  for (const [x, z, y] of [[-12.6, -4, 6.9], [-11.6, 4, 6.9], [13.6, -3.4, 6.9], [2, -10, 7], [-3, 10.6, 7], [10, 10.6, 7]] as const) {
    const dx = x - top[0], dz = z - top[1], l = Math.hypot(dx, dz), sx = top[0] + (dx / l) * 2.95, sz = top[1] + (dz / l) * 2.95;
    k.c.props.push({ k: 'bunting', x: k.wx(sx, sz), y: k.oy + 10.1, z: k.wz(sx, sz), rot: 0, s: 1, a: [k.wx(x, z) - k.wx(sx, sz), y - 10.1, k.wz(x, z) - k.wz(sx, sz), 1.1] });
  }
}

function lanes(k: K) {
  const c = k.c;
  const a = pole(k, -21.3, -2.7, 7.6, 1, 0), b = pole(k, -31.6, 2.5, 7.6, 0), d = pole(k, -11.4, 2.7, 7.6, 1, Math.PI), e = pole(k, 12.9, 2.6, 7.6, 1, Math.PI);
  const f = pole(k, 23.1, 5.6, 7.6, 1, Math.PI), g = pole(k, 33, 1.4, 7.6, 0), h = pole(k, -5.8, -21.4, 7.6, 1, Math.PI / 2), i = pole(k, -0.8, -31.4, 7.6, 1, -Math.PI / 2), j = pole(k, 4.1, 20.4, 7.6, 1, -Math.PI / 2), l = pole(k, -1.2, 31, 7.6, 1, Math.PI / 2);
  for (const [p, q] of [[b, a], [a, d], [d, e], [e, f], [f, g], [d, h], [h, i], [e, j], [j, l]] as const) wire(c, p, q, 0.8, 3);
  // clutter that doubles as cover
  prop(k, 'sacks', -31.9, 0, -4.4, Math.PI / 2, 0.9); prop(k, 'crate', -31.8, 0, -9.6, 0.2, 0.9);
  prop(k, 'dumpster', -31.6, 0, 11.2, 0.2); prop(k, 'barrel', -20.98, 0, 8.4, 0); prop(k, 'barrel', -20.96, 0, 9.05, 1);
  prop(k, 'cart', 23.3, 0, -3, 0.1); prop(k, 'boxes', 13, 0, 11.4, 0.4); prop(k, 'cart', -29.8, 0, 1.7, Math.PI / 2 + 0.1);
  prop(k, 'rickshaw', 23.4, 0, 7.2, 0.1); prop(k, 'rickshaw', -21.2, 0, 1.7, -1.5);
  prop(k, 'cinder', 13.4, 0, -13.4, 0.3); prop(k, 'cinder', -15.6, 0, -13, 1.2);
  prop(k, 'pickup', 2.2, 0, 31.4, 0.1, 1, { t: 'white' }); prop(k, 'sports', -3.6, 0, -33.6, 0.06);
  sandbags(k, -4.6, -39.4, 3.4, 0.05); sandbags(k, 3.6, 40.2, 3.4, 0.1); sandbags(k, -39.6, 1.4, 3, Math.PI / 2); sandbags(k, 40.6, 5, 3, Math.PI / 2 - 0.14);
  // courtyard behind the library
  prop(k, 'tubewell', 11.6, 0, -23.4, 0.3); prop(k, 'tank', 13.2, 0, -21.6, 0); prop(k, 'bench', 10.4, 0, -20.6, 1.2);
  k.prop('laundry', 8.2, 0, -31.4, 0.2, 1, { a: [5, 4] });
  prop(k, 'crate', 24.4, 0, -23.8, 0.3); prop(k, 'sacks', 26.6, 0, -23.2, 0.1); prop(k, 'pipes', -28.6, 0, -25.4, 1.2);
  prop(k, 'cinder', -27.2, 0, 25.6, 0.5); prop(k, 'tyres', -25.4, 0, 26.6, 0); prop(k, 'crate', -11.8, 0, 22.4, 0.4); prop(k, 'crate', -12.2, 0, 23.6, 0.1, 0.8);
  k.loot(9.4, 0, -22.6, 1); k.loot(25.4, 0, -24.6, 2); k.loot(-28.2, 0, -23.4, 1); k.loot(-26.2, 0, 24.4, 1); k.loot(-14, 0, 25, 1);
  k.keep(1, 0, 14); k.keepRect(-26, 0, 30, 7, 1); k.keepRect(27, 3, 30, 7, 1); k.keepRect(-3.5, -26, 5, 32, 1); k.keepRect(1.4, 27, 5, 32, 1);
  for (const [x, z] of [[22, -12], [23, -24], [10, -22], [-14, -23], [-27, -13], [-14, 13], [-23, 24], [-13, 22], [-12, 30], [24, 15], [14, 18]]) k.keep(x, z, 4);
  void slabHole;
}
