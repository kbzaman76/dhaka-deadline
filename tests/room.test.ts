/** Private rooms: who gets in, who does not, what stays inside, and how a few friends find each other without bots. */
import './city';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test, { after } from 'node:test';
import { AIRDROP_EVERY, DT, GHOST_SEC, MAP_HX, MAX_HUMANS, PROTOCOL } from '../shared/constants';
import { AREAS } from '../shared/map';
import type { NoRoom, S2C } from '../shared/protocol';
import { FEW, goodCode, newCode, readCode, shown } from '../shared/room';
import { Host } from '../server/host';
import type { World } from '../server/world';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const sign = (b: string) => createHmac('sha256', 'k').update(b).digest('base64url');
const open: (() => void)[] = [];
after(() => { open.forEach((f) => f()); setTimeout(() => process.exit(), 200).unref(); });
type Hello = { sid?: string; ticket?: string; room?: string; open?: 1; name?: string };
function make(o: { max?: number; many?: boolean; always?: boolean } = {}) {
  const time = { ahead: 0 }, h = new Host({ sign, ...o, clock: () => performance.now() + time.ahead });
  const join = (hello: Hello = {}, spawn = true, ip = '9.9.9.9', area: string | null = null) => {
    const p = {
      seat: null as unknown as ReturnType<Host['join']>, msgs: [] as S2C[], shut: 0, full: false, get w() { return p.seat.conn!.w; }, get hi() { return p.of('welcome')[0]; }, get ent() { return p.seat.conn!.ent!; }, get ticket() { return p.of('ticket').at(-1)!.k; },
      get no(): NoRoom | undefined { return p.of('noroom')[0]?.why; }, get mates() { return p.of('mates').at(-1)?.who; }, of: <K extends S2C['t']>(t: K) => p.msgs.filter((m) => m.t === t) as Extract<S2C, { t: K }>[], leave: () => p.seat.close(),
      drop: (a = area) => p.seat.receive(JSON.stringify({ t: 'spawn', area: a, name: hello.name ?? 'N', skin: 0 })),
    };
    p.seat = h.join((d) => { if (typeof d === 'string') p.msgs.push(...JSON.parse(d)); }, (full) => { p.shut++; p.full = !!full; p.seat.close(); }, ip);
    p.seat.receive(JSON.stringify({ t: 'hello', v: PROTOCOL, ...hello }));
    if (spawn && p.seat.conn) p.drop();
    open.push(p.leave);
    return p;
  };
  const room = (hello: Hello = {}, spawn = true, ip?: string) => { const p = join({ room: 'new', ...hello }, spawn, ip); if (p.seat.conn) run(p.w, 0.05); return p; };
  const pass = async (s: number) => { for (let i = 0; i < s / 2; i++) { time.ahead += 2000; await sleep(8); } };
  return { h, join, room, time, pass };
}
const run = (w: World, s: number) => { for (let i = 0; i < Math.round(s / DT); i++) w.tick(); };
const land = (p: { ent: World['fighters'] extends Map<number, infer E> ? E : never }, x: number, z: number, w: World) => { p.ent.m.para = false; p.ent.m.grounded = true; p.ent.m.x = x; p.ent.m.z = z; p.ent.m.y = w.map.col.ground(x, z, 200); };

test('a code survives being typed and pasted, and no single slip makes another real one', () => {
  for (let k = 0; k < 200; k++) {
    const c = newCode(); assert.match(c, /^[2-9A-HJKMNP-Z]{6}$/); assert.ok(goodCode(c));
    for (let i = 0; i < 6; i++) for (const q of '23456789ABCDEFGHJKMNPQRSTUVWXYZ') if (q !== c[i]) assert.ok(!goodCode(c.slice(0, i) + q + c.slice(i + 1)));
    for (let i = 1; i < 6; i++) if (c[i] !== c[i - 1]) assert.ok(!goodCode(c.slice(0, i - 1) + c[i] + c[i - 1] + c.slice(i + 1)));
    assert.equal(readCode(`${c.slice(0, 3)} ${c.slice(3).toLowerCase()} `), c); assert.equal(readCode(`এসো: http://a.b/?q=low&room=${c}#x`), c);
  }
  assert.equal(readCode('WHATEVER'), ''); assert.equal(readCode(''), '');
});

