/** Brick-and-plaster town house generator used by the bazar and, in small doses, elsewhere. */
import type { Mat } from '../types';
import { FH, K, RUN, SLAB, T, bulb, prop as place, rail, slabHole, storey, wall, type Look } from './kit';

/** Rectangle on a floor that must stay walkable. */
interface Clear { x: number; z: number; hx: number; hz: number }

export type Bays = [string, string, string, string]; // front, back, left, right (left to right seen from outside)
export interface HouseSpec {
  w: number; d: number; // footprint, front faces +Z
  bays: Bays[]; // one entry per storey
  look: Look;
  /** 'in': inside stair on the left wall up to the roof. 'out': outside stair on the right wall (single storey). */
  stair?: 'in' | 'out' | 'none';
  cabin?: boolean; // stair house on the roof
  balcony?: [number, number]; // x centre and width on the first floor front
  parapet?: 'plain' | 'fancy' | 'bars' | 'broken';
  year?: string;
  sign2?: string; // board over the first-floor front
  part?: [boolean, boolean]; // partition wall per storey
  fit?: string[]; // furniture sets per storey: shop, tea, home, office, store, empty
  roof?: string; // roof dressing: t tank, l laundry, a antenna, r rebar, p plants, c crates
  floor?: Mat;
  tint?: number;
}
const P = 0.25; // plinth
const LAND = 1.35;

