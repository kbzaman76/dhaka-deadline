/** The same world, running in this browser: used when no server can be reached. */
import '../which-map';
import { Host } from '../../server/host';
import { MAP_NAME, setCity } from '../../shared/map';
import { CityFile, decodeCity } from '../../shared/map/snapshot';
import { CITY } from '../prep/files';

let conn: ReturnType<Host['join']> | null = null; const early: (string | Uint8Array)[] = [];
function open() { const host = new Host({}); conn = host.join((d) => postMessage(d), () => {}); for (const m of early.splice(0)) conn.receive(m); }
onmessage = (e: MessageEvent<string | Uint8Array | { city: Uint8Array | null }>) => {
  const m = e.data;
  if (typeof m === 'object' && 'city' in m) { if (m.city) setCity(decodeCity(new CityFile(m.city))); open(); } else if (conn) conn.receive(m); else early.push(m);
};
// a build with a stored city leaves out the code that makes one: the page sends it (link.ts)
if (MAP_NAME !== 'city' || !CITY.gz) open();
