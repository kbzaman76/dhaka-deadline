// one still per area from eye height, using a free camera over the real scene
const D = (process.env.OUT ?? '.try') + '/';
export default async ({ page, sleep }) => {
  await page.waitForFunction(() => window.game && window.__stats, { timeout: 30000 });
  await page.evaluate(() => { document.querySelector('.kui').style.display = 'none'; });
  const areas = await page.evaluate(async () => { const { AREAS } = await import('/shared/map/index.ts'); return AREAS.map((a) => [a.id, a.x, a.z, a.r]); });
  for (const [id, x, z, r] of areas) {
    await page.evaluate(([x, z, r]) => {
      const g = window.game, m = g.d.map; let best = null, bs = -1;
      for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283, d = r * (0.55 + (i % 4) * 0.15), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, y = m.terrain.height(px, pz); if (y < 0.6 || m.col.ground(px, pz, 200) - y > 0.2) continue; const h = m.col.raycast(px, y + 2.2, pz, (x - px) / d, 0, (z - pz) / d, d), s = (h ? h.dist : d) + (y > 1 ? 1 : 0); if (s > bs) { bs = s; best = [px, y + 2.4, pz]; } }
      g.__free = best; const cam = g.d.camera;
      if (!g.__hook) { g.__hook = true; const rn = g.d.renderer, o = rn.render.bind(rn); rn.render = (s, c) => { if (g.__free && c === cam) { cam.position.set(...g.__free); cam.lookAt(g.__at[0], g.__free[1] + 0.6, g.__at[1]); cam.fov = 62; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); g.d.env.update(0.016, cam.position, cam); g.d.structures.update(cam.position); } o(s, c); }; }
      g.__at = [x, z];
    }, [x, z, r]);
    await sleep(900); await page.screenshot({ path: D + 'area-' + id + '.jpg', type: 'jpeg', quality: 80 });
  }
};
