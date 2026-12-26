/**
 * Draws public/tex/fx-atlas.webp (1024 x 1024, no alpha channel).
 *   R = opacity.  G, B = view-space normal x, y on lit tiles (smoke), or G = white-hot core on glowing tiles,
 *   or G = brightness on decals.  Tile rectangles are mirrored in src/render/fx/atlas.ts.
 */
import sharp from 'sharp';
const S = 1024, px = new Float32Array(S * S * 3);
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const H = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const noise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(H(i, j, s), H(i + 1, j, s), u), mix(H(i, j + 1, s), H(i + 1, j + 1, s), u), v); };
const fbm = (x, y, s, o = 4) => { let a = 0, w = 0.5, t = 0; for (let k = 0; k < o; k++) { a += noise(x, y, s + k) * w; t += w; x *= 2.03; y *= 2.03; w *= 0.5; } return a / t; };
/** fn(u, v) with u, v in -1..1 (v up) -> [r, g, b]; kept inside a 3 px gutter. */
function tile(x0, y0, n, fn) {
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = ((x + 0.5) / n) * 2 - 1, v = 1 - ((y + 0.5) / n) * 2, c = fn(u, v), edge = ss(1, 1 - 8 / n, Math.max(Math.abs(u), Math.abs(v)));
    const i = ((y0 + y) * S + x0 + x) * 3; px[i] = clamp(c[0]) * edge; px[i + 1] = clamp(c[1]); px[i + 2] = clamp(c[2]);
  }
}
/** Cauliflower billow: many overlapping spheres give a height field, its gradient gives the normal. */
function billow(x0, y0, n, count, s, fire) {
  const balls = [];
  for (let i = 0; i < count; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 0.52; balls.push([Math.cos(a) * r, Math.sin(a) * r, 0.17 + rnd() * 0.24 * (1.1 - r)]); }
  const h = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let u = ((x + 0.5) / n) * 2 - 1, v = 1 - ((y + 0.5) / n) * 2;
    u += (fbm(u * 3 + 9, v * 3, s, 4) - 0.5) * 0.34; v += (fbm(u * 3, v * 3 + 5, s + 9, 4) - 0.5) * 0.34;
    let z = 0; for (const [bx, by, br] of balls) { const d = 1 - ((u - bx) ** 2 + (v - by) ** 2) / (br * br * 1.9); if (d > 0) z += Math.pow(d, 1.5) * br * 1.5; }
    h[y * n + x] = Math.pow(z, 0.62);
  }
  if (!fire) for (let pass = 0; pass < 3; pass++) { // melt the height field: smoke has no creases
    const t = h.slice(), R = 5; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let z = 0, w = 0; for (let k = -R; k <= R; k++) { const a = pass & 1 ? y * n + clamp(x + k, 0, n - 1) : clamp(y + k, 0, n - 1) * n + x; z += t[a]; w++; } h[y * n + x] = z / w; }
  }
  const at = (x, y) => h[clamp(y, 0, n - 1) * n + clamp(x, 0, n - 1)];
  tile(x0, y0, n, (u, v) => {
    const x = Math.round((u + 1) / 2 * n - 0.5), y = Math.round((1 - v) / 2 * n - 0.5), z = at(x, y), e = 3;
    const rad = Math.hypot(u, v), wisp = fbm(u * 5 + s, v * 5, s + 20, 4);
    const d = ss(0.0, 1.05, z * 1.12 - (0.5 - wisp) * 1.15) * ss(0.98, 0.3, rad);
    if (fire) { const t = clamp(z * 1.15 - 0.25 + (wisp - 0.5) * 1.1); return [ss(0.12, 0.6, z - (0.5 - wisp) * 0.9) * ss(1, 0.6, rad), ss(0.25, 0.95, t), 0]; }
    let gx = (at(x + e, y) - at(x - e, y)) / (2 * e / n * 2), gy = -(at(x, y + e) - at(x, y - e)) / (2 * e / n * 2);
    gx = -gx * 0.34 + u * 0.75; gy = -gy * 0.34 + v * 0.75; const l = Math.hypot(gx, gy, 1);
    return [d, gx / l * 0.5 + 0.5, gy / l * 0.5 + 0.5];
  });
}
[0, 1, 2, 3].forEach((i) => billow(i * 256, 0, 256, 26, 31 + i * 7, false));
[0, 1].forEach((i) => billow(i * 256, 256, 256, 20, 91 + i * 5, true));
// scorch: charred star with soft ash edge
tile(512, 256, 256, (u, v) => { const r = Math.hypot(u, v), a = Math.atan2(v, u), ray = 0.5 + 0.5 * Math.sin(a * 11 + fbm(a * 3 + 9, 2, 4) * 9), n = fbm(u * 6, v * 6, 55, 5); const e = 0.45 + 0.3 * ray * n + 0.18 * n; return [ss(e + 0.22, e - 0.3, r) * (0.7 + 0.45 * n) * ss(1, 0.8, r), 0.1 + 0.35 * n * ss(0.2, 0.9, r), 0]; });
// spatter: droplets thrown outward (blood, mud)
{ const dots = []; for (let i = 0; i < 46; i++) { const a = rnd() * 6.283, r = Math.pow(rnd(), 0.8) * 0.85; dots.push([Math.cos(a) * r, Math.sin(a) * r, a, 0.03 + rnd() * 0.12 * (1.05 - r)]); }
  tile(768, 256, 256, (u, v) => { let d = 9; for (const [x, y, a, s] of dots) { const dx = u - x, dy = v - y, p = dx * Math.cos(a) + dy * Math.sin(a), q = -dx * Math.sin(a) + dy * Math.cos(a); d = Math.min(d, Math.hypot(p / 2.1, q) - s); } d -= (fbm(u * 5, v * 5, 77, 3) - 0.5) * 0.09; const c = Math.hypot(u, v) - 0.2 - (fbm(u * 4, v * 4, 12, 3) - 0.5) * 0.3; d = Math.min(d, c); return [ss(0.03, -0.03, d), 0.4 + ss(0, -0.1, d) * 0.3, 0]; }); }
