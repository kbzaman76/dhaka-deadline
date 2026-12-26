/**
 * The painted side of the three-wheelers: rickshaw art, number plates, seat covers, louvres and the wire of the doors, all
 * drawn in code on one small sheet. Coordinates are for a 1024 x 512 sheet; a weaker phone gets it at half size.
 */
import * as THREE from 'three';

export type Cell = 'white' | 'plate0' | 'plate1' | 'hire' | 'window' | 'grill' | 'dash' | 'border' | 'back' | 'side' | 'front' | 'hood' | 'seat' | 'canvas' | 'wire' | 'fringe' | 'soft' | 'puff';
const W = 1024, H = 512;
const CELLS: Record<Cell, [x: number, y: number, w: number, h: number]> = {
  white: [0, 0, 32, 32], plate0: [32, 0, 128, 64], plate1: [160, 0, 128, 64], hire: [288, 0, 224, 64], window: [512, 0, 128, 64], grill: [640, 0, 128, 64], dash: [768, 0, 64, 64],
  soft: [832, 0, 64, 64], puff: [896, 0, 64, 64],
  border: [0, 64, 512, 48], fringe: [512, 64, 256, 48],
  back: [0, 128, 384, 240], side: [384, 128, 384, 128], front: [384, 256, 192, 128], hood: [576, 256, 192, 128],
  seat: [768, 64, 256, 128], canvas: [768, 192, 256, 192], wire: [0, 384, 256, 128],
};
/** Corners of a cell in texture space, a hair inside so that neighbours do not bleed in: [u0, v0 (bottom), u1, v1 (top)]. */
export function cellUv(c: Cell): [number, number, number, number] {
  const [x, y, w, h] = CELLS[c], i = c === 'white' ? 12 : 2;
  return [(x + i) / W, 1 - (y + h - i) / H, (x + w - i) / W, 1 - (y + i) / H];
}

type G = CanvasRenderingContext2D;
const RED = '#c8201f', YEL = '#ffd21f', BLU = '#1a4fb4', GRN = '#0f8a4a', PNK = '#ff5c9d', ORG = '#ff8a1e', WHT = '#fff6e2', INK = '#17120f', SKY = '#36b3d9';

