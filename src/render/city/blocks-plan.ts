/**
 * What every closed building looks like, worked out from its place, kind and height. Pure: no three.js, no DOM.
 * A building is a box; each side becomes a Wall with a row of the pick table (which facade tile stands in which bay and floor),
 * a surface, colours, how much sky it sees, and how far something may stick out in front of it.
 */
import { LAND_Y, STOREY, blockHeight, type City } from '../../../shared/map/dhaka/city-base';
import { MAP_HX, MAP_HZ } from '../../../shared/map/dhaka/frame';
import type { Bld } from '../../../shared/map/dhaka/plan';
import { districtOf, kh, publicHouse, rnd, seedOf, styleOf, type District, type Style } from '../../../shared/map/dhaka/roofs';
import { GND, MAT, UP, type GndTile, type UpTile } from './blocks-tiles';


// ------------------------------------------------------------------ pick table: 8 kinds of bay, each with 4 variations
const FILL = new Set<string>(['ribbon', 'curtb', 'curtg', 'egg', 'fins', 'veranda', 'constr', 'show', 'gver', 'glassd', 'shgrey', 'shblue', 'shhalf', 'shopen', 'shgrill', 'shpaper', 'shfood', 'shbill']);
const GLOSS: Record<string, number> = { curtb: 1, curtg: 0.95, ribbon: 0.8, glassv: 0.85, show: 0.75, glassd: 0.7, offwin: 0.5, offac: 0.5, poster: 0.35, fins: 0.45, win3: 0.4, win2: 0.28, shut: 0.2, louvre: 0.2, cage: 0.2, gwin: 0.2 };
/** Room behind an opening: tile, depth in metres, lit. */
const ROOM: Record<string, [UpTile, number, boolean]> = { loggia: ['bdoor', 1, false], logwall: ['bdoor', 1, false], egg: ['ioff', 0.75, false], veranda: ['icorr', 2, false], constr: ['ibare', 3.25, false], shhalf: ['ishopa', 2.25, true], shopen: ['ishopa', 2.5, true], gate: ['iroom', 3, false], gver: ['icorr', 2.25, false], shgrill: ['ishopa', 2.75, true], shpaper: ['ishopb', 2.5, true], shfood: ['ishopd', 3.5, true] };
const SHOPS: Record<string, UpTile> = { a: 'ishopa', b: 'ishopb', c: 'ishopc', d: 'ishopd', e: 'ishope' };
const rows: { ground: boolean; t: string[][] }[] = [];
const names = new Map<string, number>();
/** Eight bays separated by |, up to four variations separated by commas. */
const row = (name: string, s: string, ground = false) => { const t = s.split('|').map((c) => { const v = c.trim().split(','); return [0, 1, 2, 3].map((i) => v[i % v.length].trim()); }); if (t.length !== 8) throw new Error(`pick row ${name}: ${t.length} bays`); names.set(name, rows.push({ ground, t }) - 1); };
const all = (t: string) => Array(8).fill(t).join('|');
// flats
row('resA', 'win2,win2,cage,win2|bdoor|win3|bdoor|win2,cage,win2,blank|bdoor|bath|win3,win3,cage,win3');
row('resB', 'loggia|win3|logwall|win3,win3,cage,win3|loggia|win2|loggia|bath');
row('resC', 'win3|logwall|win3|logwall|win3|logwall|glassv|win3');
row('resD', 'shut|bdoor|shut,shut,win2,shut|bdoor|shut|win2,shut,win2,cage|jali|shut');
row('resE', 'bdoor|bdoor|win3|bdoor|bdoor|win2|bdoor|win3');
row('resL', 'loggia|win2,cage,win2,win2|loggia|win3|loggia|loggia|win2|logwall'); // where nothing may stick out
row('back', 'win2|bath|win2,blank,win2,win2|win3|bath|win2|blank|win2,cage,win2,win2');
row('raw', 'blank|winraw,blank,blank,winraw|blank|blank|bath,blank,bath,bath|winraw,winraw,blank,blank|blank|blank');
row('rawfew', 'blank|blank|blank|winraw,blank,blank,blank|blank|blank|blank|blank');
row('none', all('blank'));
// shops and small offices above shops
row('comA', 'poster|offwin,offac|poster,offwin,poster,offac|offwin,poster,offac,offwin|poster|show|offwin,offwin,offac,offwin|poster');
row('comB', 'show,show,poster,show|show|show,ribbon,show,show|show|poster|show|show|show');
row('comC', 'offwin,offac|offwin|offwin,poster,offac,offwin|offac,offwin,offwin,offwin|offwin|offwin,offwin,offac,poster|jali|offwin');
// offices
row('ribbon', all('ribbon')); row('egg', all('egg')); row('fins', all('fins')); row('curtb', all('curtb')); row('curtg', all('curtg'));
row('offwin', 'offwin,offwin,offac,offwin|offwin|offac,offwin,offwin,offac|offwin|offwin,offac,offwin,offwin|offwin,offwin,offwin,offac|jali|offwin');
row('mixb', 'curtb|curtb|curtb|ribbon|curtb|curtb|curtb|curtb'); row('eggmix', 'egg|egg|egg|egg|egg|egg|fins|egg');
row('core', 'blank|glassv|blank|blank|blank|jali|blank|blank');
// halls, faculties, government
row('veranda', 'veranda|veranda|veranda|veranda|veranda|veranda|veranda|veranda');
row('louvre', 'louvre|louvre|louvre|louvre|louvre|louvre|jali|louvre');
row('louvre2', 'louvre|win2|louvre|louvre|win2|louvre|louvre|jali');
row('quart', 'louvre|bdoor|win2|jali|louvre|bdoor|win2|louvre');
row('quartL', 'louvre|logwall|win2|jali|louvre|logwall|win2|louvre');
row('constr', all('constr'));
// ground floors
// (every open one has a counter, a pile of goods or a folding gate across: nobody should think he can walk in)
row('gshop', 'shopen:a,shgrey,shfood:d,shhalf:a|shgrey,shopen:b,shgrill:a,shblue|shopen:c,shopen:a,shgrey,shgrill:e|shfood:d,shbill,gate,shopen:a|shhalf:a,shopen:a,shbill,shopen:c|shblue,shgrill:b,shgrey,shopen:a|shopen:a,shgrey,shfood:d,shopen:c|shgrey,shopen:e,shhalf:b,shopen:a', true);
row('gprint', 'shgrey,shpaper:b,shbill,shhalf:b|shpaper:b,gate,shgrey,shgrill:b|shopen:b,shgrey,shblue,shgrill:b|shhalf:b,shgrey,shpaper:b,shopen:b|shbill,shpaper:b,shgrey,shopen:a|shgrey,shopen:b,shblue,shhalf:b|shgrill:b,shgrey,shfood:d,shpaper:b|steel,shgrey,shopen:c,shpaper:b', true);
row('gbook', 'shopen:e,shgrill:e,shopen:e,shpaper:e|shopen:e,shgrey,shhalf:e,shopen:b|shhalf:e,shopen:e,shgrill:e,shbill|shopen:b,shopen:e,gate,shopen:e|shpaper:e,shopen:e,shgrey,shopen:a|shgrey,shopen:e,shopen:b,shfood:d|shopen:e,shpaper:b,shopen:e,shhalf:b|shgrill:e,shopen:e,shblue,shopen:e', true);
row('glane', 'gwin,shgrey,gwin,gwin|gate|gwin|shgrey,shopen:a,shblue,shgrill:a|gbill,gwall,gwin,gwall|steel|gwin,gwall,gwin,shgrey|gwall', true);
row('gres', 'gwin|steel|gwin,gwall,gwin,gwin|gate|gwall,gwin,gwall,gwin|gwin|gwin|gwall,gwin,gwin,gbill', true);
row('gside', 'gwall,gbill,gwall,gwall|gwall|gwall,gwin,gwall,gwall|gwall,gwall,gbill,gwall|gwin,gwall,gwall,gwall|gwall|gbill,gwall,gwall,gwall|gwall', true);
row('gblank', all('gwall:x'), true);
row('goff', 'glassd|shopen:c,glassd,shgrey,shgrill:c|glassd|gate,shhalf:c,shopen:a,shgrey|glassd|shopen:c,shopen:b,shfood:d,shhalf:c|glassd|shgrey,glassd,shopen:a,glassd', true);
row('gbank', 'glassd|glassd|shopen:c,glassd,shgrill:c,glassd|glassd,shopen:a,glassd,shhalf:c|gate,shopen:c,shgrey,shopen:a|glassd|glassd|shopen:c,shfood:d,shopen:b,glassd', true);
row('gver', all('gver'), true); row('gwin', 'gwin|gwin|gwin|gate|gwin|gwin|gwin|gwin', true);
row('gbare', 'steel|gate|gwall:x|gwall:x|steel|gwall:x|gwall:x|gwall:x', true);
const R = (n: string) => { const i = names.get(n); if (i === undefined) throw new Error('no pick row ' + n); return i; };
export const PICK_ROWS = rows.length;
/** 32 x rows, rgba: tile, room tile + 1, gloss, flags (1 fills the bay, 2 balcony, 4 lit room, 8 nothing here) + 16 * depth / 0.25. */
export function pickTable(): Uint8Array {
  const d = new Uint8Array(32 * rows.length * 4);
  rows.forEach((r, j) => r.t.forEach((v, c) => v.forEach((s, k) => {
    const [n, o] = s.split(':'), i = n === 'blank' ? 0 : r.ground ? GND.indexOf(n as GndTile) : UP.indexOf(n as UpTile); if (i < 0) throw new Error('no tile ' + s);
    const room = ROOM[n], none = n === 'blank' || o === 'x', p = (j * 32 + c * 4 + k) * 4;
    d[p] = i; d[p + 1] = room ? UP.indexOf(o && SHOPS[o] ? SHOPS[o] : room[0]) + 1 : 0; d[p + 2] = (GLOSS[n] ?? 0) * 255;
    d[p + 3] = (FILL.has(n) ? 1 : 0) | (n === 'bdoor' ? 2 : 0) | (room?.[2] ? 4 : 0) | (none ? 8 : 0) | (Math.min(15, Math.round((room?.[1] ?? 0) / 0.25)) << 4);
  })));
  return d;
}
/** Tile name in a bay, the same choice the shader makes. */
export function tileAt(w: Wall, col: number, floor: number): string {
  const c = w.sym ? Math.min(col, w.bays - 1 - col) : col, slot = kh(w.seed, c, 7) & 7, v = kh(w.seed + floor * 131, col, 3) & 3;
  const s = rows[floor ? w.up : w.gr].t[slot][v]; return s.endsWith(':x') ? 'blank' : s;
}

