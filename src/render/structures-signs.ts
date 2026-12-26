/** The painted boards of the open buildings. Plain canvas work without three.js: done by the artist (src/prep/artist.ts), or by the page. */
import type { SignDef } from '../../shared/map/structures/mesh';
import type { QualityName } from '../quality';

export interface Cell { x: number; y: number; w: number; h: number }
const SIGN_BG: [string, string, string][] = [['#9c2f22', '#f6e7c2', '#f0b63c'], ['#1f4f78', '#fbf3dc', '#f0c24a'], ['#1f5b41', '#fdf2d2', '#e9b949'], ['#e2b23c', '#7a1f16', '#1f3f5c'], ['#efe4c8', '#8f2a1e', '#1f4f78'], ['#2b2f33', '#f3cf63', '#c8402e'], ['#7a2f4c', '#fcefd6', '#f0b63c'], ['#efe4c8', '#1d4d6e', '#b23a28']];
/** Boards get pixels by their real height, tall ones first in rows. The density gives way until everything fits. */
/** Where every board lies on the sheet of a quality level. */
export function structSheet(signs: SignDef[], q: QualityName): { W: number; H: number; cells: Cell[] } { const W = q === 'low' ? 1024 : 2048, l = layoutSigns(signs, W, q === 'high' ? 4096 : W, q === 'low' ? 56 : 110); return { W, H: l.H, cells: l.cells }; }
function layoutSigns(signs: SignDef[], W: number, maxH: number, density: number): { cells: Cell[]; H: number } {
  const order = signs.map((_, i) => i).sort((a, b) => signs[b].h - signs[a].h || a - b), cells: Cell[] = [];
  for (let D = density; ; D *= 0.9) {
    let x = 0, y = 0, row = 0;
    for (const i of order) { const s = signs[i], h = Math.round(Math.min(280, Math.max(D < 24 ? 12 : 26, s.h * D))), w = Math.max(4, Math.min(W, Math.round(s.ar * h))); if (x + w > W) { x = 0; y += row; row = 0; } cells[i] = { x, y, w, h }; x += w; row = Math.max(row, h); }
    if (y + row <= maxH) return { cells, H: Math.max(4, Math.min(maxH, Math.ceil((y + row) / 64) * 64)) };
  }
}
/** `{bg,fg}text`: a board in given colours; bg x = loose letters. A line break starts a smaller second line. */
function paintOwn(g: CanvasRenderingContext2D, t: string, bg: string, fg: string, x: number, y: number, w: number, h: number, font: (px: number) => string) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (bg !== 'x') { g.fillStyle = '#' + bg; g.fillRect(x, y, w, h); }
  const L = t.split('\n'), two = L.length > 1; g.fillStyle = '#' + fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  L.slice(0, 3).forEach((s, i) => { let px = h * (two ? (i ? 0.24 : 0.46) : 0.62); g.font = font(px); const tw = g.measureText(s).width, room = w - h * 0.24; if (tw > room) { px *= room / tw; g.font = font(px); } g.fillText(s, x + w / 2, y + h * (two ? (i === 0 ? 0.36 : L.length > 2 ? 0.52 + i * 0.17 : 0.77) : 0.55)); });
  g.restore();
}
/** Paints signs from index `from` until the clock says stop; returns where to go on. */
export function paintSigns(g: CanvasRenderingContext2D, signs: SignDef[], cells: Cell[], from: number, until: number): number {
  const font = (px: number) => `700 ${px}px "Deadline Bangla", "Saira Variable", "Nirmala UI", "Noto Sans Bengali", sans-serif`;
  const one = (s: SignDef, n: number) => {
    const { x, y, w, h } = cells[n], own = /^\{([0-9a-fx]+),([0-9a-f]+)\}/i.exec(s.t);
    if (own) { paintOwn(g, s.t.slice(own[0].length), own[1], own[2], x, y, w, h, font); return; }
    const kind = '~!@'.includes(s.t[0] ?? ' ') ? s.t[0] : '', txt = kind ? s.t.slice(1) : s.t;
    let i = 7; for (let c = 0; c < s.t.length; c++) i = (i * 31 + s.t.charCodeAt(c)) & 0xffff; // looks follow the text, not the order on the map
    let seed = i * 97 + s.t.length * 31; const r = () => { seed = (seed * 16807 + 11) % 2147483647; return (seed & 0xffff) / 0xffff; };
    const [bg, fg, ac] = SIGN_BG[(i * 5 + s.t.length) % SIGN_BG.length];
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    const p = h * 0.075;
    if (kind === '~') { g.fillStyle = '#ded3ba'; g.fillRect(x + 2, y + 2, w - 4, h - 4); g.strokeStyle = '#8c7c5e'; g.lineWidth = h * 0.05; g.strokeRect(x + p, y + p, w - p * 2, h - p * 2); }
    else if (kind === '!') { g.fillStyle = '#e7b52d'; g.fillRect(x, y, w, h); g.strokeStyle = '#1d1b18'; g.lineWidth = h * 0.045; g.strokeRect(x + p, y + p, w - p * 2, h - p * 2); }
    else if (kind !== '@') {
      const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, bg); gr.addColorStop(1, bg); g.fillStyle = gr; g.fillRect(x, y, w, h);
      g.fillStyle = ac; if (i % 3 === 0) { g.fillRect(x, y + h * 0.84, w, h * 0.16); } else if (i % 3 === 1) { g.lineWidth = h * 0.05; g.strokeStyle = ac; g.strokeRect(x + p, y + p, w - p * 2, h - p * 2); } else { g.beginPath(); g.moveTo(x, y); g.lineTo(x + h * 0.55, y); g.lineTo(x + h * 0.2, y + h); g.lineTo(x, y + h); g.fill(); g.beginPath(); g.moveTo(x + w, y); g.lineTo(x + w - h * 0.2, y); g.lineTo(x + w - h * 0.55, y + h); g.lineTo(x + w, y + h); g.fill(); }
    }
    const inset = kind ? h * 0.3 : h * 0.62; let px = h * (kind === '~' ? 0.62 : 0.6); g.font = font(px);
    const tw = g.measureText(txt).width; if (tw > w - inset) { px *= (w - inset) / tw; g.font = font(px); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; const cx = x + w / 2, cy = y + h * (i % 3 === 0 && !kind ? 0.5 : 0.56);
    if (!kind) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillText(txt, cx + px * 0.045, cy + px * 0.05); }
    g.fillStyle = kind === '~' ? '#57452e' : kind === '!' ? '#1d1b18' : kind === '@' ? '#e8e2d2' : fg; g.fillText(txt, cx, cy);
    // weather: faded streaks and chipped edges
    if (kind !== '@') { for (let q = 0; q < 14; q++) { g.fillStyle = `rgba(${q % 2 ? '70,50,35' : '235,225,205'},${0.05 + r() * 0.09})`; const sx = x + r() * w, sw = 1 + r() * h * 0.09; g.fillRect(sx, y + r() * h * 0.4, sw, h * (0.3 + r() * 0.7)); } g.fillStyle = 'rgba(96,58,36,.75)'; for (let q = 0; q < 7; q++) { const e = r() < 0.5; g.fillRect(x + r() * w, e ? y : y + h - h * 0.04, 2 + r() * h * 0.12, h * 0.045); } }
    else { g.globalCompositeOperation = 'destination-out'; for (let q = 0; q < 26; q++) { g.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.6})`; g.fillRect(x + r() * w, y + r() * h, 1 + r() * 5, 2 + r() * h * 0.2); } }
    g.restore();
  };
  let n = from; while (n < signs.length) { one(signs[n], n); n++; if (performance.now() > until) break; }
  return n;
}
