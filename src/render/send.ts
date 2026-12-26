/** Brings big textures to the graphics card a piece at a time. In one go a few of them hold up the page for a third of a second each. */
import * as THREE from 'three';

type Raw = THREE.DataTexture | THREE.DataArrayTexture;
const PIECE = 1 << 20, under = new WeakMap<THREE.Texture, { v: number; p: Promise<void> }>();
/** Lets the page do something else in between. Timers would add four milliseconds each time. */
const line = new MessageChannel(), next: (() => void)[] = []; line.port1.onmessage = () => next.shift()?.();
export const rest = () => new Promise<void>((k) => { next.push(k); line.port2.postMessage(0); });
let card: THREE.WebGLRenderer | null = null;
/** The renderer that textures are for. */
export const sendTo = (r: THREE.WebGLRenderer) => { card = r; };

/** The way three.js r188 fills a texture (WebGLTextures.uploadTexture), only in pieces. */
async function pieces(r: THREE.WebGLRenderer, t: Raw) {
  const { data, width: W, height: H } = t.image as { data: Uint8Array | Uint16Array; width: number; height: number }, D = (t as THREE.DataArrayTexture).isDataArrayTexture ? (t.image as { depth: number }).depth : 0, done = t.onUpdate;
  t.onUpdate = null; t.source.dataReady = false; r.initTexture(t); t.source.dataReady = true; // room for it, and how it is read
  const gl = r.getContext() as WebGL2RenderingContext, s = r.state as unknown as { bindTexture(k: number, t: WebGLTexture): void; pixelStorei(n: number, v: number | boolean): void }, own = (r.properties.get(t) as { __webglTexture: WebGLTexture }).__webglTexture;
  const at = D ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, form = t.format === THREE.RedFormat ? gl.RED : gl.RGBA, type = t.type === THREE.UnsignedShort5551Type ? gl.UNSIGNED_SHORT_5_5_5_1 : gl.UNSIGNED_BYTE, row = data.length / (H * (D || 1)), rows = Math.max(1, Math.floor(PIECE / (row * data.BYTES_PER_ELEMENT)));
  const bind = () => { s.bindTexture(at, own); s.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); s.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); s.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); s.pixelStorei(gl.UNPACK_ALIGNMENT, 1); };
  let t0 = performance.now();
  for (let z = 0; z < (D || 1); z++) for (let y = 0; y < H; y += rows) {
    const n = Math.min(rows, H - y), part = data.subarray((z * H + y) * row, (z * H + y + n) * row); bind();
    if (D) gl.texSubImage3D(at, 0, 0, y, z, W, n, 1, form, type, part); else gl.texSubImage2D(at, 0, 0, y, W, n, form, type, part);
    if (performance.now() - t0 > 6) { await rest(); t0 = performance.now(); }
  }
  if (t.generateMipmaps) { bind(); gl.generateMipmap(at); }
  t.onUpdate = done; done?.(t as never);
}
const big = (t: THREE.Texture): t is Raw => { const i = t.image as { data?: ArrayLike<number> & { byteLength: number } } | null; return ((t as THREE.DataTexture).isDataTexture || (t as THREE.DataArrayTexture).isDataArrayTexture) && !!i?.data && i.data.byteLength > PIECE && (t.type === THREE.UnsignedByteType || t.type === THREE.UnsignedShort5551Type) && (t.format === THREE.RGBAFormat || t.format === THREE.RedFormat) && !t.mipmaps?.length; };
/** Resolves when the graphics card has the texture. Must not be drawn with before that. */
export function send(t: THREE.Texture): Promise<void> {
  const r = card, was = under.get(t); if (was?.v === t.version) return was.p; if (!r || !t.version) return Promise.resolve();
  const fresh = !was && (r.properties.get(t) as { __version?: number }).__version === undefined, p = fresh && big(t) ? pieces(r, t) : (r.initTexture(t), Promise.resolve());
  under.set(t, { v: t.version, p }); return p;
}
