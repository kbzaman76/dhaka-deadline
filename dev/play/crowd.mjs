/** The people on the footpaths in the real game: walks among them, then shoots into the air: node dev/play/crowd.mjs <outdir> (needs npx vite --config vite.city.config.ts) env PORT, Q, AREA */
import puppeteer from 'puppeteer-core';
const out = process.argv[2], sleep = (ms) => new Promise((r) => setTimeout(r, ms)), Q = process.env.Q ?? 'mid';
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 300)); });
  await p.evaluateOnNewDocument(() => Object.defineProperty(navigator, 'language', { value: 'bn-BD' }));
  const t0 = Date.now(); await p.goto('http://127.0.0.1:' + (process.env.PORT ?? 5174) + '/?q=' + Q, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.game && window.__stats, { timeout: 60000 }); console.log(Q, 'loaded after', Date.now() - t0);
  await p.evaluate((a) => { const s = game.ui.settings; s.lang = 'bn'; game.applySettings?.(s); game.play(a); }, process.env.AREA ?? 'paltan'); await p.waitForFunction(() => game.id && game.playing, { timeout: 20000 });
  const poke = (q) => p.evaluate((q) => fetch(`/__poke?id=${game.id}&safe=1&` + new URLSearchParams(q)).then((r) => r.text()), q);
  const stats = (n) => p.evaluate((n) => JSON.stringify({ n, people: game.d.people?.stats, moods: game.d.people?.who().reduce((m, w) => (m[w.mood] = (m[w.mood] ?? 0) + 1, m), {}), s: window.__stats }), n).then((s) => console.log(s.slice(0, 420)));
  await poke({ time: 280 }); await sleep(5000);
  for (const i of [1, 2]) { // stand a few metres from a group, looking at it
    const at = await p.evaluate(() => { const w = game.d.people.who().filter((q) => q.fade > 0.9); let best = null; for (const a of w) { const n = w.filter((q) => Math.hypot(q.x - a.x, q.z - a.z) < 9).length; if (!best || n > best.n) best = { n, x: a.x, y: a.y, z: a.z, yaw: a.yaw }; } return best; });
    if (!at) { console.log('nobody around'); break; }
    const x = at.x - Math.sin(at.yaw) * 7, z = at.z - Math.cos(at.yaw) * 7; await poke({ x, z, y: at.y, time: 280 }); await sleep(350);
    const look = () => p.evaluate((a) => { game.yaw = Math.atan2(game.me.x - a.x, game.me.z - a.z); game.pitch = -0.04; }, at); await look(); await sleep(1500); await look(); await sleep(100);
    await p.screenshot({ path: `${out}/${i}-crowd.png` }); await stats(i);
  }
  await p.evaluate(() => { game.pitch = 0.5; game.input.fire = true; }); await sleep(400); await p.evaluate(() => { game.input.fire = false; game.pitch = -0.04; }); await sleep(900); await p.screenshot({ path: `${out}/3-after-a-shot.png` }); await stats('shot');
  await sleep(2500); await p.screenshot({ path: `${out}/4-later.png` }); await stats('later');
} finally { await b.close(); }
