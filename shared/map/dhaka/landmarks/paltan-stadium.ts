/** National Stadium and the Maulana Bhasani hockey stadium: two ovals of repeated facets, each drawn by one prop. */
import { bulb, prop, wall, type K, type Look } from '../../structures/kit';
import type { LandmarkDef } from '../types';
import { B, D, H, goods, sign, world } from './paltan-lib';

const PI = Math.PI;
/** Ring of an oval: half circles of radius r1 on both ends of straights of half length s. */
interface Ring { r0: number; r1: number; s: number; y0: number; y1: number; rows: number; back: number; n: number; m: number; gate: number; out: number; fill?: boolean }
type Kind = 'plain' | 'tunnel' | 'shop' | 'none';
interface Facet { kind: Kind; roof?: 0 | 1 | 2; col?: number; t?: string; fit?: (f: K, w: number, z0: number, z1: number) => void }
const TH = 3; // tunnel height, as in the paltan-stand piece
const LOOK: Look = { wall: 'concrete', trim: 'plasterWhite', wood: 'paintBlue', plain: true };

function facet(f: K, R: Ring, ang: number, hw: number, q: Facet) {
  if (q.kind === 'none') return;
  const cs = Math.cos(ang), W = (r: number) => hw + r * Math.sin(ang), Z = (r: number) => r * cs, rb = R.r1 - R.back, rf = R.r0 + 0.95, { y0, y1, r0, r1 } = R, slope = (y1 - y0) / (rb - rf), tw = q.kind === 'tunnel' ? R.gate : 0;
  f.prop('paltan-stand', 0, 0, 0, 0, 1, { a: [r0, r1, ang, hw, y0, y1, R.rows, R.back, tw, q.roof ?? 0, q.col ?? 0, R.out], t: q.t });
  const ramp = (x: number, w: number, ra: number, rc: number) => f.ramp(x, y0 + (ra - rf) * slope, (Z(ra) + Z(rc)) / 2, w, (rc - ra) * slope, Z(rc) - Z(ra), 'concrete', { tint: -1 });
  f.box(0, y1, Z(r1) - 0.1, 2 * W(r1), 0.95, 0.18, 'concrete');
  if (q.kind === 'plain') {
    H(f, -W(rb), W(rb), 0, y0, Z(r0), Z(rb)); ramp(0, 2 * W(rb), rf, rb); f.box(0, 0, (Z(rb) + Z(r1)) / 2, 2 * W(r1), y1 - 0.02, Z(r1) - Z(rb), 'concrete');
    // solid steps buried under the seats, each within one stride of the next: a body put inside the stand rises out of it instead of being pushed to and fro between two overlapping ramps
    if (R.fill) for (let h = 0.46; h < y1; h += 0.46) H(f, -W(rb), W(rb), 0, h, Z(Math.max(r0, rf + (h + 0.16 - y0) / slope)), Z(r1) - 0.05);
  } else if (q.kind === 'tunnel') {
    for (const s of [-1, 1]) { const a = W(rb) - tw, b = W(r1) - tw; H(f, s > 0 ? tw : -tw - a, s > 0 ? tw + a : -tw, 0, y0, Z(r0), Z(rb)); ramp(s * (tw + a / 2), a, rf, rb); f.box(s * (tw + b / 2), 0, (Z(rb) + Z(r1)) / 2, b, y1 - 0.02, Z(r1) - Z(rb), 'concrete'); f.ramp(s * (tw + 1.1), 0, Z(r0) - 0.9, 1.7, y0, 1.8, 'concrete', { text: '#steps' }); }
    const rc = rf + (TH + 0.3 - y0) / slope; H(f, -tw, tw, TH, TH + 0.3, Z(rc), Z(r1)); if (rc < rb) ramp(0, 2 * tw, rc, rb); f.box(0, TH + 0.3, (Z(rb) + Z(r1)) / 2, 2 * tw, y1 - TH - 0.32, Z(r1) - Z(rb), 'concrete');
    f.door(0, 0, Z(r1), 2 * tw, 0.4); bulb(f, 0, TH, (Z(rb) + Z(r1)) / 2, 0.2);
  } else {
    const rs = r1 - 5.8, ys = y0 + (rs - rf) * slope, w = W(rs), zs = Z(rs), z1 = Z(r1), c = 3.15;
    H(f, -W(rb), W(rb), 0, y0, Z(r0), zs); ramp(0, 2 * W(rb), rf, rs); ramp(0, 2 * W(rb), rs, rb); f.box(0, c, (zs + Z(rb)) / 2, 2 * W(rb), ys - c, Z(rb) - zs, 'concrete'); f.box(0, c, (Z(rb) + z1) / 2, 2 * W(r1), y1 - c - 0.02, z1 - Z(rb), 'concrete');
    wall(f.at(0, 0, z1), 2 * W(r1), 0, c, 'SS', { ...LOOK }); D(f, -w, w, 0, 0.03, zs, z1 - 0.2, 'tile'); f.deco(0, 0, zs + 0.04, 2 * w, c, 0.1, 'plasterCream');
    for (const s of [-1, 1]) f.deco(s * ((w + W(r1)) / 2 - 0.02), 0, (zs + z1) / 2, 0.08, c, z1 - zs, 'plasterCream', { rot: s * ang });
    bulb(f, 0, c, (zs + z1) / 2); q.fit?.(f, W((r1 + rs) / 2) - 0.1, zs + 0.1, z1 - 0.22);
  }
}
/** Calls back once per facet with its frame and its number: 0..n-1 south end from west to east, n..2n-1 north end from east to west, then the east and the west side. */
function ring(k: K, R: Ring, of: (i: number) => Facet) {
  const st = PI / R.n, m = R.m; let i = 0;
  for (let e = 0; e < 2; e++) for (let j = 0; j < R.n; j++, i++) facet(k.at(0, 0, e ? -R.s : R.s, -PI / 2 + (j + 0.5) * st + e * PI), R, st / 2, 0, of(i));
  for (let e = 0; e < 2; e++) for (let j = 0; j < m; j++, i++) facet(k.at(0, 0, (e ? 1 : -1) * (j - (m - 1) / 2) * ((2 * R.s) / m), e ? -PI / 2 : PI / 2), R, 0, R.s / m, of(i));
}

