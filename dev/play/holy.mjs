/** The mosque in the real game: walks into the garden, tries to shoot and to throw there, towards it and from the sky: node dev/play/holy.mjs <outdir> (needs npx vite --config vite.city.config.ts) */
import puppeteer from 'puppeteer-core';
const out = process.argv[2], sleep = (ms) => new Promise((r) => setTimeout(r, ms)), W = +(process.env.W ?? 844), H = +(process.env.H ?? 390);
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: W, height: H, deviceScaleFactor: W < 1000 ? 2 : 1, hasTouch: W < 1000, isMobile: W < 1000 });
  p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 200)); });
  await p.evaluateOnNewDocument(() => Object.defineProperty(navigator, 'language', { value: 'bn-BD' }));
  await p.goto('http://127.0.0.1:' + (process.env.PORT ?? 5174) + '/?q=' + (process.env.Q ?? 'mid'), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.game && window.__stats, { timeout: 60000 });
  await p.evaluate(() => { const s = game.ui.settings; s.lang = 'bn'; game.applySettings?.(s); game.play('paltan'); }); await p.waitForFunction(() => game.id && game.playing, { timeout: 20000 });
  const poke = (q) => p.evaluate((q) => fetch(`/__poke?id=${game.id}&` + new URLSearchParams(q)).then((r) => r.text()), q);
  const look = (x, y, z) => p.evaluate((x, y, z) => { const m = game.me, dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz); game.yaw = Math.atan2(-dx, -dz); game.pitch = Math.atan2(y - m.y - 1.5, d); }, x, y, z);
  const state = () => p.evaluate(() => ({ at: [game.me.x, game.me.y, game.me.z].map((v) => +v.toFixed(1)), phase: game.phase, para: game.me.para, mag: game.inv?.guns.map((g) => g && g[1]), frag: game.inv?.frag, toast: [...document.querySelectorAll('.to')].map((e) => e.textContent), notice: [...document.querySelectorAll('.nt, .notice, .not')].map((e) => e.textContent).join('|').slice(0, 120), blocked: game.hud.blocked, holy: game.hud.holy }));
  const shot = async (n) => { await p.screenshot({ path: `${out}/${n}.png` }); console.log(n, JSON.stringify(await state())); };
  const at = async (x, z, y) => { const g = y ?? await p.evaluate((x, z) => game.d.map.col.ground(x, z, 3), x, z); await poke({ x, z, y: g, time: 250, frag: 2, smoke: 2 }); await sleep(500); };
  const pull = async (ms) => { await p.evaluate(() => { game.input.fire = true; }); await sleep(ms); };
  const let_go = () => p.evaluate(() => { game.input.fire = false; });
  if (process.env.MEMO) { // the three memorial places: at it from outside, inside, away from it with it at the back
    for (const [id, x, z, tx, ty, tz, ix, iz] of [['minar', -413.2, 206, -413.2, 5, 236, -413.2, 219], ['leaders', -297, 150, -279.3, 4, 154.1, -287.5, 152], ['eidgah', -78, 109, -132, 3, 116, -96, 111]]) {
      await at(x, z); await look(tx, ty, tz); await sleep(500); await pull(350); await shot(id + '-1-at-it'); await let_go(); await sleep(2100);
      await look(2 * x - tx, 2, 2 * z - tz); await sleep(200); await pull(350); await shot(id + '-2-back'); await let_go(); await sleep(300);
      await at(ix, iz); await look(tx, ty, tz); await sleep(700); await shot(id + '-3-inside');
    }
    console.log('stats', await p.evaluate(() => JSON.stringify(window.__stats))); await b.close(); process.exit(0);
  }
  if (!process.env.AIR) {
  const spot = await p.evaluate(() => { const c = game.d.map.col; let best = null; // the farthest place in the street with a free view of it
    for (let i = 0; i < 180; i++) for (let r = 40; r < 130; r += 6) { const x = 222.7 + Math.cos(i / 28.6) * r, z = 141.7 + Math.sin(i / 28.6) * r; if (Math.abs(x) > 690 || Math.abs(z) > 345) continue; const y = c.ground(x, z, 3); if (c.ground(x, z, 60) - y > 0.1) continue;
      const dx = 222.7 - x, dy = 12 - y - 1.5, dz = 141.7 - z, l = Math.hypot(dx, dy, dz), h = c.raycast(x, y + 1.5, z, dx / l, dy / l, dz / l, l); if (!h) continue; const hx = x + dx / l * h.dist, hz = z + dz / l * h.dist; if (Math.abs(hx - 222.7) < 12 && Math.abs(hz - 141.7) < 14 && (!best || r > best.r)) best = { x, z, r }; }
    return best; }); console.log('free view from', JSON.stringify(spot));
  await at(spot.x, spot.z); await look(222.7, 12, 141.7); await sleep(600); await shot('1-from-the-street'); await pull(500); await shot('2-fires-at-it'); await let_go(); await sleep(1500);
  await at(221, 109); await look(222.7, 6, 141); await p.evaluate(() => game.nade?.('frag')); await sleep(250); await shot('3-throws'); await sleep(1500);
  await at(222.7, 121.8); await look(222.7, 6, 141); await sleep(500); await shot('4-in-the-garden'); await sleep(2600); await pull(500); await shot('5-fires-in-there'); await let_go();
  await look(222.7, 3, 60); await sleep(300); await pull(400); await shot('6-fires-out'); await let_go(); await sleep(300);
  await at(222.7, 80); await look(222.7, 3, 30); await sleep(300); await pull(500); await shot('7-away-from-it-works'); await let_go();
  }
  await poke({ x: 226, z: 140, y: 85, para: 1, time: 250 }); await sleep(120); await p.evaluate(() => { game.me.para = true; game.me.grounded = false; game.me.y = 85; game.setPhase('para'); }); await look(222.7, 0, 141.7); await sleep(1200); await shot('8-in-the-air-above');
  await p.evaluate(() => { window.hold = setInterval(() => { const m = game.me; game.yaw = Math.atan2(-(222.7 - m.x), -(141.7 - m.z)); }, 30); }); await sleep(3500); await shot('9-drifts-off');
  for (let i = 0; i < 40 && await p.evaluate(() => game.me.para); i++) await sleep(300); await p.evaluate(() => clearInterval(window.hold)); await shot('10-landed');
  console.log('stats', await p.evaluate(() => JSON.stringify(window.__stats)));
} finally { await b.close(); }
