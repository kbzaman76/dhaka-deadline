/** Dying, leaving, coming back, and a world whose host was asleep. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { DT, GHOST_SEC, RADIUS, STAND_H, TARGET_POP } from '../shared/constants';
import { F } from '../shared/protocol';
import { mulberry32 } from '../shared/math';
import { newMove, stepMove } from '../shared/physics';
import { empty, input, openPair, setup, shootAt } from './kit';

test('two people shooting each other in the same tick: the first shot wins and no time is made or lost', () => {
  const { w, join, spawn, run } = setup(), at = openPair(w, 12), a = join('A'), b = join('B'), fa = spawn(a, at.x, at.z), fb = spawn(b, at.x, at.z - 12);
  w.rift = null; run(0.2); fa.time = 180; fb.time = 600;
  empty(w, fa, fb);
  b.c.receive(new Uint8Array(20)); // his trigger was pulled too, but he has no body any more
  assert.equal(fb.alive, false); assert.equal(fa.alive, true); assert.equal(Math.round(fa.time), 780);
});

test('one grenade kills thrower and target: the target\'s time is never duplicated', () => {
  const { w, join, spawn, run } = setup(), at = openPair(w, 12), fa = spawn(join('A'), at.x, at.z), fb = spawn(join('B'), at.x + 1, at.z);
  w.rift = null; fa.time = 30; fb.time = 60; fa.frag = 1; for (const i of [...w.items.values()]) if (i.kind === 'time') w.items.delete(i.id);
  w.throwNade(fa, 'frag', 0, 1, 0); run(3);
  assert.ok(!fa.alive && !fb.alive);
  const spilled = [...w.items.values()].filter((i) => i.kind === 'time' && Math.hypot(i.x - at.x, i.z - at.z) < 4).reduce((s, i) => s + i.amount, 0);
  assert.ok(spilled > 78 && spilled <= 90, String(spilled)); // minus the seconds the fuse burned
});

test('a grenade still kills after its thrower died; the time falls on the ground', () => {
  const { w, join, spawn, run } = setup(), at = openPair(w, 12), fa = spawn(join('A'), at.x, at.z - 12), b = join('B'), fb = spawn(b, at.x, at.z);
  w.rift = null; fb.time = 100; fa.frag = 1; fa.m.x = at.x; fa.m.z = at.z; w.throwNade(fa, 'frag', 0, 1, 0); fa.m.z = at.z - 12;
  fa.time = 0.01; run(3);
  assert.equal(fb.alive, false);
  const k = b.of('kill').find((m) => m.v === fb.id)!; assert.equal(k.k, 0); assert.equal(k.s, 0);
  assert.ok([...w.items.values()].some((i) => i.kind === 'time' && i.amount > 90 && Math.hypot(i.x - at.x, i.z - at.z) < 2));
});

test('no damage under the parachute or in the first seconds after landing; shooting ends the protection', () => {
  const { w, join, spawn, run } = setup(), at = openPair(w, 12), fa = spawn(join('A'), at.x, at.z), fb = spawn(join('B'), at.x, at.z - 12);
  run(0.2); fb.protectUntil = w.now + 3; const full = fb.time; shootAt(w, fa, fb); assert.equal(fb.time, full);
  fb.nextShot = 0; shootAt(w, fb, fa); assert.ok(fb.protectUntil <= w.now);
  fa.nextShot = 0; shootAt(w, fa, fb); assert.ok(fb.time < full);
});

test('closing the tab in a fight does not save anyone; leaving in peace is immediate', () => {
  const { w, join, spawn, run } = setup(), at = openPair(w, 12), a = join('A'), b = join('B'), fa = spawn(a, at.x, at.z), fb = spawn(b, at.x, at.z - 12);
  w.rift = null; run(0.2); fa.time = 100; fb.time = 500; shootAt(w, fa, fb); assert.ok(fb.time < 500);
  b.say({ t: 'quit' }); b.c.close(); run(1);
  assert.ok(w.fighters.has(fb.id), 'the body stays');
  assert.ok(!join('B', { sid: b.c.sid }).c.ent, 'and he has given it up');
  empty(w, fa, fb);
  assert.ok(fa.time > 590, 'the time goes to the one who won it');
  const c = join('C'), fc = spawn(c, 0, 60); run(0.1); c.say({ t: 'quit' }); assert.ok(!w.fighters.has(fc.id));
});

test('away for 20 s: life goes on from where it stopped, minus the time that passed; away for too long: it is gone', () => {
  for (const [away, back] of [[5, true], [20, true], [50, true], [70, false]] as const) {
    const { w, join, spawn, run } = setup(), p = join('A'), f = spawn(p, 0, 60), sid = p.c.sid;
    w.rift = null; w.buy(f, 'w4'); f.time = 400; run(1); p.c.close(); run(away);
    const q = join('A', { sid }); run(DT);
    assert.equal(!!q.c.ent, back, away + ' s');
    if (back) { assert.ok(Math.abs(q.e.time - (399 - away)) < 1.5, `${away} s: ${q.e.time.toFixed(1)}`); assert.equal(q.e.guns[0]!.w, 4); assert.equal(q.of('welcome')[0].resumed, true); assert.ok(Math.hypot(q.e.m.x, q.e.m.z - 60) < 0.1); }
    else assert.equal(q.of('welcome')[0].resumed, false);
  }
});

test('killed while away: coming back does not undo it', () => {
  const { w, join, spawn, run } = setup(), p = join('A'), f = spawn(p, 0, 60); w.rift = null; f.time = 3; p.c.close(); run(20);
  assert.ok(!join('A', { sid: p.c.sid }).c.ent);
});

test('the host was frozen with people connected: nobody loses his body or his time', () => {
  for (const s of [5, 20, 400]) {
    const { w, join, spawn, run } = setup(), p = join('A'), f = spawn(p, 0, 60);
    w.rift = null; f.time = 200; run(0.1); const t = f.time, bots = w.fighters.size;
    w.skip(s); run(0.1);
    assert.ok(p.c.ent === f, s + ' s: body'); assert.ok(w.fighters.has(f.id));
    assert.ok(Math.abs(f.time - t) < 0.3, 'time'); assert.ok(p.snap!.time > 190); assert.equal(p.closed, 0); assert.equal(w.fighters.size, bots);
  }
});

test('a short sleep keeps airdrops and the rift in place, a long one moves the world on', () => {
  const { w, run } = setup(); run(1);
  w.drops.set(9001, { id: 9001, x: 0, y: 5, z: 0, t0: w.now, landed: true, opened: false });
  const rift = w.rift, now = w.now;
  w.skip(2); assert.ok(w.drops.has(9001)); assert.ok(w.rift === rift); assert.ok(Math.abs(w.now - now - 2) < 0.1);
  w.skip(900); assert.ok(w.now - now > 890); assert.ok(!w.drops.has(9001)); assert.equal(w.fighters.size, TARGET_POP); assert.ok(w.rift!.closesAt > w.now);
});

test('sockets that never play are hung up on, and a forgotten death screen too', () => {
  const { w, join, spawn, run } = setup();
  let mute = 0; w.connect(() => {}, () => { mute++; });
  const p = join('A'), f = spawn(p, 0, 60); w.rift = null; f.time = 0.05; run(1); assert.ok(!p.c.ent);
  for (let i = 0; i < 90; i++) { p.say({ t: 'ping', c: i }); run(2); }
  assert.ok(mute > 0, 'no hello'); assert.ok(p.closed > 0, 'death screen'); assert.ok(p.of('idle').length > 0);
});

test('people in, bots out, people gone, bots back', () => { for (const n of [20, TARGET_POP + 5]) {
  const { w, join, spawn, run } = setup();
  const ps = Array.from({ length: n }, (_, i) => { const p = join('P' + i); spawn(p, i * 2 - 20, 60).protectUntil = 1e9; return p; }); // fresh bots shoot
  for (const f of [...w.fighters.values()]) if (f.bot) f.time = 0.05; // the quickest way to a turnover
  run(60);
  assert.equal([...w.fighters.values()].filter((f) => f.bot).length, Math.max(0, TARGET_POP - n), `${n} people`);
  for (const p of ps) { p.say({ t: 'quit' }); p.c.close(); }
  run(90);
  assert.ok(w.fighters.size >= TARGET_POP - 3 && w.fighters.size <= TARGET_POP, `${w.fighters.size} after they left`); assert.equal(w.humans, 0); // a dead bot takes a few seconds to come back
} });

test('a planned hand-over on the death screen keeps the place in the queue', () => {
  const { join, spawn, run } = setup(), p = join('A'), f = spawn(p, 0, 60); f.time = 0.01; run(0.2);
  p.say({ t: 'spawn', area: null, name: 'A', skin: 0 });
  const q = join('A', { sid: p.c.sid }); run(4);
  assert.ok(q.c.ent?.alive); assert.ok(!p.c.ent);
});

test('jumping up a hillside does not sink the feet into the ground', (t) => {
  const { w } = setup(), { col, terrain: T } = w.map; if (w.map.city) return t.skip('Dhaka is flat'); let worst = 0, n = 0;
  for (let i = 0; i < 4000 && n < 60; i++) {
    const x = Math.sin(i * 1.9) * 150, z = Math.cos(i * 2.7) * 150, h = T.height(x, z);
    if (h < 2 || col.ground(x, z, 200) - h > 0.05) continue;
    const gx = T.height(x + 1, z) - h, gz = T.height(x, z + 1) - h, s = Math.hypot(gx, gz);
    if (s < 0.45 || s > 1.1) continue;
    n++;
    const m = newMove(x, h, z), mi = { mx: 0, mz: 1, yaw: Math.atan2(-gx, -gz), jump: false, crouch: false, sprint: true, ads: false, speedMul: 1 }; m.grounded = true;
    for (let k = 0; k < 90; k++) { mi.jump = k === 20; stepMove(m, mi, 1 / 60, col); worst = Math.max(worst, T.height(m.x, m.z) - m.y); }
  }
  assert.ok(n > 10); assert.ok(worst < 0.05, `${worst.toFixed(2)} m under the grass`);
});

test('walking never throws a body sideways, whatever it stands on or bumps into', () => {
  const { w } = setup(), { col } = w.map, r = mulberry32(5); let steps = 0, thrown = 0;
  for (let q = 0; q < 900; q++) {
    const c = col.list[Math.floor(r() * col.list.length)];
    if (c.hy > 8) continue;
    const m = newMove(c.x + (r() - 0.5) * 6, 0, c.z + (r() - 0.5) * 6), mi = { mx: 0, mz: 1, yaw: r() * 6.28, jump: false, crouch: false, sprint: true, ads: false, speedMul: 1 };
    m.y = col.ground(m.x, m.z, c.y + c.hy + 0.3); m.grounded = true;
    if (col.resolve({ x: m.x, z: m.z }, m.y, STAND_H, RADIUS, 0.45) || col.ceiling(m.x, m.z, m.y + 0.5, RADIUS) < m.y + STAND_H + 0.02) continue; // nobody can stand here to begin with
    for (let k = 0; k < 400; k++) {
      if (r() < 0.02) mi.yaw += (r() - 0.5) * 3;
      mi.jump = r() < 0.01;
      const x = m.x, z = m.z; stepMove(m, mi, 1 / 60, col);
      if (k > 5) { steps++; if (Math.hypot(m.x - x, m.z - z) > 0.6) thrown++; }
    }
  }
  assert.ok(steps > 1e5); assert.equal(thrown, 0, `${thrown} in ${steps} steps`);
});

test('a body nobody drives falls down instead of floating', () => {
  const { w, join, spawn, run } = setup(), p = join('A'), f = spawn(p, 0, 60), g = f.m.y;
  f.m.y = g + 1; f.m.grounded = false; p.c.close(); run(3);
  assert.ok(Math.abs(f.m.y - g) < 0.05, `${(f.m.y - g).toFixed(2)} m up`);
  const q = join('B'), b = spawn(q, 4, 60); input(q.c, b.m.x, b.m.y, b.m.z, F.ground); run(1); assert.ok(b.m.grounded); assert.ok(DT && GHOST_SEC);
});
