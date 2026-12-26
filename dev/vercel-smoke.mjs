// Loads the bundled function exactly as the platform does (default export = http.Server) and plays through it.
import server from '../api/ws.js';
import { WebSocket } from 'ws';
import { readFileSync } from 'node:fs';
const V = +/PROTOCOL = (\d+)/.exec(readFileSync(new URL('../shared/constants.ts', import.meta.url), 'utf8'))[1]; // must be the number the bundle was built with
await new Promise((r) => server.listen(5199, '127.0.0.1', r));
const ws = new WebSocket('ws://127.0.0.1:5199/api/ws'); ws.binaryType = 'arraybuffer';
let snaps = 0, w; ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: V })));
ws.on('message', (d, bin) => { if (bin) snaps++; else for (const m of JSON.parse(d.toString())) if (m.t === 'welcome') { w = m; ws.send('{"t":"spawn","area":null,"name":"T","skin":1}'); } });
setTimeout(async () => { console.log('welcome', !!w, 'fighters', w?.who.length, 'items', w?.items.length, 'snaps', snaps); console.log(await (await fetch('http://127.0.0.1:5199/api/ws')).text()); process.exit(0); }, 10000); // a cold server first builds the city
