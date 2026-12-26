/** MRT Line 6: the viaduct through the whole map and its four stations. Line data and timetable are in ../train-path.ts, the drawing in ../pieces/metro.ts. */
import type { CityGround } from '../ground';
import { K, prop, rail, type Ctx } from '../../structures/kit';
import { MAP_HX, MAP_HZ } from '../frame';
import { chords } from '../pieces/metro';
import { BED, CROSS_0, CROSS_1, DECK_HALF, METRO_LEN, PIERS, PLAT_HALF, RISE, STATIONS, metroAt, type MetroStation } from '../train-path';
import type { Footprint, LandmarkDef } from '../types';

const pi = Math.PI, C = RISE.conc, D = RISE.deck, P = RISE.plat, L = PLAT_HALF;
/** The bed beyond a platform is wider for the steps down from the platform. */
const APRON = L + 3.4;
/** Inside length of the ticket hall each way; behind it are closed plant rooms. */
const HALL = 24, DOOR = 17.5;
const yawAt = (tx: number, tz: number) => Math.atan2(-tz, tx); // local X along the line, local Z to its right

/** Street stairs: side of the line (+1 right), end of the station, foot outward or toward the middle, one or two lanes, lift beside the landing. */
interface Way { side: 1 | -1; end: 1 | -1; out: boolean; wide?: boolean; slim?: boolean; lift?: boolean; /** distance of its door in the hall wall from the middle, if not DOOR */ door?: number }
/** Shops at the back of the footpath: side, x along the line, distance from the line, what it sells. */
type Shop = [1 | -1, number, number, number];
interface Spec { area: string; ways: Way[]; osm: number[]; shops: Shop[] }
const SPEC: Record<MetroStation['id'], Spec> = {
  shahbag: { area: 'shahbagh', shops: [[1, -1, 9.7, 0], [-1, -4, 9.2, 2]], osm: [1125773734], ways: [{ side: 1, end: -1, out: true, wide: true, lift: true }, { side: 1, end: 1, out: true, slim: true }, { side: -1, end: -1, out: true, wide: true }, { side: -1, end: 1, out: true, lift: true }] },
  du: { area: 'tsc', shops: [[-1, -4, 7.3, 2], [-1, 4, 7.3, 0], [1, 2, 8.3, 3]], osm: [1125773732], ways: [{ side: 1, end: -1, out: true, door: 21.4 }, { side: 1, end: 1, out: true, wide: true, lift: true }, { side: -1, end: -1, out: true, wide: true }, { side: -1, end: 1, out: true, wide: true, lift: true }] },
  secretariat: { area: 'secretariat', shops: [[-1, -32.5, 9.2, 0], [1, -32, 8.4, 1]], osm: [1125773733], ways: [{ side: 1, end: -1, out: false, slim: true }, { side: 1, end: 1, out: true, lift: true }, { side: -1, end: -1, out: true, lift: true }, { side: -1, end: 1, out: true, slim: true }] },
  motijheel: { area: 'motijheel', shops: [[1, -3.6, 10.4, 0], [1, -0.4, 10.4, 1], [1, 3.4, 10.4, 3], [-1, -4, 10.2, 2], [-1, 32, 10.5, 0]], osm: [1121953173], ways: [{ side: 1, end: -1, out: true, wide: true, lift: true }, { side: 1, end: 1, out: false }, { side: -1, end: -1, out: true, lift: true }, { side: -1, end: 1, out: true }] },
};
const RUN = 9, LANDING = 1.8, NARROW = 1.5, WIDE = 2.75, /** closed part of a street stair; from there on it is more than 2.6 m up and open below */ FOOT = 3.9;
const wayAt = (S: MetroStation, w: Way) => { // everything about one street stair in station coordinates
  const width = w.wide ? WIDE : w.slim ? 1.25 : NARROW, z = w.side * (S.w + 0.05 + width / 2), climb = (w.out ? -w.end : w.end) as 1 | -1, door = w.end * (w.door ?? DOOR), foot = door - climb * (LANDING / 2 + RUN);
  return { width, z, climb, foot, door, q: (w.side * climb) as 1 | -1 };
};

