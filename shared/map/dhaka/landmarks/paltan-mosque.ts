/** Baitul Mukarram: the white cube, its prayer hall, garden with the fountain, south plaza with gate and minaret (all closed and quiet), and the market along GPO Road (open). */
import { arcade, bulb, chhatri, prop, stall, type K, type Look } from '../../structures/kit';
import { quiet } from '../quiet';
import type { LandmarkDef } from '../types';
import { B, D, H, fence, gallery, goods, office, shop, sign, steps, store, tea, world } from './paltan-lib';

const PI = Math.PI, W = 'plasterWhite' as const, C = 'plasterCream' as const;
/** Portico with three pointed doors at the head of a stair; the frame stands on the podium edge line, +Z out. */
function portico(k: K, w: number, h: number, d: number) {
  k.prop('paltan-portico', 0, 0, 0, 0, 1, { a: [w, h, d] }); H(k, -w / 2, w / 2, 0, h, -d, -1.1, W);
  for (const s of [-1, 1]) { const a = s * w * 0.37, b = s * w * 0.5, c = s * w * 0.14, e = s * w * 0.17; H(k, Math.min(a, b), Math.max(a, b), 0, h, -1.1, 0, W); H(k, Math.min(c, e), Math.max(c, e), 0, h, -1.1, 0, W); }
}

function mosque(k: K) {
  const c = world(k), y = 1.2;
  B(c, 211.8, 260.4, 0, y, 126.2, 155.4, W, { tint: 0.97, text: '#plain' }); // podium
  c.box(222.7, y, 141.7, 21.4, 23, 21.4, W, { tint: 1.02, text: '#plain' }); c.prop('paltan-cube', 222.7, y, 141.7, 0, 1, { a: [21.4, 23] });
  B(c, 233.4, 260, y, 9.9, 126.6, 155, C, { tint: 1.1, text: '#plain' }); // the great prayer hall
  for (const [x, z, r, l, n] of [[246.7, 126.6, PI, 26.6, 8], [246.7, 155, 0, 26.6, 8], [260, 140.8, PI / 2, 28.4, 8]]) c.prop('paltan-screen', x, y, z, r, 1, { a: [l, 8.7, n] });
  for (let i = 0; i < 4; i++) c.deco(246.7, 9.9, 131 + i * 6.5, 25, 0.5, 0.7, C, { tint: 1, text: '#plain' });
  B(c, 233.4, 260, 9.9, 10.5, 154.7, 155, C, { text: '#plain' }); B(c, 233.4, 260, 9.9, 10.5, 126.6, 126.9, C, { text: '#plain' }); B(c, 259.7, 260, 9.9, 10.5, 126.9, 154.7, C, { text: '#plain' });
  for (const s of [-1, 1]) { // south and north fronts
    const z = 141.7 + s * 11.9, f = c.at(222.7, y, z, s > 0 ? 0 : PI);
    f.box(0, 0, -0.6, 21.8, 5.8, 1.2, W, { text: '#plain' }); f.prop('paltan-wing', 0, 0, 0, 0, 1, { a: [21.8, 5.8, 11] });
    portico(f.at(0, 0, 3), 8, 10, 3);
    f.box(0, -y, s > 0 ? 3.4 : 3.3, 14.6, y, 3.4, W, { tint: 0.97, text: '#plain' }); steps(f, 0, s > 0 ? 5.1 : 5, 14.6, y, 3, W, 0, -y);
  }
  // garden with the fountain toward Topkhana Road
  c.prop('paltan-pool', 222.7, 0, 118.2, PI / 2, 1, { a: [4.2, 3.6] }); H(c, 220.9, 224.5, 0, 0.5, 116.1, 120.3);
  for (const [x, w] of [[215.6, 6.4], [229.8, 6.4], [241, 10], [254, 10]]) { c.prop('paltan-bed', x, 0, 118.6, 0, 1, { a: [w, 3.2] }); H(c, x - w / 2, x + w / 2, 0, 0.24, 117, 120.2, 'brick'); }
  fence(c, 211.6, 115.6, 217.6, 115.5); fence(c, 227.8, 115.4, 260.4, 113.8); for (const x of [217.9, 227.5]) { c.box(x, 0, 115.5, 0.7, 2.5, 0.7, W); c.deco(x, 2.5, 115.5, 0.95, 0.16, 0.95, W); }
  fence(c, 260.4, 113.8, 260.4, 126.2);
  for (const x of [213, 232.6, 247.5]) { c.prop('lampPost', x, 0, 121.6, 0, 1, { a: [3.4] }); H(c, x - 0.1, x + 0.1, 0, 3, 121.5, 121.7, 'metal'); }
  // south plaza: marble between two arcades, the great gate and the minaret
  D(c, 212.2, 227, 0, 0.05, 163.2, 195, W, { tint: 1, text: '#pavers' });
  arcade(c.at(212.2, 0, 175.6, PI / 2), 31, 0, 4.7, 9, C, { kind: 'pointed', pier: 1.05, t: 0.5 }); arcade(c.at(227, 0, 175.6, -PI / 2), 31, 0, 4.7, 9, C, { kind: 'pointed', pier: 1.05, t: 0.5 });
  const g = c.at(219.6, 0, 194.6); arcade(g, 7, 0, 10.4, 1, C, { kind: 'pointed', pier: 1.7, t: 3.2, crown: 8.4, spring: 5.2 });
  for (const s of [-1, 1]) { arcade(g.at(s * 5.5, 0, -0.6), 4, 0, 6.6, 1, C, { kind: 'pointed', pier: 1.8, t: 2, crown: 4.9, spring: 3.3 }); g.deco(s * 5.5, 6.6, -1.6, 4.2, 0.35, 2.3, C); }
  g.deco(0, 10.4, -1.6, 7.4, 0.4, 3.6, C); sign(g, '~বায়তুল মোকাররম জাতীয় মসজিদ', 0, 8.95, 0.06, 5.6, 0.95); sign(g, '~দক্ষিণ গেট', 0, 8.95, -3.26, 2.6, 0.8, PI);
  const m = c.at(207.2, 0, 197); m.box(0, 0, 0, 4.4, 5.4, 4.4, C); m.deco(0, 5.4, 0, 4.8, 0.35, 4.8, C); m.cyl(0, 5.4, 0, 1.75, 20, C); m.cyl(0, 25.4, 0, 2.15, 3, C); m.deco(0, 24.9, 0, 4.7, 0.5, 4.7, C, { tint: 0.95 });
  for (let i = 0; i < 8; i++) m.at(0, 0, 0, (i * PI) / 4).deco(0, 25.8, 2.1, 0.7, 1.9, 0.12, 'glass', { tint: 0.5 });
  m.cyl(0, 28.4, 0, 2.6, 0.35, C); chhatri(m, 0, 28.75, 0, 3, 2.6, C, { sides: 8, dome: 'hemi', solid: false });
  quiet(c, 236.1, 140.6, 49, 35); quiet(c, 219.6, 176, 13.6, 34);
}

