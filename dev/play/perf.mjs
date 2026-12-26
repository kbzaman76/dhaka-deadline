/** Frame times in the real game at places all over Dhaka: node dev/play/perf.mjs [low|mid|high] [outdir]   env W, H, DPR, SLOW (cpu slowdown) */
import puppeteer from 'puppeteer-core';
const q = process.argv[2] ?? 'mid', out = process.argv[3], sleep = (ms) => new Promise((r) => setTimeout(r, ms)), W = +(process.env.W ?? 844), H = +(process.env.H ?? 390), dpr = +(process.env.DPR ?? (W < 1000 ? 2 : 1));
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
const SPOTS = [['Shahbagh', -330, -108, 1.6], ['TSC', -395, 165, 0.5], ['Ramna Batamul', -236, -196, 0.8], ['Baitul Mukarram plaza', 262, 160, -0.8], ['Paltan crossing', 176, 60, 0.3], ['Fakirapool lane', 470, -40, 2.4], ['Shapla Chattar', 594, 276, -1.1], ['Motijheel', 440, 220, -1.6], ['Shaheed Minar', -470, 330, 0.2], ['Topkhana road', 60, 60, -1.5]];
try {
  const p = await b.newPage(); await p.setViewport({ width: W, height: H, deviceScaleFactor: dpr, hasTouch: W < 1000, isMobile: W < 1000 }); p.on('pageerror', (e) => console.log('ERROR', e.message));
  if (process.env.SLOW) await p.emulateCPUThrottling(+process.env.SLOW);
  const t0 = Date.now(); await p.goto('http://127.0.0.1:5174/?q=' + q, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.game && window.__stats, { timeout: 90000 }); console.log(q, W + 'x' + H, 'dpr', dpr, 'page ready after', Date.now() - t0, 'ms');
  await p.evaluate(() => game.play('paltan')); await p.waitForFunction(() => game.id && game.playing, { timeout: 25000 }).catch(async () => { console.log('not in the match:', await p.evaluate(() => JSON.stringify({ phase: game.phase, id: game.id, link: __stats.link }))); throw new Error('no match'); });
  for (const [name, x, z, yaw] of SPOTS) {
    await p.evaluate((x, z) => fetch(`/__poke?id=${game.id}&safe=1&time=280&x=${x}&z=${z}`), x, z); await p.waitForFunction(() => game.phase === 'alive', { timeout: 6000 }).catch(() => {});
    await sleep(1300); let worst = null, sum = 0, n = 0;
    for (let k = 0; k < 4; k++) {
      const r = await p.evaluate((y) => new Promise((ok) => { game.yaw = y; game.pitch = -0.02; let last = 0, l = []; const f = (t) => { if (last) l.push(t - last); last = t; if (l.length < 45) requestAnimationFrame(f); else { l.sort((a, b) => a - b); ok({ med: l[22], p95: l[42], calls: __stats.calls, tris: __stats.tris, scale: __stats.scale }); } }; setTimeout(() => requestAnimationFrame(f), 160); }), yaw + k * 1.57);
      sum += r.med; n++; if (!worst || r.med > worst.med) worst = { ...r, k };
    }
    console.log(name.padEnd(22), 'mean', (sum / n).toFixed(1).padStart(5), 'ms  worst view', worst.med.toFixed(1).padStart(5), 'ms p95', worst.p95.toFixed(1).padStart(5), ' calls', worst.calls, ' tris', (worst.tris / 1000).toFixed(0) + 'k', ' scale', worst.scale);
    if (out) await p.screenshot({ path: `${out}/${q}-${name.replace(/\W+/g, '-').toLowerCase()}.png` });
  }
} finally { await b.close(); }
