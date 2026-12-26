/**
 * Ordinary buildings a player can walk into: about ninety of the plain boxes along the streets become walk-ups with shops at
 * street level, flats and workshops above and a switchback stair to the roof. Same place, same footprint, same height as on the real plan.
 */
import type { Rng } from '../../math';
import type { Mat } from '../types';
import { bulb, K, prop, rail, SLAB, T, veil, wall, zigzag, type Ctx, type Look } from '../structures/kit';
import { at } from './areas';
import { KERB, STREET_Y } from './frame';
import { CityGround } from './ground';
import type { Bld } from './plan';

const FH = 3.2, P = 0.15, LAND = STREET_Y + KERB, H = FH - SLAB; // storeys line up with the closed blocks next door
const CW = 2.6, HALF = 1.2, FLY = 2.35, WELL = HALF + FLY, PW = 0.14; // stair core: width, half landing, flight, open well, inner wall

type Trade = 'books' | 'copy' | 'pharmacy' | 'tailor' | 'biriyani' | 'press' | 'travel' | 'sweets' | 'tea' | 'flowers' | 'sports';
/** Invented names only. */
const NAMES: Record<Trade, string[]> = {
  books: ['নীলপদ্ম বই ঘর', 'সোনার কাঠি পুস্তকালয়', 'পুরাতন বই কেনা বেচা', 'পাতাবাহার লাইব্রেরি', 'কালি কলম বুক হাউস', 'বর্ণমেলা প্রকাশনী', 'বইয়ের গলি'],
  copy: ['ঝটপট ফটোকপি', 'আলোছায়া ফটোস্ট্যাট', 'কম্পোজ ও প্রিন্ট', 'থিসিস বাঁধাই', 'একুশে কম্পিউটার'],
  pharmacy: ['শিউলি ফার্মেসি', 'নিরাময় মেডিকেল হল', 'সুস্থধারা ফার্মেসি', 'আরোগ্য ড্রাগ হাউস'],
  tailor: ['সুইসুতা টেইলার্স', 'রঙধনু টেইলার্স', 'ফিটফাট ড্রেস কর্নার', 'বাবুই পাঞ্জাবি ঘর'],
  biriyani: ['কাল্লু ভাইয়ের বিরিয়ানি', 'লাল কাপড় তেহারি ঘর', 'পেটপুরে বিরিয়ানি হাউস', 'ডেগচি কাচ্চি'],
  press: ['বর্ণালী অফসেট প্রেস', 'মুদ্রণ কুটির', 'রঙপেন্সিল প্রিন্টার্স', 'ছাপাখানা ডটকম', 'কাগজ ও কালি', 'জোনাকি বাইন্ডিং', 'ক্যালেন্ডার ও ভিজিটিং কার্ড'],
  travel: ['মেঘদূত ট্রাভেলস', 'ডানা এয়ার টিকেট', 'দূরদেশ ট্যুরস', 'গাঙচিল ওভারসিজ'],
  sweets: ['চাঁদমুখ মিষ্টান্ন ভাণ্ডার', 'রসকদম সুইটস', 'দই ঘর'],
  tea: ['মামার চায়ের দোকান', 'ধোঁয়া ওঠা চা', 'মোড়ের টি স্টল', 'নাস্তা ঘর'],
  flowers: ['বকুলতলা ফুল ঘর', 'গাঁদা ও রজনীগন্ধা', 'মালঞ্চ পুষ্প বিতান'],
  sports: ['চার ছক্কা স্পোর্টস', 'খেলাঘর জার্সি হাউস'],
};
const UPSTAIRS = ['দ্বিতীয় তলায় কোচিং সেন্টার', 'হোটেল শাপলা কুঁড়ি (আবাসিক)', 'সুন্দরবন কুরিয়ার বুকিং', 'দন্ত চিকিৎসালয় ২য় তলা', 'আইন চেম্বার', 'মেস ভাড়া হবে', 'সাপ্তাহিক নতুন পাতা', 'কম্পিউটার ট্রেনিং', 'স্বরলিপি গানের স্কুল', 'দাবা ক্লাব'].map((s) => (s.startsWith('সুন্দরবন') ? 'ডাকপিয়ন কুরিয়ার' : s));

/** Where open buildings go: centre, reach, how many, and what is sold there. */
interface Zone { x: number; z: number; r: number; n: number; area: string; t: Trade[]; min: number }
const zone = (e: number, s: number, r: number, n: number, area: string, t: Trade[], min = 0): Zone => { const [x, z] = at(e, s); return { x, z, r, n, area, t, min }; };
const ZONES: Zone[] = [
  zone(2758, 1128, 110, 24, 'fakirapool', ['press', 'press', 'copy', 'press', 'travel', 'tea', 'biriyani']),
  zone(2230, 1290, 105, 18, 'paltan', ['travel', 'press', 'sports', 'pharmacy', 'tea', 'books', 'biriyani']),
  zone(3330, 1700, 120, 17, 'motijheel', ['biriyani', 'copy', 'tea', 'tailor', 'pharmacy', 'sweets', 'press']),
  zone(1800, 1120, 100, 11, 'paltan', ['tailor', 'sweets', 'copy', 'tea', 'pharmacy']), // Segunbagicha
  zone(640, 480, 110, 8, 'shahbagh', ['flowers', 'pharmacy', 'books', 'sweets', 'tea']),
  zone(230, 1050, 120, 7, 'kolabhaban', ['books', 'books', 'copy', 'biriyani', 'tailor']), // the streets toward Nilkhet
  zone(900, 1800, 110, 4, 'shaheedminar', ['pharmacy', 'tea', 'copy']),
  zone(2560, 1500, 90, 5, 'stadium', ['sports', 'travel', 'sweets', 'tea']),
];

interface Plot { b: Bld; id: number; zone: Zone; rot: number; w: number; d: number; n: number; /** closed storeys on top */ up: number; /** free room in front of each side: front, right, back, left */ gap: number[]; bridge: { side: number; at: number; len: number; rise: number }[]; stairs: number; r: number }

