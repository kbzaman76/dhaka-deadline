/** Many scripted walkers, each shooting a quarter of the time, against one server: npx tsx dev/load-test.ts ws://127.0.0.1:8095/api/ws 50,100,200 */
import { PROTOCOL } from '../shared/constants';
import WebSocket from 'ws';
import dns from 'node:dns';
import { encodeInput, encodeShot, F, type S2C } from '../shared/protocol';
import { getMap } from '../shared/map';
import { CITY_AREAS } from '../shared/map/dhaka/areas';
// AT=1.2.3.4: go to this address whatever the name says, for a server whose name is still new
const at = process.env.AT;
if (at) (dns as any).lookup = (_: string, o: any, f: any) => { const cb = f ?? o; process.nextTick(() => (o?.all ? cb(null, [{ address: at, family: 4 }]) : cb(null, at, 4))); };
const url = process.argv[2] ?? 'ws://127.0.0.1:8095/api/ws', steps = (process.argv[3] ?? '50,100,200').split(',').map(Number);
const map = getMap(), areas = CITY_AREAS.map((a) => a.id), sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
interface C { ws: WebSocket; x: number; y: number; z: number; yaw: number; seq: number; on: boolean; bytes: number; up: number; snaps: number; closed: boolean; gun: number; off: number }
const all: C[] = [];
function add(i: number) {
  const ip = `203.0.113.${i % 250}`, ws = new WebSocket(url, { origin: new URL(url).origin.replace('null', '') || 'http://' + new URL(url).host, headers: { 'x-real-ip': ip, 'x-forwarded-for': ip, 'cf-connecting-ip': ip } }), c: C = { ws, x: 0, y: 0, z: 0, yaw: i, seq: 0, on: false, bytes: 0, up: 0, snaps: 0, closed: false, gun: 0, off: 0 };
  const spawn = () => ws.send(JSON.stringify({ t: 'spawn', area: areas[i % areas.length], name: 'load' + i, skin: i % 12 }));
  ws.on('open', () => { ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL })); spawn(); });
  ws.on('error', () => { c.closed = true; }); ws.on('close', () => { c.closed = true; });
  ws.on('message', (d: Buffer, bin: boolean) => {
    c.bytes += d.length; if (bin) { c.snaps++; return; }
    for (const m of JSON.parse(d.toString()) as S2C[]) { if (m.t === 'welcome') c.off = m.now - performance.now() / 1000; else if (m.t === 'inv') c.gun = m.guns[2]?.[0] ?? 0; if (m.t === 'spawned') { c.x = m.x; c.y = m.y; c.z = m.z; c.on = true; } else if (m.t === 'fix') { c.x = m.x; c.y = m.y; c.z = m.z; } else if (m.t === 'dead') { c.on = false; setTimeout(() => ws.readyState === 1 && spawn(), 3000); } }
  });
  all.push(c);
}
setInterval(() => { for (const c of all) { if (!c.on || c.ws.readyState !== 1) continue;
  const g = map.col.ground(c.x, c.z, c.y + 0.4); let f = F.ground;
  if (c.y > g + 0.45) { c.y -= 0.42; f = F.para; } else { const nx = c.x - Math.sin(c.yaw) * 0.18, nz = c.z - Math.cos(c.yaw) * 0.18, q = { x: nx, z: nz }, h = map.col.ground(nx, nz, c.y + 0.4); if (Math.abs(h - c.y) > 0.4 || h < 0.3 || map.col.resolve(q, c.y, 1.8, 0.35, 0.45)) c.yaw += 0.7 + Math.random(); else { c.x = nx; c.z = nz; c.y = h; } }
  const b = encodeInput({ seq: c.seq = (c.seq + 1) & 0xffff, x: c.x, y: c.y, z: c.z, yaw: c.yaw % 6.283, pitch: 0, flags: f }); c.up += b.length; c.ws.send(b);
  const i = all.indexOf(c), at = c.seq + i * 7; if (c.gun && f === F.ground && at % 160 < 40 && at % 5 === 0) { const s = encodeShot({ seq: c.seq, w: c.gun as 1, time: c.off + performance.now() / 1000 - 0.1, ox: c.x, oy: c.y + 1.5, oz: c.z, dx: -Math.sin(c.yaw), dy: 0, dz: -Math.cos(c.yaw) }); c.up += s.length; c.ws.send(s); } if (at % 160 === 45) c.ws.send('{"t":"reload"}'); } }, 50);
for (const n of steps) {
  while (all.length < n) { add(all.length); if (all.length % 10 === 0) await sleep(60); }
  await sleep(9000); if (!all.some((c) => c.on)) { console.log('nobody got in'); process.exit(1); }
  const a = all.map((c) => [c.bytes, c.up, c.snaps]), t = performance.now(); await sleep(6000); const s = (performance.now() - t) / 1000;
  const sum = (k: number) => all.reduce((v, c, i) => v + [c.bytes, c.up, c.snaps][k] - a[i][k], 0) / s;
  const open = all.filter((c) => !c.closed).length;
  console.log(`players ${n}: connected ${open}, down ${(sum(0) / open / 1024).toFixed(1)} KB/s each, up ${(sum(1) / open / 1024).toFixed(2)} KB/s each, snapshots ${(sum(2) / open).toFixed(1)}/s each, total down ${(sum(0) / 1048576).toFixed(2)} MB/s`, await (await fetch(url.replace('ws', 'http'))).text());
}
process.exit(0);
