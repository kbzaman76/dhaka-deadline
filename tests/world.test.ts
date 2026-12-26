import { openPair } from './kit';
import assert from 'node:assert/strict';
import test from 'node:test';
import { DT, HEADSHOT_BONUS, START_TIME, TARGET_POP, drainRate, GHOST_SEC, PROTOCOL, RIFT_PAY } from '../shared/constants';
import { SHOP, WEAPONS } from '../shared/items';
import { World } from '../server/world';
import { decodeSnap, encodeShot, type S2C } from '../shared/protocol';

/** A world plus a scripted human standing on open ground, bots frozen so they cannot interfere. */
function setup(seed = 5) {
  const w = new World({ seed, sign: (b) => 'sig' + b.length + b.slice(0, 6), wall: () => 1e12 });
  for (const f of w.fighters.values()) f.brain = { update() { f.input.mx = f.input.mz = 0; f.input.jump = false; } };
  const join = (name: string, o: Partial<{ sid: string; ticket: string }> = {}) => {
    const msgs: S2C[] = []; let snap: ReturnType<typeof decodeSnap> | null = null;
    const c = w.connect((d) => { if (typeof d === 'string') msgs.push(...JSON.parse(d)); else snap = decodeSnap(d); });
    c.receive(JSON.stringify({ t: 'hello', v: PROTOCOL, ...o }));
    return { c, msgs, get snap() { return snap; }, get e() { return c.ent!; }, name };
  };
  const spawn = (p: ReturnType<typeof join>, x: number, z: number) => {
    p.c.receive(JSON.stringify({ t: 'spawn', area: null, name: p.name, skin: 1 }));
    const f = p.e, y = w.map.col.ground(x, z, 200);
    f.m.para = false; f.m.grounded = true; f.m.x = x; f.m.y = y; f.m.z = z; f.hx.fill(x); f.hy.fill(y); f.hz.fill(z);
    f.protectUntil = 0;
    return f;
  };
  const run = (s: number) => { for (let i = 0; i < Math.round(s / DT); i++) w.tick(); };
  return { w, join, spawn, run };
}
/** Two open spots with a clear line between them. */
const shootAt = (w: World, f: any, v: any, head = false) => {
  const oy = f.m.y + 1.5, ty = v.m.y + (head ? 1.61 : 1.0), dx = v.m.x - f.m.x, dy = ty - oy, dz = v.m.z - f.m.z, l = Math.hypot(dx, dy, dz);
  f.conn.receive(encodeShot({ seq: w.tickN & 0xffff, w: f.guns[f.active].w, time: w.now, ox: f.m.x, oy, oz: f.m.z, dx: dx / l, dy: dy / l, dz: dz / l }));
};

/** Shoots until his clock is empty. */
const empty = (w: World, f: any, v: any) => { for (let i = 0; i < 90 && v.alive; i++) { f.nextShot = 0; f.guns[f.active].mag = 9; f.ads = true; shootAt(w, f, v); } };

test('island is full before anyone joins, and bots make room for people', () => {
  const { w, join, spawn } = setup();
  assert.equal(w.fighters.size, TARGET_POP);
  const p = join('A'); spawn(p, 0, 60);
  w.tick();
  assert.ok(w.fighters.size >= TARGET_POP - 1 && w.fighters.size <= TARGET_POP + 1);
});

test('the clock starts at 5:00, waits for the parachute, then runs one second per second', () => {
  const { w, join, run } = setup();
  const p = join('A');
  p.c.receive(JSON.stringify({ t: 'spawn', area: 'bazar', name: 'A', skin: 0 }));
  run(2);
  assert.equal(p.e.time, START_TIME, 'clock is frozen in the air');
  p.e.m.para = false; p.e.m.y = w.map.col.ground(p.e.m.x, p.e.m.z, 200); w.rift = null;
  run(10);
  assert.ok(Math.abs(p.e.time - (START_TIME - 10)) < 0.2, String(p.e.time));
});

test('killing someone moves all of their time to the killer (3 min + 10 min = 13 min)', () => {
  const { w, join, spawn, run } = setup();
  const at = openPair(w, 12), a = join('A'), b = join('B'), fa = spawn(a, at.x, at.z), fb = spawn(b, at.x, at.z - 12);
  fa.time = 180; fb.time = 600;
  empty(w, fa, fb);
  assert.equal(fb.alive, false);
  assert.equal(Math.round(fa.time), 780);
  assert.equal(fa.kills, 1);
  run(0.1);
  const kill = b.msgs.find((m) => m.t === 'kill') as any, dead = b.msgs.find((m) => m.t === 'dead') as any;
  assert.equal(kill.s, 600); assert.equal(dead.lost, 600); assert.equal(dead.killer, 'A');
});

