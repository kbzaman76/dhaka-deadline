/** The host loop and the WebSocket front door, over real sockets on this machine. */
import assert from 'node:assert/strict';
import http from 'node:http';
import net, { type AddressInfo } from 'node:net';
import test, { after } from 'node:test';
import WebSocket from 'ws';
import { DT, PROTOCOL } from '../shared/constants';
import { F, decodeSnap, encodeInput, type S2C } from '../shared/protocol';
import { Host } from '../server/host';
import { getHost, ipOf, platform, sameOrigin, upgrade } from '../server/net';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const quiet = async <T>(fn: () => T | Promise<T>) => { const e = console.error; console.error = () => {}; try { return await fn(); } finally { console.error = e; } };

const server = http.createServer().on('upgrade', upgrade);
await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
const port = (server.address() as AddressInfo).port;
after(() => { server.closeAllConnections(); server.close(); setTimeout(() => process.exit(), 300).unref(); });

function dial(at = port, hello: object = {}) {
  const ws = new WebSocket(`ws://127.0.0.1:${at}/api/ws`), msgs: S2C[] = [], p = { ws, msgs, snaps: 0, bytes: 0, last: 0, id: 0, code: 0, pos: [0, 0, 0], lagT: [] as number[] };
  ws.binaryType = 'arraybuffer';
  ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, ...hello })));
  ws.on('error', () => {}); ws.on('close', (c) => { p.code = c; });
  ws.on('message', (d, bin) => {
    if (bin) { const b = new Uint8Array(d as ArrayBuffer); p.snaps++; p.bytes += b.length; p.last = decodeSnap(b).now; return; }
    const t = d.toString(); p.bytes += t.length;
    for (const m of JSON.parse(t) as S2C[]) { msgs.push(m); if (m.t === 'spawned') { p.id = m.id; p.pos = [m.x, m.y, m.z]; } }
  });
  return { p, say: (m: unknown) => ws.send(JSON.stringify(m)), until: async (t: S2C['t'], ms = 3000) => { for (let i = 0; i < ms / 10; i++) { const m = msgs.find((q) => q.t === t); if (m) return m as any; await sleep(10); } throw new Error('no ' + t); } };
}

test('one error inside a tick does not stop the match', async () => {
  await quiet(async () => {
    const h = new Host({}), c = h.join(() => {}, () => {}), w = h.world!, real = w.tick; let n = 0;
    w.tick = function () { if (++n % 3 === 0) throw new Error('boom'); return real.call(this); };
    const t0 = w.now; await sleep(400);
    assert.ok(w.now - t0 > 0.15, 'still running'); c.close(); await sleep(80);
  });
});

test('a world that is broken for good is replaced and its players are asked to dial again', async () => {
  await quiet(async () => {
    const h = new Host({}); let closed = 0, now = 0; (h as any).o.clock = () => now;
    const c = h.join(() => {}, () => { closed++; }), bad = h.world!; bad.tick = () => { throw new Error('boom'); };
    c.receive('{"t":"hello","v":1}');
    for (let i = 0; i < 80 && h.world === bad; i++) { now += 100; await sleep(DT * 1000); }
    assert.ok(h.world !== bad); assert.ok(closed > 0); c.close(); await sleep(80);
  });
});

test('two servers started in the same second are two different worlds', () => {
  const a = new Host({}), b = new Host({}), x = a.join(() => {}, () => {}), y = b.join(() => {}, () => {});
  assert.notEqual(a.world!.id, b.world!.id); x.close(); y.close();
});

test('the loop stops when the last player leaves', async () => {
  const h = new Host({}), c = h.join(() => {}, () => {}); c.receive('{"t":"hello","v":1}'); await sleep(200); c.close(); await sleep(150);
  const t = h.world!.now; await sleep(300); assert.equal(h.world!.now, t);
});

test('join, play and leave over a real socket', async () => {
  const a = dial(); await a.until('welcome'); a.say({ t: 'spawn', area: 'bazar', name: 'A', skin: 1 }); await a.until('spawned');
  const n = a.p.snaps; await sleep(1000); assert.ok(a.p.snaps - n >= 15, `${a.p.snaps - n} snapshots in a second`);
  a.say({ t: 'quit' }); a.p.ws.close();
});

test('messages held back by the line arrive together and all count; a flood does not', async () => {
  const a = dial(); await a.until('welcome'); const c = [...getHost().world!.conns].pop()!; let got = 0; const real = c.receive.bind(c); c.receive = (d) => { got++; real(d); };
  for (let i = 0; i < 160; i++) a.say({ t: 'ping', c: i }); // four seconds of play after a stall
  await sleep(300); assert.equal(got, 160);
  got = 0; for (let i = 0; i < 12000 && a.p.ws.readyState === 1; i++) { a.p.ws.send('{"t":"ping","c":1}'); if (i % 500 === 0) await sleep(1); }
  await sleep(500); assert.ok(got < 700, got + ' let through'); assert.notEqual(a.p.code, 0, 'and he is thrown out');
});

test('a client that never reads cannot make the server hoard data for it', async () => {
  const a = dial(); await a.until('welcome'); const h = getHost(), w = h.world!, c = [...w.conns].pop()!, live = () => w.conns.has(c);
  (a.p.ws as any)._socket.pause();
  const junk = 'x'.repeat(4000);
  for (let i = 0; i < 3000 && live(); i++) { for (let k = 0; k < 10; k++) c.push({ t: 'got', k: junk as never, n: 1 }); await sleep(1); }
  assert.ok(!live(), 'cut off'); a.p.ws.terminate();
});

