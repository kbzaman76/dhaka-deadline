/**
 * Works with pictures off the main thread: cuts tile sheets into texture arrays, paints the letters on all signs and the icons of the interface.
 * Every step is the same function the page would call itself.
 */
import type { SignDef } from '../../shared/map/structures/mesh';
import type { QualityName } from '../quality';
import { bareSigns, paintSigns as paintShops, signSheet } from '../render/city/blocks-signs';
import { ICONS, paintIcon, type GunShape } from '../render/icon-paint';
import { heightPixels, picture, SHEETS, sheetPixels, sheetSizes, surfacePixels, surfaceSize, unstackPixels, type SheetName } from '../render/pixels';
import type { Paint } from '../render/painted';
import { paintSigns, structSheet } from '../render/structures-signs';
import type { Letters } from './letters';

export type Ask =
  | { t: 'go'; q: QualityName; origin: string; letters: Letters[] }
  /** the boards of the open buildings */
  | { t: 'signs'; signs: SignDef[] }
  | { t: 'icons'; guns: GunShape[] };
/** v null: this could not be done here. */
export type Answer = { k: string; v: unknown };

const say = (k: string, v: unknown, give: ArrayBufferLike[] = []) => postMessage({ k, v } satisfies Answer, { transfer: give as Transferable[] });
let origin = '', q: QualityName = 'mid', fonts: Promise<boolean> = Promise.resolve(false);
/** Reads pictures, makes something of them, and lets them go. */
async function cut(names: string[], make: (i: ImageBitmap[]) => void) { const got = await Promise.all(names.map((n) => picture(`${origin}/${n}`))); make(got); for (const i of got) i.close(); }
const bytes = (k: string, v: Uint8Array) => say(k, v, [v.buffer]);
/** The letters of the page. false when they would look different here. */
async function letters(l: Letters[]): Promise<boolean> {
  const here = (self as unknown as { fonts?: FontFaceSet }).fonts; if (!here || !l.length) return false;
  for (const { family, src, size, look } of l) { const f = new FontFace(family, src, { ...look, sizeAdjust: size } as FontFaceDescriptors); if (size !== '100%' && (f as unknown as { sizeAdjust?: string }).sizeAdjust !== size) return false; await f.load(); here.add(f); }
  return true;
}
/** Painted by the processor: the pixels are read back at once, and the graphics card is busy with shaders at that time. */
const board = (w: number, h: number, alpha: boolean) => new OffscreenCanvas(w, h).getContext('2d', { alpha, willReadFrequently: true }) as unknown as CanvasRenderingContext2D;
/** Paints `count` things and looks up now and then, for something more urgent may have come in. */
async function all(count: number, paint: (from: number, until: number) => number) { for (let n = 0; n < count;) { n = paint(n, performance.now() + 25); if (n < count) await new Promise((r) => setTimeout(r, 0)); } }

/** One thing after another, in the order it was asked for. */
let turn: Promise<unknown> = Promise.resolve();
const then = (k: string, f: () => unknown) => { turn = turn.then(f).catch(() => say(k, null)); };
onmessage = (e: MessageEvent<Ask>) => {
  const j = e.data;
  if (j.t === 'signs') {
    then('town signs', async () => {
      if (!(await fonts)) throw 0; const s = structSheet(j.signs, q), g = board(s.W, s.H, true); await all(j.signs.length, (from, until) => paintSigns(g, j.signs, s.cells, from, until));
      const d = new Uint8Array(g.getImageData(0, 0, s.W, s.H).data.buffer); say('town signs', { d, W: s.W, H: s.H } satisfies Paint, [d.buffer]);
    }); return;
  }
  if (j.t === 'icons') { then('icons', async () => { const blobs = await Promise.all(ICONS.map((i) => (paintIcon(i, (id) => j.guns[id - 1]) as OffscreenCanvas).convertToBlob({ type: 'image/png' }))); say('icons', blobs); }); return; }
  q = j.q; origin = j.origin; fonts = letters(j.letters).catch(() => false);
  const size = surfaceSize(q), [mat, up, gnd] = sheetSizes(q), n: Record<SheetName, number> = { mat, up, gnd };
  const pics = [
    cut(['tex/struct-col.webp', 'tex/struct-msk.webp'], ([c, m]) => { bytes('surface', surfacePixels(c, m, size)); if (q === 'high') bytes('relief', heightPixels(m, 256)); }).catch(() => say('surface', null)),
    ...(Object.keys(SHEETS) as SheetName[]).map((s) => cut([`tex/city-${s}.webp`, `tex/city-${s}-m.webp`], (i) => bytes(`sheet ${s}`, sheetPixels(s, i, n[s]))).catch(() => say(`sheet ${s}`, null))),
    ...['tex/env-clouds.webp', 'tex/city-wear.webp'].map((f) => cut([f], ([i]) => bytes(f, unstackPixels(i, 3))).catch(() => say(f, null))),
  ];
  turn = Promise.all(pics);
  then('signs', async () => {
    if (!(await fonts)) throw 0; const s = signSheet(q), g = board(s.W, s.H, false); bareSigns(g, s); await all(s.cells.length, (from, until) => paintShops(g, s.k, s.cells, from, until));
    const p = g.getImageData(0, 0, s.W, s.H).data, d = new Uint16Array(s.W * s.H); for (let i = 0, o = 0; i < d.length; i++, o += 4) d[i] = ((p[o] & 0xf8) << 8) | ((p[o + 1] & 0xf8) << 3) | ((p[o + 2] & 0xf8) >> 2) | 1;
    say('signs', { d, W: s.W, H: s.H } satisfies Paint, [d.buffer]);
  });
};
