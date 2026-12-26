/**
 * Offline light for the buildings: DEADLINE_MAP=city npx tsx dev/structures-bake.ts [--all] [--dry]
 * -> public/tex/struct-light.webp (three grey planes side by side: sky, sun, lamps) and shared/map/structures/lightmap.ts.
 * Works tile by tile (64 m). Tiles whose walls and surroundings did not change are taken from the cache in node_modules/.cache; --all lights everything again.
 * The page needs no fresh bake: tiles that changed since are lit live, a little coarser. Run it when the map settles, and once with --all before a release.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import sharp from 'sharp';
import { getMap, MAP_NAME } from '../shared/map/index';
import { TILE, buildBase, type TileLight } from '../shared/map/structures/mesh';
import { LightField } from '../shared/map/structures/light';
import { fieldOf, propsOf } from '../shared/map/structures/scene';
import { SUN_DIR } from '../src/render/look';

const OUT = 'public/tex/struct-light.webp', TABLE = 'shared/map/structures/lightmap.ts', CACHE = `node_modules/.cache/structures-bake/${MAP_NAME}`, LIMIT = 1.2e6, RAYS = 64, DEEP = 8, SUNS = 9;
const t0 = performance.now(), took = () => `${((performance.now() - t0) / 1000).toFixed(1)} s`, all = process.argv.includes('--all'), dry = process.argv.includes('--dry');
const map = getMap(), data = fieldOf(map, SUN_DIR.toArray() as [number, number, number]), field = new LightField(data), m = buildBase(map.parts, propsOf(map), null, field, true, true), W = m.lmW;

// ---- fingerprint of what stands around each tile, in any order
const near = new Map<string, number>(), mixAll = (v: ArrayLike<number>, o: number, n: number) => { let h = 2166136261; for (let i = 0; i < n; i++) h = Math.imul(h ^ Math.round(v[o + i] * 100), 16777619) >>> 0; return h; };
const reach = (x: number, z: number, r: number, h: number) => { const R = r + 28; for (let i = Math.floor((x - R) / TILE); i <= Math.floor((x + R) / TILE); i++) for (let j = Math.floor((z - R) / TILE); j <= Math.floor((z + R) / TILE); j++) { const k = i + ',' + j; near.set(k, ((near.get(k) ?? 7) + h) >>> 0); } };
for (let i = 0; i < data.solid.length; i += 16) if (data.solid[i + 3]) reach(data.solid[i], data.solid[i + 2], Math.hypot(data.solid[i + 3], data.solid[i + 5]), mixAll(data.solid, i, 16));
for (let i = 0; i < data.lamps.length; i += 4) reach(data.lamps[i], data.lamps[i + 2], 0, mixAll(data.lamps, i, 4));

// ---- old work that is still right
mkdirSync(CACHE, { recursive: true });
const file = (t: TileLight) => `${CACHE}/${t.key.replace(',', '_')}.bin`, stamp = (t: TileLight) => Uint32Array.of(t.hash, near.get(t.key) ?? 7, t.rows, RAYS * 65536 + DEEP * 256 + SUNS), done = new Map<string, Uint8Array>();
for (const t of m.tiles) {
  if (all || !existsSync(file(t))) continue; const b = readFileSync(file(t)), s = stamp(t);
  if (b.length === 16 + t.rows * W * 3 && s.every((v, i) => b.readUInt32LE(i * 4) === v)) done.set(t.key, b.subarray(16));
}
const todo = m.tiles.filter((t) => !done.has(t.key)).sort((a, b) => a.rows - b.rows), count = todo.length, texels = todo.reduce((n, t) => n + t.rows * W, 0);
const team = Math.min(count, Math.max(1, availableParallelism() - 2));
console.log(`${MAP_NAME}: ${m.tiles.length} tiles, ${m.lmH} rows; ${count} to light (${(texels / 1e6).toFixed(1)} M texels) on ${team} threads, ready in ${took()}`);

// ---- light the rest, biggest tiles first
await Promise.all(Array.from({ length: team }, () => new Promise<void>((ok, no) => {
  const w = new Worker(new URL('./structures-bake-worker.mjs', import.meta.url), { workerData: data, execArgv: ['--import', 'tsx'] });
  const send = () => { const t = todo.pop(); if (!t) { void w.terminate(); ok(); return; } w.postMessage({ key: t.key, ri: t.ri, geom: t.geom, rows: t.rows, W, RAYS, DEEP, SUNS }); };
  w.on('message', (r: { key: string; rgb: Uint8Array }) => { const t = m.tiles.find((q) => q.key === r.key)!; done.set(r.key, r.rgb); writeFileSync(file(t), Buffer.concat([Buffer.from(stamp(t).buffer), r.rgb])); if (done.size % 25 === 0) console.log(`  ${done.size} of ${m.tiles.length}, ${took()}`); send(); });
  w.on('error', no); send();
})));

// ---- one picture: planes side by side, the space between faces filled with their own grey so that it costs nothing
const H = m.tiles.reduce((n, t) => n + t.rows, 0), img = Buffer.alloc(W * 3 * H), tiles: Record<string, [number, number, number]> = {}; let y = 0, sum = 0;
for (const t of m.tiles) {
  const a = done.get(t.key)!; tiles[t.key] = [t.hash, y, t.rows];
  for (let r = 0; r < t.rows; r++) for (let p = 0; p < 3; p++) { let last = p === 2 ? 0 : 200; const o = ((y + r) * 3 + p) * W; for (let x = 0; x < W; x++) { const v = a[(r * W + x) * 3 + p]; if (a[(r * W + x) * 3]) last = v; img[o + x] = last; if (!p) sum += last; } }
  y += t.rows;
}
let quality = 78, buf: Buffer; do buf = await sharp(img, { raw: { width: W * 3, height: H, channels: 1 } }).webp({ quality: (quality -= 4), effort: 6 }).toBuffer(); while (buf.length > LIMIT && quality > 40);
const back = await sharp(buf).greyscale().raw().toBuffer(); let err = 0, bad = 0; for (let i = 0; i < img.length; i += 7) { const d = Math.abs(img[i] - back[i]); err += d; if (d > 40) bad++; }
const n = img.length / 7; console.log(`${H} rows, ${(buf.length / 1024).toFixed(0)} KB at quality ${quality}, mean sky ${(sum / (W * H) / 255).toFixed(2)}, mean error ${(err / n).toFixed(1)} of 255, ${((bad / n) * 100).toFixed(2)} % off by more than 40`);
if (buf.length > LIMIT || !(sum > 0)) { console.error('NOT WRITTEN: too large or empty'); process.exit(1); }
if (!dry) {
  writeFileSync(OUT, buf);
  writeFileSync(TABLE, `/** Written by dev/structures-bake.ts together with public/tex/struct-light.webp: per 64 m tile the fingerprint of its geometry, its first row and its row count. Do not edit. */\nexport const LIGHTMAP: { w: number; h: number; tiles: Record<string, [number, number, number]> } = ${JSON.stringify({ w: W, h: H, tiles }).replace(/"(w|h|tiles)":/g, '$1: ')};\n`);
  console.log(`${OUT} ${statSync(OUT).size} bytes, ${TABLE} ${statSync(TABLE).size} bytes`);
}
console.log('done in', took());