export function house(k0: K, h: HouseSpec) {
  const k = k0.at(0, 0, 0, 0, h.tint ?? k0.tint), { w, d, look } = h, n = h.bays.length;
  const L: Look = { ...look, signs: look.signs?.slice() };
  const xl = -w / 2 + T, zb = -d / 2 + T, zs = zb + LAND + RUN; // stair lane start (front end)
  const floorM = h.floor ?? 'tile';
  k.keepRect(0, 0, w, d, 1.2);
  k.box(0, 0, 0, w + 0.3, P, d + 0.3, 'concreteDark');
  k.deco(0, P, 0, w - 2 * T, 0.02, d - 2 * T, floorM);
  const inside = h.stair === 'in';
  for (let i = 0; i < n; i++) {
    const y = P + i * FH, d0 = k.c.doors.length;
    storey(k, w, d, y, FH - SLAB, h.bays[i], i ? { ...L, awn: undefined } : L);
    const top = y + FH - SLAB, o = 0.1;
    // slab above this storey, open over the flight that climbs to it
    if (inside) {
      const lane = i % 2; // 0: left lane climbing to the back, 1: second lane climbing to the front
      const hx0 = xl + lane * 1.3, hz0 = lane ? zs - RUN + 1 : zs - RUN, hz1 = lane ? zs : zs - 1;
      slabHole(k, top, SLAB, -w / 2 - o, w / 2 + o, -d / 2 - o, d / 2 + o, hx0, hx0 + 1.3, hz0, hz1, 'concrete');
      k.ramp(hx0 + 0.65, y, zs - RUN / 2, 1.3, FH, RUN, 'concrete', { rot: lane ? 0 : Math.PI, text: '#steps' });
      if (!lane) {
        // guard along the well on the floor above; the second flight itself guards the rest
        if (i + 1 >= n) rail(k.at(hx0 + 1.3 + 0.04, y + FH, (hz0 + hz1) / 2, Math.PI / 2), hz1 - hz0, 'metal');
        rail(k.at(hx0 + 0.65, y + FH, hz1 + 0.05), 1.3, 'metal');
      }
    } else k.box(0, top, 0, w + 2 * o, SLAB, d + 2 * o, 'concrete');
    // partition across the room, leaving the stair lanes free
    const px0 = inside ? xl + (i ? 2.62 : 1.32) : xl, px1 = w / 2 - T;
    if (h.part?.[i]) {
      const pz = 0.35, gap = 1.45, span = px1 - px0, gx = px0 + span * 0.5;
      if (inside && !i) { /* the lane beside the first flight stays open */ }
      wall(k.at((px0 + px1) / 2, 0, pz), span, y, FH - SLAB, span > 5 ? '.D.' : span > 3.4 ? '.D' : 'G', { ...L, plain: true, signs: undefined, awn: undefined }, 0.18);
      void gap; void gx;
    }
    // doorways recorded while this storey went up, turned back into house coordinates
    const clear: Clear[] = [];
    for (let q = d0; q < k.c.doors.length; q++) {
      const D = k.c.doors[q], dx = D.x - k.ox, dz = D.z - k.oz, lx = dx * k.co - dz * k.si, lz = dx * k.si + dz * k.co, side = Math.abs(D.nx * k.co - D.nz * k.si) > 0.7;
      clear.push(side ? { x: lx, z: lz, hx: 1.3, hz: D.w / 2 + 0.1 } : { x: lx, z: lz, hx: D.w / 2 + 0.1, hz: 1.3 });
    }
    if (inside) { clear.push({ x: xl + 0.65, z: zs + 0.5, hx: 0.75, hz: 0.7 }); clear.push({ x: xl + 1.95, z: zs + (i ? 0 : 0.5), hx: 0.8, hz: 0.8 }); }
    furnish(k, h.fit?.[i] ?? 'empty', px0, px1, zb, d / 2 - T, y, !!h.part?.[i], i, clear);
    bulb(k, (px0 + px1) / 2, top, h.part?.[i] ? d / 4 : 0.2);
    if (h.part?.[i]) bulb(k, (px0 + px1) / 2, top, -d / 4);
    if (inside) bulb(k, xl + 0.7, top, zs + 0.45, 0.25, 0.7);
  }
  const R = P + n * FH; // roof level
  if (h.balcony) {
    const [bx, bw] = h.balcony, f = k.at(bx, P + FH, d / 2);
    f.box(0, -SLAB, 0.66, bw, SLAB, 1.12, 'concrete');
    rail(f.at(0, 0, 1.16), bw, look.wood, 0.95, 1);
    for (const s of [-1, 1]) { rail(f.at(s * (bw / 2 - 0.04), 0, 0.64, Math.PI / 2), 1.0, look.wood, 0.95, 1); f.deco(s * (bw / 2 - 0.15), -SLAB - 0.4, 0.3, 0.12, 0.42, 0.42, look.trim, { tint: 0.95 }); }
  }
  if (h.sign2) k.deco(0, P + FH + 2.42, d / 2 + 0.12, Math.min(w - 1, 5), 0.8, 0.12, 'signage', { text: h.sign2 });
  parapet(k, w, d, R, h.parapet ?? 'plain', look, h.year);
  if (inside && h.cabin !== false) cabin(k, w, d, R, n, look, xl, zb, zs);
  if (h.stair === 'out') {
    // straight flight up the right side wall to the roof, starting at the front
    const x = w / 2 + 0.15 + 0.66, rise = R;
    const run = rise / Math.tan(0.62), z1 = -d / 2 + 1.4;
    k.ramp(x, 0, z1 + run / 2, 1.3, rise, run, 'concrete', { rot: Math.PI, text: '#steps' });
    k.box(x, R - 0.16, z1 - 0.7, 1.3, 0.16, 1.4, 'concrete');
    k.box(x + 0.5, 0, z1 - 1.25, 0.24, R - 0.16, 0.24, 'concrete');
    rail(k.at(x, R, z1 - 1.36), 1.3); rail(k.at(x + 0.61, R, z1 - 0.7, Math.PI / 2), 1.4);
    k.prop('railslope', x + 0.62, 0, z1 + run, Math.PI, 1, { a: [run, rise], m: 'metal' });
    k.keepRect(x, z1 + run / 2, 1.3, run + 2, 0.6);
  }
  dressRoof(k, h.roof ?? '', w, d, R, inside && h.cabin !== false, h.stair === 'in' || h.stair === 'out');
  return { R, xl, zb, zs };
}

function parapet(k: K, w: number, d: number, y: number, kind: string, L: Look, year?: string) {
  const t = 0.18, h = 0.85, ow = w + 0.04, od = d + 0.04;
  k.box(0, y, od / 2 - t / 2, ow, h, t, L.wall);
  if (kind === 'broken') {
    k.box(-ow / 4, y, -od / 2 + t / 2, ow / 2, h, t, L.wall); k.box(ow / 4 + 0.7, y, -od / 2 + t / 2, ow / 2 - 1.4, 0.45, t, L.wall);
  } else k.box(0, y, -od / 2 + t / 2, ow, h, t, L.wall);
  // a gap at the back right lets people from an outside stair in and gives a way to drop off
  k.box(-ow / 2 + t / 2, y, 0, t, h, od - 2 * t, L.wall);
  k.box(ow / 2 - t / 2, y, 0.9, t, h, od - 2 * t - 1.8, L.wall);
  k.deco(0, y + h, od / 2 - t / 2, ow + 0.1, 0.07, t + 0.1, L.trim);
  k.deco(0, y + h, -od / 2 + t / 2, ow * (kind === 'broken' ? 0.5 : 1) + (kind === 'broken' ? 0 : 0.1), 0.07, t + 0.1, L.trim, kind === 'broken' ? { rot: 0 } : undefined);
  k.deco(-ow / 2 + t / 2, y + h, 0, t + 0.1, 0.07, od - 2 * t, L.trim);
  k.deco(ow / 2 - t / 2, y + h, 0.9, t + 0.1, 0.07, od - 2 * t - 1.8, L.trim);
  k.prop('cornice', 0, y - SLAB, 0, 0, 1, { a: [w, d], m: L.trim });
  if (kind === 'fancy') k.prop('pediment', 0, y + h, od / 2 - t / 2, 0, 1, { a: [Math.min(3.4, w * 0.5), 1.05], m: L.wall, t: year });
  if (kind === 'bars') k.prop('baluster', 0, y + h + 0.07, od / 2 - t / 2, 0, 1, { a: [ow, 0.32], m: L.trim });
}

