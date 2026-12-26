/** Downloads that start before the code that needs them is there, and are counted byte by byte. */
import { PACKED } from './files';

const running = new Map<string, Promise<Blob>>();
let count: (bytes: number) => void = () => {};
export const countBytes = (f: (bytes: number) => void) => { count = f; };
/** A file of public/ by its name there. Asked for twice it is still fetched once; whoever takes it frees it. */
export function grab(n: string, urgent = false): Promise<Blob> {
  let p = running.get(n); if (p) return p;
  p = (async () => {
    const small = typeof DecompressionStream !== 'undefined' ? PACKED[n] : undefined, r = await fetch(small ?? '/' + n, { priority: urgent ? 'high' : 'low' } as RequestInit);
    if (!r.ok || !r.body) throw new Error(`${n}: ${r.status}`);
    const seen = r.body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({ transform(c, o) { count(c.length); o.enqueue(c); } })), type = r.headers.get('content-type') ?? '';
    return new Blob([await new Response(small ? seen.pipeThrough(new DecompressionStream('gzip')) : seen).arrayBuffer()], { type: small ? '' : type });
  })();
  p.catch(() => {}); running.set(n, p); return p;
}
export async function take(n: string): Promise<Blob> { const p = grab(n); try { return await p; } finally { running.delete(n); } }

/** What every match on the city map needs, most urgent first. Only a head start: a file missing here is fetched when its module asks for it, one too many is fetched for nothing (FILES=1 with dev/play/load.mjs lists what is really loaded). */
export const FIRST = [
  'models/props.glb', 'models/char.glb', 'models/guns.glb', 'models/items.glb', 'models/city-trees.glb',
  'tex/city-leaf.webp', 'tex/env-veg0.webp', 'tex/env-veg1.webp', 'tex/env-grass.webp', 'tex/env-dirt.webp', 'tex/city-asphalt.webp', 'tex/city-concrete.webp', 'tex/city-paver.webp', 'tex/city-unipave.webp', 'tex/city-brick.webp',
];
