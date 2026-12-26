/**
 * Deterministic planting plan for the island. No three.js: the server runs it too, because trunks and boulders are cover.
 * Placement follows how a delta village is really planted: coconut on the shore, betel and banana round the houses, mango
 * along the roads and in groves, one old banyan where people meet, bamboo at the back, clipped tea on the hill contours.
 */
import type { ColliderWorld } from '../colliders';
import { fbm, mulberry32, noise2, TAU } from '../math';
import { addCityVegCollider, cityVariant, type CityVegVariant } from './dhaka/trees';
import { AREAS, areaById, ROADS, type Terrain } from './terrain';
import type { CityVegKind, StructureData, Veg, VegKind as AnyVegKind } from './types';
type VegKind = Exclude<AnyVegKind, CityVegKind>;

/** Free radius each kind wants around itself (centre to centre uses the sum of both). */
const SPACE: Record<VegKind, number> = { palm: 1.9, banyan: 8.5, mango: 3.9, bamboo: 2.6, teaTree: 0.62, bush: 1.0, rockS: 0.8, rockL: 2.0, betel: 1.0 };
const SOLID_TREE: Record<VegKind, boolean> = { palm: true, banyan: true, mango: true, bamboo: true, betel: true, rockL: true, teaTree: false, bush: false, rockS: false };
const G = 10, GN = 42;

