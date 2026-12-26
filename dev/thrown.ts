/** Where a walking body is thrown sideways on the city map: npx tsx dev/thrown.ts [tries] */
export {};
process.env.DEADLINE_MAP = 'city';
const { getMap } = await import('../shared/map'), { newMove, stepMove } = await import('../shared/physics'), { mulberry32 } = await import('../shared/math');
const { col } = getMap(), r = mulberry32(+(process.argv[3] ?? 5)); let steps = 0; const seen = new Map<string, number>();
for (let q = 0; q < +(process.argv[2] ?? 900); q++) {
  const c = col.list[Math.floor(r() * col.list.length)]; if (c.hy > 8) continue;
  const m = newMove(c.x + (r() - 0.5) * 6, 0, c.z + (r() - 0.5) * 6), mi = { mx: 0, mz: 1, yaw: r() * 6.28, jump: false, crouch: false, sprint: true, ads: false, speedMul: 1 };
  m.y = col.ground(m.x, m.z, c.y + c.hy + 0.3); m.grounded = true;
  for (let k = 0; k < 400; k++) {
    if (r() < 0.02) mi.yaw += (r() - 0.5) * 3; mi.jump = r() < 0.01;
    const x = m.x, y = m.y, z = m.z; stepMove(m, mi, 1 / 60, col); const d = Math.hypot(m.x - x, m.z - z);
    if (k > 5) { steps++; if (d > 0.9) { const near = col.list.filter((b) => Math.hypot(b.x - x, b.z - z) < Math.hypot(b.hx, b.hz) + 0.4 && Math.abs(b.y - y - 0.9) < b.hy + 0.9).map((b) => `${b.t} ${b.hx.toFixed(2)}x${b.hy.toFixed(2)}x${b.hz.toFixed(2)}@${b.x.toFixed(1)},${b.y.toFixed(1)},${b.z.toFixed(1)}`); const key = `${x.toFixed(0)},${y.toFixed(1)},${z.toFixed(0)}`; if (!seen.has(key)) console.log(`k${k} ${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)} -> ${m.x.toFixed(2)},${m.y.toFixed(2)},${m.z.toFixed(2)} (${d.toFixed(2)} m)`, near.slice(0, 5).join(' | ').slice(0, 330)); seen.set(key, (seen.get(key) ?? 0) + 1); } }
  }
}
console.log(steps, 'steps', [...seen.values()].reduce((a, b) => a + b, 0), 'throws at', seen.size, 'places');