function disc(g: G, x: number, y: number, r: number, c: string) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
function flower(g: G, x: number, y: number, r: number, c: string, mid = YEL, n = 6) {
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + 0.3; g.save(); g.translate(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55); g.rotate(a); g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, r * 0.5, r * 0.33, 0, 0, 6.3); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = r * 0.07; g.stroke(); g.restore(); }
  disc(g, x, y, r * 0.3, mid); disc(g, x, y, r * 0.13, RED);
}
function leaf(g: G, x: number, y: number, a: number, l: number, c = GRN) {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -l * 0.34, l, 0); g.quadraticCurveTo(l * 0.5, l * 0.34, 0, 0); g.fill();
  g.strokeStyle = 'rgba(255,246,226,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(l * 0.1, 0); g.lineTo(l * 0.9, 0); g.stroke(); g.restore();
}
function peacock(g: G, x: number, y: number, s: number, dir: 1 | -1) {
  g.save(); g.translate(x, y); g.scale(dir * s, s);
  for (let ring = 2; ring >= 0; ring--) for (let i = 0; i <= 8; i++) {
    const a = -2.95 + i * 0.27, r = 34 + ring * 15, px = Math.cos(a) * r + 6, py = Math.sin(a) * r;
    g.strokeStyle = GRN; g.lineWidth = 2; g.beginPath(); g.moveTo(8, 0); g.lineTo(px, py); g.stroke();
    disc(g, px, py, 7.5, ring % 2 ? GRN : '#12a5a0'); disc(g, px, py, 4.6, YEL); disc(g, px, py, 2.6, BLU);
  }
  g.fillStyle = BLU; g.beginPath(); g.moveTo(-4, 14); g.quadraticCurveTo(26, 22, 30, -4); g.quadraticCurveTo(30, -26, 40, -36); g.quadraticCurveTo(49, -42, 52, -33); g.quadraticCurveTo(44, -26, 45, -6); g.quadraticCurveTo(44, 26, 14, 28); g.quadraticCurveTo(0, 26, -4, 14); g.fill();
  g.fillStyle = '#2f74e0'; g.beginPath(); g.ellipse(20, 12, 13, 8, 0.2, 0, 6.3); g.fill();
  g.fillStyle = ORG; g.beginPath(); g.moveTo(51, -36); g.lineTo(60, -32); g.lineTo(51, -30); g.fill(); disc(g, 46.5, -35, 1.8, WHT); disc(g, 46.8, -35, 0.9, INK);
  g.strokeStyle = BLU; g.lineWidth = 1.6; for (const k of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(43, -39); g.lineTo(42 + k * 9, -50); g.stroke(); disc(g, 42 + k * 9, -51, 2.2, SKY); }
  g.strokeStyle = ORG; g.lineWidth = 2.4; g.beginPath(); g.moveTo(14, 27); g.lineTo(14, 40); g.moveTo(22, 26); g.lineTo(23, 40); g.stroke();
  g.restore();
}
/** Scalloped frame with dots, the way the panels of a rickshaw are edged. */
function frame(g: G, x: number, y: number, w: number, h: number, a: string, b: string, t = 14) {
  g.fillStyle = a; g.fillRect(x, y, w, t); g.fillRect(x, y + h - t, w, t); g.fillRect(x, y, t, h); g.fillRect(x + w - t, y, t, h);
  const step = (len: number) => len / Math.round(len / (t * 1.35));
  for (let i = step(w) / 2; i < w; i += step(w)) for (const yy of [y + t * 0.5, y + h - t * 0.5]) { disc(g, x + i, yy, t * 0.36, b); disc(g, x + i, yy, t * 0.15, RED); }
  for (let i = step(h) / 2; i < h; i += step(h)) for (const xx of [x + t * 0.5, x + w - t * 0.5]) { disc(g, xx, y + i, t * 0.36, b); disc(g, xx, y + i, t * 0.15, RED); }
  g.strokeStyle = WHT; g.lineWidth = 2; g.strokeRect(x + t + 1, y + t + 1, w - 2 * t - 2, h - 2 * t - 2);
}

/** Village evening: river, boat, hut, palms, and two peacocks. */
function river(g: G, w: number, h: number) {
  let q = g.createLinearGradient(0, 0, 0, h * 0.55); q.addColorStop(0, '#2b62c4'); q.addColorStop(0.45, '#ff9d3c'); q.addColorStop(1, '#ffe27a'); g.fillStyle = q; g.fillRect(0, 0, w, h * 0.56);
  disc(g, w * 0.5, h * 0.44, 25, '#ff4a26'); disc(g, w * 0.5, h * 0.44, 19, '#ffcf3a');
  g.fillStyle = '#1c7f46'; g.beginPath(); g.moveTo(0, h * 0.5); g.quadraticCurveTo(w * 0.18, h * 0.38, w * 0.36, h * 0.52); g.lineTo(w * 0.64, h * 0.52); g.quadraticCurveTo(w * 0.84, h * 0.4, w, h * 0.5); g.lineTo(w, h * 0.58); g.lineTo(0, h * 0.58); g.fill();
  q = g.createLinearGradient(0, h * 0.55, 0, h); q.addColorStop(0, '#5ed0ea'); q.addColorStop(1, '#1257a8'); g.fillStyle = q; g.fillRect(0, h * 0.55, w, h * 0.45);
  g.strokeStyle = 'rgba(255,246,226,.75)'; g.lineWidth = 2; for (let i = 0; i < 26; i++) { const x = (i * 97) % w, y = h * 0.6 + ((i * 53) % (h * 0.34)); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 9, y - 4, x + 18, y); g.stroke(); }
  // boat with a sail
  const bx = w * 0.5, by = h * 0.7; g.fillStyle = '#5b2410'; g.beginPath(); g.moveTo(bx - 58, by - 12); g.quadraticCurveTo(bx, by + 20, bx + 58, by - 14); g.quadraticCurveTo(bx, by + 40, bx - 58, by - 12); g.fill();
  g.fillStyle = RED; g.beginPath(); g.moveTo(bx - 4, by - 66); g.quadraticCurveTo(bx + 40, by - 44, bx + 34, by - 2); g.lineTo(bx - 4, by + 2); g.fill(); g.fillStyle = YEL; g.fillRect(bx - 2, by - 38, 33, 8);
  g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(bx - 5, by + 8); g.lineTo(bx - 5, by - 70); g.stroke();
  // hut and palms on the left bank
  g.fillStyle = '#a8551d'; g.fillRect(34, h * 0.4, 44, 26); g.fillStyle = '#f0b23a'; g.beginPath(); g.moveTo(24, h * 0.41); g.lineTo(56, h * 0.28); g.lineTo(88, h * 0.41); g.fill();
  for (const [x, t] of [[w - 60, 84], [w - 34, 66], [100, 74]]) { g.strokeStyle = '#6b3a17'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, h * 0.53); g.quadraticCurveTo(x + 6, h * 0.53 - t * 0.6, x - 2, h * 0.53 - t); g.stroke(); for (let i = 0; i < 7; i++) leaf(g, x - 2, h * 0.53 - t, -2.9 + i * 0.44, 28, i % 2 ? GRN : '#13a457'); }
}

