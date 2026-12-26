/** Shoots at the nearest bot in the real game and takes pictures of the time that moves: node dev/play/fight.mjs <outdir> (needs npx vite --config vite.city.config.ts) */
import puppeteer from 'puppeteer-core';
const out = process.argv[2], sleep = (ms) => new Promise((r) => setTimeout(r, ms)), W = +(process.env.W ?? 844), H = +(process.env.H ?? 390);
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: W, height: H, deviceScaleFactor: W < 1000 ? 2 : 1, hasTouch: W < 1000, isMobile: W < 1000 });
  p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 200)); });
  await p.goto('http://127.0.0.1:5174/?q=' + (process.env.Q ?? 'mid'), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.game && window.__stats, { timeout: 60000 });
  await p.evaluate(() => { const s = game.ui.settings; s.lang = 'bn'; game.applySettings?.(s); game.play('paltan'); }); await p.waitForFunction(() => game.id && game.playing, { timeout: 20000 });
  await p.evaluate(() => { window.log = []; const f = game.link.onMsg; game.link.onMsg = (m) => { if (['hit', 'hurt', 'kill', 'dead'].includes(m.t) && (m.t !== 'kill' || m.k === game.id)) log.push({ t: m.t, d: m.d ?? m.s, z: m.z, at: +performance.now().toFixed(0) }); f(m); }; });
  const poke = (q) => p.evaluate((q) => fetch(`/__poke?id=${game.id}&` + new URLSearchParams(q)).then((r) => r.text()), q); let shots = 0;
  for (let round = 0; round < 14 && shots < 6; round++) {
    const to = await p.evaluate((D) => { // a place DIST metres from a walking bot with nothing in between
      const c = game.d.map.col, l = [...game.remotes.values()].filter((r) => r.ch || r.dist > 0).sort(() => Math.random() - 0.5);
      for (const r of l) { if (!r.x || r.flags & 0x40) continue; for (let k = 0; k < 16; k++) { const a = k * 0.4, x = r.x + Math.cos(a) * D, z = r.z + Math.sin(a) * D, y = c.ground(x, z, r.y + 1.2); if (Math.abs(y - r.y) > 0.6 || !c.clear(x, y + 1.5, z, r.x, r.y + 1.2, r.z)) continue; const q = { x, z }; if (c.resolve(q, y, 1.7, 0.5, 0.4)) continue; return { x, z, y: y + 0.5, id: r.id }; } }
      return null; }, +(process.env.DIST ?? 9));
    if (!to) { await sleep(300); continue; }
    await poke({ x: to.x, z: to.z, y: to.y, time: 200 }); await sleep(250);
    await p.evaluate((id) => { game.crouchOn = false; const n0 = log.length; clearInterval(window.aim); window.aim = setInterval(() => { const r = game.remotes.get(id), m = game.me; if (!r) return; const dx = r.x - m.x, dz = r.z - m.z; game.yaw = Math.atan2(-dx, -dz); const d = Math.hypot(dx, dz); const c = game.camPos; game.yaw = Math.atan2(-(r.x - c.x), -(r.z - c.z)); game.pitch = Math.atan2(r.y + 1.1 - c.y, Math.hypot(r.x - c.x, r.z - c.z)); game.input.fire = (performance.now() / 160 | 0) % 2 === 0; game.input.firePressed = game.input.fire; }, 8); }, to.id);
    const n0 = await p.evaluate(() => log.length), t0 = Date.now();
    while (Date.now() - t0 < 4200) { const n = await p.evaluate(() => log.length); if (n > n0) { await sleep(180); await p.screenshot({ path: `${out}/f${shots++}.png` }); console.log(JSON.stringify(await p.evaluate(() => log.splice(0)))); await sleep(500); if (shots % 2 === 0) break; } await sleep(30); }
    await p.evaluate(() => { clearInterval(window.aim); game.input.fire = false; });
    if (await p.evaluate(() => game.phase === 'dead')) break;
  }
  console.log('stats', await p.evaluate(() => JSON.stringify(window.__stats)));
} finally { await b.close(); }
