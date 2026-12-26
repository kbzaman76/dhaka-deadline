/** Looks at public reference photos (never stored in the game): node dev/metro-ref.mjs <outdir> <Wikimedia Commons file name>... One contact sheet per four files. */
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync } from 'node:fs';
const [out, tag, ...files] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => existsSync(p));
const b = await puppeteer.launch({ executablePath: exe, headless: 'new', args: ['--window-size=1500,1100'] });
try {
  for (let i = 0; i < files.length; i += 4) {
    const p = await b.newPage(); await p.setViewport({ width: 1500, height: 1100 });
    await p.setContent('<body style="margin:0;display:grid;grid-template-columns:1fr 1fr;gap:4px;background:#222">' + files.slice(i, i + 4).map((f) => `<div style="color:#fff;font:12px sans-serif;height:545px;overflow:hidden"><img style="width:100%;height:525px;object-fit:contain" src="https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f)}?width=960">${f}</div>`).join('') + '</body>');
    await p.waitForFunction(() => [...document.images].every((m) => m.complete), { timeout: 30000 }).catch(() => {});
    await p.screenshot({ path: `${out}/${tag}${i / 4}.png` }); console.log(tag + i / 4, await p.evaluate(() => [...document.images].map((m) => m.naturalWidth).join())); await p.close();
  }
} finally { await b.close(); }
