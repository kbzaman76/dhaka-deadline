/** The browser side of a private room: getting in, staying in, and finding each other when several servers answer. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Host } from '../server/host';
import { goodCode, newCode } from '../shared/room';
import { island, line, player, sleep, until, workers } from './line';

const roomOf = (h: Host) => h.slots.filter((s) => s.room), waiting = (url: string, name = 'P') => { const p = player(url); p.wait = true; p.k.name = name; return p; };
test('a room out of reach is said to be out of reach: never bots instead', async () => {
  const isle = await island(), l = await line(isle.port), p = player(l.url), n = workers.length; l.mode = 'refuse'; p.k.start(false, newCode()); await until(() => p.k.state === 'noroom', 8000, 'verdict'); assert.equal(p.k.why, 'net');
  await sleep(1500); assert.equal(workers.length, n); assert.ok(!p.states.includes('offline')); const { room } = p.k; l.mode = 'pass'; p.k.start(false, room); await until(() => p.id, 4000, 'second try'); assert.equal(roomOf(isle.host)[0].room, room);
  p.k.stop(); p.k.start(false, 'QQQQQQ'); await until(() => p.k.state === 'noroom', 3000, 'verdict'); assert.equal(p.k.why, 'code'); p.k.stop(); assert.equal(p.k.room, '');
});

test('a lost connection in a room leads back into the room, also after the server has started anew', async () => {
  const a = await island(), b = await island(), l = await line(a.port), p = player(l.url); p.k.start(false, 'new'); await until(() => p.id, 4000, 'spawn'); const code = p.k.room, w = roomOf(a.host)[0].w; assert.ok(goodCode(code));
  const f = [...w.fighters.values()][0]; f.kills = 3; await sleep(5300); l.cut(); await until(() => p.of('welcome').length > 1, 4000, 'back'); assert.ok(p.of('welcome')[1].resumed); assert.equal(roomOf(a.host).length, 1);
  l.to = b.port; l.cut(); await until(() => roomOf(b.host).length && roomOf(b.host)[0].w.humans, 5000, 'arrival'); assert.equal(roomOf(b.host)[0].room, code); assert.equal([...roomOf(b.host)[0].w.fighters.values()][0].kills, 3); assert.equal(b.host.world!.humans, 0); p.k.stop();
});

test('the planned change of sockets stays in the room', async () => {
  const isle = await island(58), l = await line(isle.port), p = player(l.url), real = Math.random; Math.random = () => 0.999; p.k.start(false, 'new'); await until(() => p.id, 4000, 'spawn'); Math.random = real; const id = p.id;
  await until(() => l.opened > 1, 6000, 'second socket'); await sleep(800); assert.equal(p.id, id); assert.equal(roomOf(isle.host).length, 1); assert.equal(roomOf(isle.host)[0].w.humans, 1); assert.deepEqual(p.states, ['connecting', 'online']); p.k.stop();
});

test('several servers: a friend who reaches the wrong one asks again before he opens the room there', async () => {
  const a = await island(0, true), b = await island(0, true), l = await line(a.port), p = waiting(l.url, 'Rafi'); p.k.start(false, 'new'); await until(() => p.k.state === 'online', 4000, 'room'); const code = p.k.room; assert.ok(p.k.many);
  const l2 = await line(b.port), q = waiting(l2.url, 'Mitu'); q.k.start(false, code); await until(() => l2.opened >= 2, 4000, 'asks again'); l2.to = a.port; await until(() => q.k.state === 'online', 4000, 'found it');
  await until(() => p.mates?.length && q.mates?.length, 3000, 'they see each other'); assert.deepEqual([p.mates, q.mates], [[['Mitu', 0]], [['Rafi', 0]]]); assert.equal(roomOf(b.host).length, 0);
  const l3 = await line(b.port), r = waiting(l3.url); r.k.start(false, code); await until(() => r.k.state === 'online', 8000, 'opened there'); assert.equal(l3.opened, 5); assert.equal(roomOf(b.host)[0].room, code);
  p.k.stop(); q.k.stop(); r.k.stop();
});

test('two copies of a room: whoever waits alone looks around and finds the others', async () => {
  const a = await island(0, true), b = await island(0, true), la = await line(a.port), lb = await line(b.port), p = waiting(la.url, 'Rafi'), q = waiting(lb.url, 'Mitu');
  p.k.start(false, 'new'); await until(() => p.k.state === 'online', 4000, 'room'); q.k.start(false, p.k.room); await until(() => q.k.state === 'online', 8000, 'his copy'); assert.deepEqual([p.mates, q.mates], [[], []]);
  q.k.look(); await sleep(400); assert.equal(q.k.state, 'online'); assert.equal(q.k.world, roomOf(b.host)[0].w.id, 'the same copy again: nothing lost');
  lb.to = a.port; q.k.look(); await until(() => p.mates?.length && q.mates?.length, 3000, 'together'); assert.equal(q.k.world, p.k.world);
  la.to = b.port; q.k.stop(); await until(() => !p.mates?.length, 3000, 'alone again'); const was = p.k.world; p.k.look(); await sleep(500); assert.equal(p.k.world, was, 'an empty copy is no reason to move'); assert.equal(p.k.state, 'online'); p.k.stop();
});