const inside = (b: Bld, x: number, z: number, pad = 0) => { const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = x - b.x, dz = z - b.z; return Math.abs(dx * c - dz * s) < b.hx + pad && Math.abs(dx * s + dz * c) < b.hz + pad; };

function choose(g: CityGround, all: Bld[], rng: Rng): Plot[] {
  // neighbours by 16 m cell
  const cells = new Map<number, Bld[]>(), key = (x: number, z: number) => Math.floor(x / 16) * 1000 + Math.floor(z / 16), count = new Map<number, number>();
  for (const b of all) { count.set(b.id, (count.get(b.id) ?? 0) + 1); const R = Math.hypot(b.hx, b.hz); for (let i = Math.floor((b.x - R) / 16); i <= Math.floor((b.x + R) / 16); i++) for (let j = Math.floor((b.z - R) / 16); j <= Math.floor((b.z + R) / 16); j++) { const k = i * 1000 + j, l = cells.get(k); if (l) l.push(b); else cells.set(k, [b]); } }
  const hit = (x: number, z: number, me: Bld, pad = 0) => cells.get(key(x, z))?.find((b) => b !== me && inside(b, x, z, pad));
  /** Slots between houses that are shut on all sides: whoever falls in from a roof stays there, so no roof is opened from which one can be reached, also not over the roof of a neighbour. */
  const G = 0.3, N = 92, seen = new Uint8Array(N * N), todo = new Int16Array(N * N);
  const trap = (b: Bld) => {
    const x0 = b.x - ((N - 1) * G) / 2, z0 = b.z - ((N - 1) * G) / 2, round = new Set<Bld>(); let n = 0, a = 0; seen.fill(0);
    for (let x = x0; x < x0 + N * G + 8; x += 8) for (let z = z0; z < z0 + N * G + 8; z += 8) for (const o of cells.get(key(x, z)) ?? []) round.add(o);
    for (const o of round) { // fill each house, grown by a body's radius
      const c = Math.cos(o.rot), t = Math.sin(o.rot), hx = o.hx + 0.34, hz = o.hz + 0.34, ex = Math.abs(c) * hx + Math.abs(t) * hz, ez = Math.abs(t) * hx + Math.abs(c) * hz;
      for (let q = Math.max(0, Math.ceil((o.z - ez - z0) / G)), q1 = Math.min(N - 1, Math.floor((o.z + ez - z0) / G)); q <= q1; q++) for (let p = Math.max(0, Math.ceil((o.x - ex - x0) / G)), p1 = Math.min(N - 1, Math.floor((o.x + ex - x0) / G)); p <= p1; p++) { const dx = x0 + p * G - o.x, dz = z0 + q * G - o.z; if (Math.abs(dx * c - dz * t) < hx && Math.abs(dx * t + dz * c) < hz) seen[q * N + p] = 1; }
    }
    for (let p = 0; p < N; p++) for (const k of [p, (N - 1) * N + p, p * N, p * N + N - 1]) if (!seen[k]) { seen[k] = 2; todo[n++] = k; }
    while (a < n) { const k = todo[a++], i = k % N; for (const e of [i ? k - 1 : -1, i < N - 1 ? k + 1 : -1, k - N, k + N]) if (e >= 0 && e < N * N && !seen[e]) { seen[e] = 2; todo[n++] = e; } }
    for (let k = 0; k < N * N; k++) if (!seen[k] && inside(b, x0 + (k % N) * G, z0 + Math.floor(k / N) * G, 6)) return true;
    return false;
  };
  const picked: Plot[] = [], used = new Set<number>();
  for (const zn of ZONES) {
    const list: { p: Plot; s: number }[] = [];
    for (const b of all) {
      const far = Math.hypot(b.x - zn.x, b.z - zn.z); if (far > zn.r || b.kind > 2 || used.has(b.id) || count.get(b.id) !== 1) continue;
      const lo = Math.min(b.hx, b.hz) * 2, hi = Math.max(b.hx, b.hz) * 2; if (lo < 6.4 || hi > 17) continue;
      // sides in order front, right, back, left for each way the house could face
      const N = [0, 1, 2, 3].map((q) => { const a = b.rot + (q * Math.PI) / 2, nx = Math.sin(a), nz = Math.cos(a), d = q & 1 ? b.hx : b.hz, w = q & 1 ? b.hz : b.hx; let gap = 9, road = 99; for (const u of [-0.7, 0, 0.7]) for (let t = 0.3; t < 9; t += 0.45) { const x = b.x + nx * (d + t) + nz * u * w, z = b.z + nz * (d + t) - nx * u * w; if (hit(x, z, b)) { gap = Math.min(gap, t); break; } if (u === 0 && g.sd(g.road, x, z) < 0) road = Math.min(road, t); } return { a, d, w, gap, road }; });
      let best = -1, bs = 0; N.forEach((q, i) => { if (q.road > 7 || q.road < 0.6 || q.gap < 2.6) return; const s = 20 - q.road + q.w; if (s > bs) { bs = s; best = i; } }); if (best < 0) continue;
      const f = N[best], n0 = Math.max(2, Math.min(b.levels, 14)), tall = n0 > 7, n = tall ? 2 + (b.id & 1) : Math.min(5, n0); // six and seven storeys lose the top ones and keep an open roof
      list.push({ s: far / zn.r + rng() * 0.35 + (lo < 6.8 ? 0.15 : 0) + (tall ? 0.75 : 0) - f.w * 0.02, p: { b, id: b.id, zone: zn, rot: f.a, w: f.w * 2, d: f.d * 2, n, up: tall ? n0 - n : 0, gap: [0, 1, 2, 3].map((i) => N[(best + i) % 4].gap), bridge: [], stairs: -1, r: rng() } });
    }
    list.sort((a, b) => a.s - b.s); let left = zn.n, towers = Math.ceil(zn.n / 5);
    for (const { p } of list) {
      if (!left) break; if (p.up && !towers) continue;
      const close = picked.filter((o) => Math.hypot(o.b.x - p.b.x, o.b.z - p.b.z) < 17).length; if (close > 1 || trap(p.b)) continue; // pairs and threes, never a whole street
      picked.push(p); used.add(p.id); left--; if (p.up) towers--;
    }
  }
  // ways across from roof to roof, and stairs outside
  for (const p of picked) {
    if (p.up) continue;
    const R = P + p.n * FH;
    for (let q = 1; q < 4 && p.bridge.length < 2; q++) {
      const a = p.rot + (q * Math.PI) / 2, nx = Math.sin(a), nz = Math.cos(a), d = (q & 1 ? p.w : p.d) / 2, w = (q & 1 ? p.d : p.w) / 2;
      for (const u of [0.35, 0, -0.35, 0.6, -0.6]) {
        if (q === 1 && u * w > w - 1.4) continue; let o: Bld | undefined, t = 0.15; for (; t < 4.6; t += 0.15) if ((o = hit(p.b.x + nx * (d + t) + nz * u * w, p.b.z + nz * (d + t) - nx * u * w, p.b))) break;
        if (!o || t < 0.3 || picked.some((e) => e.b === o)) continue;
        const turn = Math.abs(((a - o.rot) / (Math.PI / 2)) % 1); if (Math.min(turn, 1 - turn) > 0.12) continue; // roof edges must run side by side
        const rise = o.levels * FH + 0.9 - R, len = t + 1.5; if (rise < 0.05 || rise > len * 0.62) continue;
        if (![-0.7, 0.7].every((v) => hit(p.b.x + nx * (d + t + 0.7) + nz * (u * w + v), p.b.z + nz * (d + t + 0.7) - nx * (u * w + v), p.b) === o)) continue;
        p.bridge.push({ side: q, at: u * w, len, rise }); break;
      }
    }
    // outside stair where the side or the back is free for its whole length
    if (p.n > 3) continue;
    for (const q of [2, 1, 3]) {
      const a = p.rot + (q * Math.PI) / 2, nx = Math.sin(a), nz = Math.cos(a), d = (q & 1 ? p.w : p.d) / 2, w = (q & 1 ? p.d : p.w) / 2; if (w < 3.7 || p.gap[q] < 3.4 || p.bridge.some((e) => e.side === q)) continue;
      let ok = true; for (let i = -4; i <= 4 && ok; i++) for (const t of [0.4, 1.6, 2.9, 3.9]) { const x = p.b.x + nx * (d + t) + nz * i, z = p.b.z + nz * (d + t) - nx * i; if (hit(x, z, p.b, 0.2) || g.sd(g.road, x, z) < 0.8 || g.sd(g.water, x, z) < 1) { ok = false; break; } }
      if (ok) { p.stairs = q; break; }
    }
  }
  return picked;
}

