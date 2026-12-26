/** Side-view icons, light on transparent. Plain canvas work without three.js: done by the artist (src/prep/artist.ts), or by the page. */
import type { LootKind, WeaponId } from '../../shared/items';
import { drawItemIcon } from './objects/icons';

/** What a gun looks like from the side: the arrays of its mesh. */
export interface GunShape { pos: Float32Array; nor: Int8Array; col: Uint8Array; mat: Uint8Array; idx: Uint16Array | Uint32Array; min: [number, number, number]; max: [number, number, number] }
export interface IconAsk { /** w1..w7, a LootKind or 'pulse' */ k: string; /** size in CSS pixels, drawn at twice that */ w: number; h: number }
type Board = HTMLCanvasElement | OffscreenCanvas;
const board = (w: number, h: number): Board => { if (typeof document === 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function paintIcon({ k, w, h }: IconAsk, gun: (id: WeaponId) => GunShape): Board {
  const W = Math.max(2, Math.round(w * 2)), H = Math.max(2, Math.round(h * 2)), S = 3, big = board(W * S, H * S), c = big.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  if (/^w[1-7]$/.test(k)) drawGun(c, gun(+k[1] as WeaponId), W * S, H * S); else if (k !== 'w0') drawItemIcon(c, k as LootKind | 'pulse', W * S, H * S);
  const out = board(W, H), o = out.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D; o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high'; o.drawImage(big, 0, 0, W, H); return out;
}
/** Paints the gun's triangles back to front: right side, muzzle to the right, tones from the real materials. */
function drawGun(c: CanvasRenderingContext2D, g: GunShape, W: number, H: number) {
  const { pos, nor, col, mat, idx, min, max } = g, unit = (v: number) => Math.max(v / 127, -1);
  const pad = 0.05 * Math.min(W, H) + 3, lz = max[2] - min[2], ly = max[1] - min[1];
  const s = Math.min((W - pad * 2) / lz, (H - pad * 2) / ly), cz = (max[2] + min[2]) / 2, cy = (max[1] + min[1]) / 2;
  const tris: { d: number; q: number[]; t: number }[] = [];
  for (let i = 0; i < idx.length; i += 3) {
    const v = [idx[i], idx[i + 1], idx[i + 2]];
    const q: number[] = []; let d = 0, ny = 0, nx = 0, lum = 0;
    for (const j of v) { q.push(W / 2 - (pos[j * 3 + 2] - cz) * s, H / 2 - (pos[j * 3 + 1] - cy) * s); d += pos[j * 3]; nx += unit(nor[j * 4]); ny += unit(nor[j * 4 + 1]); lum += (col[j * 3] / 255) * 0.3 + (col[j * 3 + 1] / 255) * 0.55 + (col[j * 3 + 2] / 255) * 0.15; }
    if (nx < -0.3) continue; // far side
    // near-white metal, greyer furniture, darker creases from the baked occlusion, bevels lit from above
    const kind = Math.round(mat[v[0] * 4 + 3] / 40), base = kind === 1 ? 0.74 : kind === 2 ? 0.84 : 0.95;
    const t = base + (ny / 3) * 0.1 - (1 - Math.min(1, Math.sqrt(lum / 3) * 3.2)) * 0.16;
    tris.push({ d: d / 3, q, t });
  }
  tris.sort((x, y) => x.d - y.d);
  c.lineJoin = 'round'; c.lineWidth = 1.6;
  for (const { q, t } of tris) {
    const l = Math.round(Math.max(0.45, Math.min(1, t)) * 255);
    c.fillStyle = c.strokeStyle = `rgb(${Math.round(l * 0.965)},${Math.round(l * 0.99)},${l})`;
    c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); c.lineTo(q[4], q[5]); c.closePath(); c.fill(); c.stroke();
  }
}
/** The icons the interface shows, in the sizes it asks for (src/ui/icons.ts). One that is missing here is drawn when it is first needed. */
export const ICONS: IconAsk[] = [...[2, 1, 3, 4, 5, 6, 7].map((n) => ({ k: 'w' + n, w: 256, h: 88 })), ...['ammo', 'med', 'vest1', 'vest2', 'vest3', 'helmet', 'frag', 'smoke', 'adren'].map((k) => ({ k, w: 128, h: 128 }))];