export function scatterVegetation(t: Terrain, st: StructureData): Veg[] {
  const out: Veg[] = [], r = mulberry32(4242), grid: number[][] = Array.from({ length: GN * GN }, () => []), nrm = { x: 0, y: 0, z: 0 };
  const cell = (v: number) => Math.max(0, Math.min(GN - 1, Math.floor((v + 210) / G)));
  const beel = areaById('beel'), tea = areaById('tea'), radar = areaById('radar');
  const lakeD = (x: number, z: number) => Math.hypot(x - beel.x, z - beel.z);

  /** Room for kind k of scale s at (x,z)? */
  const free = (k: VegKind, x: number, z: number, s: number): boolean => {
    if (Math.abs(x) > 196 || Math.abs(z) > 196) return false;
    const rad = SPACE[k] * s, tree = SOLID_TREE[k];
    if (t.roadDist(x, z) < (k === 'banyan' ? 7.5 : tree ? 5 : 3.9)) return false;
    const m = k === 'banyan' ? 5 : k === 'mango' ? 2.2 : tree ? 1.1 : 0.7;
    for (const q of st.keepOut) { const dx = x - q.x, dz = z - q.z, d = q.r + m; if (dx * dx + dz * dz < d * d) return false; }
    const c = Math.ceil((rad + 8.5) / G), cx = cell(x), cz = cell(z);
    for (let j = Math.max(0, cz - c); j <= Math.min(GN - 1, cz + c); j++) for (let i = Math.max(0, cx - c); i <= Math.min(GN - 1, cx + c); i++) for (const n of grid[j * GN + i]) {
      const v = out[n], d = (rad + SPACE[v.k as VegKind] * v.s) * (k === v.k ? 1 : 0.8), dx = v.x - x, dz = v.z - z;
      if (dx * dx + dz * dz < d * d) return false;
    }
    return true;
  };
  const add = (k: VegKind, x: number, z: number, s: number, rot = r() * TAU, sink = 0): boolean => {
    if (!free(k, x, z, s)) return false;
    out.push({ k, x, y: t.height(x, z) - sink, z, rot, s });
    grid[cell(z) * GN + cell(x)].push(out.length - 1);
    return true;
  };
  /** Random draws in a box until n are planted. `rule` gets height and slope cosine and returns the chance to keep. */
  const sow = (k: VegKind, n: number, x0: number, z0: number, x1: number, z1: number, s0: number, s1: number, rule: (x: number, z: number, h: number, ny: number) => number, sink = 0) => {
    for (let i = 0, g = 0; i < n && g < n * 26; g++) {
      const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0), h = t.height(x, z);
      if (h < 0.35) continue;
      const p = rule(x, z, h, t.normal(x, z, nrm).y);
      if (p > 0 && r() < p && add(k, x, z, s0 + r() * (s1 - s0), undefined, sink)) i++;
    }
  };
  const ring = (k: VegKind, n: number, a: { x: number; z: number; r: number }, r0: number, r1: number, s0: number, s1: number, minH = 1, clump = 1) => {
    for (let i = 0, g = 0; i < n && g < n * 14; g++) {
      const an = r() * TAU, d = a.r * (r0 + (r1 - r0) * r()), x = a.x + Math.cos(an) * d, z = a.z + Math.sin(an) * d;
      if (t.height(x, z) < minH || t.normal(x, z, nrm).y < 0.86) continue;
      for (let c = 0; c < clump && i < n; c++) { const q = r() * TAU, e = c ? SPACE[k] * (2.1 + r() * 1.2) : 0; const X = x + Math.cos(q) * e, Z = z + Math.sin(q) * e; if (t.height(X, Z) >= minH && add(k, X, Z, s0 + r() * (s1 - s0))) i++; }
    }
  };

  // ---- landmark banyans first, they need the most room
  for (const [x, z] of [[-52, 34], [62, -8], [-28, -52], [48, 92], [-20, 88], [-128, 58], [52, -78], [98, 22], [-76, -40]]) {
    for (let g = 0; g < 40; g++) { const a = g * 2.4, d = g * 0.55, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (t.height(X, Z) > 1.6 && t.normal(X, Z, nrm).y > 0.955 && t.padAt(X, Z) < 0.5 && add('banyan', X, Z, 0.9 + r() * 0.2, undefined, 0.1)) break; }
  }

  // ---- tea: clipped rows along the contours, with walking gaps, under thin shade trees
  for (const [dr, da] of [[34, 0.4], [41, 0.75], [38, 1.25], [33, 1.75], [42, 2.0], [36, 2.45], [44, 2.75], [32, 2.95], [39, 3.35], [24, 2.2], [24, 1.2]]) {
    const x = tea.x + Math.cos(da + 0.35) * dr, z = tea.z + Math.sin(da + 0.35) * dr;
    if (t.normal(x, z, nrm).y > 0.86 && t.height(x, z) > 6) add('mango', x, z, 0.82 + r() * 0.12);
  }
  for (let q = 0, rad = 15; rad < 51; rad += 2.45, q++) {
    const step = 1.56 / rad, off = r() * step;
    for (let a = 0.5 + off; a < 3.55; a += step) {
      const x = tea.x + Math.cos(a) * rad, z = tea.z + Math.sin(a) * rad;
      if (((a * rad + q * 2.7) % 19.5 + 19.5) % 19.5 < 1.9) continue; // path between blocks
      if (fbm(x * 0.045 + 7, z * 0.045, 2, 60) < (rad < 27 ? 0.5 : 0.41)) continue; // unplanted patches keep sight lines
      const h = t.height(x, z);
      if (h < 7.5 || t.normal(x, z, nrm).y < 0.84) continue;
      add('teaTree', x, z, 0.96 + r() * 0.1, Math.PI / 2 - a + (r() < 0.5 ? Math.PI : 0) + (r() - 0.5) * 0.06, 0.06);
    }
  }

  // ---- villages: coconut, betel, banana (banana is a 'bush' near houses, see vegVariant)
  const jele = areaById('jele'), bazar = areaById('bazar'), station = areaById('station'), bhata = areaById('bhata'), yard = areaById('shipyard');
  ring('palm', 22, jele, 0.35, 1.25, 0.82, 1.12, 1.1);
  ring('palm', 12, bazar, 0.82, 1.35, 0.85, 1.1, 1.1);
  ring('palm', 8, station, 0.8, 1.3, 0.85, 1.1, 1.1);
  ring('palm', 8, bhata, 0.85, 1.35, 0.8, 1.05, 1.1);
  ring('palm', 8, yard, 0.92, 1.3, 0.85, 1.1, 1.3);
  ring('betel', 20, jele, 0.5, 1.3, 0.8, 1.05, 1.2, 4);
  ring('betel', 18, bazar, 0.8, 1.3, 0.85, 1.1, 1.2, 4);
  ring('betel', 14, station, 0.8, 1.35, 0.85, 1.1, 1.2, 4);
  ring('bamboo', 7, jele, 0.95, 1.55, 0.85, 1.1, 1.3, 2);
  ring('bamboo', 8, bazar, 1.05, 1.6, 0.85, 1.12, 1.3, 2);
  ring('bamboo', 6, station, 1.0, 1.6, 0.85, 1.1, 1.3, 2);
  ring('bamboo', 5, beel, 1.55, 2.1, 0.85, 1.1, 1.3, 2);
  ring('mango', 9, bazar, 0.86, 1.05, 0.85, 1.05, 1.3);
  ring('mango', 7, station, 0.86, 1.1, 0.85, 1.05, 1.3);
  ring('bush', 16, jele, 0.45, 1.25, 0.8, 1.15, 1.1);
  ring('bush', 14, bazar, 0.85, 1.35, 0.8, 1.15, 1.1);
  ring('bush', 10, station, 0.85, 1.35, 0.8, 1.15, 1.1);
  ring('palm', 9, beel, 1.32, 1.7, 0.85, 1.1, 0.9);

  // ---- roadside mango and rain trees, staggered left and right with gaps to shoot through
  for (const line of ROADS) for (let s = 0; s < line.length - 1; s++) {
    const [ax, az] = line[s], [bx, bz] = line[s + 1], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l;
    for (let d = r() * 9; d < l; d += 11 + r() * 13) {
      const sd = r() < 0.5 ? -1 : 1, o = sd * (7.2 + r() * 3.4), x = ax + ((bx - ax) * d) / l + nx * o, z = az + ((bz - az) * d) / l + nz * o;
      if (t.height(x, z) > 1.8 && t.padAt(x, z) < 0.3 && t.normal(x, z, nrm).y > 0.87) add(r() < 0.8 ? 'mango' : 'palm', x, z, 0.85 + r() * 0.3);
    }
  }

  // ---- coconut fringe on the beaches, thicker in drifts
  sow('palm', 96, -196, -60, 196, 196, 0.8, 1.2, (x, z, h, ny) => (h > 0.9 && h < 5 && ny > 0.86 && lakeD(x, z) > 60 && Math.hypot(x, z) > 118 && t.padAt(x, z) < 0.6 ? 0.2 + 1.4 * Math.max(0, noise2(x * 0.045, z * 0.045, 71) - 0.42) : 0));
  // ---- groves and single trees inland
  sow('mango', 78, -180, -150, 180, 150, 0.82, 1.24, (x, z, h, ny) => (h > 2.4 && ny > 0.88 && t.padAt(x, z) < 0.2 && Math.hypot(x - tea.x, z - tea.z) > 46 && Math.hypot(x - radar.x, z - radar.z) > 34 ? (noise2(x * 0.028, z * 0.028, 72) > 0.56 ? 0.9 : 0.07) : 0));
  sow('bamboo', 12, -170, -140, 170, 130, 0.85, 1.12, (x, z, h, ny) => (h > 2 && ny > 0.9 && t.padAt(x, z) < 0.15 && noise2(x * 0.04, z * 0.04, 73) > 0.6 ? 0.7 : 0));

  // ---- rocks: cliffs, hill shoulders, a scatter on the shore and in the open fields as cover
  sow('rockL', 34, -196, -196, 196, 60, 1.15, 2.1, (_x, _z, h, ny) => (h > 3 && ny < 0.9 && ny > 0.62 ? 0.75 : 0), 0.35);
  sow('rockL', 20, -170, -120, 170, 130, 1.0, 1.7, (x, z, h, ny) => (h > 2.2 && ny > 0.9 && t.padAt(x, z) < 0.1 ? 0.5 : 0), 0.25);
  sow('rockL', 12, -196, -196, 196, 196, 1.0, 1.8, (x, z, h) => (h < 1.5 && lakeD(x, z) > 50 && t.padAt(x, z) < 0.1 ? 0.7 : 0), 0.3);
  sow('rockS', 90, -196, -196, 196, 196, 0.35, 0.8, (x, z, h, ny) => (t.padAt(x, z) > 0.3 ? 0 : ny < 0.88 ? 0.8 : h < 1.7 ? 0.4 : 0.05), 0.1);

  // ---- undergrowth: hugging trees and bamboo first, then loose in the fields and along the water
  for (let i = 0, n = out.length; i < n; i++) {
    const v = out[i];
    if ((v.k !== 'mango' && v.k !== 'bamboo' && v.k !== 'banyan') || r() > 0.42) continue;
    const a = r() * TAU, d = SPACE[v.k as VegKind] * v.s * 0.8 + 1.1 + r() * 1.5, x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d;
    if (t.height(x, z) > 1.2 && t.padAt(x, z) < 0.6) add('bush', x, z, 0.75 + r() * 0.5);
  }
  sow('bush', 110, -196, -196, 196, 196, 0.75, 1.3, (x, z, h, ny) => (h > 0.6 && h < 2.7 && ny > 0.8 && Math.hypot(x, z) > 120 && t.padAt(x, z) < 0.5 ? (noise2(x * 0.06, z * 0.06, 75) > 0.45 ? 0.9 : 0.1) : 0)); // kash belt
  ring('bush', 34, beel, 1.0, 1.42, 0.7, 1.15, 0.15);
  sow('bush', 70, -180, -170, 180, 150, 0.7, 1.25, (x, z, h, ny) => (h > 2.6 && ny > 0.84 && t.padAt(x, z) < 0.25 ? (noise2(x * 0.05, z * 0.05, 74) > 0.55 ? 0.7 : 0.1) : 0));
  return out;
}

