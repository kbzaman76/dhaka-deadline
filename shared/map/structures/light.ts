/**
 * Light on the buildings, found by tracing rays through the part boxes (not the drawn triangles), so it is right from the first
 * page load and never stale. One field serves the page, its worker (src/render/structures-worker.ts) and the bake (dev/structures-bake.ts).
 * Three values per point: sky (open sky and bounce), sun (share of the sun disc in view), lamp (bulbs near by).
 */
import type { Part } from '../types';

/** A height grid; one cell by one cell for a flat map. */
export interface Ground { x0: number; z0: number; cell: number; nx: number; nz: number; h: Float32Array }
/** Plain arrays, so a worker can be handed the whole field. */
export interface FieldData { /** 16 per solid: centre, half sizes, 3x3 world-to-local, kind (0 box, 1 upright box, 2 cylinder; +4 not drawn) */ solid: Float32Array; box: Float32Array; link: Int32Array; lamps: Float32Array; ground: Ground; sun: [number, number, number] }
export interface Closed { x: number; y: number; z: number; hx: number; hy: number; hz: number; rot: number }

/** Solids further away than this no longer darken a point. */
const REACH = 28;
const sm = (t: number) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };

/** Everything that stops light, in a bounding volume tree. closed: solids that are not parts (the plain blocks of the city). lamps: x, y, z, strength. */
export function buildField(parts: Part[], closed: Closed[], lamps: number[], ground: Ground, sun: [number, number, number]): FieldData {
  let S = new Float32Array((parts.length * 1.2 + closed.length + 8) * 16), n = 0;
  const put = (x: number, y: number, z: number, hx: number, hy: number, hz: number, rot: number, rx: number, rz: number, kind: number) => {
    if ((n + 1) * 16 > S.length) { const b = new Float32Array(S.length * 2); b.set(S); S = b; }
    const o = n++ * 16, c = Math.cos(rot), s = Math.sin(rot); S[o] = x; S[o + 1] = y; S[o + 2] = z; S[o + 3] = hx; S[o + 4] = hy; S[o + 5] = hz; S[o + 15] = kind;
    if (!rx && !rz) { S[o + 6] = c; S[o + 8] = -s; S[o + 10] = 1; S[o + 12] = s; S[o + 14] = c; return; }
    // same order of turns as Mesher.sub inside Mesher.frame; rows of the transpose
    const cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz), R = [cz, cx * sz, sx * sz, -sz, cx * cz, sx * cz, 0, -sx, cx];
    for (let a = 0; a < 3; a++) { const lx = R[a * 3], ly = R[a * 3 + 1], lz = R[a * 3 + 2]; S[o + 6 + a * 3] = c * lx + s * lz; S[o + 7 + a * 3] = ly; S[o + 8 + a * 3] = -s * lx + c * lz; }
  };
  for (const p of parts) {
    const ghost = (p.tint ?? 1) < 0, a = Math.min(p.hx, p.hy, p.hz), c = Math.max(p.hx, p.hy, p.hz), b = p.hx + p.hy + p.hz - a - c;
    if (b < 0.12 || p.mat === 'glass' || (ghost && (a < 0.1 || p.soft))) continue; // rods, panes, and the unseen boxes of nets and railings
    const g = ghost ? 4 : 0, si = Math.sin(p.rot), co = Math.cos(p.rot);
    if (p.t === 'box') put(p.x, p.y, p.z, p.hx, p.hy, p.hz, p.rot, p.tx ?? 0, p.tz ?? 0, g + (p.tx || p.tz ? 0 : 1));
    else if (p.t === 'cyl' && !p.tx && !p.tz) put(p.x, p.y, p.z, p.hx, p.hy, p.hx, p.rot, 0, 0, g + 2);
    else if (p.t === 'cone') put(p.x, p.y - p.hy * 0.2, p.z, p.hx * 0.6, p.hy * 0.8, p.hx * 0.6, p.rot, 0, 0, g + 2);
    else if (p.t === 'ramp') { const L = Math.hypot(p.hy, p.hz), t = Math.atan2(p.hy, p.hz), th = p.text === '#sheet' || p.text === '#plank' ? 0.04 : 0.12, d = th + 0.02; put(p.x + si * Math.sin(t) * d, p.y - Math.cos(t) * d, p.z + co * Math.sin(t) * d, p.hx, th, L, p.rot, -t, 0, g); }
    else if (p.t === 'prism') { const L = Math.hypot(p.hy * 2, p.hz), t = Math.atan2(p.hy * 2, p.hz); for (const f of [0, Math.PI]) { const s2 = Math.sin(p.rot + f), c2 = Math.cos(p.rot + f); put(p.x + (s2 * p.hz) / 2, p.y - 0.05, p.z + (c2 * p.hz) / 2, p.hx, 0.04, L / 2, p.rot + f, t, 0, g); } }
    else if (p.t === 'cyl') put(p.x, p.y, p.z, p.hx * 0.88, p.hy, p.hx * 0.88, p.rot, p.tx ?? 0, p.tz ?? 0, g);
  }
  for (const b of closed) put(b.x, b.y, b.z, b.hx, b.hy, b.hz, b.rot, 0, 0, 1);
  // ---- tree, split where the surface heuristic says rays will be cheapest
  const lo = new Float32Array(n * 3), hi = new Float32Array(n * 3), ord = new Uint32Array(n), box = new Float32Array(Math.max(1, n * 2) * 6), link = new Int32Array(Math.max(1, n * 2) * 2);
  for (let i = 0; i < n; i++) {
    ord[i] = i; const o = i * 16;
    for (let k = 0; k < 3; k++) { const e = (S[o + 15] & 3) === 2 ? S[o + 3 + (k === 1 ? 1 : 0)] : Math.abs(S[o + 6 + k]) * S[o + 3] + Math.abs(S[o + 9 + k]) * S[o + 4] + Math.abs(S[o + 12 + k]) * S[o + 5]; lo[i * 3 + k] = S[o + k] - e - 1e-3; hi[i * 3 + k] = S[o + k] + e + 1e-3; }
  }
  let nodes = 1; const todo = [0, 0, n], NB = 12, bb = new Float64Array(NB * 6), bn = new Int32Array(NB), ra = new Float64Array(NB);
  while (todo.length) {
    const e = todo.pop()!, s = todo.pop()!, q = todo.pop()!, o = q * 6, cb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; let a0 = 1e9, a1 = 1e9, a2 = 1e9, b0 = -1e9, b1 = -1e9, b2 = -1e9;
    for (let i = s; i < e; i++) { const j = ord[i] * 3; if (lo[j] < a0) a0 = lo[j]; if (lo[j + 1] < a1) a1 = lo[j + 1]; if (lo[j + 2] < a2) a2 = lo[j + 2]; if (hi[j] > b0) b0 = hi[j]; if (hi[j + 1] > b1) b1 = hi[j + 1]; if (hi[j + 2] > b2) b2 = hi[j + 2]; for (let k = 0; k < 3; k++) { const m = lo[j + k] + hi[j + k]; if (m < cb[k]) cb[k] = m; if (m > cb[3 + k]) cb[3 + k] = m; } }
    box[o] = a0; box[o + 1] = a1; box[o + 2] = a2; box[o + 3] = b0; box[o + 4] = b1; box[o + 5] = b2;
    const area = (x: number, y: number, z: number) => x * y + y * z + z * x; let best = area(b0 - a0, b1 - a1, b2 - a2) * (e - s), ax = -1, at = 0; const step = area(b0 - a0, b1 - a1, b2 - a2) * 3;
    if (e - s > 1) for (let k = 0; k < 3; k++) {
      const w = cb[3 + k] - cb[k]; if (w < 1e-5) continue; bn.fill(0); for (let i = 0; i < NB; i++) { const b = i * 6; bb[b] = bb[b + 1] = bb[b + 2] = 1e9; bb[b + 3] = bb[b + 4] = bb[b + 5] = -1e9; }
      const f = (NB / w) * 0.9999;
      for (let i = s; i < e; i++) { const j = ord[i] * 3, b = ((lo[j + k] + hi[j + k] - cb[k]) * f) | 0, g = b * 6; bn[b]++; for (let c = 0; c < 3; c++) { if (lo[j + c] < bb[g + c]) bb[g + c] = lo[j + c]; if (hi[j + c] > bb[g + 3 + c]) bb[g + 3 + c] = hi[j + c]; } }
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9, c = 0;
      const add = (g: number) => { x0 = Math.min(x0, bb[g]); y0 = Math.min(y0, bb[g + 1]); z0 = Math.min(z0, bb[g + 2]); x1 = Math.max(x1, bb[g + 3]); y1 = Math.max(y1, bb[g + 4]); z1 = Math.max(z1, bb[g + 5]); };
      for (let i = NB - 1; i > 0; i--) { if (bn[i]) add(i * 6); c += bn[i]; ra[i] = c ? area(x1 - x0, y1 - y0, z1 - z0) * c : 0; }
      x0 = y0 = z0 = 1e9; x1 = y1 = z1 = -1e9; c = 0;
      for (let i = 1; i < NB; i++) { if (bn[i - 1]) add((i - 1) * 6); c += bn[i - 1]; if (!c || c === e - s) continue; const cost = area(x1 - x0, y1 - y0, z1 - z0) * c + ra[i] + step; if (cost < best) { best = cost; ax = k; at = cb[k] + (i / NB) * w * 1.0001; } }
    }
    if (ax < 0) { if (e - s <= 8) { link[q * 2] = s; link[q * 2 + 1] = e - s; continue; } }
    let i = s, j = e - 1;
    if (ax >= 0) { while (i <= j) { const m = ord[i] * 3 + ax; if (lo[m] + hi[m] < at) i++; else { const t = ord[i]; ord[i] = ord[j]; ord[j--] = t; } } }
    if (i === s || i === e) i = (s + e) >> 1; // many solids on one spot
    link[q * 2] = nodes; link[q * 2 + 1] = 0; todo.push(nodes, s, i, nodes + 1, i, e); nodes += 2;
  }
  const solid = new Float32Array(n * 16); for (let i = 0; i < n; i++) solid.set(S.subarray(ord[i] * 16, ord[i] * 16 + 16), i * 16);
  return { solid, box: box.slice(0, nodes * 6), link: link.slice(0, nodes * 2), lamps: Float32Array.from(lamps), ground, sun };
}

