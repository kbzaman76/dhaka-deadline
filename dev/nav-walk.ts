/**
 * Bodies with the real physics walk between random places, upstairs and through windows too: npx tsx dev/nav-walk.ts [heavy=0] [minutes=3] [bodies=60]
 * Says how many arrive and where they get stuck, so that a hole in the navigation or in the map shows up without a fight around it.
 */
import { hubFor } from '../server/ai/hub';
import { Mover } from '../server/ai/mover';
import { F_INDOOR, F_LOW, F_OK, F_UPPER } from '../server/ai/nav';
import { World } from '../server/world';
import { DT, TICK_HZ } from '../shared/constants';
import { getMap } from '../shared/map';
import { mulberry32 } from '../shared/math';
import { stepMove } from '../shared/physics';
import { makeHeavy } from './nav-heavy';
import { watch } from './nav-watch';

const heavy = +(process.argv[2] ?? 0), minutes = +(process.argv[3] ?? 3), N = +(process.argv[4] ?? 60), beat = watch();
const map = getMap();
if (heavy) makeHeavy(map, heavy);
const w = new World({ seed: 3, bots: false, vehicles: false, wall: () => 0 }) as any, hub = hubFor(w), nav = hub.nav, r = mulberry32(77);
const pools: Record<string, number[]> = { ground: [], upper: [], room: [], low: [] };
for (let n = 0; n < nav.pages * 256; n++) {
  if (!nav.has(n) || !(nav.flags[n] & F_OK)) continue;
  const f = nav.flags[n], k = f & F_LOW ? 'low' : f & F_UPPER ? 'upper' : f & F_INDOOR ? 'room' : 'ground';
  if (k === 'ground' ? r() < 0.02 : true) pools[k].push(n);
}
console.log('places:', Object.entries(pools).map(([k, v]) => `${k} ${v.length}`).join(', '));
const kinds = Object.keys(pools).filter((k) => k !== 'low' && pools[k].length);
const jams = new Map<string, { s: number; how: string }>();
const res: Record<string, { n: number; ok: number; late: number; fail: number; t: number; d: number }> = {};
const bodies = Array.from({ length: N }, (_, i) => {
  const f = w.makeEnt(`b${i}`, 0, true), n = pools.ground[Math.floor(r() * pools.ground.length)];
  w.place(f, nav.x(n), nav.y(n) + 0.02, nav.z(n));
  return { f, mv: new Mover(hub, f, mulberry32(i + 1)), kind: '', at: 0, x: 0, z: 0, d: 0, jx: 0, jz: 0, jt: 0, goal: -1 };
});
const stat = (k: string) => (res[k] ??= { n: 0, ok: 0, late: 0, fail: 0, t: 0, d: 0 });
for (let t = 0; t < minutes * 60 * TICK_HZ; t++) {
  beat();
  w.now += DT;
  hub.begin(); hub.budget = 1e6;
  for (const b of bodies) {
    const m = b.f.m, i = b.f.input;
    if (b.goal < 0) {
      // half of them near by, so that floors and rooms of one building come up together
      b.kind = kinds[Math.floor(r() * kinds.length)];
      const pool = pools[b.kind];
      for (let q = 0; q < 200; q++) { b.goal = pool[Math.floor(r() * pool.length)]; if (Math.hypot(nav.x(b.goal) - m.x, nav.z(b.goal) - m.z) < 130) break; }
      b.at = w.now; b.x = m.x; b.z = m.z; b.d = Math.hypot(nav.x(b.goal) - m.x, nav.z(b.goal) - m.z);
      b.mv.stop(); b.mv.go(b.goal);
    }
    b.mv.tick(w.now, DT);
    const end = b.mv.arrived ? 'ok' : b.mv.failed ? 'fail' : w.now - b.at > 25 + b.d / 1.6 ? 'late' : '';
    if (end) {
      const s = stat(b.kind);
      s.n++; s[end as 'ok']++;
      if (end === 'ok') { s.t += w.now - b.at; s.d += b.d; }
      else { const k = `${m.x.toFixed(0)},${m.y.toFixed(1)},${m.z.toFixed(0)}`; const e = jams.get(k) ?? { s: 0, how: '' }; e.s += 5; e.how = `${end} to ${nav.x(b.goal).toFixed(1)},${nav.y(b.goal).toFixed(1)},${nav.z(b.goal).toFixed(1)}`; jams.set(k, e); }
      b.goal = -1;
      continue;
    }
    const yaw = Math.atan2(-b.mv.dx, -b.mv.dz), go = Math.hypot(b.mv.dx, b.mv.dz) > 0.1;
    i.yaw = go ? yaw : i.yaw; i.mx = 0; i.mz = go ? 1 : 0; i.jump = b.mv.jump; i.crouch = b.mv.low && !b.mv.jump; i.sprint = !i.crouch;
    stepMove(m, i, DT, map.col);
    if (go && Math.hypot(m.x - b.jx, m.z - b.jz) < 0.5) {
      b.jt += DT;
      if (b.jt > 1) { const k = `${m.x.toFixed(0)},${m.y.toFixed(1)},${m.z.toFixed(0)}`, e = jams.get(k) ?? { s: 0, how: '' }; e.s += DT; e.how ||= `walking to ${nav.x(b.goal).toFixed(1)},${nav.y(b.goal).toFixed(1)},${nav.z(b.goal).toFixed(1)}`; jams.set(k, e); }
    } else { b.jx = m.x; b.jz = m.z; b.jt = 0; }
  }
}
for (const [k, s] of Object.entries(res)) console.log(`${k.padEnd(7)} ${s.n} trips: arrived ${((s.ok / s.n) * 100).toFixed(1)}%, too slow ${s.late}, given up ${s.fail}; ${(s.d / s.t).toFixed(2)} m/s as the crow flies`);
console.log('trouble:'); for (const [k, e] of [...jams].sort((a, b) => b[1].s - a[1].s).slice(0, 16)) console.log(`  ${e.s.toFixed(1).padStart(6)} s at (${k}) ${e.how}`);
