/** For tests of the browser side of the connection: real servers behind a line that can be cut, muted or moved. */
import { createHmac } from 'node:crypto';
import http from 'node:http';
import net, { type AddressInfo, type Socket } from 'node:net';
import { fileURLToPath } from 'node:url';
import { after } from 'node:test';
import { build } from 'esbuild';
import { WebSocketServer } from 'ws';
import { Host } from '../server/host';
import { World } from '../server/world';
import type { S2C } from '../shared/protocol';
import type { Link as LinkType, LinkState, serverUrl as serverUrlType } from '../src/net/link';

new World({ seed: 1 }).tick(); // the first world of a process builds the map, seconds of work in the city: not on the clock of a test
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** The class as the browser gets it; only the worker file is replaced, because Node cannot load that import. */
const out = await build({ entryPoints: [fileURLToPath(new URL('../src/net/link.ts', import.meta.url))], bundle: true, write: false, format: 'esm', platform: 'browser', define: { 'import.meta.env.PROD': 'false' }, plugins: [{ name: 'w', setup(b) { b.onResolve({ filter: /worker&url$/ }, () => ({ path: 'w', namespace: 'w' })); b.onLoad({ filter: /.*/, namespace: 'w' }, () => ({ contents: 'export default "local"' })); } }] });
/** Runs the local island inside this process. */
class FakeWorker {
  onmessage: (e: { data: unknown }) => void = () => {}; onerror = () => {}; dead = false;
  private h = new Host({}); private c = this.h.join((d) => setTimeout(() => this.dead || this.onmessage({ data: d }), 0), () => {});
  constructor() { workers.push(this); }
  postMessage(d: string | Uint8Array) { this.c.receive(d); }
  terminate() { this.dead = true; this.c.close(); }
  get world() { return this.h.world!; }
}
export const workers: FakeWorker[] = [];
Object.assign(globalThis, { location: { protocol: 'http:', host: 'x' }, Worker: FakeWorker });
export const { Link, serverUrl } = (await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'))) as { Link: typeof LinkType; serverUrl: typeof serverUrlType };

const sign = (b: string) => createHmac('sha256', 'k').update(b).digest('base64url');
export const closers: (() => void)[] = [];
after(() => { closers.forEach((f) => f()); setTimeout(() => process.exit(), 300).unref(); });
export async function island(maxAge = 0, many = false) {
  const host = new Host({ sign, maxAge, many }), srv = http.createServer(), wss = new WebSocketServer({ server: srv, perMessageDeflate: false });
  wss.on('connection', (ws) => { const c = host.join((d) => ws.readyState === 1 && ws.send(d), () => ws.close(1000)); ws.on('message', (d, bin) => c.receive(bin ? (d as Buffer) : d.toString())); ws.on('close', () => c.close()); ws.on('error', () => {}); });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r)); closers.push(() => { srv.closeAllConnections(); srv.close(); });
  return { host, port: (srv.address() as AddressInfo).port };
}
/** mode: pass, mute (connected but nothing arrives), refuse */
export async function line(port: number) {
  const l = { to: port, mode: 'pass' as 'pass' | 'mute' | 'refuse', opened: 0, url: '', cut() { for (const s of [...socks]) s.destroy(); } }, socks = new Set<Socket>();
  const srv = net.createServer((s) => {
    if (l.mode === 'refuse') { s.destroy(); return; }
    l.opened++; const up = net.connect(l.to, '127.0.0.1'); let mute = l.mode === 'mute'; const born = l.opened;
    socks.add(s); s.on('error', () => {}); up.on('error', () => s.destroy()); s.on('close', () => { up.destroy(); socks.delete(s); }); up.on('close', () => s.destroy());
    s.on('data', (d) => { mute ||= l.mode === 'mute' && born <= l.opened; if (!mute) up.write(d); }); up.on('data', (d) => { mute ||= l.mode === 'mute'; if (!mute) s.write(d); });
  });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r)); closers.push(() => { l.cut(); srv.close(); });
  l.url = `ws://127.0.0.1:${(srv.address() as AddressInfo).port}/api/ws`;
  return l;
}
export function player(url: string) {
  const k = new Link(url), p = { k, states: [] as LinkState[], msgs: [] as S2C[], snaps: 0, gap: 0, at: 0, id: 0, time: 0, wait: false, get mates() { return p.of('mates').at(-1)?.who; }, of: <K extends S2C['t']>(t: K) => p.msgs.filter((m) => m.t === t) as Extract<S2C, { t: K }>[] };
  k.onState = (s) => { p.states.push(s); if (!p.wait && (s === 'online' || s === 'offline')) k.send({ t: 'spawn', area: 'bazar', name: 'P', skin: 0 }); };
  k.onMsg = (m) => { p.msgs.push(m); if (m.t === 'spawned') p.id = m.id; };
  k.onSnap = (s) => { const t = performance.now(); if (p.at) p.gap = Math.max(p.gap, t - p.at); p.at = t; p.snaps++; p.time = s.time; };
  closers.push(() => k.stop());
  return p;
}
export const until = async (f: () => unknown, ms: number, what: string) => { const t = performance.now(); while (!f()) { if (performance.now() - t > ms) throw new Error('timeout: ' + what); await sleep(20); } return performance.now() - t; };
