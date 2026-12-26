/** Tileable ground, water and cloud textures, computed per pixel. Relief is lit from the game's fixed sun azimuth. */
export const SUN_UV = [-0.883, 0.469]; // toward the sun, u = world x, v = world z

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

function lattice(seed, p) { const r = rng(seed), g = new Float32Array(p * p * 3); for (let i = 0; i < p * p; i++) { const a = r() * 6.2832; g[i * 3] = Math.cos(a); g[i * 3 + 1] = Math.sin(a); g[i * 3 + 2] = r(); } return g; }
/** Periodic gradient noise over the unit square with p cells per side, about -0.7..0.7. */
function gnoise(seed, p) {
  const g = lattice(seed, p);
  return (u, v) => {
    const x = (u - Math.floor(u)) * p, y = (v - Math.floor(v)) * p, xi = Math.floor(x) % p, yi = Math.floor(y) % p, fx = x - Math.floor(x), fy = y - Math.floor(y);
    const X = (xi + 1) % p, Y = (yi + 1) % p, a = fx * fx * fx * (fx * (fx * 6 - 15) + 10), b = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const d = (i, j, dx, dy) => { const k = (j * p + i) * 3; return g[k] * dx + g[k + 1] * dy; };
    return lerp(lerp(d(xi, yi, fx, fy), d(X, yi, fx - 1, fy), a), lerp(d(xi, Y, fx, fy - 1), d(X, Y, fx - 1, fy - 1), a), b);
  };
}
/** Periodic fbm, roughly 0..1. */
function fbm(seed, p, oct) {
  const n = []; for (let i = 0; i < oct; i++) n.push(gnoise(seed + i * 31, p * 2 ** i));
  return (u, v) => { let s = 0, a = 0.5; for (const f of n) { s += f(u, v) * a; a *= 0.5; } return clamp(0.5 + s * 1.05); };
}
/** Periodic Worley: returns [F1, F2, cell id 0..1, dx, dy] in cell units. */
function worley(seed, p) {
  const r = rng(seed), pts = new Float32Array(p * p * 3); for (let i = 0; i < pts.length; i++) pts[i] = r();
  const out = [0, 0, 0, 0, 0];
  return (u, v) => {
    const x = (u - Math.floor(u)) * p, y = (v - Math.floor(v)) * p, xi = Math.floor(x), yi = Math.floor(y);
    let f1 = 9, f2 = 9, id = 0, ox = 0, oy = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = xi + i, cy = yi + j, k = ((((cy % p) + p) % p) * p + (((cx % p) + p) % p)) * 3;
      const dx = cx + pts[k] - x, dy = cy + pts[k + 1] - y, d = Math.hypot(dx, dy);
      if (d < f1) { f2 = f1; f1 = d; id = pts[k + 2]; ox = dx; oy = dy; } else if (d < f2) f2 = d;
    }
    out[0] = f1; out[1] = f2; out[2] = id; out[3] = ox; out[4] = oy;
    return out;
  };
}
/** Relief shading of a periodic height field: about 1 on flat ground, up to 1.6 facing the sun, 0.45 facing away. */
function relief(h, n, k) {
  const out = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
    const s = -(dx * SUN_UV[0] + dy * SUN_UV[1]) * k;
    out[y * n + x] = clamp(1 + s, 0.42, 1.6);
  }
  return out;
}
/** Packed data channels go out as grey tiles stacked in one picture: WebP chroma subsampling would smear them into each other. */
function strip(name, n, ch, px, quality) {
  const out = Buffer.alloc(n * n * ch * 3);
  for (let c = 0; c < ch; c++) for (let i = 0; i < n * n; i++) out.fill(px[i * ch + c], (c * n * n + i) * 3, (c * n * n + i) * 3 + 3);
  return [name, n, n * ch, 3, out, { quality }];
}
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function dirt(n = 512) { // packed delta silt, tile = 4 m
  const big = fbm(11, 3, 5), mid = fbm(12, 9, 4), fine = fbm(13, 48, 2), H = new Float32Array(n * n), P = new Float32Array(n * n), PC = new Float32Array(n * n);
  const r = rng(5);
  // pebbles and clods as little domes
  for (let i = 0; i < 1300; i++) {
    const cx = r() * n, cy = r() * n, big1 = r() < 0.025, R = big1 ? 3.5 + r() * 2.5 : 1.1 + r() * 1.7, e = 0.65 + r() * 0.35, a = r() * 3.14, c = Math.cos(a), s = Math.sin(a), tone = r();
    const m = Math.ceil(R + 1);
    for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) {
      const px = (x * c + y * s) / R, py = (-x * s + y * c) / (R * e), d = px * px + py * py;
      if (d >= 1) continue;
      const k = ((Math.floor(cy) + y + n) % n) * n + ((Math.floor(cx) + x + n) % n), v = Math.sqrt(1 - d) * R * 0.012;
      if (v > P[k]) { P[k] = v; PC[k] = tone + 0.001; }
    }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n; H[y * n + x] = mid(u, v) * 0.13 + fine(u, v) * 0.024 + P[y * n + x]; }
  const L = relief(H, n, 16), out = Buffer.alloc(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, u = x / n, v = y / n, b = big(u + 0.31, v + 0.17), m = mid(v, u);
    let c = mixc([134, 105, 72], [166, 134, 94], ss(0.26, 0.74, b * 0.22 + m * 0.5 + 0.14));
    if (P[i] > 0) c = mixc(c, PC[i] > 0.6 ? [176, 158, 130] : [120, 98, 74], 0.55);
    const l = lerp(1, L[i], 0.8) * (0.96 + fine(u * 1, v * 1) * 0.09);
    for (let k = 0; k < 3; k++) out[i * 4 + k] = clamp(c[k] * l, 0, 255);
    out[i * 4 + 3] = clamp(0.25 + (mid(u, v) - 0.5) * 1.1 + P[i] * 14 + (big(u, v) - 0.5) * 0.25) * 255;
  }
  return ['dirt', n, n, 4, out, { quality: 78 }];
}

