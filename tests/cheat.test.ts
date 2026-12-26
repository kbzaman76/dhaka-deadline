/** What a modified client may try. Every case here worked before it was closed. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { DT, GHOST_SEC, MAX_HUMANS, PARA_START_Y, SPEED_SPRINT, START_TIME } from '../shared/constants';
import { AMMO_CAP, MAGS_FOUND, WEAPONS } from '../shared/items';
import { ColliderWorld } from '../shared/colliders';
import { newMove, stepMove } from '../shared/physics';
import { F, decodeInput, encodeInput, encodeShot } from '../shared/protocol';
import { input, openPair, setup, shootAt, walker } from './kit';

test('running faster than the legs allow is refused, however many packets are sent', () => {
  for (const perTick of [1, 4]) {
    const { w, join, spawn } = setup(), at = openPair(w, 14), p = join('A'), f = spawn(p, at.x, at.z);
    let went = 0, dir = -1;
    for (let t = 0; t < 80; t++) {
      for (let i = 0; i < perTick; i++) {
        if (f.m.z < at.z - 12) dir = 1; else if (f.m.z > at.z - 2) dir = -1;
        const z0 = f.m.z, z = z0 + dir * 1.7;
        input(p.c, at.x, w.map.col.ground(at.x, z, f.m.y + 0.6), z); went += Math.abs(f.m.z - z0);
      }
      w.tick();
    }
    assert.ok(went < SPEED_SPRINT * 4 * 1.2 + 16, `${perTick} per tick: ${went.toFixed(0)} m in 4 s`);
  }
});

test('nobody flies, hovers, or walks on water by raising the swim flag', () => {
  const { w, join, spawn, run } = setup(), at = openPair(w, 12), p = join('A'), f = spawn(p, at.x, at.z), g = f.m.y;
  let top = 0, high = 0;
  for (let t = 0; t < 200; t++) { input(p.c, at.x, f.m.y + 1.9, at.z, F.swim); top = Math.max(top, f.m.y - g); if (f.m.y - g > 0.7) high += DT; w.tick(); }
  assert.ok(top < 2.2, `rose ${top.toFixed(1)} m`);
  assert.ok(high < 6, `in the air ${high.toFixed(1)} of 10 s`);
  // on the sea
  let sx = 0, sz = 0;
  for (let i = 0; i < 9000 && !sx; i++) { const x = Math.sin(i * 1.3) * 190, z = Math.cos(i * 2.1) * 190; if (w.map.col.ground(x, z, 200) < -3 && w.map.col.ground(x - 25, z, 200) < -3) { sx = x; sz = z; } }
  const q = join('B'), b = spawn(q, sx, sz, -1.25); let dry = 0;
  for (let t = 0; t < 100; t++) { input(q.c, b.m.x - 0.3, 0, sz, F.ground); if (!b.m.swim && b.m.y > -0.7) dry += DT; w.tick(); }
  assert.ok(dry < 2.5, `stood on the water for ${dry.toFixed(1)} of 5 s`);
  // hiding on the sea bed
  const r = join('C'), c = spawn(r, sx, sz, -1.25); let under = 0;
  for (let t = 0; t < 200; t++) { input(r.c, sx, Math.max(w.map.terrain.height(sx, sz), c.m.y - 1), sz, F.swim); if (c.m.y < -2.6) under += DT; w.tick(); }
  assert.ok(under < 5, `under water ${under.toFixed(1)} of 10 s`);
  run(0.1);
});

test('nobody sinks into the ground, where bullets cannot reach and the rift still pays', () => {
  const { w, join, spawn } = setup(), at = openPair(w, 12), p = join('A'), f = spawn(p, at.x, at.z), g = f.m.y;
  for (let t = 0; t < 40; t++) { input(p.c, at.x, f.m.y - 0.6, at.z); w.tick(); }
  assert.ok(f.m.y > g - 0.4, `${(g - f.m.y).toFixed(1)} m under the grass`);
});

test('thin walls hold against jumps from one side to the other', () => {
  const { w, join, spawn } = setup(), { col, terrain: T } = w.map, p = join('A');
  let tried = 0, through = 0;
  for (const c of col.list) {
    if (c.t !== 'box' || c.hz > 0.2 || c.hx < 1.2 || c.hy < 1 || c.y - c.hy - T.height(c.x, c.z) > 0.3) continue;
    const nx = Math.sin(c.rot), nz = Math.cos(c.rot), at = (s: number) => { const x = c.x + nx * s * (c.hz + 0.5), z = c.z + nz * s * (c.hz + 0.5); return { x, z, y: col.ground(x, z, c.y - c.hy + 0.6) }; };
    const a = at(1), b = at(-1), free = (q: typeof a) => { const r = { x: q.x, z: q.z }; return !col.resolve(r, q.y, 1.7, 0.35, 0.5); };
    if (!free(a) || !free(b) || Math.abs(a.y - b.y) > 0.4) continue;
    if (++tried > 60) break;
    const f = p.c.ent ?? spawn(p, a.x, a.z, a.y);
    Object.assign(f.m, a, { para: false }); f.lastInput = w.now; w.tick(); w.tick();
    Object.assign(f.m, a); input(p.c, b.x, b.y, b.z);
    if ((f.m.x - c.x) * nx + (f.m.z - c.z) * nz < 0) through++;
  }
  assert.ok(tried > 20, 'found walls');
  assert.equal(through, 0, `${through} of ${tried} walls let him through`);
});

test('the parachute is not a hiding place: it comes down by itself, with or without packets', () => {
  const { w, join, run } = setup();
  const a = join('A'), b = join('B');
  for (const p of [a, b]) p.say({ t: 'spawn', area: 'bazar', name: p.name, skin: 0 });
  const y0 = a.e.m.y, x = a.e.m.x, z = a.e.m.z; let air = 0, silent = 0;
  for (let t = 0; t < 60 / DT; t++) {
    if (a.c.ent) { input(a.c, x, y0, z, F.para); if (a.e.m.para) air += DT; }
    if (b.c.ent) { if (t % 100 === 0) b.say({ t: 'reload' }); if (b.e.m.para) silent += DT; }
    run(DT);
  }
  assert.ok(air < 32, `hung in the sky for ${air.toFixed(0)} s`);
  assert.ok(silent < 32, `hung in the sky without packets for ${silent.toFixed(0)} s`);
  assert.ok(PARA_START_Y > 0);
});

test('an honest player is never corrected, on a good link, a slow phone or a jittery line', () => {
  for (const [seed, o] of [[1, {}], [2, {}], [3, { fps: 14 }], [4, { fps: 30, stall: 1.2 }], [5, { stall: 1.2 }]] as const) {
    const { w, join, run } = setup(seed), p = join('A');
    p.say({ t: 'spawn', area: ['bazar', null][seed % 2], name: 'A', skin: 0 });
    const k = walker(w, p, seed * 77, o);
    for (let t = 0; t < 80 / DT; t++) { if (!p.c.ent) break; p.e.time = 300; k.tick(); run(DT); }
    assert.ok(k.stats.moved > 150, 'walked ' + k.stats.moved.toFixed(0));
    assert.ok(k.stats.fixes === 0, `seed ${seed}: ${k.stats.fixes} corrections in ${k.stats.sent} packets, worst ${k.stats.worst.toFixed(1)} m`);
  }
});

test('a jump under a ceiling ends at the ceiling: nobody is thrown out sideways from under stairs or floors', () => {
  const flat = { height: () => 0, normal: (_x: number, _z: number, o: { x: number; y: number; z: number }) => Object.assign(o, { x: 0, y: 1, z: 0 }) }; let far = 0, at = 0;
  for (let k = 0; k < 400; k++) { // rounding decides whether the head is a hair inside, so many heights
    const col = new ColliderWorld(flat), floor = 0.3 + (k % 20) * 0.173, low = floor + 1.9 + k * 0.0013; col.add({ t: 'box', x: 0, y: floor / 2, z: 0, hx: 9, hy: floor / 2, hz: 9, rot: 0, surf: 'concrete' }); col.add({ t: k % 2 ? 'box' : 'ramp', x: 0, y: low + 0.4, z: 0, hx: 5, hy: 0.4, hz: 4, rot: 0, surf: 'concrete' });
    const me = newMove(0.5, floor, 0.5), mi = { mx: 0, mz: 0, yaw: 0, jump: true, crouch: false, sprint: false, ads: false, speedMul: 1 }; me.grounded = true;
    for (let i = 0; i < 60; i++) { stepMove(me, mi, 1 / 60, col); const d = Math.hypot(me.x - 0.5, me.z - 0.5); if (d > far) { far = d; at = low - floor; } }
  }
  assert.ok(far < 0.01, `thrown ${far.toFixed(1)} m under a ceiling of ${at.toFixed(2)} m`);
});

test('an honest player on the very edge of a ledge is not taken for a flyer when his position is rounded for sending', () => {
  const { w, join, spawn, run } = setup(), p = join('A'), at = openPair(w, 12), col = w.map.col, real = col.ground;
  // a ledge 0.9 m high along x whose reach ends a hair short of the nearest value a packet can carry
  const z = decodeInput(encodeInput({ seq: 0, x: 0, y: 0, z: at.z, yaw: 0, pitch: 0, flags: 0 }))!.z, top = real.call(col, at.x, z, 200) + 0.9;
  col.ground = function (x, qz, max, foot = 0.2) { const g = real.call(this, x, qz, max, foot); return top <= max && qz <= z - 0.204 + foot && g < top ? top : g; };
  try {
    spawn(p, at.x, z, top);
    for (let i = 0; i < 60; i++) { input(p.c, at.x + Math.sin(i / 8), top, z); run(DT); }
    assert.equal(p.of('fix').length, 0);
  } finally { col.ground = real; }
});

test('a shot starts at the shooter, not around the corner', () => {
  const { w, join, spawn, run } = setup(), at = openPair(w, 14), fa = spawn(join('A'), at.x, at.z), fb = spawn(join('B'), at.x + 1.7, at.z - 14);
  run(0.3); const hp = fb.time;
  // straight ahead from 1.7 m to the side of his own body
  fa.conn!.receive(encodeShot({ seq: 1, w: 1, time: w.now, ox: fa.m.x + 1.7, oy: fa.m.y + 1.4, oz: fa.m.z, dx: 0, dy: (fb.m.y + 1 - fa.m.y - 1.4) / 14, dz: -1 }));
  assert.equal(fb.time, hp);
});

test('shot times from the far past or the future reach at most 0.6 s back, also after 50 days of uptime', () => {
  for (const base of [0, 4294967.296 + 100]) {
    const { w, join, spawn, run } = setup(), at = openPair(w, 15), fa = spawn(join('A'), at.x, at.z), fb = spawn(join('B'), at.x, at.z - 15);
    w.now += base; w.rift = null; run(1);
    const aim = (time: number, x: number, z: number) => { const dx = x - fa.m.x, dy = fb.m.y + 1 - (fa.m.y + 1.5), dz = z - fa.m.z, l = Math.hypot(dx, dy, dz); fa.nextShot = 0; fa.conn!.receive(encodeShot({ seq: 1, w: 1, time, ox: fa.m.x, oy: fa.m.y + 1.5, oz: fa.m.z, dx: dx / l, dy: dy / l, dz: dz / l })); };
    const old = { x: fb.m.x, z: fb.m.z };
    fb.m.x += 3; run(0.9); fb.time = 300;
    for (const t of [0, w.now - 5, w.now + 60]) { aim(t, old.x, old.z); assert.equal(fb.time, 300, 'he left that spot 0.9 s ago'); }
    fb.m.x += 3; run(0.3); const t0 = fb.time; aim(w.now - 0.1, fb.m.x, fb.m.z); assert.ok(fb.time < t0 - 20, 'a normal shot lands');
  }
});

test('a dead player cannot come back with the ticket he was given while alive', () => {
  const { w, join, spawn, run } = setup(), p = join('A'), f = spawn(p, 0, 60); w.rift = null;
  f.time = 900; run(5.2);
  const ticket = p.of('ticket').pop()!.k, sid = p.c.sid;
  f.time = 0.01; run(0.2); assert.ok(!p.c.ent, 'dead');
  p.c.close();
  assert.ok(!join('A', { sid, ticket }).c.ent);
});

test('a ticket works once: not twice on one server, not after quitting, not after a newer life', () => {
  const one = setup(1), p = one.join('A'), f = one.spawn(p, 0, 60); one.w.rift = null; f.time = 900; one.run(5.2);
  const ticket = p.of('ticket').pop()!.k, sid = p.c.sid;
  const two = setup(2), q = two.join('A', { sid, ticket });
  assert.ok(q.c.ent, 'first use is the hand-over');
  q.say({ t: 'quit' }); q.c.close(); two.run(1);
  assert.ok(!two.join('A', { sid, ticket }).c.ent, 'second use');
  // home server, after leaving on purpose
  p.say({ t: 'quit' }); p.c.close(); one.run(1);
  assert.ok(!one.join('A', { sid, ticket }).c.ent, 'after quit');
});

test('an old ticket buys no time: the clock ran while it was in the pocket', () => {
  const one = setup(1), p = one.join('A'), f = one.spawn(p, 0, 60); one.w.rift = null; f.time = 100; one.run(5.2);
  const t = p.of('ticket').pop()!.k, left = f.time;
  const two = setup(2); two.clock.ms = one.clock.ms + 30000;
  const q = two.join('A', { sid: p.c.sid, ticket: t });
  assert.ok(q.e.time <= left - 29, `${left.toFixed(0)} -> ${q.e.time.toFixed(0)}`);
});

test('session ids cannot be predicted from Math.random', () => {
  const { join } = setup(), real = Math.random;
  Math.random = () => 0.25;
  try { assert.notEqual(join('A').c.sid, join('B').c.sid); } finally { Math.random = real; }
});

test('spawn and quit in a loop never takes over somebody else\'s body', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { w, join, spawn, run } = setup(seed), victim = spawn(join('Victim'), 0, 60), p = join('X'), before = [...w.fighters.values()];
    for (let i = 0; i < 300; i++) { p.say({ t: 'spawn', area: null, name: 'X', skin: 0 }); p.say({ t: 'quit' }); if (i % 4 === 3) run(DT); }
    assert.ok(w.fighters.get(victim.id) === victim);
    for (const f of before) assert.ok(!f.alive || w.fighters.get(f.id) === f, f.name + ' was overwritten');
  }
});

test('opening and closing sockets quickly cannot fill the island with bodies', () => {
  const { w, join, spawn, run } = setup(), victim = spawn(join('Victim'), 0, 60);
  for (let i = 0; i < 400; i++) { const p = join('X' + i); p.say({ t: 'spawn', area: null, name: 'X', skin: 0 }); p.c.close(); if (i % 10 === 9) run(DT); }
  assert.ok(w.humans <= MAX_HUMANS, w.humans + ' humans');
  assert.ok(w.fighters.get(victim.id) === victim);
  assert.ok(w.fighters.size < 100);
});

test('a name or number made of an object cannot stop the match', () => {
  const { join, spawn, run } = setup(), p = join('A'), f = spawn(p, 0, 60), evil = { toString: 1, valueOf: 1 };
  f.time = 0.01; run(0.2);
  assert.doesNotThrow(() => {
    p.say({ t: 'spawn', area: evil, name: evil, skin: evil }); // waits in the queue and runs inside a tick
    run(4);
  });
  assert.doesNotThrow(() => { for (const m of [{ t: 'buy', id: evil }, { t: 'pick', id: evil }, { t: 'open', id: evil }, { t: 'ping', c: evil }, { t: 'equip', s: evil }]) p.say(m); });
});

test('names: short, visible, no control or direction characters; Bangla joiners survive', () => {
  const { w, join } = setup();
  const name = (n: unknown) => { const p = join('x'); p.say({ t: 'spawn', area: null, name: n, skin: 0 }); const s = p.e.name; p.say({ t: 'quit' }); return s; };
  for (const bad of ['', '   ', '\u3164\u3164', '\u200b\u200d', '\u2800', '\ufeff', '\u061c', '\u0301\u0301', null, 7, [], {}]) assert.equal(name(bad), 'Player', JSON.stringify(bad));
  assert.equal(name('ab\u202ecd\u0000\u0085\u2066<b>'), 'abcdb');
  assert.ok([...name('x' + '\u0301'.repeat(15))].length <= 4, 'stacked accents');
  assert.doesNotThrow(() => encodeURIComponent(name('😀'.repeat(20))), 'no half characters');
  assert.equal(name('র‍্যাম্বো'), 'র‍্যাম্বো');
  assert.equal(name('নীল আকাশ'), 'নীল আকাশ');
  assert.ok([...name('W'.repeat(900))].length <= 16);
  assert.ok(w.fighters.size > 0);
});

test('no crate from the sky or the roof, no shop or pick-up under the parachute', () => {
  const { w, join, spawn } = setup(), p = join('A'), f = spawn(p, 0, 60);
  w.drops.set(9001, { id: 9001, x: f.m.x, y: f.m.y, z: f.m.z, t0: 0, landed: true, opened: false });
  const y = f.m.y;
  f.m.para = true; f.m.y = y + 40; assert.equal(w.openDrop(f, 9001), false, 'parachute');
  f.m.para = false; f.m.y = y + 9; assert.equal(w.openDrop(f, 9001), false, 'nine metres up');
  f.m.para = true; f.time = 999; assert.equal(w.buy(f, 'med'), false);
  f.m.para = false; f.m.y = y; assert.equal(w.openDrop(f, 9001), true);
});

test('swapping two guns on the ground does not print ammunition', () => {
  const { w, join, spawn } = setup(), p = join('A'), f = spawn(p, 0, 60);
  f.guns = [{ w: 4, mag: 30 }, { w: 2, mag: 32 }, { w: 1, mag: 15 }]; f.active = 0; f.ammo = { light: 0, heavy: 0, shell: 0, sniper: 0 };
  const it = { id: 777001, kind: 'w7' as const, x: f.m.x, y: f.m.y, z: f.m.z, amount: 75 }; w.items.set(it.id, it);
  let id = it.id;
  for (let i = 0; i < 12; i++) { assert.ok(w.pick(f, id)); id = [...w.items.values()].filter((q) => /^w\d$/.test(q.kind) && Math.hypot(q.x - f.m.x, q.z - f.m.z) < 1).pop()!.id; }
  assert.ok(f.ammo.heavy <= WEAPONS[7].mag * MAGS_FOUND, `${f.ammo.heavy} of ${AMMO_CAP.heavy}`);
});

test('taking a gun does not shorten the wait after a sniper shot', () => {
  const { w, join, spawn, run } = setup(), at = openPair(w, 20), fa = spawn(join('A'), at.x, at.z), fb = spawn(join('B'), at.x, at.z - 20);
  fa.guns = [{ w: 6, mag: 5 }, { w: 2, mag: 32 }, null]; fa.active = 0; run(0.5); shootAt(w, fa, fb);
  const next = fa.nextShot; fa.time = 900;
  assert.ok(w.buy(fa, 'w4') && fa.nextShot >= next);
});

test('one client cannot make everybody else download his gun swapping', () => {
  const { w, join, spawn, run } = setup(), p = join('A'), q = join('B'), f = spawn(p, 0, 60);
  f.guns = [{ w: 4, mag: 30 }, { w: 2, mag: 32 }, null]; f.active = 0;
  w.items.set(777001, { id: 777001, kind: 'w7', x: f.m.x, y: f.m.y, z: f.m.z, amount: 75 });
  const n0 = q.msgs.length;
  for (let t = 0; t < 40; t++) { for (let i = 0; i < 6; i++) for (const it of w.items.values()) if (/^w\d$/.test(it.kind) && Math.hypot(it.x - f.m.x, it.z - f.m.z) < 1) { p.say({ t: 'pick', id: it.id }); break; } run(DT); }
  // only what he causes: a new city also lays out its last hundred things in these seconds
  const his = q.msgs.slice(n0).filter((m) => (m.t === 'item-' && m.by === f.id) || (m.t === 'item+' && m.i.some((i) => Math.hypot(i[2] - f.m.x, i[4] - f.m.z) < 3))).length;
  assert.ok(his > 10 && his < 60, `${his} messages in 2 s`);
  assert.ok(START_TIME && GHOST_SEC);
});
