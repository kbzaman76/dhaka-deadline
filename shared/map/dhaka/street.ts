import type { Ctx } from '../structures/kit';
import { K } from '../structures/kit';
import { CITY_AREAS } from './areas';
import { MAP_HX, MAP_HZ, STREET_Y } from './frame';
import { FOOTPATH, type CityGround } from './ground';
import { metroWays } from './landmarks/metro';
import { getPlan, type Bld } from './plan';
import { BUSY, thing, type Thing } from './street-things';
import { Lanes, type At, type Line } from './street-lanes';
import { metroAt, metroNear, STATIONS } from './train-path';
import { MEDIAN, medians } from './trees';

/** What a district sells and parks. foot: beside the road, lane: on it, small: into the narrow streets. */
interface Mood { foot: string[]; lane: string[]; small: string[] }
const MOODS: Record<string, Mood> = {
  campus: { foot: ['tong', 'fuchka', 'cycles', 'jhalmuri', 'books', 'moto', 'pitha', 'tong', 'coconuts', 'flowers'], lane: ['car', 'bus', 'rickshaw', 'cng', 'moto', 'micro', 'car', 'van', 'minibus'], small: ['rickshaw', 'cycles', 'tong', 'moto', 'cng', 'van', 'sacks'] },
  park: { foot: ['jhalmuri', 'fuchka', 'coconuts', 'tong', 'cane', 'pitha', 'blocks', 'pallets'], lane: ['car', 'bus', 'micro', 'cng', 'rickshaw', 'jeep', 'car', 'minibus'], small: ['rickshaw', 'car', 'cng'] },
  office: { foot: ['tong', 'news', 'cobbler', 'moto', 'baskets', 'pallets', 'keys', 'coconuts', 'jars', 'sacks', 'tong'], lane: ['bus', 'car', 'micro', 'jeep', 'minibus', 'rickshaw', 'delivery', 'cng', 'car', 'pickup'], small: ['rickshaw', 'moto', 'van', 'pallets', 'tong', 'cartons', 'cng', 'sacks', 'baskets', 'van'] },
  market: { foot: ['clothes', 'baskets', 'cartons', 'keys', 'clothes', 'cobbler', 'tong', 'cane', 'sacks', 'coconuts'], lane: ['bus', 'pickup', 'rickshaw', 'van', 'minibus', 'cng', 'delivery', 'car', 'micro'], small: ['van', 'rickshaw', 'cartons', 'clothes', 'bales', 'rickshaw', 'tong', 'baskets', 'moto'] },
  press: { foot: ['bales', 'tong', 'cartons', 'moto', 'bales', 'jars', 'pallets', 'sacks', 'cane'], lane: ['minibus', 'van', 'pickup', 'rickshaw', 'delivery', 'car', 'bus', 'micro'], small: ['van', 'bales', 'rickshaw', 'moto', 'cartons', 'tong', 'van', 'cng', 'bricks', 'sacks', 'pallets', 'van'] },
};
const MOOD_AT: Record<string, keyof typeof MOODS> = { shahbagh: 'campus', ramna: 'park', udyan: 'park', tsc: 'campus', kolabhaban: 'campus', shaheedminar: 'campus', curzon: 'campus', highcourt: 'office', secretariat: 'office', paltan: 'office', baitul: 'market', stadium: 'market', fakirapool: 'press', motijheel: 'office' };
/** Things that crowd together where people meet: area, reach, what in a row on the footpath. */
const CROWDS: [string, number, string[][]][] = [
  ['tsc', 62, [['tong', 'bench', 'tong', 'fuchka', 'jhalmuri'], ['tong', 'pitha', 'tong', 'cycles'], ['fuchka', 'fuchka', 'coconuts'], ['books', 'books', 'cycles'], ['flowers', 'tong', 'bench']]],
  ['shahbagh', 58, [['flowers', 'flowers', 'flowers', 'flowers', 'flowers'], ['flowers', 'flowers', 'flowers', 'jars'], ['books', 'books', 'news'], ['tong', 'bench', 'tong', 'jhalmuri'], ['tong', 'cobbler', 'fuchka']]],
  ['paltan', 60, [['books', 'news', 'books', 'news'], ['tong', 'tong', 'bench', 'cobbler'], ['moto', 'moto'], ['clothes', 'keys', 'baskets'], ['tong', 'cane', 'jars']]],
  ['fakirapool', 62, [['bales', 'bales', 'pallets', 'tong'], ['tong', 'bench', 'jars', 'cartons'], ['bales', 'sacks', 'moto'], ['tong', 'cane', 'baskets']]],
  ['motijheel', 74, [['tong', 'bench', 'tong', 'jars'], ['baskets', 'baskets', 'coconuts', 'cane'], ['pallets', 'pallets', 'tong', 'cobbler'], ['news', 'keys', 'news'], ['moto', 'moto', 'moto'], ['tong', 'pitha', 'sacks']]],
  ['highcourt', 80, [['tong', 'bench', 'tong', 'cobbler'], ['news', 'tong', 'coconuts'], ['fuchka', 'jhalmuri', 'tong'], ['baskets', 'cane']]],
  ['stadium', 74, [['clothes', 'clothes', 'clothes', 'clothes'], ['clothes', 'clothes', 'keys', 'cartons'], ['cartons', 'cartons', 'tong'], ['clothes', 'cobbler', 'clothes'], ['baskets', 'cane', 'coconuts']]],
  ['baitul', 56, [['clothes', 'clothes', 'keys', 'baskets'], ['baskets', 'coconuts', 'tong'], ['clothes', 'cobbler', 'tong']]],
  ['secretariat', 74, [['tong', 'bench', 'news'], ['moto', 'moto'], ['coconuts', 'jhalmuri', 'tong']]],
  ['curzon', 66, [['tong', 'bench', 'books'], ['cycles', 'jhalmuri', 'tong']]],
  ['shaheedminar', 60, [['tong', 'bench', 'flowers'], ['cycles', 'fuchka', 'jhalmuri']]],
  ['kolabhaban', 62, [['tong', 'cycles', 'cycles'], ['books', 'fuchka', 'jhalmuri']]],
  ['ramna', 100, [['fuchka', 'jhalmuri', 'coconuts', 'tong'], ['pitha', 'tong', 'bench']]],
  ['udyan', 110, [['fuchka', 'coconuts', 'jhalmuri'], ['tong', 'bench', 'pitha']]],
];
const BANNERS = ['{8f2f28,ffe9a8}পৌষ মেলা ও পিঠা উৎসব', '{1f5f7a,ffffff}শীতকালীন বইমেলা', '{2c6a4a,fff3cf}ভর্তি চলছে • জোনাকি কোচিং', '{c99a2a,3a1f14}শীতবস্ত্র ও হস্তশিল্প মেলা', '{5b3f78,ffffff}মডেল টেস্ট • সাঁকো একাডেমি'];
/** Footbridges that really stand there (OpenStreetMap), by the two ends of the deck. */
const BRIDGES: [number, number, number, number][] = [[-463, -239, -461, -252], [12, 107, 12, 119], [206, 110, 206, 101], [-232, -92, -252, -92], [37, -227, 37, -215], [604, 243, 616, 246], [576, -281, 583, -288]];

