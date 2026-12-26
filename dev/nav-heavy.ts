/** Makes the city heavier for tests: random open houses with stairs, and small solids like trees, poles and parked cars. */
import type { City } from '../shared/map/dhaka/city';
import type { GameMap } from '../shared/map';
import { mulberry32 } from '../shared/math';
import { Ctx, K } from '../shared/map/structures/kit';
import { house, type Bays } from '../shared/map/structures/house';
import { MAT_SURF } from '../shared/map/types';

/** Add about `solids` solids to a map that has just been built and has no Nav yet. Deterministic. */
export function makeHeavy(map: GameMap, solids: number, seed = 5) {
  const city = map.city as City, col = map.col, g = city.ground, r = mulberry32(seed), c = new Ctx(g as never), before = col.list.length, q = { x: 0, z: 0 };
  c.rng = mulberry32(seed + 1);
  const free = (x: number, z: number, rad: number) => { if (Math.abs(x) > 690 || Math.abs(z) > 344 || g.sd(g.water, x, z) < rad) return false; q.x = x; q.z = z; return !col.resolve(q, g.height(x, z), 3, rad, 0.1); };
  const flush = () => { for (const p of c.parts) if ((p.solid as boolean | undefined) !== false && p.t !== 'prism' && p.t !== 'cone') col.add({ t: p.t, x: p.x, y: p.y, z: p.z, hx: p.hx, hy: p.hy, hz: p.hz, rot: p.rot, surf: MAT_SURF[p.mat], soft: p.soft }); c.parts.length = 0; };
  let houses = 0;
  const look = { wall: 'plasterCream', trim: 'concrete', wood: 'wood' } as const;
  // four in five of the new solids are houses, the rest small things in the street
  for (let i = 0; i < 60000 && col.list.length - before < solids * 0.8; i++) {
    const x = (r() - 0.5) * 1370, z = (r() - 0.5) * 680, w = 7.5 + r() * 3, d = 8 + r() * 2.5;
    if (g.sd(g.road, x, z) < d / 2 + 2 || !free(x, z, Math.hypot(w, d) / 2 + 0.8)) continue;
    const n = 1 + Math.floor(r() * 3), bays: Bays[] = [];
    for (let s = 0; s < n; s++) bays.push(s ? ['WWW', 'W.W', '.W.', 'W.W'] : [r() < 0.5 ? 'WDW' : 'SDW', 'W.D', '.W.', 'WDW']);
    house(new K(c, 'x', x, 1.35, z, r() < 0.7 ? 0.12 * Math.floor(r() * 5) : r() * 6), { w, d, bays, look, stair: 'in', fit: ['shop', 'home', 'office'], part: [true, r() < 0.5], roof: 'tc', balcony: r() < 0.4 ? [0, 3] : undefined });
    flush(); houses++;
  }
  let small = 0;
  for (let i = 0; i < 90000 && col.list.length - before < solids; i++) {
    const x = (r() - 0.5) * 1380, z = (r() - 0.5) * 690, k = r();
    if (!free(x, z, 1.2)) continue;
    const y = g.height(x, z), road = g.sd(g.road, x, z);
    if (road < -1) { if (road > -2.2 && k < 0.5) col.add({ t: 'box', x, y: y + 0.75, z, hx: 0.9, hy: 0.75, hz: 2.1, rot: r() * 0.4, surf: 'metal' }); else continue; }
    else if (k < 0.7) col.add({ t: 'cyl', x, y: y + 2, z, hx: 0.15 + r() * 0.4, hy: 2.2, hz: 0.3, rot: 0, surf: 'wood' });
    else col.add({ t: 'box', x, y: y + 0.45, z, hx: 0.5 + r(), hy: 0.45 + r() * 0.3, hz: 0.4, rot: r() * 3, surf: 'wood' });
    small++;
  }
  for (const l of c.loot) if (r() < 0.35) map.loot.push(l);
  return { houses, small, solids: col.list.length };
}
