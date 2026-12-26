/** Proof that the street things leave the ways open: DEADLINE_MAP=city npx tsx dev/street-check.ts [v]. Everything is tested twice, with and without them, so only what THEY block counts. */
import { ColliderWorld } from '../shared/colliders';
import { getMap } from '../shared/map';
import { CITY_AREAS } from '../shared/map/dhaka/areas';
import { getCity } from '../shared/map/dhaka/city';
import { FOOTPATH } from '../shared/map/dhaka/ground';
import { metroWays } from '../shared/map/dhaka/landmarks/metro';
import { MAP_HX, MAP_HZ } from '../shared/map/dhaka/frame';
import { Lanes } from '../shared/map/dhaka/street-lanes';
import { OWN } from '../shared/map/dhaka/street';
import { metroAt, STATIONS } from '../shared/map/dhaka/train-path';
import { Roads } from '../server/roads';

const say = process.argv.includes('v'), C = getCity(), g = C.ground, mine = C.parts.slice(OWN.from, OWN.to), key = (p: { x: number; y: number; z: number; hx: number }) => p.x.toFixed(3) + p.y.toFixed(3) + p.z.toFixed(3) + p.hx.toFixed(3), own = new Set(mine.map(key));
const before = new ColliderWorld(g); let dropped = 0; for (const c of C.col.list) if (own.has(key(c))) dropped++; else before.add(c);
console.log('street parts', mine.length, 'solids taken out for the comparison', dropped);
const q = { x: 0, z: 0 }, fits = (w: ColliderWorld, x: number, z: number, y: number, r: number, h: number, step: number) => { q.x = x; q.z = z; return !w.resolve(q, y, h, r, step); };
const inside = (x: number, z: number) => Math.abs(x) < MAP_HX - 3 && Math.abs(z) < MAP_HZ - 3;

// 1. every road by itself: a disc of 3 m rolls from one end to the other, never leaving the carriageway
{ const L = new Lanes(C.plan, g, () => true), o = { x: 0, z: 0, dx: 0, dz: 1 }; let roads = 0, bad = 0, was = 0, rows = 0; const where: string[] = [];
  for (const l of L.lines) { const us: number[] = []; for (let u = -l.w / 2 + 1.5; u <= l.w / 2 - 1.49; u += 0.05) us.push(u); if (!us.length) us.push(0); let r0 = us.map(() => true), r1 = us.map(() => true); roads++; let hit = false;
    for (let s = Math.min(l.za, l.len / 2); s <= Math.max(l.len - l.zb, l.len / 2); s += 0.5) { L.at(l, s, o); if (!inside(o.x, o.z)) { r0 = us.map(() => true); r1 = r0.slice(); continue; } rows++;
      const go = (w: ColliderWorld, r: boolean[]) => { const a = us.map((u) => fits(w, o.x + o.dz * u, o.z - o.dx * u, 1.2, 1.5, 1.7, 0.2)); return a.map((v, i) => { if (!v) return false; for (let d = -7; d <= 7; d++) if (r[i + d]) return true; return false; }); };
      r0 = go(before, r0); if (!r0.some((v) => v)) { was++; r0 = us.map(() => true); r1 = us.map(() => true); continue; } r1 = go(C.col, r1); if (!r1.some((v) => v)) { if (!hit) { hit = true; bad++; where.push(`${o.x.toFixed(0)},${o.z.toFixed(0)} c${l.c} w${l.w} ${l.name}`); } r1 = r0.slice(); } } }
  console.log('free lane of 3 m:', roads, 'roads between crossings,', rows, 'cross-sections (every 0.5 m);', was, 'were too narrow before (houses, piers, trees);', bad, 'roads narrowed by street things', where.slice(0, say ? 60 : 8).join(' | ')); }