/** Which parts of the map are the street's own (for the checks in dev/street-check.ts). */
export const OWN = { from: 0, to: 0 };
/** Street life that stands still: tea stalls, buses in the jam, rickshaws, hawkers, poles and wires. */
export function street(c: Ctx, free: (x: number, z: number, r: number) => boolean): void {
  const g = c.terrain as unknown as CityGround, plan = getPlan(), r = c.rng, L = new Lanes(plan, g, free), o: At = { x: 0, z: 0, dx: 0, dz: 1 };
  const area = (x: number, z: number) => { let b = CITY_AREAS[0], bd = 1e9; for (const a of CITY_AREAS) { const d = Math.hypot(a.x - x, a.z - z) / Math.max(40, a.r); if (d < bd) { bd = d; b = a; } } return b; };
  const pick = <T>(l: readonly T[]): T => l[Math.floor(r() * l.length)];

  // ---- rooms that stay empty
  for (const d of c.doors) L.mark(d.x, d.z, d.w / 2 + 0.35, 2.3, Math.atan2(d.nx, d.nz), 1);
  const MED = medians(); for (const m of MED) { L.mark(m.x, m.z, m.half + 0.2, 0.5, m.rot, 1); L.taken(m.x, m.z, m.half, MEDIAN.w + 0.03, m.rot); }
  for (const S of STATIONS) { const m = metroAt(S.s, { x: 0, z: 0, tx: 1, tz: 0 }); for (const w of metroWays(S.id)) { const X = w.foot - w.climb * 2.4, Z = w.z; L.mark(m.x + m.tx * X - m.tz * Z, m.z + m.tz * X + m.tx * Z, 2.6, w.width / 2 + 0.5, Math.atan2(-m.tz, m.tx), 1); } }

  // ---- putting one thing down
  const set = (t: Thing, x: number, z: number, rot: number, y = g.height(x, z)) => {
    const co = Math.cos(rot), si = Math.sin(rot), bx = t.bx ?? 0, bz = t.bz ?? 0, k = new K(c, area(x, z).id, x - bx * co - bz * si, y, z + bx * si - bz * co, rot);
    k.prop(t.k === 'books' ? 'campus-books' : 'street-' + t.k, 0, 0, 0, 0, 1, { a: t.a, t: t.t });
    for (const [px, py, pz, sx, sy, sz, m, soft] of t.body) k.hide(px, py, pz, sx, sy, sz, m, { soft });
    return k;
  };
  /** On the carriageway at the kerb (side 1 left, -1 right). across: standing at right angles to it. */
  const park = (l: Line, s: number, side: number, t: Thing, across = false, gap = 1.15): K | null => {
    const hs = across ? t.hx : t.hz, hu = across ? t.hz : t.hx; if (!L.straight(l, s, hs)) return null; L.at(l, s, o); const { x, z, dx, dz } = o;
    const go = l.one || side > 0 ? 1 : -1, lx = dz * side, lz = -dx * side, rot = (across ? Math.atan2(-lx, -lz) : Math.atan2(dx * go, dz * go)) + (r() - 0.5) * (across ? 0.12 : 0.05);
    for (const inset of side > 0 || !l.one ? [0.14] : [0.3, 0.75]) { const u = l.w / 2 - inset - hu, X = x + lx * u, Z = z + lz * u; if (Math.hypot(...near2(X, Z)) < 1 || !L.put(X, Z, t.hx, t.hz, rot, { gap })) continue; return set(t, X, Z, rot, STREET_Y); }
    return null;
  };
  const near2 = (x: number, z: number): [number, number] => (Math.abs(x) > MAP_HX - 5 || Math.abs(z) > MAP_HZ - 5 ? [0, 0] : [9, 9]);
  /** On the footpath: at the kerb looking at the houses, or against the houses looking at the road; in a lane without footpath along its edge. */
  const stand = (l: Line, s: number, side: number, t: Thing, wall = false, gap = 0.3, yard = r() < 0.35): K | null => {
    const F = FOOTPATH[l.c]; if (s - t.hx < 0.3 || s + t.hx > l.len - 0.3 || !L.straight(l, s, t.hx)) return null; L.at(l, s, o); const { x, z, dx, dz } = o, lx = dz * side, lz = -dx * side; if (Math.abs(x) > MAP_HX - 6 || Math.abs(z) > MAP_HZ - 6) return null;
    if (!F) { const rot = Math.atan2(-lx, -lz); for (const e of [0.35, -0.04]) { const u = l.w / 2 + e - t.hz, X = x + lx * u, Z = z + lz * u; if (g.sd(g.foot, X, Z) > 0.9 && L.put(X, Z, t.hx, t.hz, rot, { gap })) return set(t, X, Z, rot, STREET_Y); } return null; }
    const behind = () => { const u = l.w / 2 + F + 0.12 + t.hz, X = x + lx * u, Z = z + lz * u, rot = Math.atan2(-lx, -lz); return g.sd(g.road, X, Z) > 2 && L.put(X, Z, t.hx, t.hz, rot, { gap, strict: true }) ? set(t, X, Z, rot) : null; }, edge = () => {
      if (t.hz * 2 + 0.1 + 1.14 > F + 0.02) return null; const u = wall ? l.w / 2 + F - t.hz - 0.04 : l.w / 2 + Math.min(0.16, F - 1.14 - t.hz * 2) + t.hz, X = x + lx * u, Z = z + lz * u; if (g.sd(g.road, X, Z) < t.hz) return null;
      const rot = wall || t.k === 'rickshaw' || turnRound ? Math.atan2(-lx, -lz) : Math.atan2(lx, lz); return L.put(X, Z, t.hx, t.hz, rot, { gap, foot: { l, s, side, half: t.hx }, strict: true }) ? set(t, X, Z, rot) : null;
    };
    return yard ? behind() ?? edge() : edge() ?? behind();
  };
  let turnRound = false; // a row of stalls looks at the road or at the houses, all of it
  const loot = (k: K, x: number, z: number, tier: 1 | 2, y = 0) => k.loot(x, y, z, tier);
  /** Can one walk beside the road on this side? */
  const kerb = (l: Line, s: number, side: number) => { if (!FOOTPATH[l.c]) return true; L.at(l, s, o); const u = (l.w / 2 + 1.3) * side; return g.sd(g.road, o.x + o.dz * u, o.z - o.dx * u) > 1; };

  let rays: ReturnType<typeof buildings> | null = null; const houses = () => (rays ??= buildings(plan.buildings));
  OWN.from = c.parts.length; bridges(); crowds(); stops(); jams(); stands(); traffic(); poles(); lamps(); works(); cover(); edges(); trifles(); overhead(); OWN.to = c.parts.length;

  // ---- footbridges
  function bridges() {
    for (const [ax, az, bx, bz] of BRIDGES) {
      const l0 = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l0, dz = (bz - az) / l0, mx = (ax + bx) / 2, mz = (az + bz) / 2, w = 1.1, H = 5.5, run = 7.4, rot = Math.atan2(-dz, dx); let done = false;
      for (let k = 0; k < 15 && !done; k++) { // slide it along the road until both stairs find room
        const off = Math.ceil(k / 2) * (k % 2 ? 2 : -2), cx = mx - dz * off, cz = mz + dx * off, reach = (d: number) => { let t = 2; while (t < 20 && g.sd(g.road, cx + dx * t * d, cz + dz * t * d) < 0.02) t += 0.04; return t; };
        const e0 = reach(-1), e1 = reach(1); if (e0 > 19 || e1 > 19) continue; const len = e0 + e1 + 2 * w, X = cx + (dx * (e1 - e0)) / 2, Z = cz + (dz * (e1 - e0)) / 2, W = (x: number, z: number): [number, number] => [X + x * dx - z * dz, Z + x * dz + z * dx];
        const room = (e: number, s: number) => { const [fx, fz] = W(e * (len / 2 - w / 2), s * (run / 2)), [qx, qz] = W(e * (len / 2 - w / 2), s * (w / 2 + run + 1.2)), past = [-1.4, 0, 1.4, 2.8, 4.2, 5.6, 7, 8.4, 9.4].every((t) => L.free(...W(e * (len / 2 + 0.6), s * t), 0.57)); return past && !L.hits(fx, fz, w / 2, run / 2 + w / 2, rot, 0.1) && L.clear(fx, fz, w / 2, run / 2 + w / 2, rot) && L.free(qx, qz, 0.6) && g.sd(g.road, fx, fz) > w / 2 - 0.1 && g.sd(g.road, ...W(e * (len / 2 - w / 2), s * (run + w / 2))) > 0.4; };
        const sa = [1, -1].find((s) => room(-1, s)), sb = [1, -1].find((s) => room(1, s)); if (!sa || !sb) continue; done = true;
        const y = g.height(...W(-len / 2 + w / 2, sa * 3)), q = new K(c, area(X, Z).id, X, y, Z, rot); q.prop('street-bridge', 0, 0, 0, 0, 1, { a: [len, H, w, sa, sb, run], t: '{2b5f48,ffffff}ফুটওভার ব্রিজ ব্যবহার করুন' });
        q.hide(0, H - 0.5, 0, len, 0.5, w, 'metal'); for (const s of [-1, 1]) { const a = sa === s ? w : 0, b = sb === s ? w : 0; q.hide((a - b) / 2, H, s * (w / 2 - 0.03), len - a - b, 1.1, 0.06, 'metal', { soft: true }); } for (const e of [-1, 1]) q.hide(e * (len / 2 - 0.03), H, 0, 0.06, 1.1, w, 'metal', { soft: true });
        for (const [e, s] of [[-1, sa], [1, sb]] as const) {
          const f = q.at(e * (len / 2 - w / 2), 0, s * (w / 2 + run), s > 0 ? Math.PI : 0), n = 4; // from the foot toward the deck along +Z
          for (let i = 0; i < n; i++) f.ramp(0, (H * i) / n, (run * (i + 0.5)) / n, w, H / n, run / n, 'metal', { tint: -1 });
          for (const h of [-1, 1]) for (let i = 0; i < 3; i++) f.hide(h * (w / 2 - 0.03), (H * i) / 3 + 0.35, (run * (i + 0.5)) / 3, 0.06, H / 3 + 0.75, run / 3, 'metal', { soft: true });
          for (const h of [-1, 1]) q.hide(e * (len / 2 - w / 2) + h * (w / 2 - 0.12), 0, -s * (w / 2 - 0.12), 0.2, H - 0.5, 0.2, 'metal');
          const [fx, fz] = W(e * (len / 2 - w / 2), s * (run / 2)); L.mark(fx, fz, w / 2, run / 2 + w / 2, rot); const [mx2, mz2] = W(e * (len / 2 - w / 2), s * (w / 2 + run + 1.2)); L.mark(mx2, mz2, w / 2 + 0.3, 1.2, rot, 1);
        }
      }
    }
  }
  // ---- rows of stalls where people meet
  function crowds() {
    for (const [id, R, rows] of CROWDS) {
      const A = CITY_AREAS.find((a) => a.id === id)!, spots: [Line, number, number, number][] = [];
      for (const l of L.near(A.x, A.z, R)) if (FOOTPATH[l.c]) for (let s = Math.max(4, l.za); s < l.len - Math.max(4, l.zb); s += 4) { L.at(l, s, o); const d = Math.hypot(o.x - A.x, o.z - A.z); if (d < R) for (const side of [1, -1]) if (kerb(l, s, side)) spots.push([l, s, side, d + r() * R * 0.7]); }
      spots.sort((p, q) => p[3] - q[3]); const used: [number, number][] = [];
      for (const row of rows) { let i = 0; for (const [l, s0, side] of spots) { // a row that finds no room for all goes on at the next spot
        L.at(l, s0, o); const { x, z } = o; if (used.some(([a, b]) => Math.hypot(a - x, b - z) < 15)) continue; let s = s0, n = 0; turnRound = r() < 0.45; const yard = r() < 0.5;
        for (; i < row.length; i++) { const name = row[i], t = thing(name, r); s += t.hx; const k = stand(l, s, side, t, false, 0.3, yard) ?? (s += 0.6, stand(l, s, side, t, false, 0.3, yard)); if (!k) break; n++; s += t.hx + 0.42; if (name === 'tong' && n === 1) loot(k, 1.5, -0.1, 1); }
        if (n) used.push([x, z]); if (i >= row.length) break;
      } }
    }
  }
  // ---- bus stops: a roof, and a bus or two that will not leave
  function stops() {
    const open = new Set<string>();
    // two double-deckers on the big roads, where they are seen from far
    for (const id of ['motijheel', 'shahbagh', 'highcourt']) {
      const A = CITY_AREAS.find((a) => a.id === id)!, w: [Line, number, number][] = []; for (const l of L.near(A.x, A.z, 170)) if (l.w > 6 && l.one) for (let s = l.za + 7; s < l.len - l.zb - 7; s += 5) { L.at(l, s, o); const d = Math.hypot(o.x - A.x, o.z - A.z); if (d > 24 && d < 170) w.push([l, s, d]); }
      w.sort((a, b) => a[2] - b[2]); for (const [l, s] of w) { const t = thing('decker', r); if (park(l, s, 1, t) ?? park(l, s, -1, t)) break; }
    }
    const hold = (l: Line, s: number) => { const A = area(o.x, o.z), first = !open.has(A.id) && Math.hypot(A.x - o.x, A.z - o.z) < 170, k = first ? park(l, s, 1, thing('openbus', r)) ?? park(l, s, -1, thing('openbus', r)) : null; if (k) { open.add(A.id); loot(k, 0.15, -3.1, 2, 0.5); loot(k, 0.2, 1.2, 1, 0.5); return true; } return !!(park(l, s, 1, thing(r() < 0.6 ? 'bus' : 'minibus', r)) ?? park(l, s, -1, thing('minibus', r))); };
    for (const q of plan.poi) {
      if (q.k !== 'bus_stop') continue; let best: [Line, number, number] | null = null, bd = 16;
      for (const l of L.near(q.x, q.z, 16)) if (l.c <= 2) for (let s = l.za + 3; s < l.len - l.zb - 3; s += 3) { L.at(l, s, o); const d = Math.hypot(o.x - q.x, o.z - q.z); if (d < bd && kerb(l, s, 1)) { bd = d; best = [l, s, 1]; } }
      if (!best) continue; const [l, s] = best;
      for (const e of [0, 4, -4, 8, -8]) { const t = thing('shelter', r, r() < 0.5 ? 3.4 : 2.6), k = shelter(l, s + e, t); if (k) { L.at(l, s + e, o); if (l.w > 6) hold(l, s + e - 9) || hold(l, s + e + 9); break; } }
    }
    // every district gets one bus with its door open
    for (const A of CITY_AREAS) { if (open.has(A.id)) continue; const w: [Line, number, number][] = []; for (const l of L.near(A.x, A.z, 170)) if (l.w > 6 && l.one) for (let s = l.za + 6; s < l.len - l.zb - 6; s += 5) { L.at(l, s, o); const d = Math.hypot(o.x - A.x, o.z - A.z); if (d < 170) w.push([l, s, d]); } w.sort((a, b) => a[2] - b[2]); for (const [l, s] of w) { const t = thing('openbus', r), k = park(l, s, -1, t) ?? park(l, s, 1, t); if (k) { open.add(A.id); loot(k, 0.15, -3.1, 2, 0.5); loot(k, 0.2, 1.2, 1, 0.5); break; } } }
  }
  function shelter(l: Line, s: number, t: Thing): K | null { // stands on the kerb, open to the road
    const F = FOOTPATH[l.c]; if (F < 2.4 || s < l.za + 2 || s > l.len - l.zb - 2 || !L.straight(l, s, t.hx)) return null; L.at(l, s, o); const lx = o.dz, lz = -o.dx, u = l.w / 2 + 0.72 + t.hz, X = o.x + lx * u, Z = o.z + lz * u;
    return L.put(X, Z, t.hx, t.hz, Math.atan2(-lx, -lz), { gap: 0.6, foot: { l, s, side: 1, half: t.hx }, strict: true }) ? set(t, X, Z, Math.atan2(-lx, -lz)) : null;
  }
  // ---- queues before the big crossings, signals and the police box
  function jams() {
    const big: { x: number; z: number; n: Set<string>; arms: [Line, 0 | 1][] }[] = [];
    for (const l of L.lines) if (l.c <= 1) for (const e of [0, 1] as const) { const x = e ? l.p[l.p.length - 2] : l.p[0], z = e ? l.p[l.p.length - 1] : l.p[1]; if ((e ? l.zb : l.za) < 1 || Math.abs(x) > MAP_HX - 25 || Math.abs(z) > MAP_HZ - 25) continue; let b = big.find((q) => Math.hypot(q.x - x, q.z - z) < 26); if (!b) big.push((b = { x, z, n: new Set(), arms: [] })); b.arms.push([l, e]); if (l.len > 24) b.n.add(l.name || String(l.id)); }
    for (const b of big) {
      if (b.n.size < 3 || b.arms.filter(([l]) => l.len > 24).length < 4) continue; let sig = 0;
      for (const [l, e] of b.arms) {
        if (l.len < 26 || (l.one && e === 0)) continue; const stop = e ? l.len - l.zb : l.za, d = e ? -1 : 1; let s = stop + d * 1.5; const end = Math.min(l.len - l.za - l.zb, 38 + r() * 26);
        if (sig < 4 && l.one) { L.at(l, stop + d * 0.6, o); const u = l.w / 2 + 0.34, X = o.x + o.dz * u, Z = o.z - o.dx * u, rot = Math.atan2(-o.dx, -o.dz); if (g.sd(g.road, X, Z) > 0.15 && !L.hits(X, Z, 0.12, 0.12, 0, 0.3) && free(X, Z, 0.3) && Math.abs(metroNear(X, Z).u) > 6) { sig++; const k = new K(c, area(X, Z).id, X, g.height(X, Z), Z, rot); k.prop('street-signal', 0, 0, 0, 0, 1, { a: [2.6] }); k.hide(0, 0, 0, 0.18, 5.4, 0.18, 'metal'); L.mark(X, Z, 0.12, 0.12, 0); } }
        if (!l.one || l.w < 6) continue;
        const mood = MOODS[MOOD_AT[area(b.x, b.z).id]], mix = ['bus', 'car', 'minibus', 'car', 'micro', 'cng', 'jeep', ...mood.lane]; let big1 = r() < 0.6;
        while (Math.abs(s - stop) < end) { const name = big1 ? (r() < 0.12 ? 'decker' : 'bus') : pick(mix), t = thing(name, r); big1 = false; s += d * t.hz; if (park(l, s, -1, t, false, 1.2)) { s += d * (t.hz + 1.3 + r() * 1.6); if (t.hx > 1 && r() < 0.7) park(l, s - d * (t.hz + 3 + r() * 2), 1, thing('rickshaw', r)); } else s += d * (r() * 2 + 1); }
      }
      let done = false; for (const [l, e] of b.arms) { if (done) break; for (const q of [3, 5.5, 8]) { const s = e ? l.len - l.zb - q : l.za + q; if (s < 2 || s > l.len - 2) continue; for (const side of [1, -1]) if (!done && kerb(l, s, side) && corner(l, s, side)) done = true; } }
    }
  }
  function corner(l: Line, s: number, side: number) { const t = thing('policebox', r); L.at(l, s, o); const lx = o.dz * side, lz = -o.dx * side; for (const e of [0.1, FOOTPATH[l.c] + 0.6]) { const u = l.w / 2 + e + t.hz, X = o.x + lx * u, Z = o.z + lz * u, rot = Math.atan2(-lx, -lz); if (Math.abs(metroNear(X, Z).u) > 5 && L.put(X, Z, t.hx, t.hz, rot, { gap: 0.8, strict: true, foot: e < 1 ? { l, s, side, half: t.hx } : undefined })) { set(t, X, Z, rot); return true; } } return false; }
  // ---- rickshaws and motorbikes standing side by side
  function stands() {
    for (const A of CITY_AREAS) {
      const w: [Line, number, number, number][] = []; for (const l of L.near(A.x, A.z, 125)) if (l.w >= 5.5) for (let s = l.za + 4; s < l.len - l.zb - 4; s += 6) { L.at(l, s, o); const d = Math.hypot(o.x - A.x, o.z - A.z); if (d < 125) w.push([l, s, 1, d * (0.6 + r())]); }
      w.sort((a, b) => a[3] - b[3]); let n = 0; const got: [number, number][] = [];
      for (const [l, s0, side] of w) { if (n >= (MOOD_AT[A.id] === 'park' ? 1 : 2)) break; L.at(l, s0, o); const { x, z } = o; if (got.some(([a, b]) => Math.hypot(a - x, b - z) < 55)) continue; const m = 3 + Math.floor(r() * 4); let s = s0, k = 0; const v = Math.floor(r() * 6); for (let i = 0; i < m; i++) { const t = thing('rickshaw', r); t.a = [r() < 0.8 ? 1 : 0, (v + i) % 6, t.a[2]]; if (park(l, s, side, t, true, 0.12)) k++; else if (i === 1 && !k) break; s += 1.12; } if (k) { got.push([x, z]); if (k > 2) n++; } }
    }
  }
  // ---- the rest of the traffic: knots of two to five that have not moved for a while, on one side of the road, then on the other
  function traffic() {
    for (const l of L.lines) {
      if (l.w < 5 || l.c > 2 || l.len < 20) continue; let s = l.za + 1 + r() * 9;
      while (s < l.len - l.zb - 2) {
        L.at(l, s, o); const A = area(o.x, o.z), d = Math.hypot(A.x - o.x, A.z - o.z), M = MOODS[MOOD_AT[A.id]], dense = d < 150, side = Math.floor(s / 42 + l.id * 0.37) % 2 ? 1 : -1; let n = l.c === 2 ? 2 : 2 + Math.floor(r() * (dense ? 4 : 2)), miss = 0;
        while (n > 0 && miss < 3 && s < l.len - l.zb - 2) { const t = thing(pick(M.lane), r); if (t.k === 'moto' || (l.c === 2 && t.hx > 1)) { n--; continue; } s += t.hz; if (park(l, s, l.one ? side : side, t, false, 1.2)) { n--; s += t.hz + 1.25 + r() * 1.5; } else { s -= t.hz - 0.8; miss++; } }
        s += (dense ? 11 : 24) + r() * (dense ? 14 : 30);
      }
    }
  }
  // ---- electric poles with their cables, all along one side
  function poles() {
    const all: { x: number; y: number; z: number; h: number }[] = [], B = houses(), links = new Set<number>(), pair = (i: number, j: number) => (i < j ? i * 4096 + j : j * 4096 + i);
    const wire = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, n: number) => c.props.push({ k: 'street-cables', x: ax, y: ay, z: az, rot: 0, s: 1, a: [bx - ax, by - ay, bz - az, Math.round(r() * 90) / 10, n] });
    const open = (ax: number, az: number, bx: number, bz: number) => { const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 2.2); for (let i = 1; i < n; i++) if (!free(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, 0.12)) return false; return true; };
    for (const l of L.lines) {
      if (l.len < 16 || (l.c === 0 && l.id % 5 < 3) || (l.c === 1 && l.id % 5 < 2) || (l.c === 3 && l.len < 30 && l.id % 2)) continue; const side = l.one ? 1 : l.id % 2 ? 1 : -1; let last = -1, s = Math.max(l.za, 1.5) + 0.5 + r() * 4;
      while (s < l.len - Math.max(1.5, l.zb)) {
        let put = false; L.at(l, s, o); const { x, z, dx, dz } = o, lx = dz * side, lz = -dx * side;
        if (Math.abs(x) < MAP_HX - 6 && Math.abs(z) < MAP_HZ - 6) for (const e of FOOTPATH[l.c] ? [0.32] : [0.28, 0.6, 1.0, -0.12]) {
          const u = l.w / 2 + e, X = x + lx * u, Z = z + lz * u, q = metroNear(X, Z); if (g.sd(g.road, X, Z) < (FOOTPATH[l.c] ? 0.16 : -0.15) || Math.abs(q.u) < 6.5 || L.hits(X, Z, 0.15, 0.15, 0, 0.12) || !free(X, Z, 0.24) || !L.put(X, Z, 0.16, 0.16, Math.atan2(dx, dz), { gap: 0.1, foot: FOOTPATH[l.c] ? { l, s, side, half: 0.2 } : undefined })) continue;
          const h = 8 + Math.floor(r() * 3) * 0.4, tr = r() < 0.16 ? (r() < 0.6 ? 2 : 1) : 0, y = g.height(X, Z), k = new K(c, area(X, Z).id, X, y, Z, Math.atan2(-lx, -lz)); k.prop('street-pole', 0, 0, 0, 0, 1, { a: [h, tr, Math.round(r() * 90) / 10, l.c > 0 ? 1 : 0] }); k.hide(0, 0, 0, 0.27, h, 0.27, 'concrete');
          const i = all.push({ x: X, y, z: Z, h }) - 1; put = true;
          if (last >= 0) join(last, i, true); last = i;
          // tails to the houses
          if (l.c > 0) for (const a of [Math.atan2(lx, lz) + (r() - 0.5) * 1.5, Math.atan2(-lx, -lz) + (r() - 0.5) * 1.3]) { if (r() < 0.55) continue; const w = B(X, Z, Math.sin(a), Math.cos(a), 15); if (w && w.d > 1.2) wire(X, y + h - 2.4, Z, X + Math.sin(a) * w.d, y + Math.min(h - 1.6, w.top - 0.5), Z + Math.cos(a) * w.d, 5); }
          break;
        }
        s += put ? 30 + r() * 7 : 3;
      }
    }
    function join(i: number, j: number, thick: boolean) { const a = all[i], b = all[j], l = Math.hypot(a.x - b.x, a.z - b.z), id = pair(i, j); if (l > 42 || l < 4 || links.has(id) || !open(a.x, a.z, b.x, b.z)) return false; links.add(id); wire(a.x, a.y + a.h - 2.5, a.z, b.x, b.y + b.h - 2.5, b.z, thick ? 10 : 6);  return true; }
    // the net closes over the crossings
    const deg = all.map(() => 0); for (const id of links) { deg[id >> 12]++; deg[id & 4095]++; }
    all.forEach((a, i) => { if (deg[i] > 1) return; let b = -1, bd = 34; for (let j = 0; j < all.length; j++) { const q = all[j], ex = q.x - a.x, ez = q.z - a.z; if (Math.abs(ex) >= bd || Math.abs(ez) >= bd) continue; const d = Math.hypot(ex, ez); if (d < bd && d > 6 && !links.has(pair(i, j))) { bd = d; b = j; } } if (b >= 0 && join(i, b, false)) { deg[i]++; deg[b]++; } });
  }
  // ---- lamps on the medians
  function lamps() { let d = 0; for (const m of MED) { d += m.half * 2 + 1.1; if (d < 27 || !free(m.x, m.z, 0.45) || Math.abs(metroNear(m.x, m.z).u) < 7) continue; d = 0; c.props.push({ k: 'street-lamp', x: m.x, y: STREET_Y + MEDIAN.h - 0.02, z: m.z, rot: m.rot, s: 1, a: [8.2, 1.5, 1] }); } }
  // ---- building sites: scaffold on a house, sand, bricks, a barrier
  function works() {
    const B = plan.buildings.filter((b) => b.kind < 3 && b.levels >= 2 && b.levels <= 7 && b.hx > 3 && b.hz > 3), got: [number, number][] = [];
    for (let i = 0; i < 700 && got.length < 9; i++) {
      const b = pick(B), f = Math.floor(r() * 4), rot = b.rot + (f * Math.PI) / 2, half = f % 2 ? b.hz : b.hx, deep = f % 2 ? b.hx : b.hz, nx = Math.sin(rot), nz = Math.cos(rot), X = b.x + nx * (deep + 0.62), Z = b.z + nz * (deep + 0.62), w = Math.min(6, half * 1.6); if (got.some(([a, e]) => Math.hypot(a - X, e - Z) < 130) || Math.abs(X) > MAP_HX - 12 || Math.abs(Z) > MAP_HZ - 12) continue;
      const road = g.sd(g.road, X, Z), foot = g.sd(g.foot, X, Z); if (road < 0.75 || road > 5 || (foot < 0 && road < 1.75) || foot < -0.4) continue; const near = g.sd(g.road, X + nx, Z + nz); if (road - near < 0.8) continue; // the face looks at the road
      if (L.hits(X, Z, w / 2, 0.42, rot, 0.1) || !L.clear(X, Z, w / 2 - 0.1, 0.4, rot, 0)) continue; got.push([X, Z]); c.props.push({ k: 'street-scaffold', x: X, y: g.height(X, Z), z: Z, rot, s: 1, a: [w, Math.min(b.levels * 3.2 + 0.6, 13.5), r()] }); L.mark(X, Z, w / 2, 0.42, rot, 1);
      let n = 0; const list = ['sand', 'bricks', 'chips', 'barrier', 'bricks', 'sand']; for (const l of L.near(X, Z, 16)) { if (n >= 5) break; for (let s = l.za; s < l.len - l.zb && n < 5; s += 1.7) { L.at(l, s, o); if (Math.hypot(o.x - X, o.z - Z) > 16) continue; const side = (X - o.x) * o.dz - (Z - o.z) * o.dx > 0 ? 1 : -1, t = thing(list[n], r, list[n] === 'sand' || list[n] === 'chips' ? 0.62 : 0); if (stand(l, s, side, t) || (l.w > 5 && park(l, s, side, t, true, 0.4))) n++; } }
    }
  }
  // ---- something to kneel behind every 12 to 20 m, everywhere
  function cover() {
    const been = new Map<number, [number, number][]>(), ck = (x: number, z: number) => Math.floor(x / 16) * 4096 + Math.floor(z / 16), seen = (x: number, z: number, d: number) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of been.get(ck(x + i * 16, z + j * 16)) ?? []) if (Math.hypot(q[0] - x, q[1] - z) < d) return true; return false; }, add = (x: number, z: number) => { const k = ck(x, z), e = been.get(k); if (e) e.push([x, z]); else been.set(k, [[x, z]]); };
    for (const p of c.parts) if ((p.tint ?? 1) < 0 && !p.soft && p.hy > 0.33 && p.hx > 0.2 && p.y - p.hy < 1.5 && p.hx < 5) add(p.x, p.z);
    for (const l of L.lines) {
      const pace = l.c === 0 ? 14 : l.c === 1 ? 12.5 : 11.5; let turn = Math.floor(r() * 4);
      for (let s = l.za + 1.5 + r() * 4; s < l.len - l.zb - 1; s += 2.4) {
        L.at(l, s, o); const { x, z, dx, dz } = o; if (Math.abs(x) > MAP_HX - 8 || Math.abs(z) > MAP_HZ - 8 || seen(x, z, pace)) continue;
        const M = MOODS[MOOD_AT[area(x, z).id]], row = Math.floor(s / 42 + l.id * 0.37) % 2 ? 1 : -1; let ok = false; turn++; // the standing traffic keeps to one side for a while, then to the other
        for (let k = 0; k < 7 && !ok; k++) {
          const side = l.one ? (kerb(l, s, -1) && r() < 0.4 ? -1 : 1) : (turn >> 1) % 2 === k % 2 ? 1 : -1;
          if (l.c === 3) { const name = pick(M.small), t = thing(name, r, name === 'van' ? -1 : 0); ok = t.hz < 0.7 || name === 'moto' ? (name === 'moto' ? !!park(l, s, side, small(t)) : !!stand(l, s, side, t)) : t.hx < 0.75 ? !!park(l, s, side, t) : false; }
          else if ((turn + k) % 7 < (l.one ? (k > 3 ? 7 : 2) : 3) && kerb(l, s, side)) { const name = pick(M.foot), t = thing(name, r), k2 = stand(l, s, side, t, !BUSY.has(name) && t.k === 'goods' && r() < 0.4); ok = !!k2; if (k2 && r() < 0.045) loot(k2, t.hx + 0.35, 0, 1); }
          else { const name = pick(M.lane), t = thing(name, r, name === 'van' ? -1 : 0), side2 = l.one ? (k > 2 ? -row : row) : side; ok = (l.w > 5.4 || t.hx < 0.95) && !!park(l, s, side2, t, name === 'moto' && l.w > 6); }
        }
        if (ok) add(x + dz * 0, z + dx * 0); else s -= 0.6;
      }
    }
  }
  // ---- narrow lanes: what the houses push out of the door, tight against the wall and off the road
  function edges() {
    const near = CITY_AREAS.map((a) => [a.x, a.z]);
    for (const l of L.lines) if (l.c === 3) for (let s = l.za * 0.7 + r() * 8; s < l.len - l.zb * 0.7; s += 7 + r() * 9) {
      L.at(l, s, o); const { x, z, dx, dz } = o; if (Math.abs(x) > MAP_HX - 8 || Math.abs(z) > MAP_HZ - 8 || r() > (near.some(([a, b]) => Math.hypot(a - x, b - z) < 150) ? 0.75 : 0.3)) continue; const side = r() < 0.5 ? 1 : -1, lx = dz * side, lz = -dx * side, m = MOODS[MOOD_AT[area(x, z).id]] === MOODS.campus ? ['cycles', 'moto', 'bench', 'coconuts', 'pallets'] : ['cartons', 'moto', 'cycles', 'bales', 'jars', 'sacks', 'pallets', 'baskets', 'cycles', 'bricks', 'moto', 'bench'], name = pick(m), t = thing(name, r, name === 'moto' ? 1 : name === 'jars' ? 3 : name === 'cycles' ? 2 : name === 'keys' || name === 'bench' ? 0 : 1.1), long = name === 'moto' || name === 'cycles', hu = long ? t.hx : t.hz, u = l.w / 2 + 0.1 + hu, X = x + lx * u, Z = z + lz * u, rot = long ? Math.atan2(dx, dz) + (r() - 0.5) * 0.1 : Math.atan2(-lx, -lz); if (g.sd(g.road, X, Z) < hu - 0.05 || g.sd(g.foot, X, Z) < 0.9) continue;
      if (L.put(X, Z, t.hx, t.hz, rot, { gap: 0.25, strict: true })) set(t, X, Z, rot);
    }
  }
  /** Motorbikes in a narrow lane stand one behind the other. */
  function small(t: Thing): Thing { const n = 1; return { ...t, a: [n, t.a[1]], hx: 0.4, body: [[0, 0, -0.1, 0.6, 0.95, 1.6, 'metal']] }; }
  // ---- bins, rubbish, drain slabs, stools: no bodies, only life
  function trifles() {
    for (const l of L.lines) for (let s = l.za + r() * 14; s < l.len - l.zb; s += 9 + r() * 14) {
      const side = r() < 0.5 ? 1 : -1; if (!kerb(l, s, side) || !L.straight(l, s, 1.2)) continue; L.at(l, s, o); const { x, z, dx, dz } = o, lx = dz * side, lz = -dx * side; if (Math.abs(x) > MAP_HX - 6 || Math.abs(z) > MAP_HZ - 6) continue; const F = FOOTPATH[l.c], q = r(), put = (k: string, u: number, hx: number, hz: number, a: number[], rot = Math.atan2(lx, lz)) => { const X = x + lx * u, Z = z + lz * u; if (L.hits(X, Z, hx, hz, rot, 0.05) || !L.clear(X, Z, hx, hz, rot, 0)) return; c.props.push({ k: 'street-' + k, x: X, y: g.height(X, Z) + (k === 'slabs' ? 0.004 : 0), z: Z, rot, s: 1, a }); if (k !== 'slabs') L.mark(X, Z, hx, hz, rot); };
      if (q < 0.42 && F) put('slabs', l.w / 2 + F - 0.45, 1.4, 0.3, [4, Math.round(r() * 90) / 10]);
      else if (q < 0.62 && l.c > 0) { const R = 0.5 + r() * 0.35; put('rubbish', l.w / 2 - (F ? R + 0.05 : 0.1), R, R, [R, Math.round(r() * 90) / 10]); }
      else if (q < 0.72 && F) put('bins', l.w / 2 + 0.36, 0.56, 0.22, [Math.round(r() * 90) / 10]);
      else if (q < 0.86 && F) put('stools', l.w / 2 + 0.5, 0.7, 0.3, [3, r(), r()]);
    }
  }
  // ---- banners and little flags over the lanes
  function overhead() {
    const B = houses(), got: [number, number][] = []; let i = 0;
    for (const l of L.lines) { if (l.c < 2 || l.len < 30) continue; const s = l.len * (0.3 + r() * 0.4); L.at(l, s, o); const { x, z, dx, dz } = o, near = area(x, z), A = Math.hypot(near.x - x, near.z - z); if (r() > (A < 150 ? 0.6 : 0.2) || got.some(([a, b]) => Math.hypot(a - x, b - z) < 48) || Math.abs(metroNear(x, z).u) < 9) continue; const p = B(x, z, dz, -dx, 9), q = B(x, z, -dz, dx, 9); if (!p || !q || p.top < 5.4 || q.top < 5.4) continue; got.push([x, z]);
      const gap = p.d + q.d, m = (p.d - q.d) / 2, X = x + dz * m, Z = z - dx * m, y = g.height(X, Z); if (i % 4 === 3) { for (const e of [-1.6, 0, 1.6]) c.props.push({ k: 'street-flags', x: x - dz * q.d + dx * e, y: y + 5.4, z: z + dx * q.d + dz * e, rot: 0, s: 1, a: [dz * gap, 0.2, -dx * gap, r() * 9] }); } else { const w = Math.min(3.6, gap - 1.2); c.props.push({ k: 'street-banner', x: X, y: y + 4.75, z: Z, rot: Math.atan2(dx, dz), s: 1, a: [w, w * 0.17, (gap - w) / 2, 0.2], t: BANNERS[i % BANNERS.length] }); } i++; }
  }
}

