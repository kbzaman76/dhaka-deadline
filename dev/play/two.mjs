const D = (process.env.OUT ?? '.try') + '/';
import puppeteer from 'file:///C:/Users/KB%20ZAMAN/AppData/Local/Claude-Data/claude_pzs8sxrjxfjjc/scratch-workspaces/efc4d946-f485-4e62-825d-988d77e5ae0f/a2521a17-a092-4670-aa7e-3583ee008ea6/scratch-2026-12-26-a5f2bc/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
export default async ({ page, sleep, browser }) => {
  const b2 = await puppeteer.launch({ executablePath: browser.process().spawnfile, headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'] });
  try {
  const b = await b2.newPage(); await b.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true });
  await b.goto('http://127.0.0.1:5173/?q=low', { waitUntil: 'load' });
  for (const p of [page, b]) await p.waitForFunction(() => window.game && window.__stats, { timeout: 30000 });
  // the drop is steered so both land together
  const go = (p, n) => p.evaluate((n) => { const g = window.game; g.ui.settings.name = n; g.play('tea'); const iv = setInterval(() => { if (g.phase !== 'para') { if (g.phase === 'alive') { clearInterval(iv); g.ui.touch.mz = 0; } return; } const tx = 120, tz = -96; g.yaw = Math.atan2(-(tx - g.me.x), -(tz - g.me.z)); g.ui.touch.mz = Math.hypot(tx - g.me.x, tz - g.me.z) > 3 ? 1 : 0; }, 50); }, n);
  await Promise.all([go(page, 'Rafi'), go(b, 'Mitu')]);
  await Promise.all([page, b].map((p) => p.waitForFunction(() => window.game.phase === 'alive', { timeout: 25000 })));
  await sleep(600);
  const pos = (p) => p.evaluate(() => ({ id: game.id, x: game.me.x, y: game.me.y, z: game.me.z }));
  const A = await pos(page), B = await pos(b);
  const see = await page.evaluate((id) => { const r = game.remotes.get(id); return r && { name: r.name, x: r.x, y: r.y, z: r.z, ch: !!r.ch }; }, B.id);
  console.log('A', JSON.stringify(A), 'B', JSON.stringify(B), 'A sees B at', JSON.stringify(see));
  await page.evaluate((B) => { const g = game; g.yaw = Math.atan2(-(B.x - g.me.x), -(B.z - g.me.z)); g.pitch = -0.05; }, B);
  await b.evaluate((A) => { const g = game; g.yaw = Math.atan2(-(A.x - g.me.x), -(A.z - g.me.z)); }, A);
  await sleep(500); await page.screenshot({ path: D + 'two-a.png' }); await b.screenshot({ path: D + 'two-b.png' });
  } finally { await b2.close(); }
};
