export default async ({ page, sleep, shot }) => {
  const D = (process.env.OUT ?? '.try') + '/';
  const btn = await page.evaluateHandle(() => [...document.querySelectorAll('button')].find((q) => /PLAY|খেলা শুরু/.test(q.textContent)));
  const bb = await btn.asElement().boundingBox(); await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
  const st = () => page.evaluate(() => { const s = window.__stats; return { p: s.phase, l: s.link, id: s.id, c: Math.round(s.clock), n: s.remotes }; });
  let prev = ''; const t0 = Date.now(); let pic = 0;
  for (let i = 0; i < 82; i++) { await sleep(400); const s = await st(); const k = s.p + s.l + s.id; if (k !== prev) { console.log(Date.now() - t0, JSON.stringify(s)); prev = k; } if (s.l === 'lost' && !pic) { pic = 1; await sleep(500); await page.screenshot({ path: D + 'lost.png' }); } }
  console.log('end', JSON.stringify(await st()));
};
