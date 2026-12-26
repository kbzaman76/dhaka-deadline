/** Everything built by hand on the island. Pure and deterministic: the server and every client run the same code. */
import { mulberry32 } from '../math';
import { AREAS, type Terrain } from './terrain';
import type { LootSpot, StructureData } from './types';
import { Ctx, K, type Doorway, type PropPlacement } from './structures/kit';
import { bazar } from './structures/bazar';
import { shipyard } from './structures/shipyard';
import { station } from './structures/station';
import { radar } from './structures/radar';
import { jele } from './structures/jele';
import { bhata } from './structures/bhata';
import { tea } from './structures/tea';
import { wild } from './structures/wild';
export type { Doorway, PropPlacement } from './structures/kit';

let lastProps: PropPlacement[] = [];
let lastDoors: Doorway[] = [];
/** Every walk-through opening of the last buildStructures() call (used by the walk check, handy for bots). */
export function getDoors(): Doorway[] { return lastDoors; }
/** Visual-only objects belonging to the last buildStructures() call. Their collision is already in parts (tint -1 = do not draw). */
export function getProps(): PropPlacement[] { return lastProps; }

const BUILD: Record<string, (k: K) => void> = { bazar, shipyard, station, radar, jele, bhata, tea };
/** Loot spots kept per place; the layouts offer more than the match needs. */
const LOOT: Record<string, number> = { bazar: 28, shipyard: 20, station: 14, radar: 13, jele: 13, bhata: 11, tea: 11, wild: 18 };

/** Keeps the best-spaced spots of a place: every tier 3 first, then whatever lies farthest from those already kept. */
function thin(all: LootSpot[], max: number): LootSpot[] {
  if (all.length <= max) return all;
  const keep = all.filter((l) => l.tier === 3).slice(0, max), rest = all.filter((l) => !keep.includes(l));
  if (!keep.length) keep.push(rest.shift()!);
  while (keep.length < max) {
    let bi = 0, bd = -1;
    rest.forEach((l, i) => { let d = 1e9; for (const q of keep) d = Math.min(d, Math.hypot(l.x - q.x, (l.y - q.y) * 2, l.z - q.z)); d *= l.tier === 2 ? 1.25 : 1; if (d > bd) { bd = d; bi = i; } });
    keep.push(rest.splice(bi, 1)[0]);
  }
  return all.filter((l) => keep.includes(l));
}

export function buildStructures(t: Terrain): StructureData {
  const c = new Ctx(t);
  AREAS.forEach((a, i) => {
    const fn = BUILD[a.id];
    if (!fn) return;
    c.rng = mulberry32(1000 + i * 77);
    fn(new K(c, a.id, a.x, a.h, a.z));
  });
  c.rng = mulberry32(4242);
  wild(c);
  lastProps = c.props;
  lastDoors = c.doors;
  return { parts: c.parts, loot: Object.keys(LOOT).flatMap((id) => thin(c.loot.filter((l) => l.area === id), LOOT[id])), keepOut: c.keepOut };
}
