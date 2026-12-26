/** Radar Hill: fenced signals base with a radome, a turning dish on a climbable tower, barracks, helipad and guard towers. */
import { house } from './house';
import { K, bulb, container, gable, pole, prop, rail, sandbags, storey, wall, wire, zigzag, type Look } from './kit';

const pi = Math.PI, con: Look = { wall: 'concrete', trim: 'plasterWhite', wood: 'paintGreen' };

function guardTower(k: K) {
  const H = 5.2, w = 3.2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(sx * (w / 2 - 0.12), 0, sz * (w / 2 - 0.12), 0.22, H + 2.6, 0.22, 'woodDark');
  k.prop('truss2', 0, 0.4, w / 2 - 0.1, 0, 1, { a: [w - 0.4, 2.2, 1.4], m: 'woodDark' }); k.prop('truss2', 0, 0.4, -w / 2 + 0.1, 0, 1, { a: [w - 0.4, 2.2, 1.4], m: 'woodDark' }); k.prop('truss2', w / 2 - 0.1, 0.4, 0, pi / 2, 1, { a: [w - 0.4, 2.2, 1.4], m: 'woodDark' });
  k.box(0, H - 0.15, 0, w + 0.3, 0.15, w + 0.3, 'wood');
  k.box(0, H, w / 2, w, 0.95, 0.18, 'wood'); k.box(0, H, -w / 2, w, 0.95, 0.18, 'wood'); k.box(w / 2, H, 0, 0.18, 0.95, w - 0.2, 'wood');
  gable(k, 0, H + 2.6, 0, w, w, 0.9, 'tinGreen', { end: 'wood', over: 0.4 }); prop(k, 'crate', 0.95, H, -0.9, 0.1, 0.7); bulb(k, 0, H + 2.6, 0, 0.25);
  const z = zigzag(k.at(-w / 2 - 1.5, 0, 0.8), 2, H / 2, 1.25, 'wood', { frame: 'woodDark' }); void z;
  k.loot(0, H, 0.4, 2); k.keep(-1, 0, 4.5);
}

