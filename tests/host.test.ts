/** Several matches in one process: who goes where, when a match opens and closes, and that they share what they can. */
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test, { after } from 'node:test';
import { DT, GHOST_SEC, MAX_HUMANS, PROTOCOL } from '../shared/constants';
import type { S2C } from '../shared/protocol';
import { Host } from '../server/host';
import type { World } from '../server/world';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const sign = (b: string) => createHmac('sha256', 'k').update(b).digest('base64url');
const open: (() => void)[] = [];
after(() => { open.forEach((f) => f()); setTimeout(() => process.exit(), 200).unref(); });
function make(max?: number) {
  const time = { ahead: 0 }, h = new Host({ sign, max, clock: () => performance.now() + time.ahead });
  const join = (hello: { sid?: string; ticket?: string } = {}, spawn = true) => {
    const p = { seat: null as unknown as ReturnType<Host['join']>, msgs: [] as S2C[], shut: 0, full: false, get w() { return p.seat.conn!.w; }, get hi() { return p.of('welcome')[0]; }, get ticket() { return p.of('ticket').at(-1)!.k; }, of: <K extends S2C['t']>(t: K) => p.msgs.filter((m) => m.t === t) as Extract<S2C, { t: K }>[], leave: () => p.seat.close() };
    p.seat = h.join((d) => { if (typeof d === 'string') p.msgs.push(...JSON.parse(d)); }, (full) => { p.shut++; p.full = !!full; p.seat.close(); });
    p.seat.receive(JSON.stringify({ t: 'hello', v: PROTOCOL, ...hello }));
    if (spawn) p.seat.receive('{"t":"spawn","area":null,"name":"N","skin":0}');
    open.push(p.leave);
    return p;
  };
  return { h, join, time };
}
/** Play on by hand. The bots hold still: this is about places, not about who shoots whom. */
const run = (w: World, s: number) => { for (let i = 0; i < Math.round(s / DT); i++) { for (const f of w.fighters.values()) if (f.bot) f.brain = { update() { f.input.mx = f.input.mz = 0; f.input.jump = false; } }; w.tick(); } };

test('a full match is followed by a second one; newcomers fill the fuller of the two first', async () => {
  const { h, join } = make(), a = Array.from({ length: MAX_HUMANS }, () => join());
  assert.equal(h.slots.length, 1); assert.equal(h.world!.humans, MAX_HUMANS);
  const b = join(), c = join(); assert.equal(h.slots.length, 2); assert.equal(b.w, h.slots[1].w); assert.equal(c.w, b.w); assert.ok([...b.w.fighters.values()].some((f) => f.bot), 'with bots');
  a[0].seat.receive('{"t":"quit"}'); a[0].leave(); const d = join(); assert.equal(d.w, h.world, 'the place that became free'); assert.equal(join().w, b.w);
  await sleep(100); assert.ok(a.slice(1).every((p) => p.shut === 0 && p.of('welcome').length === 1));
});

test('somebody on the death screen keeps his place', () => {
  const { h, join } = make(), a = Array.from({ length: MAX_HUMANS }, () => join()), v = a[3].seat.conn!.ent!; v.m.para = false; v.time = 0.01; run(h.world!, 0.1);
  assert.equal(a[3].seat.conn!.ent, null); assert.equal(h.world!.people, MAX_HUMANS); assert.notEqual(join().w, h.world);
  run(h.world!, 5); a[3].seat.receive('{"t":"spawn","area":null,"name":"N","skin":0}'); assert.ok(a[3].seat.conn!.ent);
});

test('only the limit of the whole process turns anybody away, and never a player who comes back', () => {
  const { h, join } = make(3), a = [join(), join(), join()], no = join(); assert.ok(no.full); assert.equal(no.of('welcome').length, 0); assert.equal(h.lobby.size, 0);
  const id = a[1].seat.conn!.ent!.id; run(h.world!, 0.05); const again = join({ sid: a[1].hi.sid }, false); run(h.world!, 0.05);
  assert.ok(!again.full); assert.equal(again.hi.id, id);
  a[0].seat.receive('{"t":"quit"}'); a[0].leave(); assert.ok(!join().full, 'a place is free again');
});

test('whoever comes back finds the match he was in: at once, after half a minute, and after dying there', () => {
  const { h, join } = make(), a = Array.from({ length: MAX_HUMANS }, () => join()), p = join(), w = p.w; assert.notEqual(w, h.world);
  a[0].seat.receive('{"t":"quit"}'); a[0].leave(); // the first match is the fuller one with room now
  run(w, 5.1); const { sid } = p.hi, id = p.seat.conn!.ent!.id; p.seat.conn!.ent!.kills = 4; p.leave();
  const q = join({ sid, ticket: p.ticket }, false); run(w, 0.05); assert.equal(q.w, w); assert.equal(q.hi.id, id); q.leave();
  run(w, GHOST_SEC + 10); assert.equal(w.humans, 0); const r = join({ sid, ticket: p.ticket }, false); run(w, 0.05); assert.equal(r.w, w); assert.ok(r.hi.resumed); assert.equal(r.seat.conn!.ent!.kills, 4);
  run(w, 5); const t = r.ticket; r.seat.conn!.ent!.m.para = false; r.seat.conn!.ent!.time = 0.01; r.leave(); run(w, 0.2); assert.equal(w.humans, 0);
  const s = join({ sid, ticket: t }, false); run(w, 0.05); assert.equal(s.w, w, 'the same match'); assert.ok(!s.hi.resumed, 'but a new life');
});

