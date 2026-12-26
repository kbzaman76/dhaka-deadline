/** Periodic noise for tileable textures (same functions as tools/nature/ground.mjs, which keeps them private). */
export { rng, SUN_UV } from '../nature/ground.mjs';
import { rng, SUN_UV } from '../nature/ground.mjs';
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function lattice(seed, p) { const r = rng(seed), g = new Float32Array(p * p * 2); for (let i = 0; i < p * p; i++) { const a = r() * 6.2832; g[i * 2] = Math.cos(a); g[i * 2 + 1] = Math.sin(a); } return g; }
/** Gradient noise with p cells per side of the unit square, about -0.7..0.7. */
export function gnoise(seed, p) {
  const g = lattice(seed, p);
  return (u, v) => {
    const x = (u - Math.floor(u)) * p, y = (v - Math.floor(v)) * p, xi = Math.floor(x) % p, yi = Math.floor(y) % p, fx = x - Math.floor(x), fy = y - Math.floor(y), X = (xi + 1) % p, Y = (yi + 1) % p;
    const a = fx * fx * fx * (fx * (fx * 6 - 15) + 10), b = fy * fy * fy * (fy * (fy * 6 - 15) + 10), d = (i, j, dx, dy) => { const k = (j * p + i) * 2; return g[k] * dx + g[k + 1] * dy; };
    return lerp(lerp(d(xi, yi, fx, fy), d(X, yi, fx - 1, fy), a), lerp(d(xi, Y, fx, fy - 1), d(X, Y, fx - 1, fy - 1), a), b);
  };
}
/** Periodic fbm, roughly 0..1. */
export function fbm(seed, p, oct) {
  const n = []; for (let i = 0; i < oct; i++) n.push(gnoise(seed + i * 31, p * 2 ** i));
  return (u, v) => { let s = 0, a = 0.5; for (const f of n) { s += f(u, v) * a; a *= 0.5; } return clamp(0.5 + s * 1.05); };
}
/** Periodic Worley: [F1, F2, cell id 0..1]. */
export function worley(seed, p) {
  const r = rng(seed), pts = new Float32Array(p * p * 3); for (let i = 0; i < pts.length; i++) pts[i] = r();
  const out = [0, 0, 0];
  return (u, v) => {
    const x = (u - Math.floor(u)) * p, y = (v - Math.floor(v)) * p, xi = Math.floor(x), yi = Math.floor(y); let f1 = 9, f2 = 9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = xi + i, cy = yi + j, k = ((((cy % p) + p) % p) * p + (((cx % p) + p) % p)) * 3, d = Math.hypot(cx + pts[k] - x, cy + pts[k + 1] - y); if (d < f1) { f2 = f1; f1 = d; id = pts[k + 2]; } else if (d < f2) f2 = d; }
    out[0] = f1; out[1] = f2; out[2] = id; return out;
  };
}
/** Relief shading of a periodic height field by the game's fixed sun azimuth: about 1 on flat ground. */
export function relief(h, n, k) {
  const out = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]; out[y * n + x] = clamp(1 - (dx * SUN_UV[0] + dy * SUN_UV[1]) * k, 0.4, 1.65); }
  return out;
}
