export default async ({ page, sleep }) => {
  // production build has no window.game: drive it through the page like a person, watch the sockets from outside
  const cdp = await page.createCDPSession(); await cdp.send('Network.enable');
  const ev = []; const t0 = Date.now(); let live = new Set();
  cdp.on('Network.webSocketCreated', (e) => { live.add(e.requestId); ev.push([Date.now() - t0, 'open', live.size]); });
  cdp.on('Network.webSocketClosed', (e) => { live.delete(e.requestId); ev.push([Date.now() - t0, 'close', live.size]); });
  let lastBin = 0, maxGap = 0; cdp.on('Network.webSocketFrameReceived', () => { const n = Date.now(); if (lastBin) maxGap = Math.max(maxGap, n - lastBin); lastBin = n; });
  await sleep(1500);
  const btn = await page.evaluateHandle(() => [...document.querySelectorAll('button')].find((q) => /PLAY|খেলা শুরু/.test(q.textContent)));
  const bb = await btn.asElement().boundingBox(); await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
  const st = () => page.evaluate(() => { const s = window.__stats; return { p: s.phase, l: s.link, id: s.id, c: Math.round(s.clock), fps: s.fps }; });
  let prev = ''; for (let i = 0; i < 62; i++) { await sleep(500); const s = await st(); const k = s.p + s.l + s.id; if (k !== prev) { ev.push([Date.now() - t0, 'state', JSON.stringify(s)]); prev = k; } }
  console.log(ev.map((e) => e.join(' ')).join('\n')); console.log('longest silence ms', maxGap, 'end', JSON.stringify(await st()));
};
