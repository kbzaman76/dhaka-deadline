/** Heads: a face modelled from profiles and soft bumps (features are painted on by the shader), ears, hair, beards, things worn on the head. */
import * as THREE from 'three';
import { J } from './skeleton.mjs';
import { alt, BVH, bump, clamp, curve, fresh, K, lathe, lerp, PAT, rad, smooth, Soup, steps, table, UV, V } from './kit.mjs';

const HEAD = [[J.Head, 1]], PI = Math.PI, C0 = -0.05;
/** Height: half width, front, back. */
const ROWS = [[1.40, 0.052, -0.080, 0.012], [1.46, 0.050, -0.080, 0.006], [1.52, 0.048, -0.081, 0.004], [1.548, 0.047, -0.085, 0.003], [1.560, 0.0475, -0.096, 0.003], [1.566, 0.048, -0.114, 0.003], [1.571, 0.048, -0.133, 0.004], [1.577, 0.0485, -0.1435, 0.005],
  [1.585, 0.0545, -0.150, 0.007], [1.60, 0.0640, -0.1545, 0.015], [1.62, 0.0738, -0.1555, 0.027], [1.64, 0.0795, -0.1555, 0.039], [1.66, 0.0830, -0.155, 0.049], [1.68, 0.0865, -0.1555, 0.056], [1.70, 0.0885, -0.158, 0.060], [1.72, 0.0898, -0.1635, 0.062],
  [1.74, 0.0892, -0.1635, 0.060], [1.76, 0.0865, -0.158, 0.055], [1.78, 0.0800, -0.147, 0.045], [1.80, 0.0670, -0.129, 0.028], [1.815, 0.0500, -0.108, 0.008], [1.825, 0.0260, -0.082, -0.018], [1.829, 0.004, -0.055, -0.045]];
const col = (k) => curve(ROWS.map((r) => [r[0], r[k]]));
const wide = col(1), front = col(2), back = col(3);
/** A woman's chin sits a little higher, a man's neck is thicker. */
const short = (w, y) => (w && y > 1.54 ? (y < 1.645 ? 1.645 - (1.645 - y) * lerp(1, 1.13, smooth(1.545, 1.57, y)) : y) : y);
const noseH = curve([[1.633, 0], [1.6375, 0.003], [1.642, 0.0135], [1.6465, 0.0205], [1.652, 0.0218], [1.660, 0.0185], [1.672, 0.0142], [1.686, 0.0096], [1.698, 0.0055], [1.708, 0.0022], [1.716, 0]]), noseW = table([[1.64, 0.0108], [1.655, 0.0094], [1.67, 0.0072], [1.70, 0.0068]]);