function cabin(k: K, w: number, d: number, y: number, n: number, L: Look, xl: number, zb: number, zs: number) {
  const H = 2.45, two = n % 2 === 0, cw = (two ? 2.6 : 1.3) + 2 * T, cx = -w / 2 + cw / 2, z0 = -d / 2, z1 = zs + (two ? 0.02 : 0.3) + T, cd = z1 - z0, cz = (z0 + z1) / 2;
  const LL: Look = { ...L, signs: undefined, awn: undefined };
  // outer walls sit just inside the parapet line so the two never share a face
  k.box(cx, y, z0 + 0.2 + T / 2, cw - 0.04, H, T, L.wall);
  k.box(-w / 2 + 0.2 + T / 2, y, cz + 0.2, T, H, cd - 0.42 - T, L.wall);
  if (two) {
    k.box(xl + 2.6 + T / 2, y, cz + 0.2, T, H, cd - 0.42 - T, L.wall);
    k.box(xl + 0.65 - T / 2 + 0.1, y, z1 - T / 2, 1.3 + T - 0.2, H, T, L.wall); // closed half
    k.box(xl + 1.95, y + 2.15, z1 - T / 2, 1.3, H - 2.15, T, L.wall);
    k.prop('door', xl + 1.95, y, z1, 0, 1, { a: [1.3, 2.15, T, 1], m: L.wood });
    k.door(xl + 1.95, y, z1, 1.3);
  } else {
    const dz0 = zb + 0.02, dz1 = dz0 + 1.35;
    k.box(xl + 1.3 + T / 2, y, (dz1 + z1) / 2, T, H, z1 - dz1, L.wall);
    k.box(xl + 1.3 + T / 2, y + 2.15, (dz0 + dz1) / 2 + 0.1, T, H - 2.15, 1.15, L.wall);
    k.box(xl + 0.65 + 0.1, y, z1 - T / 2, 1.3 - 0.2, H, T, L.wall);
    k.at(xl + 1.3 + T, 0, (dz0 + dz1) / 2, Math.PI / 2).door(0, y, 0, 1.33);
  }
  k.box(cx, y + H, cz + 0.05, cw + 0.3, 0.16, cd + 0.25, 'concrete');
  k.prop('tank', cx, y + H + 0.16, cz - 0.6, 0.3, 1);
  bulb(k, xl + (two ? 1.95 : 0.65), y + H, zs - RUN / 2, 0.2, 0.7);
}

/** Floor sizes used to keep furniture out of doorways, [x, z] at scale 1. */
const FOOT: Record<string, [number, number]> = { counter: [2, 0.64], shelf: [1.6, 0.42], sacks: [1.7, 1.1], crate: [1, 1], stove: [1, 0.7], table: [1.5, 0.8], bench: [1.6, 0.36], bed: [1.1, 2], locker: [0.9, 0.5], desk: [1.5, 0.75], rack: [0.7, 0.8], boxes: [0.98, 0.92], barrel: [0.6, 0.6] };

