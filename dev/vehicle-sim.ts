/** Traffic without a browser: DEADLINE_MAP=city npx tsx dev/vehicle-sim.ts [seconds]. Prints how the computer drivers get on and what they cost. */
import { World } from '../server/world';
import { VEH, vehFits, vehForward, vehSpeed } from '../shared/vehicle';

const secs = +(process.argv.find((a) => /^\d+$/.test(a)) ?? 240), t0 = performance.now();
const w = new World({ seed: 11, bots: process.argv.includes('nobots') ? false : undefined });
const F = w.rides, say = (...a: unknown[]) => console.log(...a);
say('world in', Math.round(performance.now() - t0), 'ms,', F.list.length, 'vehicles,', F.roads.spots.length, 'parking places');
let ms = 0, worst = 0, n = 0; const step = F.step.bind(F);
F.step = (s) => { const t = performance.now(); step(s); const d = performance.now() - t; ms += d; n++; if (n > 200) worst = Math.max(worst, d); };
const run = new Map<number, number>(), slow = new Map<number, number>(), seenCiv = new Set<number>(); let inWall = 0, off = 0, civTicks = 0, flees = 0, bumps = 0, botRides = 0, botM = 0;
const all = w.all.bind(w); w.all = (m) => { if (m.t === 'flee') flees++; all(m); };
for (let i = 0; i < secs * 20; i++) {
  w.tick();
  for (const v of F.list) {
    const bot = v.seats[0]?.bot; if (bot) { botRides++; botM += vehSpeed(v.s) / 20; }
    if (!v.civ && !bot) continue;
    if (!vehFits(v.k, v.s, w.map.col, 0.05)) inWall++;
    if (!v.civ) continue;
    seenCiv.add(v.id); civTicks++; run.set(v.id, (run.get(v.id) ?? 0) + vehSpeed(v.s) / 20); if (vehSpeed(v.s) < 0.5) slow.set(v.id, (slow.get(v.id) ?? 0) + 1);
    const G = w.map.city!.ground; if (G.sd(G.road, v.s.x, v.s.z) > 0.3) off++;
  }
}
say('fleet', (ms / n).toFixed(4), 'ms per tick, worst', worst.toFixed(2), '| in a wall', inWall, 'off the road', ((off / civTicks) * 100).toFixed(1) + '%', 'flees', flees, 'bumps', bumps);
say('traffic', [...run].map(([id, m]) => `${id}:${VEH[F.list[id - 1].k].key} ${(m / secs).toFixed(1)} m/s, ${(((slow.get(id) ?? 0) / (secs * 20)) * 100).toFixed(0)}% standing`).join(' | '));
say('bots at the wheel', (botRides / (secs * 20)).toFixed(2), 'on average,', Math.round(botM), 'm driven');
say(F.list.map((v) => `${v.id}${v.civ ? 'T' : v.seats[0] ? 'B' : v.backAt ? '-' : 'p'}${v.boomAt ? '!' : ''}${Math.abs(vehForward(v.s)) > 0.3 ? '>' : ''}`).join(' '));