/** Nearest house wall along a ray at street height: distance and height of the house. */
function buildings(list: Bld[]) {
  interface Box { b: Bld; c: number; s: number }
  const C = 24, H = new Map<number, Box[]>(), key = (x: number, z: number) => Math.floor(x / C) * 4096 + Math.floor(z / C);
  for (const b of list) { const R = Math.hypot(b.hx, b.hz), v: Box = { b, c: Math.cos(b.rot), s: Math.sin(b.rot) }; for (let x = b.x - R; x <= b.x + R + C; x += C) for (let z = b.z - R; z <= b.z + R + C; z += C) { const k = key(Math.min(x, b.x + R), Math.min(z, b.z + R)), e = H.get(k); if (!e) H.set(k, [v]); else if (e[e.length - 1] !== v) e.push(v); } }
  return (x: number, z: number, dx: number, dz: number, max: number) => {
    let at = NaN, l: Box[] = []; for (let d = 0.6; d < max; d += 0.3) { const X = x + dx * d, Z = z + dz * d, k = key(X, Z); if (k !== at) { at = k; l = (H.get(k) ?? []).filter(({ b }) => Math.abs((b.x - x) * dz - (b.z - z) * dx) < Math.hypot(b.hx, b.hz)); } for (const { b, c, s } of l) { const a = X - b.x, e = Z - b.z; if (Math.abs(a * c - e * s) < b.hx && Math.abs(a * s + e * c) < b.hz) return { d, top: b.levels * 3.2 }; } } return null;
  };
}