/** o: jaw (1 = broad), nose (width), tip (length), lips, chin, cheek, brow, w (width of the whole head), woman. */
export function face(o = {}) {
  const f = { jaw: 1, nose: 1, tip: 1, lips: 1, chin: 1, cheek: 1, brow: 1, w: 1, woman: false, ...o };
  const half = (y0, y = short(f.woman, y0)) => wide(y) * f.w * (f.woman ? 1 + 0.035 * bump(y, 1.655, 0.03) : lerp(1.13, 1, smooth(1.55, 1.585, y))) * lerp(1, f.jaw * (f.woman ? 0.93 : 1), smooth(1.665, 1.60, y) * smooth(1.55, 1.575, y)) * (y < 1.56 && f.woman ? 0.9 : 1);
  const N = 2.35;
  /** Relief of the front at x, y: metres toward the viewer. */
  const relief = (x, y) => {
    const a = Math.abs(x), k = f.woman ? 0.9 : 1;
    let d = noseH(y, 0.0015) * f.tip * k * Math.exp(-((a / (noseW(y) * f.nose)) ** 2.4)) + 0.0085 * k * bump(a, 0.0122 * f.nose, 0.0055) * bump(y, 1.6455, 0.0062);
    const L = smooth(0.0265, 0.013, a);
    d += L * f.lips * (0.0042 * bump(y, 1.6268, 0.0038) + 0.0054 * bump(y, 1.6152, 0.0046) - 0.003 * bump(y, 1.6212, 0.0019)) + 0.003 * bump(x, 0, 0.032) * bump(y, 1.622, 0.02);
    d += -0.0068 * bump(a, 0.0315, 0.0135) * bump(y, 1.6985, 0.0105) + 0.0045 * bump(a, 0.0325, 0.0085) * bump(y, 1.6965, 0.0055);
    d += 0.0028 * f.brow * (f.woman ? 0.35 : 1) * bump(y, 1.7145, 0.0065) * smooth(0.062, 0.02, a) + 0.0045 * f.cheek * bump(a, 0.050, 0.015) * bump(y, 1.668, 0.013) - 0.0022 * bump(a, 0.052, 0.013) * bump(y, 1.634, 0.013);
    return d + 0.0046 * f.chin * bump(x, 0, 0.0145) * bump(y, f.woman ? 1.592 : 1.586, 0.009) - 0.0022 * bump(y, 1.604, 0.005) * bump(x, 0, 0.018);
  };
  const at = (a, y) => {
    const s = Math.sin(a), c = Math.cos(a), W = half(y), x = W * Math.sign(s) * Math.abs(s) ** (2 / lerp(2, N, smooth(-0.2, 0.3, c)));
    if (c <= 0) return V(x, y, C0 - (back(y) + (f.woman ? 0 : 0.006 * smooth(1.58, 1.54, y)) - C0) * c);
    const z = C0 - (C0 - front(short(f.woman, y))) * c ** (2 / N);
    return V(x, y, z - relief(x, y) * smooth(0.1, 0.45, c));
  };
  /** Point of the face at x, y with its normal. */
  const on = (x, y, off = 0) => {
    const g = (x, y) => { const s = clamp(Math.abs(x) / half(y), 0, 0.999); return at(Math.asin(s ** (N / 2)) * Math.sign(x), y); }, p = g(x, y), e = 0.004, u = g(x + e, y).sub(g(x - e, y)), v = g(x, y + e).sub(g(x, y - e)), n = v.cross(u).normalize(); if (n.z > 0) n.negate();
    p.n = n; return p.addScaledVector(n, off);
  };
  return { ...f, at, on, half };
}
const COLS = [0, 1.9, 3.6, 7, 10.5, 14.5, 19, 24, 29.5, 36, 43, 51, 60, 70, 80, 90, 106, 124, 143, 162, 180];
const YS = [1.40, 1.46, 1.50, 1.53, 1.548, 1.558, 1.565, 1.571, 1.577, 1.582, 1.588, 1.595, 1.601, 1.6065, 1.6115, 1.6155, 1.619, 1.6212, 1.6235, 1.627, 1.6315, 1.6365, 1.641, 1.6455, 1.651, 1.658, 1.666, 1.674, 1.6815, 1.688, 1.693, 1.698, 1.7035, 1.7095, 1.7155, 1.723, 1.733, 1.746, 1.76, 1.775, 1.79, 1.804, 1.815, 1.824];
export const headSkin = (p) => { const y = p.y + Math.max(0, -0.075 - p.z) * 0.7, h = smooth(1.535, 1.59, y), c = 1 - smooth(1.455, 1.515, p.y); return [[J.Head, h], [J.Neck, (1 - h) * (1 - c)], [J.Chest, (1 - h) * c]]; };
/**
 * Skin of head and neck. look: brow 0-3 (thickness), lash 0-3 (kohl), stubble 0-3, teep 0-3 (none, red, dark, green), age 0-3; lips: colour.
 */