function furnish(k: K, set: string, x0: number, x1: number, z0: number, z1: number, y: number, split: boolean, i: number, clear: Clear[]) {
  const r = k.r, cx = (x0 + x1) / 2, back = split ? 0.35 - 0.2 : z1;
  /** Slide the piece along the room until no doorway is blocked; leave it out when nothing fits. */
  const prop = (k2: K, name: string, x: number, yy: number, z: number, rot = 0, s = 1, o?: Parameters<typeof place>[7]) => {
    const [fx, fz] = FOOT[name], c = Math.abs(Math.cos(rot)), q = Math.abs(Math.sin(rot)), ex = ((fx * c + fz * q) * s) / 2, ez = ((fx * q + fz * c) * s) / 2;
    const zlo = split && z > 0.35 ? 0.46 : z0, zhi = split && z < 0.35 ? 0.24 : z1;
    const ok = (px: number, pz: number) => px - ex > x0 - 0.02 && px + ex < x1 + 0.02 && pz - ez > zlo - 0.02 && pz + ez < zhi + 0.02 && !clear.some((d) => Math.abs(px - d.x) < ex + d.hx && Math.abs(pz - d.z) < ez + d.hz);
    for (let n = 0; n < 60; n++) {
      const st = Math.ceil(n / 4) * 0.25, px = x + (n % 4 === 1 ? -st : n % 4 === 2 ? st : 0), pz = z + (n % 4 === 3 ? -st : n % 4 === 0 ? st : 0);
      if (!ok(px, pz)) continue;
      clear.push({ x: px, z: pz, hx: ex, hz: ez }); // pieces do not overlap each other either
      place(k2, name, px, yy, pz, rot, s, o);
      return;
    }
  };
  switch (set) {
    case 'shop':
      prop(k, 'counter', cx - 0.2, y, z1 - 1.75, 0, 1, { t: 'goods', a: [(r() * 5) | 0] });
      prop(k, 'shelf', x1 - 0.3, y, z1 - 1.5, -Math.PI / 2, 1, { a: [(r() * 9) | 0] });
      if (split) prop(k, 'shelf', x1 - 1.0, y, 0.68, 0, 1, { a: [(r() * 9) | 0] });
      prop(k, 'sacks', x1 - 1.0, y, z0 + 0.7, 0);
      prop(k, 'crate', x0 + (i ? 0.6 : 1.6), y, z0 + 0.6, 0.12, 0.8);
      k.loot(cx - 0.2, y, z1 - 2.7, 1); k.loot(x1 - 1.2, y, split ? -1.5 : z0 + 2, 1);
      break;
    case 'tea':
      prop(k, 'counter', x1 - 1.3, y, z1 - 1.5, 0, 1, { t: 'goods', a: [2] });
      prop(k, 'stove', x1 - 0.6, y, z1 - 2.6, -Math.PI / 2);
      prop(k, 'table', cx - 0.6, y, z1 - 2.9, 0.05, 0.9); prop(k, 'bench', cx - 0.6, y, z1 - 3.8, 0.02);
      if (split) { prop(k, 'sacks', x1 - 1.1, y, z0 + 0.75, 0); k.loot(cx, y, z0 + 1.6, 1); }
      k.loot(x1 - 1.3, y, z1 - 2.4, 1);
      break;
    case 'home':
      prop(k, 'bed', x1 - 0.62, y, z1 - 1.4, 0, 1, { a: [(r() * 4) | 0] });
      prop(k, 'locker', x1 - 0.6, y, back === z1 ? z0 + 0.35 : 0.68, 0, 1, { m: 'woodDark' });
      if (split) { prop(k, 'table', x1 - 1.1, y, z0 + 0.75, 0); k.loot(cx + 0.3, y, z0 + 1.7, 2); }
      k.loot(x1 - 1.9, y, z1 - 1.3, i ? 2 : 1);
      break;
    case 'office':
      prop(k, 'desk', cx + 0.5, y, z1 - 2.1, 0); prop(k, 'rack', x1 - 0.5, y, z1 - 0.6, -Math.PI / 2, 1, { a: [1] });
      prop(k, 'locker', x1 - 0.35, y, z0 + 1.2, -Math.PI / 2);
      if (split) { prop(k, 'boxes', x1 - 0.8, y, z0 + 0.7, 0.2); k.loot(cx, y, z0 + 1.6, 2); }
      k.loot(cx + 0.5, y, z1 - 3.0, 2);
      break;
    case 'store':
      prop(k, 'sacks', x1 - 1.0, y, z0 + 0.7, 0); prop(k, 'sacks', x1 - 0.7, y, z1 - 1.4, Math.PI / 2);
      prop(k, 'crate', cx, y, z0 + 0.7, 0.1); prop(k, 'boxes', cx - 0.4, y, z1 - 1.2, -0.3);
      prop(k, 'barrel', x1 - 0.5, y, 0.95);
      k.loot(cx, y, split ? -1.4 : z0 + 2, 1); k.loot(cx + 0.6, y, z1 - 2.5, 1);
      break;
  }
}