test('friends with the code share a map of their own: no bots, no traffic, nobody else', () => {
  const { h, join, room } = make(), a = room({ name: 'Rafi' }), code = a.hi.room!, b = join({ room: code, name: 'Mitu' }), c = join(); run(a.w, 30);
  assert.ok(goodCode(code)); assert.equal(b.w, a.w); assert.notEqual(c.w, a.w); assert.equal(c.w, h.world); run(c.w, 0.05); assert.equal(c.hi.room, undefined);
  assert.equal(a.w.fighters.size, 2); assert.ok([...a.w.fighters.values()].every((f) => !f.bot)); assert.equal(a.w.rides.list.filter((v) => v.civ).length, 0); assert.ok(a.w.rides.list.length > 10, 'parked ones stay');
  assert.deepEqual(h.health().worlds.map((w) => [w.room, w.players]), [[false, 1], [true, 2]]); assert.ok(!JSON.stringify(h.health()).includes(code), 'the code is nobody else\'s business');
});

test('nobody is ever put into a room without its code, however full the open match is', () => {
  const { h, join, room } = make(), a = room(), all = Array.from({ length: MAX_HUMANS + 5 }, () => join());
  assert.equal(h.slots.length, 3); assert.equal(a.w.humans, 1); assert.ok(all.every((p) => p.w !== a.w));
});

test('a room holds 40 and says so', () => {
  const { join, room } = make(), a = room(), code = a.hi.room!; for (let i = 1; i < MAX_HUMANS; i++) assert.equal(join({ room: code }).w, a.w);
  const no = join({ room: code }); assert.equal(no.no, 'full'); assert.equal(no.shut, 1); assert.equal(a.w.humans, MAX_HUMANS);
});

test('a life never crosses between a room, another room and the open match', () => {
  const { h, join, room } = make(), a = room(), code = a.hi.room!, w = a.w; a.ent.time = 3000; a.ent.kills = 9; run(w, 5.1);
  const { sid } = a.hi, ticket = a.ticket; a.leave(); run(w, 1);
  const o = join({ sid, ticket }, false); run(o.w, 0.05); assert.equal(o.w, h.world); assert.ok(!o.hi.resumed, 'room -> open match'); o.leave();
  const r = join({ sid, ticket, room: 'new' }, false); run(r.w, 0.05); assert.notEqual(r.w, w); assert.ok(!r.hi.resumed, 'room -> other room'); r.leave();
  const back = join({ sid, ticket, room: code }, false); run(w, 0.05); assert.equal(back.w, w); assert.ok(back.hi.resumed, 'but his own room knows him'); assert.equal(back.ent.kills, 9);
  const p = join(); run(p.w, 5.1); const t2 = p.ticket, s2 = p.hi.sid; p.leave(); const q = join({ sid: s2, ticket: t2, room: code }, false); run(w, 0.05); assert.equal(q.w, w); assert.ok(!q.hi.resumed, 'open match -> room');
});

test('the same, when the ticket reaches another server', () => {
  const A = make(), B = make(), a = A.room(), code = a.hi.room!; a.ent.kills = 5; run(a.w, 5.1); const { sid } = a.hi, ticket = a.ticket;
  const o = B.join({ sid, ticket }, false); run(o.w, 0.05); assert.ok(!o.hi.resumed); const x = B.join({ sid, ticket, room: newCode() }, false); run(x.w, 0.05); assert.ok(!x.hi.resumed);
  const r = B.join({ sid, ticket, room: code }, false); run(r.w, 0.05); assert.ok(r.hi.resumed); assert.equal(r.ent.kills, 5); assert.equal(r.hi.room, code);
});

