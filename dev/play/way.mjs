/** Can one find a time booth? Pictures with plenty of time, a low clock and under a minute, towards it and away from it: node dev/play/way.mjs <outdir> (needs npx vite --config vite.city.config.ts) env PORT, AREA, Q, W, H, SKIP booths, DIST metres */
import puppeteer from 'puppeteer-core';
const out = process.argv[2], sleep = (ms) => new Promise((r) => setTimeout(r, ms)), W = +(process.env.W ?? 844), H = +(process.env.H ?? 390);
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: W, height: H, deviceScaleFactor: W < 1000 ? 2 : 1, hasTouch: W < 1000, isMobile: W < 1000 });
  p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 200)); });
  await p.evaluateOnNewDocument(() => Object.defineProperty(navigator, 'language', { value: 'bn-BD' }));
  await p.goto('http://127.0.0.1:' + (process.env.PORT ?? 5174) + '/?q=' + (process.env.Q ?? 'mid'), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.game && window.__stats, { timeout: 60000 });
  await p.evaluate((a) => { const s = game.ui.settings; s.lang = 'bn'; game.applySettings?.(s); game.play(a); }, process.env.AREA ?? 'paltan'); await p.waitForFunction(() => game.id && game.playing, { timeout: 20000 });
  const poke = (q) => p.evaluate((q) => fetch(`/__poke?id=${game.id}&safe=1&` + new URLSearchParams(q)).then((r) => r.text()), q);
  // a place in the street some 45 m from a booth with a free view of it
  const at = await p.evaluate((skip, dist) => { const m = game.d.map, c = m.col; for (const z of m.city.booths.slice(skip)) for (const d of dist) for (const s of [0.9, -0.9, 0.5, -0.5]) {
    const a = z.yaw + s, x = z.x - Math.sin(a) * d, w = z.z - Math.cos(a) * d; if (Math.abs(x) > 640 || Math.abs(w) > 300 || m.city.ground.sd(m.city.ground.road, x, w) > 0) continue; const y = c.ground(x, w, 2);
    const dx = z.x - x, dy = z.y + 2 - y - 1.6, dz = z.z - w, l = Math.hypot(dx, dy, dz), h = c.raycast(x, y + 1.6, w, dx / l, dy / l, dz / l, l - 0.9); if (!h && y < 3) return { x, z: w, b: z, d }; } return null; }, +(process.env.SKIP ?? 0), process.env.DIST ? [+process.env.DIST] : [45, 38, 30]);
  console.log('booths', await p.evaluate(() => game.d.map.city.booths.length), 'from', JSON.stringify(at));
  const look = (o) => p.evaluate((z, o) => { game.yaw = Math.atan2(game.me.x - z.x, game.me.z - z.z) + o; game.pitch = 0.03; }, at.b, o);
  await poke({ x: at.x, z: at.z, time: 240 }); await sleep(900);
  for (const [n, t, o] of [['1-plenty', 240, 0.1], ['2-low', 85, 0.1], ['3-last-minute', 45, 0.1], ['4-behind-me', 45, 2.6], ['5-beside', 45, -0.9]]) {
    await poke({ x: at.x, z: at.z, time: t }); await look(o); await sleep(n[0] === '1' ? 2500 : 900); await look(o); await sleep(120); await p.screenshot({ path: `${out}/${n}.png` });
    console.log(n, await p.evaluate(() => JSON.stringify({ clock: +game.clock.toFixed(0), way: game.hud.way, ammo: game.inv?.ammo })));
  }
  await p.evaluate(() => game.ui.action?.('map') ?? game.action?.('map')); await sleep(900); await p.screenshot({ path: out + '/6-map.png' });
  console.log('stats', await p.evaluate(() => JSON.stringify(window.__stats)));
} finally { await b.close(); }
