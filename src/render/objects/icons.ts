/** Hand-drawn vector icons for everything that is not a gun. Same light two-tone treatment as the gun icons. */
import type { LootKind } from '../../../shared/items';

const HI = '#f2f8fa', MID = '#c3ced3', LOW = '#8b999f', GAP = '#39464c', TIME = '#39ff88';
type C = CanvasRenderingContext2D;
/** Rounded polygon on a 100 x 100 board. */
function poly(c: C, pts: [number, number][], fill: string, r = 3) {
  c.fillStyle = fill; c.beginPath();
  const n = pts.length, mid = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
  const s = mid(pts[n - 1], pts[0]); c.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) { const e = mid(pts[i], pts[(i + 1) % n]); c.arcTo(pts[i][0], pts[i][1], e[0], e[1], r); c.lineTo(e[0], e[1]); }
  c.closePath(); c.fill();
}
const rect = (c: C, x: number, y: number, w: number, h: number, fill: string, r = 2) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const disc = (c: C, x: number, y: number, r: number, fill: string) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const ring = (c: C, x: number, y: number, r: number, w: number, col: string, a = 0, b = Math.PI * 2) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); };
const line = (c: C, p: number[], w: number, col: string) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) (i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[i], p[i + 1])); c.stroke(); };

function bullet(c: C, x: number, y: number, w: number, h: number) {
  rect(c, x, y + h * 0.42, w, h * 0.5, MID, 2); rect(c, x - 1, y + h * 0.93, w + 2, h * 0.07, LOW, 1);
  c.fillStyle = HI; c.beginPath(); c.moveTo(x + 1, y + h * 0.39); c.lineTo(x + 1, y + h * 0.27); c.quadraticCurveTo(x + 1.5, y + h * 0.06, x + w / 2, y); c.quadraticCurveTo(x + w - 1.5, y + h * 0.06, x + w - 1, y + h * 0.27); c.lineTo(x + w - 1, y + h * 0.39); c.closePath(); c.fill();
}
function vest(c: C, level: number) {
  poly(c, [[25, 8], [37, 8], [41, 25], [59, 25], [63, 8], [75, 8], [79, 32], [88, 40], [85, 92], [15, 92], [12, 40], [21, 32]], HI, 4);
  poly(c, [[27, 36], [73, 36], [75, 62], [25, 62]], MID, 3);
  const n = 3, w = 13; for (let i = 0; i < n; i++) rect(c, 26.5 + i * 17, 67, w, 18, i < level ? GAP : LOW, 2);
  for (let i = 0; i < level; i++) line(c, [40, 56 - i * 7, 50, 50 - i * 7, 60, 56 - i * 7], 3.6, GAP);
}
const DRAW: Record<string, (c: C) => void> = {
  ammo(c) { bullet(c, 12, 20, 19, 64); bullet(c, 40.5, 8, 19, 76); bullet(c, 69, 20, 19, 64); rect(c, 8, 87, 84, 6, LOW, 3); },
  med(c) {
    c.strokeStyle = MID; c.lineWidth = 7; c.beginPath(); c.roundRect(35, 13, 30, 22, 6); c.stroke();
    rect(c, 6, 25, 88, 63, HI, 9); rect(c, 6, 74, 88, 14, MID, 7); rect(c, 6, 70, 88, 9, MID, 0);
    rect(c, 42, 33, 16, 44, '#e2483d', 2); rect(c, 28, 47, 44, 16, '#e2483d', 2);
  },
  vest1: (c) => vest(c, 1), vest2: (c) => vest(c, 2), vest3: (c) => vest(c, 3),
  helmet(c) {
    c.fillStyle = HI; c.beginPath(); c.moveTo(9, 60); c.bezierCurveTo(6, 22, 32, 10, 53, 11); c.bezierCurveTo(80, 12, 92, 34, 92, 56); c.lineTo(80, 60); c.lineTo(72, 58); c.lineTo(66, 78); c.lineTo(48, 78); c.lineTo(44, 64); c.closePath(); c.fill();
    c.fillStyle = MID; c.beginPath(); c.moveTo(9, 60); c.lineTo(44, 64); c.lineTo(72, 58); c.lineTo(92, 56); c.lineTo(92, 50); c.lineTo(72, 51); c.lineTo(43, 56); c.lineTo(8.6, 52); c.closePath(); c.fill();
    disc(c, 57, 66, 6, LOW); line(c, [60, 78, 52, 92, 34, 90], 5, LOW); rect(c, 74, 26, 12, 9, LOW, 2);
  },
  frag(c) {
    ring(c, 71, 20, 10, 5, LOW); rect(c, 40, 8, 20, 17, MID, 3); poly(c, [[45, 6], [70, 14], [84, 44], [78, 50], [64, 24], [45, 18]], LOW, 4);
    disc(c, 47, 61, 33, HI); c.save(); c.beginPath(); c.arc(47, 61, 33, 0, 7); c.clip();
    for (const y of [46, 61, 76]) line(c, [10, y, 84, y], 3.6, GAP); for (const x of [31, 47, 63]) line(c, [x, 24, x, 98], 3.6, GAP); c.restore();
  },
  smoke(c) {
    rect(c, 39, 6, 18, 12, MID, 3); poly(c, [[48, 5], [66, 9], [78, 40], [71, 43], [62, 20], [48, 14]], LOW, 4);
    rect(c, 27, 18, 40, 76, HI, 6); rect(c, 27, 34, 40, 11, GAP, 0); rect(c, 27, 80, 40, 5, MID, 0);
    for (const [x, y, r] of [[38, 62, 6], [48, 57, 8], [57, 63, 6]] as const) disc(c, x, y, r, LOW); rect(c, 33, 62, 29, 7, LOW, 3);
  },
  adren(c) {
    c.save(); c.translate(50, 50); c.rotate(Math.PI / 4); c.translate(-50, -50);
    line(c, [50, 76, 50, 104], 3, MID); rect(c, 44, 68, 12, 9, LOW, 2); rect(c, 37, 18, 26, 51, HI, 4); rect(c, 42, 34, 16, 30, '#ff9d3c', 2);
    for (const y of [28, 38, 48, 58]) line(c, [58, y, 63, y], 2.4, GAP); rect(c, 30, 12, 40, 7, MID, 3); rect(c, 46, -4, 8, 18, LOW, 1); rect(c, 36, -8, 28, 7, HI, 3); c.restore();
  },
  time(c) {
    rect(c, 20, 6, 60, 9, TIME, 3); rect(c, 20, 85, 60, 9, TIME, 3);
    c.strokeStyle = TIME; c.lineWidth = 5; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(28, 17); c.lineTo(72, 17); c.bezierCurveTo(72, 38, 55, 43, 54, 50); c.bezierCurveTo(55, 57, 72, 62, 72, 83); c.lineTo(28, 83); c.bezierCurveTo(28, 62, 45, 57, 46, 50); c.bezierCurveTo(45, 43, 28, 38, 28, 17); c.closePath(); c.stroke();
    c.fillStyle = TIME; c.beginPath(); c.moveTo(35, 32); c.lineTo(65, 32); c.quadraticCurveTo(52, 42, 50, 47); c.quadraticCurveTo(48, 42, 35, 32); c.fill();
    c.beginPath(); c.moveTo(33, 80); c.lineTo(67, 80); c.quadraticCurveTo(58, 66, 50, 65); c.quadraticCurveTo(42, 66, 33, 80); c.fill(); line(c, [50, 48, 50, 66], 2.4, TIME);
  },
  pulse(c) {
    ring(c, 50, 50, 43, 6, HI); ring(c, 50, 50, 27, 4, LOW); line(c, [50, 14, 50, 86], 2.6, LOW); line(c, [14, 50, 86, 50], 2.6, LOW);
    c.fillStyle = HI; c.globalAlpha = 0.45; c.beginPath(); c.moveTo(50, 50); c.arc(50, 50, 40, -Math.PI * 0.5, -Math.PI * 0.18); c.closePath(); c.fill(); c.globalAlpha = 1;
    line(c, [50, 50, 83.8, 28.5], 5, HI); disc(c, 50, 50, 6, HI); disc(c, 32, 36, 5.5, '#ff5548'); disc(c, 64, 69, 5.5, '#ff5548');
  },
};
export function drawItemIcon(c: CanvasRenderingContext2D, kind: LootKind | 'pulse', W: number, H: number) {
  const f = DRAW[kind]; if (!f) return;
  const s = Math.min(W, H) / 108; c.save(); c.translate(W / 2 - 50 * s, H / 2 - 50 * s); c.scale(s, s); f(c); c.restore();
}
