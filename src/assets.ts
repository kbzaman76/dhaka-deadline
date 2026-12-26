/** GLB and picture cache. Every render module lists the files it needs; main preloads them all, then factories run synchronously. */
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { take } from './prep/net';

const cache = new Map<string, GLTF>();
const texCache = new Map<string, THREE.Texture>();
/** On the way or here: whoever asks a second time waits for the same one. */
const asked = new Map<string, Promise<void>>();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const texLoader = new THREE.TextureLoader();
const isTex = (n: string) => /\.(webp|png|jpg)$/.test(n);

/** An <img> is decoded when the graphics card first wants it, on the main thread. A bitmap comes decoded, but cannot be flipped any more. */
async function picture(n: string, bitmap: boolean): Promise<THREE.Texture> {
  const b = await take(n);
  if (bitmap && typeof createImageBitmap !== 'undefined') try { const t = new THREE.Texture(await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false; t.needsUpdate = true; return t; } catch { /* the old way */ }
  const u = URL.createObjectURL(b); try { return await texLoader.loadAsync(u); } finally { URL.revokeObjectURL(u); }
}
/** Names are paths under public/, for example "models/guns.glb" or "tex/bark.webp". bitmaps: pictures of these that are used unflipped (flipY = false). */
export async function preload(names: string[], onProgress?: (done: number, total: number) => void, bitmaps: readonly string[] = []): Promise<void> {
  const todo = [...new Set(names)].filter((n) => !cache.has(n) && !texCache.has(n));
  let done = 0;
  const one = async (n: string) => { if (isTex(n)) texCache.set(n, await picture(n, bitmaps.includes(n))); else cache.set(n, await loader.parseAsync(await (await take(n)).arrayBuffer(), '/models/')); };
  await Promise.all(todo.map(async (n) => {
    let p = asked.get(n); if (!p) { asked.set(n, (p = one(n))); p.catch(() => asked.delete(n)); } // a failed one may be tried again
    await p; onProgress?.(++done, todo.length);
  }));
}
export function gltf(name: string): GLTF {
  const g = cache.get(name);
  if (!g) throw new Error(`asset not preloaded: ${name}`);
  return g;
}
export function texture(name: string): THREE.Texture {
  const t = texCache.get(name);
  if (!t) throw new Error(`texture not preloaded: ${name}`);
  return t;
}
