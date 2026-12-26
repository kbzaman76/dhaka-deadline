// plays for a while: drop, land, walk, look around, take pictures
const D = (process.env.OUT ?? '.try') + '/';
export default async ({ page, sleep }) => {
  const tag = process.env.TAG ?? 'm', area = process.env.AREA || null;
  await page.waitForFunction(() => window.game && window.__stats, { timeout: 30000 });
  await sleep(500);
  const st = () => page.evaluate(() => JSON.stringify(window.__stats));
  await page.evaluate((a) => window.game.play(a), area);
  await page.waitForFunction(() => window.game.playing, { timeout: 15000 });
  await sleep(1500);
  await page.screenshot({ path: D + tag + '1-drop.png' });
  console.log('drop', await st());
  await page.waitForFunction(() => window.game.phase !== 'para', { timeout: 30000 });
  await sleep(700);
  await page.screenshot({ path: D + tag + '2-land.png' });
  console.log('land', await st());
  await page.evaluate(() => { const t = window.game.ui.touch; t.mz = 1; t.sprint = true; });
  await sleep(3000);
  await page.screenshot({ path: D + tag + '3-run.png' });
  console.log('run', await st());
  await sleep(4000);
  await page.screenshot({ path: D + tag + '4-run.png' });
  console.log('run2', await st());
};
