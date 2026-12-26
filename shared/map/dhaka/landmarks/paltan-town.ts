/** Zero Point, Paltan crossing and its book lane, the Bijoy Nagar tank, offices of Segunbagicha, Osmani Udyan's cannon and auditorium, Golap Shah's shrine, Gulistan's markets. */
import { colonnade, dome, arcade, house, prop, tube, type K, type Look } from './paltan-kit';
import { quiet } from '../quiet';
import type { LandmarkDef } from '../types';
import { B, H, bld, block, dress, fence, sign, steps, wallTo, world } from './paltan-lib';

const PI = Math.PI, C = 'plasterCream' as const, W = 'plasterWhite' as const;

function zero(k: K) {
  k.cyl(0, 0, 0, 1.5, 0.5, 'brick'); k.cyl(0, 0.5, 0, 1.32, 0.15, W, { text: '#plain' }); k.prop('paltan-zero', 0, 0.48, 0, 0.35, 0.58); const f = k.at(0, 0, 0, 0.35);
  H(f, -1.6, 1.6, 0.65, 3.7, -0.15, 0.15, 'brick');
}

function tank(k: K) {
  const h = 17, r = 5; k.prop('paltan-tank', 0, 0, 0, 0, 1, { a: [h, r] }); for (let i = 0; i < 8; i++) { const a = (i * PI) / 4; k.hide(Math.sin(a) * r * 0.52, 0, Math.cos(a) * r * 0.52, 0.5, h, 0.5, 'concrete', { rot: a }); } k.hide(0, 0, 0, 1.1, h, 1.1, 'concrete');
  k.cyl(0, h, 0, r * 0.8, r * 0.62, 'concrete', { tint: -1 }); k.cyl(0, h + r * 0.62, 0, r, r, 'concrete', { tint: -1 });
  const p = k.at(4.2, 0, 4.6); B(p, -1.8, 1.8, 0, 2.9, -1.5, 1.5, 'brick'); p.deco(0, 2.9, 0, 4, 0.16, 3.4, 'concrete'); p.prop('door', -0.5, 0, 1.5, 0, 1, { a: [1.1, 2.1, 0.2, 9], m: 'paintBlue' }); sign(p, '~পানির পাম্প · ঢাকা ওয়াসা', 0, 2.25, 1.56, 3, 0.5); // pump house, closed
  prop(k, 'pipes', -2.2, 0, 4.8, 1.5); prop(k, 'barrel', -4.4, 0, 1); prop(k, 'crate', 3.9, 0, -1.6, 0.3); k.loot(1.4, 0, 1.6, 2); k.loot(-3.6, 0, -2.4, 1);
  wallTo(k, -4.6, -6.6, 6.6, -6.6, 1.9, 'brick'); wallTo(k, 6.6, -6.6, 6.6, 6.6, 1.9, 'brick'); fence(k, -4.6, -6.6, -4.9, -1.4, 1.7);
}