function detail(n = 512) { // R rippled sand, G fractured rock, B macro noise, tile = 6 m
  const warp = fbm(21, 3, 3), grain = fbm(22, 80, 2), dune = fbm(23, 4, 4), hs = new Float32Array(n * n), hr = new Float32Array(n * n), id = new Float32Array(n * n), crack = new Float32Array(n * n);
  const W1 = worley(31, 5), W2 = worley(32, 13), rn = fbm(33, 6, 5), macro = fbm(41, 2, 7);
  const r = rng(9), dents = new Float32Array(n * n);
  for (let i = 0; i < 60; i++) { // scuffs and old footprints
    const cx = r() * n, cy = r() * n, R = 7 + r() * 9;
    for (let y = -R | 0; y <= R; y++) for (let x = -R | 0; x <= R; x++) { const d = Math.hypot(x, y * 1.5) / R; if (d < 1) { const k = (((cy | 0) + y + n) % n) * n + (((cx | 0) + x + n) % n); dents[k] -= (1 - d * d) * 0.05; } }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, i = y * n + x, w = (warp(u, v) - 0.5) * 1.5;
    const ph = (u * 9 + v * 24 + w * 5) * 6.2832; // ripples across the wind
    const amp = ss(0.35, 0.65, dune(u + 0.4, v));
    hs[i] = (Math.sin(ph) * 0.5 + Math.sin(ph * 0.5 + w * 9) * 0.25) * 0.034 * (0.35 + amp) + dune(u, v) * 0.22 + grain(u, v) * 0.012 + dents[i];
    const a = W1(u + w * 0.03, v + warp(v, u) * 0.06), f1 = a[0], e1 = a[1] - a[0], c1 = a[2], tilt = (a[3] * (c1 - 0.5) + a[4] * (0.5 - ((c1 * 7.3) % 1))) * 0.9;
    const b = W2(u, v), e2 = b[1] - b[0], tilt2 = (b[3] * (b[2] - 0.5) + b[4] * (((b[2] * 5.7) % 1) - 0.5)) * 0.4;
    hr[i] = c1 * 0.12 + tilt * 0.42 + tilt2 * 0.34 + rn(u, v) * 0.62 - (1 - ss(0, 0.06, e1)) * 0.05 - (1 - ss(0, 0.08, e2)) * 0.02;
    crack[i] = ((1 - ss(0, 0.05, e1)) * 0.5 + (1 - ss(0, 0.06, e2)) * 0.2) * ss(0.35, 0.65, rn(u + 0.5, v)); id[i] = c1 + f1 * 0;
  }
  const Ls = relief(hs, n, 13), Lr = relief(hr, n, 4.5), out = Buffer.alloc(n * n * 3);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, u = x / n, v = y / n;
    out[i * 3] = clamp(0.6 * lerp(1, Ls[i], 0.75) * (0.93 + grain(u, v) * 0.14) * (0.92 + dune(u, v) * 0.16)) * 255;
    out[i * 3 + 1] = clamp(0.56 * lerp(1, Lr[i], 0.85) * (0.8 + id[i] * 0.3) * (1 - crack[i] * 0.45) * (0.85 + rn(v, u) * 0.3)) * 255;
    out[i * 3 + 2] = clamp((macro(u, v) - 0.5) * 1.7 + 0.5) * 255;
  }
  return strip('detail', n, 3, out, 80);
}