export function headMesh(F, tone, look = {}) {
  const s = new Soup(), code = (look.brow ?? 1) + 4 * (look.lash ?? 0) + 16 * (look.stubble ?? 0) + 64 * (look.teep ?? 0) + 256 * (look.age ?? 0), dy = { c: tone, m: [K.skin[0], PAT.face, alt(look.lips ?? '#7a3f34'), K.skin[3]] }, as = [...COLS, ...COLS.slice(1, -1).reverse().map((d) => 360 - d)].map(rad);
  const rows = YS.map((y) => as.map((a) => { const p = F.at(a, y); return s.d(p, dy, headSkin(p), code / 32767 * 2.048, UV.flat); }));
  s.sheet(rows, true); const top = s.d(V(0, 1.829, -0.05), dy, HEAD, code / 32767 * 2.048); const l = rows[rows.length - 1]; for (let i = 0; i < l.length; i++) s.t(l[i], l[(i + 1) % l.length], top);
  s.face(0, (p) => p.clone().sub(V(0, p.y > 1.8 ? 1.7 : p.y, C0)));
  if (look.ears !== false) for (const d of [-1, 1]) {
    const c = V(d * (F.half(1.69) - 0.002), 1.688, -0.036), t0 = s.tri.length, ring = (k, o, z = 0) => Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * PI * 2, lobe = Math.sin(a) < -0.5 ? 0.86 : 1, y = Math.sin(a) * 0.0295 * k, zz = Math.cos(a) * 0.0175 * k * lobe; return s.d(V(c.x + d * (o + (zz > 0 ? 0.006 * k : 0)), c.y + y, c.z + zz + y * 0.18 + z), dy, HEAD, code / 32767 * 2.048); });
    const r = [ring(0.72, -0.004), ring(0.96, 0.0075), ring(1.0, 0.0125), ring(0.8, 0.0125), ring(0.5, 0.0055)]; s.sheet(r, true); const m = s.d(V(c.x + d * 0.004, c.y, c.z), dy, HEAD, code / 32767 * 2.048); for (let i = 0; i < 12; i++) s.t(r[4][i], r[4][(i + 1) % 12], m);
    s.face(t0, (p) => V(d, 0, 0).addScaledVector(V(0, p.y - c.y, p.z - c.z), p.x * d < c.x * d + 0.0095 ? 60 : 0));
  }
  return s;
}

// ------------------------------------------------------------------ hair
const CH = V(0, 1.70, -0.05);
const dir = (al, ph) => V(Math.sin(al) * Math.sin(ph), Math.sin(al) * Math.cos(ph), -Math.cos(al));
/** Front line of the hair: angle from straight ahead by the way round (0 up, 90 the wearer's right ear, 180 down). */
const LINES = {
  man: table([[0, 30.5], [20, 31.5], [38, 39], [52, 47], [70, 59], [90, 69], [104, 78], [110, 98], [122, 112], [150, 121], [180, 124]]),
  high: table([[0, 34], [16, 36.5], [32, 47], [50, 53], [70, 61], [90, 70], [104, 78], [110, 98], [122, 112], [150, 121], [180, 124]]),
  woman: table([[0, 33], [22, 36], [45, 47], [70, 62], [90, 80], [110, 100], [140, 122], [180, 130]]),
};
/**
 * Hair as a thick shell over the skull. thick(al, ph, d) in metres; line: name; groove: [count, depth]; lift(ph): extra height of the front edge.
 * comb: which way strands run: 'back' (over the skull) or 'part' (down both sides of a parting at angle o.part).
 */
