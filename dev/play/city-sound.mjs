/**
 * Listens to Dhaka with numbers: node dev/play/city-sound.mjs <outdir> [part ...]   (needs npx vite --config vite.city.config.ts)
 * parts: scenes trains masks loops cost build sheets, or wav:<scene>. Each part stays under a minute; without a part it runs scenes.
 */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
const out = path.resolve(process.argv[2] ?? '.'), parts = process.argv.slice(3); if (!parts.length) parts.push('scenes'); fs.mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 58000, args: ['--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
const kill = setTimeout(() => { console.log('TIMEOUT 75s'); b.close().finally(() => process.exit(2)); }, 75000);
const f = (v, w = 6, d = 1) => (typeof v === 'number' ? v.toFixed(d) : String(v)).padStart(w), save = (n, url) => { fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(url.split(',')[1], 'base64')); };
try {
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERROR', String(e.stack || e).slice(0, 700))); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) console.log('console', m.text().slice(0, 300)); });
  await p.goto('http://127.0.0.1:5174/dev/city-sound.html?check&map=city', { waitUntil: 'load', timeout: 40000 }); await p.waitForFunction('globalThis.__city', { timeout: 40000 });
  const call = (n, ...x) => p.evaluate((n, x) => globalThis.__city[n](...x), n, x), t0 = Date.now();
  for (const part of parts) {
    console.log('--', part);
    if (part === 'scenes') { console.log((await call('where')).join('\n')); console.log(JSON.stringify(await call('lists'))); console.log('scene        avg   p10   p50   p95   max | phone  peak | voices open  cpu%'); for (const n of ['paltan', 'motijheel', 'shahbagh', 'ramna', 'udyan', 'lake', 'stall', 'room']) { const r = await call('hear', n, 40); save('scene-' + n, r.png); console.log(n.padEnd(10), f(r.avg), f(r.p10), f(r.p50), f(r.p95), f(r.max), '|', f(r.phone), f(r.peak), '|', f(r.voices, 4, 0), f(r.open, 5, 2), f(r.cpuPct, 6, 2), '  horn bell pass crow kite myna sparrow doel clink:', r.thrown); } const l = await call('hear', 'paltan', 30, true); console.log('paltan low', f(l.avg), f(l.p10), f(l.p50), f(l.p95), f(l.max), '|', f(l.phone), f(l.peak), '|', f(l.voices, 4, 0), f(l.open, 5, 2), f(l.cpuPct, 6, 2)); }
    if (part === 'trains') for (const n of ['below', 'side', 'platform', 'track']) { const sec = n === 'platform' ? 44 : 30, r = await call('hear', n, sec); save('train-' + n, r.png); console.log(n.padEnd(10), 'avg', f(r.avg), 'max', f(r.max), 'phone', f(r.phone), 'peak', f(r.peak), 'voices', r.voices); console.log('   LUFS each half second:', (await call('course', n, sec)).join(' ')); }
    if (part === 'masks') { console.log('scene      what     m |   own  bed before  bed then | first: bands clear, best, 1-6 kHz mean | last of the burst'); for (const [n, w, d] of [['paltan', 'step', 15], ['paltan', 'walk', 15], ['paltan', 'shot', 100], ['paltan', 'shot6', 100], ['motijheel', 'step', 15], ['ramna', 'step', 15], ['stall', 'step', 15], ['room', 'step', 15], ['below', 'step', 15], ['below', 'shot', 100], ['platform', 'step', 15], ['track', 'step', 15]]) { const r = await call('over', n, w, d, n === 'below' || n === 'track' ? 14 : 12); console.log(n.padEnd(10), w.padEnd(6), f(d, 4, 0), '|', f(r.own), f(r.bedBefore), f(r.bedThen, 10), '|', f(r.firstClear, 3, 0), f(r.firstBest), f(r.firstMid), '|', f(r.thenClear, 3, 0), f(r.thenBest), f(r.thenMid)); } }
    if (part === 'loops') { for (const s of await call('seams')) console.log(s.id.padEnd(9), f(s.sec, 5, 2) + ' s', 'seam', f(s.seam), 'median', f(s.median), 'p99', f(s.p99), ' step', f(s.step, 6, 3), 'of max', f(s.maxStep, 6, 3), s.seam > s.p99 + 1.5 || s.step > s.maxStep ? '!!' : ''); for (const [n, beds] of [['paltan', true], ['ramna', true], ['stall', true], ['lake', true], ['room', true], ['paltan', false]]) console.log('comes round?', n, beds ? 'beds only' : 'all', JSON.stringify(await call('rounds', n, 90, beds))); }
    if (part === 'cost') for (const [n, low] of [['paltan', false], ['platform', false], ['room', false], ['platform', true]]) console.log(n, low ? 'low' : '', JSON.stringify(await call('cost', n, 40, low), (k, v) => (typeof v === 'number' ? +v.toFixed(4) : v)));
    if (part === 'build') { for (const r of await call('build')) console.log(JSON.stringify(r)); console.log(JSON.stringify(await call('bytes'))); }
    if (part === 'sheets') { const ids = await call('ids'); for (let i = 0; i < ids.length; i += 16) save('sheet' + i / 16, await call('sheet', ids.slice(i, i + 16))); }
    if (part.startsWith('wav:')) { const n = part.slice(4), sec = 30, d = Buffer.from(await call('wav', n, sec), 'base64'), h = Buffer.alloc(44); h.write('RIFF'); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); fs.writeFileSync(path.join(out, n + '.wav'), Buffer.concat([h, d])); }
    console.log('   ', ((Date.now() - t0) / 1000).toFixed(1), 's so far');
  }
} finally { clearTimeout(kill); await b.close(); }
