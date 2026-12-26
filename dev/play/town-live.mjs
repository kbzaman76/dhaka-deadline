/**
 * The city sound inside the real, running game: node dev/play/town-live.mjs [q]   (needs npx vite --config vite.city.config.ts)
 * Walks a fighter to a few places by /__poke, listens to the mixer's own output and times the frame call. Changes nothing for other players.
 */
import puppeteer from 'puppeteer-core';
const q = process.argv[2] ?? 'mid', sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 40000, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const kill = setTimeout(() => { console.log('TIMEOUT 80s'); b.close().finally(() => process.exit(2)); }, 80000);
try {
  const p = await b.newPage(); await p.setViewport({ width: 844, height: 390, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) console.log('console', m.text().slice(0, 200)); });
  await p.evaluateOnNewDocument(() => { const P = AudioContext.prototype, r = P.resume; window.__ctx = 0; P.resume = function () { window.__ctx++; return r.call(this); }; });
  await p.goto('http://127.0.0.1:5174/?q=' + q, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.game && window.__stats, { timeout: 60000 });
  await p.touchscreen.tap(420, 200); await p.evaluate(() => game.d.audio.unlock()); await sleep(500);
  const made = await p.evaluate(() => ({ ready: game.d.audio.debug.bank.ready, total: game.d.audio.debug.bank.total, MB: +(game.d.audio.debug.bank.bytes / 1048576).toFixed(1), ctx: game.d.audio.debug.ctx?.state })); console.log('sounds', JSON.stringify(made));
  await p.evaluate(() => {
    const e = game.d.audio.debug.engine, c = game.d.audio.debug.ctx, a = c.createAnalyser(), a2 = c.createAnalyser(); a.fftSize = a2.fftSize = 16384; e.master.connect(a); e.sfx.connect(a2); window.__m = { a, b: new Float32Array(16384), l: [] };
    setInterval(() => { a.getFloatTimeDomainData(__m.b); let s = 0; for (const v of __m.b) s += v * v; __m.l.push(10 * Math.log10(s / 16384 + 1e-12)); }, 330);
    const t = game.d.town, f = t.frame.bind(t); window.__t = []; t.frame = (...x) => { const s = performance.now(); f(...x); __t.push(performance.now() - s); };
  });
  const take = async (n, ms) => { await p.evaluate(() => { __m.l.length = 0; __t.length = 0; window.__c = Array.from(game.d.town.town?.count ?? []); }); await sleep(ms); const r = await p.evaluate(() => { const t = game.d.town.town, s = [...__t].sort((a, b) => a - b), l = [...__m.l].sort((a, b) => a - b); return { phase: game.phase, at: [game.me.x, game.me.y, game.me.z].map((v) => +v.toFixed(0)), dBFS: +l[l.length >> 1]?.toFixed(1), loudest: +l[l.length - 1]?.toFixed(1), voices: t?.use.n, peak: t?.use.peak, open: +t?.open.toFixed(2), due: t?.metro.due, thrown: t && Array.from(t.count).map((v, i) => v - (__c[i] ?? 0)).join(' '), hush: +(t ? (game.d.audio.debug.ctx.currentTime - Math.max(game.d.audio.debug.engine.loudAt, game.d.audio.debug.engine.stepAt)) : 0).toFixed(1), frames: s.length, ms: +(s.reduce((a, v) => a + v, 0) / s.length).toFixed(4), p99: +s[Math.floor(s.length * 0.99)].toFixed(2), worst: +s[s.length - 1].toFixed(2) }; }); console.log(n.padEnd(9), JSON.stringify(r)); return r; };
  await take('menu', 1500);
  await p.evaluate(() => game.play('paltan')); await p.waitForFunction(() => game.id && game.playing, { timeout: 20000 });
  const poke = (o) => p.evaluate((o) => fetch(`/__poke?id=${game.id}&safe=1&time=200&` + new URLSearchParams(o)).then((r) => r.text()), o);
  await take('falling', 1500);
  for (const [n, o] of [['paltan', { x: 138, z: 103 }], ['ramna', { x: -229, z: -216 }], ['platform', { x: 34, y: 17, z: 108 }]]) { await poke(o); await sleep(500); await take(n, 5500); }
  await poke({ x: -196, y: 16, z: 197 }); await sleep(600); let seen = false; for (let i = 0; i < 40 && !seen; i++) { await sleep(500); const d = await p.evaluate(() => game.d.town.town.metro.due); if (d < 9) { seen = true; await take('track ' + d, 1500); } } if (!seen) console.log('no train in time');
  await p.evaluate(() => game.d.audio.mute(true)); await sleep(700); await take('muted', 1200); await p.evaluate(() => { game.d.audio.mute(false); game.d.audio.setVolume(0.5, 0.7); }); await sleep(500); await take('half vol', 2000);
} finally { clearTimeout(kill); await b.close(); }
