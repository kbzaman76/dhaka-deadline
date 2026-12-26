/** Where the time goes while the page loads: [SLOW=4] [NET=10] node dev/play/load-prof.mjs <url> [q] (build with --minify false for readable names) */
import puppeteer from 'puppeteer-core';
const [url, q = 'mid'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const c = await p.createCDPSession(); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 500 }); await c.send('Profiler.start');
  if (process.env.NET) { await c.send('Network.enable'); const v = (+process.env.NET * 1e6) / 8; await c.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: v, uploadThroughput: v }); }
  if (process.env.SLOW) await c.send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });
  const t0 = Date.now(); await p.goto(url + '/?q=' + q, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__stats && window.__stats.phase === 'menu' && (performance.getEntriesByName('dd-world').length || !performance.getEntriesByName('dd-menu').length), { timeout: 100000 }); const ready = Date.now() - t0;
  console.log('steps:', await p.evaluate(() => performance.getEntriesByType('mark').filter((m) => m.name.startsWith('dd ')).map((m) => `${m.name.slice(3)} ${m.startTime | 0}`).join(', ')));
  const { profile: f } = await c.send('Profiler.stop'), dt = f.timeDeltas, by = new Map(f.nodes.map((n) => [n.id, n])), self = new Map(), parent = new Map();
  for (const n of f.nodes) for (const k of n.children ?? []) parent.set(k, n.id);
  f.samples.forEach((s, i) => self.set(s, (self.get(s) ?? 0) + dt[i] / 1000));
  const flat = new Map(), tot = new Map(), key = (n) => (n.callFrame.functionName || '(anon ' + n.callFrame.lineNumber + ')') + ' ' + n.callFrame.url.split('/').pop().slice(0, 14) + ':' + n.callFrame.lineNumber;
  for (const [id, t] of self) { const k = key(by.get(id)); flat.set(k, (flat.get(k) ?? 0) + t); const seen = new Set(); for (let x = id; x; x = parent.get(x)) { const q = key(by.get(x)); if (!seen.has(q)) { seen.add(q); tot.set(q, (tot.get(q) ?? 0) + t); } } }
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, t]) => t.toFixed(0).padStart(6) + ' ms  ' + k).join('\n');
  console.log('menu after', ready, 'ms\nself\n' + top(flat, 28) + '\nwith callees\n' + top(tot, 70));
  // stretches in which the page stood still, each with the way down to where it was spent
  const zero = f.startTime / 1000; let at = zero, from = 0, still = 0, tree = new Map(); const LONG = 60 * +(process.env.SLOW ?? 1);
  const flush = (end) => {
    if (end - from > LONG && tree.size) { let path = '', cur = f.nodes[0].id; for (let d = 0; d < 40; d++) { const kids = (by.get(cur).children ?? []).map((k) => [k, tree.get(k) ?? 0]).filter((k) => k[1] > 0).sort((a, b) => b[1] - a[1]); if (!kids.length) break; const name = (k) => by.get(k).callFrame.functionName || '(' + by.get(k).callFrame.lineNumber + ')'; if (kids[0][1] < (end - from) * +(process.env.SHARE ?? 0.55)) { path += ' { ' + kids.slice(0, 5).map(([k, t]) => `${name(k)} ${t | 0}`).join(', ') + ' }'; break; } cur = kids[0][0]; path += ' > ' + name(cur); } console.log(`${(from - zero) | 0}+${(end - from) | 0}${path.length > 420 ? ' …' + path.slice(-420) : path}`); }
    tree = new Map(); };
  console.log('\nstretches (since the start of the profile)');
  f.samples.forEach((s, i) => { const d = dt[i] / 1000; at += d; const idle = /^\((idle|program|root)\)$/.test(by.get(s).callFrame.functionName); if (idle) { still += d; if (still > 4) { flush(at - still); from = at; } return; } if (!tree.size) from = at - d; still = 0; for (let x = s; x; x = parent.get(x)) tree.set(x, (tree.get(x) ?? 0) + d); });
  flush(at);
  console.log('downloads', await p.evaluate(() => performance.getEntriesByType('resource').filter((r) => r.duration > 60 || r.startsWith).map((r) => `${r.name.split('/').pop()} ${r.startTime | 0}+${r.duration | 0}`).slice(0, 60).join(', ')));
} finally { await b.close(); }
