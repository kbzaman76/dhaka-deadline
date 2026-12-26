/** Time booths: street kiosks with a palm plate. Whoever is nearly out of time puts his hand on it and is topped up once. */
import type { ColliderWorld } from './colliders';
import { mulberry32 } from './math';

export const BOOTH_BELOW = 60; // it only answers a clock under one minute
export const BOOTH_GIVES = 90; // seconds, all in all, that one booth gives one person in one life
export const BOOTH_SEC = 5; // how long the hand has to stay there
export const BOOTH_REACH = 1.7;
export const BOOTH_CALL = 90; // from here down the screen shows the way to the nearest one
/** Half sizes of the body and its height; `top` is the upper edge of the lit cube on the mast. The plate is on the front, which looks along -Z turned by yaw. */
export const BOOTH = { hx: 0.52, hz: 0.4, h: 2.45, top: 4.3 } as const;
export interface Booth { id: number; x: number; y: number; z: number; yaw: number }

/** The booth he could touch from where he stands. */
export function boothAt(list: readonly Booth[], x: number, y: number, z: number, reach = BOOTH_REACH): Booth | null {
  let best: Booth | null = null, bd = reach * reach;
  for (const b of list) { const d = (b.x - x) ** 2 + (b.z - z) ** 2; if (d < bd && Math.abs(b.y - y) < 1.2) { bd = d; best = b; } }
  return best;
}
/** Where one stands to use it: in front of the plate, looking at it. */
export const standAt = (b: Booth) => ({ x: b.x - Math.sin(b.yaw) * (BOOTH.hz + 0.36), z: b.z - Math.cos(b.yaw) * (BOOTH.hz + 0.36) });
export function nearestBooth(list: readonly Booth[], x: number, z: number, ok: (b: Booth) => boolean = () => true): Booth | null {
  let best: Booth | null = null, bd = 1e12;
  for (const b of list) { const d = (b.x - x) ** 2 + (b.z - z) ** 2; if (d < bd && ok(b)) { bd = d; best = b; } }
  return best;
}
export const boothSolid = (b: Booth, col: ColliderWorld) => col.add({ t: 'box', x: b.x, y: b.y + BOOTH.h / 2, z: b.z, hx: BOOTH.hx, hy: BOOTH.h / 2, hz: BOOTH.hz, rot: b.yaw, surf: 'metal' });

interface Way { p: readonly (readonly [number, number])[]; w: number; c: number }
/**
 * Spread over the whole map: along the back edge of footpaths and beside park walks, facing the way, `gap` metres apart, so
 * that a runner with a minute left always has one he can reach. The same list for the server and every player.
 */
export function placeBooths(ways: readonly Way[], first: readonly { x: number; z: number }[], free: (x: number, z: number, r: number) => boolean, height: (x: number, z: number) => number, foot: (c: number) => number, onRoad: (x: number, z: number) => number, gap = 52): Booth[] {
  const r = mulberry32(9090), c: { x: number; z: number; yaw: number; k: number }[] = [];
  for (const w of ways) for (let i = 0; i < w.p.length - 1; i++) {
    const [ax, az] = w.p[i], [bx, bz] = w.p[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < 5) continue;
    const dx = (bx - ax) / l, dz = (bz - az) / l;
    for (let s = 2.5 + r() * 4; s < l - 2; s += 7) for (const side of [1, -1]) {
      const off = w.w / 2 + (foot(w.c) || 1.2) + 0.1, nx = -dz * side, nz = dx * side;
      c.push({ x: ax + dx * s + nx * off, z: az + dz * s + nz * off, yaw: Math.atan2(nx, nz), k: r() });
    }
  }
  const out: Booth[] = [], fits = (q: { x: number; z: number }, d: number) => out.every((b) => (b.x - q.x) ** 2 + (b.z - q.z) ** 2 > d * d) && onRoad(q.x, q.z) > 0.5 && free(q.x, q.z, 0.75);
  const add = (q: { x: number; z: number; yaw: number }) => out.push({ id: out.length + 1, x: Math.round(q.x * 100) / 100, y: height(q.x, q.z), z: Math.round(q.z * 100) / 100, yaw: Math.round(q.yaw * 1000) / 1000 });
  // the places people land on come first, a little off the middle; then whatever fills the map
  for (const a of first) { const n = c.map((q) => ({ q, d: Math.abs(Math.hypot(q.x - a.x, q.z - a.z) - 32) })).sort((p, q) => p.d - q.d); for (const { q, d } of n) { if (d > 30) break; if (fits(q, gap * 0.7)) { add(q); break; } } }
  c.sort((p, q) => p.k - q.k);
  for (const q of c) if (fits(q, gap)) add(q);
  return out;
}
