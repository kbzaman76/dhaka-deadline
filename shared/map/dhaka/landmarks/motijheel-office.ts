/** The office street: City Centre, Janata Bank Bhaban, Biman Bhaban with the Balaka cranes, the insurance towers and their neighbours. */
import { K, chhatri, dome, wall, type Look } from '../../structures/kit';
import type { LandmarkDef } from '../types';
import { B, OFFICE, counter, desk, flight, guard, lamps, prop, rail, ribbon, ribbons, sign, slab, spot, tower, type Hole } from './motijheel-lib';

const Y = 0.3;

/** City Centre: lobby on the right, a car ramp on the left up to a parking deck, stairs at the far end; the rest of the podium and the glass tower are closed. */
function city(k: K) {
  const w = 18.5, d = 12.6, h = 3.3, y1 = Y + h, xi = w / 2 - 0.22, zi = d / 2 - 0.22, S = { tint: 0.92 }, L: Look = { ...OFFICE, wall: 'plasterPink', wood: 'metal' };
  k.box(0, 0, 0, w + 0.4, Y, d + 0.4, 'concrete'); k.deco(1.9, Y, 0, 14.6, 0.02, d - 0.4, 'concrete', { tint: 1.25, text: '#pavers' });
  // ramp lane, x -9.28..-5.6
  const rx = -5.6; k.ramp((-xi + rx) / 2, Y, 0.7, rx + xi, h, 10.2, 'concrete', { rot: Math.PI }); k.prop('stripes', (-xi + rx) / 2, Y + 0.02, d / 2 + 0.7, 0, 1, { a: [3.4, 0.8] });
  B(k, -w / 2, w / 2, Y + 2.7, y1, zi, d / 2, 'plasterPink', S); k.door((-xi + rx) / 2, Y, d / 2, 3.3); B(k, -w / 2, -xi, Y, Y + 2.7, zi, d / 2, 'plasterPink', S); B(k, rx, rx + 0.6, Y, Y + 2.7, zi, d / 2, 'plasterPink', S);
  k.box(rx + 0.1, Y, -0.6, 0.2, h - 0.2, 7.6, 'plasterPink', S);
  const fr = k.at((rx + 0.6 + w / 2) / 2, 0, d / 2), fw = w / 2 - rx - 0.6; ribbon(fr, fw, Y, 2.7, 'plasterPink', { ...S, sill: 0.5, head: 2.45, fin: 0.12, finM: 'metal', bay: 1.5, doors: [[-3.6, 2.2], [1.2, 2.2]] });
  ribbon(k.at(0, 0, -d / 2, Math.PI), w, Y, h, 'plasterPink', { ...S, doors: [[3.4, 1.5], [7.2, 1.5]] }); k.box(-w / 2 + 0.11, Y, 0, 0.22, h, d - 0.44, 'plasterPink', S); ribbon(k.at(w / 2, 0, 0, Math.PI / 2), d - 0.44, Y, h, 'plasterPink', { ...S, doors: [[-3.6, 1.5]] });
  // deck over the lobby
  const st = flight(k, 0, xi - 1.4, -zi + 1.4, 1.4, Y, h, 4.8); slab(k, y1, [rx, xi, -zi, zi], st); slab(k, y1, [-xi, rx, -zi, zi], [-xi, rx, -4.4, 2.9]);
  guard(k, y1, st, 'lf'); rail(k.at(rx, y1, -0.75, Math.PI / 2), 7.3); rail(k.at((-xi + rx) / 2, y1, 2.95), rx + xi);
  ribbons(k, w, d, y1, h, 'plasterPink', [[], [], [], []], { ...S, sill: 1, head: 2.3, fin: 0.3, bay: 3.2 });
  k.box(0, y1 + h, 0, w, 0.3, d, 'concrete'); for (const [x, z] of [[-1, 3.6], [4, 3.6], [-1, -1], [4, -1]]) { k.box(x, Y, z, 0.45, h - 0.2, 0.45, 'plasterWhite'); k.box(x, y1, z, 0.45, h, 0.45, 'paintYellow', { text: '#plain' }); }
  // lift core and reception
  k.box(1.5, Y, -4.2, 3.2, h - 0.2, 2.2, 'plasterCream'); for (const x of [0.8, 2.2]) k.deco(x, Y, -3.08, 1.1, 2.2, 0.06, 'metal', { tint: 1.3 }); k.box(1.5, y1, -4.2, 3.2, h, 2.2, 'plasterCream');
  counter(k, 1.5, Y, 0.9, 3.6); prop(k, 'sofa', 7.6, Y, 3.4, -Math.PI / 2); prop(k, 'sofa', -4.4, Y, -2.6, Math.PI / 2); k.prop('pots', 5.8, Y, 5.8, 0, 1, { a: [2] }); desk(k, 5.8, Y, -4.6, 0);
  prop(k, 'sports', 5.6, y1, 1.2, 0.1); prop(k, 'pickup', -3.4, y1, 1.6, Math.PI, 1, { m: 'paintRed' }); prop(k, 'wreck', 1.6, y1, 2.6, Math.PI / 2 + 0.1); prop(k, 'jersey', -2.8, y1, -3.6, 0.3); prop(k, 'tyres', 8.4, y1, 5.4);
  k.loot(1.5, Y, -0.6, 2); k.loot(-4.2, Y, 4.6, 1); k.loot(7.4, Y, -0.6, 1); k.loot(4.4, y1, -5.2, 2); k.loot(-2.6, y1, -5.2, 1); k.loot(8.2, y1, 3.4, 3);
  lamps(k, y1 - 0.2, [[-3, 2], [3, 3], [6, -2], [-3, -4]]); lamps(k, y1 + h, [[0, 1], [6, -3], [-6, -5.2]]);
  k.hide(0, y1 + h + 0.3, 0, w + 0.4, 6.6, d + 0.4, 'concrete'); k.prop('motijheel-podium', 0, 0, 0, 0, 1, { a: [w, d, y1 + h + 0.25, 13.5, 2] }); k.hide(0, 13.5, 0, 12.4, 100, 12.4, 'glass'); k.prop('motijheel-citytower', 0, 0, 0, 0, 1, { a: [12.8, 13.6, 113] });
  k.box(1.6, Y + 2.72, d / 2 + 1, 11, 0.22, 2, 'concrete', { tint: 1.2 }); sign(k, 'সিটি সেন্টার', 2.4, Y + 3, d / 2 + 0.6, 6, 0.9); sign(k, '!গাড়ি প্রবেশ', (-xi + rx) / 2, Y + 2.75, d / 2 + 0.1, 3, 0.5);
}

