/** Map drawing (street map of Dhaka or relief of the island), minimap and the large map used by the lobby, the death screen and the M panel. */
import type { GameMap, HudState } from '../contracts';
import { ROADS, ROAD_W, type Area } from '../../shared/map/terrain';
import { AREAS, MAP_NAME } from '../../shared/map';
import { MAP_HX, MAP_HZ } from '../../shared/map/dhaka/frame';
import { getPlan, type Pt } from '../../shared/map/dhaka/plan';
import { AXIS, metroAt, PLAT_HALF, STATIONS } from '../../shared/map/dhaka/train-path';
import { MAP_HALF, RIFT_RADIUS } from '../../shared/constants';
import { clamp } from '../../shared/math';
import { el, stageRect, tap, Txt } from './dom';
import { glyph, glyphPath } from './icons';
import { isBn, onLang, t as say } from './i18n';
import { toStage, view } from './viewport';

const S = 960, K = S / (MAP_HALF * 2); // pixels, pixels per metre
const px = (w: number) => (w + MAP_HALF) * K;
let island: HTMLCanvasElement | null = null;

const mix = (a: number[], b: number[], t: number, o: number[]) => { for (let i = 0; i < 3; i++) o[i] = a[i] + (b[i] - a[i]) * t; };
const RAMP: [number, number[]][] = [ // land height, colour
  [0, [178, 158, 116]], [1.1, [160, 144, 104]], [2.4, [104, 110, 70]], [7, [92, 101, 66]], [13, [112, 108, 72]], [20, [138, 122, 86]], [30, [168, 152, 118]],
];