function dressRoof(k: K, s: string, w: number, d: number, y: number, cab: boolean, reach: boolean) {
  const r = k.r;
  if (s.includes('t')) { place(k, 'tank', w / 2 - 1.2, y, -d / 2 + 2.6, 0.4); }
  if (s.includes('l')) k.prop('laundry', cab ? 0.9 : -w / 2 + 0.6, y, d / 2 - 1.5, 0, 1, { a: [cab ? w / 2 - 1.5 : w - 1.2, (r() * 9) | 0] });
  if (s.includes('a')) k.prop('antenna', w / 2 - 0.5, y, d / 2 - 0.5, r() * 6, 1);
  if (s.includes('r')) for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1]]) k.prop('rebar', sx * (w / 2 - 0.28), y + 0.85, sz * (d / 2 - 0.28), 0, 1);
  if (s.includes('p')) k.prop('pots', 0.4, y, d / 2 - 0.5, 0, 1, { a: [Math.min(3.4, w / 2 - 1)] });
  if (s.includes('c')) { place(k, 'crate', w / 2 - 1.1, y, d / 2 - 1.2, 0.3); place(k, 'boxes', w / 2 - 2.3, y, d / 2 - 1, -0.2); }
  if (reach) k.loot(w / 2 - 1.6, y, 0, s.includes('3') ? 3 : 2);
}

/** Closed building: one solid body with a dressed face. bays: S closed shutter shop, X shuttered window, O niche, D closed door. */
export function block(k0: K, w: number, d: number, h: number, L0: Look, front: string[], side = '', o: { parapet?: boolean; tint?: number; fancy?: string; roof?: string } = {}) {
  const k = k0.at(0, 0, 0, 0, o.tint ?? k0.tint), L = { ...L0, signs: L0.signs?.slice() };
  k.keepRect(0, 0, w, d, 1.2);
  k.deco(0, 0, 0, w + 0.24, 0.3, d + 0.24, 'concreteDark');
  k.box(0, 0, 0, w, h, d, L.wall);
  k.deco(0, h, 0, w - 0.3, 0.03, d - 0.3, 'concrete');
  const face = (f: K, fw: number, rows: string[]) => rows.forEach((bays, i) => {
    const n = bays.length, bw = fw / n, y = 0.25 + i * FH;
    for (let q = 0; q < n; q++) {
      const x = -fw / 2 + bw * (q + 0.5), c = bays[q];
      if (c === 'X') f.prop('win', x, y + 0.95, 0, 0, 1, { a: [Math.min(1.2, bw - 0.5), 1.35, 0, 1], m: L.wood });
      else if (c === 'O') f.prop('niche', x, y + 0.4, 0, 0, 1, { a: [Math.min(1.2, bw - 0.4), 2], m: L.trim });
      else if (c === 'D') f.prop('door', x, y, 0, 0, 1, { a: [1.3, 2.2, 0, 9], m: L.wood });
      else if (c === 'S') {
        f.prop('shop', x, y, 0, 0, 1, { a: [Math.min(2.7, bw - 0.36), 2.3, 0, 1], m: L.wood });
        const sg = L.signs?.shift();
        if (sg) f.deco(x, y + 2.4, 0.09, Math.min(bw - 0.12, 3.2), 0.62, 0.1, 'signage', { text: sg });
      }
    }
    if (i) f.deco(0, y - 0.2, 0.03, fw + 0.06, 0.16, 0.08, L.trim);
  });
  face(k.at(0, 0, d / 2), w, front);
  if (side) { face(k.at(-w / 2, 0, 0, -Math.PI / 2), d, [side, side].slice(0, front.length)); face(k.at(w / 2, 0, 0, Math.PI / 2), d, [side, side].slice(0, front.length)); }
  k.prop('cornice', 0, h - 0.2, 0, 0, 1, { a: [w, d], m: L.trim });
  if (o.parapet !== false) {
    const t = 0.18, ph = 0.7;
    k.box(0, h, d / 2 - t / 2, w, ph, t, L.wall); k.box(0, h, -d / 2 + t / 2, w, ph, t, L.wall);
    k.box(-w / 2 + t / 2, h, 0, t, ph, d - 2 * t, L.wall); k.box(w / 2 - t / 2, h, 0, t, ph, d - 2 * t, L.wall);
    if (o.fancy) k.prop('pediment', 0, h + ph, d / 2 - t / 2, 0, 1, { a: [Math.min(3.2, w * 0.5), 1], m: L.wall, t: o.fancy });
  }
  if (o.roof?.includes('r')) for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.prop('rebar', sx * (w / 2 - 0.25), h + 0.7, sz * (d / 2 - 0.25), 0, 1);
  if (o.roof?.includes('t')) place(k, 'tank', -w / 2 + 1.2, h, -d / 2 + 1.2, 0.2);
  if (o.roof?.includes('l')) k.prop('laundry', -w / 2 + 0.6, h, 0.3, 0, 1, { a: [w - 1.2, 3] });
}
