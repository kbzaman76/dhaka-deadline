/**
 * Everything the Dhaka environment downloads on top of tools/build-nature.mjs:
 *   public/tex/city-{asphalt,concrete,paver,unipave,brick,wear}.webp   street surfaces, 512 px
 *   public/tex/city-leaf.webp                                          leaves of the city's trees, flowers, paint swatches
 *   public/models/city-trees.glb                                       trees, hedges, flower beds; 2 LODs each (meshopt)
 * node tools/build-city-nature.mjs [ground] [leaf] [model]
 * Mango, banyan, palms and bush are taken over from public/models/nature.glb.
 */
import fs from 'node:fs';
import sharp from 'sharp';
import puppeteer from 'puppeteer-core';

const only = process.argv.slice(2), want = (k) => !only.length || only.includes(k), size = (f) => console.log(f, (fs.statSync(f).size / 1024).toFixed(0), 'KB');
if (want('ground')) {
  const { cityGround } = await import('./city/ground.mjs');
  for (const t of cityGround()) { const f = `public/tex/city-${t.name}.webp`; await sharp(t.data, { raw: { width: t.w, height: t.h, channels: t.ch } }).webp({ quality: t.quality, alphaQuality: 40, effort: 6, exact: true }).toFile(f); size(f); }
}
if (want('leaf')) {
  const { paintLeaves } = await import('./city/leaves.mjs'), b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const page = await b.newPage(); page.on('pageerror', (e) => console.log('[paint]', e));
    const { url, under } = await page.evaluate(paintLeaves), px = (u) => sharp(Buffer.from(u.split(',')[1], 'base64')).ensureAlpha().raw().toBuffer(), a = await px(url), u = await px(under);
    for (let i = 0; i < a.length; i += 4) { const k = a[i + 3] / 255; for (let c = 0; c < 3; c++) a[i + c] = Math.round(a[i + c] * k + u[i + c] * (1 - k)); } // transparent texels carry the dark leaf mass, so crowns never get a light fringe
    await sharp(a, { raw: { width: 1024, height: 1024, channels: 4 } }).webp({ quality: 56, alphaQuality: 60, effort: 6, exact: true }).toFile('public/tex/city-leaf.webp'); size('public/tex/city-leaf.webp');
  } finally { await b.close(); }
}
if (want('model')) { const { buildTrees } = await import('./city/trees.mjs'); await buildTrees('public/models/nature.glb', 'public/models/city-trees.glb'); size('public/models/city-trees.glb'); }
