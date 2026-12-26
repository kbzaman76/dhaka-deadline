/**
 * Takes the picture that stands behind the menu until the world is there: the menu's own scene without interface and fighter, small and soft, because it
 * travels inside index.html (tools/vite-city.mjs puts it there). Take it again when the place behind the menu has changed.
 *   node dev/play/cover.mjs <url of a dev server with the Dhaka map>
 */
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
const url = process.argv[2], b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await p.goto(url + '/?q=high', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => performance.getEntriesByName('dd-world').length, { timeout: 50000 });
  await p.addStyleTag({ content: '.kui>*{visibility:hidden!important}' });
  // `game` exists in development only. The clock of the camera's sway stands still in the middle
  await p.evaluate(() => { const g = window.game; g.d.scene.traverse((o) => { if (/holo|clock/i.test(o.name)) o.visible = false; }); const r = g.d.renderer.render.bind(g.d.renderer); g.d.renderer.render = (s, c) => { g.ch.root.removeFromParent(); r(s, c); }; Object.defineProperty(g, 'time', { get: () => 0, set() {} }); });
  await new Promise((r) => setTimeout(r, 1500));
  const s = await sharp(await p.screenshot()).resize(560).blur(1.4).webp({ quality: 45, effort: 6 }).toFile('src/prep/cover.webp'); console.log('src/prep/cover.webp', s.width, 'x', s.height, s.size, 'bytes');
} finally { await b.close(); }
