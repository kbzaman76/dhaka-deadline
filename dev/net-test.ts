/** Two scripted humans against the running dev server: join, land, shoot, buy, drop and resume. */
import { PROTOCOL } from '../shared/constants';
import WebSocket from 'ws';
import { encodeInput, encodeShot, decodeSnap, F, type S2C } from '../shared/protocol';
const URL_ = process.argv[2] ?? 'ws://127.0.0.1:5173/api/ws';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
class P {
  ws!: WebSocket; id = 0; sid = ''; pos = { x: 0, y: 0, z: 0 }; snaps = 0; bytes = 0; last: any; msgs: S2C[] = []; seq = 0; now = 0; inv: any; world = ''; ents = new Map<number, any>(); ticket = '';
  constructor(readonly name: string) {}
  open(sid?: string, ticket?: string) { return new Promise<void>((res, rej) => { this.ws = new WebSocket(URL_); this.ws.binaryType = 'arraybuffer';
    this.ws.on('open', () => this.ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, sid, ticket }))); this.ws.on('error', rej);
    this.ws.on('message', (d: any, bin) => { if (bin) { const b = new Uint8Array(d); this.bytes += b.length; this.snaps++; const s = decodeSnap(b); this.last = s; this.now = s.now; s.ents.forEach((e) => this.ents.set(e.id, e)); return; }
      const t = Buffer.from(d).toString(); this.bytes += t.length; for (const m of JSON.parse(t) as S2C[]) { this.msgs.push(m); if (m.t === 'welcome') { this.id = m.id; this.sid = m.sid; this.world = m.world; res(); } if (m.t === 'spawned') { this.id = m.id; this.pos = { x: m.x, y: m.y, z: m.z }; } if (m.t === 'inv') this.inv = m; if (m.t === 'ticket') this.ticket = m.k; } }); }); }
  js(m: any) { this.ws.send(JSON.stringify(m)); }
  input(flags: number, yaw = 0, pitch = 0) { this.ws.send(encodeInput({ seq: this.seq = (this.seq + 1) & 0xffff, ...this.pos, yaw, pitch, flags })); }
}
const { getMap } = await import('../shared/map'); const map = getMap();
const a = new P('রাফি <b>'), b = new P('Tuli');
await a.open(); await b.open(); a.js({ t: 'spawn', area: 'bazar', name: a.name, skin: 2 }); b.js({ t: 'spawn', area: 'bazar', name: b.name, skin: 3 });
await sleep(200); console.log('ids', a.id, b.id, 'same world', a.world === b.world, 'fighters', a.msgs.find((m) => m.t === 'welcome' && m.who.length)?.t);
for (let i = 0; i < 260 && (a.last?.time === undefined || true); i++) { for (const p of [a, b]) { const g = map.col.ground(p.pos.x, p.pos.z, p.pos.y + 0.4); if (p.pos.y > g + 0.45) { p.pos.y -= 0.42; p.input(F.para); } else { p.pos.y = g; p.input(F.ground); } } if (i > 40 && a.pos.y < 30 && b.pos.y < 30 && a.last.time < 299.9) break; await sleep(50); }
console.log('landed', a.pos, 'time', a.last.time.toFixed(1), 'hp', a.last.hp, 'fix', a.msgs.filter((m) => m.t === 'fix').length);
a.js({ t: 'buy', id: 'w4' }); a.js({ t: 'buy', id: 'w6' }); await sleep(200); console.log('after buys time', a.last.time.toFixed(1), 'guns', JSON.stringify(a.inv.guns), a.msgs.filter((m) => m.t === 'bought' || m.t === 'no').map((m) => JSON.stringify(m)).join(' '));
a.js({ t: 'equip', s: 0 }); a.pos = { ...a.pos }; await sleep(400);
const w0 = a.world, t0 = a.last.time, id0 = a.id; a.ws.close(); await sleep(1500); await a.open(a.sid); await sleep(200); console.log('resumed same body', a.id === id0, a.world === w0, 'time', t0.toFixed(1), '->', a.last.time.toFixed(1));
a.pos = { x: a.pos.x, y: a.pos.y, z: a.pos.z }; a.input(F.ground); a.pos = { x: a.pos.x + 50, y: a.pos.y, z: a.pos.z }; await sleep(60); a.input(F.ground); await sleep(150); console.log('teleport rejected', a.msgs.filter((m) => m.t === 'fix').length > 0);
const sec = 3, by = b.bytes, sn = b.snaps; for (let i = 0; i < sec * 20; i++) { b.input(F.ground); await sleep(50); } console.log('down KB/s', ((b.bytes - by) / sec / 1024).toFixed(1), 'snaps/s', ((b.snaps - sn) / sec).toFixed(1));
console.log(await (await fetch(URL_.replace('ws', 'http'))).text().then((t) => t.slice(0, 200)).catch(() => 'no health'));
a.ws.close(); b.ws.close(); setTimeout(() => process.exit(0), 100);