function water(n = 256) { // RG tangent normal, B foam/caustic web
  const a = fbm(51, 4, 5), W = worley(52, 6), W2 = worley(53, 9), h = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n; h[y * n + x] = a(u, v) * 1.4 - Math.abs(a(v + 0.3, u) - 0.5) * 0.9; }
  const out = Buffer.alloc(n * n * 3);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, dx = (h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)]) * 14, dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * 14, l = Math.hypot(dx, dy, 1);
    const p = W(x / n, y / n), e = p[1] - p[0], p2 = W2(x / n + 0.2, y / n), e2 = p2[1] - p2[0];
    out[i * 3] = clamp(0.5 - (dx / l) * 0.5) * 255; out[i * 3 + 1] = clamp(0.5 - (dy / l) * 0.5) * 255;
    out[i * 3 + 2] = clamp((1 - ss(0, 0.3, e)) * 0.75 + (1 - ss(0, 0.28, e2)) * 0.45 + (a(x / n, y / n) - 0.5) * 0.7) * 255;
  }
  return strip('water', n, 3, out, 90);
}

function clouds(n = 512) { // R cumulus density, G cirrus density, B light reaching the cumulus
  const base = fbm(61, 4, 3), puff = fbm(62, 9, 5), wisp = fbm(63, 2, 6), bill = worley(64, 11), bill2 = worley(65, 23), bill3 = worley(66, 47), D = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, wx = (puff(u, v) - 0.5) * 0.05, wy = (puff(v, u) - 0.5) * 0.05;
    const b = 1 - bill(u + wx, v + wy)[0] * 0.95, b2 = 1 - bill2(u + wx, v + wy)[0], b3 = 1 - bill3(u, v)[0];
    // cauliflower heads stacked on a broad mask with clear sky between the groups
    D[y * n + x] = clamp(ss(0.50, 0.80, base(u, v) * 0.78 + b * 0.24 + b2 * 0.12 + b3 * 0.05 + (puff(u, v) - 0.5) * 0.16 - 0.06));
  }
  const at = (x, y) => D[(((y | 0) % n + n) % n) * n + (((x | 0) % n + n) % n)], out = Buffer.alloc(n * n * 3);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n; let o = 0;
    for (let s = 1; s <= 9; s++) o += at(x + SUN_UV[0] * s * 2.2 + 0.5, y + SUN_UV[1] * s * 2.2 + 0.5) * (1 - s / 12);
    const i = (y * n + x) * 3;
    out[i] = D[y * n + x] * 255;
    const w = wisp(u + (puff(u, v) - 0.5) * 0.05, v + (base(u, v) - 0.5) * 0.12);
    out[i + 1] = clamp(ss(0.5, 0.92, w) * (0.55 + puff(v, u) * 0.7)) * 255;
    out[i + 2] = Math.exp(-o * 0.36) * 255;
  }
  return strip('clouds', n, 3, out, 82);
}
function rock(n = 512) { // weathered boulder skin for rock meshes, neutral light (the mesh is lit), tile = 2.4 m
  const W1 = worley(71, 4), W2 = worley(72, 11), a = fbm(73, 5, 6), b = fbm(74, 3, 4), g = fbm(75, 60, 2), H = new Float32Array(n * n), out = Buffer.alloc(n * n * 3);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, w = (b(u, v) - 0.5) * 0.12, p = W1(u + w, v - w), e = p[1] - p[0], q = W2(u, v), e2 = q[1] - q[0]; H[y * n + x] = a(u, v) * 0.6 - (1 - ss(0, 0.05, e)) * 0.12 - (1 - ss(0, 0.05, e2)) * 0.03 + g(u, v) * 0.03; }
  const Lr = relief(H, n, 5);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, u = x / n, v = y / n, t = a(v, u); let c = mixc([118, 110, 98], [164, 154, 136], ss(0.3, 0.7, t)); c = mixc(c, [150, 122, 88], ss(0.56, 0.8, b(u, v)) * 0.5); c = mixc(c, [186, 188, 168], ss(0.63, 0.74, a(u + 0.4, v + 0.2)) * 0.45);
    for (let k = 0; k < 3; k++) out[i * 3 + k] = clamp(c[k] * lerp(1, Lr[i], 0.6) * (0.94 + g(u, v) * 0.12), 0, 255);
  }
  return ['veg4', n, n, 3, out, { quality: 72 }];
}
export function* groundTextures() { yield dirt(); yield detail(); yield water(); yield clouds(); yield rock(); }