/** Biman Bhaban: a long bar with a block pushed out toward the cranes; ticket hall inside, an open pillared porch with its own stair under the block, offices and a gallery over the square one floor up. */
function biman(k: K) {
  const w = 20, d = 11, cut = 3.6, sx = 7.6, sz = 4, h = 3.2, y1 = Y + h, zf = d / 2 - sz, xr = w / 2 - sx, xl = -w / 2 + cut, zi = -d / 2 + 0.22, xi = w / 2 - 0.22, dd = zf + d / 2, m = 'plasterPink' as const, o = { tint: 0.82, bay: 2 }, run = 4.4;
  B(k, -w / 2, w / 2, 0, Y, -d / 2, zf + 0.2, 'concreteDark'); B(k, xl, xr, 0, Y, zf, d / 2, 'concreteDark'); k.deco(0, Y, (zf - d / 2) / 2, w - 0.5, 0.02, dd - 0.5, 'concrete', { tint: 1.25, text: '#pavers' });
  const r = k.at(0, 0, (zf - d / 2) / 2);
  ribbons(r, w, dd, Y, h, m, [[[-4.6, 2], [6.2, 2]], [[-6.2, 1.4], [6.4, 1.4]], [[0, 1.4]], []], o); ribbons(r, w, dd, y1, h, m, [[[-5.2, 1.4], [1.2, 1.4]], [], [], []], o);
  const a = flight(k, 0, xi - 1.4, zi + 1.2, 1.4, Y, h, run); slab(k, y1, [-xi, xi, zi, zf - 0.22], a); guard(k, y1, a, 'lf');
  // porch stair, up toward the west along the outer edge
  const x1 = xr - 0.2, x0 = x1 - run; k.at((x0 + x1) / 2, Y, 4.05, -Math.PI / 2).ramp(0, 0, 0, 1.4, h, run, 'concrete', { text: '#steps' }); const ph: Hole = [x0 + 1, xr, 3.35, 4.75]; slab(k, y1, [xl, xr, zf, d / 2], ph); guard(k, y1, ph, 'bf');
  rail(k.at((xl + xr) / 2, y1, d / 2 - 0.08), xr - xl); rail(k.at(xr - 0.08, y1, (zf + 3.35) / 2, Math.PI / 2), 3.35 - zf); rail(k.at(xl + 0.08, y1, (zf + d / 2) / 2, Math.PI / 2), sz);
  for (const x of [xl + 0.3, -2.4, xr - 0.3]) { k.box(x, 0, d / 2 - 0.3, 0.5, y1 - 0.2, 0.5, m, { tint: 0.8 }); k.box(x, y1, d / 2 - 0.3, 0.45, h + 0.1, 0.45, m, { tint: 0.8 }); }
  k.box(-w / 2 + 0.35, 0, 2.2, 0.5, Y + 2 * h, 0.5, m, { tint: 0.8 });
  counter(k, -5.4, Y, -2.4, 4); counter(k, 0.6, Y, -2.4, 4); for (const x of [-5.4, 0.6]) desk(k, x, Y, -4.2); prop(k, 'locker', 4.4, Y, zi + 0.3, 0); for (const x of [-7.6, -1.6, 3]) prop(k, 'seat', x, Y, 0.1, Math.PI);
  sign(k, '~টিকেট', -2.4, Y + 2.35, -2.4, 2.4, 0.45); k.loot(-2.4, Y, -3.8, 2); k.loot(7.2, Y, -0.4, 1); k.loot(-9, Y, -3.4, 1);
  wall(k.at(-1.2, 0, -2), 14.4, y1, h - 0.1, 'C..C..C', { ...OFFICE, wall: 'plasterCream' }, 0.16); for (const x of [-6, -1, 3.6]) desk(k, x, y1, -4.1, 0.05); prop(k, 'rack', 1.4, y1, zi + 0.5); prop(k, 'locker', -3.8, y1, zi + 0.3); prop(k, 'sofa', 3.6, y1, 0.6, Math.PI); prop(k, 'boxes', -8.8, y1, 0.6, 0.3); prop(k, 'boxes', -5.4, y1, 4.6, 0.2);
  k.loot(-3.4, y1, -3.2, 2); k.loot(6, y1, -4.4, 2); k.loot(-9, y1, -1, 1); k.loot(-3.6, y1, 2.4, 1);
  const y2 = y1 + h; k.box(0, y2, (zf - d / 2) / 2, w, 0.25, dd, 'concrete'); B(k, xl, xr, y2, y2 + 0.25, zf, d / 2, 'concrete');
  lamps(k, y1 - 0.2, [[-5, -0.8], [1, -0.8], [6, -0.8], [-4.4, 3]]); lamps(k, y2, [[-5, -4], [2, -4], [0, 0.2]]);
  k.prop('motijheel-biman', 0, 0, 0, 0, 1, { a: [w, d, y2 + 0.25, 23.4, cut, sx, sz] }); B(k, -w / 2 - 0.2, w / 2 + 0.2, y2 + 0.25, 24.2, -d / 2 - 0.2, zf + 0.2, 'concrete', { tint: -1 }); B(k, xl, xr, y2 + 0.25, 24.2, zf, d / 2 + 0.2, 'concrete', { tint: -1 });
  sign(k, 'বিমান ভবন', (xl + xr) / 2, y1 + 1, d / 2 + 0.06, 6, 0.85); sign(k, '~বিমান', (xr + w / 2) / 2, Y + 2.52, zf + 0.06, 3, 0.55);
}