const kit = (kind: number, table: number, tier: 1 | 2 | 3) => (f: K, w: number, z0: number, z1: number) => {
  prop(f, 'counter', -w + 1.7, 0, z0 + 2.2, 0, 1, { t: 'goods', a: [table] }); prop(f, 'shelf', w - 1.5, 0, z0 + 2.6, PI / 2, 1, { a: [table + 3] });
  goods(f, 0, z0 + 0.08, 0, 2 * w - 1.4, kind, 2.5); f.loot(-w + 1.7, 0, z0 + 1.1, tier); f.loot(0.6, 0, z0 + 1.2, 1);
};
const NAMES = ['ক্রীড়া সামগ্রী|ট্রফি ও মেডেল', 'টিভি মেরামত|রিমোট ও ব্যাটারি', 'জার্সি প্রিন্ট|ব্যাট ঘর', 'ইলেকট্রনিক্স|ফ্যান ও লাইট', 'ফুটবল বুট|ক্যারম বোর্ড', 'সাউন্ড সিস্টেম|মাইক ভাড়া', 'ব্যায়াম সামগ্রী|সাইকেল পার্টস'];
const SHOPS: Record<number, Facet> = {
  1: { kind: 'shop', t: '+ক্রিকেট ব্যাট ঘর|+খেলাঘর স্পোর্টস', fit: kit(0, 1, 2) }, 2: { kind: 'shop', t: '+জার্সি বিতান|+টিম পোশাক', fit: kit(1, 0, 1) },
  10: { kind: 'shop', t: '+ট্রফি ও ক্রেস্ট|+মেডেল হাউস', fit: kit(2, 3, 2) }, 12: { kind: 'shop', t: '+রেডিও টিভি ঘর|+খেলার সাথী', fit: kit(0, 4, 1) },
  20: { kind: 'shop', t: '+জার্সি মেলা|+প্রিন্ট করা হয়', fit: kit(1, 2, 1) }, 25: { kind: 'shop', t: '+বিজয় স্পোর্টস|+ব্যাট মেরামত', fit: kit(0, 0, 2) }, 26: { kind: 'shop', t: '+ট্রফি প্যালেস|+ক্রেস্ট তৈরি', fit: kit(2, 1, 1) },
};
function national(k: K) {
  const R: Ring = { r0: 29.5, r1: 42, s: 4, y0: 1, y1: 7, rows: 9, back: 3, n: 15, m: 1, gate: 2, out: 1 };
  ring(k, R, (i) => {
    const col = [0, 1, 0, 2, 0, 1, 2][i % 7], west = i === 31 || i === 0 || i === 29, roof = west ? 2 : 1;
    if (i === 7) return { kind: 'tunnel', roof, col, t: 'গেট ৫' }; if (i === 22) return { kind: 'tunnel', roof, col, t: 'গেট ১০' }; if (i === 3) return { kind: 'tunnel', roof, col, t: 'গেট ১' }; if (i === 18) return { kind: 'tunnel', roof, col, t: 'গেট ৮' };
    if (i === 30) return { kind: 'tunnel', roof, col, t: 'গেট ৭' }; if (i === 31) return { kind: 'tunnel', roof, col: 1, t: 'জাতীয় স্টেডিয়াম' };
    return SHOPS[i] ? { ...SHOPS[i], roof, col } : { kind: 'plain', roof, col, t: NAMES[i % NAMES.length] };
  });
  k.prop('paltan-field', 0, 0, 0, 0, 1, { a: [29.5, 4, 15.5, 21.5] });
  for (const s of [-1, 1]) { k.prop('paltan-goal', 0, 0.06, s * 20.7, s > 0 ? 0 : PI, 1, { a: [5.4, 2.4, 1.6] }); for (const x of [-2.7, 2.7]) k.hide(x, 0, s * 20.7, 0.12, 2.4, 0.12, 'metal'); k.hide(0, 0, s * 22.1, 5.4, 1, 0.1, 'metal', { soft: true }); k.box(0, 0, s * 24.6, 7, 0.95, 0.3, 'signage', { text: s > 0 ? 'স্বাগতম' : 'খেলাধুলায় সুস্থ দেহ' }); }
  // cover on and around the pitch: rolled covers, boards, dugouts, practice wall
  for (const [x, z, r, l] of [[-7, 6.5, 0.25, 5], [6.5, -6, 0.2, 5], [8.5, 12, PI / 2 + 0.2, 4], [-9, -12.5, PI / 2 - 0.15, 4], [0.5, 0.8, 1.1, 3.4]]) { k.prop('paltan-roll', x, 0.08, z, r, 1, { a: [l, 0.55], m: x > 0 ? 'clothBlue' : 'clothGreen' }); k.hide(x, 0, z, l, 1.14, 0.95, 'clothBlue', { rot: r }); }
  const AD = ['জাতীয় স্টেডিয়াম', 'খেলার মাঠ সবার', 'ঢাকা', 'মাঠে আসুন', 'সবুজ বাংলাদেশ', 'জয় হোক খেলার'];
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box(s * 18.2, 0, -14.6 + i * 9.7, 0.22, 0.95, 5.2, i % 2 ? 'paintBlue' : 'paintGreen').tint = 0.9;
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) sign(k, AD[(i + (s > 0 ? 0 : 3)) % 6], s * 18.05, 0.1, -14.6 + i * 9.7, 5, 0.78, s > 0 ? -PI / 2 : PI / 2);
  for (const z of [-9.6, 9.6]) { const d = k.at(-22.6, 0, z, PI / 2); d.box(0, 0, -0.9, 6, 2.1, 0.12, 'paintBlue'); d.box(0, 2.1, -0.2, 6.2, 0.1, 1.7, 'paintBlue'); for (const x of [-3, 3]) d.box(x, 0, -0.35, 0.1, 2.1, 1.2, 'paintBlue'); d.box(0, 0, -0.45, 5.6, 0.45, 0.45, 'plasterWhite'); d.loot(0, 0, 0.5, z > 0 ? 2 : 1); }
  for (let i = 0; i < 5; i++) k.box(24.6, 0, -12 + i * 1.5, 0.12, 1.05, 1.1, i % 2 ? 'plasterWhite' : 'paintRed', { soft: true }); // hurdles stacked on the track
  k.box(24, 0, 10, 4, 0.7, 6, 'clothBlue'); k.deco(24, 0.7, 10, 4.1, 0.05, 6.1, 'clothYellow'); // high jump mat
  for (const [x, z, r] of [[-25, -3.5, 0.4], [-19, 27, 1.2], [18, -27.5, -0.6]]) prop(k, 'crate', x, 0, z, r); prop(k, 'pickup', 13, 0, 29.5, 1.35, 1, { t: 'white' }); k.prop('paltan-van', -13.5, 0, -29.5, 1.9, 1, { a: [4.3], t: 'white' }); k.hide(-13.5, 0.3, -29.5, 1.8, 1.4, 4.3, 'metal', { rot: 1.9 });
  k.loot(0.4, 0, -1.4, 3); k.loot(-7, 0, 8.3, 1); k.loot(9.6, 0, -6.5, 1); k.loot(21, 0, 10, 1); k.loot(26, 0, -9, 2);
  // stands: media box, scoreboard, food carts for cover on the concourse
  const w = k.at(-39.2, 7, 0, PI / 2); for (const s of [-1, 1]) { const b = w.at(s * 2.6, 0, 0.35); b.box(0, 0, 0, 2.6, 2.6, 2, 'plasterWhite'); b.deco(0, 0.7, 1.02, 2.2, 1.5, 0.06, 'glass'); b.deco(0, 0.55, 1.04, 2.5, 0.12, 0.1, 'paintRed'); b.deco(0, 2.2, 1.04, 2.5, 0.12, 0.1, 'paintRed'); }
  const sb = k.at(0, 7, -43.6, 0); for (const x of [-4.4, 4.4]) sb.box(x, 0, 0, 0.35, 4, 0.35, 'metal'); sb.box(0, 3.2, 0, 11, 4.6, 0.5, 'hullBlack'); sign(sb, 'জাতীয় স্টেডিয়াম', 0, 6.2, 0.32, 10.4, 1.3); sign(sb, '!বাংলাদেশ ২ - ১ অতিথি', 0, 3.7, 0.32, 9.4, 2);
  for (const [a, e, t] of [[-70, 1, 1], [-20, 1, 2], [35, 1, 1], [66, 1, 2], [-60, -1, 1], [-15, -1, 1], [24, -1, 2], [60, -1, 1]]) { const f = k.at(0, 7, e * 4, (a * PI) / 180 + (e < 0 ? PI : 0)); prop(f, a % 3 ? 'crate' : 'boxes', 0, 0, 40.6, 0.2); f.loot(1.4, 0, 40.5, t as 1 | 2); }
  for (const [a, e] of [[-36, 1], [72, 1], [-36, -1], [48, -1]]) { const f = k.at(0, 0, e * 4, (a * PI) / 180 + (e < 0 ? PI : 0)); f.prop('paltan-mast', 0, 0, 42.4, PI, 1, { a: [31] }); for (const x of [-0.95, 0.95]) f.hide(x, 0, 43.1, 0.3, 9, 0.3, 'metal'); }
  const gp = k.at(0, 0, 4, (-53 * PI) / 180); gp.prop('paltan-pylon', 0, 0, 43, 0, 1, { a: [11.5], t: '১' }); gp.hide(0, 0, 43, 1.8, 11, 1.3, 'concrete');
}

