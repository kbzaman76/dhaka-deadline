import type { Ground, Surface } from '../../colliders';
import { clamp, lerp, smoothstep } from '../../math';
import { KERB, MAP_HX, MAP_HZ, STREET_Y } from './frame';
import { getPlan, type Pt, type RoadClass } from './plan';

/** Footpath width beside each road class (raised, paved). Lanes and drives have only a narrow gutter. */
export const FOOTPATH: Record<RoadClass, number> = { 0: 2.6, 1: 2.4, 2: 2, 3: 0, 4: 0, 5: 0 };
const W = MAP_HX * 2 + 1, H = MAP_HZ * 2 + 1, FAR = 127;
/** Signed distances in decimetres on a 1 m grid, negative inside, clamped to +-12.7 m. Bilinear sampling keeps edges crisp. */
export type Sdf = Int8Array;
export const GRID = { w: W, h: H } as const;

/** Nearer than this to the middle of a line there is something to write: beyond it the distance is FAR or more. */
const SEEN = FAR / 10 + 0.1;
function line(p: Pt[], half: number, reach: number, out: Sdf) {
  for (let s = 0; s < p.length - 1; s++) {
    const [ax, az] = p[s], [bx, bz] = p[s + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9, m = half + reach, far = half + SEEN, l = Math.sqrt(l2);
    const i0 = Math.max(0, Math.floor(Math.min(ax, bx) - m + MAP_HX)), i1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + m + MAP_HX));
    const j0 = Math.max(0, Math.floor(Math.min(az, bz) - m + MAP_HZ)), j1 = Math.min(H - 1, Math.ceil(Math.max(az, bz) + m + MAP_HZ));
    for (let j = j0; j <= j1; j++) {
      const z = j - MAP_HZ - az; let a = i0, b = i1;
      if (Math.abs(dz) > 1e-6) { const c = ax + MAP_HX + (z * dx) / dz, w = (far * l) / Math.abs(dz) + 1; if (c - w > a) a = Math.floor(c - w); if (c + w < b) b = Math.ceil(c + w); } // only the strip along the line
      for (let i = a, k = j * W + a; i <= b; i++, k++) {
        const x = i - MAP_HX - ax, t = (x * dx + z * dz) / l2, u = t < 0 ? 0 : t > 1 ? 1 : t, ex = x - dx * u, ez = z - dz * u, v = (Math.sqrt(ex * ex + ez * ez) - half) * 10;
        if (v >= out[k]) continue;
        const d = Math.round(Math.abs(v - Math.floor(v) - 0.5) < 1e-7 ? (Math.hypot(ex, ez) - half) * 10 : v); // on the edge between two steps the last bit counts
        if (d < out[k]) out[k] = d;
      }
    }
  }
}
function area(p: Pt[], out: Sdf, reach = 12) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
  // scratch over the box of the shape: distance to its edge (1e9 = none near), and whether a point lies inside
  const I0 = Math.max(0, Math.floor(x0 - reach + MAP_HX)), I1 = Math.min(W - 1, Math.ceil(x1 + reach + MAP_HX)), J0 = Math.max(0, Math.floor(z0 - reach + MAP_HZ)), J1 = Math.min(H - 1, Math.ceil(z1 + reach + MAP_HZ)), n = I1 - I0 + 1; if (n < 1 || J1 < J0) return;
  const edge = new Float64Array(n * (J1 - J0 + 1)).fill(1e18), inside = new Uint8Array(edge.length);
  for (let s = 0; s < p.length; s++) {
    const [ax, az] = p[s], [bx, bz] = p[(s + 1) % p.length], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9;
    const i0 = Math.max(0, Math.floor(Math.min(ax, bx) - reach + MAP_HX)), i1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + reach + MAP_HX));
    for (let j = Math.max(0, Math.floor(Math.min(az, bz) - reach + MAP_HZ)); j <= Math.min(H - 1, Math.ceil(Math.max(az, bz) + reach + MAP_HZ)); j++)
      for (let i = i0, k = (j - J0) * n + i0 - I0; i <= i1; i++, k++) {
        const x = i - MAP_HX - ax, z = j - MAP_HZ - az, t = (x * dx + z * dz) / l2, u = t < 0 ? 0 : t > 1 ? 1 : t, ex = x - dx * u, ez = z - dz * u, d = Math.hypot(ex, ez);
        if (d < edge[k]) edge[k] = d;
      }
  }
  for (let j = Math.max(0, Math.ceil(z0 + MAP_HZ)); j <= Math.min(H - 1, Math.floor(z1 + MAP_HZ)); j++) {
    const z = j - MAP_HZ, xs: number[] = [];
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; if ((a[1] > z) !== (b[1] > z)) xs.push(a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
    xs.sort((a, b) => a - b);
    for (let q = 0; q + 1 < xs.length; q += 2) for (let i = Math.max(0, Math.ceil(xs[q] + MAP_HX)); i <= Math.min(W - 1, Math.floor(xs[q + 1] + MAP_HX)); i++) inside[(j - J0) * n + i - I0] = 1;
  }
  for (let j = J0, k = 0; j <= J1; j++) for (let i = I0, o = j * W + I0; i <= I1; i++, k++, o++) {
    if (edge[k] > 1e17) { if (inside[k]) out[o] = -FAR; continue; }
    const d = edge[k], v = clamp(Math.round((inside[k] ? -d : d) * 10), -FAR, FAR); if (v < out[o]) out[o] = v;
  }
}