// ------------------------------------------------------------------ rooms
interface Clear { x: number; z: number; hx: number; hz: number }
interface Room { x0: number; x1: number; z0: number; z1: number; y: number }
/** Puts things into a room without blocking its doors: slides them along until they fit, or leaves them out. */
class Fitter {
  private solid: Clear[] = []; private grid = new Uint8Array(4096); private todo = new Int16Array(4096);
  constructor(readonly k: K, readonly clear: Clear[]) {}
  /** Marks where a body can stand (1) and what it reaches from there (2). True when that is one connected piece. */
  private flood(m: Room, more?: Clear): { ok: boolean; w: number; h: number } {
    const S = 0.25, B = 0.41, w = Math.max(1, Math.floor((m.x1 - m.x0 - 2 * B) / S) + 1), h = Math.max(1, Math.floor((m.z1 - m.z0 - 2 * B) / S) + 1), g = this.grid, q = this.todo; g.fill(1, 0, w * h);
    const all = more ? [...this.solid, more] : this.solid; for (const o of all) { const i0 = Math.max(0, Math.ceil((o.x - o.hx - m.x0 - 2 * B) / S)), i1 = Math.min(w - 1, Math.floor((o.x + o.hx - m.x0) / S)), j0 = Math.max(0, Math.ceil((o.z - o.hz - m.z0 - 2 * B) / S)), j1 = Math.min(h - 1, Math.floor((o.z + o.hz - m.z0) / S)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) g[j * w + i] = 0; }
    let total = 0, a = 0, n = 0; for (let i = 0; i < w * h; i++) if (g[i]) { if (!total) { q[n++] = i; g[i] = 2; } total++; }
    while (a < n) { const i = q[a++], x = i % w; for (const e of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (e >= 0 && e < w * h && g[e] === 1) { g[e] = 2; q[n++] = e; } }
    return { ok: n === total && total > 0, w, h };
  }
  /** Room for one more thing: inside, clear of doors and other things, and nobody gets shut in. */
  fits(m: Room, x: number, z: number, ex: number, ez: number): boolean {
    if (x - ex < m.x0 - 0.01 || x + ex > m.x1 + 0.01 || z - ez < m.z0 - 0.01 || z + ez > m.z1 + 0.01 || this.clear.some((d) => Math.abs(x - d.x) < ex + d.hx && Math.abs(z - d.z) < ez + d.hz)) return false;
    const c = { x, z, hx: ex, hz: ez }; if (!this.flood(m, c).ok) return false;
    this.clear.push(c); this.solid.push(c); return true;
  }
  /** Loot where a body can stand, as near as possible to the wanted spot. */
  loot(m: Room, x: number, z: number, tier: 1 | 2 | 3) {
    const { w, h } = this.flood(m); let bd = 1e9, bx = x, bz = z; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (this.grid[j * w + i] === 2) { const px = m.x0 + 0.41 + i * 0.25, pz = m.z0 + 0.41 + j * 0.25, d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; bx = px; bz = pz; } }
    this.k.loot(bx, m.y, bz, tier);
  }
  put(m: Room, name: string, x: number, z: number, rot: number, sx: number, sz: number, a?: number[], body?: number): boolean {
    const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot)), ex = (sx * c + sz * s) / 2, ez = (sx * s + sz * c) / 2;
    for (let n = 0; n < 48; n++) {
      const st = Math.ceil(n / 4) * 0.3, px = x + (n % 4 === 1 ? -st : n % 4 === 2 ? st : 0), pz = z + (n % 4 === 3 ? -st : n % 4 === 0 ? st : 0);
      if (!this.fits(m, px, pz, ex, ez)) continue;
      prop(this.k, name, px, m.y, pz, rot, 1, a ? { a } : undefined);
      if (body) this.k.at(px, m.y, pz, rot).hide(0, 0, 0, sx, body, sz, 'wood');
      return true;
    }
    return false;
  }
  /** Against the right wall (+X) facing in, against the back wall, or free. */
  right(m: Room, name: string, z: number, sx: number, sz: number, a?: number[], body?: number) { return this.put(m, name, m.x1 - sz / 2 - 0.01, z, -Math.PI / 2, sx, sz, a, body); }
  back(m: Room, name: string, x: number, sx: number, sz: number, a?: number[], body?: number) { return this.put(m, name, x, m.z0 + sz / 2 + 0.01, 0, sx, sz, a, body); }
}
/** Shelf-like pieces stand on their back edge, others on their centre: wrap so both can be placed by the centre. */
const shelf = (f: Fitter, m: Room, side: 'r' | 'b', at: number, w: number, kind: number) => {
  const k = f.k, sz = 0.34;
  for (let n = 0; n < 14; n++) {
    const s = Math.ceil(n / 2) * 0.3 * (n & 1 ? 1 : -1), x = side === 'r' ? m.x1 - sz / 2 : at + s, z = side === 'r' ? at + s : m.z0 + sz / 2, ex = side === 'r' ? sz / 2 : w / 2, ez = side === 'r' ? w / 2 : sz / 2;
    if (!f.fits(m, x, z, ex, ez)) continue;
    if (side === 'r') { k.prop('goods', m.x1, m.y, z, -Math.PI / 2, 1, { a: [w, 2.05, kind] }); k.hide(x, m.y, z, sz, 2.05, w, 'wood'); } else { k.prop('goods', x, m.y, m.z0, 0, 1, { a: [w, 2.05, kind] }); k.hide(x, m.y, z, w, 2.05, sz, 'wood'); }
    return;
  }
};
function trade(f: Fitter, t: Trade, m: Room, front: boolean) {
  const k = f.k, r = k.r, W = m.x1 - m.x0, D = m.z1 - m.z0, cx = (m.x0 + m.x1) / 2, cz = (m.z0 + m.z1) / 2, sw = Math.min(1.8, D * 0.4), fz = m.z1 - 1.5, table = (x: number, z: number) => { if (f.put(m, 'table', x, z, r() < 0.5 ? 0 : Math.PI / 2, 1.5, 0.8)) { const n = 2 + ((r() * 2) | 0); for (let i = 0; i < n; i++) f.put(m, 'chair', x + (i & 1 ? 1.1 : -1.1), z + (i > 1 ? 0.6 : -0.2), r() * 6, 0.5, 0.5); } };
  switch (t) {
    case 'books': shelf(f, m, 'r', cz + sw * 0.6, sw, 0); shelf(f, m, 'r', cz - sw * 0.7, sw, 0); shelf(f, m, 'b', cx, Math.min(2.4, W * 0.6), 0); f.put(m, 'bookpile', cx - 0.2, fz, 0, Math.min(1.8, W * 0.5), 0.8, [Math.min(1.8, W * 0.5), 0.8], 0.8); f.put(m, 'bookpile', cx, cz - 0.4, 0, 1.3, 0.8, [1.3, 0.8], 0.8); break;
    case 'copy': f.right(m, 'copier', cz + 0.6, 0.8, 0.7); f.right(m, 'copier', cz - 0.8, 0.8, 0.7); f.put(m, 'glasscase', cx, fz, 0, 1.6, 0.5, [1.6, 2], 1.02); f.back(m, 'desk', cx, 1.5, 0.75); f.put(m, 'reams', m.x0 + 0.7, m.z0 + 0.5, 0, 1.1, 0.7, [1.1, 0.8, 0.7], 0.8); break;
    case 'pharmacy': shelf(f, m, 'r', cz, Math.min(2.4, D * 0.5), 1); shelf(f, m, 'b', cx, Math.min(2.4, W * 0.65), 1); f.put(m, 'glasscase', cx, fz - 0.2, 0, 1.8, 0.5, [1.8, 1], 1.02); f.put(m, 'bench', cx, cz - 0.5, 0, 1.6, 0.4); break;
    case 'tailor': f.right(m, 'sewing', cz + 0.8, 1, 0.55); f.right(m, 'sewing', cz - 0.6, 1, 0.55); shelf(f, m, 'b', cx, Math.min(2, W * 0.6), 2); f.put(m, 'table', cx - 0.3, cz, Math.PI / 2, 1.5, 0.8); f.put(m, 'counter', cx, fz, 0, 2, 0.6, [1]); break;
    case 'biriyani': f.put(m, 'deg', m.x1 - 0.6, fz + 0.4, 0, 0.95, 0.95); f.put(m, 'deg', m.x1 - 0.6, fz - 0.7, 0, 0.95, 0.95); table(cx, cz - 0.3); if (D > 7) table(cx - 0.4, m.z0 + 1); f.back(m, 'locker', m.x1 - 0.6, 0.9, 0.5); break;
    case 'press': f.put(m, 'press', cx + 0.1, cz - 0.4, W > 4.4 ? 0 : Math.PI / 2, 2.8, 1.3); f.put(m, 'reams', m.x1 - 0.6, fz + 0.3, Math.PI / 2, 1.3, 0.9, [1.3, 1.05, 0.9], 1.05); f.back(m, 'reams', m.x1 - 0.7, 1.3, 0.7, [1.3, 1.2, 0.7], 1.2); f.put(m, 'table', m.x0 + 1, fz, 0, 1.5, 0.8); break;
    case 'travel': f.put(m, 'desk', cx + 0.3, cz + 0.2, 0, 1.5, 0.75); f.put(m, 'chair', cx, cz + 1.1, Math.PI, 0.5, 0.5); f.put(m, 'chair', cx + 0.7, cz + 1.1, Math.PI, 0.5, 0.5); f.back(m, 'sofa', cx, 2.2, 0.95); k.prop('posters', m.x1, m.y + 1.1, cz + 0.4, -Math.PI / 2, 1, { a: [Math.min(3, D * 0.5), 0.95] }); f.right(m, 'locker', m.z0 + 1, 0.9, 0.5); break;
    case 'sweets': f.put(m, 'glasscase', cx + 0.4, fz, 0, 2, 0.5, [2, 0], 1.02); shelf(f, m, 'r', cz - 0.2, 1.4, 1); table(cx - 0.3, cz - 0.6); f.back(m, 'stove', m.x1 - 0.8, 1, 0.7); break;
    case 'tea': f.put(m, 'stove', m.x1 - 0.7, fz + 0.3, -Math.PI / 2, 1, 0.7); f.put(m, 'counter', cx - 0.2, fz, 0, 2, 0.6, [2]); table(cx, cz - 0.4); f.back(m, 'bench', cx, 1.6, 0.4); break;
    case 'flowers': for (let i = 0; i < 3; i++) k.prop('pots', m.x0 + 0.5, m.y, m.z1 - 1 - i * 0.9, Math.PI / 2, 1, { a: [Math.min(2, W * 0.4)] }); f.put(m, 'counter', cx + 0.4, cz, 0, 2, 0.6, [4]); f.right(m, 'shelf', cz - 0.8, 1.6, 0.42, [3]); f.put(m, 'table', cx, m.z0 + 0.8, 0, 1.5, 0.8); break;
    case 'sports': shelf(f, m, 'r', cz + 0.4, sw, 2); shelf(f, m, 'b', cx, Math.min(2.4, W * 0.6), 2); f.put(m, 'glasscase', cx, fz, 0, 1.8, 0.5, [1.8, 2], 1.02); f.put(m, 'boxes', cx - 0.4, cz - 0.6, 0.3, 0.98, 0.92); break;
  }
  void front;
}
function upstairs(f: Fitter, m: Room, what: number, tier: 0 | 1 | 2) {
  const k = f.k, W = m.x1 - m.x0, D = m.z1 - m.z0, cx = (m.x0 + m.x1) / 2, cz = (m.z0 + m.z1) / 2;
  if (what === 0) { f.right(m, 'bed', m.z0 + 0.6, 1.1, 2); f.back(m, 'locker', cx, 0.9, 0.5); f.put(m, 'table', cx, m.z1 - 1.5, 0, 1.5, 0.8); f.put(m, 'chair', cx - 0.9, m.z1 - 1.4, 1.2, 0.5, 0.5); if (D > 7) f.right(m, 'sofa', m.z1 - 2, 2.2, 0.95); } // flat
  else if (what === 1) { f.put(m, 'desk', cx, cz + 0.6, 0, 1.5, 0.75); f.put(m, 'desk', cx, cz - 1.2, 0, 1.5, 0.75); f.put(m, 'chair', cx, cz + 1.3, Math.PI, 0.5, 0.5); shelf(f, m, 'r', cz, 1.6, 0); f.back(m, 'locker', m.x1 - 0.7, 0.9, 0.5); k.prop('posters', cx, m.y + 1.2, m.z0, 0, 1, { a: [Math.min(1.6, W * 0.4), 0.8] }); } // office
  else if (what === 2) { for (let i = 0; i < 3; i++) f.right(m, 'bed', m.z0 + 0.6 + i * 1.9, 1.1, 2); f.put(m, 'table', m.x0 + 1.1, m.z1 - 1.2, 0, 1.5, 0.8); f.back(m, 'locker', m.x0 + 0.7, 0.9, 0.5); } // mess
  else if (what === 3) { f.right(m, 'sewing', cz + 1, 1, 0.55); f.right(m, 'sewing', cz - 0.3, 1, 0.55); f.right(m, 'sewing', cz - 1.6, 1, 0.55); f.put(m, 'table', cx - 0.4, cz, Math.PI / 2, 1.5, 0.8); f.back(m, 'boxes', cx, 0.98, 0.92); } // workshop
  else { f.put(m, 'reams', cx, cz - 0.6, 0, 1.6, 1, [1.6, 1.3, 1], 1.3); f.back(m, 'reams', m.x1 - 0.9, 1.4, 0.8, [1.4, 1, 0.8], 1); f.put(m, 'crate', m.x1 - 0.7, m.z1 - 1.3, 0.1, 1.1, 1.1); f.put(m, 'boxes', cx - 0.6, m.z1 - 1.6, 0.2, 1.1, 1.1); } // store
  if (tier) f.loot(m, cx - 0.3, cz + (what & 1 ? -0.1 : -0.7), tier);
}

