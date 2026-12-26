/**
 * Headless match: npx tsx dev/botsim.ts [minutes=20] [seed=7] [--walkers=N] [--heavy=22000] [--worlds=N] [--plain] [--short]
 * Runs the real World as fast as it can and prints how the match feels in numbers. The map is the one of DEADLINE_MAP.
 *   --walkers  that many simulated people (dev/nav-walker.ts) play along; the report tells how lively the place is for them
 *   --heavy    adds random houses and street things until the map has that many more solids
 *   --worlds   several worlds in this process, ticked in turn; the figures are those of all together, times are per world
 *   --trace=file  writes the milliseconds of every tick; a seed always gives the same match, so the lowest of several runs
 *              (npx tsx dev/nav-ticks.ts a b c) is what a tick costs when no other program is in the way
 *   --plain    without the director (server/ai/director.ts): bots drop and settle anywhere
 */
import { writeFileSync } from 'node:fs';
import { BotBrain } from '../server/ai/brain';
import { aiStats, hubFor } from '../server/ai/hub';
import { F_INDOOR, F_PATH, F_STREET, F_UPPER, Nav, navFor } from '../server/ai/nav';
import { placesFor } from '../server/ai/places';
import { World } from '../server/world';
import { DT, TICK_HZ } from '../shared/constants';
import { WEAPONS } from '../shared/items';
import { getMap, MAP_NAME } from '../shared/map';
import { isQuiet } from '../shared/map/dhaka/quiet';
import { metroDist } from '../shared/map/dhaka/train-path';
import { calibrate } from './nav-calibrate';
import { makeHeavy } from './nav-heavy';
import { stage } from './nav-stage';
import { watch } from './nav-watch';
import { ROUTES, Walker, type Life } from './nav-walker';

const args = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const minutes = +(args[0] ?? 20), seed = +(args[1] ?? 7);
const opt = (k: string) => { const a = process.argv.find((q) => q === `--${k}` || q.startsWith(`--${k}=`)); return a ? +(a.split('=')[1] ?? 1) : 0; };
const people = opt('walkers'), heavy = opt('heavy'), nWorlds = Math.max(1, opt('worlds')), short = opt('short');
const pc = (a: number[], q: number) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0; };
const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const f1 = (v: number) => v.toFixed(1), f2 = (v: number) => v.toFixed(2);

const busy0 = calibrate();
let t0 = performance.now();
const map = getMap();
console.log(`map ${MAP_NAME}: ${(performance.now() - t0).toFixed(0)} ms, ${map.parts.length} parts, ${map.col.list.length} colliders, ${map.loot.length} loot spots`);
if (heavy) console.log('made heavier:', JSON.stringify(makeHeavy(map, heavy)));
if (!opt('plain')) console.log(stage());
t0 = performance.now();
const nav = navFor(map.col), cold = performance.now() - t0;
t0 = performance.now();
const places = placesFor(map);
console.log(`nav build ${cold.toFixed(0)} ms cold, places ${(performance.now() - t0).toFixed(0)} ms (${places.loot.all.length} loot, ${places.marks.all.length} corners, ${places.perches.all.length} high places)`, JSON.stringify(nav.stats()));

// ---- map check: loot nobody can walk to, and rooms cut off from the rest
const lost = map.loot.filter((l) => { const n = nav.nearest(l.x, l.y, l.z, 2); return n < 0 || Math.abs(nav.y(n) - l.y) > 1.6; });
if (lost.length && !short) console.log(`loot out of reach on foot: ${lost.length} of ${map.loot.length}:`, lost.slice(0, 12).map((l) => `${l.area} (${f1(l.x)},${f1(l.y)},${f1(l.z)})`).join(' '));
const worlds = Array.from({ length: nWorlds }, (_, k) => new World({ seed: seed + k * 101, wall: () => 0 })), w = worlds[0];
if (worlds.some((q) => hubFor(q).nav !== nav)) throw new Error('worlds do not share the navigation data');
const walkers = worlds.flatMap((q) => Array.from({ length: people }, (_, k) => new Walker(q, k + 1, seed)));