// ------------------------------------------------------------------ station
function station(k: K, S: MetroStation, spec: Spec, c: Ctx) {
  const W = S.w, idx = STATIONS.indexOf(S), g = c.terrain as unknown as CityGround, name = `${S.bn}\n${S.en}`;
  // ---- street level: five slim columns a side, on the footpath (never on the carriageway), each leaving 1.6 m or more to walk
  const cols: number[] = [], count = [0, 0];
  for (const s of [-1, 1] as const) {
    const busy = spec.ways.filter((q) => q.side === s).map((q) => { const y = wayAt(S, q), a = y.foot - y.climb * 1.7, b = y.foot + y.climb * (RUN + LANDING + (q.lift ? 2 : 0)); return [Math.min(a, b) - 0.5, Math.max(a, b) + 0.5]; });
    const road = (x: number, u: number) => g.sd(g.road, k.wx(x, s * u), k.wz(x, s * u)), foot = (x: number, u: number) => g.sd(g.foot, k.wx(x, s * u), k.wz(x, s * u));
    for (const x0 of [-30.4, -15.2, 0, 15.2, 30.4]) {
      let best = -9, bx = 0, bz = 0;
      for (let o = 0; o <= 4.8 && best < 1.62; o += 0.4) for (const x of o ? [x0 + o, x0 - o] : [x0]) {
        if (Math.abs(x) > 31.2) continue; let a = 3; while (a < 9 && Math.min(road(x, a), road(x - 0.4, a), road(x + 0.4, a)) < 0) a += 0.05; if (a > 8) continue; // a side road comes in here
        let b = a + 0.3; while (b < a + 5 && foot(x, b) < 0) b += 0.05; if (b < a + 1) b = a + 2.5; const stair = busy.some(([p, q]) => x > p && x < q), end = stair ? Math.min(b, W) : b;
        for (const z of [a + 0.36, W - 0.35]) { if (z < a + 0.35 || (stair && z > W - 0.3) || z > W + 0.45) continue; const free = Math.max(z - 0.3 - a, end - z - 0.3); if (free > best + 0.02) { best = free; bx = x; bz = z; } }
      }
      if (best < 1.6) continue; k.cyl(bx, -0.3, s * bz, 0.3, C - 0.6, 'concrete', { tint: -1 }); cols.push(+bx.toFixed(2), +(s * bz).toFixed(2)); count[s < 0 ? 0 : 1]++;
    }
  }
  k.prop('metro-shell', 0, 0, 0, 0, 1, { a: [W, count[0], ...cols], t: name });
  spec.shops.forEach(([s, x, z, what]) => { const q = k.at(x, 0, s * z, s > 0 ? pi : 0); q.prop('metro-kiosk', 0, 0, 0, 0, 1, { a: [2.4, what] }); q.hide(0, 0, -0.6, 2.4, 2.5, 0.12, 'wood'); q.hide(0, 0, 0.5, 2.4, 0.98, 0.32, 'wood'); for (const e of [-1, 1]) q.hide(e * 1.15, 0, 0, 0.1, 2.5, 1.3, 'wood'); q.hide(0, 2.45, 0, 2.5, 0.1, 1.4, 'wood'); });
  // ---- ticket hall; two openings in its floor let daylight down to the road and give a view of it
  const O0 = 2.5, O1 = 7.5, OZ = 1.3; for (const [x0, x1, z0, z1] of [[-HALL, -O1, -W, W], [-O1, -O0, -W, -OZ], [-O1, -O0, OZ, W], [-O0, O0, -W, W], [O0, O1, -W, -OZ], [O0, O1, OZ, W], [O1, HALL, -W, W]]) { const x = (x0 + x1) / 2, z = (z0 + z1) / 2, a = Math.max(z0, -W + 0.22), b = Math.min(z1, W - 0.22); k.box(x, C - 0.5, z, x1 - x0, 0.5, z1 - z0, 'plasterWhite', { text: '#plain', tint: 0.98 }); k.deco(x, C, (a + b) / 2, x1 - x0, 0.02, b - a, 'concrete', { text: '#pavers', tint: 1.22 }); }
  for (const e of [-1, 1]) { const x = (e * (O0 + O1)) / 2; for (const s of [-1, 1]) { rail(k.at(x, C, s * (OZ + 0.05)), O1 - O0, 'metal', 1.0, 1); rail(k.at(x + (s * (O1 - O0)) / 2, C, 0, pi / 2), 2 * OZ, 'metal', 1.0, 1); } }
  for (const e of [-1, 1]) k.deco((e * (O1 + DOOR)) / 2, C + 0.02, 0, DOOR - O1, 0.012, 0.3, 'paintYellow');
  for (const e of [-1, 1]) {
    k.box(e * (L + HALL - 0.3) / 2, C - 0.5, 0, L - HALL - 0.3, D - 0.1 - C, 6.6, 'plasterWhite', { text: '#plain', tint: 0.98 }); k.box(e * (L - 0.15), C - 0.5, 0, 0.3, D - 0.1 - C, 2 * W - 0.2, 'brick', { tint: 0.86 }); for (const s of [-1, 1]) { k.box(e * (HALL + 0.15), C - 0.5, s * (3.3 + W - 0.1) / 2, 0.3, D - 0.1 - C, W - 3.4, 'brick', { tint: 0.86 }); } k.deco(e * (HALL - 0.03), C, 0, 0.06, D - 0.6 - C, 2 * W - 0.46, 'plasterCream', { text: '#plain', tint: 1.1 }); k.deco(e * (HALL - 0.08), C, 0, 0.06, 1.1, 2 * W - 0.46, 'paintGreen', { text: '#plain', tint: 0.75 });
    for (const s of [-1, 1]) k.prop('door', e * HALL - e * 0.06, C, s * 4.6, -e * pi / 2, 1, { a: [1.2, 2.2, 0, 9], m: 'metal' });
  }
  for (const s of [-1, 1]) { // long walls: strip windows between brick, one doorway to each street stair
    const w = k.at(0, 0, s * W, s > 0 ? 0 : pi), T = 0.22, B = 0.86;
    w.box(0, C + 2.6, -T / 2, 2 * HALL, 2.0, T, 'brick', { tint: B });
    const [d0, d1] = spec.ways.filter((q) => q.side === s).map((q) => wayAt(S, q).door * s).sort((p, q) => p - q);
    for (const [a, b] of [[-HALL, d0 - 0.85], [d0 + 0.85, d1 - 0.85], [d1 + 0.85, HALL]]) w.box((a + b) / 2, C, -T / 2, b - a, 0.95, T, 'brick', { tint: B });
    for (const x of [d0 - 1.05, d0 + 1.05, d1 - 1.05, d1 + 1.05]) w.box(x, C + 0.95, -T / 2, 0.4, 1.65, T, 'plasterCream', { text: '#plain', tint: 1.1 });
    for (const x of [-12, -7.9, 0, 7.9, 12]) w.box(x, C + 0.95, -T / 2, 0.45, 1.65, T, 'plasterCream', { text: '#plain', tint: 1.1 });
    for (const x of [d0, d1]) { w.door(x, C, 0, 1.7); w.prop('metro-hang', x, C + 2.68, -0.35, 0, 1, { a: [1.6, 0.46, 0.5], t: 'বাহির\nExit' }); }
  }
  k.box(0, D - 0.6, 0, 2 * L, 0.6, 6.2, 'plasterWhite', { text: '#plain', tint: 0.96 });
  for (const x of [-20.5, -6.4, 6.4, 20.5]) for (const s of [-1, 1]) k.box(x, C, s * 2.6, 0.75, D - 0.6 - C, 0.75, 'plasterCream', { text: '#plain', tint: 1.1 });
  k.prop('metro-lamps', 0, D - 0.6, 0, 0, 1, { a: [2.6, 1.5, ...[-18.5, -11, -3.6, 3.6, 11, 18.5].flatMap((x) => [x, -1.7, x, 1.7])] });
  for (const x of [-17, 0, 17]) k.prop('bulb', x, D - 0.7, 0, 0, 1, { a: [1.8, 1.6] });
  for (const e of [-1, 1]) { // fare gates with two wide openings, glass fence to the walls
    const x = e * 14.5; k.prop('metro-gates', x, C, 0, pi / 2, 1, { a: [5] }); k.hide(x, C, 0, 1.5, 1.0, 3.7, 'metal');
    for (const s of [-1, 1]) { const a = 3.3, b = W - 0.24; k.prop('rail', x, C, s * (a + b) / 2, pi / 2, 1, { a: [b - a, 1.05, 1], m: 'metal' }); k.hide(x, C, s * (a + b) / 2, 0.08, 1.05, b - a, 'metal', { soft: true }); }
    k.prop('metro-hang', x + e * 0.2, C + 2.7, 0, e * pi / 2, 1, { a: [2.6, 0.62, 2.05], t: e < 0 ? 'প্ল্যাটফর্ম ১ ও ২\nPlatforms 1, 2' : 'টিকিট গেট\nTicket gates' });
    k.prop('metro-tickets', e * (HALL - 0.42), C, 0, -e * pi / 2, 1, { a: [5] }); k.hide(e * (HALL - 0.42), C, 0, 0.7, 2.2, 5, 'metal');
  }
  k.prop('metro-desk', 0, C, 0); k.hide(0, C, 0, 1.6, 1.08, 1.6, 'wood');
  k.prop('metro-map', 9.6, C + 0.0, 0, pi / 2, 1, { a: [2.8, 2.1, idx] }); k.hide(9.6, C, 0, 0.12, 2.1, 2.8, 'metal'); k.prop('metro-ad', 9.52, C, 0, -pi / 2, 1, { a: [2.8, 2.1, idx], t: 'পদ্মা চা' });
  k.prop('metro-map', -9.6, C + 0.0, 0, -pi / 2, 1, { a: [2.8, 2.1, idx] }); k.hide(-9.6, C, 0, 0.12, 2.1, 2.8, 'metal'); k.prop('metro-ad', -9.52, C, 0, pi / 2, 1, { a: [2.8, 2.1, idx + 1], t: 'শীতল পানি' });
  for (const s of [-1, 1]) { k.prop('metro-bench', s * 19.4, C, -s * 1.1, 0, 1, { a: [5] }); k.hide(s * 19.4, C, -s * 1.1, 2.8, 0.45, 0.46, 'metal'); prop(k, 'locker', s * 13.2, C, s * (W - 0.55), s > 0 ? pi : 0, 1, { m: 'paintRed' }); }

  // ---- platforms, one each side; the second is the first turned round, so stairs and escalators sit crosswise
  for (const s of [-1, 1]) {
    const f = k.at(0, 0, 0, s > 0 ? 0 : pi), zi = 3.06, zm = 5.0, zo = W - 0.22, lane = (zm + zo) / 2, lw = zo - zm, th = 0.4;
    const slab = (x0: number, x1: number, a: number, b: number) => f.box((x0 + x1) / 2, P - th, (a + b) / 2, x1 - x0, th, b - a, 'concrete', { text: '#pavers', tint: 1.18 });
    slab(-L, L, zi, zm); slab(-L, -7.4, zm, zo); slab(-2.4, 7.3, zm, zo); slab(12.3, L, zm, zo);
    f.prop('metro-doors', 0, P, 2.93, 0, 1, { a: [L] }); f.hide(0, D - 0.1, 2.93, 2 * L, P - D + 1.6, 0.26, 'metal');
    // stair from the middle of the hall outward, escalator from the outer end inward
    const rise = P - C, st = f.at(1.2, C, lane, pi / 2); // local Z runs along +X
    st.prop('metro-stair', 0, 0, 0, 0, 1, { a: [9.9, rise, lw, 0, 0, 1.2, 2] }); st.ramp(0, 0, 2.475, lw, rise / 2, 4.95, 'concrete', { tint: -1 }); st.hide(0, 0, 4.95 + 3.075, lw, rise / 2, 6.15, 'concrete'); st.ramp(0, rise / 2, 6.15 + 2.475, lw, rise / 2, 4.95, 'concrete', { tint: -1 });
    const es = f.at(-12.3, C, lane, pi / 2); es.prop('metro-stair', 0, 0, 0, 0, 1, { a: [9.9, rise, lw, 1, 0, 0, 2] }); es.ramp(0, 0, 4.95, lw, rise, 9.9, 'metal', { tint: -1 });
    // balustrades on the hall side (local X of a flight points away from the wall)
    const bal = (q: K, z: number, y: number, run: number, h: number) => { q.prop('metro-guard', lw / 2 + 0.07, y, z, 0, 1, { a: [run, h, 0.12, 1.0] }); q.ramp(lw / 2 + 0.07, y + 0.95, z + run / 2, 0.12, h, run, 'brick', { tint: -1 }); };
    bal(st, 0, 0, 4.95, rise / 2); bal(st, 6.15, rise / 2, 4.95, rise / 2); rail(st.at(lw / 2 + 0.05, rise / 2, 5.55, pi / 2), 1.2); bal(es, 0, 0, 9.9, rise);
    for (const [a, b, shut] of [[7.3, 12.3, 7.3], [-7.4, -2.4, -7.4]]) { rail(f.at((a + b) / 2, P, zm + 0.04), b - a, 'metal', 1.0, 1); rail(f.at(shut, P, lane, pi / 2), lw, 'metal', 1.0, 1); }
    // outer wall: chest-high parapet, boards on it give standing cover
    f.box(0, P, W - 0.11, 2 * L, 1.05, 0.22, 'concrete', { tint: 1.12 });
    for (const [x, kind] of [[-26, 0], [-13.4, 1], [2.4, 2], [16.4, 1], [27.6, 0]] as const) { f.box(x, P + 1.05, W - 0.13, 2.7, 1.25, 0.16, 'plasterCream', { text: '#plain', tint: 1.1 }); const q = f.at(x, P + 0.5, W - 0.25, pi); if (kind === 0) q.prop('metro-sign', 0, 0.75, 0, 0, 1, { a: [2.5, 0.62], t: name }); else if (kind === 1) q.prop('metro-map', 0, 0, 0, 0, 1, { a: [2.5, 1.7, idx] }); else q.prop('metro-ad', 0, 0, 0, 0, 1, { a: [2.5, 1.7, idx + s + 1], t: ['রং চা', 'ঢাকা বিস্কুট', 'শীতল পানি'][(idx + s + 1) % 3] }); }
    for (const x of [-21.8, -17.6, 5, 22.4]) { f.prop('metro-bench', x, P, W - 0.62, pi, 1, { a: [4] }); f.hide(x, P, W - 0.6, 2.2, 0.45, 0.46, 'metal'); }
    // lift and a store cabin: solid blocks for cover near both ends
    f.prop('metro-lift', 19.6, P, 5.75, pi, 1, { a: [2.7, 0, 1.7, 1.7] }); f.hide(19.6, P, 5.75, 1.7, 2.7, 1.7, 'concrete');
    f.box(-29.3, P, 5.7, 2.6, 2.4, 1.6, 'plasterCream', { text: '#plain', tint: 1.08 }); f.deco(-29.3, P + 2.4, 5.7, 2.8, 0.1, 1.8, 'paintGreen'); f.prop('door', -29.3, P, 4.9, pi, 1, { a: [1, 2.1, 0, 9], m: 'paintGreen' });
    f.prop('metro-hang', -15.5, P + 2.75, 3.9, pi / 2, 1, { a: [1.5, 0.55, 2.0], t: s > 0 ? 'উত্তরা\nUttara' : idx === 3 ? 'শেষ স্টেশন\nLast station' : 'মতিঝিল\nMotijheel', m: 'glass' }); f.prop('metro-hang', 14.5, P + 2.75, 3.9, pi / 2, 1, { a: [2.0, 0.5, 2.0], t: s > 0 ? 'প্ল্যাটফর্ম ২\nPlatform 2' : 'প্ল্যাটফর্ম ১\nPlatform 1' });
    // both ends: wall, gate, steps down to the bed of the viaduct
    for (const e of [-1, 1]) {
      f.box(e * (L - 0.15), D - 0.6, (4.42 + W) / 2, 0.3, P - D + 1.75, W - 4.42, 'brick', { tint: 0.86 }); f.at(e * L, 0, 3.74, (e * pi) / 2).door(0, P, 0, 1.3, 0.3);
      f.ramp(e * (L + 1.15), D, 3.74, 1.28, P - D, 2.3, 'concrete', { rot: (-e * pi) / 2, text: '#steps' });
      f.box(e * (L + 1.7), D - 0.5, 4.5, 3.4, 1.62, 0.16, 'concrete'); f.box(e * (APRON - 0.08), D - 0.5, (BED + 4.58) / 2, 0.16, 1.62, 4.58 - BED, 'concrete');
      f.prop('metro-sign', e * (L - 0.32), P + 0.55, 5.6, (-e * pi) / 2, 1, { a: [1.5, 0.5], m: 'paintRed', t: 'লাইনে নামা নিষেধ\nTrains run here' });
    }
    // loot: the best spot of a station is on platform 1, out at the end beside the gate
    f.loot(s < 0 ? -26.4 : 25, P, 5.9, s < 0 ? 3 : 2); f.loot(s < 0 ? 24.6 : -24.2, P, 5.7, 1); f.loot(s < 0 ? 4.2 : 4.2, P, 4.1, s < 0 ? 1 : 2);
  }
  for (const e of [-1, 1]) k.box(e * (L + 1.7), D - 0.5, 0, 3.4, 0.5, 9.16, 'concrete');
  k.loot(-21.6, C, 4.2, 2); k.loot(21.8, C, -4.4, 1); k.loot(0, C, 5.4, 1); k.loot(0.4, C, -5.2, 2);
  // ---- roof
  const eave = 2.95, R = 4.3, A = W + 0.5; k.prop('metro-roof', 0, P, 0, 0, 1, { a: [W, eave, R] });
  { const at = (t: number) => [Math.cos(t) * A, P + eave + Math.sin(t) * R] as const, t1 = Math.acos(1.9 / A), q = [0, 0.36, 0.72, t1]; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const [z0, y0] = at(q[i]), [z1, y1] = at(q[i + 1]); k.ramp(0, y0, (s * (z0 + z1)) / 2, 2 * L + 1.4, y1 - y0, z0 - z1, 'tinGreen', { tint: -1, rot: s > 0 ? pi : 0 }); } }

  // ---- stairs from both footpaths
  for (const w of spec.ways) {
    const { width, z, climb, foot, q } = wayAt(S, w), f = k.at(foot, 0, z, (climb * pi) / 2); // local Z climbs, local X toward the station is q
    f.prop('metro-stair', 0, 0, 0, 0, 1, { a: [RUN, C, width, w.wide ? 2 : 0, 0.3, 0, 3, FOOT] }); f.prop('metro-canopy', 0, 0, 0, 0, 1, { a: [RUN, C, width, LANDING, q], t: name }); f.box(0, C - 0.25, RUN + LANDING / 2, width + 0.1, 0.25, LANDING, 'concrete');
    f.prop('metro-guard', -q * (width / 2 + 0.06), 0, 0, 0, 1, { a: [RUN, C, 0.12, 1.02, FOOT] });
    // closed foot, then three short wedges: people walk through under the upper part. Brick rail below, open steel rail above and on the station side
    const k1 = C / RUN, up = (RUN - FOOT) / 3, out = -q * (width / 2 + 0.06); f.ramp(0, 0, FOOT / 2, width, FOOT * k1, FOOT, 'concrete', { tint: -1 }); f.hide(out, 0, FOOT / 2, 0.12, 0.97, FOOT, 'brick'); f.ramp(out, 0.97, FOOT / 2, 0.12, FOOT * k1, FOOT, 'brick', { tint: -1 }); f.hide(-out, 0, FOOT / 2 + 0.4, 0.08, FOOT * k1 + 0.6, FOOT - 0.8, 'metal', { soft: true });
    for (let i = 0; i < 3; i++) { const z0 = FOOT + i * up; f.ramp(0, z0 * k1, z0 + up / 2, width, up * k1, up, 'concrete', { tint: -1 }); for (const e of [-1, 1]) f.hide(e * out, z0 * k1 - 0.3, z0 + up / 2, 0.08, up * k1 + 1.25, up, 'metal', { soft: true }); }
    f.box(-q * (width / 2 + 0.06), C - 0.25, RUN + LANDING / 2, 0.12, 1.3, LANDING, 'brick', { tint: 0.86 });
    if (w.lift) { const lz = RUN + LANDING + 0.95; f.prop('metro-lift', 0, 0, lz, pi, 1, { a: [C + 3.1, C, Math.min(2, width), 1.9] }); f.hide(0, -0.3, lz, Math.min(2, width), C + 3.4, 1.9, 'concrete'); if (width > 2) f.box(0, C - 0.25, RUN + LANDING - 0.06, width, 1.3, 0.12, 'brick', { tint: 0.86 }); }
    else f.box(0, C - 0.25, RUN + LANDING - 0.06, width + 0.1, 1.3, 0.12, 'brick', { tint: 0.86 });
  }
}

