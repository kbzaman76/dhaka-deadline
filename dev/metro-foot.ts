/** Footpaths under the metro stations: DEADLINE_MAP=city npx tsx dev/metro-foot.ts. Clear walking width beside every column (with the real colliders), metro solids on a carriageway, places where a kiosk fits. */
import { getCity, LAND_Y } from '../shared/map/dhaka/city';
import { metroWays } from '../shared/map/dhaka/landmarks/metro';
import { STATIONS, metroAt } from '../shared/map/dhaka/train-path';
const c = getCity(), G = c.ground; let bad = 0;
const free = (x: number, z: number, r: number) => !c.col.resolve({ x, z }, G.height(x, z) + 0.02, 1.78, r, 0.5);
for (const S of STATIONS) {
  const m = metroAt(S.s, { x: 0, z: 0, tx: 1, tz: 0 }), W = (X: number, Z: number) => [m.x + m.tx * X - m.tz * Z, m.z + m.tz * X + m.tx * Z] as const, loc = (x: number, z: number) => [(x - m.x) * m.tx + (z - m.z) * m.tz, -(x - m.x) * m.tz + (z - m.z) * m.tx];
  const near = c.parts.filter((p) => p.tint === -1 && Math.hypot(p.x - m.x, p.z - m.z) < 40), cols = near.filter((p) => p.t === 'cyl' && Math.abs(p.hx - 0.3) < 1e-6);
  console.log(`\n${S.id}: ${cols.length} columns`);
  for (const p of cols) { // widest gap for a body on the side of the road's edge away from the lanes
    const [X, Z] = loc(p.x, p.z), s = Math.sign(Z), road = -G.sd(G.road, p.x, p.z) + 0.3; let best = 0, run = 0, a = 3; while (a < 9 && G.sd(G.road, ...W(X, s * a)) < 0) a += 0.05;
    let edge = a + 0.3; while (edge < a + 5 && G.sd(G.foot, ...W(X, s * edge)) < 0) edge += 0.05;
    for (let u = a; u < edge; u += 0.05) { const [x, z] = W(X, s * u); if (free(x, z, 0.03)) { run += 0.05; best = Math.max(best, run); } else run = 0; }
    const ok = best >= 1.55 && road <= 0.01; if (!ok) bad++; console.log(`  ${s < 0 ? 'left ' : 'right'} X ${X.toFixed(1).padStart(6)} Z ${Z.toFixed(2).padStart(6)} kerb ${a.toFixed(2)} path to ${edge.toFixed(2)} clear ${best.toFixed(2)} m${road > 0.01 ? `, ${road.toFixed(2)} m in the road` : ''}${ok ? '' : '  <-- NO'}`);
  }
  for (const p of near) if (p.y - p.hy < LAND_Y + 3 && p.y + p.hy > LAND_Y + 0.4 && !cols.includes(p)) { const co = Math.cos(p.rot), si = Math.sin(p.rot); let d = 0; for (const a of [-1, 0, 1]) for (const b of [-1, 1]) d = Math.max(d, -G.sd(G.road, p.x + a * p.hx * co + b * p.hz * si, p.z - a * p.hx * si + b * p.hz * co)); const [X, Z] = loc(p.x, p.z); if (d > 0.12 && Math.abs(Z) > 2 && Math.abs(Z) < S.w + 2.2) { console.log(`  solid ${p.t} ${p.mat} at X ${X.toFixed(1)} Z ${Z.toFixed(1)} is ${d.toFixed(2)} m in the road`); bad++; } }
  for (const s of [-1, 1]) { let o = ''; for (let X = -34; X <= 34; X += 1) { let a = 3; while (a < 9 && G.sd(G.road, ...W(X, s * a)) < 0) a += 0.05; let e = a + 0.3; while (e < a + 5 && G.sd(G.foot, ...W(X, s * e)) < 0) e += 0.05; if (a > 8 || e < a + 1.5) continue; const z = e + 0.7; let ok = true; for (let i = -1.3; i <= 1.31 && ok; i += 0.65) for (let j = -0.7; j <= 1.6 && ok; j += 0.46) { const [x, y] = W(X + i, s * (z - j)); ok = free(x, y, 0.3) && G.sd(G.road, x, y) > 0.4 && G.sd(G.water, x, y) > 1; } if (ok && !metroWays(S.id).some((w) => w.side === s && Math.abs(X - w.door) < 13 && z < Math.abs(w.z) + w.width / 2 + 1.9)) o += `${X}@${z.toFixed(1)} `; } console.log(`  kiosk ${s < 0 ? 'left ' : 'right'}: ${o}`); }
}
console.log(bad ? `NOT OK ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