// ---- probes: time inside the brains, deaths, shots
let ai = 0;
const up = BotBrain.prototype.update;
BotBrain.prototype.update = function (dt: number) { const a = performance.now(); up.call(this, dt); ai += performance.now() - a; };
const reasons: Record<string, number> = {}, guns: Record<string, number> = {}, lives: number[] = [], range: number[] = [], loot: number[] = [];
let heads = 0, lastDeath = 0, deathsN = 0;
const gaps: number[] = [], skillKills = [0, 0, 0], skillN = [0, 0, 0], shots = [0, 0, 0], hits = [0, 0, 0];
const tierOf = (f: any) => { const s = f?.brain?.p?.skill ?? 0; return s < 0.32 ? 0 : s < 0.65 ? 1 : 2; };
const P = World.prototype as any, die = P.die, shoot = P.shoot, hurt = P.hurt, landed = P.landed;
const arrivals: number[] = [];
let inView = 0, behind = 0, landings = 0;
P.landed = function (f: any) {
  landed.call(this, f);
  if (!f.bot) return;
  landings++;
  let d = 1e9;
  for (const o of this.fighters.values()) if (!o.bot && o.alive && !o.m.para) {
    const q = Math.hypot(o.m.x - f.m.x, o.m.z - f.m.z), ahead = (-(f.m.x - o.m.x) * Math.sin(o.yaw) - (f.m.z - o.m.z) * Math.cos(o.yaw)) / (q + 0.01);
    d = Math.min(d, q);
    if (q < 90 && ahead > 0.5 && this.sees(o, f)) inView++;
    if (q < 45 && ahead < -0.2) behind++;
  }
  if (d < 1e8) arrivals.push(d);
};
P.die = function (v: any, k: any, wp: any, head: boolean, reason: string) {
  if (v.alive) {
    reasons[reason] = (reasons[reason] ?? 0) + 1;
    if (k) { guns[WEAPONS[wp]?.name ?? wp] = (guns[WEAPONS[wp]?.name ?? wp] ?? 0) + 1; range.push(Math.hypot(k.m.x - v.m.x, k.m.z - v.m.z)); loot.push(v.robbed?.get(k.id)?.s ?? 0); if (head) heads++; skillKills[tierOf(k)]++; }
    if (v.bot) lives.push(this.now - v.bornAt);
    if (reason === 'train') rails.push(`${v.bot ? '' : 'PERSON '}at ${f1(v.m.x)},${f1(v.m.y)},${f1(v.m.z)} ${v.brain?.g}${v.brain?.tgt ? ':' + v.brain.fs : ''}, on the ground for ${f1(this.now - (v.brain?.touchAt ?? 0))} s, up there for ${f1(this.now - (upAt.get(v) ?? this.now))} s from ${upFrom.get(v)}`);
    if (v.booth) booth.killed++;
    if (reason === 'time') {
      let d = 1e9; for (const b of this.booths) if ((v.booths.get(b.id) ?? 0) < 80) d = Math.min(d, Math.hypot(b.x - v.m.x, b.z - v.m.z));
      empty.push(`${v.bot ? '' : 'PERSON '}${v.brain?.g ?? '-'}${v.brain?.tgt ? ':' + v.brain.fs : ''}${v.ride ? ' riding' : ''}${v.m.swim ? ' swimming' : ''}, last hit ${f1(Math.min(999, this.now - v.hurtAt))} s before, booth ${d < 1e8 ? f1(d) + ' m' : 'none'}, boldness ${f2(v.brain?.p.aggro ?? 0)}: ${diary.get(v) ?? ''}`);
    }
    if (this === w) { gaps.push(w.now - lastDeath); lastDeath = w.now; }
    deathsN++;
  }
  return die.call(this, v, k, wp, head, reason);
};
const upAt = new Map<any, number>(), upFrom = new Map<any, string>(), rails: string[] = [];
const diary = new Map<any, string>(); // what the poor were doing, second by second
// hands on time booths
const booth = { on: 0, people: 0, full: 0, cut: 0, killed: 0 }, empty: string[] = [], touch = P.touch, charge = P.charge;
P.touch = function (f: any, id: number) { const ok = touch.call(this, f, id); if (ok) { booth.on++; if (!f.bot) booth.people++; } return ok; };
P.charge = function (f: any) { const id = f.booth; charge.call(this, f); if (id && !f.booth && (f.booths.get(id) ?? 0) > 89) booth.full++; };
P.shoot = function (f: any, ...a: any[]) { shots[tierOf(f)]++; return shoot.call(this, f, ...a); };
// two people and nobody else: from the first hit to the end, or until six seconds without one
interface Duel { first: number; t0: number; last: number; even: boolean; clean: boolean; hits: number }
const duels = new Map<string, Duel>(), busyAt = new Map<number, number>(), fought = { n: 0, firstWon: 0, even: 0, evenFirst: 0, broken: 0, ttk: [] as number[], hits: [] as number[], perHit: [] as number[] };
P.hurt = function (v: any, k: any, ...a: any[]) {
  if (k && a[2] !== 'frag') hits[tierOf(k)]++;
  const now = this.now, before = v.time, kt = k?.time ?? 0, gun = k && k !== v && typeof a[2] === 'number';
  if (!gun || !v.alive) return hurt.call(this, v, k, ...a);
  const key = `${this.id}:${Math.min(v.id, k.id)}:${Math.max(v.id, k.id)}`, ids = [v.id, k.id].map((n: number) => n + worlds.indexOf(this) * 1000);
  let d = duels.get(key);
  if (d && now - d.last > 6) { if (d.clean) fought.broken++; duels.delete(key); d = undefined; }
  for (const [q, e] of duels) if (q !== key && q.startsWith(this.id) && q.split(':').slice(1).some((n) => +n === v.id || +n === k.id)) e.clean = false;
  if (!d) duels.set(key, (d = { first: k.id, t0: now, last: now, even: Math.max(before, kt) / Math.max(1, Math.min(before, kt)) < 1.33, clean: ids.every((n) => now - (busyAt.get(n) ?? -99) > 6), hits: 0 }));
  d.last = now; for (const n of ids) busyAt.set(n, now);
  hurt.call(this, v, k, ...a);
  if (v.time < before) { d.hits++; fought.perHit.push(before - v.time); }
  if (!v.alive) {
    if (d.clean) {
      fought.n++; if (d.first === k.id) fought.firstWon++;
      if (d.even) { fought.even++; if (d.first === k.id) fought.evenFirst++; fought.ttk.push(now - d.t0); fought.hits.push(d.hits); }
    }
    duels.delete(key);
  }
};