// 1b. the whole road net as one flood through all crossings
for (const [name, R, edge] of [['through every crossing, 2.5 m wide', 1.25, -1], ['auto-rickshaw 1.4 m wide', 0.8, -0.7]] as const) {
  const S = 0.5, W = Math.floor((MAP_HX * 2) / S), H = Math.floor((MAP_HZ * 2) / S), ok = [new Uint8Array(W * H), new Uint8Array(W * H)];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = i * S - MAP_HX, z = j * S - MAP_HZ; if (!inside(x, z) || g.sd(g.road, x, z) > edge) continue; if (fits(before, x, z, 1.2, R, 1.7, 0.2)) { ok[0][j * W + i] = 1; if (fits(C.col, x, z, 1.2, R, 1.7, 0.2)) ok[1][j * W + i] = 1; } }
  const flood = (a: Uint8Array) => { const id = new Int32Array(a.length), size = [0]; for (let k = 0; k < a.length; k++) { if (!a[k] || id[k]) continue; const n = size.length; let c = 0; const st = [k]; id[k] = n; while (st.length) { const e = st.pop()!; c++; const x = e % W; for (const d of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) { const f = e + d; if (f < 0 || f >= a.length || Math.abs((f % W) - x) > 1 || !a[f] || id[f]) continue; id[f] = n; st.push(f); } } size.push(c); } let big = 1; size.forEach((s, i) => { if (s > size[big]) big = i; }); return { id, big, size }; };
  const F0 = flood(ok[0]), F1 = flood(ok[1]); let n0 = 0, lost = 0; const where: string[] = [];
  for (const r of C.plan.roads) { if (r.c > 3) continue; for (let i = 0; i + 1 < r.p.length; i++) { const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], l = Math.hypot(bx - ax, bz - az); for (let s = 0; s < l; s += 2) { const x = ax + ((bx - ax) * s) / l, z = az + ((bz - az) * s) / l, dx = (bx - ax) / l, dz = (bz - az) / l; if (!inside(x, z)) continue; let a = false, b = false; for (let u = -r.w / 2; u <= r.w / 2; u += 0.4) { const k = Math.round((z - dx * u + MAP_HZ) / S) * W + Math.round((x + dz * u + MAP_HX) / S); if (F0.id[k] === F0.big) a = true; if (F1.id[k] === F1.big) b = true; } if (a) { n0++; if (!b) { lost++; where.push(`${x.toFixed(0)},${z.toFixed(0)} c${r.c} ${r.name}`); } } } } }
  console.log(name + ':', n0, 'road cross-sections (every 2 m) were joined up before,', lost, 'lost with the street things', lost ? where.slice(0, say ? 60 : 8).join(' | ') : '');
}
// 2. footpaths: a person 1.1 m wide walks the length of every one
const L = new Lanes(C.plan, g, () => true), o = { x: 0, z: 0, dx: 0, dz: 1 };
{ let total = 0, was = 0, now = 0, round = 0; const where: string[] = [];
  for (const l of L.lines) { const F = FOOTPATH[l.c]; if (!F) continue; for (const side of [1, -1]) {
    const us: number[] = []; for (let u = l.w / 2 + 0.55; u <= l.w / 2 + F - 0.5; u += 0.15) us.push(u); let r0 = us.map(() => true), r1 = us.map(() => true);
    for (let s = 0; s <= l.len; s += 0.5) { L.at(l, s, o); const X = us.map((u) => o.x + o.dz * u * side), Z = us.map((u) => o.z - o.dx * u * side); if (!inside(X[0], Z[0]) || g.sd(g.road, X[us.length >> 1], Z[us.length >> 1]) < 0.7) { r0 = us.map(() => true); r1 = us.map(() => true); continue; }
      const go = (w: ColliderWorld, r: boolean[]) => { const a = us.map((_, i) => fits(w, X[i], Z[i], 1.35, 0.55, 1.7, 0.3)); return a.map((v, i) => v && (r[i] || r[i - 1] || r[i + 1] || r[i - 2] || r[i + 2])); };
      total++; r0 = go(before, r0); if (!r0.some((v) => v)) { was++; r0 = us.map(() => true); r1 = us.map(() => true); continue; } r1 = go(C.col, r1); if (!r1.some((v) => v)) { now++; for (const u of [0.1, 0.25, 0.4, 0.55, 0.7, 0.9]) if (fits(C.col, o.x + o.dz * (l.w / 2 + F - 0.5 + u) * side, o.z - o.dx * (l.w / 2 + F - 0.5 + u) * side, 1.35, 0.55, 1.7, 0.3)) { round++; break; } where.push(`${o.x.toFixed(0)},${o.z.toFixed(0)} c${l.c} side ${side}`); r1 = r0.slice(); } }
  } }
  console.log('footpaths:', total, 'cross-sections (every 0.5 m);', was, 'were closed by houses or trees before;', now, 'closed by street things,', round, 'of them with 1.1 m of open ground right behind the footpath', where.slice(0, say ? 60 : 8).join(' | ')); }
