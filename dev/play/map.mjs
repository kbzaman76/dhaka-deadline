/** Does one find oneself on the map? Opens it, waits, goes back to me, drags away: node dev/play/map.mjs <outdir> (needs npx vite --config vite.city.config.ts) env PORT, W, H */
import puppeteer from 'puppeteer-core';
const out = process.argv[2], sleep = (ms) => new Promise((r) => setTimeout(r, ms)), W = +(process.env.W ?? 844), H = +(process.env.H ?? 390);
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: W, height: H, deviceScaleFactor: W < 1000 ? 2 : 1, hasTouch: W < 1000, isMobile: W < 1000 });
  p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 200)); });
  await p.evaluateOnNewDocument(() => Object.defineProperty(navigator, 'language', { value: 'bn-BD' }));
  await p.goto('http://127.0.0.1:' + (process.env.PORT ?? 5174) + '/?q=mid', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.game && window.__stats, { timeout: 60000 });
  await p.evaluate(() => { const s = game.ui.settings; s.lang = 'bn'; game.applySettings?.(s); game.play('paltan'); }); await p.waitForFunction(() => game.id && game.playing, { timeout: 20000 });
  await p.evaluate(() => fetch(`/__poke?id=${game.id}&safe=1&x=-274.3&z=-155.6&time=200`)); await sleep(1200);
  const shot = async (n) => { await p.screenshot({ path: `${out}/${n}.png` }); console.log(n); };
  await shot('0-mini'); await p.evaluate(() => { game.ui.action?.('map') ?? game.action?.('map'); }); await sleep(260); await shot('1-opens'); await sleep(1500); await shot('2-open');
  const me = await p.$('.bm-live .bm-me, .bm-me'), r = await me.boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await sleep(1600); await shot('3-to-me');
  const q = await (await p.$('.bm-live')).boundingBox(), x = q.x + q.width / 2, y = q.y + q.height / 2; await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 8; i++) await p.mouse.move(x - i * q.width * 0.055, y - i * 12); await p.mouse.up(); await sleep(500); await shot('4-dragged-away');
} finally { await b.close(); }
