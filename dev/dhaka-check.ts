/** Builds the bare city ground and prints a few facts: npx tsx dev/dhaka-check.ts */
import { CityGround, GRID } from '../shared/map/dhaka/ground';
import { getPlan } from '../shared/map/dhaka/plan';
const t = performance.now(), g = new CityGround(), p = getPlan();
console.log('ground', (performance.now() - t).toFixed(0), 'ms', GRID, 'buildings', p.buildings.length, 'roads', p.roads.length);
let n = 0, road = 0, foot = 0, wet = 0, green = 0; for (let z = -350; z < 350; z += 3) for (let x = -698; x < 698; x += 3) { n++; if (g.sd(g.road, x, z) < 0) road++; else if (g.sd(g.foot, x, z) < 0) foot++; else if (g.sd(g.water, x, z) < 0) wet++; else if (g.sd(g.green, x, z) < 0) green++; }
console.log({ road: road / n, foot: foot / n, wet: wet / n, green: green / n });
const h0 = performance.now(); let s = 0; for (let i = 0; i < 1e6; i++) s += g.height((i * 7.13) % 1390 - 695, (i * 3.77) % 700 - 350); console.log('1M height()', (performance.now() - h0).toFixed(0), 'ms', s > 0);
