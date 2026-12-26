/** Do the big clock, the arm and my row in the ranking always say the same? Counts frames: node dev/play/same-clock.mjs (needs npx vite --config vite.city.config.ts) */
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: 844, height: 390, deviceScaleFactor: 1, hasTouch: true, isMobile: true }); p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.goto('http://127.0.0.1:5174/?q=low', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.game && window.__stats, { timeout: 60000 });
  await p.evaluate(() => game.play('paltan')); await p.waitForFunction(() => game.id && game.phase === 'alive', { timeout: 40000 });
  const poke = (q) => p.evaluate((q) => fetch(`/__poke?id=${game.id}&` + new URLSearchParams(q)).then((r) => r.text()), q);
  await p.evaluate(() => {
    window.R = { frames: 0, arm: 0, row: 0, worst: 0, eg: [] };
    const read = (s) => { const m = /^(\d+):(\d+)/.exec(s ?? ''); return m ? +m[1] * 60 + +m[2] : null; };
    const f = () => {
      requestAnimationFrame(f); if (game.phase !== 'alive') return;
      const big = Math.floor(game.ui.clock < 30 ? game.ui.clock : Math.ceil(game.ui.clock - 0.001)), arm = game.ch.clock.sec, row = read([...document.querySelectorAll('.lead .self, .lead .me')].map((e) => e.lastElementChild.textContent)[0]);
      R.frames++; const d = Math.abs(arm - big); if (d) { R.arm++; R.worst = Math.max(R.worst, d); if (R.eg.length < 5) R.eg.push([big, arm, row]); } if (row !== null && row !== big) R.row++; R.last = [big, arm, row];
    }; f();
  });
  for (const t of [200, 260, 90, 400, 45, 28, 120]) { await poke({ time: t }); await new Promise((r) => setTimeout(r, 1800)); console.log(t, await p.evaluate(() => JSON.stringify(R.last))); }
  console.log(await p.evaluate(() => JSON.stringify(R)));
} finally { await b.close(); }