export function shell(hull, dy, { line = 'man', thick, groove = [15, 0.0022], cols = 34, rows = [0, 0.012, 0.05, 0.12, 0.22, 0.34, 0.47, 0.6, 0.73, 0.86, 1], end = PI - 0.02, edge = 0.3, sk = () => HEAD, seed = 0 }) {
  const s = new Soup(), L = LINES[line];
  const ids = rows.map((t, j) => Array.from({ length: cols + 1 }, (_, i) => {
    const ph = (i / cols) * PI * 2 - PI, a0 = rad(L(Math.abs(ph) * 180 / PI)), al = lerp(a0, end, t), d = dir(al, ph), sink = 0.75 * smooth(0.45, 1, t); if (sink) { d.y -= sink; d.normalize(); } const q = hull.press(CH.clone(), d, 0, 0.3), r = Math.min(q.distanceTo(CH), 0.16);
    const th = j === 0 ? -0.003 : thick(al, ph, d, t) * lerp(edge, 1, smooth(0, 0.16, t)) + groove[1] * Math.sin(ph * groove[0] + seed + Math.sin(al * 3) * 0.6) * smooth(0, 0.06, t) * smooth(1, 0.7, t);
    return s.d(CH.clone().addScaledVector(d, r + th), dy, sk(d), ph * 0.095, UV.flat);
  }));
  s.sheet(ids, false); return s.face(0, (p) => p.clone().sub(CH));
}
/** A moustache: x half width, thickness, droop of the ends (metres, minus: turned up). */
export function moustache(F, dy, { w = 0.029, h = 0.0085, off = 0.0062, droop = 0.006, y = 1.6325 } = {}) {
  const s = new Soup(), n = 12, rows = [[-1, 0], [-0.7, 1], [0.1, 1.15], [0.8, 0.8], [1, 0]].map(([v, o]) => steps(-1, 1, n).map((u) => { const e = 1 - Math.abs(u) ** 2.2, x = u * w, yy = y - droop * Math.abs(u) ** 1.6 + v * h * 0.5 * (0.32 + 0.68 * e) - 0.0008 * bump(u, 0, 0.16), p = F.on(x, yy, o ? off * (0.3 + 0.7 * e) * o - 0.0014 * bump(u, 0, 0.12) : -0.002); return s.d(p, dy, HEAD, u * w + v * 0.004); }));
  s.sheet(rows, false); return s.face(0, (p) => V(p.x, 0, -0.1));
}
/** A full beard on jaw and cheeks. len: how far it hangs under the chin. */
export function beard(F, dy, { len = 0.012, off = 0.007, top = 1.672, wave = 0 } = {}) {
  const s = new Soup(), n = 26, ts = steps(0, 1, 9), as = steps(-86, 86, n).map(rad);
  const rows = ts.map((t, j) => as.map((a, i) => {
    const c = Math.cos(a), sd = Math.abs(Math.sin(a)), up = lerp(1.6085, top, smooth(0.28, 0.62, sd)) + 0.010 * smooth(0.62, 0.95, sd), lo = lerp(1.574, 1.60, smooth(0.2, 0.95, sd)), y = lerp(up, lo, Math.min(1, t * 1.6)), p = F.at(a, y), o = V(Math.sin(a), 0, -c), k = j === 0 ? -0.002 : off * smooth(0, 0.3, t) * (0.75 + 0.35 * c);
    p.addScaledVector(o, k + 0.0013 * Math.sin(i * 2.4 + j * 0.7) * smooth(0, 0.3, t)); const h = smooth(0.62, 1, t);
    if (h > 0) { const q = V(p.x * lerp(1, len > 0.05 ? 0.6 : 0.42, h * h), lo - len * h * (0.35 + 0.65 * Math.max(0, c) ** 0.55) - (len > 0.05 ? 0.006 * Math.cos(i * 2.1) * h : 0), lerp(p.z, -0.112, h * (len > 0.05 ? 0.22 : 0.8))); q.x += wave * Math.sin(h * 7 + i) * h; p.copy(q); }
    const nk = smooth(1.55, 1.49, p.y); return s.d(p, dy, [[J.Head, 1 - 0.6 * nk], [J.Chest, 0.6 * nk]], a * 0.08);
  }));
  s.sheet(rows, false); return s.face(0, (p) => V(p.x, p.y < 1.575 && len < 0.05 ? -0.05 : 0, p.z - C0 - 0.03));
}
/** Hair that falls from the head over shoulders and back: strands of cloth-like strips. */
export function longHair(hull, bodyHull, dy, { len = 0.36, wave = 0.006 } = {}) {
  const s = new Soup(), n = 18, ts = steps(0, 1, 9), had = Array(n + 1).fill(0);
  const rows = ts.map((t, j) => steps(-1, 1, n).map((u, i) => {
    const y = 1.70 - (len * (1 - 0.30 * u * u) + 0.005 * Math.cos(i * 2.2)) * t, a = PI + u * lerp(1.72, 0.80, smooth(1.62, 1.47, y)), o = V(Math.sin(a), 0, -Math.cos(a)), c = V(0, y, C0), out = (h, off) => { const q = h.press(c, o, off, 0.3).sub(c).setY(0); return q.dot(o) > 0 ? q.length() : 0; };
    const own = Math.max(y > 1.55 ? Math.min(out(hull, 0.013), 0.125) : 0, y < 1.585 ? Math.min(out(bodyHull, 0.018), 0.185) : 0, 0.07), r = Math.max(own, had[i] - 0.007); had[i] = r;
    const w = r + wave * Math.sin(i * 2.05 + j * 0.35) * smooth(0, 0.35, t) - 0.004 * smooth(0.8, 1, t), f = smooth(1.58, 1.44, y); return s.d(V(o.x * w, y, C0 + o.z * w), dy, [[J.Head, 1 - f], [J.Chest, f]], u * 0.16);
  }));
  s.sheet(rows, false); return s.face(0, (p) => V(p.x * 0.6, 0, p.z - C0 + 0.02));
}
/** Plait down the back. */
export function braid(dy, tie, { x = 0, d = 0, len = 0.42, r = 0.0235, z0 = 0.05, z1 = 0.105, y0 = 1.655, swing = null } = {}) {
  const n = 11;
  return lathe(steps(0, 1, n).map((t) => ({ c: V(x + d * t, y0 - len * t, lerp(z0, z1, smooth(0, 0.35, t)) - 0.018 * t), r: (t > 0.95 ? 0.006 : r * (1 - 0.32 * t)) * (1 + 0.25 * Math.cos(t * PI * 2 * (n / 2))), dy: t > 0.86 && t < 0.96 ? tie : dy })), 7, dy, (p) => { const f = smooth(1.6, 1.5, p.y); return swing ? [[J.Head, 1 - f], [swing, f]] : [[J.Head, 1 - f], [J.Chest, f]]; });
}
export const bun = (dy, { y = 1.672, z = 0.05, r = 0.044 } = {}) => lathe([[0, 0.45], [0.012, 0.95], [0.032, 1.04], [0.05, 0.78], [0.06, 0.25]].map(([q, k]) => ({ c: V(0, y, z + q), r: r * k, rz: r * k * 0.9 })), 12, dy, HEAD, 'z');
/** Ring of small flowers or beads on a circle round an axis along z. */
export const garland = (dy, c, r, n = 14, size = 0.0085) => fresh(...Array.from({ length: n }, (_, i) => { const a = (i / n) * PI * 2; return lathe([[-0.8, 0.55], [0, 1], [0.8, 0.5]].map(([y, k]) => ({ c: V(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, c.z + y * size), r: size * k })), 5, dy, HEAD, 'z'); }));

