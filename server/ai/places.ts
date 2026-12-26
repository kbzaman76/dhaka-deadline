import type { LootSpot } from '../../shared/map/types';
import type { GameMap } from '../../shared/map';
import { MAP_HX, MAP_HZ } from '../../shared/constants';
import type { Rng } from '../../shared/math';
import { F_INDOOR, F_LOW, F_OK, F_RAIL, F_PATH, F_TIGHT, F_UPPER, F_WET, navFor, type Nav } from './nav';

/** Somewhere worth walking to. tier 0 = a street corner or park walk, 1..3 = a loot spot. */
export interface Spot { x: number; y: number; z: number; node: number; tier: number }

/** Things on the plane, found by where they are. */
export class Field<T extends { x: number; z: number }> {
  readonly all: T[] = [];
  private cells = new Map<number, T[]>();
  constructor(private size: number) {}
  private key(x: number, z: number) { return Math.floor((x + MAP_HX) / this.size) * 512 + Math.floor((z + MAP_HZ) / this.size); }
  add(t: T) {
    this.all.push(t);
    const k = this.key(t.x, t.z), c = this.cells.get(k);
    if (c) c.push(t); else this.cells.set(k, [t]);
  }
  /** Up to n random ones between r0 and r1 metres from a point. The same one may come twice. */
  draw(r: Rng, x: number, z: number, r0: number, r1: number, n: number, fn: (t: T, d: number) => void) {
    for (let i = 0, tries = n * 4; i < n && tries > 0; tries--) {
      const a = r() * 6.2832, q = Math.sqrt(r0 * r0 + r() * (r1 * r1 - r0 * r0)), c = this.cells.get(this.key(x + Math.cos(a) * q, z + Math.sin(a) * q));
      if (!c) continue;
      const t = c[Math.floor(r() * c.length)], d = Math.hypot(t.x - x, t.z - z);
      if (d < r0 || d > r1) continue;
      fn(t, d); i++;
    }
  }
}

/** Everything the bots know about a map before anybody plays on it. Worked out once and shared by all worlds of the process. */
export class Places {
  readonly nav: Nav;
  /** Loot spots that can be walked to. */
  readonly loot = new Field<Spot>(24);
  /** A walking destination every 25 m or so, so that no quarter is left out: footpaths first, then any open ground. */
  readonly marks = new Field<Spot>(24);
  /** Roofs and upper floors under open sky, one per 9 m. */
  readonly perches = new Field<Spot>(24);

  constructor(map: GameMap) {
    const nav = (this.nav = navFor(map.col));
    for (const l of map.loot as LootSpot[]) {
      const node = nav.nearest(l.x, l.y, l.z, 2);
      if (node >= 0 && Math.abs(nav.y(node) - l.y) <= 1.6 && !(nav.flags[node] & F_RAIL)) this.loot.add({ x: l.x, y: l.y, z: l.z, node, tier: l.tier });
    }
    this.readRegions();
  }
  private readRegions() {
    const nav = this.nav, best = new Map<number, number>(), score = new Map<number, number>(), high = new Set<number>(), G = 25;
    for (let r = 0; r < nav.regions; r++) {
      const n = nav.regRep[r];
      if (n < 0) continue;
      const f = nav.flags[n];
      if (!(f & F_OK) || f & (F_LOW | F_RAIL)) continue;
      const x = nav.x(n), z = nav.z(n);
      if (f & F_UPPER) {
        if (f & (F_INDOOR | F_TIGHT) || nav.regSize[r] < 12 || nav.y(n) - nav.col.terrain.height(x, z) < 2.2) continue;
        const k = Math.floor((x + MAP_HX) / 9) * 512 + Math.floor((z + MAP_HZ) / 9);
        if (!high.has(k)) { high.add(k); this.perches.add({ x, y: nav.y(n), z, node: n, tier: 0 }); }
        continue;
      }
      if (f & F_WET || nav.regSize[r] < 40) continue;
      const k = Math.floor((x + MAP_HX) / G) * 512 + Math.floor((z + MAP_HZ) / G);
      // a footpath beats open ground, and a place with something solid beside it beats a bare one
      const s = (f & F_PATH ? 2 : 0) + (nav.regSize[r] < 250 ? 0.8 : 0) + (f & F_INDOOR ? 0.3 : 0) + ((Math.imul(r, 2654435761) >>> 20) & 255) / 256;
      if (s > (score.get(k) ?? -1)) { score.set(k, s); best.set(k, n); }
    }
    for (const n of best.values()) this.marks.add({ x: nav.x(n), y: nav.y(n), z: nav.z(n), node: n, tier: 0 });
  }
}

const cache = new WeakMap<object, Places>();
export function placesFor(map: GameMap): Places {
  let p = cache.get(map.col);
  if (!p) cache.set(map.col, (p = new Places(map)));
  return p;
}