function plate(g: G, x: number, y: number, a: string, b: string) {
  g.fillStyle = '#12633a'; g.fillRect(x, y, 128, 64); g.strokeStyle = WHT; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, 120, 56);
  g.fillStyle = WHT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 21px "Deadline Bangla", "Nirmala UI", sans-serif'; g.fillText(a, x + 64, y + 21, 112); g.font = '700 25px "Deadline Bangla", "Nirmala UI", sans-serif'; g.fillText(b, x + 64, y + 45, 112);
}

export function vehicleArt(half: boolean, aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'), k = half ? 0.5 : 1; c.width = W * k; c.height = H * k;
  const g = c.getContext('2d')!; g.scale(k, k); paint(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  // the letters once more when their typeface has arrived
  if (!document.fonts.check(FACE, 'ঢাকা')) void document.fonts.load(FACE, 'ঢাকা ১২').catch(() => []).then(() => { g.clearRect(0, 0, W, H); paint(g); t.needsUpdate = true; });
  return t;
}
const FACE = '700 27px "Deadline Bangla"';
function paint(g: CanvasRenderingContext2D) {
  const cell = (n: Cell, f: (w: number, h: number) => void) => { const [x, y, w, h] = CELLS[n]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
  // everything opaque white first; only the wire and the fringe have holes
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  plate(g, ...CELLS.plate0.slice(0, 2) as [number, number], 'ঢাকা মেট্রো-থ', '১৪-২৬০৯'); plate(g, ...CELLS.plate1.slice(0, 2) as [number, number], 'ঢাকা মেট্রো-থ', '১১-৭৩৫২');
  cell('hire', (w, h) => { g.fillStyle = '#f7c81e'; g.fillRect(0, 0, w, h); g.fillStyle = '#153a1f'; g.font = '700 34px "Deadline Bangla", "Nirmala UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ভাড়ায় চালিত', w / 2, h / 2 + 2, w - 16); });
  cell('window', (w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#8fa3a8'); q.addColorStop(0.42, '#4d5c61'); q.addColorStop(0.5, '#a8b8ba'); q.addColorStop(0.58, '#48565b'); q.addColorStop(1, '#2c3639'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.strokeStyle = '#1a1d1c'; g.lineWidth = 8; g.strokeRect(0, 0, w, h); });
  cell('grill', (w, h) => { g.fillStyle = '#7f8682'; g.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) { g.fillStyle = '#111312'; g.fillRect(8, 6 + i * 9.5, w - 16, 5); g.fillStyle = '#c4cac6'; g.fillRect(8, 11 + i * 9.5, w - 16, 1.4); } });
  cell('dash', (w, h) => { g.fillStyle = '#1a1b1a'; g.fillRect(0, 0, w, h); disc(g, w / 2, h / 2, 25, '#d9d9d2'); disc(g, w / 2, h / 2, 22, '#0b0c0c'); g.strokeStyle = '#f2efe2'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const a = 2.4 + i * 0.57; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * 16, h / 2 + Math.sin(a) * 16); g.lineTo(w / 2 + Math.cos(a) * 21, h / 2 + Math.sin(a) * 21); g.stroke(); } g.strokeStyle = '#ff5030'; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 - 12, h / 2 + 10); g.stroke(); });
  cell('border', (w, h) => {
    g.fillStyle = RED; g.fillRect(0, 0, w, h); g.fillStyle = YEL; g.fillRect(0, 3, w, 4); g.fillRect(0, h - 7, w, 4);
    for (let i = 0; i < 16; i++) { const x = 16 + i * 32; if (i % 2) flower(g, x, h / 2, 14, i % 4 === 1 ? PNK : WHT); else { leaf(g, x, h / 2, 0.5, 17); leaf(g, x, h / 2, Math.PI - 0.5, 17); leaf(g, x, h / 2, -0.5, 17, '#16b463'); leaf(g, x, h / 2, Math.PI + 0.5, 17, '#16b463'); disc(g, x, h / 2, 4, SKY); } }
  });
  cell('back', (w, h) => {
    river(g, w, h); peacock(g, 104, h * 0.66, 0.95, 1); peacock(g, w - 104, h * 0.66, 0.95, -1);
    for (let i = 0; i < 7; i++) flower(g, 36 + i * ((w - 72) / 6), h - 34, 17, [PNK, WHT, ORG][i % 3]);
    frame(g, 0, 0, w, h, BLU, YEL, 18);
    g.fillStyle = 'rgba(18,14,60,.82)'; g.fillRect(w / 2 - 82, 22, 164, 34); g.fillStyle = YEL; g.font = '700 27px "Deadline Bangla", "Nirmala UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('মায়ের দোয়া', w / 2, 41);
  });
  cell('side', (w, h) => {
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#1fa0d6'); q.addColorStop(1, '#0c5c9c'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    // water lilies between scrolls
    for (const [x, s] of [[w * 0.5, 1.25], [w * 0.2, 0.9], [w * 0.8, 0.9]]) {
      for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.42; g.save(); g.translate(x, h * 0.7); g.rotate(a); g.fillStyle = i % 2 ? PNK : WHT; g.beginPath(); g.ellipse(26 * s, 0, 24 * s, 8.5 * s, 0, 0, 6.3); g.fill(); g.strokeStyle = RED; g.lineWidth = 1.2; g.stroke(); g.restore(); }
      disc(g, x, h * 0.7, 9 * s, YEL); leaf(g, x + 10 * s, h * 0.76, 0.12, 48 * s); leaf(g, x - 10 * s, h * 0.76, Math.PI - 0.12, 48 * s);
    }
    g.strokeStyle = YEL; g.lineWidth = 3.4; for (const x of [w * 0.35, w * 0.65]) { g.beginPath(); for (let t = 0; t < 12; t += 0.3) { const r = 19 - t * 1.5; g.lineTo(x + Math.cos(t) * r, h * 0.38 + Math.sin(t) * r); } g.stroke(); }
    frame(g, 0, 0, w, h, RED, YEL, 13);
  });
  cell('front', (w, h) => {
    g.fillStyle = '#f2b705'; g.fillRect(0, 0, w, h); for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283; g.fillStyle = i % 2 ? RED : ORG; g.beginPath(); g.moveTo(w / 2, h / 2); g.arc(w / 2, h / 2, 120, a, a + 0.157 * 2); g.fill(); }
    disc(g, w / 2, h / 2, 43, BLU); disc(g, w / 2, h / 2, 38, WHT); flower(g, w / 2, h / 2, 34, RED, YEL, 8); for (const [x, y] of [[30, 28], [w - 30, 28], [30, h - 28], [w - 30, h - 28]]) flower(g, x, y, 18, PNK);
    frame(g, 0, 0, w, h, GRN, YEL, 10);
  });
  cell('hood', (w, h) => {
    g.fillStyle = '#1b2f86'; g.fillRect(0, 0, w, h); for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) { const X = 20 + x * 38 + (y % 2) * 19, Y = 22 + y * 42; g.fillStyle = [YEL, PNK, SKY][(x + y) % 3]; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 6 : 14; g.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); } g.fill(); disc(g, X, Y, 3, RED); }
  });
  cell('seat', (w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { const q = g.createLinearGradient(i * 32, 0, i * 32 + 32, 0); q.addColorStop(0, 'rgba(0,0,0,.5)'); q.addColorStop(0.16, 'rgba(0,0,0,.06)'); q.addColorStop(0.5, 'rgba(255,255,255,0)'); q.addColorStop(0.86, 'rgba(0,0,0,.12)'); q.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = q; g.fillRect(i * 32, 0, 32, h); }
    for (const y of [9, h - 9]) { g.strokeStyle = '#e9e2d0'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, y + 3); g.lineTo(w, y + 3); g.stroke(); }
  });
  cell('canvas', (w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { const x = (i * 71) % w, y = (i * 37) % h, q = g.createLinearGradient(x, y, x + 16, y + 9); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.5, `rgba(0,0,0,${0.1 + (i % 4) * 0.03})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x, y - 30, 18, 70); }
    g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 2; for (const x of [w * 0.25, w * 0.5, w * 0.75]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } g.strokeStyle = 'rgba(255,255,255,.55)'; g.setLineDash([4, 3]); g.lineWidth = 1; for (const x of [w * 0.25, w * 0.5, w * 0.75]) { g.beginPath(); g.moveTo(x + 4, 0); g.lineTo(x + 4, h); g.stroke(); } g.setLineDash([]);
  });
  // wire of the doors: diamonds; the bright pixels stay, the rest is cut away
  { const [x, y, w, h] = CELLS.wire; g.clearRect(x, y, w, h); cell('wire', () => { g.strokeStyle = '#fff'; g.lineWidth = 3.6; g.beginPath(); for (let i = -h; i < w + h; i += 21.3333) { g.moveTo(i, 0); g.lineTo(i + h, h); g.moveTo(i + h, 0); g.lineTo(i, h); } g.stroke(); }); }
  { const [x, y, w, h] = CELLS.fringe; g.clearRect(x, y, w, h); cell('fringe', () => { g.fillStyle = YEL; g.fillRect(0, 0, w, 12); g.fillStyle = RED; g.fillRect(0, 10, w, 5); for (let i = 0; i < 16; i++) { const X = i * 16 + 8; g.fillStyle = [RED, YEL, GRN, PNK][i % 4]; g.beginPath(); g.moveTo(X - 7, 12); g.lineTo(X + 7, 12); g.lineTo(X + 4, 34); g.lineTo(X, 47); g.lineTo(X - 4, 34); g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(X - 0.7, 14, 1.4, 28); } }); }
  // a soft round blot for the shade under a body, and an uneven puff for smoke and flames
  const blot = (n: Cell, f: () => void) => { const [x, y, w, h] = CELLS[n]; g.clearRect(x, y, w, h); cell(n, f); };
  blot('soft', () => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(0.55, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  blot('puff', () => { for (let i = 0; i < 17; i++) { const a = i * 2.399, r = 1.2 + Math.sqrt(i / 17) * 17, X = 32 + Math.cos(a) * r, Y = 32 + Math.sin(a) * r, R = 8 + ((i * 7) % 5) * 1.3, q = g.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, 'rgba(255,255,255,.42)'); q.addColorStop(0.5, 'rgba(255,255,255,.22)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); } });
}