const plain = (id: string, bn: string, en: string, osm: number[], x: number, z: number, rot: number, w: number, d: number, piece: string, a: number[], solids: number[][], extra?: (k: K) => void): LandmarkDef =>
  ({ id, bn, en, osm, clear: [{ x, z, hx: w / 2, hz: d / 2, rot }], x, z, rot, area: 'motijheel', build: (k) => { tower(k, piece, a, solids); extra?.(k); } });
const grid = (w: number, d: number, H: number, n: number, bf: number, bs: number, wallC: number, gl: number, f = 0.4) => [w, d, H, n, bf, bs, wallC, gl, 3.6, f];

/** Jiban Bima Bhaban at Dilkusha circle: four floors behind level window strips, a round nose toward the circle, a roof terrace round the foot of the tower. Up inside at the east end, or by the iron stair at the back. */
function jiban(k: K) {
  const zf = 4.5, zb = -4.5, xa = -10, xb = 12.5, h = 3.2, n = 4, cz = -1, R = 5.5, F = (i: number) => Y + i * h, m = 'plasterCream' as const, cx = (xa + xb) / 2, len = xb - xa, run = 4.7, sx = xa + 0.24, sz = -run / 2 + 0.1, tint = 0.92;
  k.box(cx, 0, 0, len + 0.2, Y, zf - zb + 0.6, 'concreteDark'); k.cyl(xb, 0, cz, R + 0.2, Y, 'concreteDark'); k.deco(cx, Y, 0, len, 0.02, 8.5, 'concrete', { tint: 1.2, text: '#pavers' });
  const holes: Hole[] = [];
  for (let i = 0; i < n; i++) {
    const y = F(i), o = { tint, bay: 1.9, fin: 0.18, finD: 0.34 };
    ribbon(k.at(cx, 0, zf), len, y, h, m, { ...o, doors: i ? [] : [[-2.4, 2.2], [4.4, 1.6]] });
    ribbon(k.at(cx - 1.6, 0, zb, Math.PI), len - 3.2, y, h, m, { ...o, doors: i === 0 ? [[-2.8, 1.5]] : i === 2 ? [[-2.5, 1.3]] : [] }); k.box(xb - 1.6, y, zb + 0.11, 3.2, h, 0.22, m, { tint });
    k.box(xa + 0.11, y, 0, 0.22, h, zf - zb - 0.44, m, { tint });
    // round nose: spandrel and lintel rings with fins between
    const a1 = Math.PI * 0.92, sides = 14, door = i ? -1 : 6, st = a1 / sides;
    for (const [p, q] of door < 0 ? [[0, a1]] : [[0, door * st], [(door + 1) * st, a1]]) k.prop('tube', xb, y, cz, 0, 1, { a: [R - 0.24, R, 0.92, p, q, Math.max(2, Math.round((q - p) / st)), 1], m, tint }); k.prop('tube', xb, y + 2.45, cz, 0, 1, { a: [R - 0.24, R + 0.1, h - 2.45, 0, a1, sides, 1], m, tint });
    for (let q = 0; q < sides; q += 2) { if (q === door) { k.at(xb + Math.sin((q + 0.5) * st) * R, 0, cz + Math.cos((q + 0.5) * st) * R, (q + 0.5) * st).door(0, y, 0, 1.15); const a = (q + 1.5) * st; k.hide(xb + Math.sin(a) * (R - 0.12), y, cz + Math.cos(a) * (R - 0.12), 1.12, 0.92, 0.24, m, { rot: a }); continue; } const a = (q + 1) * st; k.hide(xb + Math.sin(a) * (R - 0.12), y, cz + Math.cos(a) * (R - 0.12), 2.3, 0.92, 0.24, m, { rot: a }); }
    for (let q = 0; q <= sides; q += 1) { const a = q * st; k.prop('motijheel-fins', xb + Math.sin(a) * R, y, cz + Math.cos(a) * R - 0, a, 1, { a: [0.01, 0.92, 2.45, 1, 0.16, 0.34], m, tint }); }
    holes.push(flight(k, i, sx, sz, 1.3, y, h, run)); slab(k, F(i + 1), [xa, xb, zb, zf], holes[i]); k.cyl(xb, F(i + 1) - 0.2, cz, R, 0.2, 'concrete');
    if (i < n) guard(k, F(i + 1), holes[i], i === 3 ? 'b' : i % 2 ? 'b' : 'f'); if (i % 2 === 0 && i + 1 < n) rail(k.at(sx + 2.64, F(i + 1), sz + run / 2 + 0.4, Math.PI / 2), run - 1);
    k.box(-0.5, y, 0.6, 0.45, h - 0.2, 0.45, 'plasterWhite'); k.box(5.6, y, 0.6, 0.45, h - 0.2, 0.45, 'plasterWhite'); lamps(k, y + h - 0.2, [[-4, 0], [3, 0], [11, -1]]);
  }
  const P: Look = { ...OFFICE, wall: 'plasterWhite' };
  // ground: hall with a reception desk; above: open office, small rooms, records
  counter(k, 0.6, Y, -1.4, 4); prop(k, 'sofa', 9, Y, -2.6, 0); prop(k, 'sofa', 14.4, Y, 1, -2); k.prop('pots', 7, Y, 3.8, 0, 1, { a: [2] }); prop(k, 'rack', -5.6, Y, zb + 0.6); desk(k, -4.6, Y, 1.8, Math.PI / 2); k.loot(0.6, Y, -2.8, 1); k.loot(12.6, Y, -3.4, 1);
  for (const [x, z] of [[-4.6, 2.4], [-4.6, -2.2], [0.6, 2.4], [0.6, -2.2], [8, 2.2], [12.4, -1.4]]) desk(k, x, F(1), z, 0.03); prop(k, 'locker', 3.2, F(1), zb + 0.5); k.loot(2, F(1), 0.4, 2); k.loot(14.6, F(1), -2, 1);
  wall(k.at(3.2, 0, 0.2), 12.6, F(2), h - 0.2, 'C...C', P, 0.16); wall(k.at(9.5, 0, 0, Math.PI / 2), 8.5, F(2), h - 0.2, 'C...C', P, 0.16); desk(k, -0.2, F(2), -2.8); desk(k, 6.6, F(2), 2.4, 0.1); prop(k, 'locker', 4.2, F(2), zb + 0.5); prop(k, 'table', 13, F(2), -1, 0.3); k.loot(6.6, F(2), -2.6, 2); k.loot(12.4, F(2), 1.6, 1);
  for (const [x, z] of [[-4.6, 0.4], [-0.2, 3.2], [2.6, 3.2]]) prop(k, 'shelf', x, F(3), z, x < -4 ? Math.PI / 2 : 0, 1, { a: [3] }); prop(k, 'boxes', 7.6, F(3), 1.6, 0.4); prop(k, 'boxes', 8.2, F(3), 0.4, 0.1); prop(k, 'crate', -1, F(3), -2.6, 0.2); desk(k, 12.6, F(3), 0.6, 0.6); k.loot(4, F(3), -2.4, 2); k.loot(14, F(3), -1.8, 2);
  // terrace: parapet, stair house open to the side, tanks and planters for cover
  const T = F(4); for (const [x, z, l, r] of [[cx, zf - 0.1, len, 0], [xa + 0.1, 0, zf - zb - 0.4, Math.PI / 2], [(xa + 1.1) / 2, zb + 0.1, 1.1 - xa, 0], [(3.5 + xb) / 2, zb + 0.1, xb - 3.5, 0]]) k.box(x, T, z, l, 1, 0.2, m, { tint, rot: r }); k.prop('tube', xb, T, cz, 0, 1, { a: [R - 0.2, R + 0.05, 1, 0, Math.PI, 16, 1], m, tint }); for (let q = 0; q < 8; q++) { const a = ((q + 0.5) / 8) * Math.PI; k.hide(xb + Math.sin(a) * (R - 0.1), T, cz + Math.cos(a) * (R - 0.1), 2.15, 1, 0.22, m, { rot: a }); }
  const c0 = sx - 0.05, c1 = sx + 2.75; k.box(c0 + 0.06, T, 0.1, 0.12, 2.4, 7.6, m, { tint }); k.box((c0 + c1) / 2, T, -3.75, c1 - c0, 2.4, 0.16, m, { tint }); k.box((c0 + c1) / 2, T, 3.98, c1 - c0, 2.4, 0.16, m, { tint }); k.box(c1, T, -1, 0.16, 2.4, 5.4, m, { tint }); k.box((c0 + c1) / 2, T + 2.4, 0.1, c1 - c0 + 0.5, 0.16, 8.2, 'concrete');
  prop(k, 'tank', 0.4, T, -3, 0.2); prop(k, 'tank', -0.9, T, -2.7, 0.9); prop(k, 'generator', 6.4, T, 0.6, 0.2); prop(k, 'cinder', 10.6, T, 2.2, 0.1); prop(k, 'boxes', 14.4, T, -2, 0.3); k.box(2.6, T, 2.4, 3, 0.8, 0.9, 'brickDark'); k.prop('pots', 2.6, T + 0.8, 2.4, 0, 1, { a: [2.6] }); k.loot(8.6, T, -2.4, 3); k.loot(15, T, 0.6, 2); k.loot(-3.8, T, 3.2, 1);
  // iron stair at the back
  const f = k.at(4.9, 0, zb - 1.32, Math.PI / 2), rise = (T - 0.05) / 4, rr = rise / Math.tan(0.655), W = 1.15;
  for (let i = 0; i < 4; i++) { const up = i % 2 === 0, lx = up ? -W / 2 - 0.04 : W / 2 + 0.04, e = up ? 1 : -1; f.ramp(lx, i * rise, 0, W, rise, rr, 'metal', { rot: up ? 0 : Math.PI, text: '#flight' }); f.prop('railslope', lx + (up ? -W / 2 : W / 2), i * rise, up ? -rr / 2 : rr / 2, up ? 0 : Math.PI, 1, { a: [rr, rise], m: 'metal' }); f.box(0, (i + 1) * rise - 0.12, e * (rr / 2 + 0.6), 2 * W + 0.1, 0.12, 1.2, 'metal'); rail(f.at(0, (i + 1) * rise, e * (rr / 2 + 1.16)), 2 * W + 0.1); if (i < 3) rail(f.at(W + 0.04, (i + 1) * rise, e * (rr / 2 + 0.6), Math.PI / 2), 1.2); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) f.box(x * (W + 0.1), 0, z * (rr / 2 + 1.1), 0.14, T + 0.9, 0.14, 'metalRust');
  // the tower, the closed wing along DIT Avenue, names
  const t = k.at(-5.07, 0, -11.1); t.prop('motijheel-jiban', 0, 0, 0, 0, 1, { a: [5.9, 13.4, 64] }); t.cyl(0, 0, 0, 6.1, 64.4, 'concrete', { tint: -1 }); t.cyl(0, 64.4, 0, 3.8, 5.6, 'concrete', { tint: -1 });
  const g = k.at(11.77, 0, -8.7, -k.rot); g.prop('motijheel-grid', 0, 0, 0, 0, 1, { a: [4.8, 6.8, F(4), 3, 2, 4, 0xd3bd90, 0x3a2f27, 3.6, 0.46] }); g.hide(0, 0, 0, 5.2, F(4) + 0.9, 7.2, 'concrete');
  sign(k, 'জীবন বীমা ভবন', 3, T + 1.02, zf - 0.1, 8, 1.2);
}
function mosque(k: K) { // closed and kept clean: a front with pointed blind arches, a dome, one minaret
  k.box(0, 0, 0, 6.4, 7, 12.4, 'plasterWhite'); k.box(0, 7, 0, 6.8, 0.25, 12.8, 'plasterWhite'); for (const [r, z, w] of [[-Math.PI / 2, 0, 12.4], [Math.PI / 2, 0, 12.4]]) { const f = k.at(r < 0 ? -3.2 : 3.2, 0, z, r); for (let i = 0; i < 4; i++) for (const y of [0.4, 3.8]) { f.prop('niche', -w / 2 + ((i + 0.5) * w) / 4, y, 0.02, 0, 1, { a: [1.5, 2.5], m: 'plasterGreen' }); } }
  for (const s of [-1, 1]) { const f = k.at(0, 0, s * 6.2, s > 0 ? 0 : Math.PI); for (const x of [-1.6, 1.6]) for (const y of [0.4, 3.8]) f.prop('niche', x, y, 0.02, 0, 1, { a: [1.5, 2.5], m: 'plasterGreen' }); }
  dome(k, 0, 7.25, -1, 2.3, 2.6, 'plasterGreen', { kind: 'onion', finial: 2 }); k.prop('motijheel-minaret', -2.2, 0, 7, 0, 1, { a: [17, 0.75] }); k.hide(-2.2, 0, 7, 1.5, 16, 1.5, 'plasterWhite'); chhatri(k, 2.2, 7.25, 5.2, 1.5, 1.8, 'plasterWhite', { dome: 'onion', solid: false }); sign(k, '~দিলকুশা জামে মসজিদ', -3.26, 3.05, 0, 5, 0.62, -Math.PI / 2);
}
/** RAJUK Bhaban with the clock tower; the forecourt behind the iron fence is open ground. */
function rajuk(k: K) {
  tower(k, 'rajuk', [25, 11.4, 18.6], [[0, 0, 0, 25.4, 19, 11.8], [0, 19, -1.1, 15.6, 2.4, 8], [0, 21.2, 1.4, 3.7, 11.4, 3.7], [-3, 0, 7.3, 0.8, 4.4, 3.2], [3, 0, 7.3, 0.8, 4.4, 3.2], [0, 4, 7.3, 7.2, 1.2, 3.2]]); sign(k, '~রাজউক', 0, 16.95, 7.36, 3.4, 1.05);
}
function rajukYard(k: K) {
  const F = (x: number, z0: number, z1: number) => { const f = spot(k, x, (z0 + z1) / 2, -Math.PI / 2), l = z1 - z0; f.prop('motijheel-picket', 0, 0, 0, 0, 1, { a: [l, 0.7, 2] }); f.hide(0, 0, 0, l, 0.7, 0.36, 'concrete'); f.hide(0, 0.7, 0, l, 1.3, 0.1, 'metal', { soft: true }); };
  F(352.7, 268, 270.6); F(352.7, 273.4, 276.2); F(352.7, 278, 286.4);
  for (const [x, z] of [[351.9, 267.1], [355.9, 263.6], [352.9, 287], [358.3, 287]]) { const f = spot(k, x, z); f.box(0, 0, 0, 1.2, 0.6, 1.2, 'plasterPink'); f.box(0, 0.6, 0, 0.95, 2.2, 0.95, 'plasterCream'); f.box(0, 2.8, 0, 1.4, 0.3, 1.4, 'plasterPink'); f.prop('dome', 0, 3.1, 0, 0, 1, { a: [0.45, 0.6, 3, 0, 0, 0, 4], m: 'plasterPink' }); }
  const s = spot(k, 352.9, 272, -Math.PI / 2); s.box(0, 0, 0, 2.8, 1.35, 0.45, 'plasterCream'); sign(s, '~রাজউক', 0, 0.35, 0.28, 2.2, 0.75);
  for (const [x, z] of [[353.5, 269.4], [353.5, 281.4], [359, 274]]) { const f = spot(k, x, z); f.box(0, 0, 0, 0.8, 0.7, 2.6, 'plasterPink'); f.prop('pots', 0, 0.7, 0, Math.PI / 2, 1, { a: [2.2] }); }
  prop(spot(k, 359.2, 268), 'pickup', 0, 0, 0, 0.02, 1, { m: 'paintGreen' }); prop(spot(k, 359.2, 280.6), 'sports', 0, 0, 0, Math.PI); k.loot(353.6 - k.ox, 0, 284 - k.oz, 2); k.loot(359 - k.ox, 0, 271.2 - k.oz, 1); k.loot(353.6 - k.ox, 0, 275 - k.oz, 1);
}

