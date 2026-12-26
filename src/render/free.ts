/** Gives memory back once the graphics card has its own copy. A lost context reloads the whole page (src/main.ts), so nobody needs the bytes a second time. */
import type * as THREE from 'three';
/** For textures that are filled once and never written again. */
export function uploadOnce<T extends THREE.DataTexture | THREE.DataArrayTexture>(t: T): T {
  t.onUpdate = () => { t.onUpdate = null; (t.image as { data: unknown }).data = null; }; return t;
}