const SHOP: Look = { wall: C, trim: W, wood: 'paintBlue', signs: ['পুরানা পল্টন বই ঘর', 'খাতা কলম স্টেশনারি'], awn: 'clothBlue' };
function crossing(k: K) {
  const w = world(k), b = bld(499036649);
  const h = w.at(148.15, 0, b.z, -PI / 2); house(h, { w: 11, d: 6.4, look: SHOP, stair: 'in', parapet: 'plain', roof: 'tl', bays: [['.SS', '.W.', '.', 'D'], ['WWW', '.W.', '.', 'W'], ['WWW', '.W.', '.', '.']], fit: ['shop', 'store', 'office'], sign2: 'বই · ম্যাগাজিন · গাইড' });
  for (const [z, l] of [[74, 2.2], [84.4, 1.6]]) { w.prop('paltan-books', 144.6, 0, z, PI / 2, 1, { a: [l] }); w.hide(144.6, 0, z, 0.9, 0.85, l, 'wood'); }
  dress(w, 499036650, { style: 3, wall: 'plasterPink', levels: 2, shops: [[0, 'মিষ্টান্ন ভাণ্ডার'], [2, 'দই ও রসমালাই'], [1, 'মিষ্টি ও নিমকি'], [3, 'চা ঘর']], fh: 3.1 });
  dress(w, 473939200, { style: 3, wall: 'plasterGreen', levels: 2, shops: [[0, 'চশমা ঘর|লেন্স ও ফ্রেম']] });
  dress(w, 297459122, { style: 2, wall: W, trim: W, levels: 11, shops: [[2, 'চশমা মেলা|নোটবুক ও ডায়েরি|সিল ও প্যাড'], [1, 'ফটোকপি|বাঁধাই ঘর']] });
  // police box and direction board at the corner
  const q = w.at(149.4, 0, 98.2, -0.6); q.box(0, 0, -0.95, 2, 2.4, 0.12, 'paintBlue'); for (const s of [-1, 1]) q.box(s * 0.95, 0, 0, 0.12, 2.4, 1.8, 'paintBlue'); q.box(0, 2.4, 0, 2.5, 0.14, 2.4, W); sign(q, 'ট্রাফিক পুলিশ বক্স', 0, 2.56, 1.1, 2.3, 0.5); q.loot(0.2, 0, -0.2, 1);
  for (const s of [-1, 1]) w.box(147.4 + s * 2.2, 0, 114, 0.18, 5.6, 0.18, 'metal'); w.deco(147.4, 4, 114, 5.2, 1.7, 0.12, 'paintGreen'); sign(w, '~পল্টন মোড়', 147.4, 4.85, 113.9, 4.8, 0.75, PI); sign(w, '~গুলিস্তান   মতিঝিল', 147.4, 4.1, 113.9, 4.8, 0.65, PI);
}

function segunbagicha(k: K) {
  const w = world(k); dress(w, 298097706, (i) => ({ style: 2, wall: C, trim: W, levels: 8, board: i ? undefined : [3, 'রাজস্ব ভবন'], head: !i })); dress(w, 298097719, { style: 0, wall: W, trim: W, levels: 7, board: [0, 'দুর্নীতি দমন কমিশন'] });
  // the two-storey white villa that first housed the Liberation War Museum
  const b = bld(376323148), f = w.at(b.x, 0, b.z, b.rot + PI / 2), d = 7.4; B(f, -4, 4, 0, 6.8, -d / 2, d / 2 - 1.6, W, { text: '#clean' }); B(f, -4, 4, 0, 0.3, d / 2 - 1.6, d / 2, 'tile'); B(f, -4.2, 4.2, 3.3, 3.5, d / 2 - 1.6, d / 2 + 0.1, W); B(f, -4.2, 4.2, 6.6, 6.9, -d / 2 - 0.1, d / 2 + 0.1, W); B(f, -4.1, 4.1, 6.9, 7.6, d / 2 - 0.1, d / 2, W);
  arcade(f.at(0, 0, d / 2), 8, 0.3, 3, 4, W, { kind: 'round', t: 0.3, pier: 0.5 }); arcade(f.at(0, 0, d / 2), 8, 3.5, 3.1, 4, W, { kind: 'round', t: 0.3, pier: 0.5, sill: 0.9, doors: false }); f.prop('door', 0, 0.3, d / 2 - 1.6, 0, 1, { a: [1.3, 2.3, 0.2, 9], m: 'woodDark' }); for (const x of [-2.6, 2.6]) for (const y of [1.1, 4.3]) f.prop('win', x, y, d / 2 - 1.6, 0, 1, { a: [1.1, 1.4, 0, 0], m: 'paintGreen' }); sign(f, '~৫ সেগুনবাগিচা', 0, 7, d / 2 + 0.06, 3, 0.5);
}

function cannon(k: K) {
  tube(k, 0, 0, 0, 0, 5, 0.12, 'brick', { sides: 24 }); k.box(0, 0.12, 0, 2, 0.5, 5.2, W); k.box(0, 0.62, 0, 1.4, 0.75, 4.4, W); k.box(0, 1.37, -1.2, 1.1, 0.25, 0.9, W); k.box(0, 1.37, 1.3, 1, 0.2, 0.9, W);
  k.prop('paltan-cannon', 0, 2, -2.6, 0, 1, { a: [5.6] }); k.hide(0, 1.5, 0.1, 0.9, 0.95, 5.8, 'metal'); const s = k.at(2.6, 0, 3.2, 0.4); s.box(0, 0.12, 0, 1.3, 1, 0.16, 'brick'); sign(s, '~বিবি মরিয়ম কামান', 0, 0.45, 0.1, 1.2, 0.55);
  for (let i = 0; i < 8; i++) if (i % 2) { const a = (i * PI) / 4; k.at(0, 0, 0, a).box(0, 0.12, 4.6, 3, 0.45, 0.4, 'brick'); } k.loot(-1.9, 0.12, -1.6, 2);
}

