/**
 * Turns OpenStreetMap data of central Dhaka into the game's city plan: npx tsx tools/dhaka/build.ts <osm.json> [preview.png]
 * Map data (c) OpenStreetMap contributors, ODbL. The result, shared/map/dhaka/plan.json, is under the same licence.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { CENTRE_E, CENTRE_S, MAP_HX as HX, MAP_HZ as HZ, PLAN_SCALE as S } from '../../shared/map/dhaka/frame';
type P = [number, number];
interface El { type: string; id: number; lat?: number; lon?: number; nodes?: number[]; geometry?: ({ lat: number; lon: number } | null)[]; members?: { role: string; type: string; geometry?: ({ lat: number; lon: number } | null)[] }[]; tags?: Record<string, string> }
const els = (JSON.parse(readFileSync(process.argv[2], 'utf8')) as { elements: El[] }).elements;
const CX = CENTRE_E, CY = CENTRE_S;
const pt = (q: { lat: number; lon: number }): P => [((q.lon - 90.3885) * 101900 - CX) * S, ((23.7425 - q.lat) * 110900 - CY) * S];
const r1 = (v: number) => Math.round(v * 10) / 10, r2 = (v: number) => Math.round(v * 100) / 100;
const inside = (p: P, m = 0) => Math.abs(p[0]) < HX + m && Math.abs(p[1]) < HZ + m;
const nameOf = (t: Record<string, string>) => t['name:en'] || t.name || '';
const areaOf = (g: P[]) => { let a = 0; for (let i = 0; i < g.length; i++) { const p = g[i], q = g[(i + 1) % g.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
const cen = (g: P[]): P => { let x = 0, z = 0, a = 0; for (let i = 0; i < g.length; i++) { const p = g[i], q = g[(i + 1) % g.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; z += (p[1] + q[1]) * c; } return a ? [x / (3 * a), z / (3 * a)] : g[0]; };
function dp(g: P[], e: number): P[] { if (g.length < 3) return g; let m = 0, k = 0; const a = g[0], b = g[g.length - 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); for (let i = 1; i < g.length - 1; i++) { const d = l < 1e-6 ? Math.hypot(g[i][0] - a[0], g[i][1] - a[1]) : Math.abs((g[i][0] - a[0]) * dz - (g[i][1] - a[1]) * dx) / l; if (d > m) { m = d; k = i; } } return m > e ? [...dp(g.slice(0, k + 1), e).slice(0, -1), ...dp(g.slice(k), e)] : [a, b]; }
const ring = (e: El): P[][] => e.type === 'way' ? [(e.geometry ?? []).filter(Boolean).map((q) => pt(q!))] : joinRings((e.members ?? []).filter((m) => m.role !== 'inner' && m.geometry).map((m) => m.geometry!.filter(Boolean).map((q) => pt(q!))));
function joinRings(w: P[][]): P[][] { const out: P[][] = [], eq = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01; const pool = w.filter((g) => g.length > 1); while (pool.length) { let g = pool.pop()!; for (let again = true; again && !eq(g[0], g[g.length - 1]);) { again = false; for (let i = 0; i < pool.length; i++) { const q = pool[i]; if (eq(q[0], g[g.length - 1])) g = [...g, ...q.slice(1)]; else if (eq(q[q.length - 1], g[g.length - 1])) g = [...g, ...q.slice(0, -1).reverse()]; else continue; pool.splice(i, 1); again = true; break; } } out.push(g); } return out; }
const open = (g: P[]) => (g.length > 1 && Math.hypot(g[0][0] - g[g.length - 1][0], g[0][1] - g[g.length - 1][1]) < 0.01 ? g.slice(0, -1) : g);
const flat = (g: P[]) => g.flatMap((p) => [r1(p[0]), r1(p[1])]);

// ---- roads: a graph cut at every shared node ----
/** class: 0 avenue, 1 main road, 2 street, 3 lane, 4 drive inside a compound, 5 walk */
const CLS: Record<string, number> = { trunk: 0, primary: 0, trunk_link: 0, primary_link: 0, secondary: 1, secondary_link: 1, tertiary: 2, tertiary_link: 2, residential: 3, unclassified: 3, living_street: 3, service: 4, pedestrian: 5, footway: 5, path: 5, corridor: 9, steps: 9, construction: 9, proposed: 9 };
const width = (t: Record<string, string>) => { const one = t.oneway === 'yes', h = t.highway; if (h.endsWith('_link')) return 5; return [one ? 6.6 : 10, one ? 5.6 : 8.4, 7, 4.4, 3.4, h === 'pedestrian' ? 4.5 : 2][CLS[h]]; };
const ways = els.filter((e) => e.type === 'way' && e.tags?.highway && (CLS[e.tags.highway] ?? 9) < 9 && !/flyover/i.test(nameOf(e.tags)) && e.tags.area !== 'yes');
const use = new Map<number, number>();
for (const w of ways) w.nodes!.forEach((n, i) => use.set(n, (use.get(n) ?? 0) + (i === 0 || i === w.nodes!.length - 1 ? 2 : 1)));
const names: string[] = [], nid = (s: string) => { if (!s) return -1; const i = names.indexOf(s); return i >= 0 ? i : names.push(s) - 1; };
const nodes: P[] = [], nmap = new Map<number, number>();
interface Edge { a: number; b: number; c: number; w: number; o: number; n: number; p: P[] }
const edges: Edge[] = [];
for (const w of ways) {
  const t = w.tags!, g = w.geometry!; let run: P[] = [], from = -1;
  for (let i = 0; i < w.nodes!.length; i++) {
    const q = g[i]; if (!q) { run = []; from = -1; continue; }
    const p = pt(q); if (!inside(p, 14)) { run = []; from = -1; continue; }
    run.push(p); const id = w.nodes![i];
    const cut = use.get(id)! > 1 || i === 0 || i === w.nodes!.length - 1 || !g[i + 1] || !inside(pt(g[i + 1]!), 14) || run.length === 1;
    if (!cut) continue;
    let k = nmap.get(id); if (k === undefined) { k = nodes.push(p) - 1; nmap.set(id, k); }
    if (from >= 0 && run.length > 1) edges.push({ a: from, b: k, c: CLS[t.highway], w: width(t), o: t.oneway === 'yes' ? 1 : t.oneway === '-1' ? -1 : 0, n: nid(nameOf(t)), p: dp(run, 0.25) });
    run = [p]; from = k;
  }
}
// ---- distance to the nearest road edge, half-metre raster (negative on the road) ----
const R = 2, W = Math.round(HX * 2 * R) + 1, H = Math.round(HZ * 2 * R) + 1;
const road = new Float32Array(W * H).fill(30), side = new Float32Array(W * H).fill(30), solid = new Uint8Array(W * H);
function stamp(g: P[], half: number, arr: Float32Array, reach: number) {
  for (let s = 0; s < g.length - 1; s++) { const [ax, az] = g[s], [bx, bz] = g[s + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9, m = half + reach;
    for (let j = Math.max(0, Math.floor((Math.min(az, bz) - m + HZ) * R)); j <= Math.min(H - 1, Math.ceil((Math.max(az, bz) + m + HZ) * R)); j++) for (let i = Math.max(0, Math.floor((Math.min(ax, bx) - m + HX) * R)); i <= Math.min(W - 1, Math.ceil((Math.max(ax, bx) + m + HX) * R)); i++) {
      const x = i / R - HX, z = j / R - HZ, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), d = Math.hypot(x - ax - dx * u, z - az - dz * u) - half, k = j * W + i; if (d < arr[k]) arr[k] = d; } }
}
const FOOT = [2.6, 2.4, 2, 0.7, 0.5, 0.4];
for (const e of edges) { stamp(e.p, e.w / 2, road, 12); stamp(e.p, e.w / 2 + FOOT[e.c], side, 6); }
// ---- water and green ----
const polys = (f: (t: Record<string, string>) => boolean, min: number) => els.filter((e) => e.type !== 'node' && e.tags && f(e.tags)).flatMap((e) => ring(e).map((g) => ({ n: nameOf(e.tags!), g: dp([...open(g), open(g)[0]], 0.35).slice(0, -1) }))).filter((q) => q.g.length > 2 && Math.abs(areaOf(q.g)) > min && inside(cen(q.g), 30));
const water = polys((t) => t.natural === 'water' && !/pool/i.test(t.water ?? ''), 25);
const green = polys((t) => !t.building && (/^(park|garden|pitch|playground)$/.test(t.leisure ?? '') || /^(grass|forest|recreation_ground|flowerbed)$/.test(t.landuse ?? '') || t.natural === 'wood'), 30);
function fill(g: P[], fn: (k: number) => void) { let z0 = 1e9, z1 = -1e9; for (const p of g) { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } for (let j = Math.max(0, Math.ceil((z0 + HZ) * R)); j <= Math.min(H - 1, Math.floor((z1 + HZ) * R)); j++) { const z = j / R - HZ, xs: number[] = []; for (let i = 0; i < g.length; i++) { const a = g[i], b = g[(i + 1) % g.length]; if ((a[1] > z) !== (b[1] > z)) xs.push(a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); } xs.sort((a, b) => a - b); for (let q = 0; q + 1 < xs.length; q += 2) for (let i = Math.max(0, Math.ceil((xs[q] + HX) * R)); i <= Math.min(W - 1, Math.floor((xs[q + 1] + HX) * R)); i++) fn(j * W + i); } }
for (const w of water) fill(w.g, (k) => { solid[k] = 1; });
// ---- metro ----
const metro = joinRings(els.filter((e) => e.type === 'way' && e.tags?.railway === 'subway').map((e) => e.geometry!.filter(Boolean).map((q) => pt(q!)))).map((g) => dp(g, 0.15)).filter((g) => g.some((p) => inside(p)));
// ---- buildings ----
interface Rect { x: number; z: number; hx: number; hz: number; r: number }
/** Smallest rectangle around a footprint. r is a three.js yaw: local +X maps to (cos r, -sin r). */
function obb(g: P[]): Rect { let best: Rect | null = null, ba = 1e18; for (let i = 0; i < g.length; i++) { const a = g[i], b = g[(i + 1) % g.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.3) continue; const c = (b[0] - a[0]) / l, s = (b[1] - a[1]) / l; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const p of g) { const u = p[0] * c + p[1] * s, v = -p[0] * s + p[1] * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } const A = (u1 - u0) * (v1 - v0); if (A < ba) { ba = A; const u = (u0 + u1) / 2, v = (v0 + v1) / 2; best = { x: u * c - v * s, z: u * s + v * c, hx: (u1 - u0) / 2, hz: (v1 - v0) / 2, r: -Math.atan2(s, c) }; } } return best ?? { x: g[0][0], z: g[0][1], hx: 1, hz: 1, r: 0 }; }
const has = (g: P[], x: number, z: number) => { let c = false; for (let i = 0, j = g.length - 1; i < g.length; j = i++) { const a = g[i], b = g[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
/** Splits an L, U or courtyard footprint into a few rectangles along its own axes. */
function split(g: P[], o: Rect): Rect[] { const st = Math.max(1, Math.min(o.hx, o.hz) / 9), nu = Math.max(2, Math.round((o.hx * 2) / st)), nv = Math.max(2, Math.round((o.hz * 2) / st)), c = Math.cos(o.r), s = -Math.sin(o.r), du = (o.hx * 2) / nu, dv = (o.hz * 2) / nv, m = new Uint8Array(nu * nv); let tot = 0; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const u = -o.hx + (i + 0.5) * du, v = -o.hz + (j + 0.5) * dv; if (has(g, o.x + u * c - v * s, o.z + u * s + v * c)) { m[j * nu + i] = 1; tot++; } } const out: Rect[] = []; let left = tot; while (out.length < 7 && left > tot * 0.07) { let B = [0, 0, 0, 0], ba = 0; const h = new Int32Array(nu); for (let j = 0; j < nv; j++) { for (let i = 0; i < nu; i++) h[i] = m[j * nu + i] ? h[i] + 1 : 0; for (let i = 0; i < nu; i++) { let mh = 1e9; for (let k = i; k < nu && h[k]; k++) { mh = Math.min(mh, h[k]); const A = mh * (k - i + 1); if (A > ba) { ba = A; B = [i, k + 1, j - mh + 1, j + 1]; } } } } if (ba < 2) break; for (let j = B[2]; j < B[3]; j++) for (let i = B[0]; i < B[1]; i++) m[j * nu + i] = 0; left -= ba; const u = -o.hx + ((B[0] + B[1]) / 2) * du, v = -o.hz + ((B[2] + B[3]) / 2) * dv; out.push({ x: o.x + u * c - v * s, z: o.z + u * s + v * c, hx: ((B[1] - B[0]) * du) / 2, hz: ((B[3] - B[2]) * dv) / 2, r: o.r }); } return out.length ? out : [o]; }
const h32 = (n: number) => { let x = (n ^ 0x9e3779b9) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
/** True when the rectangle stands on a road, its footpath, water or another building. */
function blocked(q: Rect): boolean { const c = Math.cos(q.r), s = -Math.sin(q.r), nu = Math.max(2, Math.ceil(q.hx * 2.6)), nv = Math.max(2, Math.ceil(q.hz * 2.6)); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = (i / nu * 2 - 1) * (q.hx - 0.12), v = (j / nv * 2 - 1) * (q.hz - 0.12), x = q.x + u * c - v * s, z = q.z + u * s + v * c, I = Math.round((x + HX) * R), J = Math.round((z + HZ) * R); if (I < 4 || J < 4 || I >= W - 4 || J >= H - 4) return true; const k = J * W + I; if (solid[k] || side[k] < 0) return true; } return false; }
function mark(q: Rect, grow = 0) { const c = Math.cos(q.r), s = -Math.sin(q.r), hx = q.hx + grow, hz = q.hz + grow; fill([[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([u, v]) => [q.x + u * c - v * s, q.z + u * s + v * c] as P), (k) => { solid[k] = 1; }); }
/** kind: 0 house, 1 flats, 2 office or shops, 3 campus, 4 public, 5 mosque or temple, 6 shed */
const kind = (t: Record<string, string>) => { const b = t.building; if (/mosque|temple|church|shrine/.test(b) || /place_of_worship/.test(t.amenity ?? '')) return 5; if (/university|college|school|dormitory|academic/.test(b)) return 3; if (/commercial|office|retail|hotel|bank/.test(b) || t.shop || t.office) return 2; if (/hospital|government|civic|public|train|stadium|grandstand/.test(b)) return 4; if (/shed|garage|roof|hut|industrial/.test(b)) return 6; return b === 'apartments' ? 1 : 0; };
const raw = els.filter((e) => e.type !== 'node' && e.tags?.building && e.tags.building !== 'construction').flatMap((e) => { const g = open(ring(e).sort((a, b) => Math.abs(areaOf(b)) - Math.abs(areaOf(a)))[0] ?? []); if (g.length < 3) return []; const c = cen(g); return inside(c, -3) ? [{ e, t: e.tags!, g, c, a: Math.abs(areaOf(g)), o: obb(g) }] : []; });
const lm: { id: number; n: string; x: number; z: number; hx: number; hz: number; r: number; l: number }[] = [];
const out: number[][] = []; let dropped = 0;
const big = raw.filter((b) => b.a > 150 && nameOf(b.t)).sort((a, b) => b.a - a.a);
for (const b of big) lm.push({ id: b.e.id, n: nameOf(b.t), x: r1(b.o.x), z: r1(b.o.z), hx: r1(b.o.hx), hz: r1(b.o.hz), r: r2(b.o.r), l: parseInt(b.t['building:levels'] ?? '0') || 0 });
const zone = (x: number, z: number) => (x > 330 && z > -40 ? 3 : x > 160 ? 2 : x > 60 && z < 60 ? 1 : 0); // office towers, Paltan and Fakirapool, Segunbagicha, campus and parks
for (const b of [...raw].sort((p, q) => q.a - p.a)) {
  const k = kind(b.t), rnd = h32(b.e.id), z = zone(b.c[0], b.c[1]), real = b.a / (S * S);
  let l = parseInt(b.t['building:levels'] ?? '') || Math.round(parseFloat(b.t.height ?? '0') / 3.3) || 0;
  if (!l) l = k === 5 ? 2 : k === 6 ? 1 : real < 60 ? 1 + Math.round(rnd * 2) : k === 3 ? 3 + Math.round(rnd * 2) : [2 + Math.round(rnd * 3), 4 + Math.round(rnd * 5), 5 + Math.round(rnd * 6), 6 + Math.round(rnd * rnd * 13)][z] + (real > 600 ? 1 : 0);
  l = Math.max(1, Math.min(37, l));
  const boxy = b.a / Math.max(1e-6, 4 * b.o.hx * b.o.hz) > 0.72 || b.a < 70, parts = boxy ? [b.o] : split(b.g, b.o); let put = false;
  for (const q0 of parts) {
    const min = boxy ? 3.6 : 1.6, base = { ...q0, hx: Math.max(q0.hx, min), hz: Math.max(q0.hz, min) }; let hit: Rect | null = null;
    for (const f of [1, 0.88, 0.76, 0.64]) { if (hit) break; for (const [ox, oz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [1.5, 1.5], [-1.5, 1.5], [1.5, -1.5], [-1.5, -1.5]]) { const q = { ...base, x: base.x + ox, z: base.z + oz, hx: base.hx * f, hz: base.hz * f }; if (Math.min(q.hx, q.hz) < (boxy ? 2.6 : 1.3)) continue; if (!blocked(q)) { hit = q; break; } } }
    if (!hit) continue;
    out.push([r1(hit.x), r1(hit.z), r1(hit.hx), r1(hit.hz), r2(hit.r), l, k, b.e.id, nameOf(b.t) ? nid(nameOf(b.t)) : -1]); put = true;
    (hit as Rect & { m?: 1 }).m = 1; parts.length === 1 ? mark(hit) : 0; if (parts.length > 1) mark(hit, -0.15);
  }
  if (!put) dropped++;
}
// ---- trees mapped one by one, tree rows, walls ----
const trees = els.filter((e) => e.type === 'node' && e.tags?.natural === 'tree').map((e) => pt(e as { lat: number; lon: number })).filter((p) => inside(p, -2));
const rows = els.filter((e) => e.type === 'way' && e.tags?.natural === 'tree_row').map((e) => e.geometry!.filter(Boolean).map((q) => pt(q!))).filter((g) => inside(g[0]));
const walls = els.filter((e) => e.type === 'way' && /^(wall|fence)$/.test(e.tags?.barrier ?? '')).map((e) => dp(e.geometry!.filter(Boolean).map((q) => pt(q!)), 0.3)).filter((g) => inside(g[0]));
const poi = els.flatMap((e) => { const t = e.tags ?? {}, k = t.historic || t.tourism || (/fountain|place_of_worship/.test(t.amenity ?? '') ? t.amenity : '') || (t.man_made === 'water_tower' ? 'water_tower' : '') || (/bus_stop/.test(t.highway ?? '') ? 'bus_stop' : '') || (t.railway === 'subway_entrance' ? 'metro_gate' : ''); if (!k || t.building) return []; const q = e.type === 'node' ? (e as { lat: number; lon: number }) : e.geometry?.find(Boolean); if (!q) return []; const p = pt(q); return inside(p, -2) ? [[r1(p[0]), r1(p[1]), k, nameOf(t)]] : []; });
const plan = { source: 'OpenStreetMap contributors, ODbL 1.0, 2026-12-26', hx: HX, hz: HZ, scale: S, names, nodes: flat(nodes), roads: edges.map((e) => [e.a, e.b, e.c, e.w, e.o, e.n, ...flat(e.p)]), metro: metro.map(flat), water: water.map((w) => ({ n: w.n, p: flat(w.g) })), green: green.map((w) => ({ n: w.n, p: flat(w.g) })), buildings: out, landmarks: lm, trees: flat(trees), rows: rows.map(flat), walls: walls.map(flat), poi };
writeFileSync('shared/map/dhaka/plan.json', JSON.stringify(plan));
console.log({ edges: edges.length, nodes: nodes.length, metro: metro.length, water: water.length, green: green.length, raw: raw.length, boxes: out.length, dropped, trees: trees.length, rows: rows.length, walls: walls.length, poi: poi.length, landmarks: lm.length, kb: Math.round(JSON.stringify(plan).length / 1024) });
if (process.argv[3]) {
  const sharp = (await import('sharp')).default, Z = 2, X = (v: number) => ((v + HX) * Z).toFixed(1), Y = (v: number) => ((v + HZ) * Z).toFixed(1), poly = (g: P[]) => 'M' + g.map((p) => X(p[0]) + ' ' + Y(p[1])).join('L');
  const col = ['#b9a48c', '#a58f7d', '#c07a4e', '#c9956a', '#8d9bb0', '#3c9a6a', '#99917f'];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${HX * 2 * Z}" height="${HZ * 2 * Z}"><rect width="100%" height="100%" fill="#ddd5c6"/>` + green.map((w) => `<path d="${poly(w.g)}Z" fill="#a9cd86"/>`).join('') + water.map((w) => `<path d="${poly(w.g)}Z" fill="#5fa9cf"/>`).join('')
    + [...edges].sort((a, b) => b.c - a.c).map((e) => `<path d="${poly(e.p)}" fill="none" stroke="#c9c2b6" stroke-width="${(e.w + 2 * FOOT[e.c]) * Z}" stroke-linecap="round" stroke-linejoin="round"/>`).join('') + [...edges].sort((a, b) => b.c - a.c).map((e) => `<path d="${poly(e.p)}" fill="none" stroke="${e.c === 5 ? '#e6cfae' : '#55565b'}" stroke-width="${e.w * Z}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')
    + out.map((b) => `<rect x="${-b[2] * Z}" y="${-b[3] * Z}" width="${b[2] * 2 * Z}" height="${b[3] * 2 * Z}" transform="translate(${X(b[0])} ${Y(b[1])}) rotate(${(-b[4] * 180) / Math.PI})" fill="${col[b[6]]}" stroke="#3a322b" stroke-width=".8"/>`).join('') + metro.map((g) => `<path d="${poly(g)}" fill="none" stroke="#e0103a" stroke-width="8" stroke-opacity=".75"/>`).join('') + '</svg>';
  await sharp(Buffer.from(svg)).png().toFile(process.argv[3]);
}
