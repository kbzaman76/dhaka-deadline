/** Placing helpers shared by the parks and court files: world frames, fences that open where a walk crosses, park furniture with colliders. */
import type { Mat } from '../../types';
import { K, prop, wall, type Look } from '../../structures/kit';
import type { CityGround } from '../ground';
import type { Footprint, LandmarkDef } from '../types';

export const PI = Math.PI;
export type P2 = [number, number];
/** Yaw whose local +Z looks along (dx, dz). */
export const face = (dx: number, dz: number) => Math.atan2(dx, dz);
/** Frame at a world position on the land, turned to a world yaw. */
export const world = (k: K, x: number, z: number, rot = 0, y = 0) => new K(k.c, k.area, x, k.oy + y, z, rot, k.tint);
/** Footprint given in the local frame of a place. */
export const foot = (x: number, z: number, rot: number, lx: number, lz: number, hx: number, hz: number): Footprint => ({ x: x + lx * Math.cos(rot) + lz * Math.sin(rot), z: z - lx * Math.sin(rot) + lz * Math.cos(rot), hx, hz, rot });
/** Places that are painted every year: their white walls get no stains and no peeling patches. */
export const clean = (d: LandmarkDef): LandmarkDef => ({ ...d, build(k, c) { const n = c.parts.length; d.build(k, c); for (let i = n; i < c.parts.length; i++) { const p = c.parts[i]; if (p.mat === 'plasterWhite' && !p.text) p.text = '#plain'; } } });
export const ground = (k: K) => k.c.terrain as unknown as CityGround;
/** Nearest carriageway or paved footpath, metres. */
export const street = (g: CityGround, x: number, z: number) => Math.min(g.sd(g.foot, x, z), g.sd(g.road, x, z));