test('the room closes ten minutes after the last one left; the link opens it again', async () => {
  const { h, join, room, pass } = make(), a = room({ name: 'A' }), code = a.hi.room!, w = a.w; a.seat.receive('{"t":"quit"}'); a.leave(); const keep = room();
  await pass(540); assert.ok(h.slots.some((s) => s.w === w)); const n = w.tickN; await pass(10); assert.equal(w.tickN, n, 'nobody there: it stands still');
  const b = join({ room: code }); assert.equal(b.w, w); await sleep(150); assert.ok(w.now > 540, 'and catches up'); assert.ok(w.tickN > n + 1); b.seat.receive('{"t":"quit"}'); b.leave();
  await pass(620); assert.ok(!h.slots.some((s) => s.w === w)); const c = join({ room: code }); await sleep(100); assert.notEqual(c.w, w); assert.equal(c.hi.room, code);
});

test('with several servers a room that is not here is only opened on demand', () => {
  const { h, join, room } = make({ many: true }), code = newCode(), a = join({ room: code }); assert.equal(a.no, 'away'); assert.equal(a.shut, 1); assert.equal(h.slots.length, 1);
  const b = join({ room: code, open: 1 }); run(b.w, 0.05); assert.equal(b.hi.room, code); assert.equal(b.hi.many, 1); assert.equal(join({ room: code }).w, b.w); assert.ok(room().hi.room !== code);
});

test('guessing codes ends soon, for that address only, and does not lock out who is already in', () => {
  const { h, join, room, time } = make({ many: true }), a = room({}, true, '1.1.1.1'), code = a.hi.room!, sid = a.hi.sid, said = new Map<string, number>();
  for (let i = 0; i < 300; i++) { const q = join({ room: i % 2 ? newCode() : 'AAAAAA' }, false, '6.6.6.6'); said.set(q.no!, (said.get(q.no!) ?? 0) + 1); }
  assert.deepEqual([said.get('away'), said.get('code'), said.get('wait')], [20, 20, 260]); assert.equal(join({ room: code }, false, '6.6.6.6').no, 'wait', 'a right guess looks like a wrong one');
  assert.equal(join({ room: code }, false, '7.7.7.7').w, a.w); a.leave(); assert.equal(join({ room: code, sid }, false, '6.6.6.6').w, a.w, 'he was in there');
  time.ahead += 60_000; assert.equal(join({ room: code }, false, '6.6.6.6').w, a.w, 'a minute later he may try again'); assert.equal(h.slots.filter((s) => s.room).length, 1);
});

test('one address opens a dozen rooms, no more; empty ones make place', async () => {
  const { h, join, room, time, pass } = make({ max: 60 }), a = Array.from({ length: 12 }, () => room()); assert.ok(a.every((p) => p.hi?.room)); assert.equal(room().no, 'busy'); assert.ok(room({}, true, '8.8.8.8').hi.room);
  time.ahead += 700_000; await sleep(60); assert.equal(room().no, 'busy', 'all twelve are in use'); a[3].seat.receive('{"t":"quit"}'); const old = a[3].w; a[3].leave(); await pass(70);
  assert.ok(room().hi.room); assert.ok(!h.slots.some((s) => s.w === old)); const again = join({ room: a[3].hi.room! }); assert.equal(again.no, 'busy');
});

test('rooms count toward the limit of the server', () => {
  const { join, room } = make({ max: 3 }), a = room(); join({ room: a.hi.room! }); join(); assert.equal(room().no, 'busy'); assert.equal(join({ room: a.hi.room! }).no, 'busy'); assert.ok(join().full);
});

test('an older page is told to reload, not that its room is gone', () => {
  const { join } = make(), p = join({ v: PROTOCOL - 1, room: newCode() } as Hello, false); assert.equal(p.of('old').length, 1); assert.equal(p.no, undefined);
});

