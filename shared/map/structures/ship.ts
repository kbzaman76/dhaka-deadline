/** Lofted hull plating for the two halves of the ship being broken at Jahajghata. */
import type { Mesher, V } from './mesh';

export interface Hull {
  /** Stations: [z, half breadth at deck, half breadth at the turn of the bilge, keel height, bilge radius]. z = 0 is the torch cut. */
  st: [number, number, number, number, number][];
  deck: number; // deck height
  sheer: number; // extra deck height at the far end
  inner: number; // inner skin runs from the cut to this z
  bow: boolean;
  name: string;
  nameZ: number;
}
export const SHIP: { A: Hull; B: Hull } = {
  A: { deck: 9, sheer: 0, inner: 30.3, bow: false, name: 'এম ভি কালযাত্রা', nameZ: 24, st: [[0, 7, 7, -1.4, 1.3], [8, 7, 7, -1.4, 1.3], [16, 7, 7, -1.4, 1.3], [24, 7, 7, -1.4, 1.3], [31, 7, 6.95, -1.4, 1.5], [35, 6.95, 6.3, -1.3, 2.6], [39, 6.8, 4.6, -0.8, 4.2], [42.5, 6.4, 2.6, 0.9, 5.2], [45, 5.7, 1.6, 3.4, 4], [47.2, 4.7, 1.2, 5.6, 2.4]] },
  B: { deck: 8, sheer: 1.5, inner: 9, bow: true, name: 'কালযাত্রা', nameZ: 6.2, st: [[0, 6, 6, -1.2, 1.3], [4, 6, 5.9, -1.2, 1.4], [8, 5.5, 4.9, -1.2, 1.7], [11.5, 4.3, 3.1, -1.1, 2.0], [14, 2.9, 1.6, -0.9, 2.0], [16, 1.5, 0.55, -0.4, 1.8], [17.6, 0.12, 0.08, 1.4, 1.2]] },
};
const WL = 2.6; // top of the red underwater paint

/** Section polyline on the +X side, keel to deck. Point 5 always sits on the paint line when the keel is below it. */
function section(H: Hull, s: Hull['st'][number]): [number, number][] {
  const [z, bd, bb, yk, R] = s, k = z / H.st[H.st.length - 1][0], top = H.deck + H.sheer * Math.pow(k, 2.2), r = Math.min(R, (top - yk) * 0.7), f = Math.max(0.04, bb - R * 0.9);
  const wl = Math.min(Math.max(WL, yk + r + 0.15), top - 0.6), at = (y: number) => bb + (bd - bb) * Math.pow((y - (yk + r)) / (top - yk - r), H.bow ? 1.5 : 1);
  return [[0, yk], [f, yk], [f + (bb - f) * 0.62, yk + r * 0.24], [bb - (bb - f) * 0.06, yk + r * 0.66], [bb, yk + r], [at(wl), wl], [at((wl + top) / 2), (wl + top) / 2], [bd, top]];
}

