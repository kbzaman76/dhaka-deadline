/** Searches 20,000 street views for the most triangles of structures.ts, without a browser: DEADLINE_MAP=city npx tsx dev/structures-views.ts [low|mid|high]. Mid may cost 110k. */
import { LightField } from '../shared/map/structures/light'; import { fieldOf } from '../shared/map/structures/scene';
import { getMap } from '../shared/map/index';
import { buildBase, buildNear, tileKey, hasNear } from '../shared/map/structures/mesh';
const map = getMap(), c = map.city!, q = process.argv[2] ?? 'mid', R = { low: [20, 11, 85, 230], mid: [34, 20, 130, 320], high: [80, 48, 260, 460] }[q]!, FOV = 60, AS = 16 / 9;
interface C { box: number[]; low: boolean; t: Record<string, number>; b: Record<string, number[]> }
const cells = new Map<string, C>(), mains: { b: number[]; t: number; k: string }[] = [];
const put = (list: any[]) => { for (const h of list) { const t = h.idx.n / 3; if (!t || h.kind === 'sign') continue; const b = [h.min[0], h.min[1], h.min[2], h.max[0], h.max[1], h.max[2]];  const key = h.cell; let e = cells.get(key); if (!e) cells.set(key, (e = { box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], low: key.split(',').length > 2, t: {}, b: {} })); const kind = h.kind; e.t[kind] = (e.t[kind] ?? 0) + t; const bb = (e.b[kind] ??= [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); for (let k = 0; k < 3; k++) { bb[k] = Math.min(bb[k], b[k]); bb[3 + k] = Math.max(bb[3 + k], b[3 + k]); e.box[k] = Math.min(e.box[k], b[k]); e.box[3 + k] = Math.max(e.box[3 + k], b[3 + k]); } } };
const base = buildBase(map.parts, c.props, null, new LightField(fieldOf(map, [-0.8066, 0.4067, 0.4289])), false, true); put(base.chunks);
const T = new Map<string, { a: any[]; b: any[] }>(), at = (x: number, z: number) => { const k = tileKey(x, z); let e = T.get(k); if (!e) T.set(k, (e = { a: [], b: [] })); return e; }; for (const p of map.parts) if (hasNear(p)) at(p.x, p.z).a.push(p); for (const p of c.props) at(p.x, p.z).b.push(p);
for (const t of T.values()) put(buildNear(t.a, t.b, null, null));
const out: { n: number; at: string; k: Record<string, number> }[] = []; const th = Math.tan((FOV * Math.PI) / 360), hl = Math.hypot(1, th * AS), vl = Math.hypot(1, th);
for (let gx = -690; gx <= 690; gx += 15) for (let gz = -345; gz <= 345; gz += 15) {
  if (c.ground.sd(c.ground.road, gx, gz) > 6) continue; const y = c.ground.height(gx, gz) + 1.6;
  for (let a = 0; a < 8; a++) {
    const fx = Math.sin((a * Math.PI) / 4), fz = Math.cos((a * Math.PI) / 4), pl = [[fx, 0, fz, 0], [-fx, 0, -fz, R[3]]]; for (const s of [-1, 1]) { pl.push([(fx * th * AS + s * fz) / hl, 0, (fz * th * AS - s * fx) / hl, 0]); pl.push([(fx * th) / vl, s / vl, (fz * th) / vl, 0]); }
    const vis = (b: number[]) => { for (const p of pl) { const px = p[0] > 0 ? b[3] : b[0], py = p[1] > 0 ? b[4] : b[1], pz = p[2] > 0 ? b[5] : b[2]; if (p[0] * (px - gx) + p[1] * (py - y) + p[2] * (pz - gz) + p[3] < 0) return false; } return true; };
    const k: Record<string, number> = {}; let n = 0; const add = (w: string, t: number) => { k[w] = (k[w] ?? 0) + t; n += t; };
    for (const m of mains) if (vis(m.b)) add('main', m.t);
    for (const e of cells.values()) { const b = e.box, d = Math.hypot(Math.max(b[0] - gx, 0, gx - b[3]), Math.max(b[1] - y, 0, y - b[4]) * (e.low ? 3 : 1), Math.max(b[2] - gz, 0, gz - b[5])); if (d > R[3] + 8) continue; const near = d < R[0]; for (const w in e.t) { if (w === 'fine' ? d >= R[1] : w === 'big' ? near && ('near' in e.t || 'detail' in e.t) : w === 'main' ? false : w === 'mid' ? d >= R[2] : w === 'dist' ? d < R[2] : w === 'far' ? near || d >= R[2] : !near) continue; if (vis(e.b[w])) add(w, e.t[w]); } }
    out.push({ n, at: `${gx},${gz} ${a * 45}`, k });
  }
}
out.sort((a, b) => b.n - a.n); console.log(q, 'views', out.length, 'median', Math.round(out[out.length >> 1].n), '90%', Math.round(out[Math.floor(out.length / 10)].n)); const used: string[] = []; for (const o of out) { const p = o.at.split(' ')[0].split(',').map(Number); if (used.some((u) => { const v = u.split(',').map(Number); return Math.hypot(v[0] - p[0], v[1] - p[1]) < 90; })) continue; used.push(o.at.split(' ')[0]); console.log(o.at.padEnd(16), Math.round(o.n), JSON.stringify(Object.fromEntries(Object.entries(o.k).map(([a, b]) => [a, Math.round(b)])))); if (used.length > 9) break; }