// ------------------------------------------------------------------ surfaces
export const surf = (n: (typeof MAT)[number]) => MAT.indexOf(n);

type RGB = [number, number, number];
const hex = (h: number): RGB => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
/** Paint seen in the streets there, most of it washed out by rain and dust. */
const PAINT = {
  flats: [0xdcd5c4, 0xd6caa9, 0xe0d2a4, 0xcfae74, 0xd2a28a, 0xc3cdae, 0xb3c6bd, 0xc9c5ba, 0xbfae92, 0xe2ddd0, 0xaab8bb, 0xd9c6b0, 0xc8b8a8, 0xd8cfbf, 0xb9b3a6, 0xdcc9a0].map(hex),
  shops: [0xcfccc2, 0xc4bca8, 0xd8cfb9, 0xb9b8b0, 0xcdb78c, 0xc0a591, 0xadb8b0, 0xdad6ca].map(hex),
  office: [0xc2bcae, 0xb3ad9f, 0xcfcabd, 0xa9a59a, 0xd3c7ad, 0xbdaf9b, 0xc9c8c2].map(hex),
  gov: [0xe3ddcf, 0xe8e2d2, 0xdcd3bc, 0xd9d6cc, 0xe0cfa8].map(hex),
};
const ACC = [0x7d5548, 0x8a6f5a, 0xd9d4c8, 0x8f8f88, 0x74866f, 0x66798a, 0x8f6a52, 0x5a6261].map(hex), GREY = hex(0xb0a99c), BARE = hex(0xb7ad9b), FACING = [0xeeeeec, 0xe2ddd8, 0xd4cfca, 0xeee2d2].map(hex), NONE: RGB = [255, 255, 255];