export const OFFICES: LandmarkDef[] = [
  { id: 'citycentre', bn: 'সিটি সেন্টার', en: 'City Centre', osm: [686702285], clear: [{ x: 440.5, z: 144.6, hx: 10, hz: 7.4, rot: -0.519 }], x: 440.5, z: 144.6, rot: -0.519, area: 'motijheel', build: city },
  plain('janatabhaban', 'জনতা ব্যাংক ভবন', 'Janata Bank Bhaban', [497990569, 1080739123], 414.05, 165.35, 0.96, 14, 9.4, 'janata', [77], [[0, 0, 0, 13.7, 78, 8.8], [5.1, 0, -3.6, 4.6, 84, 4]], (k) => sign(k, 'জনতা ব্যাংক ভবন', 0, 4.4, 4.78, 6, 0.9)),
  { id: 'biman', bn: 'বিমান ভবন', en: 'Biman Bhaban', osm: [497984030], clear: [{ x: 434.1, z: 197.3, hx: 10.6, hz: 6.2, rot: -0.541 }], x: 434.1, z: 197.3, rot: -0.541, area: 'motijheel', build: biman },
  { id: 'balaka', bn: 'বলাকা চত্বর', en: 'Balaka', osm: [], clear: [{ x: 412.2, z: 200.6, hx: 1.8, hz: 1.8, rot: 0 }], x: 412.2, z: 200.6, rot: 0.6, area: 'motijheel', build: (k) => { k.prop('motijheel-balaka', 0, 0, 0, 0, 1, { a: [1.45, 12.4] }); k.cyl(0, 0, 0, 1.45, 0.95, 'concrete', { tint: -1 }); k.hide(0, 0.95, 0, 1.2, 9, 1.2, 'metal'); } },
  plain('bcic', 'বিসিআইসি ভবন', 'BCIC Bhaban', [417840457], 532.6, 256, -0.53, 17.4, 18, 'bcic', [66], [[-5.6, 0, 1.6, 6, 61, 14.6], [0, 0, -0.4, 6.2, 67, 16.6], [5.6, 0, -2.4, 6, 64, 13.6]], (k) => sign(k, '~বিসিআইসি ভবন', 0, 3, 8.5, 4.6, 0.8)),
  plain('sadharanbima', 'সাধারণ বীমা ভবন', 'Sadharan Bima Bhaban', [417838909], 549, 265.6, -0.75, 7.4, 17.4, 'grid', grid(7, 17, 33, 9, 3, 7, 0xc9c0a8, 0x33403f), [[0, 0, 0, 7.6, 34, 17.6]], (k) => sign(k, 'সাধারণ বীমা ভবন', 0, 3, 9.5, 5.6, 0.8)),
  plain('sadharancorp', 'সাধারণ বীমা কর্পোরেশন', 'Sadharan Bima Corporation', [298069058], 514.6, 282, 3.06, 19, 19, 'grid', grid(18, 18.4, 29.6, 8, 7, 6, 0xb7b0a0, 0x2f3a3c, 0.5), [[0, 0, 0, 18.6, 30.6, 19]], (k) => { k.at(-13, 0, -1).prop('motijheel-grid', 0, 0, 0, 0, 1, { a: grid(8, 12, 16, 4, 3, 4, 0xb7b0a0, 0x2f3a3c, 0.5) }); k.hide(-13, 0, -1, 8.4, 17, 12.4, 'concrete'); sign(k, 'সাধারণ বীমা কর্পোরেশন', 0, 3, 10.5, 7, 0.85); }),
  plain('roundend', 'বীমা টাওয়ার', 'Round-ended insurance tower', [497984048], 567.6, 284.4, -1.16, 19.5, 10, 'roundend', [48, 19, 9.4], [[-2.4, 0, 0, 14.6, 49, 9.6], [6.2, 0, 0, 5.6, 49, 7]], (k) => sign(k, 'বীমা টাওয়ার', -2, 3.05, 5.96, 5, 0.8)),
  plain('agrani', 'ব্যাংক ভবন', 'Dark bank block on Dilkusha Road', [497984046], 494.3, 237.7, 3.0, 14, 13.4, 'grid', grid(13.4, 13, 50, 14, 6, 6, 0x857d70, 0x23292b, 0.42), [[0, 0, 0, 14, 51, 13.6]], (k) => sign(k, 'ব্যাংক', 0, 3, 7.76, 4, 0.9)),
  plain('shilpabhaban', 'শিল্প ভবন', 'Shilpa Bhaban', [], 468.8, 229.4, 2.91, 13, 14, 'grid', grid(12.6, 12.4, 23, 6, 8, 7, 0x5fa3a0, 0x2f4a4c, 0.36), [[0, 0, 0, 13.2, 24, 13]], (k) => sign(k, '~শিল্প ভবন', 0, 3, 7.46, 4.6, 0.8)),
  plain('adamjee', 'আদমজী কোর্ট', 'Adamjee Court', [497990570], 375.2, 190.6, 0.14, 15.4, 11, 'sweep', [15, 10, 23, 4], [[1, 0, 0, 13.4, 24, 10.4], [-6.4, 0, -1.8, 2.2, 24, 6.4]], (k) => { k.at(9.2, 0, 3.6).prop('motijheel-grid', 0, 0, 0, 0, 1, { a: grid(4.6, 9, 20, 5, 2, 4, 0xd8c79f, 0x39332d) }); k.hide(9.2, 0, 3.6, 5, 20.9, 9.4, 'concrete'); sign(k, 'কোর্ট ভবন', 2, 3.05, 6.68, 5, 0.75); }),
  plain('shilpabank', 'শিল্প ব্যাংক ভবন', 'Shilpa Bank Bhaban', [498993372], 327.5, 200.9, Math.PI / 2, 15.6, 11, 'finbox', [14, 9, 68], [[0, 0, 0, 15.4, 70, 10.4]], (k) => sign(k, 'শিল্প ব্যাংক ভবন', 0, 4.1, 5.76, 6, 0.8)),
  plain('eunoos', 'ইউনুস সেন্টার', 'Eunoos Center', [498809437], 412.6, 264.8, Math.PI - 0.03, 15.4, 14.4, 'eunoos', [14.6, 14, 58], [[0, 0, -1.6, 15, 58.4, 11], [1.8, 0, 5.2, 11.4, 58.4, 4], [-3.9, 58, 3.6, 3.4, 4.4, 3.4]], (k) => sign(k, '~দিলকুশা টাওয়ার', 1.6, 4.06, 8.06, 5, 0.8)),
  plain('wapda', 'ওয়াপদা ভবন', 'WAPDA building (position estimated)', [497984062, 297867423], 524.4, 197.6, -0.57, 20, 10.6, 'grid', grid(19, 9.6, 36, 9, 11, 3, 0xd9d2bd, 0x3a474b, 0.46), [[0, 0, 0, 19.6, 37, 10.2]], (k) => sign(k, '~ওয়াপদা ভবন', 0, 3, 6.06, 6, 0.8)),
  { id: 'jibanbima', bn: 'জীবন বীমা ভবন', en: 'Jiban Bima Bhaban', osm: [295410872, 295410562], clear: [{ x: 367.6, z: 236, hx: 17, hz: 12, rot: 2.584 }], x: 369.9, z: 234.5, rot: 2.584, area: 'motijheel', build: jiban },
  { id: 'dilkushamosque', bn: 'দিলকুশা জামে মসজিদ', en: 'Dilkusha mosque', osm: [498993370], clear: [{ x: 355.6, z: 246.6, hx: 4, hz: 8, rot: 0 }], x: 355.8, z: 246, rot: 0, area: 'motijheel', build: mosque },
  { id: 'dilkushacircle', bn: 'দিলকুশা চত্বর', en: 'Dilkusha circle', osm: [], clear: [{ x: 366.3, z: 212.7, hx: 4.4, hz: 4.4, rot: 0 }], x: 366.3, z: 212.7, rot: 0, area: 'motijheel', build: (k) => { k.prop('motijheel-fountain', 0, 0, 0, 0, 1, { a: [2.1] }); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.hide(Math.sin(a) * 1.96, 0, Math.cos(a) * 1.96, 1.62, 0.62, 0.28, 'concrete', { rot: a }); if (i % 2) { k.prop('pots', Math.sin(a) * 3.3, 0, Math.cos(a) * 3.3, a, 1, { a: [1.8] }); } } k.hide(0, 0, 0, 0.6, 2.4, 0.6, 'concrete'); k.loot(2.9, 0, 0, 1); } },
  { id: 'rajuk', bn: 'রাজউক ভবন', en: 'RAJUK Bhaban', osm: [295409997], clear: [{ x: 366.6, z: 277.4, hx: 9, hz: 13, rot: 0 }], x: 366.8, z: 277.4, rot: -Math.PI / 2, area: 'motijheel', build: rajuk },
  { id: 'rajukyard', bn: 'রাজউক প্রাঙ্গণ', en: 'RAJUK forecourt', osm: [], clear: [{ x: 354.6, z: 275, hx: 3.6, hz: 18, rot: 0 }], x: 354, z: 275, rot: 0, area: 'motijheel', build: rajukYard },
];