const ticks = Math.round(minutes * 60 * TICK_HZ);
const aiMs: number[] = [], allMs: number[] = [], kings: number[] = [], med: number[] = [], low: number[] = [], mean: number[] = [];
let oldest = 0, oldestAt = '';
const last = new Map<number, [number, number]>(), dist = new Map<number, number>(), age = new Map<number, number>();
const modes: Record<string, number> = {};
let gunned = 0, samples = 0, wall = 0, jam = 0, want = 0, jamRun = new Map<number, number>(), worst = 0, worstAt = '';
const jamWhy = new Map<string, string>();
const why = (f: any) => {
  const m = f.m, v = f.brain.mv, n = v.wp[v.wi], cars = hubFor(f.brain.w).vehicles, c = cars.filter((q) => !q.backAt).map((q) => ({ d: Math.hypot(q.s.x - m.x, q.s.z - m.z), v: Math.hypot(q.s.vx, q.s.vz) })).sort((a, b) => a.d - b.d)[0];
  return `${f1(m.x)},${f1(m.y)},${f1(m.z)} ${f.brain.tgt ? 'fight:' + f.brain.fs : f.brain.g}${m.swim ? ' swimming' : ''}${m.crouch ? ' crouched' : ''}, way ${v.wi}/${v.wn} ${['walk', 'hop', 'drop'][v.wk[v.wi]]} to ${f1(nav.x(n))},${f1(nav.y(n))},${f1(nav.z(n))}, stick ${f1(v.dx)},${f1(v.dz)}${c && c.d < 5 ? `, vehicle ${f1(c.d)} m away at ${f1(c.v)} m/s` : ''}`;
};
const jams = new Map<string, number>(), ground = { path: 0, street: 0, up: 0, inside: 0, other: 0 };
let quietN = 0, tick0 = 0;
for (const f of w.fighters.values()) skillN[tierOf(f)]++;
const beat = watch();
for (let i = 0; i < ticks; i++) {
  beat();
  for (const q of worlds) {
    ai = 0;
    const a = performance.now();
    q.tick();
    const e = performance.now() - a;
    if (!i) tick0 = Math.max(tick0, e);
    wall += e; aiMs.push(ai); allMs.push(e);
  }
  for (const q of walkers) q.tick();
  for (const f of w.fighters.values()) {
    const l = last.get(f.id), m = f.m;
    if (l && !m.para && Math.hypot(m.x - l[0], m.z - l[1]) < 2) { dist.set(f.id, (dist.get(f.id) ?? 0) + Math.hypot(m.x - l[0], m.z - l[1])); age.set(f.id, (age.get(f.id) ?? 0) + DT); }
    if (l) { l[0] = m.x; l[1] = m.z; } else { last.set(f.id, [m.x, m.z]); }
    if (map.city && f.m.y > 13 && f.m.y < 14.8 && metroDist(f.m.x, f.m.z) < 3.4 && !f.m.para) { if (!upAt.has(f)) { upAt.set(f, w.now); upFrom.set(f, `${w.now - (f.brain as any).touchAt < 0.2 ? 'the sky' : (f.brain as any).tgt ? (f.brain as any).fs : (f.brain as any).g}`); } } else upAt.delete(f);
    if (f.time < 58 && w.now % 2 < 0.05) diary.set(f, `${diary.get(f) ?? ''} ${Math.round(f.time)}${(f.brain as any)?.tgt ? (f.brain as any).fs : (f.brain as any)?.g}${f.ride ? '+ride' : (f as any).errand ? '+errand' : ''}${f.med ? '+med' : ''}`); else if (f.time > 60) diary.delete(f);
    if (!m.para && !f.ride && !(f as any).errand) { // the fleet steers those
      // pushing the stick and going nowhere
      const push = Math.hypot(f.input.mx, f.input.mz) > 0.5;
      if (push) want += DT;
      if (push && Math.hypot(m.vx, m.vz) < 0.5) {
        jam += DT;
        const run = (jamRun.get(f.id) ?? 0) + DT; jamRun.set(f.id, run);
        if (run > 1 && f.brain) { const k = `${Math.round(m.x)},${Math.round(m.y)},${Math.round(m.z)}`; jams.set(k, (jams.get(k) ?? 0) + DT); if (!jamWhy.has(k)) jamWhy.set(k, why(f)); }
        if (run > worst) { worst = run; worstAt = why(f); }
      } else jamRun.set(f.id, 0);
    }
  }
  if (i % (TICK_HZ * 2) === 0) {
    const ts = [...w.fighters.values()].map((f) => f.time).sort((x, y) => y - x);
    mean.push(avg(ts));
    for (const q of worlds) for (const f of q.fighters.values()) if (f.bot && q.now - f.bornAt > oldest) { oldest = q.now - f.bornAt; oldestAt = `skill ${f2((f.brain as any)?.p.skill ?? 0)}, clock ${f1(f.time / 60)} min, ${f.kills} kills`; }
    kings.push(ts[0]); med.push(ts[ts.length >> 1]); low.push(ts[ts.length - 1]);
    for (const f of w.fighters.values()) {
      const b = f.brain as any, k = f.m.para ? 'air' : b.tgt ? 'fight:' + b.fs : b.g;
      modes[k] = (modes[k] ?? 0) + 1; samples++;
      if (f.guns[0] || f.guns[1]) gunned++;
      const n = f.m.para || !f.bot ? -1 : nav.at(f.m.x, f.m.y, f.m.z), fl = n < 0 ? 0 : nav.flags[n];
      if (n >= 0) ground[fl & F_INDOOR ? 'inside' : fl & F_UPPER ? 'up' : fl & F_PATH ? 'path' : fl & F_STREET ? 'street' : 'other']++;
      if (f.bot && !f.m.para && isQuiet(f.m.x, f.m.z, f.m.y)) quietN++;
    }
  }
}
const deaths = deathsN, min = (ticks / TICK_HZ / 60) * nWorlds;
const top = (o: Record<string, number>, n = 1) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${n === 1 ? v : ((v / n) * 100).toFixed(0) + '%'}`).join(', ');
console.log(`\n${f1(min)} min simulated in ${(wall / 1000).toFixed(1)} s`);
console.log(`deaths ${deaths} = ${f1(deaths / min)}/min, one every ${f1((min * 60) / Math.max(1, deaths))} s (longest quiet ${f1(Math.max(...gaps))} s); by`, top(reasons), `; headshots ${heads}`);
console.log(`life median ${f1(pc(lives, 0.5))} s, p90 ${f1(pc(lives, 0.9))} s; seconds a killer took in the last fight, median ${f1(pc(loot, 0.5))} s`);
console.log(`kill range p10/50/90 ${f1(pc(range, 0.1))}/${f1(pc(range, 0.5))}/${f1(pc(range, 0.9))} m; guns`, top(guns));
console.log(`richest clock min/p10/median/p90/max ${[0, 0.1, 0.5, 0.9, 1].map((q) => f1(pc(kings, q) / 60)).join('/')} min; median clock ${f1(avg(med))} s; bought ${w.stats.bought}`);
console.log(`clock of the living: median ${f1(avg(med))} s, mean ${f1(avg(mean))} s; ${f1(((reasons.time ?? 0) / Math.max(1, deaths)) * 100)}% of deaths by an empty clock with nobody shooting; longest life ${f1(oldest / 60)} min (${oldestAt})`);
if (w.booths?.length) {
  let bad = 0; for (const b of w.booths) if (nav.nearest(b.x - Math.sin(b.yaw) * 1.1, b.y, b.z - Math.cos(b.yaw) * 1.1, 0.8) < 0) bad++;
  console.log(`time booths: ${w.booths.length} (${bad} that a bot cannot stand at); hand on the plate ${booth.on} times (${f2(booth.on / (w.now / 60) / nWorlds)}/min, ${booth.people} by people), ${booth.full} to the end, ${booth.killed} died there; ${aiStats.lurks} ambushes near one`);
}
if (!short) for (const q of rails.slice(0, 10)) console.log('  train:', q);
if (!short) for (const q of empty.slice(0, 14)) console.log('  empty clock:', q);
console.log(`duels of two: ${fought.n} to the end, ${fought.broken} broken off; the one who hit first won ${f1((fought.firstWon / Math.max(1, fought.n)) * 100)}%. At about equal clocks: ${fought.even}, first hit won ${f1((fought.evenFirst / Math.max(1, fought.even)) * 100)}%, first hit to death p25/50/75 ${f1(pc(fought.ttk, 0.25))}/${f1(pc(fought.ttk, 0.5))}/${f1(pc(fought.ttk, 0.75))} s with ${f1(avg(fought.hits))} hits; a hit takes ${f1(pc(fought.perHit, 0.5))} s (median)`);
console.log(`pace ${f2(hubFor(w).heat)} at the end`);
console.log(`accuracy easy/mid/hard ${[0, 1, 2].map((k) => ((hits[k] / Math.max(1, shots[k])) * 100).toFixed(0) + '%').join('/')}, shots ${shots.join('/')}, kills ${skillKills.join('/')}`);
console.log(`has primary ${((gunned / samples) * 100).toFixed(0)}% of the time; doing:`, top(modes, samples));
const sp = [...dist].filter(([id]) => (age.get(id) ?? 0) > 20).map(([id, d]) => d / age.get(id)!);
console.log(`moving ${f2(avg(sp))} m/s on average; jammed ${((jam / want) * 100).toFixed(2)}% of walking time, worst ${f1(worst)} s at ${worstAt}`);
const gs = Object.values(ground).reduce((a, b) => a + b, 0);
console.log(`where bots are: footpath and park walks ${((ground.path / gs) * 100).toFixed(0)}%, carriageway ${((ground.street / gs) * 100).toFixed(0)}%, under a roof ${((ground.inside / gs) * 100).toFixed(0)}%, roofs and stairs ${((ground.up / gs) * 100).toFixed(0)}%, other ground ${((ground.other / gs) * 100).toFixed(0)}%; in quiet places ${quietN}`);
for (const [k, v] of [...jams].sort((a, b) => b[1] - a[1]).slice(0, 6)) if (v > 1) console.log(`  stuck ${f1(v)} s in all: ${jamWhy.get(k)}`);
console.log(`paths: ${aiStats.searches} legs, ${aiStats.routes} routes, ${aiStats.fails} failures, ${aiStats.giveUp} given up, ${aiStats.unstick} unstick moves, ${aiStats.broken} broken numbers, ${(aiStats.expand / ticks).toFixed(0)} nodes/tick; sight rays ${f1(aiStats.rays / ticks)}/tick; frags ${aiStats.frags}, smokes ${aiStats.smokes}`);
const trace = process.argv.find((q) => q.startsWith('--trace='))?.slice(8);
if (trace) writeFileSync(trace, JSON.stringify({ ai: aiMs, all: allMs, key: `${deaths} deaths, ${aiStats.expand} nodes` }));
const cut = TICK_HZ * 10 * nWorlds, warm = aiMs.slice(cut), wa = allMs.slice(cut), busy = (busy0 + calibrate()) / 2;
console.log(`AI ms/tick avg ${avg(warm).toFixed(3)}, p95 ${pc(warm, 0.95).toFixed(3)}, p99 ${pc(warm, 0.99).toFixed(3)}, max ${pc(warm, 1).toFixed(2)}; whole world tick avg ${avg(wa).toFixed(3)}, p95 ${pc(wa, 0.95).toFixed(3)}, p99 ${pc(wa, 0.99).toFixed(3)}, max ${pc(wa, 1).toFixed(2)}, over 8 ms: ${wa.filter((v) => v > 8).length} of ${wa.length} (first tick ${f1(tick0)}); this PC ran at ${(100 / busy).toFixed(0)}% of its quiet speed`);
if (people) {
  const all = walkers.flatMap((q) => q.lives).filter((l) => l.landedAt && l.lastAt - l.landedAt > 3);
  const show = (name: string, ls: Life[]) => {
    if (!ls.length) return;
    const secs = ls.reduce((a, l) => a + l.lastAt - l.landedAt, 0), first: number[] = [], wait: number[] = [];
    for (const l of ls) {
      if (l.firstAt) first.push(l.firstAt - l.landedAt);
      let t = l.landedAt;
      for (const q of l.meets) { if (q - t > 1) wait.push(q - t); t = q; }
      if (l.lastAt - t > 60) wait.push(l.lastAt - t); // a long wait that led to nobody counts too
    }
    const never = ls.filter((l) => !l.firstAt && l.lastAt - l.landedAt > 45).length;
    console.log(`  ${name.padEnd(7)} ${ls.length} lives, ${f1(secs / 60)} min; first contact after ${f1(pc(first, 0.5))} s (p90 ${f1(pc(first, 0.9))}, never ${never}); ${f2(ls.reduce((a, l) => a + l.meets.length, 0) / (secs / 60))} encounters/min; wait for the next p50/p90/max ${f1(pc(wait, 0.5))}/${f1(pc(wait, 0.9))}/${f1(pc(wait, 1))} s; nobody within 80 m ${((ls.reduce((a, l) => a + l.far80, 0) / Math.max(1, ls.reduce((a, l) => a + l.ticks, 0))) * 100).toFixed(1)}% of the time`);
  };
  console.log(`people:`);
  show('all', all);
  for (const r of ROUTES) show(r, all.filter((l) => l.route === r));
  console.log(`  ${landings} bots landed, at p10/p50/p90 ${f1(pc(arrivals, 0.1))}/${f1(pc(arrivals, 0.5))}/${f1(pc(arrivals, 0.9))} m from the nearest person, ${inView} in his view within 90 m, ${behind} behind him within 45 m; ${aiStats.invites} invitations, ${aiStats.moved} moved unseen at a person's arrival, ${aiStats.retired} retired, ${aiStats.rescued} put back on their feet`);
}