// ------------------------------------------------------------------ worn on the head
/** Spectacles or dark glasses. */
export function glasses(F, frame, lens = null, { w = 0.0235, h = 0.0175, y = 1.6955, gap = 0.0335, rim = 0.82 } = {}) {
  const s = new Soup(), z = Math.min(F.on(0.033, y).z, F.on(0.012, 1.69).z) - 0.0075, pt = (d, x, yy) => V(d * gap + x, y + yy, z + Math.abs(d * gap + x) ** 2 * 7);
  for (const d of [-1, 1]) {
    const n = 10, sh = (k) => Array.from({ length: n }, (_, i) => { const a = (i / n) * PI * 2, c = Math.cos(a), q = Math.sin(a), e = 0.62; return pt(d, Math.sign(c) * Math.abs(c) ** e * w * k, Math.sign(q) * Math.abs(q) ** e * h * k - (lens ? 0.003 : 0)); }), O = sh(1), I = sh(rim), t0 = s.tri.length;
    const a = O.map((p) => s.d(p, frame, HEAD)), b = I.map((p) => s.d(p.clone().add(V(0, 0, -0.0012)), frame, HEAD)); for (let i = 0; i < n; i++) s.quad(a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]);
    if (lens) { const c = I.map((p) => s.d(p, lens, HEAD)), m = s.d(pt(d, 0, -0.003).add(V(0, 0, -0.002)), lens, HEAD); for (let i = 0; i < n; i++) s.t(c[i], c[(i + 1) % n], m); }
    s.face(t0, () => V(0, 0, -1));
    const A = pt(d, d * w * 0.98, 0.006), E = V(d * (F.half(1.69) + 0.008), 1.697, -0.04), t1 = s.tri.length, q = [[A, -1], [E, -1], [E, 1], [A, 1]].map(([p, u]) => s.d(p.clone().add(V(d * 0.001, u * 0.0022, 0)), frame, HEAD)); s.quad(...q); s.face(t1, () => V(d, 0, 0));
  }
  const t = s.tri.length, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => s.d(V(u * (gap - w * 0.92), y + 0.004 + v * 0.0018, z - 0.001), frame, HEAD)); s.quad(...q); return s.face(t, () => V(0, 0, -1));
}
/** Cloth tied round the head: over the brow, knot behind, two ends hanging. */
export function headband(hull, dy, { y = 1.768, tilt = 0.022, h = 0.021, tail = 0.15, twist = 6, ends = true } = {}) {
  const s = new Soup(), n = 26, rows = [[-1, 0.001], [-0.75, 0.011], [0, 0.016], [0.75, 0.011], [1, 0.0]].map(([v, o]) => Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * PI * 2 - PI, yy = y + tilt * Math.cos(a) + v * h * (1 + 0.12 * Math.sin(a * twist)), d = V(Math.sin(a), 0, -Math.cos(a)), c = V(0, yy, -0.05), p = hull.press(c, d, o + 0.0035 * Math.sin(a * twist + v * 2.4), 0.3); return s.d(p, dy, HEAD, a * 0.1, v * h, true);
  }));
  s.sheet(rows, false); s.face(0, (p) => V(p.x, 0, p.z + 0.05));
  if (!ends) return s;
  const z = hull.press(V(0, y - tilt, -0.05), V(0, 0, 1), 0.01, 0.3).z; s.add(lathe([[-0.02, 0.35], [-0.01, 1], [0.01, 1], [0.02, 0.35]].map(([x, k]) => ({ c: V(x, y - tilt, z + 0.006), r: 0.019 * k, rz: 0.014 * k })), 7, dy, HEAD, 'x'));
  for (const d of [-1, 1]) { const t0 = s.tri.length, r = steps(0, 1, 5).map((t) => [-1, 0, 1].map((e) => { const p = V(d * (0.012 + 0.03 * t) + e * (0.012 + 0.014 * t), y - tilt - 0.008 - tail * t * (d > 0 ? 1 : 0.8), z + 0.012 + 0.012 * Math.sin(t * 5 + d) + 0.003 * e * e), f = smooth(1.62, 1.5, p.y); return s.d(p, dy, [[J.Head, 1 - f * 0.5], [J.Neck, f * 0.5]], t * tail, e * 0.024, true); })); s.sheet(r, false); s.face(t0, () => V(0, 0, 1)); const t1 = s.tri.length; s.sheet(r, false); s.face(t1, () => V(0, 0, -1)); }
  return s;
}
/** Wide farmer's hat of bamboo and palm leaf. */
export function mathal(dy, rim, { r = 0.245, y = 1.768, h = 0.155 } = {}) {
  const s = new Soup(), n = 22, z = -0.052, tilt = 0.06, ring = (q, k, d, o = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * PI * 2, x = Math.sin(a) * r * q, zz = -Math.cos(a) * r * q; return s.d(V(x, y + k + zz * tilt + o, z + zz), d, HEAD, a * r * q, UV.y); });
  const prof = [[1, 0], [0.86, 0.022], [0.64, 0.054], [0.44, 0.086], [0.33, 0.118], [0.2, 0.142], [0.05, h]];
  s.sheet(prof.map(([q, k]) => ring(q, k, dy)), false); s.face(0, (p) => V(p.x, 0.25, p.z - z)); let t = s.tri.length; s.sheet([ring(1.02, -0.007, rim), ring(1.035, 0.001, rim), ring(1.0, 0.007, rim)], false); s.face(t, (p) => V(p.x, 0, p.z - z));
  t = s.tri.length; s.sheet([ring(1.02, -0.007, rim), ring(0.62, 0.044, dy), ring(0.4, 0.07, dy)], false); s.face(t, () => V(0, -1, 0)); return s;
}
/** Cap with a peak; back: worn the wrong way round. */
export function cap(hull, dy, peak, { back: rev = true } = {}) {
  const s = new Soup(), n = 24, c = V(0, 1.752, -0.052), rows = [[0, 0.002], [0.02, 0.009], [0.22, 0.010], [0.45, 0.010], [0.68, 0.008], [0.88, 0.005]].map(([e, o]) => Array.from({ length: n }, (_, i) => { const a = (i / n) * PI * 2, el = e * PI * 0.5, d = V(Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el)), p = hull.press(c.clone(), d, o, 0.3); if (e < 0.1) p.y += (rev ? -1 : 1) * (0.015 * Math.cos(a) - 0.006); return s.d(p, dy, HEAD, a * 0.1, UV.y); }));
  s.sheet(rows, true); const m = s.d(hull.press(c.clone(), V(0, 1, 0), 0.006, 0.3), dy, HEAD); for (let i = 0; i < n; i++) s.t(rows[5][i], rows[5][(i + 1) % n], m); s.face(0, (p) => p.clone().sub(c));
  const f = rev ? 1 : -1, z = hull.press(c.clone().setY(1.752 + 0.012 * (rev ? 1 : 1)), V(0, 0, f), 0.008, 0.3).z, pr = (k, dyy) => steps(-1, 1, 12).map((u) => { const a = u * 1.08, w = 0.082; const e = Math.max(0, (Math.cos(a * 1.05) - 0.42) / 0.58) ** 0.6; return s.d(V(Math.sin(a) * w * lerp(1, 1.04, k), c.y + 0.010 + dyy - 0.026 * k * e - 0.012 * u * u * (0.5 + k * e), z - f * 0.05 + f * (Math.cos(a) * 0.05 + k * 0.070 * e)), peak, HEAD); });
  let t = s.tri.length; s.sheet([pr(0, 0.003), pr(0.6, 0.004), pr(1, 0.002)], false); s.face(t, () => V(0, 1, 0)); t = s.tri.length; s.sheet([pr(0, -0.003), pr(1, -0.002)], false); s.face(t, () => V(0, -1, 0)); return s;
}
/**
 * Cloth over the head with an opening for the face, falling onto shoulders and chest. open: how far the face shows (degrees up, side, down); drop: how far down the cape goes
 * (degrees from straight up); loose: metres of air. back: only from the crown backward (a scarf thrown over the hair).
 */
