/** The owner's list of who is playing. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net, { type AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { WebSocket } from 'ws';
import { PROTOCOL } from '../shared/constants';
import type { Host } from '../server/host';
import { Visits, dayOf } from '../server/visits';

const NOON = Date.UTC(2026, 11, 26, 6, 0, 0); // noon in Dhaka
function stage(lines: string[] = [], at = NOON) {
  const s = { t: at, out: [] as string[], seated: new Set<object>() };
  const v = new Visits(() => s as unknown as Host, (l) => s.out.push(l), lines, () => s.t);
  const sit = (sid: string, me: string, name: string, more: object = {}) => { const q = { conn: { hello: true, sid, name, landed: true, ent: { id: 1, kills: 0 } }, me, phone: true, room: false, ...more }; s.seated.add(q); return q; };
  const run = (sec: number) => { for (let i = 0; i < sec; i++) { s.t += 1000; v.look(); } };
  return { s, v, sit, run };
}

test('who is here, how long, how many kills over several lives', () => {
  const { s, v, sit, run } = stage(), a = sit('aaaaaaaaaaaa', 'one', 'রহিম'); sit('bbbbbbbbbbbb', 'two', 'Karim', { phone: false, room: true });
  run(10); a.conn.ent.kills = 3; run(5); a.conn.ent = { id: 9, kills: 0 }; run(5); a.conn.ent.kills = 2; run(10);
  let r = v.report(); assert.equal(r.live, 2); assert.equal(r.phones, 1); assert.equal(r.inRooms, 1); assert.equal(r.on.find((q) => q.name === 'রহিম')!.kills, 5);
  s.seated.delete(a); run(8); r = v.report(); assert.equal(r.live, 1, 'gone from the number after a few seconds');
  assert.equal(r.today.peak, 2); assert.equal(r.today.people, 2);
});

test('a changed socket is the same visit, coming back later is a second visit of the same person', () => {
  const { s, v, sit, run } = stage(); let a = sit('aaaaaaaaaaaa', 'one', 'A'); run(20);
  s.seated.delete(a); run(20); a = sit('aaaaaaaaaaaa', 'one', 'A'); run(20); assert.equal(v.report().today.visits, 1);
  s.seated.delete(a); run(60); sit('cccccccccccc', 'one', 'A'); run(5); const r = v.report();
  assert.equal(r.today.visits, 2); assert.equal(r.today.people, 1); assert.equal(r.today.peak, 1); assert.equal(r.before.length, 1); assert.equal(r.before[0].sec, 59);
});

test('the file brings the list back, half a line does no harm, yesterday does not count as today', () => {
  const one = stage(); const a = one.sit('aaaaaaaaaaaa', 'one', 'A'); one.run(30); one.s.seated.delete(a); one.run(60); one.sit('bbbbbbbbbbbb', 'two', 'B'); one.run(10); one.v.close();
  const same = stage([...one.s.out, '{"id":"x","na'], NOON + 36e5).v.report(); assert.equal(same.live, 0); assert.equal(same.today.people, 2); assert.deepEqual(same.before.map((q) => q.name), ['B', 'A']);
  const next = stage(one.s.out, NOON + 864e5).v.report(); assert.equal(next.today.people, 0); assert.equal(next.before.length, 2);
  assert.equal(dayOf(NOON), NOON - 12 * 36e5);
});

test('the server shows the list only to whoever has the key, and keeps it over a restart', async () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'deadline-')), port = await new Promise<number>((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = (s.address() as AddressInfo).port; s.close(() => r(p)); }); });
  fs.mkdirSync(path.join(cwd, 'dist')); fs.writeFileSync(path.join(cwd, 'dist/live.html'), 'the page'); fs.writeFileSync(path.join(cwd, 'dist/index.html'), 'the game');
  const start = async () => { const p = spawn(process.execPath, ['--import', import.meta.resolve('tsx'), fileURLToPath(new URL('../server/standalone.ts', import.meta.url))], { cwd, env: { ...process.env, PORT: String(port), LIVE_KEY: '', GAME_DATA: '' }, stdio: ['ignore', 'pipe', 'ignore'] }); const said = await new Promise<string>((r, no) => { p.stdout.once('data', (d) => r(String(d))); p.once('exit', () => no(new Error('did not start'))); }); return { p, key: /live#(\w+)/.exec(said)![1] }; };
  const stop = async (p: ReturnType<typeof spawn>) => { const gone = new Promise((r) => p.once('exit', r)); p.kill(); await gone; };
  const get = (key?: string) => fetch(`http://127.0.0.1:${port}/api/ws`, key === undefined ? {} : { headers: { 'x-live-key': key } });
  let { p, key } = await start();
  try {
    assert.equal(await (await fetch(`http://127.0.0.1:${port}/live`)).text(), 'the page');
    const open = await (await get()).text(); assert.ok(!open.includes('"on"') && !open.includes('before'));
    assert.equal((await get('not the key')).status, 403);
    const ws = new WebSocket(`ws://127.0.0.1:${port}/api/ws`, { headers: { 'user-agent': 'Mozilla/5.0 (Linux; Android 14) Mobile' } }); await new Promise((r) => ws.once('open', r));
    ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, me: 'abcdefghij0123456789' })); await new Promise((r) => ws.once('message', r)); ws.send(JSON.stringify({ t: 'spawn', name: 'মামা', skin: 0, area: null }));
    await new Promise((r) => setTimeout(r, 2500)); const r = await (await get(key)).json() as ReturnType<Visits['report']>;
    assert.equal(r.live, 1); assert.equal(r.on[0].name, 'মামা'); assert.equal(r.on[0].phone, true); assert.ok(!JSON.stringify(r).includes('127.0.0.1'), 'no addresses');
    ws.close(); await stop(p); const again = await start(); p = again.p; assert.equal(again.key, key, 'the link stays the same');
    const q = await (await get(key)).json() as ReturnType<Visits['report']>; assert.equal(q.live, 0); assert.equal(q.today.people, 1); assert.equal(q.before[0].name, 'মামা');
    for (let i = 0; i < 20; i++) await get('wrong ' + i); assert.equal((await get('wrong')).status, 429);
  } finally { await stop(p); fs.rmSync(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});
