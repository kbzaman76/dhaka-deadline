/**
 * Navigation data: how long it takes to build, how big it is, how fast it answers.
 * npx tsx dev/nav-bench.ts [heavy=0]   (DEADLINE_MAP=city for Dhaka; heavy = extra solids, for example 22000)
 */
import { F_INDOOR, F_OK, F_UPPER, Nav, Router, navFor } from '../server/ai/nav';
import { getMap } from '../shared/map';
import { mulberry32 } from '../shared/math';
import { calibrate } from './nav-calibrate';
import { makeHeavy } from './nav-heavy';

const heavy = +(process.argv[2] ?? 0);
const busy = calibrate();
console.log(`this machine now runs at ${(100 / busy).toFixed(0)}% of its idle speed`);
let t0 = performance.now();
const map = getMap();
console.log(`map ${(performance.now() - t0).toFixed(0)} ms, ${map.col.list.length} solids`);
if (heavy) console.log('heavier:', JSON.stringify(makeHeavy(map, heavy)));
const phase: Record<string, number> = {};
for (const k of ['prepare', 'ground', 'raster', 'surfaces', 'inner', 'seams', 'links', 'corners', 'centres', 'graph', 'reachable', 'prune']) {
  const P = Nav.prototype as any, f = P[k];
  P[k] = function (...a: any[]) { const t = performance.now(), r = f.apply(this, a); phase[k] = (phase[k] ?? 0) + performance.now() - t; return r; };
}
(globalThis as any).gc?.();
const m0 = process.memoryUsage();
t0 = performance.now();
const nav = navFor(map.col), cold = performance.now() - t0, peak = process.memoryUsage();
const show = () => Object.entries(phase).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ');
console.log(`nav cold ${cold.toFixed(0)} ms, about ${(cold / calibrate()).toFixed(0)} on an idle machine (${show()})`);
for (const k in phase) phase[k] = 0;
t0 = performance.now(); new Nav(map.col); console.log(`nav warm ${(performance.now() - t0).toFixed(0)} ms (${show()})`);
(globalThis as any).gc?.();
console.log('stats', JSON.stringify(nav.stats()), `process grew ${((peak.arrayBuffers + peak.heapUsed - m0.arrayBuffers - m0.heapUsed) / 1e6).toFixed(0)} MB right after the build`);

// ---- queries
const r = mulberry32(3), ok: number[] = [];
while (ok.length < 4000) { const n = Math.floor(r() * nav.pages * 256); if (nav.has(n) && nav.flags[n] & F_OK) ok.push(n); }
const pc = (a: number[], q: number) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(q * a.length))];
const router = new Router(nav);
{
  const ms: number[] = [], ex: number[] = [], slice: number[] = [], len: number[] = [];
  let miss = 0;
  for (let i = 0; i < 1500; i++) {
    const a = ok[i * 2], b = ok[i * 2 + 1];
    router.begin(a, b, i);
    let s = 0, tot = 0, w = 0;
    while (s === 0) { const t = performance.now(); s = router.run(700); const e = performance.now() - t; slice.push(e); tot += e; w += router.work; }
    if (s === 2) miss++; else len.push(router.outN);
    if (i > 100) { ms.push(tot); ex.push(w); }
  }
  console.log(`routes across the map: ${pc(ms, 0.5).toFixed(2)} ms median, ${pc(ms, 0.99).toFixed(2)} p99, ${pc(ms, 1).toFixed(2)} max; regions opened ${pc(ex, 0.5)} / ${pc(ex, 1)}; slices of 700 p99 ${pc(slice.slice(200), 0.99).toFixed(2)} ms; length ${pc(len, 0.5)} / ${pc(len, 1)}; none found ${miss}`);
}
{
  const ms: number[] = [], ex: number[] = [];
  let full = 0, part = 0, none = 0, n = 0;
  for (let i = 0; i < 3000; i++) {
    const a = ok[i], an = r() * 6.28, d = 8 + r() * 20, b = nav.nearest(nav.x(a) + Math.cos(an) * d, nav.y(a), nav.z(a) + Math.sin(an) * d, 3);
    if (b < 0) continue;
    const t = performance.now(), s = nav.search(a, b, 2200), e = performance.now() - t;
    n++; if (s === 2) full++; else if (s) part++; else none++;
    if (i > 300) { ms.push(e); ex.push(nav.work); }
  }
  console.log(`legs of 8-28 m: ${pc(ms, 0.5).toFixed(3)} ms median, ${pc(ms, 0.95).toFixed(3)} p95, ${pc(ms, 0.999).toFixed(2)} p99.9, ${pc(ms, 1).toFixed(2)} max; opened ${pc(ex, 0.5)} / ${pc(ex, 0.95)}; reached ${((full / n) * 100).toFixed(1)}%, partly ${part}, not ${none}`);
}
{
  let t = performance.now(), s = 0;
  for (let i = 0; i < 2e5; i++) { const n = ok[i % 4000]; s += nav.at(nav.x(n), nav.y(n), nav.z(n)); }
  console.log(`at() ${((performance.now() - t) / 0.2).toFixed(0)} ns,`, s ? '' : '');
}
// ---- what is cut off
const rooms = new Map<number, { n: number; x: number; y: number; z: number }>();
let okUp = 0, okIn = 0, bad = 0;
for (let n = 0; n < nav.pages * 256; n++) if (nav.has(n)) {
  if (nav.ok(n)) { if (nav.flags[n] & F_UPPER) okUp++; if (nav.flags[n] & F_INDOOR) okIn++; continue; }
  bad++;
  const q = nav.region(n), e = rooms.get(q) ?? { n: 0, x: 0, y: 0, z: 0 };
  e.n++; e.x += nav.x(n); e.y += nav.y(n); e.z += nav.z(n); rooms.set(q, e);
}
console.log(`usable: ${okUp / 4} m2 above ground, ${okIn / 4} m2 under a roof; one way only: ${bad / 4} m2`);