test('a headshot kill pays the bonus and a helmet softens head damage', () => {
  const { w, join, spawn } = setup();
  const at = openPair(w, 12), a = join('A'), b = join('B'), fa = spawn(a, at.x, at.z), fb = spawn(b, at.x, at.z - 12);
  fa.time = 100; fb.time = 80; fa.ads = true; w.tick();
  const before = fa.time, loot = fb.time;
  shootAt(w, fa, fb, true);
  assert.equal(fb.alive, false);
  assert.ok(Math.abs(fa.time - (before + loot + HEADSHOT_BONUS)) < 0.01);
});

test('running out of time kills; nobody is paid', () => {
  const { w, join, spawn, run } = setup();
  const p = join('A'), f = spawn(p, 0, 60); w.rift = null; f.time = 1;
  run(1.3);
  assert.equal(f.alive, false);
  assert.equal((p.msgs.find((m) => m.t === 'dead') as any).r, 'time');
});

test('time buys things, never the last 15 seconds', () => {
  const { w, join, spawn } = setup();
  const p = join('A'), f = spawn(p, 0, 60);
  for (const s of SHOP) {
    f.time = 1000; f.vest = 0; f.armor = 0; f.helmet = false; f.med = f.frag = f.smoke = f.adren = 0; f.guns[0] = f.guns[1] = null; f.ammo = { light: 0, heavy: 0, shell: 0, sniper: 0 };
    assert.equal(w.buy(f, s.id), true, s.id); assert.equal(f.time, 1000 - s.cost, s.id);
  }
  f.time = 100;
  f.guns = [null, null, f.guns[2]];
  assert.equal(w.buy(f, 'w4'), false); assert.equal(f.time, 100);
  f.time = 105; assert.equal(w.buy(f, 'w4'), true); assert.equal(f.time, 15);
  f.helmet = true; f.time = 500; assert.equal(w.buy(f, 'helmet'), false, 'no paying twice'); assert.equal(f.time, 500);
});

test('hoarded time drains faster; the rift pays', () => {
  assert.deepEqual([100, 700, 1000, 1300, 2000].map(drainRate), [1, 1.5, 2, 3, 4]);
  const { w, join, spawn, run } = setup();
  const f = spawn(join('A'), 0, 60);
  w.rift = { x: f.m.x, y: f.m.y, z: f.m.z, opensAt: 0, closesAt: 1e9 }; f.time = 100;
  run(5);
  assert.ok(Math.abs(f.time - (100 + 5 * (RIFT_PAY - 1))) < 0.3, String(f.time));
});

test('fire rate and ammo are enforced by the server', () => {
  const { w, join, spawn, run } = setup();
  const at = openPair(w, 20), fa = spawn(join('A'), at.x, at.z), fb = spawn(join('B'), at.x, at.z - 20);
  w.buy(fa, 'w4'); run(0.5); w.rift = null; fb.time = 1e7;
  const s0 = w.stats.shots;
  for (let t = 0; t < 20; t++) { for (let i = 0; i < 6; i++) shootAt(w, fa, fb); w.tick(); }
  const fired = w.stats.shots - s0;
  assert.ok(fired >= 9 && fired <= 13, `~10 per second, got ${fired}`);
  assert.equal(fa.guns[0]!.mag, WEAPONS[4].mag - fired);
});

test('walls stop bullets and lag compensation hits where the shooter saw the target', () => {
  const { w, join, spawn, run } = setup();
  const at = openPair(w, 15), fa = spawn(join('A'), at.x, at.z), fb = spawn(join('B'), at.x, at.z - 15);
  run(0.5);
  const old = { ...fb.m }, t = w.now;
  for (let i = 0; i < 4; i++) { fb.m.x += 1; w.tick(); }
  const dx = old.x - fa.m.x, dy = old.y + 1 - (fa.m.y + 1.5), dz = old.z - fa.m.z, l = Math.hypot(dx, dy, dz), hp = fb.time;
  fa.conn!.receive(encodeShot({ seq: 1, w: 1, time: t, ox: fa.m.x, oy: fa.m.y + 1.5, oz: fa.m.z, dx: dx / l, dy: dy / l, dz: dz / l }));
  assert.ok(fb.time < hp - 20, 'rewound hit');
  run(0.5); const hp2 = fb.time;
  fa.conn!.receive(encodeShot({ seq: 2, w: 1, time: w.now, ox: fa.m.x, oy: fa.m.y + 1.5, oz: fa.m.z, dx: dx / l, dy: dy / l, dz: dz / l }));
  assert.equal(fb.time, hp2, 'now he has moved away');
});

test('grenades hurt, and a self-kill spills the time on the ground', () => {
  const { w, join, spawn, run } = setup();
  const p = join('A'), at = openPair(w, 12), f = spawn(p, at.x, at.z);
  f.frag = 1; f.time = 200; w.rift = null;
  assert.ok(w.throwNade(f, 'frag', 0, 1, 0));
  run(3);
  assert.equal(f.alive, false);
  const spill = [...w.items.values()].find((i) => i.kind === 'time' && Math.hypot(i.x - at.x, i.z - at.z) < 2);
  assert.ok(spill && spill.amount > 190);
});