export function veil(head, body, dy, { open = [44, 60, 62], drop = 112, side = 78, loose = 0.012, cape = true, rim = null, folds = 7, seam = 0.5 } = {}) {
  const s = new Soup(), c = V(0, 1.665, -0.05), n = 28, uv = (ph) => ph * 0.13;
  const lim = (ph) => { const u = Math.cos(ph); return u > 0 ? lerp(rad(open[1]), rad(open[0]), u) : lerp(rad(open[1]), rad(open[2]), -u); };
  const rows = [0, 0.02, 0.1, 0.22, 0.36, 0.5, 0.64, 0.8, 1].map((t, j) => Array.from({ length: n + 1 }, (_, i) => {
    const ph = (i / n) * PI * 2 - PI, al = lerp(lim(ph), PI - 0.02, t), d = dir(al, ph), sink = 0.9 * smooth(0.4, 1, t); if (sink) { d.y -= sink; d.normalize(); } const q = head.press(c.clone(), d, 0, 0.3), r = Math.min(q.distanceTo(c), d.y < -0.2 ? lerp(0.125, 0.105, smooth(-0.2, -0.8, d.y)) + 0.03 * smooth(-0.1, 0.3, d.z) : 0.2);
    return s.d(c.clone().addScaledVector(d, r + (j === 0 ? -0.004 : loose) + 0.0028 * Math.sin(ph * 6 + j) * (j ? 1 : 0)), rim && j < 2 ? rim : dy, d.y < -0.55 ? [[J.Head, 0.6], [J.Neck, 0.4]] : HEAD, uv(ph), UV.y);
  }));
  s.sheet(rows, false); s.face(0, (p) => p.clone().sub(c)); if (!cape) return s;
  const N = V(0, 1.5, -0.045), t0 = s.tri.length, m = 30, ts = steps(0, 1, 7), capeRows = [...ts, 1].map((t, j) => Array.from({ length: m + 1 }, (_, i) => {
    const th = (i / m) * PI * 2 - PI, be = lerp(rad(16), rad(lerp(side, drop, Math.cos(th) ** 2)), t), d = V(Math.sin(th) * Math.sin(be), Math.cos(be), -Math.cos(th) * Math.sin(be)), q = body.press(N.clone(), d, 0, 0.42), bk = smooth(-0.1, 0.8, -Math.cos(th)), r = clamp(q.distanceTo(N), (j < 2 ? 0.07 : 0.08) + 0.03 * bk, j === 0 ? 0.105 + 0.01 * bk : 0.27) + (j > ts.length - 1 ? 0.002 : 0.014) + (j > 1 ? 0.008 * Math.sin(th * folds + j * 0.8) : 0), p = N.clone().addScaledVector(d, r), f = smooth(1.6, 1.47, p.y);
    return s.d(p, rim && j >= ts.length - 1 ? rim : dy, [[J.Neck, 1 - f], [J.Chest, f]], th * 0.17, UV.y);
  }));
  s.sheet(capeRows, false); return s.face(t0, (p) => p.clone().sub(N).setY(0.05));
}
export { BVH, THREE };

/** Drops of gold at both ears: beads from the lobe down. */
export const earrings = (F, d, n = 2, r = 0.0052) => fresh(...[-1, 1].flatMap((q) => Array.from({ length: n }, (_, i) => lathe([[-1, 0.9], [0.1, 0.8], [1, 0.15]].map(([y, k]) => ({ c: V(q * (F.half(1.655) + 0.012), 1.654 - i * r * 1.9 + y * r, -0.040), r: r * k * (1 + i * 0.35) })), 6, d, HEAD))));
/** A stud in the wearer's left nostril. */
export const noseStud = (F, d) => { const p = F.on(-0.0145, 1.6475, 0.0006); return lathe([[-0.0014, 0.6], [0.0004, 1], [0.0016, 0.4]].map(([z, k]) => ({ c: V(p.x, p.y, p.z - z), r: 0.0019 * k })), 5, d, HEAD, 'z'); };
