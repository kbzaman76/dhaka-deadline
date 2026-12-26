/** The stored city of this build (tools/snapshot.mjs) on its way to the page. */
import { MAP_NAME } from '../../shared/map';
import { CITY } from './files';

/** Its bytes, unpacked; null when this build carries none. Kept for the offline world, which runs in a worker of its own. */
export let cityBytes: Promise<Uint8Array<ArrayBuffer> | null> = Promise.resolve(null);
export function fetchCity(got: (bytes: number) => void): Promise<Uint8Array<ArrayBuffer> | null> {
  if (MAP_NAME !== 'city' || !CITY.gz) return cityBytes;
  const packed = typeof DecompressionStream !== 'undefined';
  return (cityBytes = (async () => {
    const r = await fetch(packed ? CITY.gz : CITY.raw); if (!r.ok || !r.body) throw new Error('city: ' + r.status);
    const seen = r.body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({ transform(c, o) { got(c.length); o.enqueue(c); } }));
    return new Uint8Array(await new Response(packed ? seen.pipeThrough(new DecompressionStream('gzip')) : seen).arrayBuffer());
  })());
}