test('a dropped connection keeps the body, the same session takes it back, and it goes after the grace period', () => {
  const { w, join, spawn, run } = setup();
  const p = join('A'), f = spawn(p, 0, 60), sid = p.c.sid;
  p.c.close(); run(3); assert.ok(w.fighters.has(f.id));
  const q = join('A', { sid }); assert.equal(q.c.ent, f); run(0.1);
  assert.equal((q.msgs.find((m) => m.t === 'welcome') as any).resumed, true);
  q.c.close(); run(GHOST_SEC + 1); assert.ok(!w.fighters.has(f.id));
});

test('a signed ticket carries a player to another server; a forged one does not', () => {
  const one = setup(1), p = one.join('Rafi'), f = one.spawn(p, 0, 60);
  f.time = 777; f.kills = 4; one.w.buy(f, 'w4'); one.run(5.2);
  const tk = (p.msgs.filter((m) => m.t === 'ticket').pop() as any).k as string;
  const two = setup(2), q = two.join('x', { sid: p.c.sid, ticket: tk });
  assert.equal(q.e.name, 'Rafi'); assert.equal(q.e.kills, 4); assert.ok(q.e.time > 670 && q.e.time < 690); assert.equal(q.e.guns[0]!.w, 4);
  const three = setup(3), r = three.join('x', { sid: p.c.sid, ticket: tk.replace('"t":', '"t":9') });
  assert.equal(r.c.ent, null);
  assert.equal(three.join('x', { sid: 'zzzzzzzzzzzzzzzz', ticket: tk }).c.ent, null, 'someone else cannot use it');
});

test('garbage from a client never throws', () => {
  const { w, join, spawn, run } = setup();
  const p = join('A'); spawn(p, 0, 60);
  for (const m of ['', '{', 'null', '[]', '5', '{"t":"buy"}', '{"t":"nade","k":"frag","v":["a",1,null]}', '{"t":"equip","s":9}', '{"t":"pick","id":{}}', '{"t":"spawn","name":{},"skin":"x"}', '{"t":"__proto__"}']) p.c.receive(m);
  for (let n = 0; n < 40; n++) p.c.receive(Uint8Array.from({ length: n }, (_, i) => (i ? (n * 37 + i * 91) & 255 : (n % 3) + 1)));
  run(0.5);
  for (const f of w.fighters.values()) assert.ok(Number.isFinite(f.m.x + f.m.y + f.m.z + f.time));
});

test('a bot that fires inside its tick hits a moving human who joined after it', () => {
  const { w, join, spawn, run } = setup();
  const at = openPair(w, 14), T = w.map.terrain, f = spawn(join('A'), at.x, at.z - 14);
  const bot = [...w.fighters.values()].find((q) => q.bot && !q.ride)!; // after the join: joining may retire a bot; and one on foot, a seat would take him back
  Object.assign(bot.m, { x: at.x, z: at.z, y: T.height(at.x, at.z), para: false }); bot.guns[0] = { w: 6, mag: 5 }; bot.active = 0; bot.ads = true; bot.nextShot = 0;
  run(1.2); f.time = 300; f.vest = 0; f.armor = 0;
  // he strafes between ticks, to whichever side is open; anything older than one tick would miss
  const step = [1.6, -1.6].find((q) => w.map.col.clear(at.x, bot.m.y + 1.46, at.z, f.m.x + q, f.m.y + 1, f.m.z));
  assert.ok(step, 'test spot has an open side');
  f.m.x += step;
  bot.nextShot = 0; bot.reloadEnd = 0; bot.ads = true;
  bot.brain = { update() { const dx = f.m.x - bot.m.x, dy = f.m.y + 1 - (bot.m.y + 1.46), dz = f.m.z - bot.m.z, l = Math.hypot(dx, dy, dz); w.fire(bot, dx / l, dy / l, dz / l); } };
  w.tick();
  assert.ok(f.time < 290, 'hit');
});

test('asking to drop again before the wait is over is remembered, not lost', () => {
  const { join, spawn, run } = setup();
  const p = join('A'), f = spawn(p, 0, 60);
  f.time = 0.1; run(0.5);
  assert.equal(p.c.ent, null, 'dead');
  p.c.receive('{"t":"spawn","name":"A","skin":0,"area":null}');
  run(1);
  assert.equal(p.c.ent, null, 'still waiting');
  run(3);
  const again = p.c.ent as typeof f | null;
  assert.ok(again?.alive && again.time > START_TIME - 5, 'dropped in by itself');
});

test('a planned hand-over never hangs up on the old socket before the new one is welcomed', () => {
  const { w, join, spawn, run } = setup();
  const a = join('A'), f = spawn(a, 0, 60);
  let closed = 0;
  Object.defineProperty(a.c, 'closeFn', { value: () => { closed++; a.c.close(); } });
  const b = join('A', { sid: a.c.sid });
  assert.equal(b.c.ent, f, 'same body');
  run(1); assert.equal(closed, 0, 'old socket still open');
  run(4); assert.equal(closed, 1, 'and closed later');
  assert.ok(w.fighters.has(f.id) && f.conn === b.c, 'closing it does not take the body away');
});