// seven-segment clock digits
const SEG = { a: [-1, 1, 1, 1], b: [1, 1, 1, 0], c: [1, 0, 1, -1], d: [-1, -1, 1, -1], e: [-1, 0, -1, -1], f: [-1, 1, -1, 0], g: [-1, 0, 1, 0] };
const DIG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
const segd = (px_, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, p = (px_ - ax) * ux + (py - ay) * uy, q = Math.abs(-(px_ - ax) * uy + (py - ay) * ux), g = 0.075; return Math.max(0, Math.max(q, (Math.abs(p - l / 2) - (l / 2 - g)) + q * 0.9)); };
const glyph = (d) => [Math.max(ss(0.14, 0.095, d), Math.exp(-d * 7) * 0.62), ss(0.11, 0.02, d), 0];
for (let i = 0; i < 10; i++) tile((i % 8) * 128, 512 + (i >> 3) * 128, 128, (u, v) => { u -= v * 0.13; let d = 9; for (const s of DIG[i]) { const [x0, y0, x1, y1] = SEG[s]; d = Math.min(d, segd(u, v, x0 * 0.36, y0 * 0.62, x1 * 0.36, y1 * 0.62)); } return glyph(d); });
tile(256, 640, 128, (u, v) => { u -= v * 0.13; return glyph(Math.max(0, Math.min(Math.hypot(u, v - 0.3), Math.hypot(u, v + 0.3)) - 0.05)); }); // ':'
tile(384, 640, 128, (u, v) => { const r = Math.hypot(u, v); return [Math.pow(clamp(1 - r), 2.2), Math.pow(clamp(1 - r * 1.9), 1.6), 0]; }); // soft glow
tile(512, 640, 128, (u, v) => { // muzzle star
  const r = Math.hypot(u, v), a = Math.atan2(v, u); let k = 0; for (const [n, w, p] of [[2.5, 1, 0.3], [4, 0.6, 1.1], [1.5, 0.5, 2.0]]) k = Math.max(k, w * Math.pow(Math.abs(Math.cos(a * n + p)), 9));
  const reach = 0.24 + 0.72 * k * (0.75 + 0.4 * noise(a * 3 + 9, 1, 3)); return [Math.pow(clamp(1 - r / reach), 1.15) * 1.25, Math.pow(clamp(1 - r / (reach * 0.72)), 1.1) * 1.4, 0]; });
tile(640, 640, 128, (u, v) => { // flame tongue: base at the bottom, tip up
  const t = (v + 1) / 2, w = (0.07 + 0.34 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t), 0.55)), 1.2)) * (0.8 + 0.4 * fbm(u * 3, v * 4, 8, 3)); const d = Math.abs(u + (noise(3, v * 3, 5) - 0.5) * 0.12) / w; return [clamp(1.25 - d * d * 1.25) * ss(1, 0.72, t) * ss(0, 0.05, t), clamp(1.2 - d * d * 3.2) * ss(0.85, 0.2, t), 0]; });
tile(768, 640, 128, (u, v) => { const t = (v + 1) / 2, w = 0.36 * Math.pow(t, 0.7) + 0.05, d = Math.abs(u) / w; return [Math.exp(-d * d * 3) * ss(0, 0.5, t) * ss(1, 0.93, t + Math.abs(u) * 0.15), Math.exp(-d * d * 14) * ss(0.2, 0.9, t) * ss(1, 0.93, t), 0]; }); // tracer / spark streak, head at the top
tile(896, 640, 128, (u, v) => { const r = Math.hypot(u, v), z = Math.sqrt(clamp(1 - (r / 0.62) ** 2)); return [ss(0.66, 0.56, r), u / 0.62 * 0.5 * (z > 0 ? 1 : 0) + 0.5, v / 0.62 * 0.5 + 0.5]; }); // droplet / pellet with a normal
// bullet holes: G = brightness (0 black hole, 0.5 surface, 1 fresh rim)
const hole = (x0, y0, s, core, rim, crack, col) => tile(x0, y0, 128, (u, v) => {
  const a = Math.atan2(v, u), r = Math.hypot(u, v) + (fbm(u * 5 + s, v * 5, s, 3) - 0.5) * 0.22, chip = rim * (0.75 + 0.6 * noise(a * 2.2 + 12, s, s)), c = Math.pow(Math.abs(Math.sin(a * 2.5 + s)), 40) * crack * ss(0.95, 0.2, r);
  const inside = ss(core + 0.05, core - 0.05, r); return [Math.max(ss(chip + 0.14, chip - 0.08, r), c * 0.8), mix(mix(col, 0.25, c), 0.0, inside), 0]; });