function auditorium(k: K) { // frame: middle of the hall, +Z toward Abdul Gani Road
  const w = 13.8, d = 25; k.box(0, 0, -1, w, 11, d - 2, W, { text: '#plain' }); k.prop('paltan-slab', 0, 0, -1, 0, 1, { a: [w, d - 2, 11, 1, 1, 1.2, 14], m: W });
  k.box(0, 11, 0.2, w + 5, 1.1, d + 5, W, { text: '#plain' }); k.box(0, 12.1, -3, w - 3, 1.6, d - 12, W, { text: '#plain' }); dome(k, 0, 13.7, -3, 3.2, 2.4, W);
  B(k, -w / 2 - 1, w / 2 + 1, 0, 0.75, d / 2 - 2, d / 2 + 1.4, 'concrete'); steps(k, 0, d / 2 + 1.4, w + 2, 0.75, 1.7, 'concrete'); colonnade(k.at(0, 0, d / 2 + 0.6), w + 0.6, 0.75, 10.25, 6, 0.32, W, 'square');
  k.deco(0, 0.75, d / 2 - 1.97, w - 1, 6.5, 0.08, 'glass'); for (let i = 0; i <= 6; i++) k.deco(-w / 2 + 0.6 + i * ((w - 1.2) / 6), 0.75, d / 2 - 1.9, 0.14, 7.4, 0.16, W); k.deco(0, 7.3, d / 2 - 1.8, w, 0.5, 0.5, W);
  sign(k, '~ওসমানী স্মৃতি মিলনায়তন', 0, 11.08, 0.2 + (d + 5) / 2 + 0.06, 11, 0.94); for (const s of [-1, 1]) { k.prop('paltan-bed', s * 10, 0, 9, PI / 2, 1, { a: [8, 1.6] }); k.hide(s * 10, 0, 9, 1.6, 0.24, 8, 'brick'); }
}

function shrine(k: K) {
  k.box(0, 0, -1.4, 9, 0.45, 5, W, { text: '#plain' }); steps(k, 0, 1.1, 5, 0.45, 1, W); k.prop('paltan-shrine', 0, 0.45, 0, 0, 1, { a: [7.4, 7.6, 3] }); H(k, -3.7, 3.7, 0.45, 8, -3, -1.1, W); for (const s of [-1, 1]) H(k, s < 0 ? -3.7 : 2, s < 0 ? -2 : 3.7, 0.45, 8, -1.1, 0, W);
  B(k, -4.4, 4.4, 0, 4.4, -12, -3.9, W, { text: '#plain' }); k.prop('paltan-screen', -4.4, 0, -7.9, -PI / 2, 1, { a: [8, 4.4, 4] }); k.prop('paltan-screen', 4.4, 0, -7.9, PI / 2, 1, { a: [8, 4.4, 4] }); dome(k, 0, 4.4, -8, 2.3, 2.3, 'plasterGreen', { kind: 'bulb', finial: 2 });
  sign(k, '~হযরত গোলাপ শাহ (রহ.) মাজার', 0, 7.78, 0.1, 5.8, 0.72); fence(k, -6, 1.2, -3, 1.2, 1.2); fence(k, 3, 1.2, 6, 1.2, 1.2); quiet(k, 0, -5.5, 12, 14);
}