export interface FenceOpt { kind: 0 | 1 | 2 | 3; h: number; /** openings that belong to gates: x, z, half width */ gates?: [number, number, number][]; /** longest stretch without a way through */ every?: number; off?: number; tint?: number; closed?: boolean }
/** Railing along a line of world points. Keeps off roads and footpaths, stops at every walk, drive, lake and gate, and leaves a gap in long runs. */
export function fence(k: K, pts: P2[], o: FenceOpt) {
  const g = ground(k), off = o.off ?? 0.45, line: P2[] = [];
  for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); for (let q = i ? 1 : 0; q <= n; q++) line.push([a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n]); }
  for (const p of line) for (let i = 0; i < 6; i++) { const s = street(g, p[0], p[1]); if (s >= off || s < -4) break; const e = 0.6, gx = street(g, p[0] + e, p[1]) - street(g, p[0] - e, p[1]), gz = street(g, p[0], p[1] + e) - street(g, p[0], p[1] - e), l = Math.hypot(gx, gz) || 1; p[0] += (gx / l) * (off - s); p[1] += (gz / l) * (off - s); }
  // fewer, longer pieces where the line is nearly straight
  const keep: P2[] = [line[0]];
  for (let i = 0; i < line.length - 1; ) {
    let j = i + 1;
    for (let q = i + 2; q < line.length; q++) { const [a, b] = [line[i], line[q]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 18) break; let bad = false; for (let r = i + 1; r < q; r++) if (Math.abs((line[r][0] - a[0]) * (b[1] - a[1]) - (line[r][1] - a[1]) * (b[0] - a[0])) / L > 0.4) bad = true; if (bad) break; j = q; }
    keep.push(line[j]); i = j;
  }
  let run = 0, line2: P2[] = []; const every = o.every ?? 48;
  const flush = () => { if (line2.length > 1) { const [x, z] = line2[line2.length >> 1]; world(k, x, z).prop('parks-fencerun', 0, 0, 0, 0, 1, { a: [o.h, o.kind, ...line2.flatMap((q) => [q[0] - x, q[1] - z])], tint: o.tint }); } line2 = []; };
  for (let i = 0; i < keep.length - 1; i++) {
    const [a, b] = [keep[i], keep[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, n = Math.max(1, Math.ceil(L / 0.4)), st = L / n; let s0 = -1;
    const put = (s: number, e: number) => { const w = e - s; if (w < 0.9) return; const f = world(k, a[0] + ux * ((s + e) / 2), a[1] + uz * ((s + e) / 2), Math.atan2(-uz, ux)), A: P2 = [a[0] + ux * s, a[1] + uz * s], B: P2 = [a[0] + ux * e, a[1] + uz * e], l = line2[line2.length - 1]; if (l && (Math.hypot(l[0] - A[0], l[1] - A[1]) > 0.05 || Math.hypot(line2[0][0] - B[0], line2[0][1] - B[1]) > 46)) flush(); if (!line2.length) line2.push(A); line2.push(B); f.hide(0, 0, 0, w, o.h, 0.28, o.kind > 1 ? 'tinBlue' : 'metal', { soft: o.kind < 2 }); };
    for (let q = 0; q < n; q++) {
      const m = (q + 0.5) * st, x = a[0] + ux * m, z = a[1] + uz * m; let open = Math.abs(z) > 352 || g.sd(g.road, x, z) < 0.7 || (!o.closed && g.sd(g.walk, x, z) < 0.45) || g.sd(g.water, x, z) < -0.4 || (o.gates ?? []).some(([gx, gz, gr]) => Math.hypot(x - gx, z - gz) < gr);
      if (open) run = 0; else { run += st; if (run > every) { open = true; if (run > every + 2.4) run = 0; } }
      if (open && s0 >= 0) { put(s0, q * st); s0 = -1; } else if (!open && s0 < 0) s0 = q * st;
    }
    if (s0 >= 0) put(s0, L);
  }
  flush();
}
/** Columns drawn as one prop, each with its own collider. kind as in the kit: 1 tuscan, 2 lotus, 3 square, 4 octagon. */
export function cols(k: K, y: number, h: number, r: number, m: Mat, kind: number, pts: P2[]) { const [x, z] = pts[0]; k.prop('parks-cols', x, y, z, 0, 1, { a: [h, r, kind, ...pts.flatMap((q) => [q[0] - x, q[1] - z])], m }); for (const q of pts) k.hide(q[0], y, q[1], r * 1.9, h, r * 1.9, m); }

export function bench(k: K, x: number, z: number, rot: number, w = 1.8, y = 0) { k.prop('parks-bench', x, y, z, rot, 1, { a: [w, 1] }); k.at(x, y, z, rot).hide(0, 0, -0.04, w, 0.5, 0.52, 'concrete'); }
/** Tea stall: closed on three sides below the counter, so it is waist-high cover with a roof. */
export function tong(k: K, x: number, z: number, rot: number, v: number, sign = 'চায়ের দোকান') {
  const f = k.at(x, 0, z, rot); f.prop('parks-tong', 0, 0, 0, 0, 1, { a: [v], t: sign }); f.hide(0, 0, 0.62, 2.3, 0.98, 0.5, 'wood'); f.hide(0, 0, -0.66, 2.2, 2.2, 0.16, 'wood'); f.hide(-1.08, 0, 0, 0.1, 2.2, 1.3, 'wood'); f.hide(1.08, 0, 0, 0.1, 0.98, 1.3, 'wood');
  f.hide(-0.2, 0, 1.75, 1.6, 0.44, 0.34, 'wood');
}
export function trunk(k: K, x: number, z: number, rot: number, len = 4.6, r = 0.42) { const f = k.at(x, 0, z, rot); f.prop('parks-trunk', 0, 0, 0, 0, 1, { a: [len, r] }); f.hide(0, 0, 0, r * 1.9, r * 1.85, len, 'wood'); f.hide(0, 0, -len / 2, r * 3.6, r * 2.6, 0.5, 'wood'); }
/** Low garden wall, waist high: cover that belongs in a park. */
export function lowWall(k: K, x: number, z: number, rot: number, len: number, h = 0.95, m: Mat = 'brick') { const f = k.at(x, 0, z, rot); f.box(0, 0, 0, len, h, 0.32, m); f.box(0, h, 0, len + 0.1, 0.09, 0.46, 'concrete'); }
export function lamp(k: K, x: number, z: number, rot = 0, h = 4.6) { k.prop('lampPost', x, 0, z, rot, 1, { a: [h] }); k.hide(x, 0, z, 0.2, h, 0.2, 'metal'); }

/** One-room park building (guards, tools, pump, toilets): door in front, door behind, windows at the sides, flat or tin roof. */
export function shed(k: K, w: number, d: number, m: Mat, sign: string | null, kit: 'tools' | 'guard' | 'kiosk' | 'pump', tier: 1 | 2 | 3 = 1) {
  const L: Look = { wall: m, trim: 'concrete', wood: 'paintGreen', plain: true }, h = 2.85;
  k.deco(0, 0, 0, w + 0.7, 0.06, d + 0.7, 'concrete');
  wall(k.at(0, 0, d / 2), w, 0, h, kit === 'kiosk' ? 'S' : 'WD', { ...L, signs: undefined }); wall(k.at(0, 0, -d / 2, PI), w, 0, h, 'WC', L);
  for (const s of [-1, 1]) wall(k.at((s * w) / 2, 0, 0, (s * PI) / 2), d - 0.44, 0, h, 'V', L);
  k.box(0, h, 0, w + 0.9, 0.18, d + 0.9, 'concrete');
  if (sign) k.deco(0, h - 0.5, d / 2 + 0.06, Math.min(w - 0.4, 3), 0.44, 0.08, 'signage', { text: sign });
  if (kit === 'tools') { prop(k, 'shelf', -w / 2 + 0.5, 0, -d / 2 + 1.3, PI / 2); prop(k, 'crate', w / 2 - 0.8, 0, -d / 2 + 0.85, 0.2, 0.9); }
  else if (kit === 'guard') { prop(k, 'desk', -w / 2 + 1.2, 0, 0.1, 0.1); prop(k, 'locker', w / 2 - 0.75, 0, d / 2 - 1.0, -PI / 2); }
  else if (kit === 'kiosk') { prop(k, 'shelf', -w / 2 + 0.5, 0, -0.2, PI / 2); prop(k, 'boxes', w / 2 - 0.8, 0, d / 2 - 0.9, 0.3); }
  else { prop(k, 'generator', -w / 2 + 1.3, 0, -0.1, PI / 2, 0.85); prop(k, 'barrel', w / 2 - 0.65, 0, d / 2 - 0.8); }
  k.loot(w / 2 - 1.3, 0, -0.1, tier);
}
