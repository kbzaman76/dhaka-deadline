/** What the street things cost: DEADLINE_MAP=city npx tsx dev/street-cost.ts. Parts, props, signs, triangles by piece and at the busiest corner. */
import { getCity } from '../shared/map/dhaka/city';
import { buildBase, buildNear } from '../shared/map/structures/mesh';
const t0 = performance.now(), C = getCity(); console.log('getCity', (performance.now() - t0).toFixed(0), 'ms, parts', C.parts.length, 'props', C.props.length, 'solids', C.col.list.length, 'trees', C.veg.length, 'loot', C.loot.length, 'doors', C.doors.length, 'booths', C.booths.length);
const mine = C.props.filter((p) => p.k.startsWith('street-')), by: Record<string, number> = {}; for (const p of mine) by[p.k] = (by[p.k] ?? 0) + 1;
console.log('street props', mine.length, JSON.stringify(by));
const all = buildBase([], C.props, null, null, false, true), old = buildBase([], C.props.filter((p) => !p.k.startsWith('street-')), null, null, false, true), sum = (m: typeof all) => m.chunks.reduce((n, c) => n + c.idx.n / 3, 0), px = (m: typeof all) => m.signs.reduce((n, s) => { const h = Math.min(280, Math.max(26, s.h * 110)); return n + h * Math.min(2048, s.ar * h); }, 0) / 1e6;
console.log('plain props of the whole map', sum(old), '->', sum(all), 'triangles; signs', old.signs.length, '->', all.signs.length, 'painted', px(old).toFixed(2), '->', px(all).toFixed(2), 'million pixels (4.19 fit at mid)');
// each piece alone
const one: Record<string, { n: number; full: number; far: number }> = {};
for (const p of mine) { const e = (one[p.k] ??= { n: 0, full: 0, far: 0 }); if (e.n > 11) continue; e.n++; const s = (l: { idx: { n: number }; kind: string }[]) => l.filter((c) => c.kind !== 'sign').reduce((n, c) => n + c.idx.n / 3, 0); e.full += s(buildNear([], [p], null, null)); e.far += s(buildBase([], [p], null, null, false, true).chunks); }
for (const [k, e] of Object.entries(one).sort((a, b) => b[1].full / b[1].n - a[1].full / a[1].n)) console.log(k.padEnd(20), String(by[k]).padStart(5), 'full', (e.full / e.n).toFixed(0).padStart(5), 'plain', (e.far / e.n).toFixed(0).padStart(4));
// the worst corner at mid: full within 34 m of a 16 m cell, plain within 130 m; big ones further
const cost = new Map<string, [number, number]>(), key = (p: (typeof mine)[number]) => p.k; for (const [k, e] of Object.entries(one)) cost.set(k, [e.full / e.n, e.far / e.n]);
let W = { t: 0, x: 0, z: 0, n: 0 }; for (let x = -680; x <= 680; x += 20) for (let z = -340; z <= 340; z += 20) { let t = 0, n = 0; for (const p of mine) { const d = Math.hypot(p.x - x, p.z - z), c = cost.get(key(p))!; if (d < 42) { t += c[0]; n++; } else if (d < 130) t += c[1]; } if (t > W.t) W = { t, x, z, n }; }
console.log('busiest corner', W.x, W.z, 'about', W.t.toFixed(0), 'triangles in all directions,', W.n, 'things close by');