function gulistan(k: K) {
  const w = world(k), sh = ['জুতার বাজার|শার্ট প্যান্ট|মোবাইল পার্টস|ব্যাগ ও বেল্ট', 'ঘড়ি ও চশমা|খেলনা ঘর|কম্বল ও শীতবস্ত্র', 'হোটেল ও রেস্তোরাঁ|ফলের দোকান|ফাস্ট ফুড'];
  dress(w, 498996727, { style: 3, wall: C, trim: W, levels: 8, shops: [[0, sh[0]], [2, sh[1]]], board: [0, 'গুলিস্তান মার্কেট'] }); dress(w, 498996721, { style: 2, wall: W, trim: W, levels: 9, shops: [[0, sh[1]]] }); dress(w, 498996728, { style: 3, wall: 'plasterGreen', trim: W, levels: 9, shops: [[1, sh[2]]] });
  dress(w, 436343556, { style: 3, wall: 'plasterPink', trim: W, levels: 5, shops: [[2, sh[2]], [3, sh[1]]] }); dress(w, 436343886, { style: 0, wall: C, trim: W, levels: 3, shops: [[1, 'পীর ইয়ামেনী মার্কেট|পাঞ্জাবি টুপি|কাপড়ের দোকান|দরজি ঘর'], [0, sh[0]]] });
  for (const [x, z, c] of [[170.4, 271, 0], [170.2, 279.6, 2], [170, 299.8, 3], [169.9, 305, 1], [169.8, 312.4, 0]]) { w.prop('paltan-umbrella', x, 0, z, -PI / 2, 1, { a: [1.3, c] }); H(w, x - 0.8, x + 0.1, 0, 0.7, z - 0.75, z + 0.75, 'wood'); } w.loot(171.2, 0, 283, 1); void block;
}

export const town: LandmarkDef[] = [
  { id: 'zero-point', bn: 'জিরো পয়েন্ট (নূর হোসেন চত্বর)', en: 'Zero Point', osm: [], clear: [{ x: 153.8, z: 217.9, hx: 2, hz: 2, rot: 0 }], x: 153.8, z: 217.9, rot: 0, area: 'baitul', build: zero },
  { id: 'paltan-crossing', bn: 'পল্টন মোড়', en: 'Paltan crossing', osm: [499036649, 499036650, 473939200, 297459122], clear: [{ x: 147.6, z: 78, hx: 4, hz: 7, rot: 0 }, { x: 149.4, z: 98.2, hx: 2, hz: 2, rot: 0 }, { x: 147.4, z: 114, hx: 3, hz: 1, rot: 0 }], x: 147.6, z: 85, rot: 0, area: 'paltan', build: crossing },
  { id: 'bijoynagar-tank', bn: 'বিজয়নগর পানির ট্যাংক', en: 'Bijoy Nagar water tank', osm: [499039135, 1039126177], clear: [{ x: 155, z: -45, hx: 7.2, hz: 7.4, rot: 0 }], x: 154.4, z: -45, rot: 0, area: 'paltan', build: tank },
  { id: 'segunbagicha', bn: 'সেগুনবাগিচার সরকারি ভবন', en: 'Segunbagicha offices', osm: [298097706, 298097719, 376323148], x: 100, z: -85, rot: 0, area: 'paltan', build: segunbagicha },
  { id: 'bibi-mariam', bn: 'বিবি মরিয়ম কামান', en: 'Bibi Mariam cannon', osm: [], clear: [{ x: 26.8, z: 285.4, hx: 5.4, hz: 5.4, rot: 0 }], x: 26.8, z: 285.4, rot: 0.3, area: 'secretariat', build: cannon },
  { id: 'osmani-auditorium', bn: 'ওসমানী স্মৃতি মিলনায়তন', en: 'Osmani Memorial Auditorium', osm: [436341827], clear: [{ x: 41.9, z: 234, hx: 11, hz: 17, rot: 0 }], x: 41.9, z: 236, rot: PI - 0.05, area: 'secretariat', build: auditorium },
  { id: 'golap-shah', bn: 'গোলাপ শাহ মাজার', en: 'Shrine of Golap Shah', osm: [498540911, 498540910], clear: [{ x: 143.5, z: 326, hx: 7, hz: 8, rot: 0 }], x: 143.5, z: 331, rot: 0, area: 'stadium', build: shrine },
  { id: 'gulistan', bn: 'গুলিস্তান মার্কেট', en: 'Gulistan markets', osm: [498996727, 498996721, 498996728, 436343556, 436343886], clear: [{ x: 170, z: 292, hx: 1.8, hz: 23, rot: 0 }], x: 172, z: 290, rot: 0, area: 'stadium', build: gulistan },
];
