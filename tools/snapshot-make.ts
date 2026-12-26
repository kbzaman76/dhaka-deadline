/** Run by tools/snapshot.mjs, never by hand: works out the city and its nav, proves that they come back the same and writes <name>.city, <name>.city.br and <name>.nav.br. */
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { brotliCompressSync, constants as Z } from 'node:zlib';
import { getCity } from '../shared/map/dhaka/city';
import { CityFile, decodeCity, encodeCity } from '../shared/map/snapshot';
import { packArrays, unpackArrays } from '../shared/map/arrays';
import type { City } from '../shared/map/dhaka/city-base';
import plan from '../shared/map/dhaka/plan.json';
import { QUIET } from '../shared/map/dhaka/quiet';
import { Nav, type NavData } from '../server/ai/nav';

const text = (q: City) => [q.col.list, q.parts, q.props, q.loot, q.veg, q.booths, q.doors, q.blocks].map((l) => JSON.stringify(l));
// the city is written down before anybody builds a nav: that adds places of worship and the tracks to the quiet places, and the reader's nav will do so again
const c = getCity(), quiet = JSON.stringify(QUIET), was = text(c), print = createHash('sha256').update(was.join('\n')).update(quiet).digest('hex').slice(0, 12), city = encodeCity(c, print, plan);
const nav = new Nav(c.col).save(), file = new CityFile(city), back = decodeCity(file);
if (JSON.stringify(file.plan()) !== JSON.stringify(plan)) throw new Error('snapshot: the plan does not come back as it was');
if (JSON.stringify(file.rows('quiet')) !== quiet) throw new Error('snapshot: the quiet places do not come back as they were');
text(back).forEach((t, i) => { if (t !== was[i]) throw new Error('snapshot: list ' + i + ' does not come back as it was'); });
const n = packArrays(nav), un = unpackArrays(n); for (const k in nav) { const a = nav[k], b = un[k]; if (typeof a === 'number' ? a !== b : Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.from((b as Uint8Array).buffer))) throw new Error('snapshot: nav field ' + k + ' does not come back as it was'); }
// a nav field that is new and not saved would only show as odd bots much later
const fresh = new Nav(back.col), saved = new Nav(back.col, un as NavData) as unknown as Record<string, unknown>;
for (const [k, v] of Object.entries(fresh)) { const w = saved[k], big = ArrayBuffer.isView(v) ? (v as unknown as Uint8Array) : null; if (big ? big.length && !(w as Uint8Array)?.length : typeof v === 'number' && v !== w) throw new Error('snapshot: nav field ' + k + ' is missing in Nav.save()'); }
// the nav is 46 MB: a higher quality takes minutes and saves nothing worth it
const small = (b: Uint8Array, q: number) => brotliCompressSync(b, { params: { [Z.BROTLI_PARAM_QUALITY]: q, [Z.BROTLI_PARAM_LGWIN]: 24, [Z.BROTLI_PARAM_SIZE_HINT]: b.length } }), at = process.argv[2];
writeFileSync(at + '.city', city); writeFileSync(at + '.city.br', small(city, 11)); writeFileSync(at + '.nav.br', small(n, 9)); console.log(print);
