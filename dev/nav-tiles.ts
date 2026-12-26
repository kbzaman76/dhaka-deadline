/** How the solids of the current map fall on 8 m tiles: npx tsx dev/nav-tiles.ts (DEADLINE_MAP=city) */
import { getMap } from '../shared/map';
import { MAP_HX, MAP_HZ } from '../shared/constants';
const map = getMap(), col = map.col;
let n = 0, empty = 0, one = 0, full = 0, few = 0, many = 0, hits = 0;
for (let z = -MAP_HZ + 4; z < MAP_HZ; z += 8) for (let x = -MAP_HX + 4; x < MAP_HX; x += 8) {
  let k = 0, f = 0;
  col.near(x, z, 0.01, (c) => {
    const co = Math.cos(c.rot), si = Math.sin(c.rot);
    let inside = 0;
    for (const [a, b] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) { const dx = x + a - c.x, dz = z + b - c.z; if (Math.abs(dx * co - dz * si) < c.hx && Math.abs(dx * si + dz * co) < c.hz) inside++; }
    k++; if (inside === 4) f = 1;
  });
  n++; hits += k;
  if (!k) empty++; else if (f && k === 1) full++; else if (k === 1) one++; else if (k < 5) few++; else many++;
}
const pc = (v: number) => ((v / n) * 100).toFixed(1) + '%';
console.log(`${n} tiles, ${col.list.length} solids; none ${pc(empty)}, covered by one ${pc(full)}, one ${pc(one)}, 2-4 ${pc(few)}, more ${pc(many)}; ${(hits / n).toFixed(1)} per tile`);
