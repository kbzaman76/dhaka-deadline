/**
 * Builds everything the environment downloads:
 *   public/models/nature.glb      vegetation and rocks, 2 LODs each (meshopt)
 *   public/tex/env-*.webp         ground, water, cloud, tuft and foliage textures
 * node tools/build-nature.mjs <folder with raw fbx/ and tex/> [ground] [veg] [model]
 * Tree skeletons and crown layout come from the Quaternius "Ultimate Nature" pack (CC0); leaves, palms, bamboo, banyan,
 * bushes, rocks and all ground textures are generated here.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import puppeteer from 'puppeteer-core';
import { paintAtlases } from './nature/paint.mjs';
import { groundTextures } from './nature/ground.mjs';
import { buildModels } from './nature/models.mjs';

const RAW = process.argv[2];
if (!RAW || !fs.existsSync(path.join(RAW, 'fbx'))) { console.error('usage: node tools/build-nature.mjs <raw nature folder> [ground] [veg] [model]'); process.exit(1); }
const only = process.argv.slice(3);
const want = (k) => !only.length || only.includes(k);
fs.mkdirSync('public/tex', { recursive: true });
fs.mkdirSync('public/models', { recursive: true });
const size = (f) => `${f} ${(fs.statSync(f).size / 1024).toFixed(0)} KB`;

if (want('ground')) for (const [name, w, h, ch, data, opt] of groundTextures()) {
  const f = `public/tex/env-${name}.webp`;
  const img = sharp(data, { raw: { width: w, height: h, channels: ch } });
  if (name.startsWith('veg')) img.resize(1024, 1024, { kernel: 'cubic' }); // atlas layers share one size
  await img.webp({ quality: 82, alphaQuality: 70, effort: 6, exact: true, ...opt }).toFile(f);
  console.log(size(f));
}
if (want('veg')) {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const page = await b.newPage();
    page.on('pageerror', (e) => console.log('[paint]', e));
    const list = await page.evaluate(paintAtlases);
    for (const { name, w, h, url, under, q } of list) {
      const px = (u) => sharp(Buffer.from(u.split(',')[1], 'base64')).ensureAlpha().raw().toBuffer();
      const raw = await px(url);
      if (under) { const u = await px(under); for (let i = 0; i < raw.length; i += 4) { const a = raw[i + 3] / 255; for (let k = 0; k < 3; k++) raw[i + k] = Math.round(raw[i + k] * a + u[i + k] * (1 - a)); } } else dilate(raw, w, h);
      const f = `public/tex/env-${name}.webp`;
      await sharp(raw, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: q ?? 80, alphaQuality: 80, effort: 6, exact: true }).toFile(f);
      console.log(size(f));
    }
  } finally { await b.close(); }
  // bark from the pack, pulled toward the grey-brown of mango and rain-tree bark
  await sharp(path.join(RAW, 'tex/NormalTree_Bark.jpg')).resize(1024, 1024).modulate({ saturation: 0.5, brightness: 0.98 }).tint({ r: 172, g: 155, b: 132 })
    .linear(1.12, 14).ensureAlpha().webp({ quality: 66, effort: 6 }).toFile('public/tex/env-veg2.webp');
  console.log(size('public/tex/env-veg2.webp'));
}
if (want('model')) { await buildModels(RAW, 'public/models/nature.glb'); console.log(size('public/models/nature.glb')); }

/** Push leaf colour into the transparent texels so mip levels and filtering never pick up a dark fringe. */
function dilate(px, w, h) {
  const n = w * h;
  let front = [];
  const done = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (px[i * 4 + 3] > 100) { done[i] = 1; front.push(i); }
  if (!front.length) return;
  while (front.length) {
    const next = [];
    for (const i of front) {
      const x = i % w, y = (i / w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy;
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const k = Y * w + X;
        if (done[k]) continue;
        done[k] = 1; px[k * 4] = px[i * 4]; px[k * 4 + 1] = px[i * 4 + 1]; px[k * 4 + 2] = px[i * 4 + 2];
        next.push(k);
      }
    }
    front = next;
  }
}