export function radar(k: K) {
  // ---- control building with the radome on its roof
  const C = k.at(-9.5, 0, -8, 0.12), h = house(C, { w: 12, d: 9, bays: [['VWDWV', 'V.D.V', 'V.V', 'V.']], look: con, stair: 'out', parapet: 'plain', part: [true, false], fit: ['office'] });
  C.prop('radome', -0.9, h.R, 0.1, 0, 1, { a: [3.25] }); C.cyl(-0.9, h.R, 0.1, 2.9, 5, 'concrete', { tint: -1 }); C.cyl(-0.9, h.R, 0.1, 2.95, 0.5, 'concrete');
  C.deco(0, 2.62, 4.6, 3.4, 0.6, 0.1, 'signage', { text: 'নিয়ন্ত্রণ কক্ষ' });
  prop(C, 'console', -3.6, 0.25, 3.7, 0, 1); prop(C, 'rack', -5.3, 0.25, 1.4, pi / 2); prop(C, 'rack', -5.3, 0.25, -1.2, pi / 2); prop(C, 'rack', -5.3, 0.25, -2.1, pi / 2); prop(C, 'crate', 4.6, h.R, -3, 0.2);
  C.loot(-4, 0.25, 2, 2);

  // ---- dish tower
  const D = k.at(13.5, 0, -12.5, -0.3), H = 10.4, w = 4.6;
  D.box(0, 0, 0, w + 0.8, 0.25, w + 0.8, 'concrete'); D.prop('lattice', 0, 0.2, 0, 0, 1, { a: [H - 0.4, w, w, 5], m: 'metal' });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) D.box((sx * w) / 2, 0.25, (sz * w) / 2, 0.24, H - 0.45, 0.24, 'metal');
  D.box(0, H - 0.2, 0, w + 1, 0.2, w + 1, 'metal'); D.box(0, H, 0, 0.9, 2.5, 0.9, 'metal', { tint: 0.85 }); D.box(0, H, 0, 1.5, 0.3, 1.5, 'concrete');
  D.prop('dish', 0, H + 2.5, 0, 0, 1, { a: [3] });
  for (const s of [-1, 1]) rail(D.at(0, H, s * (w / 2 + 0.45)), w + 0.9, 'paintYellow'); rail(D.at(w / 2 + 0.45, H, 0, pi / 2), w + 0.8, 'paintYellow'); rail(D.at(-w / 2 - 0.45, H, 1.2, pi / 2), 2.6, 'paintYellow');
  const z = zigzag(D.at(-w / 2 - 1.95, 0, 1.3), 4, H / 4, 1.25, 'metal', { frame: 'paintYellow' });
  D.box(-w / 2 - 0.7, H - 0.12, 1.3 - z.run / 2 - 0.65, 0.7, 0.12, 1.3, 'metal'); prop(D, 'crate', 1.8, H, 1.7, 0.2, 0.8);
  D.loot(1.6, H, -1.5, 3); D.loot(-1.4, H, 1.6, 3); prop(D, 'generator', 0.4, 0.25, -0.6, 0.1); D.loot(0.4, 0.25, 1.2, 1); D.keep(-1.5, 0, 6);

  // ---- barracks
  const B = k.at(-10.5, 0, 9.4, 2.85);
  B.box(0, 0, 0, 13.3, 0.25, 6.3, 'concreteDark'); storey(B, 13, 6, 0.25, 2.8, ['WDWWDW', 'W.WW.W', '.D', 'W.'], { wall: 'plasterGreen', trim: 'plasterWhite', wood: 'woodDark' }); gable(B, 0, 3.05, 0, 13, 6, 1.8, 'tinGreen', { end: 'plasterGreen' });
  wall(B.at(0, 0, 0, pi / 2), 5.56, 0.25, 2.8, '.D', { wall: 'plasterGreen', trim: 'plasterWhite', wood: 'woodDark', plain: true }, 0.18);
  for (const x of [-4.9, -2.6, 2.2, 4.4]) { prop(B, 'bed', x, 0.25, -1.75, 0, 1, { a: [3] }); prop(B, 'locker', x + 1.05, 0.25, -2.5, 0, 0.92); } prop(B, 'table', -2.2, 0.25, 0.9, 0, 0.9); prop(B, 'rack', 6, 0.25, 0.6, -pi / 2, 1, { a: [0] });
  for (const x of [-3.2, 3.2]) bulb(B, x, 3.05, 0.2, 0.3); B.deco(0, 2.62, 3.06, 2.6, 0.6, 0.1, 'signage', { text: 'ব্যারাক' }); B.loot(-3.4, 0.25, 0.4, 2); B.loot(3.4, 0.25, 0.2, 2); B.keepRect(0, 0, 13, 6, 1.5);

  // ---- helipad in the middle
  k.prop('helipad', 5, 0, 3, 0.4, 1, { a: [6] }); k.cyl(5, -0.1, 3, 6, 0.25, 'asphalt', { tint: -1 }); k.prop('windsock', 12.2, 0, 1.2, 0.8); k.keep(5, 3, 7.5);
  prop(k, 'drums', -1.6, 0, -1.2, 0.3); prop(k, 'crate', 10.6, 0, 7.8, 0.3); prop(k, 'crate', 11.6, 0, 7.4, 0.1); prop(k, 'crate', 11.1, 1, 7.6, 0.4, 0.8);

  guardTower(k.at(4.4, 0, 18.8, pi)); guardTower(k.at(-19.2, 0, 1.4, pi / 2));
  // ---- stores under a camouflage net
  const N = k.at(-2.2, 0, 15.6, 0.3); N.prop('camoNet', 0, 0, 0, 0, 1, { a: [6.4, 5, 2.9] });
  prop(N, 'crate', -1.9, 0, -1.4, 0.1); prop(N, 'crate', -0.8, 0, -1.6, 0.25); prop(N, 'crate', -1.4, 1, -1.5, 0.05, 0.85); prop(N, 'drums', 1.9, 0, 1.2, 0.2); prop(N, 'boxes', 1.8, 0, -1.3, 0.5); N.loot(0, 0, 0.2, 3); N.keep(0, 0, 4);
  container(k, 17.6, 0, -5.2, 0.25, 6, 'paintGreen', true); k.at(17.6, 0, -5.2, 0.25).loot(0, 0.16, -1, 2); k.keep(17.6, -5.2, 3.8);
  k.prop('mast', -3, 0, -18.4, 0.2, 1, { a: [17] }); k.hide(-3, 0, -18.4, 0.55, 16, 0.55, 'metal'); k.prop('mast', 0.6, 0, -19.6, 0.7, 1, { a: [12] }); k.hide(0.6, 0, -19.6, 0.55, 11, 0.55, 'metal');
  prop(k, 'truck', 17.8, 0, 5.4, 0.45, 1); prop(k, 'generator', -17.6, 0, 9.4, 0.4); prop(k, 'tank', -19.4, 0, 8.2, 0);

  // ---- positions and perimeter; gate on the road side (south-east), a torn gap in the west
  sandbags(k, 9.2, 19.6, 3.4, -0.2); sandbags(k, 17.6, 11.2, 3.4, 1.2); sandbags(k, -1.4, 7.4, 3, 0.7); sandbags(k, 11.4, -4.6, 3.4, -0.5); sandbags(k, -8, 2, 3, 0.1); sandbags(k, -13.6, -18.6, 3, 0.6);
  prop(k, 'jersey', 12.4, 0, 14.6, 0.75); prop(k, 'jersey', 14.6, 0, 17.4, 0.75); prop(k, 'jersey', 10.6, 0, 17.2, 0.75);
  const n = 15, R = 22.6, seg = 2 * R * Math.tan(pi / n);
  for (let i = 0; i < n; i++) {
    const a = 0.835 + (i * 2 * pi) / n, x = Math.cos(a) * R, zz = Math.sin(a) * R, r = -a + pi / 2;
    if (i === 0) { for (const s of [-1, 1]) { const g = k.at(x, 0, zz, r); g.box(s * (seg / 2 - 0.2), 0, 0, 0.5, 2.6, 0.5, 'concrete'); g.deco(s * (seg / 2 - 0.2), 2.6, 0, 0.62, 0.12, 0.62, 'plasterWhite'); } const g = k.at(x, 0, zz, r); g.prop('fence', seg / 2 - 1.0, 0, -1.6, pi / 2 - 0.35, 1, { a: [3, 2.2, 0] }); g.hide(-seg / 2 + 1.35, 0, 0, 2.2, 2.2, 0.08, 'metal', { soft: true }); g.prop('fence', -seg / 2 + 1.35, 0, 0, 0, 1, { a: [2.2, 2.2, 0] }); continue; }
    const torn = i === 7, l = torn ? seg * 0.6 : seg, f = k.at(x, 0, zz, r), ox = torn ? -seg * 0.2 : 0;
    f.prop('fence', ox, 0, 0, 0, 1, { a: [l, 2.35, 1] }); f.hide(ox, 0, 0, l, 2.5, 0.08, 'metal', { soft: true });
  }
  const a = pole(k, 16, 20.6, 7.6, 1, pi), b = pole(k, -4.4, -2.2, 7.6, 1, pi / 2), c = pole(k, -18.6, 13, 7.6, 1, 2); wire(k.c, a, b, 1, 3); wire(k.c, b, c, 0.8, 2);
  k.loot(14.2, 0, -1.4, 1); k.loot(-13.4, 0, -20, 1); k.loot(4, 0, -12, 1); k.loot(-15, 0, 4.4, 1);
  k.keep(14, 16, 5);
}
