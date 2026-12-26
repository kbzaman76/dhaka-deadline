/**
 * The finished city, worked out once at build time. The page's build (vite.config.ts) and the server's (tools/build-server.mjs) both take it
 * from here, so both carry the same one. It is made anew whenever any file it is made from has changed: the key of the cache is the whole
 * program that builds the city, plan.json included. When it cannot be made the builds go on without it and the city is worked out on the spot.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.join(root, 'node_modules/.cache/deadline');
let made = null;
const PARTS = ['.city', '.city.br', '.nav.br'];
/** { print: fingerprint of the map, city: bytes, cityBr and navBr: the same and the nav in brotli } or null */
export function citySnapshot() { return (made ??= make().catch((e) => { console.warn('\nNo snapshot of the city, it will be worked out while loading:', String(e.stderr || e.message || e).slice(0, 600)); return null; })); }
async function make() {
  const b = await build({ entryPoints: [path.join(root, 'tools/snapshot-make.ts')], bundle: true, platform: 'node', format: 'cjs', write: false, logLevel: 'silent', define: { 'import.meta.env': '{}' } });
  const code = b.outputFiles[0].text, key = createHash('sha256').update(code).update(process.version).digest('hex').slice(0, 20), at = path.join(dir, key);
  if (!existsSync(at + '.json')) {
    mkdirSync(dir, { recursive: true }); const tmp = `${at}.${process.pid}`; writeFileSync(tmp + '.cjs', code);
    const print = execFileSync(process.execPath, [tmp + '.cjs', tmp], { env: { ...process.env, DEADLINE_MAP: 'city', NO_COVERS: '' }, stdio: ['ignore', 'pipe', 'inherit'], timeout: 90000 }).toString().trim().split('\n').pop();
    for (const e of PARTS) renameSync(tmp + e, at + e);
    writeFileSync(at + '.json', JSON.stringify({ print })); // last: it says the others are whole
  }
  return { print: JSON.parse(readFileSync(at + '.json', 'utf8')).print, city: readFileSync(at + '.city'), cityBr: readFileSync(at + '.city.br'), navBr: readFileSync(at + '.nav.br') };
}
