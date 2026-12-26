/** The browser side of the connection, driven against real servers through a line that can be cut, muted or moved. */
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { WebSocketServer } from 'ws';
import { SnapWriter } from '../shared/protocol';
import { Link, closers, island, line, player, serverUrl, sleep, until, workers } from './line';

test('the server address: our own host unless the build names another, however it was typed', () => {
  const page = { protocol: 'https:', host: 'game.vercel.app' }, there = 'wss://play.example.com/api/ws';
  assert.equal(serverUrl(undefined, page), 'wss://game.vercel.app/api/ws'); assert.equal(serverUrl(' ', page), 'wss://game.vercel.app/api/ws'); assert.equal(serverUrl('', { protocol: 'http:', host: '127.0.0.1:5173' }), 'ws://127.0.0.1:5173/api/ws');
  for (const s of [there, 'https://play.example.com', 'play.example.com', ' wss://play.example.com/ ', 'ws://play.example.com/api/ws']) assert.equal(serverUrl(s, page), there, s);
  assert.equal(serverUrl('ws://127.0.0.1:9000/api/ws', { protocol: 'http:', host: 'x' }), 'ws://127.0.0.1:9000/api/ws'); assert.equal(serverUrl('wss://', page), 'wss://game.vercel.app/api/ws');
});

test('the socket is replaced before the platform cuts it: same body, no pause', { concurrency: false }, async () => {
  const isle = await island(58), l = await line(isle.port), p = player(l.url), real = Math.random; Math.random = () => 0.999; p.k.start(); await until(() => p.id, 4000, 'spawn').finally(() => { Math.random = real; });
  const id = p.id; await sleep(500); p.gap = 0; await until(() => l.opened > 1, 6000, 'second socket'); await sleep(1500);
  assert.equal(p.id, id); assert.ok(p.gap < 400, p.gap.toFixed(0) + ' ms without a picture'); assert.deepEqual(p.states, ['connecting', 'online']); assert.equal(isle.host.world!.humans, 1); p.k.stop();
});

test('the next socket reaches another server: the life moves over with its time', async () => {
  const a = await island(), b = await island(), l = await line(a.port), p = player(l.url); p.k.start(); await until(() => p.id, 4000, 'spawn');
  const f = [...a.host.world!.fighters.values()].find((q) => !q.bot)!; f.m.para = false; f.m.y = a.host.world!.map.col.ground(f.m.x, f.m.z, 200); f.time = 777; f.kills = 3;
  await until(() => p.of('board').some((m) => m.kills === 3), 3000, 'board'); await sleep(5200);
  l.to = b.port; l.cut(); await until(() => b.host.world?.humans, 5000, 'arrival');
  const g = [...b.host.world!.fighters.values()].find((q) => !q.bot)!; assert.ok(g.time > 750 && g.time < 778, String(g.time)); assert.equal(g.kills, 3); p.k.stop();
});

test('a socket that is open but dead is noticed and replaced', async () => {
  const isle = await island(), l = await line(isle.port), p = player(l.url); p.k.start(); await until(() => p.id, 4000, 'spawn'); const id = p.id; await sleep(300);
  l.mode = 'mute'; await sleep(200); l.mode = 'pass'; // Wi-Fi to mobile data: the old connection never says goodbye
  const n = p.snaps, ms = await until(() => p.snaps > n + 5, 12000, 'pictures again'); assert.ok(ms < 8000, ms.toFixed(0)); assert.equal(p.id, id); p.k.stop();
});

test('out of reach for 18 s: he gets his life back instead of being sent to the local copy', async () => {
  const isle = await island(), l = await line(isle.port), p = player(l.url); p.k.start(); await until(() => p.id, 4000, 'spawn');
  const f = [...isle.host.world!.fighters.values()].find((q) => !q.bot)!; f.m.para = false; f.m.y = isle.host.world!.map.col.ground(f.m.x, f.m.z, 200); f.time = 500; f.protectUntil = 1e9; const keep = isle.host.join(() => {}, () => {}); keep.receive('{"t":"hello","v":1}'); // someone else keeps the island awake
  l.mode = 'refuse'; l.cut(); await sleep(18000); l.mode = 'pass'; await until(() => p.k.state === 'online', 6000, 'online');
  await sleep(300); assert.ok(p.time > 460, `${p.time.toFixed(0)} s left`); assert.ok(!p.states.includes('offline')); keep.close(); p.k.stop();
});

