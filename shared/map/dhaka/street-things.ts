/** The catalogue of the street: size, solid body and words of everything that stands there. Local +Z is the nose of a vehicle and the buyer's side of a stall. */
import type { Mat } from '../types';
import type { Rng } from '../../math';
import { BUS, DECKER } from './pieces/street-vehicles';

/** x, y, z (bottom centre), sizes, surface, soft = bullets go through */
export type Body = [number, number, number, number, number, number, Mat, boolean?];
/** hx, hz: half of the ground it takes; bx, bz: where the middle of that lies in the thing's own frame. */
export interface Thing { k: string; a: number[]; t?: string; hx: number; hz: number; bx?: number; bz?: number; body: Body[]; /** how high one can hide behind it */ top: number }

const of = <T>(l: readonly T[], r: Rng): T => l[Math.floor(r() * l.length) % l.length];
export const BUSES = ['কাশফুল পরিবহন', 'পানকৌড়ি সার্ভিস', 'শঙ্খচিল পরিবহন', 'হিজল পরিবহন', 'নীলকণ্ঠ পরিবহন', 'টুনটুনি এক্সপ্রেস'];
const WAYS = ['শাহবাগ • পল্টন • মতিঝিল', 'ফকিরাপুল • কাকরাইল', 'প্রেস ক্লাব • গুলিস্তান', 'শাহবাগ • কাকরাইল', 'মতিঝিল • ফকিরাপুল', 'পল্টন • শাহবাগ'];
const CARS = [0xe4e2db, 0xe4e2db, 0xc9cbca, 0x9a9ea0, 0x2b2f34, 0x6e2a2a, 0x3a5470, 0xd9d2bf, 0x4a4d4c];
const TONG = ['{2f5f7a,fff3cf}চা • বিস্কুট • পান', '{8f3d2c,fff3cf}মামার চা', '{3c6a50,fff3cf}খালার চায়ের দোকান', '{2f5f7a,fff3cf}গরম চা'];

