/** The tall buildings of Motijheel and Dilkusha, one piece each. The frame stands at ground level in the middle of the plan, front +Z; a[0] is where the facade starts (what is below is built from parts). */
import type { Mesher } from '../../structures/mesh';
import { rnd, type Piece } from '../../structures/pieces';
import { bands, coat, crown, fins, flat, glass, lid, life, ngon, pane, rect, roofBits, sides, wallOf, type P2 } from './motijheel-faces';

const S = 3.2;
const body = (M: Mesher, p: P2[], y0: number, y1: number, hex: number, metal = 0.25) => { glass(M, hex, metal); wallOf(M, p, y0, y1); };

export const TOWERS: Record<string, Piece> = {
  /** Bangladesh Bank annex: 30 storeys of cream spandrels, a blank core on the north side, a slotted core rising out of the back. a: width, depth, height, podium height. */
  'motijheel-bbtower'(M, p) {
    const [w, d, H, y0] = p.a!, P = rect(w, d), n = Math.round((H - y0) / S), cream = 0xc9c3a0;
    M.kind('main'); body(M, P, y0, H, 0x2b3236);
    sides(M, P, 0, (l, i) => {
      coat(M, cream, 'concrete'); bands(M, l, y0, H - y0, n, 0.36, 0.34, { ext: 0.34 }); M.box(0, H, 0.2, l + 0.8, 2.2, 0.44, 'zxXy');
      if (!M.far) { coat(M, 0x3a3d3b, 'metal'); fins(M, l, y0, H - y0, Math.round(l / 1.35), 0.07, 0.3, false); }
      if (i === 2) { // back: the slotted core
        const c = l * 0.46; coat(M, 0xd2cdaf, 'concrete'); M.box(0, y0 - 1, 0.95, c, H - y0 + 6.4, 1.9, 'zy');
        M.paint(0x24282a, 0.5); for (let f = 0; f < n; f++) for (const x of M.far ? [0] : [-1.05, -0.35, 0.35, 1.05]) flat(M, x - (M.far ? 1.3 : 0.24), x + (M.far ? 1.3 : 0.24), y0 + f * S + 1.1, y0 + f * S + 2.7, 1.92);
        if (M.far) { coat(M, 0xd2cdaf, 'concrete'); for (const x of [-0.7, 0, 0.7]) M.box(x, y0, 1.95, 0.24, H - y0, 0.08, 'zyY'); }
      }
      if (i === 3) { coat(M, 0xc2bd9d, 'concrete'); M.box(-l / 2 + 1.9, y0 - 1, 0.8, 3.8, H - y0 - 3, 1.6, 'zy'); }
      life(M, l, y0, H - y0, n, Math.round(l / 2.7), 0.38, 0.98, i + 1, { ac: 0, max: 6 });
    });
    coat(M, 0x9a9684, 'concrete'); lid(M, P, H + 1.6); roofBits(M, H + 1.6, 0, -d * 0.18, w * 0.4, d * 0.36, 3.2, 0xc9c3a0, 9);
  },
  /** The two ribbed raised hands holding a ball in front of the annex. */
  'motijheel-hands'(M) {
    M.kind('main'); coat(M, 0x8c887e, 'concrete'); M.lathe(0, 0, 0, [[2.1, 0], [2.1, 0.45], [1.5, 0.45], [1.5, 0.8], [0, 0.8]], 14);
    M.paint(0x4c5257, 0.35, 'metal', 0.55);
    for (const s of [-1, 1]) {
      const rib = M.far ? 1 : 4;
      for (let i = 0; i < rib; i++) { const z = (i - (rib - 1) / 2) * 0.24, r = M.far ? 0.42 : 0.13; M.bar([s * 0.34, 0.8, z], [s * 0.52, 3.3, z], r); M.bar([s * 0.52, 3.3, z], [s * 1.35, 4.2, z], r); M.bar([s * 1.35, 4.2, z], [s * 1.05, 5.4, z], r); }
    }
    M.paint(0x3a3f44, 0.16, 'plain', 0.75); M.lathe(0, 3.45, 0, [[0, 0], [0.42, 0.1], [0.68, 0.42], [0.68, 0.72], [0.42, 1.04], [0, 1.14]], 14, true);
  },
  /** Coloured ceramic wall of village life round the annex podium. a: width, height. */
  'motijheel-mural'(M, p) {
    const [w, h] = p.a!; M.kind('main'); coat(M, 0xcdbb8c, 'plain'); flat(M, -w / 2, w / 2, 0, h);
    const C = [0x3f7a4a, 0x8a4a32, 0xd8a23a, 0x5f9a94, 0xb8543a, 0x2f5a72, 0xe3d3a4, 0x7a9a4c], n = Math.round(w * (M.far ? 1.1 : 3.2));
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.5 + rnd(p, i) * (w - 1), y = 0.3 + rnd(p, i + 400) * (h - 0.6), r = 0.18 + rnd(p, i + 800) * (M.far ? 0.5 : 0.36), k = M.far ? 5 : 7, z = 0.01 + (i % 5) * 0.004; M.paint(C[(rnd(p, i + 90) * 8) | 0], 0.6);
      for (let j = 0; j < k; j++) { const a = (j / k) * 6.283, b = ((j + 1) / k) * 6.283, q = 0.7 + rnd(p, i) * 0.6; M.tri([x, y, z], [Math.max(-w / 2, Math.min(w / 2, x + Math.cos(a) * r * q)), Math.max(0, Math.min(h, y + Math.sin(a) * r)), z], [Math.max(-w / 2, Math.min(w / 2, x + Math.cos(b) * r * q)), Math.max(0, Math.min(h, y + Math.sin(b) * r)), z]); }
    }
    if (!M.far) { M.paint(0x6b4a30, 0.7); for (let q = 0; q < 3; q++) for (let i = 0; i < w * 2; i++) { const x = -w / 2 + i * 0.5, y = h * (0.2 + q * 0.28), f = (v: number) => y + Math.sin(v * 1.1 + q * 2) * h * 0.1; M.quad([x, f(x), 0.03], [x + 0.5, f(x + 0.5), 0.03], [x + 0.5, f(x + 0.5) + 0.05, 0.03], [x, f(x) + 0.05, 0.03]); } }
  },
  /** Upper floors of the Bangladesh Bank main building: yellow-cream sun-breaker grid, long roof canopy on posts. a: width, depth, start, top. */
  'motijheel-bbmain'(M, p) {
    const [w, d, y0, H] = p.a!, P = rect(w, d), n = Math.round((H - y0) / 3.3), c = 0xd9c98e;
    M.kind('main'); body(M, P, y0, H, 0x35443f);
    sides(M, P, 0, (l, i) => {
      coat(M, c); bands(M, l, y0, H - y0, n, 0.2, 0.95, { ext: 0.95 }); coat(M, 0xb9b69c, 'concrete'); bands(M, l, y0, H - y0, n, 0.12, 0.5, { at: 0.42 });
      coat(M, 0xcfc089); fins(M, l, y0, H - y0, Math.round(l / (M.far ? 3 : 1.5)), 0.12, 0.8); coat(M, c); M.box(0, H, 0.45, l + 1.9, 0.8, 1, 'zxX');
      if (i % 2) { coat(M, 0xe0d5ac); for (const s of [-1, 1]) M.box(s * (l / 2 - 0.9), y0, 0.5, 1.8, H - y0, 1, 'zy'); }
      life(M, l, y0, H - y0, n, Math.round(l / 1.5), 0.52, 0.98, i, { ac: 0.05 });
    });
    coat(M, 0x9a9684, 'concrete'); lid(M, P, H + 0.5);
    coat(M, 0xcfc79f); M.box(0, H + 0.5, -d * 0.1, w * 0.6, 2.4, d * 0.5, 'y'); coat(M, c); M.box(0, H + 3.3, 0, w * 0.86, 0.35, d * 0.9);
    for (const x of [-1, 1]) for (let i = 0; i < 5; i++) M.box(x * w * 0.4, H + 0.5, -d * 0.4 + i * d * 0.2, 0.3, 2.8, 0.3, 'yY');
  },
  /** Sena Kalyan Bhaban: pale faceted shafts with bronze glass between them. a: height. */
  'motijheel-sena'(M, p) {
    const H = p.a![0], n = Math.round((H - 6) / S), pale = 0xd6cdb6;
    // plan of the real tower, straightened a little; the front (+Z) looks at the roundabout
    const P: P2[] = [[-6, 6.8], [-1.2, 8], [1.2, 8], [6, 6.8], [9.4, 2.6], [9.4, -3.4], [5.4, -7.2], [-5.4, -7.2], [-9.4, -3.4], [-9.4, 2.6]];
    M.kind('main'); body(M, P, 0, H, 0x3b2f28, 0.35);
    sides(M, P, 0, (l, i) => {
      const slim = l < 3; coat(M, pale, 'concrete');
      if (slim) M.box(0, 0, 0.3, l + 0.5, H + 2.4, 0.6, 'zy');
      else { for (const s of [-1, 1]) M.box(s * (l / 2 - 0.55), 0, 0.28, 1.5, H + (i === 0 || i === 2 ? 2.4 : 0.9), 0.56, 'zy'); if (l > 9) M.box(0, 0, 0.28, 1.5, H + 0.9, 0.56, 'zy'); coat(M, 0x8d7c66, 'plain'); bands(M, l, 6, H - 6, n, 0.12, 0.1); if (!M.far) { fins(M, l, 6, H - 6, Math.round(l / 1.1), 0.06, 0.14, false); } }
      coat(M, pale, 'concrete'); if (!slim) M.box(0, H - 0.2, 0.2, l, 1.1, 0.4, 'zxXy'); M.box(0, 5.2, 0.7, l + 1, 0.9, 1.4, 'zxX'); coat(M, 0x6e6250, 'tile'); M.box(0, 0, 0.12, l, 0.9, 0.24, 'zxXy');
    });
    coat(M, 0x8f8a7c, 'concrete'); lid(M, P, H + 0.6); roofBits(M, H + 0.6, 0, -1, 7, 5, 3, pale, 6);
  },
  /** Sonali Bank head office: a long pale slab, window grid inside a frame of brick, high roof frame. a: width, depth, start, top. */
  'motijheel-sonali'(M, p) {
    const [w, d, y0, H] = p.a!, P = rect(w, d), n = Math.round((H - y0) / S), pale = 0xdcd9d0;
    M.kind('main'); coat(M, pale); wallOf(M, P, y0, H + 1);
    sides(M, P, 0, (l, i) => {
      if (i % 2) { coat(M, 0xcac6bb); for (let f = 0; f < n; f++) pane(M, 0, y0 + f * S + 1, 1.1, 1.3, pale); return; }
      const g = l - 6, nb = Math.round(g / 1.9), top = H - 1.2; coat(M, 0xa8755a, 'brick'); flat(M, -l / 2 + 1.6, l / 2 - 1.6, y0, H - 0.2, 0.03);
      glass(M, 0x3a474b); flat(M, -g / 2, g / 2, y0 + 0.8, top, 0.05);
      coat(M, pale); const h = top - y0 - 0.8; bands(M, g, y0 + 0.8, h, n, 0.4, 0.3); fins(M, g, y0 + 0.8, h, M.far ? Math.ceil(nb / 2) : nb, M.far ? 0.34 : 0.26, 0.42);
      M.sub(0, 0, 0.05, 0, 0, 0, () => life(M, g, y0 + 0.8, h, n, nb, 0.42, 0.98, i + 3, { ac: 0.2 }));
      coat(M, 0xc9c6bd); M.box(0, H + 1, 0.3, l - 8, 0.3, 1.6, 'x'); for (let q = 0; q <= 8; q++) M.box(-l / 2 + 4 + (q * (l - 8)) / 8, H + 1, 0.2, 0.3, 2, 1, 'y'); M.box(0, H + 3, -0.1, l - 7.4, 0.35, 1.8);
    });
    coat(M, 0x99958a, 'concrete'); lid(M, P, H + 0.9); roofBits(M, H + 0.9, w * 0.3, 0, 6, d * 0.6, 3, 0xcac6bb);
  },
  /** Folded plates over the pavement in front of Sonali Bank. a: width, reach, folds. */
  'motijheel-folds'(M, p) {
    const [w, d, n] = p.a!, s = w / n; M.kind('main'); coat(M, 0xe2ded2);
    for (let i = 0; i < n; i++) { const x = -w / 2 + i * s; for (const [a, b, u, v] of [[x, x + s / 2, 0, 0.62], [x + s / 2, x + s, 0.62, 0]]) { M.quad([a, u, d], [b, v, d], [b, v, 0], [a, u, 0]); M.quad([a, u - 0.12, 0], [b, v - 0.12, 0], [b, v - 0.12, d], [a, u - 0.12, d]); M.quad([a, u - 0.12, d], [b, v - 0.12, d], [b, v, d], [a, u, d]); } }
  },
  /** Janata Bank Bhaban: dark red-brown concrete, deep level bands with cut corners, a taller slim core with small square windows. a: height. */
  'motijheel-janata'(M, p) {
    const H = p.a![0], w = 13.4, d = 8.4, c = 2.6, n = Math.round((H - 6) / S), brown = 0x64453a;
    const P: P2[] = [[-w / 2 + c, d / 2], [w / 2 - c, d / 2], [w / 2, d / 2 - c], [w / 2, -d / 2], [-w / 2, -d / 2], [-w / 2, d / 2 - c]];
    M.kind('main'); body(M, P, 0, H, 0x231c1a, 0.15);
    sides(M, P, 0, (l, i) => { coat(M, brown, 'concrete'); M.box(0, 0, 0.25, l + 0.4, 6, 0.5, 'zxXy'); if (i === 3) { flat(M, -l / 2, l / 2, 6, H, 0.1); return; } bands(M, l, 6, H - 6, n, 0.55, 0.62, { ext: 0.26 }); if (!M.far) { M.box(0, 1.2, 0.52, l * 0.6, 3.2, 0.04, 'z'); glass(M, 0x2a2624); flat(M, -l * 0.28, l * 0.28, 1.3, 4.2, 0.56); } });
    coat(M, brown, 'concrete'); M.box(0, H, 0, w + 0.4, 1, d + 0.4, 'y'); coat(M, 0x6c4a3d, 'concrete'); M.box(w / 2 - 1.6, 0, -d / 2 + 0.6, 4.6, H + 7, 4, 'y');
    M.paint(0x1f1918, 0.6); const k = Math.round((H + 4) / S); for (let f = 2; f < k; f++) { for (const x of [-0.9, 0.9]) M.quad([w / 2 - 1.6 + x + 0.35, f * S, -d / 2 - 1.42], [w / 2 - 1.6 + x - 0.35, f * S, -d / 2 - 1.42], [w / 2 - 1.6 + x - 0.35, f * S + 0.8, -d / 2 - 1.42], [w / 2 - 1.6 + x + 0.35, f * S + 0.8, -d / 2 - 1.42]); for (const z of [-0.8, 0.8]) M.quad([w / 2 + 0.72, f * S, -d / 2 + 0.6 + z + 0.35], [w / 2 + 0.72, f * S, -d / 2 + 0.6 + z - 0.35], [w / 2 + 0.72, f * S + 0.8, -d / 2 + 0.6 + z - 0.35], [w / 2 + 0.72, f * S + 0.8, -d / 2 + 0.6 + z + 0.35]); }
  },
  /** The brick-red bank office on the corner of Shapla Chattar: a bow front with thin upright fins. a: height. */
  'motijheel-bow'(M, p) {
    const H = p.a![0], red = 0x9a4a38, n = Math.round((H - 4.4) / S), arc: P2[] = Array.from({ length: 11 }, (_, i) => { const a = -1.25 + (i * 2.5) / 10; return [Math.sin(a) * 6.2, Math.cos(a) * 6.2 - 1.6]; });
    const P: P2[] = [...arc, [6.2, -8.4], [-6.2, -8.4]]; M.kind('main'); body(M, P, 0, H, 0x342c2a);
    sides(M, P, 0, (l, i) => {
      if (i === 11) { coat(M, 0xb98a72); flat(M, -l / 2, l / 2, 0, H, 0.05); return; }
      coat(M, red, 'plain'); bands(M, l, 4.4, H - 4.4, n, 0.3, 0.28, { ext: 0.05 }); if (i < 10) M.box(0, 4.4, 0.34, 0.16, H - 4.4, 0.68, 'zyY'); else fins(M, l, 4.4, H - 4.4, 5, 0.16, 0.68);
      if (!M.far && i < 10) M.box(-l / 2, 4.4, 0.34, 0.16, H - 4.4, 0.68, 'zyY'); M.box(0, H, 0.3, l + 0.3, 1.2, 0.8, 'zxX'); coat(M, 0xd8d0c0); M.box(0, 3.4, 0.5, l + 0.4, 1, 1, 'zxX');
    });
    coat(M, 0x8d877b, 'concrete'); lid(M, P, H + 0.8); roofBits(M, H + 0.8, 1.6, -5.4, 4, 3.4, 2.8, 0xb98a72);
  },
  /** Jiban Bima Corporation: folded white fins below, Y trusses above. a: width, depth, height. */
  'motijheel-yfront'(M, p) {
    const [w, d, H] = p.a!, P = rect(w, d), mid = 13.4, white = 0xe4e4e2; M.kind('main'); body(M, P, 0, H, 0x3a4348);
    sides(M, P, 0, (l, i) => {
      if (i === 2) { coat(M, 0xc9c9c4); flat(M, -l / 2, l / 2, 0, H, 0.05); return; } coat(M, white, 'plain'); M.box(0, 3.4, 0.7, l + 1.2, 1, 1.4, 'zxX');
      const nf = Math.max(3, Math.round(l / 1.7)), s = l / nf; for (let q = 0; q < nf; q++) { const x = -l / 2 + (q + 0.5) * s, a = s * 0.33; M.quad([x - a, 4.4, 0.05], [x, 4.4, 0.75], [x, mid - 1.2, 0.75], [x - a, mid - 1.2, 0.05]); M.quad([x, 4.4, 0.75], [x + a, 4.4, 0.05], [x + a, mid - 1.2, 0.05], [x, mid - 1.2, 0.75]); M.tri([x - a, mid - 1.2, 0.05], [x, mid - 1.2, 0.75], [x, mid - 0.3, 0.05]); M.tri([x, mid - 1.2, 0.75], [x + a, mid - 1.2, 0.05], [x, mid - 0.3, 0.05]); }
      M.box(0, mid - 0.9, 0.6, l + 2.4, 1.5, 1.2, 'zxX'); bands(M, l, mid + 0.6, H - mid - 0.6, M.far ? 7 : 14, 0.32, 0.22);
      const ny = Math.max(2, Math.round(l / 3.4)), t = l / ny, h = H - mid - 0.6; for (let r = 0; r < 2; r++) for (let q = 0; q <= ny; q++) { const x = -l / 2 + q * t + (r ? t / 2 : 0), y = mid + 0.6 + r * (h / 2); if (x > l / 2 + 0.1) continue; M.bar([x, y, 0.6], [x, y + h * 0.24, 0.6], 0.24); for (const v of [-1, 1]) { const e = x + (v * t) / 2; if (Math.abs(e) <= l / 2 + 0.1) M.bar([x, y + h * 0.24, 0.6], [e, y + h * 0.5, 0.6], 0.2); } }
      M.box(0, H, 0.4, l + 1.4, 1.3, 1.2, 'zxX');
    });
    coat(M, 0x97948a, 'concrete'); lid(M, P, H + 0.9);
  },
  /** BCIC Bhaban: three staggered raw concrete slabs, blank ends, a dense grid of fins between. a: height. */
  'motijheel-bcic'(M, p) {
    const H = p.a![0], raw = 0xa39c8e; M.kind('main');
    for (const [x, z, w, d, h] of [[-5.6, 1.6, 5.6, 14, H - 6], [0, -0.4, 5.8, 16, H], [5.6, -2.4, 5.6, 13, H - 3]]) {
      const P = rect(w, d, x, z), n = Math.round((h - 4) / S); glass(M, 0x2b2f30); wallOf(M, P, 0, h);
      sides(M, P, 0, (l, i) => { coat(M, raw, 'concrete'); if (i % 2) { M.box(0, 0, 0.12, l + 0.5, h + 1, 0.24, 'zy'); return; } M.box(0, 0, 0.3, l, 4, 0.6, 'zy'); for (const s of [-1, 1]) M.box(s * (l / 2 - 0.25), 4, 0.35, 0.5, h - 3, 0.7, 'zy'); bands(M, l - 1, 4, h - 4, n, 0.34, 0.5); coat(M, 0x8f887a, 'concrete'); fins(M, l - 1, 4, h - 4, M.far ? 3 : 6, 0.14, 0.62, false); M.box(0, h, 0.3, l, 1, 0.6, 'zxX'); });
      coat(M, 0x87816f, 'concrete'); lid(M, P, h + 0.9);
    }
  },
  /** Office slab in a plain grid of bands and piers. a: width, depth, height, storeys, bays front, bays side, wall, glass, base height, band share. */
  'motijheel-grid'(M, p) {
    const [w, d, H, n, bf, bs, wall, gl, b0, f = 0.4] = p.a!, P = rect(w, d); M.kind('main'); body(M, P, 0, H, gl);
    sides(M, P, 0, (l, i) => { const nb = i % 2 ? bs : bf; coat(M, wall); if (!nb) { flat(M, -l / 2, l / 2, 0, H, 0.12); return; } bands(M, l, b0, H - b0, n, f, 0.36, { ext: 0.36 }); fins(M, l, b0, H - b0, nb, 0.34, 0.5); M.box(0, H, 0.2, l + 0.9, 1, 0.5, 'zxX'); M.box(0, b0 - 0.6, 0.6, l + 1, 0.6, 1.2, 'zxX'); M.paint(0x5a5a58, 0.8, 'shutter'); for (let q = 0; q < nb; q++) { M.paint([0x5f6f78, 0x7a6a52, 0x4c5f55, 0x6d5148][(rnd(p, q + i * 9) * 4) | 0], 0.7, 'shutter'); flat(M, -l / 2 + (q * l) / nb + 0.3, -l / 2 + ((q + 1) * l) / nb - 0.3, 0.2, b0 - 0.9, 0.04); } life(M, l, b0, H - b0, n, nb, f, 0.98, i, { ac: 0.24 }); });
    coat(M, 0x918c80, 'concrete'); lid(M, P, H + 0.7); roofBits(M, H + 0.7, w * 0.2, -d * 0.15, Math.min(5, w * 0.4), Math.min(4, d * 0.4), 2.8, wall);
  },
  /** Fifteen storeys with a round end: pale level bands running round the bow. a: height, length, depth. */
  'motijheel-roundend'(M, p) {
    const [H, len, d] = p.a!, r = d / 2, n = Math.round((H - 4) / S), nose: P2[] = Array.from({ length: 10 }, (_, i) => { const a = (i / 9) * Math.PI; return [len / 2 - r + Math.sin(a) * r, Math.cos(a) * r]; });
    const P: P2[] = [[-len / 2, r], ...nose, [-len / 2, -r]]; M.kind('main'); body(M, P, 0, H, 0x3a4144);
    sides(M, P, 0, (l, i) => { coat(M, 0xd9cfb4); if (i === P.length - 1) { flat(M, -l / 2, l / 2, 0, H, 0.1); return; } bands(M, l, 4, H - 4, n, 0.42, 0.5, { ext: i && i < 10 ? 0.09 : 0 }); if (i === 0 || i === 10) fins(M, l, 4, H - 4, Math.max(2, Math.round(l / 3.4)), 0.4, 0.3); M.box(0, H, 0.3, l + 0.2, 1.1, 0.7, 'zxX'); M.box(0, 3, 0.6, l + 0.3, 1, 1.2, 'zxX'); });
    coat(M, 0x918c80, 'concrete'); lid(M, P, H + 0.8); roofBits(M, H + 0.8, -len * 0.2, 0, 5, 4, 3, 0xcfc4a6);
  },
  /** Stone podium storeys with long glass strips. a: width, depth, from, to, storeys. */
  'motijheel-podium'(M, p) {
    const [w, d, y0, H, n] = p.a!, P = rect(w, d); M.kind('main'); body(M, P, y0, H, 0x3c5a5c, 0.35); sides(M, P, 0, (l) => { coat(M, 0xc08a5e, 'tile'); bands(M, l, y0, H - y0, n, 0.5, 0.3, { ext: 0.3 }); for (const x of [-0.5, -0.17, 0.17, 0.5]) M.box(x * (l - 0.8), y0, 0.25, 1.2, H - y0, 0.5, 'zyY'); M.box(0, H, 0.2, l + 0.9, 0.9, 0.5, 'zxX'); }); coat(M, 0xa39a88, 'concrete'); lid(M, P, H + 0.6);
  },
  /** City Centre above its podium: green glass, stepped shoulders, a round shaft in the middle that ends in an open ring. a: width, start, top. */
  'motijheel-citytower'(M, p) {
    const [w, y0, H] = p.a!, h = H - y0, g = 0x23736c, line = 0x174844; M.kind('main');
    // sheets of glass that differ a little from floor to floor, so the shaft never reads as one painted face
    const tone = (hex: number, i: number, j: number) => { const q = 0.82 + 0.3 * Math.abs(Math.sin(i * 12.7 + j * 5.3 + hex)); return (Math.min(255, ((hex >> 16) & 255) * q) << 16) | (Math.min(255, ((hex >> 8) & 255) * q) << 8) | Math.min(255, (hex & 255) * q); };
    const skin = (P: P2[], a: number, b: number, hex: number) => { const rows = Math.max(1, Math.round((b - a) / (M.far ? 6.4 : 3.2))), s = (b - a) / rows; sides(M, P, 0, (l, i) => { for (let r = 0; r < rows; r++) { M.paint(tone(hex, i, r), 0.14, 'plain', 0.45); flat(M, -l / 2, l / 2, a + r * s, a + (r + 1) * s); } M.paint(line, 0.4); for (let r = 1; r < rows; r++) M.box(0, a + r * s, 0.03, l, M.far ? 0.24 : 0.12, 0.06, 'zxXyY'); if (!M.far) fins(M, l, a, b - a, Math.max(1, Math.round(l / 1.6)), 0.05, 0.05, false); }); M.paint(0x6f8f8a, 0.6, 'concrete'); lid(M, P, b); };
    const s = w / 2 - 0.4, c = 2.4, sq = (q: number, e: number): P2[] => [[-q + e, q], [q - e, q], [q, q - e], [q, -q + e], [q - e, -q], [-q + e, -q], [-q, -q + e], [-q, q - e]];
    skin(sq(s, c), y0, y0 + h * 0.86, g); skin(sq(s - 0.01, c + 2.3), y0 + h * 0.86, y0 + h * 0.93, 0x2b8178);
    // the round shaft standing half out of each front, hanging clear of the podium
    const R = s * 0.62; M.paint(0x4c9a91, 0.1, 'plain', 0.5); for (const [dx, dz, a0] of [[0, 1, 0], [0, -1, Math.PI]]) for (let i = 0; i < 10; i++) { const a = a0 - 1.35 + i * 0.27, b = a + 0.27, q = s - R * 0.72, f = (t: number, y: number): [number, number, number] => [dx * q + Math.sin(t) * R, y, dz * q + Math.cos(t) * R], l = y0 + h * 0.16; M.quad(f(a, l), f(b, l), f(b, H), f(a, H)); M.tri([dx * q, l, dz * q], f(b, l), f(a, l)); }
    skin(ngon(16, s * 0.86), y0 + h * 0.93, H, 0x35897f);
    M.paint(0x3b4a4a, 0.5, 'metal', 0.4); const r2 = s * 1.06, k = M.far ? 14 : 24; for (let i = 0; i < k; i++) { const a = (i / k) * 6.2832, b = ((i + 1) / k) * 6.2832; M.bar([Math.sin(a) * r2, H + 2.2, Math.cos(a) * r2], [Math.sin(b) * r2, H + 2.2, Math.cos(b) * r2], 0.17, 4); M.bar([Math.sin(a) * s * 0.84, H - 0.2, Math.cos(a) * s * 0.84], [Math.sin(a) * r2, H + 2.2, Math.cos(a) * r2], 0.1, 4); }
    coat(M, 0x6f8f8a, 'concrete'); M.box(0, H, 0, 5, 3.4, 5, 'y');
  },
  /** Biman Bhaban above the ticket hall: terracotta grid with upright fins, one corner cut off and left blank. a: width, depth, start, top, cut. */
  'motijheel-biman'(M, p) {
    const [w, d, y0, H, c, sx, sz] = p.a!, n = Math.round((H - y0) / S), terra = 0xb97a5c, xr = w / 2 - sx, zf = d / 2 - sz, P: P2[] = [[xr, zf], [w / 2, zf], [w / 2, -d / 2], [-w / 2, -d / 2], [-w / 2, d / 2 - c * 0.8], [-w / 2 + c, d / 2], [xr, d / 2]];
    M.kind('main'); body(M, P, y0, H, 0x33302e); coat(M, 0x8d857a, 'concrete'); lid(M, P, y0, true);
    sides(M, P, 0, (l, i) => {
      coat(M, terra); if (i === 4) { flat(M, -l / 2, l / 2, y0, H + 1, 0.3); M.box(0, y0 - 0.2, 0.2, l, 0.3, 0.4, 'z'); for (const s of [-1, 1]) M.box(s * l * 0.5, y0, 0.2, 0.5, H - y0 + 1, 0.6, 'zy');
        M.paint(0x8e2f28, 0.7); const r = 1.3, y = H - 3.6; for (let q = 0; q < 16; q++) { const a = (q / 16) * 6.2832, b = ((q + 1) / 16) * 6.2832; M.tri([0, y, 0.36], [Math.cos(a) * r, y + Math.sin(a) * r, 0.36], [Math.cos(b) * r, y + Math.sin(b) * r, 0.36]); } return; }
      if (i === 2 || i === 6) { flat(M, -l / 2, l / 2, y0, H + 1, 0.2); return; }
      const nb = Math.round(l / 1.75); bands(M, l, y0, H - y0, n, 0.3, 0.5); fins(M, l, y0, H - y0, M.far ? Math.ceil(nb / 2) : nb, 0.22, 0.85); M.box(0, H, 0.45, l + 0.6, 1, 0.9, 'zxX'); life(M, l, y0, H - y0, n, nb, 0.32, 0.98, i, { ac: 0.3 });
    });
    coat(M, 0x8d857a, 'concrete'); lid(M, P, H + 0.8); roofBits(M, H + 0.8, -w * 0.1, -d * 0.1, 6, 4, 2.6, 0xa56c52, 5);
  },
  /** Jiban Bima Bhaban, the round tower: sixteen sides, level bands, low gables round the top floor, a drum on the roof. a: radius, start, top. */
  'motijheel-jiban'(M, p) {
    const [r, y0, H] = p.a!, P = ngon(16, r), n = Math.round((H - y0) / S), cream = 0xcdb68a; M.kind('main'); body(M, P, 0, H, 0x3a2f27);
    sides(M, P, 0, (l) => { coat(M, cream); bands(M, l, y0, H - y0, n, 0.48, 0.5, { ext: 0.1 }); M.box(-l / 2, 0, 0.32, 0.3, H, 0.64, 'zyY'); flat(M, -l / 2, l / 2, H - 1.2, H + 0.4, 0.5); M.tri([-l / 2, H + 0.4, 0.5], [l / 2, H + 0.4, 0.5], [0, H + 1.5, 0.5]); M.quad([-l / 2, 0, 0.4], [l / 2, 0, 0.4], [l / 2, y0, 0.4], [-l / 2, y0, 0.4]); life(M, l, y0, H - y0, n, 1, 0.5, 0.98, l, { ac: 0.3 }); });
    coat(M, 0x9a8f78, 'concrete'); lid(M, P, H + 0.3); coat(M, cream); M.cyl(0, H + 0.3, 0, r * 0.62, r * 0.62, 5.2, 16, 1, false); coat(M, 0x3a2f27, 'plain'); M.cyl(0, H + 3.2, 0, r * 0.63, r * 0.63, 0.9, 16, 0, false); coat(M, 0xb9a47c); M.cyl(0, H + 5.5, 0, r * 0.68, r * 0.68, 0.5, 16, 1, false);
    M.paint(0xb9bdbd, 0.5, 'metal', 0.4); M.bar([0, H + 6, 0], [0, H + 12, 0], 0.1, 4);
  },
  /** Close fins between open window bands, drawn on a wall that is itself built from parts. a: width, from, to, count, fin width, depth. */
  'motijheel-fins'(M, p) { const [w, a, b, n, fw, d] = p.a!; M.kind('main'); M.mat(p.m ?? 'plasterCream', p.tint ?? 1); for (let i = 0; i <= n; i++) M.box(-w / 2 + (i * w) / n, a, d / 2 - 0.02, fw, b - a, d, ''); },
  /** Shilpa Bank Bhaban: a dark brown box closed by upright fins. a: width, depth, height. */
  'motijheel-finbox'(M, p) {
    const [w, d, H] = p.a!, P = rect(w, d), n = Math.round((H - 5) / S); M.kind('main'); body(M, P, 0, H, 0x2a211d, 0.15);
    sides(M, P, 0, (l) => { coat(M, 0x7c5f4c, 'concrete'); bands(M, l, 5, H - 5, n, 0.2, 0.3, { ext: 0.3 }); coat(M, 0x8a6b56, 'concrete'); fins(M, l, 5, H - 5, Math.round(l / (M.far ? 1.5 : 0.95)), M.far ? 0.3 : 0.2, 0.75); M.box(0, H, 0.4, l + 1.5, 2, 0.8, 'zxX'); M.box(0, 4, 0.6, l + 1.4, 1, 1.2, 'zxX'); coat(M, 0x5f5148, 'tile'); fins(M, l, 0, 4, Math.round(l / 3.6), 0.6, 0.5); });
    coat(M, 0x857a6c, 'concrete'); lid(M, P, H + 1.4); roofBits(M, H + 1.4, 0, 0, w * 0.4, d * 0.5, 3, 0x8a6b56, 8);
  },
  /** Eunoos Center: blue glass, pale tile grids climbing the faces, cut corner with a dark slot, a small drum on top. a: width, depth, height. */
  'motijheel-eunoos'(M, p) {
    const [w, d, H] = p.a!, c = 3.4, P: P2[] = [[-w / 2 + c, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2], [-w / 2, d / 2 - c]], n = Math.round((H - 6) / S); M.kind('main'); body(M, P, 0, H, 0x3f6f96, 0.45);
    sides(M, P, 0, (l, i) => {
      if (i === 4) { M.paint(0x1d2226, 0.3); flat(M, -0.8, 0.8, 5, H - 3, 0.04); coat(M, 0xd9c9c0, 'tile'); M.box(0, 4, 0.4, l + 1, 1, 1.2, 'zxX'); return; }
      M.paint(0x2f5a80, 0.35); for (let f = 1; f < n; f++) M.box(0, 6 + f * S, 0.02, l, 0.1, 0.05, 'zxXyY'); const g = l * 0.62, nb = Math.round(g / 1.7);
      coat(M, 0xdccdc6, 'tile'); const h = (H - 6) * 0.86, m = Math.round(h / S); bands(M, g, 6, h, m, 0.45, 0.16); fins(M, g, 6, h, nb, 0.5, 0.2); M.box(0, 4, 0.4, l + 0.8, 1, 1.2, 'zxX');
      M.paint(0x24303a, 0.3); flat(M, -l / 2 + 0.4, l / 2 - 0.4, 0.3, 3.9, 0.04);
    });
    M.paint(0x6c8596, 0.6, 'concrete'); lid(M, P, H); coat(M, 0x7f9cb4, 'metal'); M.cyl(-w / 2 + c, H, d / 2 - c, 2.1, 2.1, 4.4, 14, 1); crown(M, rect(w * 0.6, d * 0.6, w * 0.1, -d * 0.1), H, 3);
  },
  /** RAJUK Bhaban: cream front with rose-brown bands, a pillared centre and the square clock tower. a: width, depth, height. */
  'motijheel-rajuk'(M, p) {
    const [w, d, H] = p.a!, P = rect(w, d), cream = 0xe0cfa8, rose = 0xa77a68; M.kind('main'); coat(M, cream); wallOf(M, P, 0, H);
    const band = (l: number, y: number, h: number, o: number) => M.box(0, y, o / 2, l + 2 * o, h, o, 'zxX');
    sides(M, P, 0, (l, i) => {
      coat(M, rose, 'plain'); band(l, 0, 1, 0.16); band(l, 3.4, 0.5, 0.3); band(l, H - 0.9, 0.35, 0.3); band(l, H - 0.3, 0.7, 0.6);
      if (i === 0) {
        const c = l * 0.5; // recessed glass behind the giant columns
        glass(M, 0x5d6a6c, 0.2); flat(M, -c / 2, c / 2, 5, H - 1.4, 0.05); coat(M, 0x51504c, 'plain'); if (!M.far) { for (let q = 1; q < 12; q++) M.box(-c / 2 + (q * c) / 12, 5, 0.08, 0.06, H - 6.4, 0.06, 'zyY'); for (let q = 1; q < 5; q++) M.box(0, 5 + (q * (H - 6.4)) / 5, 0.08, c, 0.07, 0.06, 'zxX'); }
        for (const x of [-0.5, -0.4, -0.13, -0.03, 0.03, 0.13, 0.4, 0.5]) { coat(M, 0xb98d78, 'plain'); M.cyl(x * c * 0.96, 5.4, 0.85, 0.27, 0.24, H - 7.4, 10, 0); M.box(x * c * 0.96, 5, 0.85, 0.7, 0.4, 0.7, 'y'); M.box(x * c * 0.96, H - 2, 0.85, 0.7, 0.4, 0.7); }
        coat(M, cream); M.box(0, 4.2, 0.8, c + 1, 0.8, 1.6, 'zy'); M.box(0, H - 1.6, 0.8, c + 1, 1.5, 1.6, 'z'); coat(M, rose, 'plain'); M.box(0, H - 0.1, 0.9, c + 1.6, 0.5, 2, 'z'); M.box(0, H - 1.7, 0.85, c + 1.2, 0.25, 1.75, 'z');
        // porch with the hollow curved head
        coat(M, rose, 'plain'); for (const s of [-1, 1]) M.box(s * 3, 0, 1.6, 0.8, 4.4, 3.2, 'zy'); for (let q = 0; q < 6; q++) { const f = (u: number) => 4.4 + 0.7 * u * u, a = -1 + q / 3, b = a + 1 / 3; M.quad([a * 3.6, f(a) - 0.6, 3.3], [b * 3.6, f(b) - 0.6, 3.3], [b * 3.6, f(b), 3.3], [a * 3.6, f(a), 3.3]); M.quad([a * 3.6, f(a), 3.3], [b * 3.6, f(b), 3.3], [b * 3.6, f(b), 0], [a * 3.6, f(a), 0]); } M.paint(0x2f2c2a, 0.7); flat(M, -2.6, 2.6, 0.2, 3.4, 0.2);
        for (const s of [-1, 1]) for (let f = 0; f < 4; f++) for (const o of [0.32, 0.42]) pane(M, s * l * o, 1.2 + f * 3.7, 0.95, 1.5, rose);
      } else for (let f = 0; f < 5; f++) for (let q = 0; q < Math.round(l / 3); q++) pane(M, -l / 2 + ((q + 0.5) * l) / Math.round(l / 3), 1.2 + f * 3.2, 1.2, 1.4, rose);
    });
    coat(M, 0x9c9382, 'concrete'); lid(M, P, H + 0.3); coat(M, cream); M.box(0, H + 0.3, -d * 0.1, w * 0.62, 2, d * 0.7, 'y'); coat(M, rose, 'plain'); M.box(0, H + 2.3, -d * 0.1, w * 0.64, 0.35, d * 0.72);
    // clock tower
    const T = 3.6, ty = H + 2.6, tz = d * 0.12, th = 11; coat(M, 0xc9a68c); M.box(0, ty, tz, T, th, T, 'y'); coat(M, rose, 'plain'); M.box(0, ty + th - 2.6, tz, T + 0.3, 0.3, T + 0.3); M.box(0, ty + th, tz, T + 0.9, 0.4, T + 0.9); for (const s of [-1, 1]) M.box(s * (T / 2 - 0.25), ty, tz + T / 2 + 0.06, 0.5, th - 2.6, 0.14, 'zy');
    M.paint(0x2a2623, 0.8); for (const x of [-1, 0, 1]) flat(M, x - 0.32, x + 0.32, ty + th - 2, ty + th - 0.6, tz + T / 2 + 0.02);
    M.paint(0xf2efe6, 0.6); flat(M, -1.25, 1.25, ty + 0.4, ty + 8, tz + T / 2 + 0.03); const cy = ty + 6.4, r = 1.25; M.paint(0xf7f5ee, 0.5); for (let q = 0; q < 16; q++) { const a = (q / 16) * 6.2832, b = ((q + 1) / 16) * 6.2832; M.tri([0, cy, tz + T / 2 + 0.06], [Math.cos(a) * r, cy + Math.sin(a) * r, tz + T / 2 + 0.06], [Math.cos(b) * r, cy + Math.sin(b) * r, tz + T / 2 + 0.06]); }
    M.paint(0x23211f, 0.7); const z = tz + T / 2 + 0.09; for (let q = 0; q < 12; q++) { const a = (q / 12) * 6.2832; M.quad([Math.sin(a) * 1.06 - 0.05, cy + Math.cos(a) * 1.06 - 0.05, z], [Math.sin(a) * 1.06 + 0.05, cy + Math.cos(a) * 1.06 - 0.05, z], [Math.sin(a) * 1.06 + 0.05, cy + Math.cos(a) * 1.06 + 0.05, z], [Math.sin(a) * 1.06 - 0.05, cy + Math.cos(a) * 1.06 + 0.05, z]); }
    M.bar([0, cy, z], [-0.62, cy + 0.42, z], 0.05); M.bar([0, cy, z], [0.9, cy + 0.25, z], 0.035);
    M.paint(0x3a3230, 0.6); for (let q = 0; q < 5; q++) { const y = ty + 0.9 + q * 0.72; M.quad([-0.95 + (q % 2) * 0.15, y, z], [0.95 - (q % 2) * 0.2, y + 0.12, z], [0.95 - (q % 2) * 0.2, y + 0.3, z], [-0.95 + (q % 2) * 0.15, y + 0.2, z]); for (const x of [-0.7, -0.25, 0.3, 0.75]) flat(M, x - 0.07, x + 0.07, y, y + 0.62, z); }
  },
  /** Corner office of the 1950s: cream rails sweeping round the corner, piers and deep windows along the wings. a: width, depth, height, corner radius. */
  'motijheel-sweep'(M, p) {
    const [w, d, H, r] = p.a!, P: P2[] = [...Array.from({ length: 7 }, (_, i): P2 => { const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2); return [-w / 2 + r + Math.sin(a) * r, d / 2 - r + Math.cos(a) * r]; }), [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]], n = Math.round((H - 3.6) / S), c = 0xd8c79f; M.kind('main'); body(M, P, 0, H, 0x39332d);
    sides(M, P, 0, (l, i) => { coat(M, c); if (i === 7 || i === 8) { flat(M, -l / 2, l / 2, 0, H, 0.05); for (let f = 1; f <= n; f++) for (const x of [-0.25, 0.25]) pane(M, x * l, f * S + 1.4, 1.2, 1.3, c, 0.05); return; } bands(M, l, 3.6, H - 3.6, n, 0.38, 0.5, { ext: i < 6 ? 0.1 : 0 }); if (i === 6 || i === 9) { fins(M, l, 3.6, H - 3.6, Math.max(2, Math.round(l / 3.2)), 0.36, 0.5); life(M, l, 3.6, H - 3.6, n, Math.round(l / 1.6), 0.4, 0.98, i, { ac: 0.2 }); } M.box(0, H, 0.3, l + 0.2, 0.9, 0.7, 'zxX'); M.box(0, 3, 0.8, l + 0.3, 0.6, 1.6, 'zxX'); M.paint([0x5f6f78, 0x7a6a52, 0x4c5f55][i % 3], 0.7, 'shutter'); if (l > 1.4) flat(M, -l / 2 + 0.15, l / 2 - 0.15, 0.2, 2.8, 0.04); });
    coat(M, 0x918c80, 'concrete'); lid(M, P, H + 0.7); roofBits(M, H + 0.7, w * 0.22, -d * 0.1, 3.4, 3.4, 2.6, c);
  },
};
