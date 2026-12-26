/**
 * Listens with numbers: renders the game's sounds in headless Chrome and measures them.
 *   node tools/audio-check.mjs [--out dir] [--only g4,steal] [--quick]
 * --only limits the table and sheets to ids starting with one of the prefixes. --quick skips the whole-mix tests.
 * Writes spectrogram sheets (PNG) to --out (default: <tmp>/kaal-audio). Needs the dev server on http://127.0.0.1:5173.
 */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const a = process.argv.slice(2), opt = (k) => { const i = a.indexOf('--' + k); return i < 0 ? undefined : a[i + 1] && !a[i + 1].startsWith('--') ? a[i + 1] : true; };
const out = path.resolve(opt('out') ?? path.join(os.tmpdir(), 'kaal-audio')); fs.mkdirSync(out, { recursive: true });
const save = (n, url) => { const f = path.join(out, n + '.png'); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('  ' + f); };
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 55000, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
const kill = setTimeout(() => { console.log('TIMEOUT 58s'); b.close().finally(() => process.exit(2)); }, 58000);
let bad = 0; const flag = (m) => { bad++; console.log('  !! ' + m); };
try {
  const page = await b.newPage();
  page.on('console', (m) => { if (['error', 'warn'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 400)); });
  page.on('pageerror', (e) => console.log('[pageerror]', String(e.stack || e).slice(0, 900)));
  await page.goto('http://127.0.0.1:5173/dev/audio.html?check', { waitUntil: 'load', timeout: 30000 });
  await page.waitForFunction('globalThis.__audio', { timeout: 15000 });
  const call = (f, ...x) => page.evaluate((f, x) => globalThis.__audio[f](...x), f, x);
  const all = await page.evaluate(() => globalThis.__audio.ids), only = opt('only')?.split(',');
  const ids = only ? all.filter((i) => only.some((o) => i.startsWith(o))) : all;
  const p = (v, w, d = 0) => (Number.isFinite(v) ? v.toFixed(d) : String(v)).padStart(w);
  console.log('id            sec  atk ms  t-20   t-60  | out LUFS phone  trim | centroid 0-10 20-50 100-150 300-400 ms |  low mid high %  | peak  DC');
  const M = await call('metrics', ids);
  const shown = only ? M : M.filter((m) => !/^(g\db[23]|g\d[tf][12]|s_.*[123])$/.test(m.id));
  for (const m of shown) console.log(`${m.id.padEnd(13)}${p(m.sec, 5, 2)} ${p(m.attack, 6, 1)} ${p(m.t20, 6, 2)} ${p(m.t60, 6, 2)}  | ${p(m.out, 7, 1)} ${p(m.phone, 6, 1)} ${p(m.trim, 6, 1)} | ${m.c.map((c) => p(c, 7)).join('')}               | ${p(m.low, 4)}${p(m.mid, 4)}${p(m.high, 4)}     | ${p(m.peak, 4, 2)} ${m.dc.toExponential(0)}`);
  for (const m of M) { if (m.clip) flag(`${m.id}: ${m.clip} clipped or NaN samples`); if (Math.abs(m.dc) > 0.004) flag(`${m.id}: DC ${m.dc.toFixed(4)}`); if (!(m.peak > 0.05)) flag(`${m.id}: silent`); if (/^g\db/.test(m.id) && m.attack > 2) flag(`${m.id}: slow attack ${m.attack.toFixed(2)} ms`); if (m.trim > 6) flag(`${m.id}: trim ${m.trim.toFixed(1)} dB, buffer too quiet for its level`); }
  console.log('sheets');
  if (only) for (let i = 0; i < ids.length; i += 12) save('only' + i / 12, await call('sheet', ids.slice(i, i + 12)));
  else {
    const G = [1, 2, 3, 4, 5, 6, 7];
    save('guns-body', await call('sheet', G.map((g) => `g${g}b0`).concat('g3a'), 4, 330, 260)); save('guns-tail-far', await call('sheet', G.flatMap((g) => [`g${g}t0`, `g${g}f0`]).concat('g6a', 'explosion0'), 4, 330, 220));
    save('guns-first-60ms', await call('zoom', G.map((g) => `g${g}b0`).concat('explosion0', 'hit0'), 60));
    save('steps', await call('sheet', all.filter((i) => /^s_.*0$/.test(i)).concat('land0', 'jump0', 'splash0'), 4, 330, 220));
    const rest = all.filter((i) => !/^(g\d|s_|m_|l_|bird|land|jump|splash)|[1-9]$/.test(i)); for (let i = 0; i < rest.length; i += 16) save('fx' + i / 16, await call('sheet', rest.slice(i, i + 16), 4, 330, 200));
    save('beds', await call('sheet', all.filter((i) => /^(m_|l_|bird)/.test(i)), 4, 330, 200));
  }
  if (!opt('quick')) {
    const f = (o) => JSON.stringify(o, (k, v) => (k === 'png' ? undefined : typeof v === 'number' ? +v.toFixed(2) : v));
    const mix = await call('mix'); save('mix', mix.png); console.log('mix      ', f(mix)); if (mix.clip || mix.everythingClip || mix.peak > 0.999) flag('master clips');
    save('rapid', await call('rapid')); console.log('heard LUFS at own / 15 / 60 / 150 / 300 m'); for (const [k, v] of Object.entries(await call('heard'))) console.log('  ' + k.padEnd(12), v.map((x) => p(x, 7, 1)).join(''));
    for (const [k, v] of Object.entries(await call('spatial'))) console.log('  ' + k.padEnd(24), f(v));
    console.log('duck     ', f(await call('duck'))); const bd = await call('beds'); save('beds-live', bd.png); console.log('beds dBFS', f(bd));
    console.log('cpu      ', f(await call('cpu'))); console.log('startup  ', f(await call('startup')));
  }
  console.log('string tuning, cents', JSON.stringify(await call('pitch'), (k, v) => (typeof v === 'number' ? +v.toFixed(1) : v)));
  console.log('gun distance (dB): spread of its own variants / nearest other gun'); for (const d of await call('distinct')) console.log(`  ${d.gun.padEnd(12)} ${d.own.toFixed(1)} / ${d.away.toFixed(1)} (${d.nearest})`);
  console.log('buffers MB', JSON.stringify(await call('groups'), (k, v) => (typeof v === 'number' ? +v.toFixed(1) : v)));
  console.log('memory MB', (await call('memory')).toFixed(1), ' synth ms', Math.round(await call('total')), ' slowest', (await call('cost')).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', '));
  console.log(bad ? `${bad} problem(s)` : 'clean');
} finally { clearTimeout(kill); await b.close(); }
