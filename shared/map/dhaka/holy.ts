/**
 * Places of worship, and three that people honour like one (Shaheed Minar, Mausoleum of Three Leaders, National Eidgah). Nobody fights there: no shot and no grenade from inside, into them or towards them, nobody is hurt inside, nobody lands
 * there and nobody gets onto the roof. One may walk up to the veranda. The same functions answer on the server (which decides) and in the
 * client (which says why at once). Plain numbers in map metres, so that they are there without building the city.
 */
import type { ColliderWorld } from '../../colliders';
import { MAP_NAME } from '../../which';

export type HolyKind = 'mosque' | 'temple' | 'church' | 'shrine' | 'minar' | 'eidgah';
/** Upright box: centre, half sizes, yaw as in k.box, bottom and top. `roof`: above this height the box is closed to everybody. */
export interface Holy { kind: HolyKind; id: string; x: number; z: number; hx: number; hz: number; rot: number; y0: number; y1: number; roof: number; c: number; s: number }

const L: Holy[] = [];
const add = (kind: HolyKind, id: string, x: number, z: number, hx: number, hz: number, rot: number, y1: number, roof = 0) => L.push({ kind, id, x, z, hx, hz, rot, y0: -4, y1, roof, c: Math.cos(rot), s: Math.sin(rot) });

if (MAP_NAME === 'city') {
  // Baitul Mukarram: mosque, garden and the market under it down to the street; south plaza with the gate; minaret; the closed building itself
  add('mosque', 'baitul', 231, 134.8, 30.5, 22.2, 0, 32);
  add('mosque', 'baitul', 214.2, 178.5, 13.8, 21.7, 0, 32);
  add('mosque', 'baitul', 207.2, 197, 3, 3, 0, 40, 5.4);
  add('mosque', 'baitul', 236.1, 140.8, 24.6, 14.9, 0, 32, 6.5);
  // other hand-made places
  add('mosque', 'dumosque', -491.1, -92.2, 7.7, 7.7, Math.PI / 2, 22, 5); add('shrine', 'nazrul', -490.9, -112.6, 6.5, 5, Math.PI / 2, 6);
  add('mosque', 'shahbaz', -259.98, 146.17, 6.35, 7.5, 1.6, 14, 5);
  add('mosque', 'kakrail', -132.57, -192.71, 14.8, 7.8, 1.56, 26, 14); add('mosque', 'kakrail', -133.17, -175.72, 2.2, 7.4, 1.56, 26);
  add('shrine', 'highcourt', -158.31, 130.37, 12.15, 10.8, 0.23, 18, 5);
  add('shrine', 'golapshah', 143.5, 325.5, 6, 7, 0, 14, 5);
  add('mosque', 'baitulaman', 584.4, 28.4, 5.6, 5.6, 0.16, 26, 10.4);
  add('mosque', 'dilkusha', 355.8, 246.6, 4.2, 8.6, 0, 20, 7);
  add('temple', 'kali', -295.25, 61.73, 10.5, 10.25, -0.53, 36, 6); add('temple', 'kali', -292.2, 78.5, 11.7, 8.5, 0, 14); add('temple', 'kali', -294, 90.1, 9.9, 3.2, 0, 8);
  add('temple', 'jagannath', -519, 148.2, 9.5, 5, 4.71, 16);
  add('minar', 'minar', -413.2, 227.4, 16.2, 14.2, 0, 14); // platform, steps and the square before them
  add('shrine', 'leaders', -279.8, 154.2, 13, 9.6, -1.34, 13);
  for (const [x0, x1, z0, z1] of [[-124, -88, 72, 107], [-140, -84.5, 107, 131], [-136.4, -90.5, 131, 144], [-133.6, -98.5, 144, 154], [-130, -107.5, 154, 164]]) add('eidgah', 'eidgah', (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, 7);
  // plain houses of the map data that are a place of worship: x, z, half sizes, yaw, storeys (tests/holy.test.ts finds the ones that are missing)
  const M = 'mosque', C = 'church';
  for (const [k, x, z, hx, hz, r, n] of [
    [M, -632.1, -256.2, 7.1, 9.5, -1.66, 2], [C, -70.5, -197.4, 10.4, 3.9, 1.56, 5], [M, -8.8, 339.1, 3.2, 4.2, -0.01, 2], [C, -53.3, -187.3, 9.5, 2.4, 0.01, 3], [C, -61.8, -182.5, 1.6, 2.4, 0.01, 3],
    [C, -44.7, -182.6, 1.6, 2.4, 0.01, 3], [C, -53.3, -192.7, 1.6, 1.6, 0.01, 3], [M, -240.9, 298.5, 6.3, 4.2, 1.58, 2], [M, -235.2, 298.4, 1.6, 1.6, 1.58, 2], [M, -661.9, 87, 8.5, 3.6, 1.57, 2],
    [M, -146, 310.4, 4.2, 3.5, -0.01, 2], [M, -69.4, 46.3, 4.5, 4.4, 3.11, 2], [M, -474.3, 231.3, 5.1, 3.6, 3.03, 2], [M, -242.3, 258.5, 3.9, 3.6, 1.59, 5], [M, -632.4, -235.5, 4.1, 3.6, 1.52, 2],
    [M, -203.1, -53.9, 3.8, 3.2, 1.59, 2], [M, -573.9, -191.9, 3.6, 3.6, -1.54, 1], [M, -145.8, 319.2, 3.6, 3.6, 3.12, 2], ['temple', -455, 55.5, 3.2, 3.2, 0.17, 1],
  ] as [HolyKind, number, number, number, number, number, number][]) add(k, 'house', x, z, hx + 0.6, hz + 0.6, r, n * 3.2 + 9, n * 3.2);
}
export const HOLY: readonly Holy[] = L;

const inBox = (h: Holy, x: number, z: number, pad: number) => { const dx = x - h.x, dz = z - h.z; return Math.abs(dx * h.c - dz * h.s) <= h.hx + pad && Math.abs(dx * h.s + dz * h.c) <= h.hz + pad; };
/** The place of worship this point belongs to, at any height when y is left out. */
export function holyAt(x: number, y: number | undefined, z: number, pad = 0): Holy | null {
  for (const h of L) if ((y === undefined || (y >= h.y0 - pad && y <= h.y1 + pad)) && inBox(h, x, z, pad)) return h;
  return null;
}

const hit = { dist: 0, h: null as Holy | null };
/** Where a ray first enters one: `dist` (0 when it starts inside) and `h`, null when it meets none before `max`. The result object is reused. */
export function holyRay(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, pad = 0) {
  hit.h = null; hit.dist = max;
  for (const h of L) {
    const px = ox - h.x, pz = oz - h.z, lx = px * h.c - pz * h.s, lz = px * h.s + pz * h.c;
    const reach = h.hx + h.hz + pad; if (lx * lx + lz * lz > (hit.dist + reach) ** 2) continue;
    const ux = dx * h.c - dz * h.s, uz = dx * h.s + dz * h.c; let a = 0, b = hit.dist;
    const slab = (o: number, d: number, lo: number, hi: number) => {
      if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) b = -1; return; }
      const t0 = (lo - o) / d, t1 = (hi - o) / d; a = Math.max(a, Math.min(t0, t1)); b = Math.min(b, Math.max(t0, t1));
    };
    slab(lx, ux, -h.hx - pad, h.hx + pad); if (a <= b) slab(lz, uz, -h.hz - pad, h.hz + pad); if (a <= b) slab(oy, dy, h.y0, h.y1 + pad);
    if (a <= b && a < hit.dist) { hit.dist = a; hit.h = h; }
  }
  return hit;
}