export function hullOutline(M: Mesher, H: Hull) {
  const S = H.st.map((s) => section(H, s)), n = S.length, q = S[0].length, zs = H.st.map((s) => s[0]);
  M.kind('main');
  // Plates are cut every 3 m (half a texture tile). Each column picks its own shift, mirror and shade, all on the weld grid, so no pattern repeats.
  const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const cuts = [...new Set([...zs, ...Array.from({ length: Math.ceil(zs[n - 1] / 3) }, (_, i) => i * 3)])].filter((z) => z <= zs[n - 1]).sort((a, b) => a - b).filter((z, i, l) => !i || z - l[i - 1] > 0.05);
  const ring = (z: number): [number, number][] => { let i = 0; while (i < n - 2 && zs[i + 1] <= z) i++; const t = (z - zs[i]) / (zs[i + 1] - zs[i]); return S[i].map((a, j) => [a[0] + (S[i + 1][j][0] - a[0]) * t, a[1] + (S[i + 1][j][1] - a[1]) * t]); };
  const rings = cuts.map(ring);
  for (let i = 0; i < cuts.length - 1; i++) for (let j = 0; j < q - 1; j++) for (const s of [1, -1]) {
    const P = (a: number, b: number): V => [rings[a][b][0] * s, rings[a][b][1], cuts[a]], col = Math.floor((cuts[i] + 0.01) / 3) + (s > 0 ? 0 : 50), low = j < 5 ? 1 : 0;
    const h = hash(col, low), du = h > 0.5 ? 0.5 : 0, dv = Math.floor(hash(col, low + 7) * 4) / 4, mir = hash(col, low + 13) > 0.5 ? -1 : 1, shade = 0.9 + hash(col, low + 19) * 0.2;
    M.mat(low ? 'hullRed' : 'hullBlack', shade);
    const uv = (a: number, b: number) => [(cuts[a] / 6) * mir + du, rings[a][b][1] / 6 + dv], A = uv(i, j), B = uv(i + 1, j), C = uv(i + 1, j + 1), D = uv(i, j + 1);
    if (s > 0) M.quad(P(i + 1, j), P(i, j), P(i, j + 1), P(i + 1, j + 1), { uv: [...B, ...A, ...D, ...C] }); else M.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), { uv: [...A, ...B, ...C, ...D] });
  }
  // a few plates replaced or burnt through to bare rust, never in line with each other
  for (let i = 0; i < cuts.length - 1; i++) for (const s of [1, -1]) { const h = hash(i * 3 + (s > 0 ? 1 : 2), 41); if (h < 0.62 || cuts[i + 1] - cuts[i] < 1.2) continue; const a = rings[i], b = rings[i + 1], y0 = 0.25 + hash(i, 5) * 0.45, y1 = y0 + 0.22, o = 0.02, at = (r: [number, number][], t: number): [number, number] => { const k = h > 0.8 ? 5 : 6; return [(r[k][0] + (r[k + 1][0] - r[k][0]) * t + o) * s, r[k][1] + (r[k + 1][1] - r[k][1]) * t]; }; M.mat('hullRust', 0.72 + hash(i, 9) * 0.25); const p: V[] = [[...at(a, y0), cuts[i]] as V, [...at(b, y0), cuts[i + 1]] as V, [...at(b, y1), cuts[i + 1]] as V, [...at(a, y1), cuts[i]] as V]; if (s > 0) M.quad(p[1], p[0], p[3], p[2]); else M.quad(p[0], p[1], p[2], p[3]); }
  // stern plate
  if (!H.bow) { const e = n - 1; M.mat('hullBlack', 1.05); for (let j = 0; j < q - 1; j++) { const a = S[e][j], b = S[e][j + 1], z = zs[e]; M.quad([-a[0], a[1], z], [a[0], a[1], z], [b[0], b[1], z], [-b[0], b[1], z]); } }
  // paint line
  M.kind('detail'); M.paint(0xd8cfb8, 0.8, 'metal');
  for (let i = 0; i < n - 1; i++) for (const s of [1, -1]) { const a = S[i][5], b = S[i + 1][5], o = 0.02; const A: V = [(a[0] + o) * s, a[1], zs[i]], B: V = [(b[0] + o) * s, b[1], zs[i + 1]]; if (s > 0) M.quad(B, A, [A[0], A[1] + 0.13, A[2]], [B[0], B[1] + 0.13, B[2]]); else M.quad(A, B, [B[0], B[1] + 0.13, B[2]], [A[0], A[1] + 0.13, A[2]]); }
  // inner skin, frames and stringers
  M.kind('main');
  const th = 0.3, at = (z: number) => { let i = 0; while (i < n - 2 && zs[i + 1] < z) i++; const t = (z - zs[i]) / (zs[i + 1] - zs[i]); return Math.min(S[i][5][0] + (S[i + 1][5][0] - S[i][5][0]) * t, S[i][4][0] + (S[i + 1][4][0] - S[i][4][0]) * t) - th; };
  const nz = Math.round(H.inner / 3), top = H.deck - 0.25;
  for (let i = 0; i < nz; i++) { const z0 = (i * H.inner) / nz, z1 = ((i + 1) * H.inner) / nz; for (const s of [1, -1]) { const a = at(z0) * s, b = at(z1) * s; M.mat('hullRust', 0.8); if (s > 0) M.quad([a, 0.2, z0], [b, 0.2, z1], [b, top, z1], [a, top, z0]); else M.quad([b, 0.2, z1], [a, 0.2, z0], [a, top, z0], [b, top, z1]); } }
  M.kind('detail');
  for (let z = 0.35; z < H.inner - 0.2; z += 1.9) for (const s of [1, -1]) { M.mat('metalRust', 0.66); M.box(s * (at(z) - 0.12), 0.2, z, 0.24, top - 0.2, 0.09, 'yY'); M.box(s * (at(z) - 0.25), 0.2, z, 0.04, top - 0.2, 0.2, 'yY'); }
  for (const y of [2.4, 4.6, 6.8]) for (const s of [1, -1]) for (let i = 0; i < nz; i++) { const z0 = (i * H.inner) / nz, z1 = ((i + 1) * H.inner) / nz; if (y > top) continue; M.mat('metalRust', 0.62); M.bar([s * (at(z0) - 0.08), y, z0], [s * (at(z1) - 0.08), y, z1], 0.055, 4); }
  // the cut: shell edge and torn plates left hanging past it
  M.kind('main');
  const f = S[0];
  for (const s of [1, -1]) {
    const X = f[4][0] * s, xi = X - th * s; M.mat('metalRust', 1.15);
    if (s > 0) M.quad([X, -0.2, 0], [xi, -0.2, 0], [xi, H.deck, 0], [X, H.deck, 0]); else M.quad([xi, -0.2, 0], [X, -0.2, 0], [X, H.deck, 0], [xi, H.deck, 0]);
    const jag = [0.5, 1.25, 0.7, 1.9, 1.5, 0.45, 1.1, 0.3, 0.85, 0.2], h = H.deck / jag.length;
    for (let j = 0; j < jag.length; j++) { const l0 = jag[(j + (s > 0 ? 0 : 4)) % jag.length], l1 = jag[(j + 1 + (s > 0 ? 0 : 4)) % jag.length], y0 = j * h, y1 = y0 + h; M.mat(y0 < WL - 0.3 ? 'hullRed' : 'hullBlack', 0.92); const xo = X - 0.04 * s, k = (l0 + l1) / 2; M.quad([xo, y0, 0], [xo + 0.05 * s, y0, -l0], [xo + 0.09 * s * k, y1, -k], [xo, y1, 0], { both: true }); }
  }
  // ship's name on both sides
  for (const s of [1, -1]) M.sub(s * 7.02 * (H.bow ? 0.86 : 1), 0, H.nameZ, (s * Math.PI) / 2, 0, 0, () => { if (!H.bow) M.sign('@' + H.name, 0, 6.2, 0.02, 9, 1.35); });
}
