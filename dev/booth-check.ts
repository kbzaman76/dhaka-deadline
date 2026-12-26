/** How the time booths lie: npx tsx dev/booth-check.ts (DEADLINE_MAP=city) */
export {};
process.env.DEADLINE_MAP = 'city';
const { getMap } = await import('../shared/map'); const { nearestBooth } = await import('../shared/booths');
const t0 = performance.now(), m = getMap(), c = m.city!, b = c.booths; let worst = 0, sum = 0, n = 0, far = 0; const at = [0, 0];
for (let x = -690; x < 690; x += 6) for (let z = -345; z < 345; z += 6) { if (c.ground.sd(c.ground.water, x, z) < 1 || m.col.ground(x, z, 40) > c.ground.height(x, z) + 1) continue; const q = nearestBooth(b, x, z)!, d = Math.hypot(q.x - x, q.z - z); n++; sum += d; if (d > 100) far++; if (d > worst) { worst = d; at[0] = x; at[1] = z; } }
let bad = 0; for (const q of b) { const fx = q.x - Math.sin(q.yaw) * 1, fz = q.z - Math.cos(q.yaw) * 1; if (Math.abs(m.col.ground(fx, fz, q.y + 1) - q.y) > 0.25 || !m.col.clear(q.x - Math.sin(q.yaw) * 0.5, q.y + 1, q.z - Math.cos(q.yaw) * 0.5, q.x - Math.sin(q.yaw) * 2, q.y + 1, q.z - Math.cos(q.yaw) * 2)) { bad++; console.log('front blocked', q); } }
console.log(`${b.length} booths, map ${(performance.now() - t0).toFixed(0)} ms with this check; mean way ${(sum / n).toFixed(0)} m, worst ${worst.toFixed(0)} m at ${at}, further than 100 m: ${((far / n) * 100).toFixed(1)}%, blocked ${bad}`);