test('if his match filled up while he was gone, his life moves to another one, and exists once', () => {
  const { h, join } = make(), a = Array.from({ length: MAX_HUMANS }, () => join()), v = a[7], w = h.world!; for (const q of a) q.seat.conn!.ent!.protectUntil = 60; run(w, 5.1); v.seat.conn!.ent!.kills = 6; const { sid } = v.hi; v.leave(); run(w, GHOST_SEC + 1);
  assert.equal(w.humans, MAX_HUMANS - 1); assert.equal(join().w, w); const b = join({ sid, ticket: v.ticket }, false); run(b.w, 0.05);
  assert.notEqual(b.w, w); assert.ok(b.hi.resumed); assert.equal(b.seat.conn!.ent!.kills, 6); assert.equal(w.holds(sid), 0);
});

test('a life that ended in one match cannot go on in another with its last ticket', () => {
  const { h, join } = make(), a = Array.from({ length: MAX_HUMANS }, () => join()), v = a[7], w = h.world!; run(w, 5.1); const { sid } = v.hi, e = v.seat.conn!.ent!; e.m.para = false; e.time = 0.01; v.leave(); run(w, 0.2);
  assert.equal(join().w, w); const b = join({ sid, ticket: v.ticket }, false); run(b.w, 0.05); assert.notEqual(b.w, w); assert.ok(!b.hi.resumed);
});

test('an extra match closes a minute after its last player, the first one never', async () => {
  const { h, join, time } = make(), a = Array.from({ length: MAX_HUMANS + 1 }, () => join()), last = a.at(-1)!; last.leave(); assert.equal(h.slots.length, 2);
  const pass = async (s: number) => { for (let i = 0; i < s / 2; i++) { time.ahead += 2000; await sleep(20); } };
  await pass(50); assert.equal(h.slots.length, 2, 'he may come back'); await pass(14); assert.equal(h.slots.length, 1); assert.equal(h.world, a[0].w);
});

test('an empty server sleeps and wakes up with its first match only', async () => {
  const { h, join, time } = make(), a = Array.from({ length: MAX_HUMANS + 1 }, () => join()); await sleep(80); a.forEach((p) => { p.seat.receive('{"t":"quit"}'); p.leave(); }); await sleep(120);
  const t = h.world!.now; await sleep(200); assert.equal(h.world!.now, t); h.slots.forEach((q) => { q.emptyAt = 0; }); /* fell asleep before it was noticed that they are empty */ time.ahead += 100_000; const w = h.world; join(); assert.equal(h.slots.length, 1); assert.equal(h.world, w); assert.ok(h.world!.now > t + 99);
});

test('matches share the island and tick at different moments of the frame, each 20 times a second', async () => {
  const { h, join } = make(); Array.from({ length: MAX_HUMANS * 3 + 1 }, () => join()); assert.equal(h.slots.length, 4);
  assert.ok(h.slots.every((s) => s.w.map === h.world!.map));
  const at = h.slots.map((s) => s.due % 50).sort((x, y) => x - y), gaps = at.map((v, i) => (i ? v - at[i - 1] : v + 50 - at[3])); assert.ok(Math.min(...gaps) > 12, gaps.map((g) => g.toFixed(1)).join(' '));
  let at0 = performance.now(), held = 0; const watch = setInterval(() => { const q = performance.now(); held += Math.max(0, q - at0 - 60); at0 = q; }, 10); // a busy computer is not the scheduler's fault
  await sleep(300); for (let i = 0; i < 100 && h.slots.some((s) => s.due < performance.now() - 50); i++) await sleep(20); // count from when nobody is behind: a late match makes up for up to 300 ms
  const n = h.slots.map((s) => s.w.tickN), t = performance.now(); await sleep(1500); const due = (performance.now() - t) / 50; clearInterval(watch); h.slots.forEach((s, i) => assert.ok(Math.abs(s.w.tickN - n[i] - due) < 3 + held / 50, `${s.w.tickN - n[i]} of ${due.toFixed(0)}`));
  const q = h.health(); assert.equal(q.players, MAX_HUMANS * 3 + 1); assert.deepEqual(q.worlds.map((w) => w.players), [40, 40, 40, 1]); assert.ok(q.msPerTick > 0 && q.worlds.every((w) => w.fighters >= w.players && w.msPerTick > 0));
});

test('one broken match does not touch the other', async () => {
  const e = console.error; console.error = () => {};
  try {
    const { h, join } = make(), a = Array.from({ length: MAX_HUMANS + 1 }, () => join()), good = h.world!, bad = h.slots[1].w; bad.tick = () => { throw new Error('boom'); };
    await sleep(2600); for (let i = 0; i < 100 && h.slots[1].w === bad; i++) await sleep(100); // a busy computer takes longer
    assert.notEqual(h.slots[1].w, bad); assert.equal(h.world, good); assert.equal(a[40].shut, 1); assert.ok(a.slice(0, 40).every((p) => !p.shut)); assert.ok(good.now > 2.5);
  } finally { console.error = e; }
});

test('a socket that never says who it is gets closed and holds no place', async () => {
  const { h, time } = make(); let shut = 0; const s = h.join(() => {}, () => { shut++; }); s.receive('garbage'); s.receive('{"t":"spawn","name":"x"}'); s.receive(new Uint8Array(15)); assert.equal(h.people, 0);
  for (let i = 0; i < 6; i++) { time.ahead += 2000; await sleep(30); } assert.equal(shut, 1); assert.equal(h.lobby.size, 0);
});
