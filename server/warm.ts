/** Takes the finished city and its nav out of the server file instead of working them out, which took seconds of every cold start. */
import { brotliDecompressSync } from 'node:zlib';
import { MAP_NAME, setCity } from '../shared/map';
import { unpackArrays } from '../shared/map/arrays';
import { CityFile, decodeCity } from '../shared/map/snapshot';
import { navFrom } from './ai/nav';
import { CITY, NAV } from './city.data';

let done = false;
export function warm() {
  if (done) return; done = true;
  if (!CITY || MAP_NAME !== 'city') return;
  const open = (s: string) => { const b = brotliDecompressSync(Buffer.from(s, 'base64')); return new Uint8Array(b.buffer, b.byteOffset, b.length); };
  try { const c = decodeCity(new CityFile(open(CITY))); setCity(c); navFrom(c.col, unpackArrays(open(NAV))); } catch (e) { console.warn('the stored city cannot be read, working it out:', e); }
}