/** Shaded relief with roads and building footprints, drawn once. */
export function islandImage(map: GameMap): HTMLCanvasElement {
  if (island) return island;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!, img = g.createImageData(S, S), d = img.data, T = map.terrain;
  const H = new Float32Array(S * S);
  for (let j = 0, k = 0; j < S; j++) for (let i = 0; i < S; i++, k++) H[k] = T.height((i + 0.5) / K - MAP_HALF, (j + 0.5) / K - MAP_HALF);
  const o = [0, 0, 0], deep = [13, 29, 35], mid = [22, 48, 54], shallow = [48, 84, 84];
  for (let j = 0, k = 0; j < S; j++) for (let i = 0; i < S; i++, k++) {
    const h = H[k];
    let sh = 1;
    if (h < 0) {
      if (h > -1.6) mix(shallow, mid, -h / 1.6, o); else mix(mid, deep, clamp((-h - 1.6) / 4, 0, 1), o);
      // depth lines parallel to the shore
      const q = Math.abs(((-h * 0.9) % 1) - 0.5);
      if (h < -0.5 && h > -5 && q < 0.09) sh = 1.16;
    } else {
      let r = 1;
      while (r < RAMP.length - 1 && h > RAMP[r][0]) r++;
      mix(RAMP[r - 1][1], RAMP[r][1], clamp((h - RAMP[r - 1][0]) / (RAMP[r][0] - RAMP[r - 1][0]), 0, 1), o);
      const L = H[i > 1 ? k - 2 : k], R = H[i < S - 2 ? k + 2 : k], U = H[j > 1 ? k - S * 2 : k], D = H[j < S - 2 ? k + S * 2 : k];
      const nx = (L - R) * K * 0.25, nz = (U - D) * K * 0.25; // slope, light from the north west
      sh = clamp(1 + (-nx * 0.62 - nz * 0.72) * 0.95, 0.5, 1.42);
      const step = 4, a = Math.floor(h / step);
      if (h > 3 && (a !== Math.floor(R / step) || a !== Math.floor(D / step))) sh *= 0.84;
      if (h < 0.34) { sh = 1.22; }
    }
    d[k * 4] = o[0] * sh; d[k * 4 + 1] = o[1] * sh; d[k * 4 + 2] = o[2] * sh; d[k * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // vegetation as soft speckle
  g.fillStyle = 'rgba(38,52,30,.34)';
  for (const v of map.veg) {
    if (v.k === 'rockS' || v.k === 'rockL') continue;
    const r = (v.k === 'banyan' ? 3.6 : v.k === 'bush' || v.k === 'betel' ? 0.9 : 1.9) * v.s * K;
    g.beginPath(); g.arc(px(v.x), px(v.z), Math.min(r, 11), 0, 7); g.fill();
  }
  // roads: dark casing, pale surface
  g.lineJoin = g.lineCap = 'round';
  for (const pass of [0, 1]) {
    g.strokeStyle = pass ? '#cdb88c' : 'rgba(26,22,14,.55)';
    g.lineWidth = (ROAD_W * 2 + (pass ? -1.4 : 1)) * K;
    for (const l of ROADS) {
      g.beginPath();
      l.forEach(([x, z], i) => (i ? g.lineTo(px(x), px(z)) : g.moveTo(px(x), px(z))));
      g.stroke();
    }
  }
  // buildings: everything solid with a real footprint, lowest first so roofs end on top
  const parts = map.parts.filter((p) => p.hx * p.hz > 0.22 && p.hy > 0.1 && (p.solid !== false || p.t === 'prism')).sort((a, b) => a.y + a.hy - b.y - b.hy);
  for (const pass of [0, 1]) for (const p of parts) {
    const w = p.hx * K, h = p.hz * K;
    g.save();
    g.translate(px(p.x), px(p.z));
    g.rotate(-p.rot);
    if (pass === 0) g.fillStyle = 'rgba(18,14,9,.6)';
    else g.fillStyle = p.t === 'prism' ? '#b9724a' : /hull|metal|tin/.test(p.mat) ? '#a9a59a' : /concrete|plaster|tile/.test(p.mat) ? '#e6dcc6' : /brick/.test(p.mat) ? '#c08a66' : '#cfc0a0';
    const e = pass ? 0 : 1.6;
    if (p.t === 'cyl' || p.t === 'cone') { g.beginPath(); g.ellipse(0, 0, w + e, h + e, 0, 0, 7); g.fill(); }
    else g.fillRect(-w - e, -h - e, (w + e) * 2, (h + e) * 2);
    if (pass && p.t === 'prism') { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(-w, 0, w * 2, h); }
    g.restore();
  }
  return (island = c);
}

// ================================================================ the city
const CITY = MAP_NAME === 'city';
/** Half size of the map in metres, and pixels per metre of its stored picture. */
const HX = CITY ? MAP_HX : MAP_HALF, HZ = CITY ? MAP_HZ : MAP_HALF, KP = CITY ? 1.75 : K;
const INK = { out: '#211f1a', land: '#4a463b', green: '#556a3f', park: '#4c6339', water: '#2b5661', bank: '#41747e', cas: '#26231d', r0: '#dcca9f', r2: '#bcac88', r3: '#94886f', r4: '#7a705d', walk: '#a07f5f', bld: '#877c6b', pub: '#a97d5b', holy: '#c3b78c', land1: '#ead39b', shade: 'rgba(16,13,8,.55)', metro: '#58a6e6' };
interface Paths { park: Path2D; green: Path2D; water: Path2D; road: Path2D[][]; w: number[]; bld: Path2D[]; all: Path2D; trees: Path2D; metro: Path2D; plat: Path2D }
let cityPaths: Paths | null = null;
function cityPath(map: GameMap): Paths {
  if (cityPaths) return cityPaths;
  const P = getPlan(), line = (o: Path2D, p: Pt[], close = false) => { for (let i = 0; i < p.length; i++) if (i) o.lineTo(p[i][0], p[i][1]); else o.moveTo(p[i][0], p[i][1]); if (close) o.closePath(); };
  const q: Paths = { park: new Path2D(), green: new Path2D(), water: new Path2D(), road: [0, 1, 2, 3, 4, 5].map(() => []), w: [], bld: [0, 1, 2, 3].map(() => new Path2D()), all: new Path2D(), trees: new Path2D(), metro: new Path2D(), plat: new Path2D() };
  for (const g of P.green) line(/Ramna Park|Suhrawardy|Osmani/.test(g.n) ? q.park : q.green, g.p, true);
  for (const w of P.water) line(q.water, w.p, true);
  for (const r of P.roads) { const w = Math.round(r.w), l = q.road[r.c]; line((l[w] ??= new Path2D()), r.p); }
  const lm = new Set(P.landmarks.map((l) => l.id));
  for (const b of P.buildings) {
    const c = Math.cos(b.rot), s = Math.sin(b.rot), k = b.kind === 5 ? 2 : lm.has(b.id) ? 3 : b.kind === 3 || b.kind === 4 ? 1 : 0;
    for (const o of [q.bld[k], q.all]) { [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i, j], n) => { const u = b.hx * i, v = b.hz * j, x = b.x + u * c + v * s, z = b.z - u * s + v * c; if (n) o.lineTo(x, z); else o.moveTo(x, z); }); o.closePath(); }
  }
  const R: Record<string, number> = { rain: 4.6, banyan: 5, krishna: 3.4, mahogany: 3, mango: 3, debdaru: 1.3, palm: 1.8 };
  for (const v of map.veg) { const r = (R[v.k] ?? 0) * v.s; if (r) { q.trees.moveTo(v.x + r, v.z); q.trees.arc(v.x, v.z, r, 0, 7); } }
  for (let i = 0; i < AXIS.length; i += 2) if (i) q.metro.lineTo(AXIS[i], AXIS[i + 1]); else q.metro.moveTo(AXIS[0], AXIS[1]);
  for (const s of STATIONS) { const a = metroAt(s.s), u = PLAT_HALF, v = s.w; [[-u, -v], [u, -v], [u, v], [-u, v]].forEach(([e, f], n) => { const x = a.x + a.tx * e - a.tz * f, z = a.z + a.tz * e + a.tx * f; if (n) q.plat.lineTo(x, z); else q.plat.moveTo(x, z); }); q.plat.closePath(); }
  return (cityPaths = q);
}
/** Street map in world metres: the caller has set the transform. k = pixels per metre. */
function paintCity(g: CanvasRenderingContext2D, map: GameMap, k: number) {
  const P = cityPath(map), px1 = 1 / k, wide = (w: number, min: number) => Math.max(w, min * px1);
  g.fillStyle = INK.land; g.fillRect(-HX, -HZ, HX * 2, HZ * 2);
  g.save(); g.beginPath(); g.rect(-HX, -HZ, HX * 2, HZ * 2); g.clip(); g.lineJoin = g.lineCap = 'round';
  g.fillStyle = INK.green; g.fill(P.green); g.fillStyle = INK.park; g.fill(P.park);
  g.fillStyle = 'rgba(33,48,24,.42)'; g.fill(P.trees);
  g.fillStyle = INK.water; g.fill(P.water); g.strokeStyle = INK.bank; g.lineWidth = wide(0.8, 1); g.stroke(P.water);
  const each = (c: number, add: number, min: number, col: string) => { g.strokeStyle = col; P.road[c].forEach((p, w) => { g.lineWidth = wide(w + add, min); g.stroke(p); }); };
  each(5, -1, 0.9, INK.walk); each(4, 0, 1, INK.r4);
  for (const c of [3, 2, 1, 0]) each(c, c > 1 ? 1.6 : 3, 2.6, INK.cas);
  each(3, 0, 1.2, INK.r3); each(2, 0, 1.7, INK.r2); each(1, 0.6, 2, INK.r0); each(0, 0.6, 2.4, INK.r0);
  g.save(); g.translate(0.9, 1.3); g.fillStyle = INK.shade; g.fill(P.all); g.restore();
  [INK.bld, INK.pub, INK.holy, INK.land1].forEach((c, i) => { g.fillStyle = c; g.fill(P.bld[i]); });
  if (k > 1.2) { g.strokeStyle = 'rgba(24,20,14,.5)'; g.lineWidth = px1; g.stroke(P.all); }
  g.strokeStyle = INK.cas; g.lineWidth = wide(7.4, 4); g.stroke(P.metro); g.strokeStyle = INK.metro; g.lineWidth = wide(4.6, 2.4); g.stroke(P.metro);
  g.fillStyle = '#cfe6f8'; g.fill(P.plat); g.strokeStyle = INK.cas; g.lineWidth = wide(1.2, 1); g.stroke(P.plat);
  g.restore();
}
/** The blue sign of a metro station, s pixels wide. */
function metroSign(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  g.fillStyle = INK.cas; g.beginPath(); g.roundRect(x - s * 0.58, y - s * 0.58, s * 1.16, s * 1.16, s * 0.28); g.fill();
  g.fillStyle = '#1f6fb8'; g.beginPath(); g.roundRect(x - s * 0.5, y - s * 0.5, s, s, s * 0.22); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = s * 0.13; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - s * 0.25, y + s * 0.24); g.lineTo(x - s * 0.25, y - s * 0.22); g.lineTo(x, y + s * 0.08); g.lineTo(x + s * 0.25, y - s * 0.22); g.lineTo(x + s * 0.25, y + s * 0.24); g.stroke();
}
let city: HTMLCanvasElement | null = null;
function cityImage(map: GameMap): HTMLCanvasElement {
  if (city) return city;
  const c = document.createElement('canvas'); c.width = Math.round(HX * 2 * KP); c.height = Math.round(HZ * 2 * KP);
  const g = c.getContext('2d', { alpha: false })!; g.setTransform(KP, 0, 0, KP, HX * KP, HZ * KP); paintCity(g, map, KP); g.setTransform(1, 0, 0, 1, 0, 0);
  for (const s of STATIONS) { const a = metroAt(s.s); metroSign(g, (a.x + HX) * KP, (a.z + HZ) * KP, 13 * KP); }
  return (city = c);
}
const picture = (map: GameMap) => (CITY ? cityImage(map) : islandImage(map));

