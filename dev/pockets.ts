/**
 * Finds every place a body can fall into but not leave: npx tsx dev/pockets.ts [out.json]
 * Bodies start on the highest surface of every half metre and walk with the real movement code until they reach a street or a place
 * from which somebody else got there. Places nobody gets out of, after many tries, are the pockets.
 * With --write the covers for them go to shared/map/dhaka/pockets.data.ts. Run it again whenever houses, walls or landmarks have changed.
 */
import { writeFileSync } from 'node:fs';
const write = process.argv.includes('--write');
process.env.DEADLINE_MAP = 'city'; if (write) process.env.NO_COVERS = '1';
const { getMap } = await import('../shared/map'), { newMove, stepMove } = await import('../shared/physics'), { MAP_HX, MAP_HZ } = await import('../shared/constants'), { mulberry32 } = await import('../shared/math');
const map = getMap(), { col } = map, g = map.city!.ground, C = 0.5, W = Math.floor((MAP_HX * 2 - 12) / C), H = Math.floor((MAP_HZ * 2 - 12) / C), X0 = -MAP_HX + 6, Z0 = -MAP_HZ + 6, t0 = performance.now(), r = mulberry32(9), ms = () => (performance.now() - t0).toFixed(0) + ' ms';
const top = new Float32Array(W * H), px = (i: number) => X0 + (i % W) * C, pz = (i: number) => Z0 + ((i / W) | 0) * C, at = (x: number, z: number) => { const u = Math.round((x - X0) / C), v = Math.round((z - Z0) / C); return u < 0 || v < 0 || u >= W || v >= H ? -1 : v * W + u; };
/** 0 unknown, 1 leads out, 2 under suspicion. One layer: the highest surface. */
const st = new Uint8Array(W * H); let left = 0;
for (let i = 0; i < W * H; i++) { top[i] = col.ground(px(i), pz(i), 500); if (top[i] < 1.6 && g.sd(g.road, px(i), pz(i)) < -0.3) st[i] = 1; else if (g.sd(g.water, px(i), pz(i)) < 0.5) st[i] = 1; else left++; }
console.log('heights', ms(), left, 'cells to check');
const path: number[] = [];
function walk(i: number, steps: number, y = top[i] + 0.3): boolean {
  const m = newMove(px(i), y, pz(i)), mi = { mx: 0, mz: 1, yaw: r() * 6.28, jump: false, crouch: false, sprint: true, ads: false, speedMul: 1 }; let bx = m.x, bz = m.z, last = -1; path.length = 0;
  for (let k = 0; k < steps; k++) {
    if (k % 10 === 0) { const slow = Math.hypot(m.x - bx, m.z - bz) < 0.45; bx = m.x; bz = m.z; if (slow || r() < 0.06) mi.yaw += slow ? (r() < 0.5 ? 1 : -1) * (0.5 + r()) : (r() - 0.5) * 2; mi.jump = slow || r() < 0.1; } else mi.jump = false;
    stepMove(m, mi, 1 / 30, col);
    const c = at(m.x, m.z); if (c < 0) return true;
    if (c !== last && m.grounded && Math.abs(m.y - top[c]) < 0.35) { last = c; if (st[c] === 1) return true; path.push(c); }
    if (m.y < 1.6 && g.sd(g.road, m.x, m.z) < -0.2) return true;
  }
  return false;
}
let walks = 0; const sus: number[] = [];
for (const step of [8, 3, 1]) for (let i = 0; i < W * H; i++) { // coarse first, so that the later ones end at once
  if (st[i] || (step > 1 && ((i % W) % step || ((i / W) | 0) % step))) continue;
  let ok = false; for (let t = 0; t < 3 && !ok; t++) { walks++; ok = walk(i, 240 << (2 * t)); }
  if (ok) { for (const c of path) st[c] = 1; st[i] = 1; } else { st[i] = 2; sus.push(i); for (const c of path) if (!st[c]) { st[c] = 2; sus.push(c); } }
}
console.log(walks, 'walks', sus.length, 'cells under suspicion', ms());
// neighbours at the same height belong together; whoever escapes frees them all
const seen = new Set<number>(), pockets: { x: number; z: number; y: number; n: number; cells: number[] }[] = [], N = [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1];
for (const s of sus) {
  if (seen.has(s)) continue; const cells = [s]; seen.add(s);
  for (let a = 0; a < cells.length; a++) for (const d of N) { const j = cells[a] + d; if (st[j] === 2 && !seen.has(j) && Math.abs(top[j] - top[cells[a]]) < 0.6) { seen.add(j); cells.push(j); } }
  let out = 0; const tries = Math.min(40, 14 + cells.length); for (let t = 0; t < tries && !out; t++) if (walk(cells[(r() * cells.length) | 0], 3000)) out++;
  if (!out) pockets.push({ x: +(cells.reduce((q, c) => q + px(c), 0) / cells.length).toFixed(2), z: +(cells.reduce((q, c) => q + pz(c), 0) / cells.length).toFixed(2), y: +Math.min(...cells.map((c) => top[c])).toFixed(2), n: cells.length, cells });
}
pockets.sort((a, b) => b.n - a.n);
console.log(pockets.length, 'pockets,', pockets.reduce((s, p) => s + p.n, 0) * C * C, 'm2,', ms());
for (const p of pockets.slice(0, 45)) console.log(`${(p.n * C * C).toFixed(1)} m2 at ${p.x}, ${p.z}, floor ${p.y}`);
if (write) { // a tin sheet over each, as high as the lowest thing around it that one can walk away over
  const rows: number[][] = [], f = (n: number) => +n.toFixed(2);
  for (const p of pockets) {
    const own = new Set(p.cells); let rim = Infinity;
    for (const c of p.cells) for (const d of N) { const j = c + d; if (!own.has(j) && top[j] > p.y + 1) rim = Math.min(rim, top[j]); }
    if (rim === Infinity) { console.log('no rim', p.x, p.z); continue; }
    while (own.size) { // greedy rectangles
      const s = Math.min(...own); let w = 1, h = 1; while (own.has(s + w)) w++;
      for (let k = 0; ; h++) { k = 0; while (k < w && own.has(s + h * W + k)) k++; if (k < w) break; }
      for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) own.delete(s + v * W + u);
      rows.push([f(px(s) + ((w - 1) * C) / 2), f(pz(s) + ((h - 1) * C) / 2), f((w * C) / 2 + 0.3), f((h * C) / 2 + 0.3), f(rim)]);
    }
  }
  writeFileSync('shared/map/dhaka/pockets.data.ts', `/** Made by dev/pockets.ts --write. Gaps between houses one could fall into but not leave: x, z, half width, half depth, height of the cover. */\nexport const POCKETS: readonly (readonly number[])[] = [\n${rows.map((r) => '  ' + JSON.stringify(r) + ',').join('\n')}\n];\n`);
  console.log(rows.length, 'covers written');
}