export interface Wall {
  b: number; x: number; z: number; nx: number; nz: number; w: number; /** Wall top above the land. */ h: number; lvl: number; bays: number; seed: number;
  up: number; gr: number; sym: boolean; mat: number; frame: boolean; trim: number; dirt: number; tint: RGB; acc: RGB;
  /** How far something may stick out from 2.6 m up, 0 = nothing. */
  dep: number;
  /** 0 not on a street, 1 lane, 2 street with a footpath. */
  front: 0 | 1 | 2;
  /** Free metres in front, up to 12. */
  gap: number; ao0: number; ao1: number;
  /** Rail of the balconies: 0 iron, 1 masonry, 2 grilled to the top. */
  rail: 0 | 1 | 2; type: Style; d: District;
  /** Old plaster coming off the bricks. */
  worn: boolean;
}
export interface House { b: Bld; i: number; h: number; seed: number; type: Style; d: District; tint: RGB; acc: RGB; dirt: number; walls: Wall[]; /** Drawn this much smaller than its box, so that overlapping boxes of one building never fight. */ inset: number }

// ------------------------------------------------------------------ height map, sun and sky
export const HM = { w: MAP_HX * 2 + 1, h: MAP_HZ * 2 + 1 } as const;
/** Building tops above the land in metres, one cell per metre. */
export function heightMap(city: City): Float32Array {
  const H = new Float32Array(HM.w * HM.h);
  for (const c of city.col.list) {
    const top = c.y + c.hy - LAND_Y; if (top < 2.8 || c.t === 'ramp') continue;
    const co = Math.cos(c.rot), si = Math.sin(c.rot), hx = c.hx, hz = c.t === 'cyl' ? c.hx : c.hz; if (hx * hz < 0.6) continue;
    const ex = Math.abs(hx * co) + Math.abs(hz * si), ez = Math.abs(hx * si) + Math.abs(hz * co);
    const i1 = Math.min(HM.w - 1, Math.floor(c.x + ex + MAP_HX)), j1 = Math.min(HM.h - 1, Math.floor(c.z + ez + MAP_HZ));
    for (let j = Math.max(0, Math.ceil(c.z - ez + MAP_HZ)); j <= j1; j++) for (let i = Math.max(0, Math.ceil(c.x - ex + MAP_HX)); i <= i1; i++) {
      const dx = i - MAP_HX - c.x, dz = j - MAP_HZ - c.z; if (Math.abs(dx * co - dz * si) > hx || Math.abs(dx * si + dz * co) > hz) continue;
      const k = j * HM.w + i; if (top > H[k]) H[k] = top;
    }
  }
  return H;
}
/** For every square metre: below which height above the land the afternoon sun is hidden by buildings, in half metres. sun points to the sun, from the west. */
export function sunMap(H: Float32Array, sun: { x: number; y: number; z: number }): Uint8Array {
  const { w, h } = HM, out = new Uint8Array(w * h), dir = sun.x < 0 ? 1 : -1, slope = sun.z / Math.abs(sun.x), drop = (Math.hypot(1, slope) * sun.y) / Math.hypot(sun.x, sun.z);
  let prev = new Float32Array(h), cur = new Float32Array(h);
  for (let s = 0; s < w; s++) {
    const i = dir > 0 ? s : w - 1 - s, f = Math.floor(slope), u = slope - f;
    for (let j = 0; j < h; j++) {
      const a = j + f, b = a + 1, v = s && a >= 0 && b < h ? prev[a] * (1 - u) + prev[b] * u - drop : 0, k = j * w + i;
      cur[j] = v > 0 ? v : 0; out[k] = Math.min(255, cur[j] * 2);
    }
    for (let j = 0; j < h; j++) { const t = H[j * w + i]; if (t > cur[j]) cur[j] = t; }
    const t = prev; prev = cur; cur = t;
  }
  return out;
}
const STEP = [1.6, 3, 5, 8, 12, 18, 27, 40], FAN = [-1.1, -0.55, 0, 0.55, 1.1];
/** Share of the sky in front of a wall that is open at height y, 1 = nothing in the way. */
function openness(H: Float32Array, x: number, z: number, nx: number, nz: number, y: number): number {
  let sum = 0, n = 0;
  for (const a of FAN) {
    const c = Math.cos(a), s = Math.sin(a), dx = nx * c - nz * s, dz = nx * s + nz * c; let t = 0;
    for (const d of STEP) { const i = Math.round(x + dx * d + MAP_HX), j = Math.round(z + dz * d + MAP_HZ); if (i < 0 || j < 0 || i >= HM.w || j >= HM.h) break; const q = (H[j * HM.w + i] - y) / d; if (q > t) t = q; }
    sum += c * (1 - t / Math.sqrt(1 + t * t)); n += c;
  }
  return sum / n;
}

