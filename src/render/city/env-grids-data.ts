/** The numbers behind env-grids.ts, without three.js: also worked out off the main thread (src/prep). */
import { fbm, noise2, smoothstep } from '../../../shared/math';
import type { City } from '../../../shared/map/dhaka/city-base';
import { KERB, MAP_HX, MAP_HZ, STREET_Y } from '../../../shared/map/dhaka/frame';
import { GRID } from '../../../shared/map/dhaka/ground';
import { inside, trafficIslands } from '../../../shared/map/dhaka/trees';

export const CW = 176, CH = 89, DW = 351, DH = 178;
export interface GridData { /** road, foot, water, green */ a: Uint8Array; /** walk, traffic island */ b: Uint8Array; /** district */ c: Uint8Array; /** street direction */ dir: Uint8Array }
export function gridData(city: City): GridData {
  const g = city.ground, n = GRID.w * GRID.h, a = new Uint8Array(n * 4), b = new Uint8Array(n * 2), isl = trafficIslands(g).id;
  for (let k = 0, o = 0, q = 0; k < n; k++, o += 4, q += 2) { a[o] = g.road[k] + 128; a[o + 1] = g.foot[k] + 128; a[o + 2] = g.water[k] + 128; a[o + 3] = g.green[k] + 128; b[q] = g.walk[k] + 128; b[q + 1] = isl[k] ? 255 : 0; }
  // no grass under a floor or a low roof: there the lawn distance is pushed outside, so the ground turns to earth and no tuft grows
  const land = STREET_Y + KERB, cover = (x: number, z: number, hx: number, hz: number, rot: number, round: boolean) => {
    const R = Math.hypot(hx, hz) + 1; if (Math.min(hx, hz) < 0.4 || g.sd(g.green, x, z) > R) return;
    const c = Math.cos(rot), s = Math.sin(rot), ex = Math.abs(hx * c) + Math.abs(hz * s) + 1, ez = Math.abs(hx * s) + Math.abs(hz * c) + 1;
    for (let j = Math.max(0, Math.ceil(z - ez) + MAP_HZ); j <= Math.min(GRID.h - 1, z + ez + MAP_HZ); j++) for (let i = Math.max(0, Math.ceil(x - ex) + MAP_HX); i <= Math.min(GRID.w - 1, x + ex + MAP_HX); i++) {
      const dx = i - MAP_HX - x, dz = j - MAP_HZ - z, d = round ? hx - Math.hypot(dx, dz) : Math.min(hx - Math.abs(dx * c - dz * s), hz - Math.abs(dx * s + dz * c)); // metres inside the footprint
      if (d > -1) { const o = (j * GRID.w + i) * 4 + 3, v = 129 + Math.round(Math.min(12, d) * 10); if (v > a[o]) a[o] = v; }
    }
  };
  for (const p of city.parts) if (p.y + p.hy > land - 0.02 && p.y - p.hy < land + 6) cover(p.x, p.z, p.hx, p.hz, p.rot, p.t === 'cyl' || p.t === 'cone');
  for (const b of city.blocks) cover(b.x, b.z, b.hx, b.hz, b.rot, false);
  // the island flag reaches under its kerb, so the bilinear edge falls on the carriageway
  for (let k = GRID.w; k < n - GRID.w; k++) if (isl[k]) for (const e of [k - 1, k + 1, k - GRID.w, k + GRID.w]) b[e * 2 + 1] = 255;

  // district: R 1 = university and parks, 0 = business quarter; G how much of a yard is concrete; B how dry and trodden the lawns are; A dust
  const c = new Uint8Array(CW * CH * 4), udyan = city.plan.green.find((p) => p.n === 'Suhrawardy Udyan')!.p;
  for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) {
    const x = (i + 0.5) * ((MAP_HX * 2) / CW) - MAP_HX, z = (j + 0.5) * ((MAP_HZ * 2) / CH) - MAP_HZ, o = (j * CW + i) * 4, f = fbm(x * 0.02, z * 0.02, 3, 71), e = noise2(x * 0.05, z * 0.05, 72);
    const campus = smoothstep(-70, -150, x + (f - 0.5) * 60) * (1 - smoothstep(-480, -520, x) * smoothstep(-200, -250, z));
    c[o] = campus * 255; c[o + 1] = Math.max(0, Math.min(1, 0.86 - campus * 0.62 + (f - 0.5) * 0.7)) * 255; c[o + 2] = Math.max(0, Math.min(1, 0.42 + (f - 0.5) * 1.3 + (inside(udyan, x, z) ? 0.16 : 0))) * 255; c[o + 3] = (0.35 + e * 0.5) * 255;
  }
  // direction of the nearest street with a footpath, on a 4 m grid, angle mod 180 degrees
  const dir = new Uint8Array(DW * DH), best = new Float32Array(DW * DH).fill(1e9);
  for (const r of city.plan.roads) if (r.c <= 4) for (let s = 0; s < r.p.length - 1; s++) {
    const [ax, az] = r.p[s], [bx, bz] = r.p[s + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz; if (l2 < 0.3) continue;
    const m = r.w / 2 + 7, w = r.w / 2 + (r.c > 2 ? 3 : 0), an = Math.round((((Math.atan2(dz, dx) + Math.PI * 2) % Math.PI) / Math.PI) * 255);
    for (let j = Math.max(0, Math.floor((Math.min(az, bz) - m + MAP_HZ) / 4)); j <= Math.min(DH - 1, (Math.max(az, bz) + m + MAP_HZ) / 4); j++) for (let i = Math.max(0, Math.floor((Math.min(ax, bx) - m + MAP_HX) / 4)); i <= Math.min(DW - 1, (Math.max(ax, bx) + m + MAP_HX) / 4); i++) {
      const x = i * 4 + 2 - MAP_HX - ax, z = j * 4 + 2 - MAP_HZ - az, u = Math.max(0, Math.min(1, (x * dx + z * dz) / l2)), d = Math.hypot(x - dx * u, z - dz * u) - w, k = j * DW + i;
      if (d < best[k] && d < 7) { best[k] = d; dir[k] = an; }
    }
  }
  return { a, b, c, dir };
}