/** Places beside the landing zones: x, z, Bangla, English, zoom from which the name may show. */
const PLACES: [number, number, string, string, number][] = [
  [-223, -168, 'রমনা লেক', 'Ramna Lake', 1.5], [-501, -217, 'জাতীয় জাদুঘর', 'National Museum', 1.3], [-340, -56, 'স্বাধীনতা জাদুঘর', 'Independence Museum', 1.3], [-519, 150, 'জগন্নাথ হল', 'Jagannath Hall', 1.3], [-264, 204, 'দোয়েল চত্বর', 'Doyel Chattar', 1.3],
  [-590, 268, 'বুয়েট', 'BUET', 1], [-345, 322, 'ঢাকা মেডিকেল', 'Dhaka Medical', 1], [-404, 122, 'বাংলা একাডেমি', 'Bangla Academy', 1.5], [-114, 128, 'জাতীয় ঈদগাহ', 'National Eidgah', 1.6], [-66, 118, 'কদম ফোয়ারা', 'Kadam Fountain', 2.2], [0, 141, 'জাতীয় প্রেস ক্লাব', 'Press Club', 1.6],
  [154, 218, 'জিরো পয়েন্ট', 'Zero Point', 1.3], [182, 168, 'জিপিও', 'GPO', 1.8], [-108, -58, 'মৎস্য ভবন', 'Matsya Bhaban', 1.3], [-40, -80, 'শিল্পকলা একাডেমি', 'Shilpakala Academy', 1.6], [-131, -195, 'কাকরাইল মসজিদ', 'Kakrail Mosque', 1.6], [395, 350, 'বঙ্গভবন', 'Bangabhaban', 1],
  [364, 278, 'রাজউক', 'RAJUK', 1.6], [668, 286, 'বাংলাদেশ ব্যাংক', 'Bangladesh Bank', 1.5], [460, -290, 'রাজারবাগ', 'Rajarbagh', 1], [575, 92, 'নটর ডেম কলেজ', 'Notre Dame College', 1.4], [70, 290, 'ওসমানী উদ্যান', 'Osmani Udyan', 1.2], [-295, 61, 'রমনা কালী মন্দির', 'Ramna Kali Mandir', 1.6],
  [-365, -211, 'শিশু পার্ক', 'Shishu Park', 1.3], [-492, -134, 'চারুকলা', 'Fine Arts', 1.5], [-481, -52, 'কেন্দ্রীয় গ্রন্থাগার', 'Central Library', 1.8], [-494, -96, 'কেন্দ্রীয় মসজিদ', 'Central Mosque', 2.2], [-279, 154, 'তিন নেতার মাজার', 'Three Leaders', 1.9], [-655, 143, 'সলিমুল্লাহ মুসলিম হল', 'Salimullah Hall', 1.4],
  [-205, 306, 'শহীদুল্লাহ্ হল', 'Shahidullah Hall', 1.7], [-134, 290, 'ফজলুল হক হল', 'Fazlul Huq Hall', 1.7], [-583, -192, 'জসীমউদ্‌দীন হল', 'Jasimuddin Hall', 1.8], [-496, -262, 'মেডিকেল বিশ্ববিদ্যালয়', 'Medical University', 1.6], [-389, -274, 'ঢাকা ক্লাব', 'Dhaka Club', 2], [-418, -300, 'বারডেম', 'BIRDEM', 2],
  [-640, -265, 'কাঁটাবন', 'Katabon', 1.2], [443, 147, 'সিটি সেন্টার', 'City Centre', 1.8], [190, -330, 'শান্তিনগর', 'Shantinagar', 1], [309, -150, 'নয়াপল্টন', 'Naya Paltan', 1], [0, -112, 'সেগুনবাগিচা', 'Segunbagicha', 1.2], [560, 150, 'আরামবাগ', 'Arambagh', 1.3], [440, 238, 'দিলকুশা', 'Dilkusha', 1.3], [144, 329, 'গোলাপ শাহ মসজিদ', 'Golap Shah Mosque', 1.8],
];
/** Streets that carry a name on the map, as written in the plan, with the Bangla spelling. */
const STREETS: Record<string, string> = {
  'Kazi Nazrul Islam Avenue': 'কাজী নজরুল ইসলাম এভিনিউ', 'Sayed Nazrul Islam Sharani': 'সৈয়দ নজরুল ইসলাম সরণি', 'Maolana Bhasani Road': 'মওলানা ভাসানী রোড', 'DIT Avenue': 'ডিআইটি এভিনিউ', 'Zahir Raihan Road': 'জহির রায়হান রোড', 'Inner Circular Road': 'ইনার সার্কুলার রোড', 'Outer Circular Road': 'আউটার সার্কুলার রোড',
  'Kakrail Road': 'কাকরাইল রোড', 'Naya Paltan Road': 'নয়াপল্টন রোড', 'Dilkusha Road': 'দিলকুশা রোড', 'Shantinagar Road': 'শান্তিনগর রোড', 'Abdul Gani Road': 'আব্দুল গণি রোড', 'Shahid Minar Road': 'শহীদ মিনার রোড', 'Nilkhet Road': 'নীলক্ষেত রোড', 'Fakirapool Road': 'ফকিরাপুল রোড', 'Box Culvert Road': 'বক্স কালভার্ট রোড',
  'Shahbag Road': 'শাহবাগ রোড', 'Topkhana Road': 'তোপখানা রোড', 'College Road': 'কলেজ রোড', 'Fuller Road': 'ফুলার রোড', 'Segunbagicha Road': 'সেগুনবাগিচা রোড', 'Hare Road': 'হেয়ার রোড', 'Toynbee Road': 'টয়েনবি রোড', 'Motijheel Road': 'মতিঝিল রোড', 'Kataban Road': 'কাঁটাবন রোড', 'Highcourt Street': 'হাইকোর্ট স্ট্রিট',
  'Circuit House Road': 'সার্কিট হাউস রোড', 'Baitul Mokarram Road': 'বায়তুল মোকাররম রোড', 'Purana Paltan Line': 'পুরানা পল্টন লাইন', 'North South Road': 'নর্থ সাউথ রোড', 'Phoenix Road': 'ফিনিক্স রোড',
};
/** Pieces of one street joined end to end; l = metres from the start for every point. */
let chains: { en: string; p: Pt[]; l: number[] }[] | null = null;
function streetChains() {
  if (chains) return chains;
  chains = []; const by = new Map<string, { a: number; b: number; p: Pt[] }[]>();
  for (const r of getPlan().roads) if (r.c < 4 && STREETS[r.name]) { const l = by.get(r.name) ?? []; l.push({ a: r.a, b: r.b, p: r.p }); by.set(r.name, l); }
  for (const [en, rest] of by) while (rest.length) {
    let { a, b, p } = rest.pop()!; p = p.slice();
    for (let go = true; go;) { go = false; for (let i = 0; i < rest.length; i++) { const r = rest[i], rp = r.p.slice();
      if (r.a === b) { p = p.concat(rp.slice(1)); b = r.b; } else if (r.b === b) { p = p.concat(rp.reverse().slice(1)); b = r.a; } else if (r.b === a) { p = rp.concat(p.slice(1)); a = r.a; } else if (r.a === a) { p = rp.reverse().concat(p.slice(1)); a = r.b; } else continue;
      rest.splice(i, 1); go = true; break; } }
    const l = [0]; for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    if (l[l.length - 1] > 30) chains.push({ en, p, l });
  }
  return chains.sort((a, b) => b.l[b.l.length - 1] - a.l[a.l.length - 1]);
}
const along = (c: { p: Pt[]; l: number[] }, d: number): Pt => { let i = 1; while (i < c.l.length - 1 && c.l[i] < d) i++; const f = clamp((d - c.l[i - 1]) / (c.l[i] - c.l[i - 1] || 1), 0, 1); return [c.p[i - 1][0] + (c.p[i][0] - c.p[i - 1][0]) * f, c.p[i - 1][1] + (c.p[i][1] - c.p[i - 1][1]) * f]; };
/** Names on the big map that do not hide each other. at() gives pixels; u is one interface unit in pixels, zoom 1 = the whole map. */
function cityNames(g: CanvasRenderingContext2D, w: number, h: number, k: number, u: number, zoom: number, X: (x: number) => number, Z: (z: number) => number, taken: number[][]) {
  const bn = isBn(), font = (s: number, b = 600) => { g.font = bn ? `${b} ${s * u}px "Deadline Bangla"` : `${b} ${s * 0.92 * u}px "Saira Variable"`; };
  const hits = (a: number[]) => taken.some((b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const s of STATIONS) {
    const a = metroAt(s.s), x = X(a.x), y = Z(a.z), z = (zoom > 1.6 ? 12 : 9) * u; metroSign(g, x, y, z); taken.push([x - z * 0.6, y - z * 0.6, x + z * 0.6, y + z * 0.6]);
    if (zoom < 1.6) continue;
    font(9.5, 700); const t = bn ? s.bn : s.en, m = g.measureText(t).width / 2, yy = y + z * 1.15, box = [x - m, yy - 6 * u, x + m, yy + 6 * u]; if (hits(box)) continue; taken.push(box);
    g.lineWidth = 3 * u; g.strokeStyle = 'rgba(14,20,28,.9)'; g.strokeText(t, x, yy); g.fillStyle = '#a9d6ff'; g.fillText(t, x, yy);
  }
  font(9.5);
  for (const [px0, pz, tb, te, from] of PLACES) {
    if (zoom < from) continue; const x = X(px0), y = Z(pz); if (x < -40 * u || y < -20 * u || x > w + 40 * u || y > h + 20 * u) continue;
    const t = bn ? tb : te, m = g.measureText(t).width / 2 + 2 * u, box = [x - m, y - 6.5 * u, x + m, y + 6.5 * u]; if (hits(box)) continue; taken.push(box);
    g.lineWidth = 2.6 * u; g.strokeStyle = 'rgba(15,13,9,.82)'; g.strokeText(t, x, y); g.fillStyle = '#efe4cb'; g.fillText(t, x, y);
  }
  if (zoom < 1.7) return;
  font(8.5); const put: [string, number, number][] = [];
  for (const c of streetChains()) {
    const t = bn ? STREETS[c.en] : c.en, tw = g.measureText(t).width, m = tw / k + 6, L = c.l[c.l.length - 1];
    for (let d = Math.max(0, L / 2 - m / 2), n = 0; n < 24; n++) { // try the middle first, then to both sides
      const s = d + (n & 1 ? 1 : -1) * ((n + 1) >> 1) * (L / 26); if (s < 0 || s + m > L) continue;
      const a = along(c, s), b = along(c, s + m), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < m * 0.985) continue;
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, x = X(mx), y = Z(mz); if (x < 0 || y < 0 || x > w || y > h) continue;
      if (put.some((q) => q[0] === c.en && Math.hypot(q[1] - x, q[2] - y) < 330 * u)) continue;
      let r = Math.atan2(b[1] - a[1], b[0] - a[0]); if (r > Math.PI / 2) r -= Math.PI; else if (r < -Math.PI / 2) r += Math.PI;
      const ex = Math.abs(Math.cos(r)) * tw / 2 + 5 * u, ey = Math.abs(Math.sin(r)) * tw / 2 + 5 * u, box = [x - ex, y - ey, x + ex, y + ey]; if (box[0] < 0 || box[1] < 0 || box[2] > w || box[3] > h || hits(box)) continue;
      taken.push(box); put.push([c.en, x, y]);
      g.save(); g.translate(x, y); g.rotate(r); g.lineWidth = 2.6 * u; g.strokeStyle = '#e4d4ac'; g.strokeText(t, 0, 0); g.fillStyle = '#2b251a'; g.fillText(t, 0, 0); g.restore(); break;
    }
  }
}

