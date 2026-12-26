/** Pictures in station coordinates (X along the line, Y above the land, Z to the right): npx tsx dev/metro-shot.ts <outdir> <station|s=…> [q=mid] [extra] name:X,Y,Z:X,Y,Z … */
import { spawnSync } from 'node:child_process';
import { STATIONS, metroAt } from '../shared/map/dhaka/train-path';
const [out, st, ...rest] = process.argv.slice(2), S = STATIONS.find((q) => q.id === st), m = metroAt(S ? S.s : +st.slice(2)), opt = rest.filter((r) => !r.includes(':')).join('&') || 'q=mid';
const W = (v: string) => { const [x, y, z] = v.split(',').map(Number); return [m.x + m.tx * x - m.tz * z, 1.35 + y, m.z + m.tz * x + m.tx * z].map((q) => q.toFixed(2)).join(','); };
const jobs = rest.filter((r) => r.includes(':')).map((r) => { const [n, a, b] = r.split(':'); return `${n}=/dev/${process.env.PAGE ?? 'city.html'}?cam=${W(a)}&at=${W(b)}&${opt}`; });
const r = spawnSync('node', ['dev/shot.mjs', out, ...jobs], { encoding: 'utf8', timeout: 150000 }); console.log((r.stdout + r.stderr).split('\n').filter((l) => !l.includes('404') && !l.includes('city data')).join('\n'));
