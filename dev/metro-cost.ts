/** Mesh cost of the metro alone: DEADLINE_MAP=city npx tsx dev/metro-cost.ts. base = drawn for the whole map, near = full pieces of one 16 m cell row, only close to the camera. */
import { getCity, LAND_Y } from '../shared/map/dhaka/city';
import { metro } from '../shared/map/dhaka/landmarks/metro';
import { K } from '../shared/map/structures/kit';
import { buildBase, buildNear, type Chunk } from '../shared/map/structures/mesh';
const G = getCity().ground, sum = (l: Chunk[]) => { const o: Record<string, number> = {}; let all = 0, v = 0; for (const c of l) { const t = c.idx.n / 3; o[c.kind] = (o[c.kind] ?? 0) + t; all += t; v += c.nv; } return { all, v, o }; };
let T = 0, N = 0, V = 0; const P: any[] = [], Q: any[] = [];
for (const d of metro) { const c = { terrain: G, parts: [], props: [], loot: [], keep: [], doors: [] } as any; d.build(new K(c, d.area, d.x, LAND_Y, d.z, d.rot), c); P.push(...c.parts); Q.push(...c.props); const b = sum(buildBase(c.parts, c.props, null, null).chunks), n = sum(buildNear(c.parts, c.props, null, null)); T += b.all; N += n.all; V += b.v; console.log(d.id.padEnd(20), 'base', b.all, 'triangles', JSON.stringify(b.o), '| near, whole landmark', n.all, JSON.stringify(n.o)); }
console.log('all: base', T, 'triangles,', V, 'corners; near', N, 'triangles in total (a player sees a small part)', 'parts', P.length, 'props', Q.length, 'drawn parts', P.filter((p) => p.tint !== -1).length);