const C = { me: '#1787ff', time: '#39ff88', ink: '#f6efe1', saf: '#ff9417', red: '#ff4433', gold: '#ffc83d', dark: 'rgba(10,9,7,.85)' };
export const MARK = { on: false, x: 0, z: 0 };
let P: { crown: Path2D; crate: Path2D; pin: Path2D; clock: Path2D; booth: Path2D } | null = null;
const paths = () => (P ??= { crown: glyphPath('crown'), crate: glyphPath('crate'), pin: glyphPath('pin'), clock: glyphPath('shop'), booth: glyphPath('med') });

function badge(g: CanvasRenderingContext2D, p: Path2D, x: number, y: number, s: number, col: string, up = 0) {
  g.save();
  g.translate(x - s / 2, y - s / 2 - up);
  g.scale(s / 24, s / 24);
  g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = C.dark; g.stroke(p);
  g.fillStyle = col; g.fill(p, 'evenodd');
  g.restore();
}
/** A time booth: clock with a plus on a dark disc. The sign is drawn with lines, so it cannot go through badge(). */
function boothSign(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  g.fillStyle = 'rgba(8,20,13,.88)'; g.beginPath(); g.arc(x, y, s * 0.66, 0, 7); g.fill();
  g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 24, s / 24); g.lineWidth = 2.9; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = C.time; g.stroke(paths().booth); g.restore();
}
/** The booth to run to: a large sign that sends out rings. */
function boothCall(g: CanvasRenderingContext2D, x: number, y: number, s: number, u: number) {
  const t = (performance.now() / 1100) % 1;
  g.lineWidth = 1.8 * u; g.strokeStyle = C.time;
  for (const k of [t, (t + 0.5) % 1]) { g.globalAlpha = 1 - k; g.beginPath(); g.arc(x, y, s * (0.66 + k * 0.85), 0, 7); g.stroke(); }
  g.globalAlpha = 1; boothSign(g, x, y, s * (1 + 0.09 * Math.sin(t * 12.566))); g.lineWidth = 1.2 * u; g.beginPath(); g.arc(x, y, s * 0.7, 0, 7); g.stroke();
}
export function arrow(g: CanvasRenderingContext2D, x: number, y: number, yaw: number, s: number, col: string) {
  g.save();
  g.translate(x, y); g.rotate(-yaw);
  g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.72, s * 0.8); g.lineTo(0, s * 0.42); g.lineTo(-s * 0.72, s * 0.8); g.closePath();
  g.lineWidth = s * 0.42; g.lineJoin = 'round'; g.strokeStyle = C.dark; g.stroke();
  g.fillStyle = col; g.fill();
  g.restore();
}
/** Myself: a blue disc with a white rim and the arrow in it, like the place marker of every map app. Nothing else on the maps is blue and round. */
function self(g: CanvasRenderingContext2D, x: number, y: number, yaw: number, r: number, u: number) {
  g.beginPath(); g.arc(x, y, r + 1.4 * u, 0, 7); g.fillStyle = C.dark; g.fill();
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(x, y, r * 0.82, 0, 7); g.fillStyle = C.me; g.fill();
  g.save(); g.translate(x, y); g.rotate(-yaw); const s = r * 0.62; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.74, s * 0.78); g.lineTo(0, s * 0.4); g.lineTo(-s * 0.74, s * 0.78); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.restore();
}
/** Markers shared by both maps. `at` turns world x,z into canvas pixels; `lim`, `limY` clamp far goals to the frame. */
function marks(g: CanvasRenderingContext2D, s: HudState, u: number, m: number, at: (w: number, axis: 0 | 1) => number, lim: number, limY = lim) {
  const p = paths();
  const edge = (v: number) => (lim ? clamp(v, 7 * u, lim - 7 * u) : v), edgeY = (v: number) => (limY ? clamp(v, 7 * u, limY - 7 * u) : v);
  if (s.rift) {
    const x = at(s.rift.x, 0), y = at(s.rift.z, 1), r = RIFT_RADIUS * m;
    g.beginPath(); g.arc(x, y, r, 0, 7);
    if (s.rift.active) { g.fillStyle = 'rgba(57,255,136,.24)'; g.fill(); }
    g.lineWidth = 1.6 * u; g.strokeStyle = C.time;
    if (!s.rift.active) g.setLineDash([3 * u, 2.4 * u]);
    g.stroke(); g.setLineDash([]);
    badge(g, p.clock, edge(x), edgeY(y), 10 * u, C.time);
  }
  let call: { x: number; z: number } | null = null;
  for (const b of s.blips) {
    const x = b.compass ? edge(at(b.x, 0)) : at(b.x, 0), y = b.compass ? edgeY(at(b.z, 1)) : at(b.z, 1);
    if (b.kind === 'enemy') {
      g.globalAlpha = b.fade ?? 1;
      if (b.yaw !== undefined) arrow(g, x, y, b.yaw, (b.compass ? 6 : 4.2) * u, C.red); // friends of a room look for each other over a kilometre
      else { g.beginPath(); g.arc(x, y, 2.7 * u, 0, 7); g.fillStyle = C.red; g.lineWidth = 1.4 * u; g.strokeStyle = C.dark; g.stroke(); g.fill(); }
    } else if (b.kind === 'shot') {
      const f = b.fade ?? 1;
      g.globalAlpha = f;
      g.beginPath(); g.arc(x, y, (2.2 + (1 - f) * 5) * u, 0, 7); g.lineWidth = 1.5 * u; g.strokeStyle = C.red; g.stroke();
      g.beginPath(); g.arc(x, y, 1.3 * u, 0, 7); g.fillStyle = C.red; g.fill();
    } else if (b.kind === 'king') badge(g, p.crown, edge(x), edgeY(y), 11 * u, C.gold);
    else if (b.kind === 'crate') badge(g, p.crate, edge(x), edgeY(y), 11 * u, C.saf);
    else if (b.kind === 'booth') { if (b.fade) call = b; else boothSign(g, x, y, 10 * u); }
    g.globalAlpha = 1;
  }
  if (call) { const e = 11 * u, x = at(call.x, 0), y = at(call.z, 1); boothCall(g, lim ? clamp(x, e, lim - e) : x, limY ? clamp(y, e, limY - e) : y, 13 * u, u); } // above the rest: his life hangs on it
  if (MARK.on) badge(g, p.pin, edge(at(MARK.x, 0)), edgeY(at(MARK.z, 1)), 13 * u, C.ink, lim ? 0 : 6 * u);
}

