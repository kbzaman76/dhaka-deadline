/** Pictures of the UI bench a moment after an event: node dev/hud-shot.mjs <outdir> 844x390 name="query|ev[:arg],ev|ms" ... */
import puppeteer from 'puppeteer-core';
const [out, size, ...rest] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
try {
  for (const r of rest) {
    const i = r.indexOf('='), [q, ev = '', ms = '300'] = r.slice(i + 1).split('|'), p = await b.newPage(); await p.setViewport({ width: w, height: h, deviceScaleFactor: w < 1000 ? 2 : 1 });
    p.on('pageerror', (e) => console.log(r.slice(0, i), 'ERROR', e.message));
    await p.goto('http://127.0.0.1:5173/dev/ui.html?' + q, { waitUntil: 'load' }); await new Promise((f) => setTimeout(f, 900));
    for (const e of ev.split(',').filter(Boolean)) { await p.evaluate((a) => window.ev(...a.split(':')), e); await new Promise((f) => setTimeout(f, 110)); }
    await new Promise((f) => setTimeout(f, +ms)); await p.screenshot({ path: `${out}/${r.slice(0, i)}.png` }); await p.close();
  }
} finally { await b.close(); }