test('everybody in the room knows who else is there, before and after landing', () => {
  const { join, room } = make(), a = room({ name: 'Rafi' }, false), w = a.w; assert.deepEqual(a.mates, []);
  const b = join({ room: a.hi.room!, name: '  Mi<b>tu ' }, false); run(w, 1.05); assert.deepEqual(a.mates, [['Mibtu', 0]]); assert.deepEqual(b.mates, [['Rafi', 0]]);
  b.seat.receive('{"t":"name","name":"Mitu"}'); run(w, 1); assert.deepEqual(a.mates, [['Mitu', 0]]); b.drop(); run(w, 1); assert.deepEqual(a.mates, [['N', 1]].map(() => ['  Mi<b>tu '.replace(/[<>]/g, '').trim(), 1]));
  const n = a.of('mates').length; run(w, 5); assert.equal(a.of('mates').length, n, 'only when it changes'); b.leave(); run(w, 1); assert.deepEqual(a.mates, []);
});

test('friends come down in the same part of town unless they choose otherwise', () => {
  const near = (p: { ent: { m: { x: number; z: number } } }) => AREAS.reduce((x, y) => (Math.hypot(y.x - p.ent.m.x, y.z - p.ent.m.z) < Math.hypot(x.x - p.ent.m.x, x.z - p.ent.m.z) ? y : x)).id;
  for (let k = 0; k < 6; k++) {
    const { join, room } = make(), a = room({}, false), code = a.hi.room!; a.drop(k % 2 ? 'stadium' : null); const at = near(a);
    for (let i = 0; i < 5; i++) { const b = join({ room: code }); assert.ok(Math.hypot(b.ent.m.x - a.ent.m.x, b.ent.m.z - a.ent.m.z) <= 200, 'close'); assert.equal(near(b) === at || Math.hypot(b.ent.m.x - a.ent.m.x, b.ent.m.z - a.ent.m.z) < 125, true); }
    const far = at === 'motijheel' ? 'shahbagh' : 'motijheel', c = join({ room: code }, true, '9.9.9.9', far); assert.equal(near(c), far); land(a, 0, 0, a.w);
  }
});

test('two to six people: rifts and crates come down between them; with two there is no king', () => {
  const { join, room } = make(), a = room({}, false), w = a.w; a.drop('fakirapool'); const b = join({ room: a.hi.room! }, true, '9.9.9.9', 'motijheel'); run(w, 1); assert.equal(w.king, 0);
  const A = AREAS.find((q) => q.id === 'fakirapool')!, B = AREAS.find((q) => q.id === 'motijheel')!, mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, d: number[] = [];
  for (let i = 0; i < 40; i++) { (w as unknown as { startDrop(): void }).startDrop(); const q = [...w.drops.values()].at(-1)!; d.push(Math.hypot(q.x - mx, q.z - mz)); }
  const mean = d.reduce((n, v) => n + v, 0) / d.length; assert.ok(mean < MAP_HX * 0.75, mean.toFixed(0) + ' m from the middle of the two'); const c = join({ room: a.hi.room! }); void b; void c; run(w, 1); assert.notEqual(w.king, 0);
  assert.ok(shown(25 * 40 + 1, 2) && shown(25 * 40 + 2.9, FEW) && !shown(25 * 40 + 3.1, 2) && !shown(25 * 40 + 1, FEW + 1) && !shown(25 * 40 + 1, 1));
});

test('waiting for friends takes time: the lobby of a room stays open for ten minutes', () => {
  const { room } = make(), a = room({}, false), w = a.w; for (let i = 0; i < 590; i++) { w.skip(0); run(w, 1); } assert.equal(a.of('idle').length, 0); run(w, 15); assert.equal(a.of('idle').length, 1); assert.equal(a.shut, 1);
});

test('a room without anybody alive goes on: events, respawn, time as in the open match', () => {
  const { room } = make(), a = room(), w = a.w; land(a, 0, 0, w); a.ent.time = 0.01; run(w, 0.2); assert.equal(a.of('dead').length, 1); run(w, AIRDROP_EVERY * 1.3); assert.ok(a.of('drop').length >= 1); assert.equal(a.shut, 0);
  a.drop(); run(w, 0.1); assert.equal(a.of('spawned').length, 2); assert.ok(a.ent.time > 299); a.leave(); run(w, GHOST_SEC + 1); assert.equal(w.humans, 0);
});
