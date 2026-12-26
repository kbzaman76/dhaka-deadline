/** Same map as before? Prints a fingerprint and the build time: npx tsx dev/city-hash.ts */
import { createHash } from 'node:crypto';
process.env.DEADLINE_MAP = 'city';
const { getCity } = await import('../shared/map/dhaka/city'), t = performance.now(), c = getCity(), ms = performance.now() - t;
const h = createHash('sha1'); for (const l of [c.col.list, c.parts, c.props, c.loot, c.veg, c.booths, c.doors]) h.update(JSON.stringify(l)); console.log(h.digest('hex').slice(0, 12), c.col.list.length, 'solids', ms.toFixed(0), 'ms');