// ------------------------------------------------------------------ viaduct
/** Spans with noise barriers on [left, right], by metres along the line: hospital, university and High Court side; open stretches between them stay firing lines. */
const QUIET: [number, number, 1 | 2 | 3][] = [[252, 305, 1], [383, 435, 3], [658, 708, 1], [791, 845, 2], [901, 957, 1], [1183, 1239, 3], [1293, 1345, 2], [1452, 1507, 1]];
function viaduct(k: K, c: Ctx) {
  const g = c.terrain as unknown as CityGround, inMap = (s: number, pad = 10) => { const m = metroAt(s); return Math.abs(m.x) < MAP_HX + pad && Math.abs(m.z) < MAP_HZ + pad; }, m = metroAt(0);
  const gap = (s: number) => STATIONS.find((q) => Math.abs(q.s - s) < L + 2);
  let side = 1, since = 0;
  for (let i = 0; i < PIERS.length; i++) {
    const [s, o = 0] = PIERS[i], a = metroAt(s, { x: 0, z: 0, tx: 1, tz: 0 }), px = a.x - a.tz * o, pz = a.z + a.tx * o, here = inMap(s, 0), f = k.at(px, 0, pz, yawAt(a.tx, a.tz)), road = here && g.sd(g.road, px, pz) < 0.8;
    f.prop('metro-pier', 0, 0, 0, 0, 1, { a: [RISE.soffit, -o, road ? 1 : 0] });
    if (here) { f.hide(0, -0.3, 0, 1.3, RISE.soffit - 1.5, 1.3, 'concrete'); f.hide(0, RISE.soffit - 1.8, -o * 0.8, 1.5, 1.8, 2.9, 'concrete'); if (road) f.hide(0, -0.2, 0, 4, 0.4, 1.96, 'concrete'); }
    if (i + 1 >= PIERS.length) break;
    const next = PIERS[i + 1][0], st = gap((s + next) / 2);
    if (st) { for (const e of [-1, 1]) { const s0 = st.s + (e < 0 ? -APRON : L), b = metroAt(s0); k.prop('metro-span', b.x, D, b.z, 0, 1, { a: [s0, s0 + APRON - L, 16] }); } const b = metroAt(st.s - L); k.prop('metro-span', b.x, D, b.z, 0, 1, { a: [st.s - L, st.s + L, 64] }); continue; }
    const s0 = STATIONS.some((q) => Math.abs(q.s + 33.2 - s) < 1) ? s + APRON - 33.2 : s, s1 = STATIONS.some((q) => Math.abs(q.s - 33.2 - next) < 1) ? next - APRON + 33.2 : next, mid = (s0 + s1) / 2;
    const near = inMap(s0) || inMap(s1), bar = QUIET.find((q) => mid > q[0] && mid < q[1])?.[2] ?? 0;
    metroAt(s0, m); k.prop('metro-span', m.x, D, m.z, 0, 1, { a: [s0, s1, near ? bar | 4 | (s1 > CROSS_0 && s0 < CROSS_1 ? 8 : 0) : 32] });
    if (!near) continue;
    const cs = chords(s0, s1);
    for (let j = 0; j + 1 < cs.length; j++) {
      const p = metroAt(cs[j], { x: 0, z: 0, tx: 1, tz: 0 }), q = metroAt(cs[j + 1], { x: 0, z: 0, tx: 1, tz: 0 }), at = (r: typeof p, u: number) => [r.x - r.tz * u, r.z + r.tx * u];
      const slab = (u: number, wide: number, y: number, h: number, more: number) => { const [x0, z0] = at(p, u), [x1, z1] = at(q, u), len = Math.hypot(x1 - x0, z1 - z0); k.at((x0 + x1) / 2, D, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0)).hide(0, y, 0, len + more, h, wide, 'concrete'); };
      const turn = Math.abs(p.tx * q.tz - p.tz * q.tx); // corners of neighbouring boxes meet on the outside of a bend
      slab(0, 2 * DECK_HALF, -0.5, 0.5, turn * DECK_HALF); slab(0, 3.9, -2.3, 1.8, 0.05); for (const e of [-1, 1]) slab(e * 3.38, 0.16, -0.36, bar & (e < 0 ? 1 : 2) ? 2.86 : 1.48, 0.06);
    }
    // cabinets on the bed: cover every 13 to 17 m, on alternate sides, clear of the trains
    for (let q = s0 + 6; q < s1 - 3; q += 14) {
      const b = metroAt(q); if (Math.abs(b.x) > MAP_HX - 6 || Math.abs(b.z) > MAP_HZ - 6) continue;
      side = -side; const f2 = k.at(b.x, D, b.z, yawAt(b.tx, b.tz)); f2.prop('metro-box', 0, 0, side * (BED - 0.29), side > 0 ? pi : 0, 1, { a: [side > 0 ? 1 : 0] }); f2.hide(0, 0, side * (BED - 0.27), 1.3, 1.12, 0.54, 'metal');
      if (++since % 8 === 0) { const id = STATIONS.reduce((x, y) => (Math.abs(y.s - q) < Math.abs(x.s - q) ? y : x)).id; new K(c, SPEC[id].area, f2.ox, f2.oy, f2.oz, f2.rot).loot(1.2, 0, side * (BED - 0.4), since % 16 === 0 ? 2 : 1); }
    }
  }
}

