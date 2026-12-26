const D = (process.env.OUT ?? '.try') + '/';
export default async ({ page, sleep }) => {
  await page.waitForFunction(() => window.game && window.__stats, { timeout: 30000 });
  const btn = await page.evaluateHandle(() => [...document.querySelectorAll('button')].find((q) => /PLAY|খেলা শুরু/.test(q.textContent)));
  await sleep(1300); await btn.click(); await sleep(1500); console.log('after click', await page.evaluate(() => JSON.stringify(window.__stats)), JSON.stringify(await page.evaluate(() => { const r = document.elementFromPoint(innerWidth - 150, innerHeight - 80); return r && r.className; }))); await page.screenshot({ path: D + 'k-play.png' });
  await page.waitForFunction(() => window.game.phase === 'alive', { timeout: 20000 });
  const s = () => page.evaluate(() => ({ x: game.me.x, z: game.me.z, y: game.me.y, c: game.me.crouch, inv: game.inv && { a: game.inv.active, g: game.inv.guns }, t: game.clock, modal: game.ui.modal, lock: !!document.pointerLockElement, ph: game.phase }));
  const k = page.keyboard; console.log('start', JSON.stringify(await s()));
  await k.down('KeyW'); await k.down('ShiftLeft'); await sleep(900); await k.up('ShiftLeft'); await k.up('KeyW'); console.log('W', JSON.stringify(await s()));
  await k.press('Space'); await sleep(200); console.log('jump', JSON.stringify(await s())); await sleep(700);
  await k.press('KeyC'); await sleep(250); console.log('crouch', JSON.stringify(await s())); await k.press('KeyC');
  await k.press('KeyB'); await sleep(400); await page.screenshot({ path: D + 'k-shop.png' }); await k.press('Digit1'); await sleep(150); await k.press('Digit1'); await sleep(400); console.log('buy', JSON.stringify(await s()));
  await k.press('KeyB'); await sleep(250); await k.press('KeyM'); await sleep(500); await page.screenshot({ path: D + 'k-map.png' }); await k.press('KeyM');
  await k.down('Tab'); await sleep(400); await page.screenshot({ path: D + 'k-tab.png' }); await k.up('Tab');
  await page.mouse.down(); await sleep(500); await page.mouse.up(); await page.mouse.down({ button: 'right' }); await sleep(600); await page.screenshot({ path: D + 'k-ads.png' }); await page.mouse.up({ button: 'right' }); console.log('fired', JSON.stringify(await s()));
  await k.press('Escape'); await sleep(400); await page.screenshot({ path: D + 'k-esc.png' });
};
