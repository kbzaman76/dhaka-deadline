import { ColliderWorld } from '../colliders';
import { mulberry32 } from '../math';
import { MAP_NAME } from '../which';
import { AREAS as ISLAND_AREAS, Terrain, type Area } from './terrain';
import { CITY_AREAS } from './dhaka/areas';
import { getCity } from './dhaka/city';
import type { City } from './dhaka/city-base';
import { buildStructures } from './structures';
import { addVegetationColliders, scatterVegetation } from './vegetation';
import { MAT_SURF, type LootSpot, type Part, type Veg } from './types';

export { MAP_NAME };
export const AREAS: Area[] = MAP_NAME === 'city' ? CITY_AREAS : ISLAND_AREAS;

export interface GameMap {
  terrain: Terrain; // on the city map this is a CityGround (city.ground): only height() and normal() exist on both
  /** Only on the city map. */
  city?: City;
  col: ColliderWorld;
  parts: Part[];
  veg: Veg[];
  loot: LootSpot[];
}
let cached: GameMap | null = null;
const ofCity = (c: City): GameMap => ({ city: c, get terrain() { return c.ground as unknown as Terrain; }, get col() { return c.col; }, get parts() { return c.parts; }, get veg() { return c.veg; }, get loot() { return c.loot; } }); // a stored city unpacks each list when it is first asked for
/** The finished city, read from its snapshot (snapshot.ts) by whoever has one at hand. Has to come before the first getMap(). */
export const setCity = (c: City) => { cached ??= ofCity(c); };

/** Build the island once. Pure and deterministic: server and every client get identical geometry. */
export function getMap(): GameMap {
  if (cached) return cached;
  if (MAP_NAME === 'city') return (cached = ofCity(getCity()));
  const terrain = new Terrain();
  const col = new ColliderWorld(terrain);
  const st = buildStructures(terrain);
  for (const p of st.parts) {
    if (p.solid === false || p.t === 'prism' || p.t === 'cone') continue;
    col.add({ t: p.t, x: p.x, y: p.y, z: p.z, hx: p.hx, hy: p.hy, hz: p.hz, rot: p.rot, surf: MAT_SURF[p.mat], soft: p.soft });
  }
  const veg = scatterVegetation(terrain, st);
  addVegetationColliders(veg, col);
  const loot = st.loot.slice();
  // a sprinkle of open-ground loot so no walk is empty
  const r = mulberry32(77);
  for (let i = 0, guard = 0; i < 34 && guard < 4000; guard++) {
    const x = (r() - 0.5) * 340, z = (r() - 0.5) * 340;
    if (terrain.height(x, z) < 1.2) continue;
    if (col.ground(x, z, 200) - terrain.height(x, z) > 0.1) continue;
    const q = { x, z };
    if (col.resolve(q, terrain.height(x, z), 1.7, 0.6, 0.2)) continue;
    loot.push({ x, y: terrain.height(x, z), z, tier: 1, area: 'wild' });
    i++;
  }
  cached = { terrain, col, parts: st.parts, veg, loot };
  return cached;
}

/** Name of the place at (x,z), or null in the wild. */
export function placeAt(x: number, z: number) {
  for (const a of AREAS) if (Math.hypot(x - a.x, z - a.z) < a.r * 1.25) return a;
  return null;
}
