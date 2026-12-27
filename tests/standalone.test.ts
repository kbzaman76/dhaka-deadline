/** The server for ordinary hosting, started as its own process in a folder of its own. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net, { type AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test, { after } from 'node:test';

const closers: (() => Promise<void>)[] = [];
after(async () => { for (const f of closers) await f(); });
const free = () => new Promise<number>((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = (s.address() as AddressInfo).port; s.close(() => r(p)); }); });
async function run(files: Record<string, string>) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'deadline-')), port = await free();
  for (const [k, v] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(cwd, k)), { recursive: true }); fs.writeFileSync(path.join(cwd, k), v); }
  const p = spawn(process.execPath, ['--import', import.meta.resolve('tsx'), fileURLToPath(new URL('../server/standalone.ts', import.meta.url))], { cwd, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'ignore'] });
  closers.push(async () => { if (p.exitCode === null) { const gone = new Promise((r) => p.once('exit', r)); p.kill(); await gone; } fs.rmSync(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
  await new Promise<void>((r, no) => { p.stdout.once('data', () => r()); p.once('exit', () => no(new Error('did not start'))); });
  return (u: string) => fetch(`http://127.0.0.1:${port}${u}`);
}

test('without a build it answers 404 and the match goes on', async () => {
  const get = await run({});
  assert.equal((await get('/')).status, 404); assert.equal((await get('/assets/x.js')).status, 404);
  assert.equal(((await (await get('/api/ws')).json()) as { ok: boolean }).ok, true);
});

test('a script of an older release is reported missing, not answered with a page that browsers keep for a year', async () => {
  const get = await run({ 'dist/index.html': '<p>hi', 'dist/assets/a.js': '1', 'secret.txt': 'no' });
  const a = await get('/assets/a.js'), old = await get('/assets/old.js'), page = await get('/some/page');
  assert.equal(a.status, 200); assert.match(a.headers.get('cache-control')!, /immutable/);
  assert.equal(old.status, 404); assert.equal(old.headers.get('cache-control'), null);
  assert.equal(await page.text(), '<p>hi'); assert.equal(page.headers.get('cache-control'), 'no-cache');
  for (const sly of ['/..%5csecret.txt', '/..%2fsecret.txt', '/%2e%2e/secret.txt']) assert.notEqual(await (await get(sly)).text(), 'no', sly); // on Linux a backslash is a letter like any other: no such file, so the page assert.equal((await get('/%zz')).status, 400);
});
