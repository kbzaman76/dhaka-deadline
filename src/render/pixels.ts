/** Pictures cut into the bytes of texture arrays. Plain canvas work without three.js, so that it can run off the main thread (src/prep) and, where that is not possible, on it. */
import { LAYERS } from '../../shared/map/structures/mesh';
import { GND, MAT, SHEET, UP } from './city/blocks-tiles';
import type { QualityName } from '../quality';

export type Img = CanvasImageSource & { width: number; height: number };
/** Reads a picture without the page's help, its bytes as they are in the file. */
export async function picture(url: string): Promise<ImageBitmap> { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
type G2 = CanvasRenderingContext2D;
function board(w: number, h: number, alpha = true): G2 {
  let c: HTMLCanvasElement | OffscreenCanvas; if (typeof document === 'undefined') c = new OffscreenCanvas(w, h); else { c = document.createElement('canvas'); c.width = w; c.height = h; }
  return c.getContext('2d', { willReadFrequently: true, alpha }) as G2;
}

// ------------------------------------------------------------------ open buildings
const COLS = 6, TILE = 512;
function pixels(img: Img, sx: number, sy: number, sw: number, sh: number, w: number, h: number) {
  const g = board(w, h); g.imageSmoothingQuality = 'high'; g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h); return g.getImageData(0, 0, w, h).data;
}
/** Compression smears neighbouring tiles into the outer pixels: take those from further in. */
function cleanEdges(d: Uint8ClampedArray, n: number, e: number) {
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const cx = Math.min(n - 1 - e, Math.max(e, x)), cy = Math.min(n - 1 - e, Math.max(e, y)); if (cx === x && cy === y) { x = n - 1 - e; continue; } // clean middle: jump to the far edge
    const a = (y * n + x) * 4, b = (cy * n + cx) * 4; d[a] = d[b]; d[a + 1] = d[b + 1]; d[a + 2] = d[b + 2];
  }
  return d;
}
export const surfaceSize = (q: QualityName) => (q === 'high' ? 512 : 256);
/** Tile sheets -> texture array. rgb = colour, a = how much of the vertex colour shows (or coverage for nets). */
export function surfacePixels(col: Img, msk: Img, size: number): Uint8Array {
  const n = LAYERS.length, data = new Uint8Array(size * size * 4 * n);
  for (let l = 0; l < n; l++) {
    const x = l % COLS, y = Math.floor(l / COLS);
    const e = size / 256 + 1, c = cleanEdges(pixels(col, x * TILE, y * TILE, TILE, TILE, size, size), size, e), m = cleanEdges(pixels(msk, (x * TILE) / 2, (y * TILE) / 2, TILE / 2, TILE / 2, size, size), size, e), o = l * size * size * 4;
    for (let i = 0; i < size * size * 4; i += 4) { data[o + i] = c[i]; data[o + i + 1] = c[i + 1]; data[o + i + 2] = c[i + 2]; data[o + i + 3] = m[i]; }
  }
  return data;
}
export function heightPixels(msk: Img, size: number): Uint8Array {
  const n = LAYERS.length, data = new Uint8Array(size * size * n), mh = msk.height / 2;
  for (let l = 0; l < n; l++) { const m = pixels(msk, ((l % COLS) * TILE) / 2, mh + (Math.floor(l / COLS) * TILE) / 2, TILE / 2, TILE / 2, size, size), o = l * size * size; for (let i = 0; i < size * size; i++) data[o + i] = m[i * 4]; }
  return data;
}
/** One tile of the baked light: row in the picture, row in the atlas, rows. */
export type LightRow = [number, number, number];
/** Unpacks tiles of the baked light from index `from` on for about ms milliseconds; returns where to go on. The three planes of the picture lie side by side: read one tile at a time, so the whole picture never exists unpacked. */
export function lightPixels(img: Img, todo: LightRow[], W: number, d: Uint8Array, from = 0, ms = 1e9): number {
  const t0 = performance.now(); let n = from; if (n >= todo.length) return n;
  const g = board(W * 3, Math.max(...todo.map((q) => q[2])));
  while (n < todo.length) {
    const [src, y0, rows] = todo[n++]; g.drawImage(img, 0, src, W * 3, rows, 0, 0, W * 3, rows); const p = g.getImageData(0, 0, W * 3, rows).data;
    for (let y = 0, o = y0 * W * 4; y < rows; y++) for (let x = 0, q = y * W * 12; x < W; x++, o += 4, q += 4) { d[o] = p[q]; d[o + 1] = p[q + W * 4]; d[o + 2] = p[q + W * 8]; }
    if (performance.now() - t0 > ms) break;
  }
  return n;
}

// ------------------------------------------------------------------ closed buildings
/** Tile sizes of the three sheets: surfaces, upper floors, ground floors. */
export const sheetSizes = (q: QualityName): [number, number, number] => (q === 'high' ? [512, 320, 512] : q === 'mid' ? [256, 224, 288] : [128, 128, 224]);
export const SHEETS = { mat: { count: MAT.length, cols: SHEET.mat }, up: { count: UP.length, cols: SHEET.up }, gnd: { count: GND.length, cols: SHEET.gnd } } as const;
export type SheetName = keyof typeof SHEETS;
/** A whole sheet at once: scaled in one go, then cut into layers. img: colours, masks. */
export function sheetPixels(name: SheetName, img: Img[], n: number): Uint8Array {
  const { count, cols } = SHEETS[name], d = new Uint8Array(n * n * 4 * count);
  const rows = Math.ceil(count / cols), W = n * cols, H = n * rows;
  // a sheet from another version of the game would put rain masks on roofs: better plain walls, and one line in the log
  if (img.some((i) => Math.abs(i.width / cols - i.height / rows) > 1)) { console.warn(`city sheet "${name}" does not match this version (${img[0].width} x ${img[0].height}, expected ${cols} x ${rows} square tiles): run tools/build-facades.ts`); d.fill(215); for (let i = 3; i < d.length; i += 4) d[i] = 255; return d; }
  const g = board(W, H, false); g.imageSmoothingQuality = 'medium'; const [col, msk] = img.map((i) => { g.drawImage(i, 0, 0, W, H); return new Uint32Array(g.getImageData(0, 0, W, H).data.buffer); }), to = new Uint32Array(d.buffer);
  // the outermost pixels of a tile are taken from one further in: compression and scaling smear the neighbours into them
  for (let l = 0; l < count; l++) { const x0 = (l % cols) * n, y0 = Math.floor(l / cols) * n; let o = l * n * n; for (let j = 0; j < n; j++) { const r = (y0 + (j < 1 ? 1 : j > n - 2 ? n - 2 : j)) * W + x0; for (let i = 0; i < n; i++, o++) { const p = r + (i < 1 ? 1 : i > n - 2 ? n - 2 : i); to[o] = (col[p] & 0xffffff) | (msk[p] << 24); } } }
  return d;
}

// ------------------------------------------------------------------ ground and sky
/** A picture of `ch` grey tiles stacked vertically, split into the channels of one RGBA picture. */
export function unstackPixels(img: Img, ch: number): Uint8Array {
  const n = img.width, g = board(n, n * ch); g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, n, n * ch).data, out = new Uint8Array(n * n * 4);
  for (let k = 0; k < ch; k++) for (let i = 0, o = k * n * n * 4; i < n * n; i++) out[i * 4 + k] = px[o + i * 4];
  if (ch < 4) for (let i = 0; i < n * n; i++) out[i * 4 + 3] = 255;
  return out;
}