const lineAt = metroAt(METRO_LEN / 2);
export const metro: LandmarkDef[] = [
  { id: 'metro-line', bn: 'এমআরটি লাইন ৬', en: 'MRT Line 6 viaduct', osm: [498175908], x: lineAt.x, z: lineAt.z, rot: 0, area: 'paltan', build(k, c) { viaduct(new K(c, k.area, 0, k.oy, 0, 0), c); } },
  ...STATIONS.map((S): LandmarkDef => {
    const m = metroAt(S.s, { x: 0, z: 0, tx: 1, tz: 0 }), rot = yawAt(m.tx, m.tz), spec = SPEC[S.id], co = Math.cos(rot), si = Math.sin(rot);
    const foot = (x: number, z: number, hx: number, hz: number): Footprint => ({ x: m.x + x * co + z * si, z: m.z - x * si + z * co, hx, hz, rot });
    const clear = spec.ways.map((w) => { const { width, z, climb, foot: f } = wayAt(S, w), a = f - climb * 1.6, b = f + climb * (RUN + LANDING + (w.lift ? 2 : 0)); return foot((a + b) / 2, z, Math.abs(b - a) / 2, width / 2 + 0.3); });
    for (const s of [-1, 1]) clear.push(foot(0, s * (S.w - 0.2), L, 0.9)); for (const [s, x, z] of spec.shops) clear.push(foot(x, s * (z - 0.5), 1.4, 1.4));
    return { id: 'metro-' + S.id, bn: S.bn + ' মেট্রো স্টেশন', en: S.en + ' Metro Station', osm: spec.osm, clear, x: m.x, z: m.z, rot, area: spec.area, build(k, c) { station(k, S, spec, c); } };
  }),
];

/** The street stairs of a station in station coordinates (X along the line, Z to the right); foot = X of the lowest step, climb = direction of the climb along X. For the walk check, bots and the map. */
export const metroWays = (id: MetroStation['id']) => { const S = STATIONS.find((q) => q.id === id)!; return SPEC[id].ways.map((w) => ({ ...w, ...wayAt(S, w) })); };