test('on a link that is too slow the picture stays fresh', async () => {
  // 5 KB a second is less than one player's normal stream
  const RATE = 5000, proxy = net.createServer((s) => {
    const up = net.connect(port, '127.0.0.1'); s.pipe(up); s.on('error', () => up.destroy()); up.on('error', () => s.destroy()); up.on('close', () => s.destroy()); s.on('close', () => up.destroy());
    const q: Buffer[] = []; let held = 0;
    up.on('data', (d: Buffer) => { q.push(d); held += d.length; if (held > 6000) up.pause(); });
    const t = setInterval(() => { let n = RATE / 20; while (n > 0 && q.length) { const b: Buffer = q[0], k = Math.min(n, b.length); s.write(b.subarray(0, k)); n -= k; held -= k; if (k === b.length) q.shift(); else q[0] = b.subarray(k); } if (held < 3000) up.resume(); }, 50);
    s.on('close', () => clearInterval(t));
  });
  await new Promise<void>((r) => proxy.listen(0, '127.0.0.1', r));
  const a = dial((proxy.address() as AddressInfo).port); await a.until('welcome', 8000); a.say({ t: 'spawn', area: 'bazar', name: 'Slow', skin: 1 });
  const w = getHost().world!, lag: number[] = []; let rtt = 0, seen = 0;
  for (let i = 0; i < 40; i++) {
    if (i % 4 === 0) a.say({ t: 'ping', c: performance.now(), r: Math.round(rtt) });
    await sleep(500);
    for (; seen < a.p.msgs.length; seen++) { const m = a.p.msgs[seen]; if (m.t === 'pong') rtt = performance.now() - m.c; }
    lag.push(w.now - a.p.last);
  }
  a.p.ws.terminate(); proxy.close();
  const end = lag.slice(-10).reduce((x, y) => x + y, 0) / 10;
  assert.ok(end < 2.5, `the picture is ${end.toFixed(1)} s old after 20 s`);
});

test('only our own pages may connect, whatever domain they are served from', () => {
  const ok = (origin: string | undefined, host = 'game.vercel.app', fwd?: string) => sameOrigin({ headers: { origin, host, 'x-forwarded-host': fwd } } as never);
  assert.ok(ok('https://game.vercel.app')); assert.ok(ok('https://www.my-game.com', 'www.my-game.com')); assert.ok(ok('https://my-game.com', 'internal.vercel.app', 'my-game.com')); assert.ok(ok('https://My-Game.com', 'my-game.com'));
  for (const bad of ['https://evil.com', 'null', 'file://', 'https://game.vercel.app.evil.com', 'https://evil.com/game.vercel.app', 'garbage']) assert.ok(!ok(bad), bad);
  process.env.GAME_ORIGINS = ' https://one.example/ , two.example';
  try { assert.ok(ok('https://one.example')); assert.ok(ok('https://two.example')); assert.ok(!ok('https://three.example')); assert.ok(!ok('file://')); } finally { delete process.env.GAME_ORIGINS; }
});

test('the address that counts for the limit: the player, not the proxy in front of the server', () => {
  const ip = (peer: string, headers: object = {}) => ipOf({ headers, socket: { remoteAddress: peer } } as never);
  assert.equal(ip('::ffff:203.0.113.9'), '203.0.113.9'); assert.equal(ip('203.0.113.9', { 'x-forwarded-for': '1.1.1.1' }), '203.0.113.9', 'a header anybody can send');
  assert.equal(ip('127.0.0.1', { 'x-forwarded-for': '1.1.1.1, 203.0.113.9' }), '203.0.113.9'); assert.equal(ip('::ffff:172.17.0.1', { 'x-real-ip': '203.0.113.9' }), '203.0.113.9');
  assert.equal(ip('127.0.0.1'), '', 'a proxy that does not say: no limit instead of one for everybody together'); assert.equal(ip('172.70.1.1', { 'cf-connecting-ip': '203.0.113.9' }), '203.0.113.9');
  platform.vercel = true; try { assert.equal(ip('10.0.0.1', { 'x-real-ip': '203.0.113.9' }), '203.0.113.9'); } finally { platform.vercel = false; }
});

test('without GAME_SECRET a ticket cannot be signed by somebody who has read the source', async () => {
  const { createHash, createHmac } = await import('node:crypto');
  const body = JSON.stringify({ V: 3, e: Date.now() + 40000, s: 'a'.repeat(24), u: 'elsewhere', n: 'Thief', k: 0, t: 99999, g: [null, null, { w: 1, mag: 15 }], a: 2, m: { light: 1, heavy: 0, shell: 0, sniper: 0 }, r: 0, v: 0, l: false, i: [0, 0, 0, 0], q: 0, b: 1, o: 1, p: [0, 20, 60], y: 0, z: false });
  for (const guess of ['deadline:local', 'deadline:undefined', 'deadline:']) {
    const a = dial(port, { sid: 'a'.repeat(24), ticket: createHmac('sha256', createHash('sha256').update(guess).digest('hex')).update(body).digest('base64url') + '.' + body });
    const m = await a.until('welcome'); assert.equal(m.resumed, false, guess); a.p.ws.close(); await sleep(50);
  }
  assert.ok(F && encodeInput);
});
