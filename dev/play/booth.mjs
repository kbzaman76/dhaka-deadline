/** Plays the time booth in the real game: node dev/play/booth.mjs <outdir> (needs npx vite --config vite.city.config.ts) */
import puppeteer from 'puppeteer-core';
const out = process.argv[2], sleep = (ms) => new Promise((r) => setTimeout(r, ms)), W = +(process.env.W ?? 844), H = +(process.env.H ?? 390);
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: W, height: H, deviceScaleFactor: W < 1000 ? 2 : 1, hasTouch: W < 1000, isMobile: W < 1000 });
  p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 200)); });
  const t0 = Date.now(); await p.evaluateOnNewDocument(() => { if (!localStorage.getItem('deadline.settings')) localStorage.setItem('deadline.settings', JSON.stringify({ lang: 'bn' })); }); await p.goto('http://127.0.0.1:5174/?q=' + (process.env.Q ?? 'mid'), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.game && window.__stats, { timeout: 60000 }); console.log('loaded after', Date.now() - t0, 'ms');
  await p.evaluate(() => { const s = game.ui.settings; s.lang = 'bn'; localStorage.setItem('deadline.settings', JSON.stringify({ ...JSON.parse(localStorage.getItem('deadline.settings') || '{}'), lang: 'bn' })); }); await p.screenshot({ path: out + '/menu.png' });
  await p.evaluate(() => game.play('paltan')); await p.waitForFunction(() => game.id && game.playing, { timeout: 20000 });
  const poke = (q) => p.evaluate((q) => fetch(`/__poke?id=${game.id}&safe=1&` + new URLSearchParams(q)).then((r) => r.text()), q);
  const near = +(process.env.BOOTH ?? 13), at = await p.evaluate((n) => { const z = game.d.map.city.booths[n - 1]; const f = (d, s) => [z.x - Math.sin(z.yaw) * d + Math.cos(z.yaw) * s, z.z - Math.cos(z.yaw) * d - Math.sin(z.yaw) * s]; return { z, far: f(9, 9), near: f(1.35, 0.5) }; }, near);
  const look = (dx = 0) => p.evaluate((z, dx) => { game.yaw = Math.atan2(game.me.x - z.x, game.me.z - z.z) + dx; game.pitch = -0.06; }, at.z, dx);
  const say = (t) => p.evaluate(() => ({ phase: game.phase, clock: +game.clock.toFixed(1), hand: game.hand, view: game.hud.booth, touch: +game.pose.touch?.toFixed(2), blip: game.hud.blips.filter((b) => b.kind === 'booth').length, at: [+game.me.x.toFixed(1), +game.me.z.toFixed(1)] })).then((s) => console.log(t, JSON.stringify(s)));
  await poke({ x: at.far[0], z: at.far[1], time: 130 }); await sleep(700); await p.waitForFunction(() => game.phase === 'alive', { timeout: 8000 }).catch(() => {});
  await poke({ time: 61.5 }); await look(0.1); await sleep(2300); await look(0.1); await say('called'); await p.screenshot({ path: out + '/a-call.png' });
  await poke({ x: at.near[0], z: at.near[1], time: 90 }); await sleep(500); await look(); await sleep(300); await say('rich'); await p.screenshot({ path: out + '/b-rich.png' });
  await poke({ time: 38 }); await sleep(400); await say('ready'); await p.screenshot({ path: out + '/c-ready.png' });
  await p.evaluate(() => game.action('pick')); await sleep(1500); await look(0.75); await sleep(900); await say('hand on'); await p.screenshot({ path: out + '/d-hand.png' });
  await sleep(4200); await say('done'); await look(); await p.screenshot({ path: out + '/e-done.png' });
  await poke({ time: 40 }); await sleep(500); await say('used'); await p.screenshot({ path: out + '/f-used.png' });
  console.log('stats', await p.evaluate(() => JSON.stringify(window.__stats)));
} finally { await b.close(); }