/** Who has a place of worship at his back within this distance may not shoot away from it either: else he could hit people who may not shoot back. */
const BACK = 25;
/** Why the last holyShot() said no: true when the place is behind the gun. */
export const holyNote = { back: false };
/** May this shot not be fired? It starts in a place of worship, or nothing solid stands between the gun and one, no matter who is in between. */
export function holyShot(col: ColliderWorld, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, range: number): Holy | null {
  holyNote.back = false;
  const at = holyAt(ox, oy, oz, 0.3); if (at) return at;
  const free = (s: number, max: number) => { const r = holyRay(ox, oy, oz, dx * s, dy * s, dz * s, max, 0.6), h = r.h, d = r.dist; return !h || (d > 0.05 && col.raycast(ox, oy, oz, dx * s, dy * s, dz * s, d)) ? null : h; };
  const h = free(1, range); if (h) return h;
  const b = free(-1, BACK); holyNote.back = !!b; return b;
}

/** The nearest point outside all of them, `pad` metres clear; the point itself when it is already outside. */
export function holyOut(x: number, z: number, pad = 0): { x: number; z: number } {
  if (!holyAt(x, undefined, z, pad)) return { x, z };
  let best = { x, z }, bd = Infinity; const g = pad + 0.05;
  for (const h of L) {
    if (Math.hypot(h.x - x, h.z - z) > 120) continue;
    const px = x - h.x, pz = z - h.z, lx = px * h.c - pz * h.s, lz = px * h.s + pz * h.c, X = h.hx + g, Z = h.hz + g, cx = Math.max(-X, Math.min(X, lx)), cz = Math.max(-Z, Math.min(Z, lz));
    for (const [u, v] of [[-X, cz], [X, cz], [cx, -Z], [cx, Z], [-X, -Z], [-X, Z], [X, -Z], [X, Z]]) {
      const qx = h.x + u * h.c + v * h.s, qz = h.z - u * h.s + v * h.c, d = Math.hypot(qx - x, qz - z);
      if (d < bd && !holyAt(qx, undefined, qz, pad)) { bd = d; best = { x: qx, z: qz }; }
    }
  }
  return best;
}

/** Closes the air above the roofs, so that nobody climbs over from the house next door. Bullets and sight do not notice it. */
export function holyRoofs(col: ColliderWorld) {
  for (const h of L) if (h.roof) { const top = 60; col.add({ t: 'box', x: h.x, y: (h.roof + 0.9 + top) / 2, z: h.z, hx: h.hx, hy: (top - h.roof - 0.9) / 2, hz: h.hz, rot: h.rot, surf: 'concrete', soft: true }); }
}
