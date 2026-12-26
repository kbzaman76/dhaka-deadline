/** For a profiler: builds the navigation data once, or again and again (times=1). */
import { Nav } from '../server/ai/nav';
import { getMap } from '../shared/map';
import { makeHeavy } from './nav-heavy';
const map = getMap(), heavy = +(process.argv[2] ?? 0), times = +(process.argv[3] ?? 1);
if (heavy) makeHeavy(map, heavy);
for (let i = 0; i < times; i++) { const t = performance.now(); new Nav(map.col); console.log((performance.now() - t).toFixed(0), 'ms'); }
