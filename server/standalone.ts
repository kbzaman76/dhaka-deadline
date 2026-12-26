/** Runs the whole game on any Node host: `npm run build:standalone && npm start`. The match never sleeps here. */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { promisify } from 'node:util';
import zlib from 'node:zlib';
import { randomBytes } from 'node:crypto';
import { answer, getHost, keepVisits, theHost, upgrade } from './net';
import { Visits } from './visits';

const dist = path.resolve(process.cwd(), 'dist');
const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
/** Scripts, styles and the page travel packed (a CDN does this by itself): a quarter of the size. Packed once, off the game's thread, and kept. */
const PACK = /\.(html|js|css|json|webmanifest|svg)$/, br = promisify(zlib.brotliCompress), kept = new Map<string, { at: number; z: Promise<Buffer> }>();
function packed(f: string): Promise<Buffer> {
  const at = fs.statSync(f).mtimeMs, k = kept.get(f); if (k?.at === at) return k.z;
  const z = fs.promises.readFile(f).then((b) => br(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } })); kept.set(f, { at, z }); return z;
}
/** Who has been here is kept in GAME_DATA (default: the folder data), one line of JSON after another, and so is the key of the owner's page. */
const data = path.resolve(process.cwd(), process.env.GAME_DATA || 'data'), book = path.join(data, 'visits.jsonl'), keyFile = path.join(data, 'live-key.txt');
/** The end of the file is enough: the page shows a week at most. */
function lastLines(f: string, most = 8e6): string[] {
  let fd: number | null = null;
  try { fd = fs.openSync(f, 'r'); const n = fs.fstatSync(fd).size, k = Math.min(n, most), b = Buffer.alloc(k); fs.readSync(fd, b, 0, k, n - k); return b.toString('utf8').split('\n'); } catch { return []; } finally { if (fd !== null) fs.closeSync(fd); }
}
let key = (process.env.LIVE_KEY ?? '').trim(), told = false;
try {
  fs.mkdirSync(data, { recursive: true });
  if (key.length < 8) { key = fs.existsSync(keyFile) ? fs.readFileSync(keyFile, 'utf8').trim() : ''; if (key.length < 8) fs.writeFileSync(keyFile, (key = randomBytes(12).toString('hex')) + '\n', { mode: 0o600 }); }
} catch (e) { if (key.length < 8) key = randomBytes(12).toString('hex'); console.warn('the list of visits cannot be kept:', (e as Error).message); }
let queue: Promise<unknown> = Promise.resolve(), ending = false;
const visits = new Visits(theHost, (l) => {
  if (ending) { try { fs.appendFileSync(book, l + '\n'); } catch { /* told already */ } return; }
  queue = queue.then(() => fs.promises.appendFile(book, l + '\n')).catch((e: Error) => { if (!told) console.warn('the list of visits cannot be kept:', e.message); told = true; });
}, lastLines(book));
keepVisits(visits, key);
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { ending = true; visits.close(); process.exit(0); });
getHost(true);
http.createServer((req, res) => {
  let p = '/';
  try { p = decodeURIComponent((req.url ?? '/').split('?')[0]); } catch { res.statusCode = 400; res.end(); return; }
  if (p === '/api/ws') { answer(req, res); return; }
  if (p === '/live' || p === '/live/') p = '/live.html';
  let f = path.resolve(dist, '.' + path.posix.normalize(p));
  if (f !== dist && !f.startsWith(dist + path.sep)) { res.statusCode = 403; res.end(); return; }
  const asset = p.startsWith('/assets/');
  // an asset of an older release is gone; the page in its place would sit in the browser's cache as that script
  if (!asset && (!fs.existsSync(f) || fs.statSync(f).isDirectory())) f = path.join(dist, 'index.html');
  res.setHeader('content-type', types[path.extname(f)] ?? 'application/octet-stream');
  res.setHeader('cache-control', asset ? 'public, max-age=31536000, immutable' : 'no-cache');
  // a missing build or a file that vanishes must answer 404, not end the match
  const plain = () => fs.createReadStream(f).on('error', () => { if (!res.headersSent) { res.statusCode = 404; res.removeHeader('cache-control'); } res.end(); }).pipe(res);
  if (!PACK.test(f)) { plain(); return; }
  res.setHeader('vary', 'accept-encoding');
  if (!/\bbr\b/.test(String(req.headers['accept-encoding'])) || !fs.existsSync(f)) { plain(); return; }
  packed(f).then((b) => { res.setHeader('content-encoding', 'br'); res.setHeader('content-length', b.length); res.end(b); }, plain);
}).on('upgrade', (req, sock, head) => { if (req.url?.startsWith('/api/ws')) upgrade(req, sock, head); else sock.destroy(); })
  .listen(Number(process.env.PORT ?? 8080), process.env.HOST || undefined, () => console.log(`Dhaka Deadline is running on port ${process.env.PORT ?? 8080}\nWho is playing: http://<your address>/live#${key}`));