hole(0, 768, 3, 0.2, 0.55, 1, 0.8); hole(128, 768, 5, 0.26, 0.42, 0.15, 1); hole(384, 768, 9, 0.3, 0.6, 0, 0.32);
tile(256, 768, 128, (u, v) => { const n = noise(u * 9, 2, 4), l = 0.35 + 0.5 * n, r = Math.hypot(u * 1.5, v), split = ss(0.16, 0.05, Math.abs(u + (noise(1, v * 4, 3) - 0.5) * 0.2)) * ss(l + 0.35, l, Math.abs(v)); return [Math.max(ss(0.5, 0.35, r + (n - 0.5) * 0.25), split), mix(0.85, 0, Math.max(ss(0.24, 0.16, r), split * 0.7)), 0]; });
// clods: a handful of thrown bits
{ const b = []; for (let i = 0; i < 15; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 0.75; b.push([Math.cos(a) * r, Math.sin(a) * r, 0.05 + rnd() * 0.1, rnd() * 3]); }
  tile(0, 896, 128, (u, v) => { let d = 9; for (const [x, y, s, a] of b) { const p = (u - x) * Math.cos(a) + (v - y) * Math.sin(a), q = -(u - x) * Math.sin(a) + (v - y) * Math.cos(a); d = Math.min(d, Math.max(Math.abs(p) * 0.8, Math.abs(q) * 1.3, (Math.abs(p) + Math.abs(q)) * 0.75) - s); } return [ss(0.03, -0.02, d), 0.5 + u * 0.3, 0.72]; }); }
// water sheet: ragged spout, foot at the bottom
tile(128, 896, 128, (u, v) => { const t = (v + 1) / 2, n = fbm(u * 7, v * 2.4, 14, 4), w = mix(0.62, 0.3, t) * (0.7 + 0.6 * n), d = Math.abs(u) / w; return [ss(1.05, 0.5, d + (n - 0.5) * 0.9) * ss(1, 0.55, t + (n - 0.5) * 0.5) * (0.55 + 0.6 * fbm(u * 14, v * 4, 3, 3)), 0.5 + u * 0.4, 0.75]; });
tile(256, 896, 128, (u, v) => { const r = Math.hypot(u, v); return [Math.exp(-(((r - 0.8) / 0.045) ** 2)) + Math.exp(-(((r - 0.8) / 0.14) ** 2)) * 0.28 + Math.pow(clamp(1 - r), 2.5) * 0.3, Math.exp(-(((r - 0.8) / 0.028) ** 2)), 0]; }); // small pop ring
tile(384, 896, 128, (u, v) => { const x = Math.abs(u), y = Math.abs(v), k = Math.exp(-(Math.min(x, y) * 26)) * clamp(1 - Math.max(x, y)) ** 1.5; return [k + Math.pow(clamp(1 - Math.hypot(u, v) * 2.6), 2), k * k + Math.pow(clamp(1 - Math.hypot(u, v) * 4), 2), 0]; }); // glint
// shock ring and water ripple, 256
tile(512, 768, 256, (u, v) => { const r = Math.hypot(u, v), a = Math.atan2(v, u), n = 0.75 + 0.5 * noise(a * 5 + 20, 1, 6); return [Math.exp(-(((r - 0.86) / 0.045) ** 2)) + ss(0.35, 0.86, r) * ss(0.9, 0.84, r) * 0.42 * n, Math.exp(-(((r - 0.87) / 0.018) ** 2)), 0]; });
tile(768, 768, 256, (u, v) => { const r = Math.hypot(u, v), a = Math.atan2(v, u), n = fbm(a * 3 + 20, r * 5, 6, 3); let k = 0; for (const [q, w, s] of [[0.85, 1, 0.05], [0.6, 0.55, 0.045], [0.38, 0.35, 0.04]]) k += Math.exp(-(((r - q) / s) ** 2)) * w; return [k * (0.45 + n), k * 0.6, 0]; });
const out = Buffer.alloc(S * S * 3); for (let i = 0; i < out.length; i++) out[i] = Math.round(clamp(px[i]) * 255);
const info = await sharp(out, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: 92, smartSubsample: true, effort: 6 }).toFile('public/tex/fx-atlas.webp');
await sharp('public/tex/fx-atlas.webp').png().toFile(process.argv[2] ?? 'fx-atlas-preview.png');
console.log('fx-atlas.webp', (info.size / 1024).toFixed(0), 'KB');