const LOOK: Look = { wall: C, trim: W, wood: 'paintGreen', signs: ['রূপসী জুয়েলার্স', 'স্বর্ণ ও রূপার গহনা', 'সময় ঘড়ি ঘর', 'ঘড়ি মেরামত', 'আতর টুপি জায়নামাজ', 'তসবিহ ও আতর', 'কিতাব ঘর', 'ইসলামী বই ও উপহার', 'মধুমতি মিষ্টি', 'চা নাস্তা'] };
const SHUT = ['বোরকা হাউস|স্বর্ণালী জুয়েলার্স|চশমা ঘর', 'ব্যাগ মেরামত|আলো ইলেকট্রিক', 'ক্যামেরা ঘর|পাঞ্জাবি বিতান', 'কুরআন শরীফ ও রেহাল|সুগন্ধি ঘর|উপহার বিতান', 'খেজুর ঘর|মোবাইল সেবা'];
/** The market: twenty shop bays under a veranda along GPO Road, stairs in two passages, offices above, flat roof. */
function market(k: K) {
  const c = world(k), f = c.at(201.9, 0, 152.8, -PI / 2), n = 20, bw = 3.6, V = 2.1, F = 3.25; let q = 0;
  const g = gallery(f, {
    n, bw, V, R: 5.4, F, look: LOOK, parapet: W, slab: 'plasterCream',
    rooms: ['aaxxpbbxxccxxddxpxee', 'xxoopxxxxxxssxxxpmmx'],
    front: ['SS..CSS..SS..SS.C.SS', '..WD.......DW....DW.'], back: ['D.....D..D....D....D', '..WW.......WW....WW.'],
    fit(r, name, _f, w, d) {
      if (name === 'a') shop(5, 0, 2)(r, w, d); else if (name === 'b') shop(4, 1)(r, w, d); else if (name === 'c') shop(6, 3, 2)(r, w, d); else if (name === 'd') shop(3, 4)(r, w, d); else if (name === 'e') tea()(r, w, d); else if (name === 'o') office(2)(r, w, d); else store(2)(r, w, d);
    },
    shut(front, back, w, floor) {
      const b = Math.round(w / bw); if (!floor) { front.prop('paltan-shops', 0, 0, 0, 0, 1, { a: [w - 0.2, b, 2.35, 0.62], t: SHUT[q++ % SHUT.length] }); back.prop('paltan-shops', 0, 0, 0, 0, 1, { a: [w - 0.2, b, 2.35, 0.5], t: '' }); return; }
      for (const e of [front, back]) for (let i = 0; i < b; i += 1) e.prop('win', -w / 2 + (i + 0.5) * bw, 0.95, 0, 0, 1, { a: [1.9, 1.35, 0, 1], m: 'paintGreen' });
    },
  });
  arcade(f, g.W, 0, 0.25 + F - 0.2, n, W, { kind: 'pointed', pier: 0.75, t: 0.3 });
  f.prop('paltan-posts', 0, g.y1 + 0.95, 0, 0, 1, { a: [g.W, F - 1.15, n, 0.24, 1, 0.3], m: W });
  sign(f, 'বায়তুল মোকাররম মার্কেট', 0, g.roof + 0.95, -0.12, 12, 1.5); for (const x of [-5, 5]) f.deco(x, g.roof + 0.9, -0.2, 0.12, 1.5, 0.12, 'metal');
  sign(f, 'স্বর্ণ · ঘড়ি · চশমা · বই', 0, 0.25 + F - 0.12, 0.14, 9, 0.62);
  for (const [x, z] of [[-30, -4], [-8, -5], [9.5, -4.6], [28, -4]]) prop(f, 'tank', x, g.roof, z, x);
  for (const [x, z, r] of [[-22, -1.6, 0], [-2, -5.6, 0], [17, -2, 0]]) f.box(x, g.roof, z, 2.6, 1.1, 0.5, C, { rot: r });
  f.prop('laundry', 20, g.roof, -5.6, 0, 1, { a: [6, 3] }); f.prop('antenna', -14, g.roof, -6, 1, 1); f.loot(12, g.roof, -3.6, 2); f.loot(-26, g.roof, -3, 1); f.loot(-18.2, g.y1, -1, 1); f.loot(27, g.y1, -1, 1);
  // cover along the veranda and the back lane
  for (const [x, z, s] of [[-25.2, -1.55, 0.8], [7.2, -1.5, 0.75], [21.6, -1.55, 0.8]]) prop(f, 'boxes', x, 0.25, z, x, s);
  for (const x of [-12, 3, 20, 31]) prop(f, 'crate', x, g.y1, -0.65, 0.1 * x, 0.7);
  const back = c.at(210.7, 0, 0); for (const [z, kind] of [[163.55, 0], [177.3, 1], [184.2, 2]]) { back.prop('paltan-umbrella', 0, 0, z, PI / 2, 1, { a: [1.35, kind] }); H(back, -0.1, 0.8, 0, 0.7, z - 0.75, z + 0.75, 'wood'); }
  prop(back, 'boxes', -0.4, 0, 142, 0.3); prop(back, 'sacks', -0.3, 0, 131, PI / 2); prop(back, 'crate', 0.2, 0, 151.4, 0.4, 0.9); back.loot(0.1, 0, 144.4, 1); back.loot(-0.2, 0, 170, 1);
  bulb(back, -0.5, 3, 138, 0.1);
  // hawkers before the south gate
  for (const [x, z, r, w, m, v] of [[214.5, 202.5, 0.1, 2.4, 'clothBlue', 1], [220.5, 204.5, -0.2, 2.6, 'clothRed', 3], [225.6, 201.4, -0.5, 2.2, 'clothYellow', 0]] as const) stall(c, x, z, r, w, m, v);
  goods(c, 205.6, 194.6, PI, 2, 6, 2);
}

export const baitul: LandmarkDef[] = [
  { id: 'baitul-mukarram', bn: 'বায়তুল মোকাররম জাতীয় মসজিদ', en: 'Baitul Mukarram National Mosque', osm: [186664126], clear: [{ x: 236, z: 140, hx: 25, hz: 16.5, rot: 0 }, { x: 219.6, z: 176, hx: 8.4, hz: 22, rot: 0 }, { x: 222.7, z: 119, hx: 11.5, hz: 4, rot: 0 }, { x: 207.2, z: 197, hx: 3, hz: 3, rot: 0 }], x: 236, z: 140, rot: 0, area: 'baitul', build: mosque },
  { id: 'baitul-market', bn: 'বায়তুল মোকাররম মার্কেট', en: 'Baitul Mukarram Market', osm: [498546661], clear: [{ x: 206.6, z: 152.8, hx: 5.4, hz: 37.2, rot: 0 }, { x: 220, z: 203, hx: 8, hz: 3.5, rot: 0 }], x: 205.6, z: 152.8, rot: -PI / 2, area: 'baitul', build: market },
];
