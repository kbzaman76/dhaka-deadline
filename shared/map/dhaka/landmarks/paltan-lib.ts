/** Shorthand shared by the Paltan side: boxes by range, closed blocks from the plan, and the two-storey building with verandas used for the market and the ministries. */
import type { Mat } from '../../types';
import { K, T, bulb, prop, wall, type Look, type Opt } from '../../structures/kit';
import { getPlan } from '../plan';

const PI = Math.PI;
/** A frame whose x and z are world coordinates, y from the land. */
export const world = (k: K) => new K(k.c, k.area, 0, k.oy, 0, 0);
/** Box between ranges. */
export const B = (k: K, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: Mat, o?: Opt) => k.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, m, o);
export const D = (k: K, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: Mat, o?: Opt) => k.deco((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, m, o);
export const H = (k: K, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: Mat = 'concrete', soft = false) => k.hide((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, m, soft ? { soft } : undefined);
/** Broad steps outside: their top edge is flush with a platform edge at (x, z); the frame's rot 0 climbs toward -Z. */
export const steps = (k: K, x: number, z: number, w: number, rise: number, run: number, m: Mat, rot = 0, y = 0) => k.at(x, y, z, rot + PI).ramp(0, 0, -run / 2, w, rise, run, m, { text: '#steps' });
export const sign = (k: K, text: string, x: number, y: number, z: number, w: number, h: number, rot = 0) => k.deco(x, y, z, w, h, 0.1, 'signage', { text, rot });
/** Iron fence on a kerb: stops walking, not bullets. */
export function fence(k: K, x0: number, z0: number, x1: number, z1: number, h = 1.5, m: Mat = 'metal') { const l = Math.hypot(x1 - x0, z1 - z0), r = Math.atan2(-(z1 - z0), x1 - x0); k.prop('paltan-grille', (x0 + x1) / 2, 0, (z0 + z1) / 2, r, 1, { a: [l, h], m }); k.hide((x0 + x1) / 2, 0, (z0 + z1) / 2, l, h, 0.1, 'metal', { rot: r, soft: true }); }
/** Solid garden wall from point to point. */
export function wallTo(k: K, x0: number, z0: number, x1: number, z1: number, h: number, m: Mat, t = 0.24, o?: Opt) { return k.box((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0), h, t, m, { ...o, rot: Math.atan2(-(z1 - z0), x1 - x0) }); }

export interface Dress {
  /** 0 verandas and sun shades, 1 white upright ribs, 2 window bands, 3 punched windows with shades. */
  style: 0 | 1 | 2 | 3; wall: Mat; trim?: Mat; tint?: number;
  levels?: number; fh?: number;
  /** Height of the plain ground floor under the pattern. */
  g?: number;
  /** Which sides carry the pattern: 1 front, 2 back, 4 left, 8 right. */
  bits?: number;
  /** Shops on the ground floor: side index 0 front, 1 back, 2 left, 3 right, and names. */
  shops?: [number, string][];
  /** Big board near the top of one side. */
  board?: [number, string]; head?: boolean;
}
/** Closed building, one solid box dressed by one prop. */
export function block(f: K, w: number, d: number, n: number, o: Dress) {
  const g = o.g ?? (o.shops ? 3.6 : 0.6), h = g + n * (o.fh ?? 3.2), t = o.tint;
  f.box(0, 0, 0, w, h, d, o.wall, { tint: t ?? 1, text: '#clean' });
  f.prop('paltan-slab', 0, 0, 0, 0, 1, { a: [w, d, h, n, o.style, g, o.bits ?? 15], m: o.wall, t: o.trim, tint: t });
  const at = (s: number): [K, number] => [s === 0 ? f.at(0, 0, d / 2) : s === 1 ? f.at(0, 0, -d / 2, PI) : s === 2 ? f.at(-w / 2, 0, 0, -PI / 2) : f.at(w / 2, 0, 0, PI / 2), s < 2 ? w : d];
  for (const [s, names] of o.shops ?? []) { const [q, l] = at(s); q.prop('paltan-shops', 0, 0, 0, 0, 1, { a: [l - 0.4, Math.max(1, Math.round(l / 3.7)), 2.4, 0.8], t: names }); }
  if (o.board) { const [q, l] = at(o.board[0]); q.deco(0, h - 1.5, 0.85, Math.min(l * 0.8, 9), 1.3, 0.12, 'signage', { text: o.board[1] }); }
  if (o.head !== false) f.box(w * 0.28, h, -d * 0.18, Math.min(4, w * 0.3), 2.5, Math.min(3.4, d * 0.5), o.wall, { tint: t ?? 1, text: '#clean' });
  return h;
}
/** The plan's own boxes of one OSM building, dressed. */
export function dress(k: K, id: number, o: Dress | ((i: number) => Dress | null)) {
  const w = world(k); getPlan().buildings.filter((b) => b.id === id).forEach((b, i) => { const q = typeof o === 'function' ? o(i) : o; if (q) block(w.at(b.x, 0, b.z, b.rot), b.hx * 2, b.hz * 2, q.levels ?? b.levels, q); });
}
export const bld = (id: number, i = 0) => getPlan().buildings.filter((b) => b.id === id)[i];

export interface Gallery {
  /** Bays, bay width, veranda depth, room depth, floor to floor. */
  n: number; bw: number; V: number; R: number; F: number;
  /** One letter a bay for the ground and the first floor: x closed, p stairs up to the roof (never in the last bay), other letters rooms; equal neighbours make one room. */
  rooms: [string, string];
  /** wall() letters of the room walls, seen from inside the veranda left to right; the back row uses the same left to right order. */
  front: [string, string]; back: [string, string];
  look: Look; floor?: Mat; base?: number;
  fit?(f: K, name: string, floor: number, w: number, d: number): void;
  /** Closed runs: called for each with the frame on the veranda side and on the back. */
  shut?(front: K, back: K, w: number, floor: number, i: number): void;
  parapet: Mat; slab?: Mat;
}
/** Long two-storey block: open veranda in front (+Z), rooms behind, stairs inside, flat roof you can stand on. The frame stands on the front edge of the veranda. */
export function gallery(k: K, s: Gallery) {
  const { n, bw, V, R, F, look } = s, W = n * bw, zb = -V - R, P = s.base ?? 0.25, th = 0.2, X = (i: number) => -W / 2 + i * bw, m = look.wall, sl = s.slab ?? 'concrete', land = T + 0.95, roof = P + 2 * F;
  k.keepRect(0, zb / 2, W, V + R, 1);
  B(k, -W / 2, W / 2, 0, P, zb, 0, s.floor ?? 'tile');
  for (let f = 0; f < 2; f++) {
    const y = P + f * F, top = y + F - th, L: Look = { ...look, signs: f ? undefined : look.signs, awn: f ? undefined : look.awn };
    B(k, -W / 2, W / 2, top, y + F, -V, 0.12, sl); // veranda ceiling
    for (let i = 0; i < n; ) {
      const c = s.rooms[f][i]; let j = i + 1; while (c !== 'p' && j < n && s.rooms[f][j] === c) j++;
      const x0 = X(i), x1 = X(j), xc = (x0 + x1) / 2, w = x1 - x0, next = s.rooms[f][j];
      if (c === 'x') { B(k, x0, x1, y, y + F, zb, -V, m); s.shut?.(k.at(xc, y, -V), k.at(xc, y, zb, PI), w, f, i); i = j; continue; }
      if (!i) B(k, x0, x0 + T, y, top, zb + T, -V - T, m);
      if (next !== 'x') B(k, j === n ? x1 - T : x1 - T / 2, j === n ? x1 : x1 + T / 2, y, top, zb + T, -V - T, m);
      if (c === 'p') {
        const lw = (bw - T) / 2, xa = x0 + T / 2 + lw / 2, xb = x1 - T / 2 - lw / 2, xm = xa + lw / 2, z0 = zb + land, run = -V - z0;
        if (!f) { wall(k.at(xc, 0, zb, PI), w, y, F - th, 'C.', L); k.ramp(xa, y, (z0 - V) / 2, lw, F, run, 'concrete', { text: '#steps' }); B(k, xm, x1, top, y + F, zb, -V, sl); B(k, x0, xm, top, y + F, zb, z0 + 1.35, sl); }
        else {
          wall(k.at(xc, 0, zb, PI), w, y, F - th, 'VV', L); k.ramp(xb, y, (z0 - V) / 2, lw, F, run, 'concrete', { rot: PI, text: '#steps' });
          B(k, x0, xm, top, y + F, zb, -V, sl); B(k, xm, x1, top, y + F, zb, z0, sl); B(k, xm, x1, top, y + F, -V - 1.35, -V, sl);
          // stair head on the roof, open to the right at the back
          const h = 2.35; B(k, x0, x0 + T, roof, roof + h, zb + 0.2, -V, m); B(k, x0 + T, x1, roof, roof + h, zb + 0.2, zb + 0.2 + T, m); B(k, x0 + T, x1, roof, roof + h, -V - T, -V, m); B(k, x1 - T, x1, roof, roof + h, zb + land + 0.5, -V - T, m); B(k, x0 - 0.15, x1 + 0.15, roof + h, roof + h + 0.16, zb + 0.05, -V + 0.15, sl);
          k.at(x1, 0, zb + 0.2 + T + 0.62, PI / 2).door(0, roof, 0, 1.2); bulb(k, xc, roof + h, zb + R / 2, 0.25, 0.7);
        }
        bulb(k, xc, top, zb + 0.8, 0.25, 0.7);
      } else {
        wall(k.at(xc, 0, -V), w, y, F - th, s.front[f].slice(i, j), L);
        wall(k.at(xc, 0, zb, PI), w, y, F - th, [...s.back[f].slice(i, j)].reverse().join(''), { ...L, signs: undefined, awn: undefined });
        B(k, x0, x1, top, y + F, zb, -V, sl); bulb(k, xc, top, zb + R * 0.55);
        s.fit?.(k.at(xc, y, zb + R / 2), c, f, w, R);
      }
      i = j;
    }
  }
  const y1 = P + F, e = 0.16;
  B(k, -W / 2, W / 2, y1, y1 + 0.95, -e, 0, s.parapet); for (const q of [-1, 1]) B(k, q < 0 ? -W / 2 : W / 2 - e, q < 0 ? -W / 2 + e : W / 2, y1, y1 + 0.95, -V, -e, s.parapet);
  B(k, -W / 2, W / 2, roof, roof + 0.9, -e, 0, s.parapet); B(k, -W / 2, W / 2, roof, roof + 0.9, zb, zb + e, s.parapet); for (const q of [-1, 1]) B(k, q < 0 ? -W / 2 : W / 2 - e, q < 0 ? -W / 2 + e : W / 2, roof, roof + 0.9, zb + e, -e, s.parapet);
  return { W, zb, roof, X, y1 };
}

type Fit = (f: K, w: number, d: number) => void;
/** Furniture for the rooms, frame at the floor centre with the veranda toward +Z. */
export const goods = (f: K, x: number, z: number, rot: number, w: number, kind: number, h = 2.3) => f.prop('paltan-goods', x, 0, z, rot, 1, { a: [w, h, kind] });
/** A shop two bays wide: two counters, an island shelf, goods on three walls. kind: see paltan-goods. */
export const shop = (kind: number, table: number, tier: 1 | 2 | 3 = 1): Fit => (f, w, d) => {
  const x = w / 2 - 0.14, z = d / 2 - T;
  prop(f, 'counter', -w / 2 + 1.35, 0, 0.55, 0, 1, { t: 'goods', a: [table] }); prop(f, 'counter', w / 2 - 0.5, 0, -0.35, -PI / 2, 1, { t: 'goods', a: [table] }); prop(f, 'shelf', 0.35, 0, -0.75, PI / 2, 1, { a: [table + 2] });
  goods(f, -x, -z + 1.7, PI / 2, 3, kind); goods(f, x, -0.3, -PI / 2, 3, kind); goods(f, -w * 0.22, -z + 0.04, 0, Math.min(2.8, w * 0.4), kind);
  f.loot(-w / 2 + 1.35, 0, -0.55, 1); f.loot(w / 2 - 1.5, 0, -z + 0.6, tier);
};
export const office = (tier: 1 | 2 | 3 = 1): Fit => (f, w, d) => {
  const n = Math.max(1, Math.floor(w / 3.4)); for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) * w) / n; prop(f, 'desk', x + 0.3, 0, -0.55 + (i % 2) * 0.7, i % 2 ? PI : 0); f.prop('chair', x + 0.3, 0, -1.3 + (i % 2) * 2.2, i % 2 ? PI : 0); }
  prop(f, 'locker', -w / 2 + 0.65, 0, -d / 2 + 0.52, 0); prop(f, 'locker', -w / 2 + 1.6, 0, -d / 2 + 0.52, 0, 1, { m: 'paintGreen' }); prop(f, 'shelf', w / 2 - 0.36, 0, -0.9, -PI / 2, 1, { a: [3] }); if (w > 6) prop(f, 'boxes', w / 2 - 0.8, 0, d / 2 - 0.85, 0.2);
  f.loot(0, 0, -d / 2 + 0.95, tier); if (w > 9) f.loot(w / 2 - 1.6, 0, -0.9, 1);
};
export const store = (tier: 1 | 2 | 3 = 1): Fit => (f, w, d) => { if (w < 5) { prop(f, 'boxes', -w / 2 + 0.8, 0, -d / 2 + 0.9, 0.1); prop(f, 'crate', w / 2 - 0.85, 0, 0.2, 0.2, 0.9); f.loot(0.3, 0, -d / 2 + 0.9, tier); return; } prop(f, 'boxes', -w / 2 + 0.8, 0, -d / 2 + 0.9, 0.1); prop(f, 'boxes', -w / 2 + 1.9, 0, -d / 2 + 0.85, -0.15); prop(f, 'crate', w / 2 - 0.9, 0, -0.7, 0.2); prop(f, 'sacks', w / 2 - 1.15, 0, -d / 2 + 0.95, 0); prop(f, 'shelf', 0, 0, 0.1, PI / 2, 1, { a: [5] }); f.loot(0.9, 0, -d / 2 + 0.9, tier); f.loot(-w / 2 + 1.2, 0, 0.3, 1); };
export const tea = (): Fit => (f, w, d) => { prop(f, 'counter', w / 2 - 1.4, 0, 0.6, 0, 1, { t: 'goods', a: [2] }); prop(f, 'stove', w / 2 - 0.7, 0, -0.9, -PI / 2); for (const x of [-w / 2 + 1.3, 0]) { prop(f, 'table', x, 0, -0.8, 0, 0.9); f.prop('bench', x, 0, -1.55); f.prop('bench', x, 0, -0.1); } f.loot(w / 2 - 1.8, 0, -1.7, 1); f.loot(-w / 2 + 0.9, 0, -d / 2 + 0.7, 1); };