test('no server: the local island; when the server is back, the next life starts there', async () => {
  const isle = await island(), l = await line(isle.port), p = player(l.url); l.mode = 'refuse'; p.k.start(); await until(() => p.k.state === 'offline' && p.id, 6000, 'local game');
  const w = workers.at(-1)!, f = [...w.world.fighters.values()].find((q) => !q.bot)!; l.mode = 'pass';
  f.m.para = false; f.time = 0.05; await until(() => p.of('dead').length, 3000, 'death'); await sleep(800);
  p.k.send({ t: 'spawn', area: null, name: 'P', skin: 0 }); await until(() => p.k.state === 'online' && isle.host.world?.humans, 5000, 'real island'); assert.ok(w.dead); p.k.stop();
});

test('quit and play again at once: the first attempt does not come back to life', async () => {
  const isle = await island(), l = await line(isle.port), p = player(l.url); p.k.start(); p.k.stop(); p.k.start(); await until(() => p.id, 4000, 'spawn'); await sleep(700);
  assert.equal(p.of('welcome').length, 1); assert.equal(isle.host.world!.humans, 1); p.k.stop();
});

test('the world clock: steady through a stalled line, quick after a real pause', () => {
  const k = new Link('ws://x'), real = performance.now, w = new SnapWriter(); let t = 1000; performance.now = () => t * 1000;
  const snap = (now: number) => { w.begin(now, 0, 100); (k as any).data(w.end()); };
  try {
    (k as any).off = 500 - t; let world = 500; const err = () => Math.abs(k.worldNow() - world);
    for (let i = 0; i < 200; i++) { t += 0.05; world += 0.05; snap(world - 0.04 - (i % 3) * 0.01); } assert.ok(err() < 0.08, 'normal ' + err());
    let worst = 0; for (let r = 0; r < 3; r++) { const from = world; t += 3; world += 3; for (let q = from; q < world; q += 0.05) { snap(q); worst = Math.max(worst, err()); } for (let i = 0; i < 40; i++) { t += 0.05; world += 0.05; snap(world - 0.04); worst = Math.max(worst, err()); } }
    assert.ok(worst < 0.15, `off by ${worst.toFixed(2)} s while old pictures poured in`);
    world -= 30; for (let i = 0; i < 24; i++) { t += 0.05; world += 0.05; snap(world); } assert.ok(err() < 0.3, 'after the host slept ' + err().toFixed(1));
  } finally { performance.now = real; }
});

test('a server of a newer build makes the page reload itself once, then plays offline instead of looping', async () => {
  const store = new Map<string, string>(), loc = globalThis.location as unknown as { reload?: () => void }; let reloads = 0;
  Object.assign(globalThis, { sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } });
  loc.reload = () => { reloads++; };
  const srv = http.createServer(), wss = new WebSocketServer({ server: srv }); wss.on('connection', (ws) => ws.on('message', () => { ws.send(JSON.stringify([{ t: 'old' }])); ws.close(1000); }));
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r)); closers.push(() => { srv.closeAllConnections(); srv.close(); });
  const url = `ws://127.0.0.1:${(srv.address() as AddressInfo).port}/api/ws`;
  const a = new Link(url); a.start(); await sleep(300); a.stop();
  assert.equal(reloads, 1);
  const b = new Link(url); b.start(); for (let i = 0; i < 60 && b.state !== 'offline'; i++) await sleep(100);
  assert.equal(reloads, 1); assert.equal(b.state, 'offline'); b.stop();
});