// ------------------------------------------------------------------ all buildings
export function planBlocks(city: City, H: Float32Array): House[] {
  const B = city.blocks, g = city.ground, CS = 16, cw = Math.ceil((MAP_HX * 2) / CS) + 2, cells: number[][] = [];
  const cell = (v: number, half: number) => Math.floor((v + half) / CS) + 1, cosA = B.map((b) => Math.cos(b.rot)), sinA = B.map((b) => Math.sin(b.rot));
  B.forEach((b, i) => { const c = Math.abs(cosA[i]), s = Math.abs(sinA[i]), ex = b.hx * c + b.hz * s, ez = b.hx * s + b.hz * c; for (let v = cell(b.z - ez, MAP_HZ); v <= cell(b.z + ez, MAP_HZ); v++) for (let u = cell(b.x - ex, MAP_HX); u <= cell(b.x + ex, MAP_HX); u++) (cells[v * cw + u] ??= []).push(i); });
  /** Highest block standing over a point, not counting one. */
  const over = (x: number, z: number, not: number) => { const l = cells[cell(z, MAP_HZ) * cw + cell(x, MAP_HX)]; let t = 0; if (l) for (const i of l) { if (i === not) continue; const b = B[i], dx = x - b.x, dz = z - b.z; if (Math.abs(dx * cosA[i] - dz * sinA[i]) <= b.hx && Math.abs(dx * sinA[i] + dz * cosA[i]) <= b.hz) t = Math.max(t, b.levels); } return t; };
  // streets a shopkeeper would want to be on: everything but footpaths and yard drives
  const segs: number[][] = [], SC = 32, sw = Math.ceil((MAP_HX * 2) / SC) + 3, bins: number[][] = [], bin = (v: number, half: number) => Math.floor((v + half) / SC) + 1;
  for (const e of city.plan.roads) if (e.c <= 3) for (let k = 0; k + 1 < e.p.length; k++) { const [a, b] = [e.p[k], e.p[k + 1]], n = segs.push([a[0], a[1], b[0] - a[0], b[1] - a[1], e.w / 2]) - 1, m = 13; for (let v = bin(Math.min(a[1], b[1]) - m, MAP_HZ); v <= bin(Math.max(a[1], b[1]) + m, MAP_HZ); v++) for (let u = bin(Math.min(a[0], b[0]) - m, MAP_HX); u <= bin(Math.max(a[0], b[0]) + m, MAP_HX); u++) (bins[v * sw + u] ??= []).push(n); }
  /** Does a wall face such a street, with nothing in between? */
  const onStreet = (x: number, z: number, nx: number, nz: number) => { const l = bins[bin(z, MAP_HZ) * sw + bin(x, MAP_HX)]; if (l) for (const n of l) { const [ax, az, dx, dz, hw] = segs[n], u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), px = ax + dx * u - x, pz = az + dz * u - z, d = Math.hypot(px, pz); if (d - hw < 10 && px * nx + pz * nz > 0.42 * d) return true; } return false; };
  const order = new Map<number, number>(), out: House[] = [];
  B.forEach((b, i) => {
    const seed = seedOf(b), r = (n: number) => rnd(seed, n, 91), d = districtOf(b.x, b.z), nth = order.get(b.id) ?? 0; order.set(b.id, nth + 1);
    const lv = b.levels, big = Math.max(b.hx, b.hz) * 2, inst = publicHouse(b, d), type = styleOf(b, d);
    const paint = type === 'office' ? PAINT.office : type === 'gov' || type === 'pray' ? PAINT.gov : type === 'com' ? PAINT.shops : PAINT.flats, tint = [...paint[(r(2) * paint.length) | 0]] as RGB, j = 0.93 + r(3) * 0.12;
    for (let k = 0; k < 3; k++) tint[k] = Math.min(255, tint[k] * j);
    const h: House = { b, i, h: blockHeight(b), seed, type, d, tint, acc: ACC[(r(4) * ACC.length) | 0], dirt: type === 'pray' ? 0.25 : 0.35 + r(5) * 0.6, walls: [], inset: (nth % 4) * 0.012 };
    out.push(h);
    // look at the four sides
    const c = cosA[i], s = sinA[i], side = [[0, 1, b.hx, b.hz], [1, 0, b.hz, b.hx], [0, -1, b.hx, b.hz], [-1, 0, b.hz, b.hx]].map(([lx, lz, hw, off]) => {
      const nx = lx * c + lz * s, nz = -lx * s + lz * c, x = b.x + nx * off, z = b.z + nz * off, tx = nz, tz = -nx; let gap = 12;
      for (const q of [0.25, 0.7, 1.4, 2.4, 3.6, 5.5, 8]) { let hit = 0; for (const e of [-0.8, 0, 0.8]) if (over(x + nx * q + tx * hw * e, z + nz * q + tz * hw * e, i) * 1.7 >= lv) hit++; if (hit >= (q < 1 ? 2 : 1)) { gap = q; break; } }
      const r0 = g.sd(g.road, x, z), r2 = g.sd(g.road, x + nx * 2.5, z + nz * 2.5), toward = r0 - r2, foot = Math.min(g.sd(g.foot, x + nx * 2, z + nz * 2), g.sd(g.foot, x + nx * 4.5, z + nz * 4.5));
      const row = gap > 2 && (onStreet(x, z, nx, nz) || onStreet(x + tx * hw * 0.6, z + tz * hw * 0.6, nx, nz)), front: 0 | 1 | 2 = (gap > 2 && r0 < 9 && toward > 1.2) || row ? (foot < 0 ? 2 : 1) : 0;
      let dep = 0; for (const q of [1.02, 0.8, 0.55, 0.4]) { let ok = gap > q + 0.6 || gap >= 2.4; for (const e of [-1, -0.66, -0.33, 0, 0.33, 0.66, 1]) if (g.sd(g.road, x + nx * q + tx * hw * e, z + nz * q + tz * hw * e) < 0.05) ok = false; if (ok) { dep = q; break; } }
      return { nx, nz, x, z, hw, gap, front, row, dep, score: front * 10 + Math.min(gap, 8) + hw * 0.2 };
    });
    const best = side.reduce((a, q, k) => (q.score > side[a].score ? k : a), 0), resRow = lv > 9 ? (r(6) < 0.6 ? 'resC' : r(6) < 0.8 ? 'resB' : 'resE') : ['resA', 'resA', 'resB', 'resD', 'resE', 'resC'][(r(6) * 6) | 0];
    const offRow = lv >= 14 ? ['curtb', 'mixb', 'curtg', 'ribbon', 'egg', 'fins'][(r(7) * 6) | 0] : ['egg', 'ribbon', 'offwin', 'fins', 'offwin', 'eggmix', 'curtb', 'egg', 'curtg', 'ribbon'][(r(7) * 10) | 0];
    const trade = d === 'fakir' || d === 'paltan' || d === 'motijheel' || d === 'gulistan' || d === 'nilkhet' || d === 'shahbagh', worn = r(19) < 0.26; const govRow = r(8) < 0.42 ? 'veranda' : r(8) < 0.72 ? 'louvre' : 'louvre2', quarters = type === 'gov' && b.kind === 0 && big < 17 && (d !== 'secretariat'), brick = r(9) < 0.42, rail = (type === 'gov' ? 1 : r(10) < 0.42 ? 0 : r(10) < 0.68 ? 1 : 2) as 0 | 1 | 2;
    side.forEach((q, k) => {
      const W = q.hw * 2, street = q.front > 0 || k === best, open = q.gap > 3, bw = type === 'office' ? 3.2 : type === 'gov' ? 3.35 : 3.25, bays = Math.max(1, Math.round(W / bw)), narrow = W / bays < 2.25;
      const w: Wall = { b: i, x: q.x, z: q.z, nx: q.nx, nz: q.nz, w: W, h: h.h, lvl: lv, bays, seed: (seed + k * 1009) & 0x7fff, up: R('none'), gr: R('gblank'), sym: false, mat: surf('plaster'), frame: false, trim: 0, dirt: h.dirt, tint, acc: h.acc, dep: q.dep, front: q.front, gap: q.gap, ao0: openness(H, q.x, q.z, q.nx, q.nz, 1), ao1: openness(H, q.x, q.z, q.nx, q.nz, h.h - 1), rail, type, d, worn: false };
      const raw = () => { const u = rnd(seed, k, 33); w.up = R(open ? 'raw' : 'rawfew'); w.gr = R(q.front ? 'glane' : 'gside'); if (u < 0.5) { w.mat = surf('brick'); w.frame = true; w.tint = NONE; } else if (u < 0.72) { w.mat = surf('concrete'); w.tint = GREY; } else { w.tint = BARE; w.worn = worn; } };
      if (type === 'shed') { w.mat = surf('tin'); w.tint = hex(0xa9b0ac); w.gr = R(q.front ? 'gbare' : 'gblank'); }
      else if (type === 'pray') { w.up = R('louvre'); w.gr = R('gwin'); w.sym = true; w.trim = 1; }
      else if (type === 'constr') { w.up = R(street || open ? 'constr' : 'rawfew'); w.gr = R(q.row && trade ? 'gshop' : street ? 'gbare' : 'gblank'); w.mat = surf(street || open ? 'concrete' : 'brick'); w.frame = w.mat === surf('brick'); w.tint = w.frame ? NONE : GREY; }
      else if (type === 'gov') {
        const long = W >= big - 0.5; w.sym = true;
        if (quarters) { w.up = R(q.dep > 0.6 ? 'quart' : 'quartL'); w.gr = R('gwin'); } else if (long && open) { w.up = R(k === best ? govRow : govRow === 'veranda' ? 'louvre' : govRow); w.gr = R(k === best && govRow === 'veranda' ? 'gver' : 'gwin'); } else { w.up = R(open ? 'core' : 'none'); w.gr = R('gblank'); }
        if (brick) { w.mat = surf('facing'); w.tint = FACING[(r(21) * 4) | 0]; } w.trim = brick ? 1 : r(11) < 0.4 ? 1 : 0; w.acc = brick ? hex(0xdcd5c5) : hex(0x8f5f50); w.dirt *= 0.75;
      } else if (type === 'office') {
        const main = open && (street || W > 6); w.sym = rnd(seed, 3, 8) < 0.6;
        if (main) { w.up = R(offRow); w.gr = R(inst ? 'gwin' : q.front === 2 ? 'gbank' : q.front ? 'goff' : 'gside'); } else { w.up = R(open ? 'core' : 'none'); w.gr = R('gblank'); }
        const m = rnd(seed, 5, 8); w.mat = surf(offRow === 'offwin' && m < 0.4 ? 'mosaic' : m < 0.75 ? 'concrete' : 'plaster'); if (main && offRow.startsWith('curt') === false && r(12) < 0.35) w.trim = 1;
      } else if (street) {
        const main = q.front === 2, com = type === 'com' || (main && (d === 'paltan' || d === 'gulistan' || d === 'nilkhet' || r(13) < 0.35)); w.sym = r(14) < 0.55; w.type = com ? 'com' : 'res';
        w.up = R(com ? ['comA', 'comA', 'comB', 'comC'][(r(15) * 4) | 0] : q.dep < 0.5 && (resRow === 'resA' || resRow === 'resE' || resRow === 'resD') ? 'resL' : resRow);
        w.gr = R(d === 'nilkhet' && r(16) < 0.7 ? 'gbook' : d === 'fakir' && (q.row || q.front) && r(16) < 0.5 ? 'gprint' : main || com || (q.row && trade) ? 'gshop' : q.front ? (d === 'segun' || d === 'shanti' || d === 'ramna' ? (r(16) < 0.6 ? 'gres' : 'glane') : r(16) < 0.5 ? 'gshop' : 'glane') : 'gres');
        const m = r(17); if (m < 0.12 && lv > 5) w.mat = surf('mosaic'); else if (m < 0.2) { w.mat = surf('facing'); w.tint = FACING[(r(21) * 4) | 0]; } else w.worn = worn; w.trim = r(18) < 0.5 ? 0 : r(18) < 0.72 ? 1 : r(18) < 0.9 ? 2 : 3;
      } else if (open && rnd(seed, k, 21) < 0.55) { w.up = R('back'); w.gr = R('gside'); w.type = 'res'; } else raw();
      if (narrow) { w.up = R('none'); if (!q.front) w.gr = R('gblank'); }
      h.walls.push(w);
    });
  });
  return out;
}

export { LAND_Y, STOREY, districtOf, kh, rnd };
export { roofItems, type RoofItem, type RoofKind } from '../../../shared/map/dhaka/roofs';
export type { District, Style };