/** Directions over the hemisphere, weighted by the cosine: x, y, z with y along the normal. */
function hemisphere(n: number) { const d = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, r = Math.sqrt(u), a = i * 2.399963 + 0.4; d[i * 3] = Math.cos(a) * r; d[i * 3 + 1] = Math.sqrt(1 - u); d[i * 3 + 2] = Math.sin(a) * r; } return d; }

export class LightField {
  readonly d: FieldData; private stack = new Int32Array(96); private far = new Float64Array(96); private lampGrid = new Map<number, number[]>();
  private sets = new Map<number, Float32Array>(); private seen = new Map<number, number>();
  /** Last hit: distance, and the face normal. in: the ray started inside something drawn. */
  t = 0; hx = 0; hy = 0; hz = 0; in = false;
  /** Last sample. */
  sky = 0; sun = 0; lamp = 0;
  constructor(d: FieldData) {
    this.d = d;
    for (let i = 0; i < d.lamps.length; i += 4) { const x = Math.floor(d.lamps[i] / 12), z = Math.floor(d.lamps[i + 2] / 12); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = (x + a) * 4096 + z + b, l = this.lampGrid.get(k); if (l) l.push(i); else this.lampGrid.set(k, [i]); } }
  }
  height(x: number, z: number) {
    const g = this.d.ground; if (g.nx < 2) return g.h[0];
    const fx = Math.min(g.nx - 1.001, Math.max(0, (x - g.x0) / g.cell)), fz = Math.min(g.nz - 1.001, Math.max(0, (z - g.z0) / g.cell)), i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, k = j * g.nx + i, h = g.h;
    return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + g.nx] * (1 - a) + h[k + g.nx + 1] * a) * b;
  }
  /** Nearest solid within tMax. Solids that contain the start are walked out of. any: stop at the first one found. */
  trace(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, tMax: number, any = false): boolean {
    const { solid: S, box: B, link: K } = this.d, st = this.stack; this.in = false; if (!S.length) return false;
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9), nx = ix < 0 ? 3 : 0, ny = iy < 0 ? 4 : 1, nz = iz < 0 ? 5 : 2, fx = 3 - nx, fy = 5 - ny, fz = 7 - nz, sd = this.far; let sp = 1, best = tMax, ax = -1, sg = 0, at = 0; st[0] = 0; sd[0] = 0;
    while (sp) {
      const n = st[--sp]; if (sd[sp] >= best) continue;
      const s = K[n * 2], c = K[n * 2 + 1];
      if (!c) { // visit the nearer child first
        let o = s * 6, l = (B[o + nx] - ox) * ix, h = (B[o + fx] - ox) * ix, v = (B[o + ny] - oy) * iy, w = (B[o + fy] - oy) * iy; if (v > l) l = v; if (w < h) h = w; v = (B[o + nz] - oz) * iz; w = (B[o + fz] - oz) * iz; if (v > l) l = v; if (w < h) h = w;
        const go1 = h >= l && h > 0 && l < best, l1 = l;
        o += 6; l = (B[o + nx] - ox) * ix; h = (B[o + fx] - ox) * ix; v = (B[o + ny] - oy) * iy; w = (B[o + fy] - oy) * iy; if (v > l) l = v; if (w < h) h = w; v = (B[o + nz] - oz) * iz; w = (B[o + fz] - oz) * iz; if (v > l) l = v; if (w < h) h = w;
        if (h >= l && h > 0 && l < best) { if (go1) { if (l1 < l) { sd[sp] = l; st[sp++] = s + 1; sd[sp] = l1; st[sp++] = s; } else { sd[sp] = l1; st[sp++] = s; sd[sp] = l; st[sp++] = s + 1; } } else { sd[sp] = l; st[sp++] = s + 1; } } else if (go1) { sd[sp] = l1; st[sp++] = s; }
        continue;
      }
      for (let i = s; i < s + c; i++) {
        const q = i * 16, kd = S[q + 15], x = ox - S[q], y = oy - S[q + 1], z = oz - S[q + 2]; let lx: number, ly: number, lz: number, ex: number, ey: number, ez: number, l2 = -1e9, h2 = 1e9, k2 = 0, g2 = 1;
        if (kd & 3) {
          ly = y; ey = dy; const hy = S[q + 4]; if (ey > 1e-7 || ey < -1e-7) { const v = 1 / ey, p = (-hy - ly) * v, r = (hy - ly) * v; l2 = v > 0 ? p : r; h2 = v > 0 ? r : p; k2 = 1; g2 = v > 0 ? -1 : 1; } else if (ly > hy || ly < -hy) continue;
          if (h2 <= 0 || l2 >= best) continue;
          if (kd & 2) { // upright cylinder
            const R = S[q + 3], A = dx * dx + dz * dz, H = x * dx + z * dz, C = x * x + z * z - R * R; if (A < 1e-9) { if (C > 0) continue; } else { const D = H * H - A * C; if (D < 0) continue; const w = Math.sqrt(D), p = (-H - w) / A, r = (-H + w) / A; if (p > l2) { l2 = p; k2 = 3; } if (r < h2) h2 = r; }
            if (h2 < l2 || h2 <= 0 || l2 >= best) continue;
            if (l2 <= 1e-4) { if (!(kd & 4)) this.in = true; continue; }
            best = l2; ax = k2 === 1 ? 1 : 3; sg = g2; at = q; if (any) { this.t = best; return true; } continue;
          }
          const co = S[q + 6], si = S[q + 12]; lx = x * co - z * si; lz = x * si + z * co; ex = dx * co - dz * si; ez = dx * si + dz * co;
        } else {
          lx = S[q + 6] * x + S[q + 7] * y + S[q + 8] * z; ex = S[q + 6] * dx + S[q + 7] * dy + S[q + 8] * dz;
          ly = S[q + 9] * x + S[q + 10] * y + S[q + 11] * z; ey = S[q + 9] * dx + S[q + 10] * dy + S[q + 11] * dz;
          lz = S[q + 12] * x + S[q + 13] * y + S[q + 14] * z; ez = S[q + 12] * dx + S[q + 13] * dy + S[q + 14] * dz;
          const hy = S[q + 4]; if (ey > 1e-7 || ey < -1e-7) { const v = 1 / ey, p = (-hy - ly) * v, r = (hy - ly) * v; l2 = v > 0 ? p : r; h2 = v > 0 ? r : p; k2 = 1; g2 = v > 0 ? -1 : 1; } else if (ly > hy || ly < -hy) continue;
        }
        const hx = S[q + 3], hz = S[q + 5];
        if (ex > 1e-7 || ex < -1e-7) { const v = 1 / ex, p = (-hx - lx) * v, r = (hx - lx) * v, e = v > 0 ? p : r, f = v > 0 ? r : p; if (e > l2) { l2 = e; k2 = 0; g2 = v > 0 ? -1 : 1; } if (f < h2) h2 = f; } else if (lx > hx || lx < -hx) continue;
        if (ez > 1e-7 || ez < -1e-7) { const v = 1 / ez, p = (-hz - lz) * v, r = (hz - lz) * v, e = v > 0 ? p : r, f = v > 0 ? r : p; if (e > l2) { l2 = e; k2 = 2; g2 = v > 0 ? -1 : 1; } if (f < h2) h2 = f; } else if (lz > hz || lz < -hz) continue;
        if (h2 < l2 || h2 <= 0 || l2 >= best) continue;
        if (l2 <= 1e-4) { if (!(kd & 4)) this.in = true; continue; }
        best = l2; ax = k2; sg = g2; at = q; if (any) { this.t = best; return true; }
      }
    }
    if (ax < 0) return false;
    this.t = best;
    if (ax === 3) { const x = ox + dx * best - S[at], z = oz + dz * best - S[at + 2], l = Math.hypot(x, z) || 1; this.hx = x / l; this.hy = 0; this.hz = z / l; }
    else { this.hx = S[at + 6 + ax * 3] * sg; this.hy = S[at + 7 + ax * 3] * sg; this.hz = S[at + 8 + ax * 3] * sg; }
    return true;
  }
  /** True when all these points lie inside one and the same drawn solid. p: x, y, z triples; the first is the one searched for. */
  buried(p: ArrayLike<number>, n: number): boolean {
    const { solid: S, box: B, link: K } = this.d, st = this.stack, x = p[0], y = p[1], z = p[2]; if (!S.length) return false; let sp = 1; st[0] = 0;
    while (sp) {
      const q = st[--sp], o = q * 6; if (x < B[o] || y < B[o + 1] || z < B[o + 2] || x > B[o + 3] || y > B[o + 4] || z > B[o + 5]) continue;
      const s = K[q * 2], c = K[q * 2 + 1]; if (!c) { st[sp++] = s; st[sp++] = s + 1; continue; }
      next: for (let i = s; i < s + c; i++) {
        const g = i * 16, kd = S[g + 15]; if (kd & 4) continue;
        for (let k = 0; k < n; k++) { const a = p[k * 3] - S[g], b = p[k * 3 + 1] - S[g + 1], d = p[k * 3 + 2] - S[g + 2];
          if ((kd & 3) === 2) { if (Math.abs(b) > S[g + 4] || a * a + d * d > S[g + 3] * S[g + 3] * 0.94) continue next; } // the drawn cylinder has flat sides
          else if (Math.abs(S[g + 6] * a + S[g + 7] * b + S[g + 8] * d) > S[g + 3] || Math.abs(S[g + 9] * a + S[g + 10] * b + S[g + 11] * d) > S[g + 4] || Math.abs(S[g + 12] * a + S[g + 13] * b + S[g + 14] * d) > S[g + 5]) continue next; }
        return true;
      }
    }
    return false;
  }
  private set(n: number) { let s = this.sets.get(n); if (!s) this.sets.set(n, (s = hemisphere(n))); return s; }
  /**
   * Light at a surface point (n = 0,0,0: a loose object, lit from above). rays: directions over the half sphere; spin turns them.
   * deep > 0 measures the light on what each ray hits with that many rays; 0 guesses it from the distance.
   * suns: rays to the sun. With rays = 0 only the sun is looked at. Returns false when the point is inside something drawn.
   */
  sample(x: number, y: number, z: number, nx: number, ny: number, nz: number, rays: number, spin = 0, deep = 0, suns = 1): boolean {
    const free = nx === 0 && ny === 0 && nz === 0, S = this.d.sun; if (free) ny = 1; else { x += nx * 0.025; y += ny * 0.025; z += nz * 0.025; }
    const g = this.height(x, z); if (y < g + 0.02) y = g + 0.02; const over = y - g;
    let tx = Math.abs(ny) < 0.9 ? nz : 0, ty = Math.abs(ny) < 0.9 ? 0 : -nz, tz = Math.abs(ny) < 0.9 ? -nx : ny; const tl = 1 / Math.hypot(tx, ty, tz); tx *= tl; ty *= tl; tz *= tl;
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx, D = this.set(rays), cs = Math.cos(spin), sn = Math.sin(spin); let sum = 0, inside = false;
    for (let i = 0; i < rays; i++) {
      const a = D[i * 3] * cs - D[i * 3 + 2] * sn, u = D[i * 3 + 1], b = D[i * 3] * sn + D[i * 3 + 2] * cs, dx = tx * a + bx * b + nx * u, dy = ty * a + by * b + ny * u, dz = tz * a + bz * b + nz * u;
      const tg = dy < -1e-4 ? over / -dy : 1e9, hit = this.trace(x, y, z, dx, dy, dz, tg < REACH ? tg : REACH); if (this.in) inside = true;
      if (!hit) { sum += tg < REACH ? 0.42 + 0.5 * sm(tg / 1.6) : 1; continue; }
      const t = this.t;
      if (!deep) { sum += 0.1 + 0.4 * sm(t / 9); continue; }
      const px = x + dx * t, py = y + dy * t, pz = z + dz * t, qx = this.hx, qy = this.hy, qz = this.hz, c = qx * S[0] + qy * S[1] + qz * S[2];
      this.sample(px, py, pz, qx, qy, qz, deep, i, 0, c > 0 ? 1 : 0); sum += 0.5 * (this.sky + 1.5 * this.sun * (c > 0 ? c : 0));
    }
    const face = free ? 1 : nx * S[0] + ny * S[1] + nz * S[2]; let lit = 0;
    if (suns && face > -0.05) for (let i = 0; i < suns; i++) { const a = suns < 2 ? 0 : Math.cos(i * 2.4 + spin) * 0.2 * Math.sqrt((i + 0.5) / suns), b = suns < 2 ? 0 : Math.sin(i * 2.4 + spin) * 0.2 * Math.sqrt((i + 0.5) / suns); if (!this.trace(x + tx * a + bx * b, y + ty * a + by * b, z + tz * a + bz * b, S[0], S[1], S[2], 170, true)) lit++; }
    this.sun = suns ? lit / suns : 0; if (!rays) return true;
    let lm = 0; const ls = this.lampGrid.get(Math.floor(x / 12) * 4096 + Math.floor(z / 12)), W = this.d.lamps;
    if (ls) for (let i = 0; i < ls.length; i++) {
      const o = ls[i], dx = W[o] - x, dy = W[o + 1] - y, dz = W[o + 2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 100) continue;
      const d = Math.sqrt(d2) || 1, c = free ? 0.6 : (dx * nx + dy * ny + dz * nz) / d; if (c <= 0) continue;
      if (d > 0.5 && this.trace(x, y, z, dx / d, dy / d, dz / d, d - 0.3, true)) continue;
      lm += (W[o + 3] * c * (1 - sm((d - 6) / 4))) / (d2 + 0.6);
    }
    this.sky = sum / rays; this.lamp = lm / (1 + lm * 2.2); // a bulb right under a ceiling must not burn it out
    return !inside;
  }
  /** Last sample as three bytes. Sky is lifted a little so rooms stay readable in a fight. */
  bytes() { const q = Math.pow(this.sky < 1 ? this.sky : 1, 0.8) * 255; return (q < 82 ? 82 : q | 0) | ((this.sun * 255) | 0) << 8 | Math.min(255, (Math.sqrt(this.lamp) * 255) | 0) << 16; }
  /** One value for a small face of a prop. Neighbours within q metres facing the same way share it. */
  probe(x: number, y: number, z: number, nx: number, ny: number, nz: number, q: number, rays: number): number {
    const key = ((Math.floor(x / q) + 8192) * 16384 + Math.floor(z / q) + 8192) * 1024 + Math.floor(y / q) + 64, k2 = key * 27 + (Math.round(nx * 1.2) + 1) * 9 + (Math.round(ny * 1.2) + 1) * 3 + Math.round(nz * 1.2) + 1; let v = this.seen.get(k2);
    if (v === undefined) { this.sample(x, y, z, nx, ny, nz, rays); v = this.bytes(); this.seen.set(k2, v); }
    return v;
  }
  forget() { this.seen.clear(); }
  /**
   * Fill the light rectangles of one tile. ri: x, y, w, h per face (y from the top of the tile), geom: four corners and the normal.
   * quick: sky and lamps at every second texel, filled in between. Returns width * rows RGBA texels.
   */
  tile(ri: ArrayLike<number>, geom: Float32Array, n: number, W: number, rows: number, rays: number, deep: number, suns: number, quick = false): Uint8Array {
    const out = new Uint8Array(W * rows * 4), v = new Float32Array(200 * 120 * 3), ok = new Uint8Array(200 * 120), tmp = new Float32Array(200 * 120 * 3);
    for (let r = 0; r < n; r++) {
      const x0 = ri[r * 4], y0 = ri[r * 4 + 1], w = ri[r * 4 + 2], h = ri[r * 4 + 3], g = r * 15, A = geom, m = w * h, nx = A[g + 12], ny = A[g + 13], nz = A[g + 14];
      const lu = Math.max(Math.hypot(A[g + 3] - A[g], A[g + 4] - A[g + 1], A[g + 5] - A[g + 2]), 1e-3), lv = Math.max(Math.hypot(A[g + 9] - A[g], A[g + 10] - A[g + 1], A[g + 11] - A[g + 2]), 1e-3), iu = Math.min(0.3, 0.07 / lu), iv = Math.min(0.3, 0.07 / lv); let good = 0;
      const px = quick && w > 3 ? 2 : 1, py = quick && h > 3 ? 2 : 1;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const a = w === 1 ? 0.5 : iu + (i / (w - 1)) * (1 - 2 * iu), b = h === 1 ? 0.45 : iv + (j / (h - 1)) * (1 - 2 * iv), p = (1 - a) * (1 - b), q = a * (1 - b), s = a * b, t = (1 - a) * b, k = j * w + i, full = (i % px === 0 || i === w - 1) && (j % py === 0 || j === h - 1);
        const good1 = this.sample(A[g] * p + A[g + 3] * q + A[g + 6] * s + A[g + 9] * t, A[g + 1] * p + A[g + 4] * q + A[g + 7] * s + A[g + 10] * t, A[g + 2] * p + A[g + 5] * q + A[g + 8] * s + A[g + 11] * t, nx, ny, nz, full ? rays : 0, m > 1 ? ((i * 7 + j * 3) % 5) * 1.1 : 0, deep, suns);
        ok[k] = full && good1 ? 1 : 0; good += ok[k]; v[k * 3] = this.sky; v[k * 3 + 1] = this.sun; v[k * 3 + 2] = this.lamp;
      }
      if (m > 1) {
        // samples inside a neighbouring solid take over what lies beside them
        while (good && good < m) { let add = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; if (ok[k]) continue; let c = 0, s0 = 0, s1 = 0, s2 = 0; for (let b = j ? j - 1 : 0; b <= j + 1 && b < h; b++) for (let a = i ? i - 1 : 0; a <= i + 1 && a < w; a++) { const q = b * w + a; if (ok[q] === 1) { c++; s0 += v[q * 3]; s1 += v[q * 3 + 1]; s2 += v[q * 3 + 2]; } } if (c) { v[k * 3] = s0 / c; if (!quick) v[k * 3 + 1] = s1 / c; v[k * 3 + 2] = s2 / c; ok[k] = 2; add++; } } if (!add) break; for (let k = 0; k < m; k++) if (ok[k] === 2) ok[k] = 1; good += add; }
        // soften the grain, never across faces; sun edges stay crisp
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s0 = 0, s2 = 0, c = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= w || q >= h) continue; const f = (a ? 1 : 2) * (b ? 1 : 2), k = (q * w + p) * 3; s0 += v[k] * f; s2 += v[k + 2] * f; c += f; } const k = (j * w + i) * 3; tmp[k] = s0 / c; tmp[k + 1] = v[k + 1]; tmp[k + 2] = s2 / c; }
      }
      const V = m > 1 ? tmp : v;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 3, o = ((y0 + j) * W + x0 + i) * 4; this.sky = V[k]; this.sun = V[k + 1]; this.lamp = V[k + 2]; const b = this.bytes(); out[o] = b; out[o + 1] = b >> 8; out[o + 2] = b >> 16; out[o + 3] = 255; }
    }
    return out;
  }
}