/** North-up minimap. */
export class Mini {
  readonly cv = el<HTMLCanvasElement>('canvas');
  private g = this.cv.getContext('2d')!;
  private n = 0;
  private acc = 1;
  static R = 70; // metres from centre to edge
  constructor(private map: GameMap, private size: number) { this.resize(); }
  resize() {
    this.n = Math.round(this.size * view.u * Math.min(2, devicePixelRatio || 1));
    this.cv.width = this.cv.height = this.n;
    this.acc = 1;
  }
  draw(s: HudState, dt: number) {
    if ((this.acc += dt) < 0.033) return;
    this.acc = 0;
    const g = this.g, n = this.n, R = Mini.R, m = n / (R * 2), u = n / this.size, x = s.x, z = s.z;
    g.fillStyle = CITY ? INK.out : '#0d1d23'; g.fillRect(0, 0, n, n);
    g.drawImage(picture(this.map), (x - R + HX) * KP, (z - R + HZ) * KP, R * 2 * KP, R * 2 * KP, 0, 0, n, n);
    // sight cone
    const half = Math.min(0.8, s.fov * 0.95), c = n / 2;
    g.beginPath(); g.moveTo(c, c); g.arc(c, c, 34 * u, -Math.PI / 2 - s.yaw - half, -Math.PI / 2 - s.yaw + half); g.closePath();
    g.fillStyle = 'rgba(120,190,255,.3)'; g.fill();
    const booths = this.map.city?.booths;
    if (booths) for (const b of booths) { // the one to run to comes as a blip
      const dx = b.x - x, dz = b.z - z; if (Math.abs(dx) > R || Math.abs(dz) > R) continue;
      g.globalAlpha = 0.92; boothSign(g, dx * m + c, dz * m + c, 7.2 * u); g.globalAlpha = 1;
    }
    marks(g, s, u, m, (w, a) => (w - (a ? z : x)) * m + c, n);
    self(g, c, c, s.yaw, 6.4 * u, u);
  }
}

