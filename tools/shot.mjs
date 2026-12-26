/**
 * Headless Chrome with the real GPU.
 *   node tools/shot.mjs <url-or-path> <out.png> [--w 1280] [--h 720] [--dsf 1] [--mobile] [--wait 1500] [--eval "js"] [--script steps.mjs]
 * --eval runs in the page (awaited) before the picture. --script default-exports async ({page, shot, sleep}) for multi-step runs.
 * Prints console errors and, when window.__stats exists, its JSON.
 */
import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const a = process.argv.slice(2), pos = [], o = {};
for (let i = 0; i < a.length; i++) {
  if (a[i].startsWith('--')) { const k = a[i].slice(2); o[k] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; } else pos.push(a[i]);
}
const [target, out = 'shot.png'] = pos;
const url = target.startsWith('http') ? target : 'http://127.0.0.1:5173/' + target.replace(/^\//, '');
const mobile = !!o.mobile;
const w = +(o.w ?? (mobile ? 844 : 1280)), h = +(o.h ?? (mobile ? 390 : 720));
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
const kill = setTimeout(() => { console.log('TIMEOUT 60s'); b.close().finally(() => process.exit(2)); }, 60000);
try {
  const page = await b.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: +(o.dsf ?? (mobile ? 2 : 1)), isMobile: mobile, hasTouch: mobile });
  page.on('console', (m) => { if (['error', 'warn'].includes(m.type()) || o.log) console.log(`[${m.type()}]`, m.text().slice(0, 600)); });
  page.on('pageerror', (e) => console.log('[pageerror]', String(e.stack || e).slice(0, 900)));
  page.on('requestfailed', (r) => console.log('[requestfailed]', r.url()));
  await page.goto(url, { waitUntil: 'load', timeout: 40000 });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const shot = (f = out) => page.screenshot({ path: f });
  await sleep(+(o.wait ?? 1500));
  if (o.eval) { const r = await page.evaluate(o.eval); if (r !== undefined) console.log('eval:', JSON.stringify(r)); await sleep(200); }
  if (o.script) await (await import(pathToFileURL(path.resolve(o.script)).href)).default({ page, shot, sleep, browser: b });
  else await shot();
  const st = await page.evaluate(() => globalThis.__stats && JSON.stringify(globalThis.__stats));
  if (st) console.log('stats:', st);
  console.log('saved', out);
} finally { clearTimeout(kill); await b.close(); }