export type VegVariant = 'palmA' | 'palmB' | 'betel' | 'bamboo' | 'banyan' | 'mangoA' | 'mangoB' | 'mangoC' | 'bush' | 'banana' | 'kash' | 'tea' | 'rockA' | 'rockB' | CityVegVariant;
/** Which model draws an item. Pure function of the item, so it never travels over the network. */
export function vegVariant(v: Veg): VegVariant {
  const h = ((v.rot * 9301.7) % 1 + 1) % 1;
  switch (v.k) {
    case 'palm': return h < 0.62 ? 'palmA' : 'palmB';
    case 'mango': return Math.hypot(v.x - 104, v.z + 92) < 56 ? 'mangoC' : h < 0.42 ? 'mangoA' : h < 0.76 ? 'mangoB' : 'mangoC';
    case 'rockL': case 'rockS': return h < 0.55 ? 'rockA' : 'rockB';
    case 'teaTree': return 'tea';
    case 'bush': {
      if (v.y < 2.7 && (Math.hypot(v.x - 6, v.z + 98) < 44 || Math.hypot(v.x, v.z) > 120) && h < 0.8) return 'kash';
      for (const a of AREAS) if (a.id !== 'beel' && a.id !== 'radar' && a.id !== 'tea' && Math.hypot(v.x - a.x, v.z - a.z) < a.r * 1.45 && h < 0.6) return 'banana';
      return 'bush';
    }
    case 'betel': case 'bamboo': case 'banyan': return v.k;
    default: return cityVariant(v);
  }
}