// 3. doors and metro stairs
{ let bad = 0, n = 0; const where: string[] = []; for (const d of C.doors) { n++; for (const s of [1, -1]) for (let t = 0.5; t <= 2; t += 0.5) { const x = d.x + d.nx * t * s, z = d.z + d.nz * t * s; if (fits(before, x, z, d.y, 0.35, 1.7, 0.45) && !fits(C.col, x, z, d.y, 0.35, 1.7, 0.45)) { bad++; where.push(`${x.toFixed(1)},${z.toFixed(1)}`); } } } console.log('doors:', n, 'tested 2 m to both sides, blocked steps:', bad, where.slice(0, 6).join(' | ')); }
{ let bad = 0, n = 0; for (const S of STATIONS) { const m = metroAt(S.s, { x: 0, z: 0, tx: 1, tz: 0 }); for (const w of metroWays(S.id)) for (let t = -4; t <= 0.4; t += 0.4) for (const e of [-0.4, 0, 0.4]) { const X = w.foot + w.climb * t, Z = w.z + e * w.width, x = m.x + m.tx * X - m.tz * Z, z = m.z + m.tz * X + m.tx * Z; n++; if (fits(before, x, z, 1.35, 0.35, 1.7, 0.5) && !fits(C.col, x, z, 1.35, 0.35, 1.7, 0.5)) bad++; } } console.log('metro stairs:', n, 'steps in front of them, blocked:', bad); }
// 4. cover: how far is it to something one can kneel behind
{ const G = new Map<number, [number, number][]>(), ck = (x: number, z: number) => Math.floor(x / 24) * 4096 + Math.floor(z / 24), solid = [...mine, ...C.parts.slice(0, OWN.from)]; for (const p of solid) { if (p.soft || p.solid === false) continue; const lo = p.y - p.hy, hi = p.y + p.hy; if (lo > 1.75 || hi < 2.02 || Math.max(p.hx, p.hz) < 0.4 || Math.max(p.hx, p.hz) > 6) continue; const k = ck(p.x, p.z), e = G.get(k); if (e) e.push([p.x, p.z]); else G.set(k, [[p.x, p.z]]); } for (const b of C.booths) { const k = ck(b.x, b.z), e = G.get(k); if (e) e.push([b.x, b.z]); else G.set(k, [[b.x, b.z]]); }
  const near = (x: number, z: number) => { let m = 99; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of G.get(ck(x + i * 24, z + j * 24)) ?? []) m = Math.min(m, Math.hypot(p[0] - x, p[1] - z)); return m; };
  for (const c of [0, 1, 2, 3]) { const d: number[] = [], bare: string[] = []; for (const l of L.lines) { if (l.c !== c) continue; let run = 0; for (let s = 0; s <= l.len; s += 2) { L.at(l, s, o); if (!inside(o.x, o.z)) continue; const m = near(o.x, o.z); d.push(m); if (m > 11) { run += 2; if (run === 16) bare.push(`${o.x.toFixed(0)},${o.z.toFixed(0)}`); } else run = 0; } } d.sort((a, b) => a - b); console.log(`cover on class ${c}: half the way within ${d[d.length >> 1].toFixed(1)} m, 90 % within ${d[Math.floor(d.length * 0.9)].toFixed(1)} m, worst ${d[d.length - 1].toFixed(0)} m; bare stretches over 16 m: ${bare.length} ${bare.slice(0, say ? 40 : 6).join(' | ')}`); } }
// 5. parking places of the auto-rickshaws
{ const map = getMap(), A = new Roads(map, CITY_AREAS, 7), B = new Roads({ ...map, col: before } as typeof map, CITY_AREAS, 7), by = (r: Roads) => CITY_AREAS.map((a) => r.spots.filter((s) => Math.hypot(s.x - a.x, s.z - a.z) < 110).length).join(' '); console.log('auto-rickshaw places:', B.spots.length, '->', A.spots.length, '| near the areas', by(B), '->', by(A)); }
