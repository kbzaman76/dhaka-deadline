/** Pictures of dev pages: node dev/shot.mjs <outdir> name1=/dev/city.html?area=tsc name2=... [--size=1280x720]. Waits for window.__ready (or 3 s), prints console errors and window.__stats. */
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync } from 'node:fs';
const [out, ...rest] = process.argv.slice(2), size = (rest.find((r) => r.startsWith('--size=')) ?? '--size=1280x720').slice(7).split('x').map(Number), base = process.env.BASE ?? 'http://127.0.0.1:5173';
mkdirSync(out, { recursive: true });
const exe = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && existsSync(p));
const b = await puppeteer.launch({ executablePath: exe, headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', `--window-size=${size}`] });
try {
  for (const r of rest.filter((q) => !q.startsWith('--'))) {
    const i = r.indexOf('='), name = r.slice(0, i), p = await b.newPage(); await p.setViewport({ width: size[0], height: size[1] });
    p.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warn' || t.startsWith('city')) console.log(`[${name}] ${t.slice(0, 400)}`); }); p.on('pageerror', (e) => console.log(`[${name}] ERROR ${e.message}`));
    await p.goto(base + r.slice(i + 1), { waitUntil: 'domcontentloaded', timeout: 40000 });
    await p.waitForFunction(() => window.__ready, { timeout: 40000 }).catch(() => console.log(`[${name}] not ready after 40 s`));
    await new Promise((q) => setTimeout(q, 900));
    await p.screenshot({ path: `${out}/${name}.png` });
    console.log(name, await p.evaluate(() => JSON.stringify(window.__stats ?? null))); await p.close();
  }
} finally { await b.close(); }
