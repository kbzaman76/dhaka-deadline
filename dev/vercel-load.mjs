/** The Vercel function by itself in a process, with what it costs every 5 s: node dev/vercel-load.mjs [port] (then dev/load-test.ts against it) */
import { monitorEventLoopDelay } from 'node:perf_hooks';
import server from '../api/ws.js';
const port = +(process.argv[2] ?? 8095), lag = monitorEventLoopDelay({ resolution: 5 }); lag.enable();
let c = process.cpuUsage(), t = performance.now();
server.listen(port, '127.0.0.1', () => console.log('ready'));
setInterval(() => { const d = process.cpuUsage(c), n = performance.now(); console.log(`cpu ${((d.user + d.system) / 10 / (n - t)).toFixed(0)}% of one core, late p50 ${(lag.percentile(50) / 1e6 - 5).toFixed(1)} p99 ${(lag.percentile(99) / 1e6 - 5).toFixed(1)} max ${(lag.max / 1e6 - 5).toFixed(0)} ms, memory ${(process.memoryUsage().rss / 1048576).toFixed(0)} MB`); c = process.cpuUsage(); t = n; lag.reset(); }, 5000);