/** The whole map with names. mode 'pick' chooses a drop area, 'live' shows blips and takes a marker. Two fingers or the wheel zoom, one finger or the mouse drags. */
export class BigMap {
  readonly e = el('div.bm');
  private base = el<HTMLCanvasElement>('canvas.bm-b');
  private top = el<HTMLCanvasElement>('canvas.bm-t');
  private lab: { e: HTMLElement; b: HTMLElement; n: Txt; a: Area }[] = [];
  private acc = 1; private sel: string | null = null;
  // view: zoom 1 shows everything; (cx, cz) is the world point in the middle
  private zoom = 1; private cx = 0; private cz = 0; private w = 0; private h = 0; private pad = 0; private late = 0; private follow = false; private born = 0;
  constructor(private map: GameMap, private mode: 'pick' | 'live', onPick?: (id: string) => void) {
    const e = this.e, live = mode === 'live';
    e.classList.add('bm-' + mode);
    e.append(this.base);
    if (live) e.append(this.top);
    for (const a of AREAS) {
      const n = el('b'), l = el('span.bm-a', el('i'), n);
      l.dataset.id = a.id;
      e.append(l);
      this.lab.push({ e: l, b: n, n: new Txt(n), a });
    }
    const names = () => { for (const l of this.lab) l.n.set(isBn() ? l.a.bn : l.a.en); if (this.w) this.paint(); };
    names(); onLang(names); void document.fonts?.ready.then(() => { if (this.w) this.paint(); });
    if (CITY) {
      const u = (v: number) => `calc(var(--u)*${v})`, s = e.style; s.background = INK.out; s.aspectRatio = 'auto';
      if (!live) { s.width = `calc(100% + ${u(112)})`; s.height = 'auto'; s.aspectRatio = '318 / 190'; s.marginLeft = u(-112); }
      const c = el('span', 'Map data \u00a9 OpenStreetMap contributors'); // needed by the licence of the data
      c.style.cssText = `position:absolute;left:${u(5)};bottom:${u(3)};font:500 ${u(live ? 8 : 7)}/1.2 'Saira Variable',sans-serif;color:rgba(246,239,225,.78);text-shadow:0 0 2px #000,0 0 3px #000;pointer-events:none;z-index:2`; e.append(c);
      if (live) for (const [i, t] of ['+', '\u2212'].entries()) {
        const b = el('button', t); b.style.cssText = `position:absolute;z-index:3;right:${u(6)};top:${u(i ? 42 : 6)};width:${u(33)};height:${u(33)};display:grid;place-items:center;font:700 ${u(20)}/1 'Saira Variable',sans-serif;background:rgba(13,12,10,.72);color:#f6efe1;box-shadow:inset 0 0 0 1px rgba(246,239,225,.3)`;
        tap(b, () => this.zoomAt(i ? 1 / 1.7 : 1.7, this.w / 2, this.h / 2)); e.append(b);
        if (i) { const c = el('button.bm-me', glyph('nav')); tap(c, () => { this.zoom = Math.max(this.zoom, 2.6); this.follow = true; this.born = performance.now(); this.acc = 1; }); e.append(c); } // back to where I am
      }
    }
    // gestures
    const on = new Map<number, { x: number; y: number }>(); let moved = false, sx = 0, sy = 0;
    const at = (ev: MouseEvent) => { const r = stageRect(e), p = toStage(ev.clientX, ev.clientY); return { x: ((p.x - r.x) / r.w) * this.w, y: ((p.y - r.y) / r.h) * this.h }; };
    e.addEventListener('pointerdown', (ev) => { if (ev.button || (ev.target as Element).closest('button')) return; if (!on.size) { moved = false; } else moved = true; const p = at(ev); sx = p.x; sy = p.y; on.set(ev.pointerId, p); try { e.setPointerCapture(ev.pointerId); } catch { /* synthetic event */ } });
    e.addEventListener('pointermove', (ev) => {
      const o = on.get(ev.pointerId); if (!o) return; const p = at(ev);
      if (on.size === 1) { if (!moved && Math.hypot(p.x - sx, p.y - sy) < 9 * (this.w / e.offsetWidth)) return; moved = true; this.pan(p.x - o.x, p.y - o.y); }
      else { let q = o; for (const [id, v] of on) if (id !== ev.pointerId) { q = v; break; } const d0 = Math.hypot(o.x - q.x, o.y - q.y), d1 = Math.hypot(p.x - q.x, p.y - q.y); this.pan((p.x - o.x) / 2, (p.y - o.y) / 2); if (d0 > 8 && d1 > 8) this.zoomAt(d1 / d0, (p.x + q.x) / 2, (p.y + q.y) / 2); }
      o.x = p.x; o.y = p.y;
    });
    const up = (ev: PointerEvent) => { on.delete(ev.pointerId); };
    e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); e.addEventListener('lostpointercapture', up);
    e.addEventListener('wheel', (ev) => { ev.preventDefault(); ev.stopPropagation(); const p = at(ev); this.zoomAt(Math.exp(-clamp(ev.deltaY * (ev.deltaMode ? 30 : 1), -240, 240) * 0.0022), p.x, p.y); }, { passive: false });
    tap(e, (ev) => {
      if (moved) return;
      const p = at(ev), m = this.m, x = this.cx + (p.x - this.w / 2) / m, z = this.cz + (p.y - this.my) / m;
      if (mode === 'pick') {
        let best = AREAS[0], bd = Infinity;
        for (const a of AREAS) { const d = Math.hypot(a.x - x, a.z - z); if (d < bd) { bd = d; best = a; } }
        onPick?.(best.id);
      } else if (MARK.on && Math.hypot(MARK.x - x, MARK.z - z) < 16 / this.zoom) MARK.on = false;
      else { MARK.on = true; MARK.x = clamp(x, -HX, HX); MARK.z = clamp(z, -HZ, HZ); }
      this.acc = 1;
    }, { get quiet() { return moved; } });
  }
  /** Pixels per metre and the pixel row of the middle. */
  private get m() { return Math.min(this.w / (HX * 2), (this.h - this.pad) / (HZ * 2)) * this.zoom; }
  private get my() { return (this.h - this.pad) / 2; }
  private hold() {
    const m = this.m, ex = Math.max(0, HX - this.w / 2 / m), ez = Math.max(0, HZ - this.my / m);
    this.cx = clamp(this.cx, -ex, ex); this.cz = clamp(this.cz, -ez, ez);
  }
  private pan(dx: number, dy: number) { if (this.zoom <= 1) return; const m = this.m; this.cx -= dx / m; this.cz -= dy / m; this.moving(); }
  private zoomAt(f: number, x: number, y: number) {
    const m0 = this.m, z = clamp(this.zoom * f, 1, CITY ? 7 : 4); if (z === this.zoom) return;
    this.zoom = z; const m1 = this.m, k = 1 / m0 - 1 / m1; this.cx += (x - this.w / 2) * k; this.cz += (y - this.my) * k; this.moving();
  }
  /** While the view moves the stored picture is good enough; the sharp drawing follows when it rests. */
  private moving() { this.hold(); this.paint(true); this.acc = 1; clearTimeout(this.late); this.late = window.setTimeout(() => this.paint(), 130); }
  private paint(fast = false) {
    const { w, h, map, zoom } = this, m = this.m, g = this.base.getContext('2d')!; if (!w) return;
    const X = (x: number) => (x - this.cx) * m + w / 2, Z = (z: number) => (z - this.cz) * m + this.my, u = (w / this.e.offsetWidth) * view.u || 1;
    g.fillStyle = CITY ? INK.out : '#0d1d23'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high';
    if (CITY && !map.veg.length) { /* the city has not arrived yet: only the names */ }
    else if (CITY && !fast && m > KP * 0.95) { g.save(); g.setTransform(m, 0, 0, m, X(0), Z(0)); paintCity(g, map, m); g.restore(); }
    else g.drawImage(picture(map), X(-HX), Z(-HZ), HX * 2 * m, HZ * 2 * m);
    // landing zones are page elements: place them, and in the city hide the names that would lie on each other
    const taken: number[][] = [], pick = this.mode === 'pick', lab = CITY ? this.lab.slice().sort((a, b) => +(b.a.id === this.sel) - +(a.a.id === this.sel) || RANK.indexOf(a.a.id) - RANK.indexOf(b.a.id)) : this.lab;
    for (const l of lab) {
      const x = X(l.a.x), y = Z(l.a.z), s = l.e.style; s.left = (x / w) * 100 + '%'; s.top = (y / h) * 100 + '%'; const off = x < 0 || y < 0 || x > w || y > h; s.visibility = off ? 'hidden' : '';
      if (!CITY || off) continue;
      const px1 = w / this.e.offsetWidth, k = l.b.offsetWidth / 2 * px1 + 1.5 * u, dy = pick ? (l.a.id === this.sel ? 15 : 11) * u : 0, dx = clamp(x, k + 2 * u, w - k - 2 * u) - x, box = [x + dx - k, y + dy - 6 * u, x + dx + k, y + dy + 6 * u], hide = taken.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
      l.b.style.visibility = hide ? 'hidden' : ''; l.b.style.marginLeft = dx ? dx / px1 + 'px' : ''; if (!hide) taken.push(box); if (pick) taken.push([x - 4 * u, y - 4 * u, x + 4 * u, y + 4 * u]);
    }
    if (CITY && !pick) taken.push([w - 44 * u, 0, w, 114 * u], [0, h - 13 * u, 150 * u, h]);
    if (CITY && !pick) { // booths: dots on the whole map, signs from a little zoom on
      const near = clamp((zoom - 1.15) / 0.55, 0, 1), sz = (7.5 + 2.5 * clamp((zoom - 1.6) / 2, 0, 1)) * u;
      for (const b of map.city!.booths) {
        const x = X(b.x), y = Z(b.z); if (x < -sz || y < -sz || x > w + sz || y > h + sz) continue;
        if (near < 1) { g.globalAlpha = 0.9 * (1 - near); g.fillStyle = C.dark; g.beginPath(); g.arc(x, y, 2.9 * u, 0, 7); g.fill(); g.fillStyle = C.time; g.beginPath(); g.arc(x, y, 1.8 * u, 0, 7); g.fill(); }
        if (near > 0) { g.globalAlpha = 0.9 * near; boothSign(g, x, y, sz); if (near === 1) taken.push([x - sz * 0.6, y - sz * 0.6, x + sz * 0.6, y + sz * 0.6]); }
      }
      g.globalAlpha = 1;
    }
    if (CITY) cityNames(g, w, h, m, u, pick ? zoom * 0.5 : zoom, X, Z, taken);
  }
  select(id: string | null) { this.sel = id; for (const l of this.lab) l.e.classList.toggle('sel', l.a.id === id); if (CITY && this.w) this.paint(); }
  /** Draw the map at the size it is shown. Call when it becomes visible or the view changes. */
  fit() {
    if (CITY && this.mode === 'live') this.e.style.width = `min(${Math.round((view.h - 12 * view.u) * (HX / HZ))}px, calc(${view.w}px - 2*max(var(--sl), var(--sr)) - var(--u)*142))`;
    const cw = this.e.offsetWidth, ch = this.e.offsetHeight;
    if (!cw) return;
    const d = Math.min(CITY ? 2200 / cw : S / cw, Math.min(2, devicePixelRatio || 1)), w = Math.round(cw * d), h = Math.round(ch * d);
    if (this.w !== w || this.h !== h) { this.w = this.base.width = this.top.width = w; this.h = this.base.height = this.top.height = h; this.pad = CITY && this.mode === 'pick' ? 29 * view.u * d : 0; }
    this.follow = this.zoom > 1 && this.mode === 'live'; this.born = performance.now();
    this.hold(); this.paint(); this.acc = 1;
  }
  /** Me on the large map: found at the first glance. Two rings close in on the place when the map opens, then it goes on beating; pushed out of the view it waits at the edge. */
  private me(g: CanvasRenderingContext2D, wx: number, wy: number, yaw: number, u: number) {
    const { w, h } = this, e = 13 * u, x = clamp(wx, e, w - e), y = clamp(wy, e, h - e), now = performance.now(), age = (now - this.born) / 1000, r = 9.5 * u;
    if (x === wx && y === wy) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, 46 * u, -Math.PI / 2 - yaw - 0.5, -Math.PI / 2 - yaw + 0.5); g.closePath(); const f = g.createRadialGradient(x, y, r, x, y, 46 * u); f.addColorStop(0, 'rgba(120,195,255,.62)'); f.addColorStop(1, 'rgba(120,195,255,0)'); g.fillStyle = f; g.fill(); }
    for (const d of [0, 0.28]) { const k = (age - d) / 0.75; if (k <= 0 || k >= 1) continue; g.globalAlpha = 0.25 + 0.75 * k; g.lineWidth = 3 * u; g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, y, r + (1 - k) ** 2 * 120 * u, 0, 7); g.stroke(); }
    const t = (now / 1500) % 1; for (const k of [t, (t + 0.5) % 1]) { g.globalAlpha = (1 - k) * 0.75; g.beginPath(); g.arc(x, y, r * (1 + k * 1.5), 0, 7); g.fillStyle = 'rgba(23,135,255,.35)'; g.fill(); g.lineWidth = 1.5 * u; g.strokeStyle = '#8cc8ff'; g.stroke(); }
    g.globalAlpha = 1; self(g, x, y, yaw, r, u);
    // the name on a plate, on the side where there is room
    g.font = `700 ${10 * u}px "Deadline Bangla", "Hind Siliguri", "Nirmala UI", "Saira Variable", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const n = say('l_you'), tw = g.measureText(n).width + 10 * u, ph = 14 * u, px = clamp(x, tw / 2 + 2 * u, w - tw / 2 - 2 * u), py = y + r + ph / 2 + 4 * u > h - 2 * u ? y - r - ph / 2 - 4 * u : y + r + ph / 2 + 4 * u;
    g.beginPath(); g.roundRect(px - tw / 2, py - ph / 2, tw, ph, 3 * u); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.2 * u; g.strokeStyle = C.dark; g.stroke(); g.fillStyle = '#0b4f9e'; g.fillText(n, px, py + 0.6 * u);
  }
  draw(s: HudState, dt: number) {
    if ((this.acc += dt) < 0.04 || !this.w) return;
    this.acc = 0;
    if (this.follow) { this.follow = false; this.cx = s.x; this.cz = s.z; this.hold(); this.paint(); }
    const g = this.top.getContext('2d')!, { w, h } = this, m = this.m, u = Math.max(1, (w / this.e.offsetWidth) * view.u * (CITY ? 1 : 0) || w / 400), far = this.zoom > 1;
    g.clearRect(0, 0, w, h);
    marks(g, s, u, m, (v, a) => (a ? (v - this.cz) * m + this.my : (v - this.cx) * m + w / 2), far ? w : 0, far ? h : 0);
    this.me(g, (s.x - this.cx) * m + w / 2, (s.z - this.cz) * m + this.my, s.yaw, u);
  }
}
/** Which names win when two would lie on each other. */
const RANK = ['shahbagh', 'motijheel', 'ramna', 'udyan', 'tsc', 'shaheedminar', 'paltan', 'fakirapool', 'curzon', 'secretariat', 'baitul', 'highcourt', 'kolabhaban', 'stadium'];
