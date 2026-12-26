/**
 * Works out the metro axis from the plan: npx tsx dev/metro-axis.ts [svg-out]
 * Joins the two tracks, moves the line onto the middle of the two carriageways, straightens it at the stations, smooths the curves,
 * and prints equal steps of 8 m from the north-west end to the east end (pasted into shared/map/dhaka/train-path.ts as AXIS) plus the pier places.
 */
import { writeFileSync } from 'node:fs';
import { getPlan, type Pt } from '../shared/map/dhaka/plan';
import { CityGround } from '../shared/map/dhaka/ground';
const p = getPlan(), STEP = 2, OUT = 8;
const A: Pt[] = [...p.metro[2], ...p.metro[1].slice(1)].reverse(), B: Pt[] = [...[...p.metro[0]].reverse(), ...p.metro[3].slice(1)].reverse();
const near = (l: Pt[], x: number, z: number) => { let b = 1e9, q: Pt = [0, 0]; for (let i = 0; i + 1 < l.length; i++) { const [ax, az] = l[i], [bx, bz] = l[i + 1], dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - ax - dx * u, z - az - dz * u); if (d < b) { b = d; q = [ax + dx * u, az + dz * u]; } } return q; };
const resample = (l: Pt[], h: number): Pt[] => { const o: Pt[] = [l[0]]; let left = h; for (let i = 1; i < l.length; i++) { let [ax, az] = l[i - 1]; const [bx, bz] = l[i]; let d = Math.hypot(bx - ax, bz - az); while (d >= left) { const u = left / d; ax += (bx - ax) * u; az += (bz - az) * u; o.push([ax, az]); d -= left; left = h; } left -= d; } return o; };
const gauss = (v: number[], sig: number) => { const n = Math.ceil(sig * 3); return v.map((_, i) => { let a = 0, w = 0; for (let k = -n; k <= n; k++) { const j = i + k; if (j < 0 || j >= v.length) continue; const g = Math.exp((-k * k) / (2 * sig * sig)); a += v[j] * g; w += g; } return a / w; }); };
let mid = resample(A.map(([x, z]): Pt => { const q = near(B, x, z); return [(x + q[0]) / 2, (z + q[1]) / 2]; }), STEP);
// keep the part on the map plus a run-out at both ends that hides in the haze
const i0 = mid.findIndex(([, z]) => z > -354 - 150), i1 = mid.length - 1 - [...mid].reverse().findIndex(([x]) => x < 755); mid = mid.slice(i0, i1 + 1);
const tan = (l: Pt[], i: number): Pt => { const a = l[Math.max(0, i - 2)], b = l[Math.min(l.length - 1, i + 2)], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
/** Offsets (to the right) of parallel one-way carriageways at a point. */
export const lanes = (x: number, z: number, [tx, tz]: Pt, reach = 11) => { const o: { o: number; w: number; n: string }[] = []; for (const r of p.roads) { if (r.c > 2) continue; for (let k = 0; k + 1 < r.p.length; k++) { const [cx, cz] = r.p[k], [dx, dz] = r.p[k + 1], a = (cx - x) * tx + (cz - z) * tz, b = (dx - x) * tx + (dz - z) * tz; if (a > 0 === b > 0) continue; const v = a / (a - b), q = (cx + (dx - cx) * v - x) * -tz + (cz + (dz - cz) * v - z) * tx; if (Math.abs(q) > reach || Math.abs((dx - cx) * tx + (dz - cz) * tz) / Math.hypot(dx - cx, dz - cz) < 0.85 || !r.one) continue; o.push({ o: q, w: r.w, n: r.name }); } } return o.sort((a, b) => a.o - b.o); };
// target offset of the median
const off: number[] = [], sure: number[] = [];
mid.forEach(([x, z], i) => { const l = lanes(x, z, tan(mid, i)); let best = NaN, score = 1e9; for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) { const gap = l[b].o - l[a].o, m = (l[a].o + l[b].o) / 2; if (gap < 3 || gap > 8.2 || Math.abs(m) > 6) continue; const sc = Math.abs(m) + (l[a].n === l[b].n ? 0 : 3); if (sc < score) { score = sc; best = m; } } off.push(Number.isNaN(best) ? 0 : best); sure.push(Number.isNaN(best) ? 0.02 : 1); });
const num = gauss(off.map((v, i) => v * sure[i]), 9), den = gauss(sure, 9);
let ax: Pt[] = mid.map(([x, z], i) => { const [tx, tz] = tan(mid, i), o = num[i] / den[i]; return [x - tz * o, z + tx * o]; });
const smooth = (l: Pt[], s: number): Pt[] => { const x = gauss(l.map((q) => q[0]), s), z = gauss(l.map((q) => q[1]), s); return l.map((q, i): Pt => { const e = Math.min(i, l.length - 1 - i) < s * 3; return e ? q : [x[i], z[i]]; }); };
ax = resample(smooth(ax, 7), STEP);
// by hand: clear of a tall block east of Shapla Chattar
for (const [s, o, w, flat] of [[1730, 1.8, 15, 0], [570, -0.7, 26, 48]]) ax = ax.map((q, i): Pt => { const [tx, tz] = tan(ax, i), k = o * Math.exp(-((Math.max(0, Math.abs(i * STEP - s) - flat) / w) ** 2)); return [q[0] - tz * k, q[1] + tx * k]; });
const ST = [['shahbag', -438.8, -304.2], ['du', -402.7, 44.6], ['secretariat', 29.8, 115], ['motijheel', 502.4, 200.1]] as const;
const HALF = 42, BL = 34;
for (const [, x, z] of ST) {
  let c = 0, bd = 1e9; ax.forEach((q, i) => { const d = Math.hypot(q[0] - x, q[1] - z); if (d < bd) { bd = d; c = i; } });
  const n = HALF / STEP, w = ax.slice(c - n, c + n + 1), mx = w.reduce((a, q) => a + q[0], 0) / w.length, mz = w.reduce((a, q) => a + q[1], 0) / w.length;
  let sxx = 0, sxz = 0, szz = 0; for (const q of w) { sxx += (q[0] - mx) ** 2; sxz += (q[0] - mx) * (q[1] - mz); szz += (q[1] - mz) ** 2; } const th = 0.5 * Math.atan2(2 * sxz, sxx - szz), dx = Math.cos(th), dz = Math.sin(th);
  ax = ax.map((q, i): Pt => { const e = Math.abs(i - c) * STEP - HALF; if (e > BL) return q; const u = (q[0] - mx) * dx + (q[1] - mz) * dz, k = e <= 0 ? 1 : 1 - (e / BL) ** 2 * (3 - 2 * (e / BL)); return [q[0] + (mx + dx * u - q[0]) * k, q[1] + (mz + dz * u - q[1]) * k]; });
}
ax = resample(ax, STEP);
for (let k = 0; k < 2; k++) { const sm = smooth(ax, 5); ax = sm.map((q, i): Pt => { let e = 1e9; for (const [, x, z] of ST) e = Math.min(e, Math.hypot(ax[i][0] - x, ax[i][1] - z)); const w = Math.min(1, Math.max(0, (e - HALF) / 10)); return [ax[i][0] + (q[0] - ax[i][0]) * w, ax[i][1] + (q[1] - ax[i][1]) * w]; }); }
ax = resample(ax, STEP);
const pts = ax.filter((_, i) => i % (OUT / STEP) === 0);
console.log('points', pts.length, 'length', (pts.length - 1) * OUT); console.log(pts.map((q) => q.map((v) => +v.toFixed(2)).join(',')).join(', '));
for (const [n, x, z] of ST) { let c = 0, bd = 1e9; ax.forEach((q, i) => { const d = Math.hypot(q[0] - x, q[1] - z); if (d < bd) { bd = d; c = i; } }); const t = tan(ax, c), l = lanes(ax[c][0], ax[c][1], t); console.log(n, 's', c * STEP, 'at', ax[c].map((v) => v.toFixed(1)).join(','), 'moved', bd.toFixed(1), 'lanes', l.map((q) => `${q.o.toFixed(1)}w${q.w}`).join(' ')); }
let rmin = 1e9, at = 0; for (let i = 6; i < ax.length - 6; i++) { const a = ax[i - 6], b = ax[i], c = ax[i + 6], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lb = Math.hypot(c[0] - b[0], c[1] - b[1]), an = Math.abs(Math.asin(((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) / (la * lb))), r = (la + lb) / 2 / an; if (r < rmin) { rmin = r; at = i * STEP; } } console.log('tightest curve', rmin.toFixed(0), 'm at s', at);
// how far from the middle of the carriageway pair is it now
const dev: string[] = []; ax.forEach((q, i) => { if (i % 6 || Math.abs(q[0]) > 700 || Math.abs(q[1]) > 354) return; const l = lanes(q[0], q[1], tan(ax, i)); let m = 1e9; for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) { const g = l[b].o - l[a].o; if (g < 3 || g > 8.2) continue; const c = (l[a].o + l[b].o) / 2; if (Math.abs(c) < Math.abs(m)) m = c; } dev.push(`${i * STEP}:${m > 99 ? '-' : m.toFixed(1)}`); }); console.log('off the median', dev.join(' '));
const out = process.argv[2];
if (out) {
  const g = new CityGround(), Z = 6;
  for (const [n, x, z] of [...ST.map((s) => [s[0], s[1], s[2]] as const), ['doyel', -255, 185] as const, ['topkhana', -60, 135] as const, ['shapla', 600, 250] as const, ['tsc', -445, -10] as const, ['press', 130, 108] as const]) {
    const R = 62, X = (v: number) => ((v - x + R) * Z).toFixed(1), Y = (v: number) => ((v - z + R) * Z).toFixed(1); let s = '';
    for (let j = -R; j < R; j += 1) for (let i = -R; i < R; i += 1) { const a = x + i + 0.5, b = z + j + 0.5, r = g.sd(g.road, a, b), f = g.sd(g.foot, a, b), w = g.sd(g.water, a, b), c = r < 0 ? '#666a70' : f < 0 ? '#d8cbb0' : w < 0 ? '#6ab' : g.sd(g.walk, a, b) < 0 ? '#e0a070' : ''; if (c) s += `<rect x="${X(a - 0.5)}" y="${Y(b - 0.5)}" width="${Z + 0.4}" height="${Z + 0.4}" fill="${c}"/>`; }
    for (const b of p.buildings) if (Math.hypot(b.x - x, b.z - z) < R * 1.6) s += `<rect x="${-b.hx * Z}" y="${-b.hz * Z}" width="${b.hx * 2 * Z}" height="${b.hz * 2 * Z}" transform="translate(${X(b.x)} ${Y(b.z)}) rotate(${(-b.rot * 180) / Math.PI})" fill="#c98" stroke="#421"/><text x="${X(b.x)}" y="${Y(b.z)}" font-size="9">${b.id} ${b.levels}</text>`;
    for (const l of p.landmarks) if (Math.hypot(l.x - x, l.z - z) < R * 1.3) s += `<text x="${X(l.x - 4)}" y="${Y(l.z + 2.4)}" font-size="11" fill="#a00">${l.n}</text>`;
    s += `<polyline points="${ax.map((q) => X(q[0]) + ',' + Y(q[1])).join(' ')}" fill="none" stroke="#e01040" stroke-width="2"/><polyline points="${ax.map((q) => X(q[0]) + ',' + Y(q[1])).join(' ')}" fill="none" stroke="#e01040" stroke-opacity=".25" stroke-width="${6.8 * Z}"/>`;
    ax.forEach((q, i) => { if (i % 10 === 0) s += `<text x="${X(q[0])}" y="${Y(q[1])}" font-size="10" fill="#00f">${i * STEP}</text>`; });
    for (const q of p.poi) if (q.k === 'metro_gate') s += `<circle cx="${X(q.x)}" cy="${Y(q.z)}" r="8" fill="#0a0"/>`;
    writeFileSync(`${out}/map-${n}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${R * 2 * Z}" height="${R * 2 * Z}" style="background:#eee">${s}</svg>`);
  }
}
// ---- piers: cheapest chain of places 19 to 31 m apart, out of junction mouths and off the lane centres; o = how far the shaft stands beside the axis
{
  const g = new CityGround(), HB = 33.2, at = (s: number) => { const i = Math.min(ax.length - 1.001, Math.max(0, s / STEP)), k = i | 0, f = i - k, a = ax[k], b = ax[k + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] as Pt; };
  const SS = ST.map(([, x, z]) => { let c = 0, bd = 1e9; ax.forEach((q, i) => { const d = Math.hypot(q[0] - x, q[1] - z); if (d < bd) { bd = d; c = i; } }); return c * STEP; });
  const seg = (x: number, z: number, a: Pt, b: Pt) => { const dx = b[0] - a[0], dz = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u); };
  const cost = (s: number, o: number) => {
    const c = at(s), t = tan(ax, Math.round(s / STEP)), x = c[0] - t[1] * o, z = c[1] + t[0] * o; if (Math.abs(x) > 698 || Math.abs(z) > 352) return Math.abs(o) * 5;
    let v = Math.abs(o) * 1.5; if (g.sd(g.road, x, z) > 0.9) return v + 0.5; // on land
    for (const r of p.roads) { if (r.c > 4) continue; for (let k = 0; k + 1 < r.p.length; k++) { const d = seg(x, z, r.p[k], r.p[k + 1]); if (d > r.w / 2 + 1.5) continue; const L = Math.hypot(r.p[k + 1][0] - r.p[k][0], r.p[k + 1][1] - r.p[k][1]) || 1, par = Math.abs(((r.p[k + 1][0] - r.p[k][0]) * t[0] + (r.p[k + 1][1] - r.p[k][1]) * t[1]) / L); if (par < 0.75) v += r.c > 2 ? 4 : 14; else v += Math.max(0, 1.75 - d) * 7; } }
    return v;
  };
  const N = Math.floor((ax.length - 1) * STEP), OS = [0, 0.5, -0.5, 1, -1, 1.4, -1.4], list: [number, number][] = [];
  const chain = (a: number, b: number) => { // piers at a and b fixed
    const n = b - a, C = new Float64Array(n + 1).fill(1e9), P = new Int32Array(n + 1), O = new Float64Array(n + 1); C[0] = 0;
    for (let i = 1; i <= n; i++) { let bo = 0, bc = 1e9; for (const o of i === n ? [0] : OS) { const v = cost(a + i, o); if (v < bc) { bc = v; bo = o; } } O[i] = bo; for (let d = 15; d <= 31; d++) if (i - d >= 0) { const v = C[i - d] + bc + ((d - 26) / 4) ** 2 * (d < 20 ? 2 : 1); if (v < C[i]) { C[i] = v; P[i] = i - d; } } }
    const o: [number, number][] = []; for (let i = P[n]; i > 0; i = P[i]) o.push([a + i, O[i]]); return o.reverse();
  };
  let from = 3; list.push([3, 0]);
  for (const s of [...SS, 0]) { const to = s ? s - HB : N - 3; list.push(...chain(Math.round(from), Math.round(to)).map((q) => q)); list.push([to, 0]); if (s) { list.push([s + HB, 0]); from = s + HB; } }
  console.log('PIERS', list.length, list.map(([s, o]) => (o ? `${+s.toFixed(1)}/${o}` : +s.toFixed(1))).join(' ')); console.log('dear ones', list.filter(([s, o]) => cost(Math.round(s), o) > 3).map(([s, o]) => `${s.toFixed(0)}:${cost(Math.round(s), o).toFixed(1)}@${at(s).map((v) => v.toFixed(0))}`).join(' '));
  // plain blocks in the way
  const hit = new Map<string, number>(); const inside = (b: { x: number; z: number; hx: number; hz: number; rot: number }, x: number, z: number) => { const c = Math.cos(b.rot), q = Math.sin(b.rot), dx = x - b.x, dz = z - b.z; return Math.abs(dx * c - dz * q) < b.hx && Math.abs(dx * q + dz * c) < b.hz; };
  for (let s = 0; s < N; s++) { const c = at(s), t = tan(ax, Math.round(s / STEP)), st = SS.findIndex((v) => Math.abs(v - s) < 35); for (let u = -10; u <= 10; u += 0.25) { const x = c[0] - t[1] * u, z = c[1] + t[0] * u; if (st < 0 && Math.abs(u) > 3.7) continue; for (const b of p.buildings) if (Math.abs(b.x - x) < 40 && Math.abs(b.z - z) < 40 && inside(b, x, z)) { const h = b.levels * 3.2 + 0.9; if (st < 0 ? h > 9 : true) { const k = `${b.id} ${b.name} l${b.levels} ${st < 0 ? 'deck' : ST[st][0]}`; hit.set(k, Math.min(hit.get(k) ?? 99, Math.abs(u))); if (process.env.V) console.log(k, 's', s, 'u', u); } } } }
  console.log('blocks in the way', [...hit].map(([k, u]) => `${k} from ${u.toFixed(1)} m`).join('; ')); console.log('N', N, 'stations', SS);
}
