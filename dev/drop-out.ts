/** Lets bodies fall from the sky on random places and walks them with the real movement code: who never gets back to a street? npx tsx dev/drop-out.ts [n] [seed] [x z r] */
export {};
process.env.DEADLINE_MAP = 'city';
const { getMap } = await import('../shared/map'), { newMove, stepMove } = await import('../shared/physics'), { MAP_HX, MAP_HZ } = await import('../shared/constants'), { mulberry32 } = await import('../shared/math');
const map = getMap(), { col } = map, g = map.city!.ground, a = process.argv.slice(2).map(Number), n = a[0] || 1500, r = mulberry32(a[1] || 3), at = a.length > 4 ? { x: a[2], z: a[3], r: a[4] } : null, t0 = performance.now(); let done = 0, stuck = 0;
for (let i = 0; i < n && performance.now() - t0 < 60000; i++) {
  const x0 = at ? at.x + (r() - 0.5) * 2 * at.r : (r() - 0.5) * 2 * (MAP_HX - 20), z0 = at ? at.z + (r() - 0.5) * 2 * at.r : (r() - 0.5) * 2 * (MAP_HZ - 20); if (g.sd(g.water, x0, z0) < 1) continue;
  const y0 = col.ground(x0, z0, 500), m = newMove(x0, y0 + 2, z0), mi = { mx: 0, mz: 0, yaw: 0, jump: false, crouch: false, sprint: true, ads: false, speedMul: 1 };
  for (let k = 0; k < 90; k++) stepMove(m, mi, 1 / 30, col);
  const lx = m.x, ly = m.y, lz = m.z; let free = false, bx = m.x, bz = m.z; mi.mz = 1; mi.yaw = r() * 6.28; done++;
  for (let k = 0; k < 3000 && !free; k++) { if (k % 12 === 0) { const slow = Math.hypot(m.x - bx, m.z - bz) < 0.5; bx = m.x; bz = m.z; if (slow || r() < 0.06) mi.yaw += slow ? (r() < 0.5 ? 1 : -1) * (0.5 + r()) : (r() - 0.5) * 2; mi.jump = slow || r() < 0.1; } else mi.jump = false; stepMove(m, mi, 1 / 30, col); free = m.y < 1.7 && g.sd(g.road, m.x, m.z) < 0; }
  if (!free && ly < 60) { stuck++; console.log(`fell at ${x0.toFixed(1)},${z0.toFixed(1)} -> stood ${lx.toFixed(1)},${ly.toFixed(1)},${lz.toFixed(1)}; after 100 s ${m.x.toFixed(1)},${m.y.toFixed(1)},${m.z.toFixed(1)}`); }
}
console.log(done, 'drops', stuck, 'not on a street after 100 s', (performance.now() - t0).toFixed(0), 'ms');
