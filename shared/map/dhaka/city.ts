/** Puts the city together: ground, plain blocks, hand-made places, street life, trees, collision, loot. Pure and deterministic. */
import { holyAt, holyRoofs } from './holy';
import { BOOTH, boothSolid, placeBooths, type Booth } from '../../booths';
import { ColliderWorld } from '../../colliders';
import { mulberry32 } from '../../math';
import { Ctx, K, type Doorway, type PropPlacement } from '../structures/kit';
import { MAT_SURF, type LootSpot, type Part, type Veg } from '../types';
import { addVegetationColliders } from '../vegetation';
import { CITY_AREAS } from './areas';
import { LAND_Y, STOREY, blockHeight, type City } from './city-base';
import { MAP_HX, MAP_HZ } from './frame';
import { CityGround, FOOTPATH } from './ground';
import { campus } from './landmarks/campus';
import { court } from './landmarks/court';
import { metro } from './landmarks/metro';
import { motijheel } from './landmarks/motijheel';
import { paltan } from './landmarks/paltan';
import { parks } from './landmarks/parks';
import { openHouses } from './open';
import { POCKETS } from './pockets.data';
import { getPlan } from './plan';
import { roofSolids } from './roofs';
import { street } from './street';
import { cityTrees } from './trees';
import type { Footprint, LandmarkDef } from './types';

export { LAND_Y, STOREY, blockHeight, type City };
export const LANDMARKS: LandmarkDef[] = [...metro, ...campus, ...parks, ...court, ...paltan, ...motijheel];
const within = (f: Footprint, x: number, z: number, pad = 0) => { const c = Math.cos(f.rot), s = Math.sin(f.rot), dx = x - f.x, dz = z - f.z; return Math.abs(dx * c - dz * s) <= f.hx + pad && Math.abs(dx * s + dz * c) <= f.hz + pad; };

let cached: City | null = null;
export function getCity(): City {
  if (cached) return cached;
  const ground = new CityGround(), plan = getPlan(), col = new ColliderWorld(ground), ctx = new Ctx(ground as never);
  const gone = new Set(LANDMARKS.flatMap((l) => l.osm)), clear = LANDMARKS.flatMap((l) => l.clear ?? []);
  let blocks = plan.buildings.filter((b) => !gone.has(b.id) && !clear.some((f) => within(f, b.x, b.z)));
  LANDMARKS.forEach((l, i) => { ctx.rng = mulberry32(1000 + i * 77); l.build(new K(ctx, l.area, l.x, LAND_Y, l.z, l.rot), ctx); });
  ctx.rng = mulberry32(5151);
  const opened = openHouses(ctx, blocks);
  blocks = blocks.filter((b) => !opened.has(b.id));
  for (const b of blocks) { const h = blockHeight(b); col.add({ t: 'box', x: b.x, y: LAND_Y + h / 2 - 0.5, z: b.z, hx: b.hx, hy: h / 2 + 0.5, hz: b.hz, rot: b.rot, surf: 'concrete' }); }
  roofSolids(blocks, LAND_Y, blockHeight, col);
  let done = 0;
  const flush = () => { for (; done < ctx.parts.length; done++) { const p = ctx.parts[done]; if (p.solid === false || p.t === 'prism' || p.t === 'cone') continue; col.add({ t: p.t, x: p.x, y: p.y, z: p.z, hx: p.hx, hy: p.hy, hz: p.hz, rot: p.rot, surf: MAT_SURF[p.mat], soft: p.soft }); } };
  flush();
  const q = { x: 0, z: 0 };
  // the kept-clear footprints in 16 m cells, because the free places of a whole city are asked for some hundred thousand times
  const CS = 16, PAD = 4, CW = Math.ceil((MAP_HX * 2) / CS) + 3, kept = new Map<number, Footprint[]>(), cell = (v: number, half: number) => Math.floor((v + half) / CS) + 1;
  const keep = (f: Footprint) => { const c = Math.abs(Math.cos(f.rot)), s = Math.abs(Math.sin(f.rot)), ex = f.hx * c + f.hz * s + PAD * 1.5, ez = f.hx * s + f.hz * c + PAD * 1.5; for (let v = cell(f.z - ez, MAP_HZ); v <= cell(f.z + ez, MAP_HZ); v++) for (let u = cell(f.x - ex, MAP_HX); u <= cell(f.x + ex, MAP_HX); u++) { const k = v * CW + u, l = kept.get(k); if (l) l.push(f); else kept.set(k, [f]); } };
  clear.forEach(keep);
  const taken = (x: number, z: number, r: number) => { const l = r <= PAD ? kept.get(cell(z, MAP_HZ) * CW + cell(x, MAP_HX)) : clear; if (l) for (const f of l) if (within(f, x, z, r)) return true; return false; };
  /** True when a circle on the land touches no building, no hand-made place and no water. */
  const free = (x: number, z: number, r: number) => { if (Math.abs(x) > MAP_HX - 4 || Math.abs(z) > MAP_HZ - 4 || ground.sd(ground.water, x, z) < r || taken(x, z, r)) return false; q.x = x; q.z = z; return !col.resolve(q, ground.height(x, z), 2.4, r, 0.1); };
  const boothFree = (x: number, z: number, r: number) => { if (!free(x, z, r) || holyAt(x, undefined, z, 8)) return false; q.x = x; q.z = z; return !col.resolve(q, ground.height(x, z), BOOTH.top + 0.2, 0.45, 0.1); }; // no balcony in the way of the mast, and none beside a place of worship
  const booths = placeBooths(plan.roads, CITY_AREAS, boothFree, (x, z) => ground.height(x, z), (c) => FOOTPATH[c as 0], (x, z) => ground.sd(ground.road, x, z));
  for (const b of booths) { boothSolid(b, col); const f = { x: b.x, z: b.z, hx: 1.1, hz: 1.7, rot: b.yaw }; clear.push(f); keep(f); } // room to stand in front
  ctx.rng = mulberry32(6161);
  street(ctx, free); flush();
  if (!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.NO_COVERS) for (const [x, z, hx, hz, y] of POCKETS) ctx.parts.push({ t: 'box', x, y: y - 0.05, z, hx, hy: 0.07, hz, rot: 0, mat: 'tinGrey' });
  flush();
  const veg = cityTrees(ground, free); addVegetationColliders(veg, col);
  holyRoofs(col);
  const loot = ctx.loot.filter((l) => !holyAt(l.x, l.y, l.z, 1)), r = mulberry32(77);
  for (let i = 0, guard = 0; i < 90 && guard < 6000; guard++) { // open-ground loot so no walk is empty: near places people land on
    const a = CITY_AREAS[i % CITY_AREAS.length], w = r() * Math.PI * 2, d = 12 + r() * 85, x = a.x + Math.cos(w) * d, z = a.z + Math.sin(w) * d;
    if (ground.sd(ground.road, x, z) < 0.4 || !free(x, z, 0.7) || holyAt(x, undefined, z, 1)) continue;
    loot.push({ x, y: ground.height(x, z), z, tier: 1, area: a.id }); i++;
  }
  return (cached = { ground, plan, booths, blocks, col, parts: ctx.parts, props: ctx.props, doors: ctx.doors, loot, veg });
}