/** Everything by its short name. n: how wide or how many, where it matters. */
export function thing(name: string, r: Rng, n = 0): Thing {
  const v = r();
  switch (name) {
    case 'bus': case 'minibus': case 'openbus': {
      const s = name === 'minibus' ? 0 : 1, B = BUS[s], w = B.w, l = B.l, h = B.h, i = Math.floor(v * 8), open = name === 'openbus', X = w / 2, Z = l / 2;
      const body: Body[] = !open ? [[0, 0, 0, w, h - 0.05, l, 'metal']] : [[0, 0.1, 0, w, 0.38, l, 'metal'], [0, h - 0.6, 0, w, 0.55, l, 'metal'], [-X + 0.05, 0.48, 0, 0.1, 0.8, l, 'metal'], [X - 0.05, 0.48, (Z - 1.32 - Z) / 2, 0.1, 0.8, l - 1.32, 'metal'], [X - 0.05, 0.48, Z - 0.11, 0.1, 0.8, 0.22, 'metal'], [0, 0.48, Z - 0.05, w - 0.2, 0.7, 0.1, 'metal'], [0, 0.48, -Z + 0.05, w - 0.2, 0.9, 0.1, 'metal'], [-X + 0.44, 0.48, -0.4, 0.68, 0.46, l - 2.6, 'wood'], [X - 0.33, 0.48, -1.35, 0.46, 0.46, l - 4, 'wood'], [-0.1, 0.48, Z - 0.75, 0.9, 0.55, 0.8, 'metal']];
      return { k: 'bus', a: [s, i, Math.round(v * 97) / 10 + 0.3, open ? 1 : 0], t: BUSES[i % 6] + '|' + WAYS[i % 6], hx: X + 0.05, hz: Z + 0.08, body, top: 2.6 };
    }
    case 'decker': return { k: 'decker', a: [Math.round(v * 90) / 10], t: 'নগর দোতলা|মতিঝিল', hx: DECKER.w / 2 + 0.05, hz: DECKER.l / 2 + 0.08, body: [[0, 0, 0, DECKER.w, DECKER.h - 0.05, DECKER.l, 'metal']], top: 4 };
    case 'car': return { k: 'car', a: [0, of(CARS, r), v], hx: 0.87, hz: 2.12, body: [[0, 0, 0, 1.64, 0.93, 4.1, 'metal'], [0, 0.93, -0.35, 1.36, 0.48, 1.9, 'metal']], top: 0.95 };
    case 'micro': return { k: 'car', a: [1, of([0xe2dfd4, 0xd8d6cc, 0xb9bcbb, 0x8f8a7c], r), v], hx: 0.88, hz: 2.14, body: [[0, 0, -0.1, 1.66, 1.82, 3.9, 'metal']], top: 1.85 };
    case 'jeep': return { k: 'car', a: [2, of([0x2b2f34, 0xe4e2db, 0x55606a, 0x4c5a48], r), v], hx: 0.93, hz: 2.16, body: [[0, 0, -0.15, 1.76, 1.72, 3.9, 'metal']], top: 1.75 };
    case 'pickup': { const m = Math.floor(v * 4); return { k: 'pickup', a: [0, of([0x3a5f86, 0xb99a4a, 0xc9c6ba, 0x4d7a56], r), of([0x34618f, 0xc06a34, 0x6f6a5c], r), v], hx: 0.86, hz: 2.14, body: [[0, 0, 1.3, 1.6, 1.75, 1.55, 'metal'], [0, 0, -0.79, 1.64, [1.2, 1.6, 1.2, 1.5][m], 2.65, m === 0 ? 'sandbag' : 'metal']], top: 1.5 }; }
    case 'delivery': return { k: 'pickup', a: [1, 0xd3cfc2, of([0xd8d4c6, 0x9fb2ba, 0xc9b98a], r), v], t: of(['{x,2f5f86}হাওর ডেলিভারি', '{x,8f2419}তাজা পাউরুটি'], r), hx: 0.88, hz: 2.14, body: [[0, 0, 1.3, 1.6, 1.75, 1.55, 'metal'], [0, 0, -0.79, 1.66, 2.05, 2.65, 'metal']], top: 1.9 };
    case 'cng': { const c = v < 0.45 ? 0 : 1; return { k: 'cng', a: [c, Math.floor(r() * 5), v], hx: 0.72, hz: 1.38, bz: -0.04, body: [[0, 0, -0.1, 1.28, 1.6, 2.3, 'metal']], top: 1.6 }; }
    case 'rickshaw': return { k: 'rickshaw', a: [v < 0.72 ? 1 : 0, Math.floor(r() * 6), Math.round(v * 100) / 100], hx: 0.5, hz: 1.27, bz: 0.16, body: [[0, 0, -0.55, 0.92, 1.12, 1.05, 'wood']], top: 1.1 };
    case 'van': { const m = n >= 0 && n < 7 ? n : Math.floor(v * 7); return { k: 'van', a: [m, v], hx: 0.62, hz: 1.5, bz: 0.16, body: [[0, 0, -0.42, 1.1, [0.72, 1.02, 1.42, 0.98, 0.9, 1.1, 1.3][m], 1.75, 'wood']], top: [0.72, 1.02, 1.42, 0.98, 0.9, 1.1, 1.3][m] }; }
    case 'moto': { const c = n || 2 + Math.floor(v * 3); return { k: 'moto', a: [c, Math.round(v * 80) / 10], hx: c * 0.34 + 0.05, hz: 1.02, body: [[0, 0, -0.1, c * 0.68 - 0.1, 0.95, 1.5, 'metal']], top: 0.95 }; }
    case 'cycles': { const c = n || 3 + Math.floor(v * 4); return { k: 'cycles', a: [c, Math.round(v * 80) / 10], hx: c * 0.18 + 0.22, hz: 0.92, body: [[0, 0, 0, c * 0.36, 0.85, 1.3, 'metal', true]], top: 0.8 }; }
    case 'tong': return { k: 'tong', a: [v < 0.5 ? 0 : 1, Math.floor(r() * 5), Math.round(v * 100) / 100], t: of(TONG, r), hx: 1.2, hz: 0.57, bz: 0.03, body: [[0, 0, 0, 2.2, 0.95, 1.05, 'wood']], top: 0.95 };
    case 'bench': return { k: 'bench', a: [1.5, v < 0.3 ? 1 : 0, v], hx: 0.76, hz: 0.18, body: [[0, 0, 0, 1.5, 0.45, 0.3, 'wood']], top: 0.45 };
    case 'stools': return { k: 'stools', a: [n || 3, v, v], hx: (n || 3) * 0.23, hz: 0.33, body: [], top: 0 };
    case 'jhalmuri': return { k: 'jhalmuri', a: [Math.round(v * 100) / 100], t: '{b23a2c,ffe9a8}ঝালমুড়ি', hx: 0.48, hz: 0.33, body: [[0, 0, 0, 0.9, 1.1, 0.56, 'wood']], top: 1.1 };
    case 'fuchka': return { k: 'fuchka', a: [Math.floor(v * 3), v], t: '{8f2f28,ffe9a8}চটপটি • ফুচকা', hx: 1.04, hz: 0.45, bx: 0.2, body: [[0, 0, 0, 1.6, 1.5, 0.72, 'wood']], top: 1.5 };
    case 'cane': return { k: 'cane', a: [v], t: '{2c6a4a,ffe9a8}আখের রস', hx: 1.0, hz: 0.45, bx: 0.17, body: [[0, 0, 0, 1.5, 1.2, 0.72, 'wood']], top: 1.2 };
    case 'news': return { k: 'news', a: [n || 1.8, v], hx: (n || 1.8) / 2, hz: 0.5, body: [[0, 0, -0.42, n || 1.8, 1.25, 0.2, 'wood']], top: 1.2 };
    case 'books': return { k: 'books', a: [n || 2, Math.floor(v * 9)], hx: (n || 2) / 2 + 0.03, hz: 0.62, bz: 0.14, body: [[0, 0, 0.3, (n || 2) - 0.1, 0.9, 0.85, 'wood'], [0, 0, -0.4, n || 2, 2.05, 0.16, 'wood']], top: 2 };
    case 'clothes': { const w = n || 2.2; return { k: 'clothes', a: [w, v, 1], t: of(['{d0a93a,8f2419}যা নেবেন ১৫০ টাকা', '{8f2f28,ffe9a8}শীতের কাপড়'], r), hx: w / 2 + 0.05, hz: 0.72, bz: 0.13, body: [[0, 0, 0.45, w, 0.95, 0.75, 'wood'], [0, 0.95, -0.3, w, 0.95, 0.3, 'wood', true]], top: 0.95 }; }
    case 'rack': { const w = n || 2; return { k: 'clothes', a: [w, v, 0], hx: w / 2 + 0.05, hz: 0.33, bz: -0.27, body: [[0, 0.3, -0.3, w, 1.55, 0.4, 'wood', true]], top: 0 }; }
    case 'flowers': { const w = n || 1.7; return { k: 'flowers', a: [w, v], hx: w / 2 + 0.05, hz: 0.48, body: [[0, 0, -0.1, w, 0.62, 0.7, 'wood'], [0, 0.62, 0, w, 1.3, 0.3, 'wood', true]], top: 0.6 }; }
    case 'cobbler': return { k: 'cobbler', a: [v], hx: 0.68, hz: 0.46, body: [[-0.35, 0, -0.1, 0.5, 0.32, 0.34, 'wood']], top: 0.3 };
    case 'keys': return { k: 'keys', a: [v], t: '{1f3f5c,ffe9a8}তালা চাবি', hx: 0.47, hz: 0.28, body: [[0, 0, -0.03, 0.9, 1.5, 0.45, 'wood']], top: 1.5 };
    case 'jars': return { k: 'jars', a: [n || 4, 3, v], hx: (n || 4) * 0.16 + 0.03, hz: 0.24, body: [[0, 0, 0, (n || 4) * 0.32, 0.95, 0.42, 'wood']], top: 0.95 };
    case 'pitha': return { k: 'pitha', a: [v], t: '{35566f,fff3cf}ভাপা পিঠা', hx: 0.8, hz: 0.36, body: [[0, 0, 0, 1.4, 0.8, 0.62, 'wood']], top: 0.8 };
    case 'bales': case 'cartons': case 'baskets': case 'sacks': case 'coconuts': case 'pallets': { const m = ['bales', 'cartons', 'baskets', 'sacks', 'coconuts', 'pallets'].indexOf(name), w = n || 1.7 + Math.floor(v * 3) * 0.3; return { k: 'goods', a: [m, w, v], hx: w / 2 + 0.03, hz: 0.4, body: [[0, 0, 0, w - 0.05, [1.02, 1.0, 0.78, 0.92, 0.72, 1.12][m], 0.7, m === 3 || m === 0 ? 'sandbag' : 'wood']], top: [1.02, 1.0, 0.78, 0.92, 0.72, 1.12][m] }; }
    case 'policebox': return { k: 'policebox', a: [0], t: '{27508a,ffffff}ট্রাফিক পুলিশ', hx: 0.86, hz: 0.86, body: [[0, 0, 0, 1.46, 2.4, 1.46, 'metal']], top: 2.3 };
    case 'shelter': { const w = n || 3.4; return { k: 'shelter', a: [w, v], t: '{1f4f7a,ffffff}যাত্রী ছাউনি', hx: w / 2 + 0.03, hz: 0.34, bz: -0.25, body: [[0, 0, -0.54, w, 2.2, 0.12, 'metal'], [0, 0, -0.2, w - 0.9, 0.5, 0.38, 'metal'], [0, 2.48, 0.02, w + 0.3, 0.2, 1.4, 'metal']], top: 2.2 }; }
    case 'bins': return { k: 'bins', a: [v], hx: 0.58, hz: 0.25, body: [], top: 0 };
    case 'blocks': { const c = n || 3; return { k: 'blocks', a: [c, v < 0.6 ? 0 : 1, v], hx: c * 0.51, hz: 0.28, body: [[0, 0, 0, c * 1.02, 0.88, 0.3, 'concrete']], top: 0.88 }; }
    case 'barrier': return { k: 'barrier', a: [n || 1.8, v], t: of(['!কাজ চলিতেছে', '!ধীরে চলুন'], r), hx: (n || 1.8) / 2, hz: 0.32, body: [[0, 0, 0, n || 1.8, 1.1, 0.08, 'metal', true]], top: 0.5 };
    case 'sand': case 'chips': case 'stone': { const R = n || 1, m = ['sand', 'chips', 'stone'].indexOf(name), h = R * 0.82; return { k: 'heap', a: [R, h, m, v], hx: R * 1.25, hz: R * 1.06, body: [[0, 0, 0, R * 1.7, h * 0.5, R * 1.45, 'sandbag'], [0, h * 0.5, 0, R * 0.8, h * 0.38, R * 0.66, 'sandbag']], top: h * 0.88 }; }
    case 'bricks': { const w = n || 1.4; return { k: 'bricks', a: [w, 1.05, 0.72, v], hx: w / 2 + 0.05, hz: 0.45, body: [[0, 0, 0, w, 1, 0.72, 'brick']], top: 1 }; }
    default: throw new Error('street: no such thing: ' + name);
  }
}
/** Goods that are heavy enough to hide behind and small enough for a footpath. */
export const BUSY = new Set(['tong', 'fuchka', 'cane', 'pitha']);
