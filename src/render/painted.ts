/** Textures painted with letters: by the artist (src/prep/artist.ts) while everything else loads, or here on a canvas, a few milliseconds at a time. */
import * as THREE from 'three';
import { coming } from '../prep/box';
import { uploadOnce } from './free';
import { send } from './send';

export interface Sheet { W: number; H: number }
/** Finished pixels; 16 bits per pixel when it is a Uint16Array. */
export interface Paint { d: Uint8Array | Uint16Array; W: number; H: number }
/** Paints from item `from` until the clock says stop, returns the next one. */
export type Painter = (g: CanvasRenderingContext2D, from: number, until: number) => number;
/**
 * key: name of the artist's work. use() is called with a plain stand-in (rgba) at once and with the painted texture when it is there.
 * look() sets type, filters and the like on the latter. Returns how to stop and free it.
 */
export function painted(key: string, s: Sheet, count: number, alpha: boolean, plain: [number, number, number, number], look: (t: THREE.Texture) => void, start: (g: CanvasRenderingContext2D) => void, paint: Painter, use: (t: THREE.Texture) => void): () => void {
  let alive = true, tex: THREE.Texture = new THREE.DataTexture(new Uint8Array(plain), 1, 1); tex.needsUpdate = true; use(tex);
  const swap = async (t: THREE.Texture) => { t.flipY = false; look(t); t.needsUpdate = true; await send(t); if (!alive) { t.dispose(); return; } const old = tex; tex = t; use(t); old.dispose(); };
  void coming<Paint>(key).then((p) => {
    if (!alive) return;
    if (p) { const t = new THREE.DataTexture(p.d, p.W, p.H, THREE.RGBAFormat, p.d instanceof Uint16Array ? THREE.UnsignedShort5551Type : THREE.UnsignedByteType); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; void swap(uploadOnce(t)); return; }
    const c = document.createElement('canvas'); c.width = s.W; c.height = s.H; const g = c.getContext('2d', { alpha })!; start(g);
    const step = (n: number) => { if (!alive) return; n = paint(g, n, performance.now() + 7); if (n < count) setTimeout(step, 0, n); else void swap(new THREE.CanvasTexture(c)); };
    // the fonts of the interface (src/ui/ui.css); without them the phone's own Bangla font is used
    void Promise.all([document.fonts.load('700 48px "Deadline Bangla"', 'ঢাকা ১২'), document.fonts.load('700 48px "Saira Variable"', 'Dhaka 12')]).catch(() => []).then(() => step(0));
  });
  return () => { alive = false; tex.dispose(); };
}