/** Flat city ground: carriageways at STREET_Y, kerb up to land and footpaths, lakes cut below. */
export type GroundFields = Pick<CityGround, 'road' | 'foot' | 'walk' | 'water' | 'green'>;
export class CityGround implements Ground {
  readonly top = STREET_Y + KERB + 0.1;
  /** Edge of anything vehicles drive on (classes 0-4). */
  readonly road: Sdf = new Int8Array(W * H).fill(FAR);
  /** Edge of the raised footpath beside avenues, main roads and streets (footpath = road > 0 and foot < 0). */
  readonly foot: Sdf = new Int8Array(W * H).fill(FAR);
  /** Park walks and pedestrian streets. */
  readonly walk: Sdf = new Int8Array(W * H).fill(FAR);
  readonly water: Sdf = new Int8Array(W * H).fill(FAR);
  readonly green: Sdf = new Int8Array(W * H).fill(FAR);
  /** Around fields that were worked out before. */
  static of(f: GroundFields): CityGround { return Object.assign(Object.create(CityGround.prototype) as CityGround, { top: STREET_Y + KERB + 0.1, road: f.road, foot: f.foot, walk: f.walk, water: f.water, green: f.green }); }
  constructor() {
    const pl = getPlan();
    for (const r of pl.roads) {
      if (r.c === 5) { line(r.p, r.w / 2, 4, this.walk); continue; }
      line(r.p, r.w / 2, 12, this.road);
      if (FOOTPATH[r.c]) line(r.p, r.w / 2 + FOOTPATH[r.c], 8, this.foot);
    }
    for (const w of pl.water) area(w.p, this.water);
    for (const g of pl.green) area(g.p, this.green, 8);
  }
  /** Signed distance in metres. */
  sd(g: Sdf, x: number, z: number): number {
    const fx = clamp(x + MAP_HX, 0, W - 1.001), fz = clamp(z + MAP_HZ, 0, H - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * W + i;
    return ((g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + W] * (1 - u) + g[k + W + 1] * u) * v) / 10;
  }
  height(x: number, z: number): number {
    const r = this.sd(this.road, x, z), land = STREET_Y + (r <= 0 ? 0 : r >= 0.12 ? KERB : (KERB * r) / 0.12);
    if (r < 0.5) return land; // a road over a lake is a causeway
    const w = this.sd(this.water, x, z);
    return w >= 0.4 ? land : lerp(-2.1, land, smoothstep(-7, 0.4, w) * smoothstep(-1.6, 0.4, w) * 0.55 + smoothstep(-7, 0.4, w) * 0.45);
  }
  normal(x: number, z: number, out: { x: number; y: number; z: number }) {
    const e = 0.5, dx = this.height(x - e, z) - this.height(x + e, z), dz = this.height(x, z - e) - this.height(x, z + e), l = Math.hypot(dx, 2 * e, dz);
    out.x = dx / l; out.y = (2 * e) / l; out.z = dz / l;
    return out;
  }
  surf(x: number, z: number): Surface {
    if (this.sd(this.road, x, z) < 0) return 'road';
    if (this.sd(this.water, x, z) < 0) return 'dirt';
    if (this.sd(this.foot, x, z) < 0 || this.sd(this.walk, x, z) < 0) return 'concrete';
    return this.sd(this.green, x, z) < 0 ? 'grass' : 'concrete';
  }
}