// ------------------------------------------------------------------ the building
const LOOKS: [Mat, Mat, Mat, number][] = [['plasterCream', 'concrete', 'metal', 1], ['plasterCream', 'plasterWhite', 'paintGreen', 0.9], ['plasterGreen', 'concrete', 'metal', 1], ['plasterPink', 'plasterCream', 'metal', 0.95], ['plasterWhite', 'concrete', 'paintBlue', 0.95], ['concrete', 'concreteDark', 'metal', 1.05], ['brick', 'concrete', 'metal', 1], ['plasterCream', 'brickDark', 'metal', 1.04], ['plasterBlue', 'plasterWhite', 'metal', 0.95]];

/** One flight over another: ramps collide as wedges down to their foot, so the hidden ones are halved to leave head room below. */
function flight(k: K, x: number, y: number, z: number, w: number, rise: number, run: number, rot: number) {
  k.ramp(x, y, z, w, rise, run, 'concrete', { rot, text: '#flight', solid: false });
  const e = k.at(x, y, z, rot); for (const i of [0, 1]) e.ramp(0, (i * rise) / 2, (i - 0.5) * (run / 2), w, rise / 2, run / 2, 'concrete', { tint: -1 });
}
function build(c: Ctx, p: Plot, i: number) {
  const r = c.rng, [wm, trim, wood, tint] = LOOKS[(r() * LOOKS.length) | 0], k = new K(c, p.zone.area, p.b.x, LAND, p.b.z, p.rot, tint), { w, d, n } = p, m = r() < 0.5 ? 1 : -1; // m: which side the stair is on (1 = left)
  const L: Look = { wall: wm, trim, wood, signs: [] }, xw = w / 2 - T, zb = -d / 2 + T, zf = d / 2 - T, wz = zb + WELL, top = P + n * FH, open = !p.up;
  const from = c.parts.length, X = (v: number) => v * m, core = -xw + CW, bay = (s: string) => (m > 0 ? s : [...s].reverse().join('')); // x for the stair on the left; mirrored otherwise
  const box = (x0: number, x1: number, y: number, h: number, z0: number, z1: number, mat: Mat, o?: { solid?: boolean }) => { if (x1 - x0 > 0.02 && z1 - z0 > 0.02) k.box(X((x0 + x1) / 2), y, (z0 + z1) / 2, x1 - x0, h, z1 - z0, mat, o); };
  const clearOf = (q: number) => p.gap[m > 0 ? q : q === 1 ? 3 : q === 3 ? 1 : q]; // side q seen from the mirrored plan
  box(-w / 2 - 0.05, w / 2 + 0.05, 0, P, -d / 2 - 0.05, d / 2 + 0.12, 'concreteDark'); box(-xw, xw, P, 0.015, zb, zf, 'tile', { solid: false });
  const rooms = w - 2 * T - CW - PW, shops = Math.max(1, Math.round((rooms - 0.6) / 3.4)), t0 = p.zone.t[i % p.zone.t.length], stairDoor = CW + T + PW / 2;
  const names = Array.from({ length: shops }, (_, q) => { const t = q ? p.zone.t[(i + 3 + q) % p.zone.t.length] : t0; const l = NAMES[t]; return { t, s: l[(r() * l.length) | 0] }; });
  const style = (r() * 3) | 0, win = r() < 0.72 ? 'A' : 'W', nf = Math.max(2, Math.round(w / 3)), fan = r() < 0.6;
  for (let s = 0; s < n; s++) {
    const y = P + s * FH, d0 = c.doors.length, last = s === n - 1, holed = !last || open, clear: Clear[] = [];
    // ---- outer walls
    if (!s) {
      wall(k.at(X(-w / 2 + stairDoor / 2), 0, d / 2), stairDoor, y, H, 'C', { ...L, signs: undefined });
      L.signs = names.map((q) => q.s); if (m < 0) L.signs.reverse();
      const shopW = w - stairDoor; wall(k.at(X(w / 2 - shopW / 2), 0, d / 2), shopW, y, H, 'S'.repeat(shops), { ...L, awn: r() < 0.4 ? (['clothRed', 'clothBlue', 'clothGreen', 'clothYellow', 'tinBlue'] as Mat[])[(r() * 5) | 0] : undefined });
    } else {
      const balc = style === 1 && s < 4 || style === 2 && s === 1, f = Array.from({ length: nf }, (_, q) => (balc && q === (m > 0 ? nf - 1 : 0) ? 'D' : win)).join('');
      wall(k.at(0, 0, d / 2), w, y, H, f, L);
      if (balc) { const bw = Math.min(w / nf + 0.9, w * 0.6), bx = X(w / 2 - bw / 2 - 0.1), e = k.at(bx, y, d / 2); e.box(0, -SLAB, 0.6, bw, SLAB, 1.2, 'concrete'); rail(e.at(0, 0, 1.15), bw, 'metal', 0.95, 1); for (const g of [-1, 1]) rail(e.at(g * (bw / 2 - 0.04), 0, 0.6, Math.PI / 2), 1.1, 'metal', 0.95, 1); if (r() < 0.6) k.prop('laundry', bx - bw / 2 + 0.2, y + 0.3, d / 2 + 0.7, 0, 1, { a: [bw - 0.4, (r() * 9) | 0] }); }
      else if (r() < 0.45) k.prop('acunit', X(w / 2 - 0.8), y + 0.15, d / 2, 0, 1);
    }
    // side and back walls get openings only where there is air
    const side = (q: number, len: number, door: boolean) => { const g = clearOf(q), nb = Math.max(1, Math.round(len / 3.2)); return g < 1.1 ? '.' : g < 2 || s > 0 || !door ? (s === 0 ? 'w' : win).repeat(nb) : 'D' + 'w'.repeat(nb - 1); };
    const back = side(2, w, true).split(''); if (back.length > 1) { back[back.length - 1] = back[back.length - 1] === 'D' ? 'D' : back[back.length - 1]; } // seen from behind the stair is on the right
    let bk = back.join(''); if (bk.includes('D')) bk = 'D' + '.'.repeat(Math.max(0, bk.length - 1)); else if (bk !== '.') bk = bk.slice(0, -1) + '.';
    if (w / Math.max(1, bk.length) < 3 && bk.length > 1) bk = bk[0] + '.';
    wall(k.at(0, 0, -d / 2, Math.PI), w, y, H, bay(bk), L);
    const rs = side(1, d, clearOf(2) < 2), ls = clearOf(3) < 1.1 ? '.' : s ? '..' : '.'; // outer wall of the rooms; the stair side stays closed
    wall(k.at(X(w / 2), 0, 0, (m * Math.PI) / 2), d - 2 * T, y, H, m > 0 ? rs : [...rs].reverse().join(''), L); wall(k.at(X(-w / 2), 0, 0, (-m * Math.PI) / 2), d - 2 * T, y, H, ls, L);
    // ---- slab above, open over the stair
    if (holed) { box(-w / 2 - 0.08, core, y + H, SLAB, wz, d / 2 + 0.08, 'concrete'); box(core, w / 2 + 0.08, y + H, SLAB, -d / 2 - 0.08, d / 2 + 0.08, 'concrete'); box(-w / 2 - 0.08, core, y + H, SLAB, -d / 2 - 0.08, zb, 'concrete'); box(-w / 2 - 0.08, -xw, y + H, SLAB, zb, wz, 'concrete'); }
    else box(-w / 2 - 0.08, w / 2 + 0.08, y + H, SLAB, -d / 2 - 0.08, d / 2 + 0.08, 'concrete');
    // ---- stair
    if (holed) {
      if (s) flight(k, X(-xw + 0.63), y, wz - FLY / 2, 1.26, FH / 2, FLY, Math.PI); else k.ramp(X(-xw + 0.63), y, wz - FLY / 2, 1.26, FH / 2, FLY, 'concrete', { rot: Math.PI, text: '#steps' }); box(-xw, core, y + FH / 2 - 0.16, 0.16, zb, zb + HALF, 'concrete');
      flight(k, X(-xw + CW - 0.63), y + FH / 2, wz - FLY / 2, 1.26, FH / 2, FLY, 0);
      if (last) rail(k.at(X(-xw + 0.63), y + FH, wz + 0.04), 1.26);
      k.prop('railslope', X(-xw + CW / 2), y, wz, Math.PI, 1, { a: [FLY, FH / 2], m: 'metal' });
      bulb(k, X(-xw + CW / 2), y + H, wz + 0.5, 0.2, 0.7);
    }
    else rail(k.at(X(-xw + 0.63), y, wz + 0.04), 1.26); // the well is still open below the last storey of a closed tower
    box(core, core + PW, y, H, zb, wz, wm); // wall between stair and rooms
    if (!s) { // the shop has its own door to the passage
      const q = zf - wz; if (q > 2) wall(k.at(X(core), 0, (wz + zf) / 2, (-m * Math.PI) / 2), q, y, H, 'C', { ...L, plain: true, signs: undefined }, PW);
    }
    // ---- rooms
    for (let q = d0; q < c.doors.length; q++) { const D = c.doors[q], dx = D.x - k.ox, dz = D.z - k.oz, lx = (dx * k.co - dz * k.si) * m, lz = dx * k.si + dz * k.co, sd = Math.abs(D.nx * k.co - D.nz * k.si) > 0.7; clear.push(sd ? { x: lx, z: lz, hx: 1.25, hz: D.w / 2 + 0.05 } : { x: lx, z: lz, hx: D.w / 2 + 0.05, hz: 1.2 }); }
    clear.push({ x: core + 0.5, z: (wz + zf) / 2, hx: 0.9, hz: 0.65 });
    const x0 = core + PW, inner = xw - x0, split = s ? inner > 6.2 : shops > 1 && inner > 6, mid = s ? x0 + inner / 2 : w / 2 - (w - stairDoor) / shops; // downstairs the partition stands between two shopfronts
    if (split) { const e = k.at(X(mid - PW / 2), 0, (zb + zf) / 2, (-m * Math.PI) / 2), a = c.doors.length; wall(e, zf - zb, y, H, m > 0 ? 'C.' : '.C', { ...L, plain: true, signs: undefined }, PW); const D = c.doors[a]; clear.push({ x: mid, z: (D.x - k.ox) * k.si + (D.z - k.oz) * k.co, hx: 1.2, hz: 0.75 }); }
    const parts: Room[] = split ? [{ x0, x1: mid - PW / 2, z0: zb, z1: zf, y }, { x0: mid + PW / 2, x1: xw, z0: zb, z1: zf, y }] : [{ x0, x1: xw, z0: zb, z1: zf, y }];
    // furniture is laid out for the stair on the left; the mirror frame turns it round
    const kk = m > 0 ? k : mirror(k), f = new Fitter(kk, clear);
    parts.forEach((q, a) => {
      if (!s) { trade(f, names[Math.min(a, shops - 1)].t, q, true); if (a === 0) f.loot(q, (q.x0 + q.x1) / 2 + 0.3, zb + 1.2, 1); }
      else upstairs(f, q, (i + s * 2 + a * 3) % 5, a || (s + i) % 2 ? 0 : s === n - 1 ? 2 : 1);
      bulb(k, X((q.x0 + q.x1) / 2), y + H, (zb + zf) / 2 + 0.4, 0.3); if (fan && a === 0) k.prop('fan', X((q.x0 + q.x1) / 2), y + H, zb + (zf - zb) * 0.28, 0, 1);
    });
  }
  // ---- street face
  k.prop('meters', X(-w / 2 + 0.36), 1.25, d / 2, 0, 1, { a: [Math.min(7, top - 2.4)] });
  if (n > 1 && r() < 0.8) k.deco(X(p.w > 8 ? 0.6 : 0), P + FH + 2.42, d / 2 + 0.14, Math.min(w - 0.8, 4.6), 0.72, 0.12, 'signage', { text: UPSTAIRS[(r() * UPSTAIRS.length) | 0] });
  k.deco(0, top - 0.12, d / 2 + 0.1, w + 0.3, 0.12, 0.24, trim);
  // ---- roof
  const sides = (q: number) => (p.gap[q] > 1.1 ? Math.max(1, Math.round(d / 3.2)) : 0);
  k.prop('hull', 0, 0, 0, 0, 1, { a: [w, d, top, n, nf, sides(1) + (sides(3) << 8), open ? X((-xw + core) / 2) : 99, P], m: wm });
  if (open) roof(k, p, m, top, L, X, core, wz, zb, i);
  veil(c, from);
  if (!open) { const h = p.up * FH + 0.9; k.box(0, top, 0, w - 0.1, h, d - 0.1, wm); const cols = [w, d, w, d]; for (let q = 0; q < 4; q++) if (p.gap[q] > 1.6) k.at(0, top, 0, (q * Math.PI) / 2).prop('facade', 0, 0, (q & 1 ? w : d) / 2 - 0.05, 0, 1, { a: [cols[q] - 0.1, p.up, Math.max(2, Math.round(cols[q] / 3)), FH, q ? 0.15 : 0.35], m: 'metal' }); k.deco(0, top + h - 0.08, 0, w + 0.1, 0.12, d + 0.1, trim); k.prop('tank', X(0.8), top + h, 0, 0.4, 1); }
}
/** A frame whose x axis runs the other way: only placements, turned to match. */
function mirror(k: K): K {
  const q = Object.create(k) as K; const at0 = k.at.bind(k);
  q.at = (x, y, z, rot = 0, tint) => at0(-x, y, z, -rot, tint); q.prop = (n, x, y, z, rot = 0, s = 1, o) => k.prop(n, -x, y, z, -rot, s, o);
  q.hide = (x, y, z, a, b, c, mt, o) => k.hide(-x, y, z, a, b, c, mt, o); q.loot = (x, y, z, t) => k.loot(-x, y, z, t);
  return q;
}
function roof(k: K, p: Plot, m: number, y: number, L: Look, X: (v: number) => number, core: number, wz: number, zb: number, i: number) {
  const { w, d } = p, r = k.r, t = 0.16, h = 0.85, xw = w / 2 - T, hz = wz + 1.3, HH = 2.5, gaps: { q: number; at: number; w: number }[] = p.bridge.map((b) => ({ q: b.side, at: b.at, w: 1.45 }));
  if (p.stairs > 0) { // outside stair: a zigzag against the wall, landing level with the roof
    const q = p.stairs, out = (q & 1 ? w : d) / 2, e = k.at(Math.sin((q * Math.PI) / 2) * (out + 1.36), 0, Math.cos((q * Math.PI) / 2) * (out + 1.36), (q * Math.PI) / 2 + Math.PI / 2), z = zigzag(e, p.n, (y + 0) / p.n, 1.2, 'metal', { frame: 'metalRust', land: 1.25, run: y / p.n / Math.tan(0.62) });
    const along = z.end * (z.run / 2 + z.land / 2); e.box(-1.2, y - 0.12, along, 0.3, 0.12, z.land, 'metal'); // e's +Z is the wall direction; its -X side faces the wall
    gaps.push({ q, at: along, w: 1.4 });
  }
  // parapet in runs between the gaps
  for (let q = 0; q < 4; q++) {
    const e = k.at(0, 0, 0, (q * Math.PI) / 2), len = (q & 1 ? d : w) + 0.04, out = (q & 1 ? w : d) / 2; let x0 = -len / 2; const g = gaps.filter((a) => a.q === q).sort((a, b) => a.at - b.at);
    for (const a of [...g, { at: len / 2 + 1, w: 2 }]) { const x1 = Math.min(len / 2, a.at - a.w / 2); if (x1 - x0 > 0.05) { e.box((x0 + x1) / 2, y, out - t / 2, x1 - x0 - (q & 1 ? 2 * t : 0) * (g.length ? 0 : 1), h, t, L.wall); e.deco((x0 + x1) / 2, y + h, out - t / 2, x1 - x0, 0.06, t + 0.08, L.trim); } x0 = a.at + a.w / 2; }
  }
  for (const b of p.bridge) { const e = k.at(0, 0, 0, (b.side * Math.PI) / 2), out = (b.side & 1 ? w : d) / 2; e.ramp(b.at, y, out - 0.75 + b.len / 2, 1.2, b.rise, b.len, 'wood', { text: '#plank' }); }
  // stair house with a door toward the open roof
  const cx = X((-xw + core) / 2 - T / 4), box = (x0: number, x1: number, yy: number, hh: number, z0: number, z1: number) => k.box(X((x0 + x1) / 2), yy, (z0 + z1) / 2, x1 - x0, hh, z1 - z0, L.wall);
  box(-w / 2 + t, core + PW, y, HH, -d / 2 + t, zb + 0.1); box(-w / 2 + t, -xw + 0.08, y, HH, zb + 0.1, hz); box(core, core + PW, y, HH, zb + 0.1, wz + 0.02); box(-w / 2 + t, core + PW, y, HH, hz, hz + PW); box(core, core + PW, y + 2.2, HH - 2.2, wz + 0.02, hz);
  k.at(X(core + PW), 0, (wz + hz) / 2, (m * Math.PI) / 2).door(0, y, 0, hz - wz - 0.04, PW);
  k.box(cx, y + HH, (-d / 2 + hz) / 2 + 0.1, CW + T + 0.4, 0.14, hz + d / 2 + 0.2, 'concrete'); k.prop('tank', cx, y + HH + 0.14, zb + 1.2, 0.3, 1); bulb(k, cx, y + HH, wz + 0.4, 0.2, 0.7);
  // roof life
  const free = w / 2 - core - PW; if (free > 2.4) { k.prop('laundry', X(core + 0.7) - (m < 0 ? free - 1.6 : 0), y, d / 2 - 1.3, 0, 1, { a: [free - 1.6, (r() * 9) | 0] }); if (r() < 0.6) prop(k, ['crate', 'boxes', 'barrel', 'cinder'][(r() * 4) | 0], X(w / 2 - 1.3), y, -d / 2 + 1.3, r() * 3); }
  if (r() < 0.5) k.prop('pots', X(core + free / 2), y, -d / 2 + 0.6, 0, 1, { a: [Math.min(2.6, free - 1)] });
  if (r() < 0.6) k.prop('antenna', X(w / 2 - 0.5), y, d / 2 - 0.5, r() * 6, 1);
  if (r() < 0.4) for (const [a, b] of [[1, 1], [1, -1], [-1, 1]]) k.prop('rebar', a * (w / 2 - 0.2), y + 0.85, b * (d / 2 - 0.2), 0, 1);
  k.loot(X(core + PW + free * 0.55), y, 0.3, i % 11 === 4 ? 3 : 2);
}

/** Ordinary houses and shops a player can walk into. Returns the ids of the plain boxes they replace. */
export function openHouses(c: Ctx, free: Bld[]): Set<number> {
  const plots = choose(c.terrain as unknown as CityGround, free, c.rng); plots.forEach((p, i) => build(c, p, i));
  return new Set(plots.map((p) => p.id));
}
