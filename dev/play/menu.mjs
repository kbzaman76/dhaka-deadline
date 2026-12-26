/** Picture of the menu in the real game: node dev/play/menu.mjs <out.png> [url] */
import puppeteer from 'puppeteer-core';
const [out, url = 'http://127.0.0.1:5174/?q=mid'] = process.argv.slice(2), W = +(process.env.W ?? 844), H = +(process.env.H ?? 390);
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: W, height: H, deviceScaleFactor: W < 1000 ? 2 : 1, hasTouch: W < 1000, isMobile: W < 1000 }); p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.evaluateOnNewDocument((l) => localStorage.setItem('deadline.settings', JSON.stringify({ lang: l })), process.env.UILANG ?? 'bn');
  await p.goto(url, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__stats && window.__stats.phase === 'menu', { timeout: 60000 }); await new Promise((r) => setTimeout(r, 3500)); await p.screenshot({ path: out });
} finally { await b.close(); }