/** Trunks and boulders stop bodies, bullets and sight. Leaves, bushes and tea only hide you. */
export function addVegetationColliders(veg: Veg[], col: ColliderWorld) {
  for (const v of veg) {
    const s = v.s, c = Math.cos(v.rot), n = Math.sin(v.rot);
    const cyl = (lx: number, lz: number, y0: number, y1: number, rad: number, surf: 'wood' | 'concrete') =>
      col.add({ t: 'cyl', x: v.x + (lx * c + lz * n) * s, y: v.y + ((y0 + y1) / 2) * s, z: v.z + (-lx * n + lz * c) * s, hx: rad * s, hy: ((y1 - y0) / 2) * s, hz: rad * s, rot: 0, surf });
    switch (v.k) {
      case 'palm': { const lean = vegVariant(v) === 'palmA' ? 1.5 : 2.9; cyl(lean * 0.05, 0, -0.5, 2.2, 0.31, 'wood'); cyl(lean * 0.3, lean * 0.06, 2.2, 5.2, 0.22, 'wood'); break; }
      case 'betel': cyl(0.01, 0.01, -0.4, 5, 0.15, 'wood'); break;
      case 'mango': cyl(0, 0, -0.4, 2.7, 0.43, 'wood'); break;
      case 'banyan': cyl(0, 0, -0.5, 4.6, 1.22, 'wood'); break;
      case 'bamboo': cyl(0, 0, -0.3, 3.2, 0.72, 'wood'); break;
      case 'rockL': { const h = vegVariant(v) === 'rockA' ? 0.98 : 1.32; cyl(0.03, 0, -0.4, h, 0.93, 'concrete'); break; }
      default: addCityVegCollider(v, col);
    }
  }
}