/** Low open stands around the blue turf, a gate in the middle of each side. */
function hockey(k: K) {
  const R: Ring = { r0: 18.5, r1: 24, s: 14, y0: 0.6, y1: 3, rows: 5, back: 1.4, n: 9, m: 3, gate: 1.6, out: 0, fill: true };
  ring(k, R, (i) => ({ kind: i === 4 || i === 13 || i === 19 || i === 22 ? 'none' : 'plain', roof: i >= 21 ? 2 : 0, col: [1, 0, 2][i % 3] }));
  k.prop('paltan-turf', 0, 0, 0, 0, 1, { a: [11.6, 20.5, 1.5] });
  D(k, -18.4, 18.4, 0, 0.04, -14, 14, 'concrete', { tint: 0.95 });
  for (const s of [-1, 1]) { k.prop('paltan-goal', 0, 0.06, s * 19.8, s > 0 ? 0 : PI, 1, { a: [3.6, 2.1, 1.2] }); k.hide(0, 0, s * 20.9, 3.6, 0.6, 0.1, 'wood'); for (const x of [-1.8, 1.8]) k.hide(x, 0, s * 19.8, 0.1, 2.1, 0.1, 'metal'); }
  const gates: [number, number, number, number, string][] = [[-21.2, 0, -PI / 2, 9.2, 'মওলানা ভাসানী জাতীয় হকি স্টেডিয়াম'], [21.2, 0, PI / 2, 9.2, 'হকি স্টেডিয়াম'], [0, 35.2, 0, 8, 'দক্ষিণ গেট'], [0, -35.2, PI, 8, 'উত্তর গেট']];
  for (const [x, z, r, w, t] of gates) { const f = k.at(x, 0, z, r), y = 4; for (const s of [-1, 1]) f.box(s * (w / 2 - 0.5), 0, 1.4, 1, y, 1.2, 'plasterWhite'); f.box(0, y, 1.4, w, 1.5, 1.5, 'paintBlue'); sign(f, t, 0, y + 0.15, 2.2, w - 0.6, 1.2); f.door(0, 0, 2, w - 2.2, 1.2); prop(f, 'jersey', 0.6, 0, -2.2, 0.1); }
  for (const [x, z, r] of [[-5, 5, 0.3], [5.5, -4.5, -0.4], [4.5, 11.5, 1.2], [-6, -12, 1.4]]) prop(k, 'boxes', x, 0.08, z, r, 0.95);
  for (const s of [-1, 1]) for (const z of [-10, 10]) { k.box(s * 14.6, 0, z, 0.2, 0.95, 5, 'paintYellow'); }
  for (const [x, z] of [[-15.6, -9], [15.6, 9]]) { const d = k.at(x, 0, z, x < 0 ? PI / 2 : -PI / 2); d.box(0, 0, -0.9, 4, 2, 0.1, 'paintGreen'); d.box(0, 2, -0.3, 4.2, 0.1, 1.4, 'paintGreen'); d.box(0, 0, -0.5, 3.6, 0.45, 0.4, 'plasterWhite'); }
  for (const [x, z] of [[-25.6, -26], [25.4, -26], [-25.6, 26], [25.4, 26]]) { k.prop('paltan-mast', x, 0, z, Math.atan2(-x, -z), 0.62, { a: [30] }); k.hide(x, 0, z, 1.6, 8, 1.6, 'metal', { soft: true }); }
  k.loot(-5, 0.05, 6.3, 1); k.loot(5.5, 0.05, -6, 1); k.loot(-22.8, 3, 9, 2); k.loot(0, 0.05, 0, 2); k.loot(22.8, 3, -9, 1); void B;
}

export const stadium: LandmarkDef[] = [
  { id: 'national-stadium', bn: 'জাতীয় স্টেডিয়াম', en: 'National Stadium', osm: [2514078, 1430646623], clear: [{ x: 275, z: 204.3, hx: 47, hz: 44, rot: 0 }], x: 275, z: 204.3, rot: 0, area: 'stadium', build: national },
  { id: 'hockey-stadium', bn: 'মওলানা ভাসানী জাতীয় হকি স্টেডিয়াম', en: 'Maulana Bhasani National Hockey Stadium', osm: [2514079], clear: [{ x: 250.6, z: 295, hx: 27, hz: 40, rot: 0 }], x: 250.6, z: 295, rot: 0, area: 'stadium', build: hockey },
];
void world;
