/**
 * How long a finished build takes to load and what it keeps in memory: node dev/play/load.mjs <url> [low|mid|high]
 * env SLOW cpu slowdown (page and its workers), NET megabit (one line for page and workers, 60 ms away), SHOT folder for pictures (first paint, menu, world, match), HOLD=1 presses PLAY as soon as the menu is there
 */
import net from 'node:net';
import puppeteer from 'puppeteer-core';
let [url, q = 'mid'] = process.argv.slice(2), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), slow = +(process.env.SLOW ?? 1), dir = process.env.SHOT;
// Chrome's own network brake leaves out workers: everything goes through a narrow pipe instead
let pipe = null, piped = 0;
if (process.env.NET) {
  const to = new URL(url), rate = (+process.env.NET * 1e6) / 8 / 1000, lag = 30; let free = 0;
  pipe = net.createServer((a) => {
    const o = net.connect(+to.port || 80, to.hostname), quiet = () => { a.destroy(); o.destroy(); }; a.setNoDelay(true); o.setNoDelay(true); a.on('error', quiet); o.on('error', quiet);
    const up = [], down = []; a.on('data', (d) => { up.push(d); setTimeout(() => o.write(up.shift()), lag); }); a.on('close', () => o.end()); let over = false; // timers may swap places, the queues keep the order
    o.on('data', (d) => { for (let i = 0; i < d.length; i += 8192) { const c = d.subarray(i, i + 8192), now = performance.now(); free = Math.max(free, now) + c.length / rate; piped += c.length; down.push(c); setTimeout(() => { a.write(down.shift()); if (!down.length) { o.resume(); if (over) a.end(); } }, free - now + lag); } o.pause(); });
    o.on('close', () => { over = true; if (!down.length) a.end(); });
  });
  await new Promise((r) => pipe.listen(0, '127.0.0.1', r)); url = `http://127.0.0.1:${pipe.address().port}`;
}
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--js-flags=--expose-gc'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warn') console.log(m.type(), m.text().slice(0, 300)); });
  // Chrome slows down only the page's own thread. Its workers get the same handicap here: whenever they answer, wait or pause, they first idle for as long as the work took times (slow - 1)
  if (slow > 1) await p.emulateCPUThrottling(slow);
  if (slow > 1) await p.evaluateOnNewDocument((k) => {
    const Real = window.Worker; window.Worker = class extends Real {
      constructor(u, o) {
        const src = `let last = performance.now(), wait = []; const cell = new Int32Array(new WebAssembly.Memory({ shared: true, initial: 1, maximum: 1 }).buffer), pay = () => { Atomics.wait(cell, 0, 0, (performance.now() - last) * ${k}); last = performance.now(); }, free = (f) => async (...a) => { pay(); const r = await f(...a); last = performance.now(); return r; }, post = self.postMessage.bind(self), later = self.setTimeout.bind(self);
          self.setTimeout = (f, ms, ...a) => { pay(); return later((...x) => { last = performance.now(); f(...x); }, ms, ...a); };
          self.fetch = free(self.fetch.bind(self)); self.createImageBitmap = free(self.createImageBitmap.bind(self));
          for (const [p, ...l] of [[Response.prototype, 'blob', 'arrayBuffer', 'json', 'text'], [self.FontFace?.prototype, 'load'], [self.OffscreenCanvas?.prototype, 'convertToBlob']]) for (const n of l) if (p?.[n]) { const was = p[n]; p[n] = async function (...a) { pay(); const r = await was.apply(this, a); last = performance.now(); return r; }; } // waiting for these is no work
          self.postMessage = (...a) => { pay(); post(...a); last = performance.now(); };
          addEventListener('message', (e) => { last = performance.now(); if (wait && e.isTrusted) { wait.push(e.data); e.stopImmediatePropagation(); } });
          await import(${JSON.stringify(new URL(u, location.href).href)}); const w = wait; wait = null; for (const data of w) dispatchEvent(new MessageEvent('message', { data }));`;
        super(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), { ...o, type: 'module' });
      }
    };
  }, slow - 1);
  let bytes = 0; const size = () => (pipe ? piped : bytes), files = new Map(), c = await p.createCDPSession(); await c.send('Network.enable');
  const watch = (s) => { s.on('Network.responseReceived', (e) => files.set(e.requestId, { u: e.response.url.split('/').pop().slice(0, 34), n: 0 })); s.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; const f = files.get(e.requestId); if (f) f.n = e.encodedDataLength; }); }; watch(c);
  await p.evaluateOnNewDocument(() => { const L = (window.__long = []); try { new PerformanceObserver((l) => { for (const e of l.getEntries()) L.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch { /* no long task timing */ } });
  const mark = (n) => p.evaluate((n) => Math.round(performance.getEntriesByName(n)[0]?.startTime ?? -1), n), shot = async (n) => { if (dir) await p.screenshot({ path: `${dir}/${n}.png` }); };
  const spot = () => p.evaluate(() => { const r = document.querySelector('button.play').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await p.goto(url + '/?q=' + q, { waitUntil: 'commit' }).catch(() => p.goto(url + '/?q=' + q, { waitUntil: 'domcontentloaded' }));
  await p.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length > 0, { timeout: 60000 }); await shot('1-paint');
  // the menu can be used: its big button is on the screen with nothing in front of it
  await p.waitForFunction(() => { const e = document.querySelector('button.play'), r = e?.getBoundingClientRect(); if (!r?.width) return false; const h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); const ok = !!h && (h === e || e.contains(h)); if (ok) window.__menuAt ??= performance.now(); return ok; }, { timeout: 100000, polling: 'raf' }); await shot('2-menu'); const menuBytes = size();
  if (process.env.HOLD) await p.touchscreen.tap(...(await spot()));
  // a build that does not say when its world is ready: when the loader has gone
  await p.waitForFunction(() => window.__stats && (performance.getEntriesByName('dd-world').length || !document.querySelector('.kui .load.show')), { timeout: 100000, polling: 'raf' });
  const world = await p.evaluate(() => Math.round(performance.getEntriesByName('dd-world')[0]?.startTime ?? performance.now())); const wbytes = size(); await shot('3-world');
  console.log(q, 'cpu', slow, 'net', process.env.NET ?? 'local', '| first paint', await mark('first-contentful-paint'), 'ms | menu usable', Math.round(await p.evaluate(() => window.__menuAt)), 'ms | world ready', world, 'ms |', (menuBytes / 1e6).toFixed(2), 'MB at the menu,', (wbytes / 1e6).toFixed(2), 'MB at the world');
  console.log('long tasks over 80 ms (start+length):', await p.evaluate(() => window.__long.filter((l) => l[1] > 80).map((l) => l.join('+')).join(' ')));
  console.log('steps:', await p.evaluate(() => performance.getEntriesByType('mark').filter((m) => m.name.startsWith('dd ')).map((m) => `${m.name.slice(3)} ${m.startTime | 0}`).join(', ')));
  await sleep(2500); const mem = async (l) => { const m = await p.evaluate(() => { window.gc?.(); return performance.memory.usedJSHeapSize; }); console.log('heap', l, (m / 1e6).toFixed(0), 'MB'); }; await mem('in the menu'); await shot('4-settled');
  const t1 = Date.now(); if (!process.env.HOLD) await p.touchscreen.tap(...(await spot()));
  await p.waitForFunction(() => ['para', 'alive'].includes(__stats.phase), { timeout: 20000 }).then(() => console.log('in the match', Date.now() - t1, 'ms after PLAY'), async () => console.log('not in the match', await p.evaluate(() => JSON.stringify(__stats))));
  await p.evaluate(() => { window.__long.length = 0; let last = performance.now(), l = (window.__gaps = []); const f = (t) => { l.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); }); await sleep(1000); await shot('5-drop'); await sleep(5000);
  console.log('first 6 s of the match: worst frames', await p.evaluate(() => [...window.__gaps].sort((a, b) => b - a).slice(0, 6).map((g) => g.toFixed(0)).join(' ')), 'ms, median', await p.evaluate(() => [...window.__gaps].sort((a, b) => a - b)[window.__gaps.length >> 1].toFixed(1))); await mem('in the match'); await shot('6-match'); console.log((size() / 1e6).toFixed(2), 'MB in all', await p.evaluate(() => JSON.stringify(__stats)));
  if (process.env.FILES) console.log([...files.values()].sort((a, b) => b.n - a.n).slice(0, 45).map((f) => `${(f.n / 1000).toFixed(0)} ${f.u}`).join('\n'));
} finally { await b.close(); pipe?.close(); }
