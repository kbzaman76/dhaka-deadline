/** Street surfaces of Dhaka, computed per pixel, tileable. rgb = colour, a = height (0.5 = level) used to blend edges and dust. */
import { clamp, fbm, gnoise, lerp, mixc, relief, rng, ss, worley } from './noise.mjs';

const N = 512;
const tile = (name, quality, f) => { const n = N, H = new Float32Array(n * n), C = new Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = f.at(x / n, y / n, x, y); H[y * n + x] = q[3]; C[y * n + x] = q; } const L = relief(H, n, f.k), out = Buffer.alloc(n * n * 4); for (let i = 0; i < n * n; i++) { const c = C[i], l = lerp(1, L[i], f.lit ?? 0.8); out[i * 4] = clamp(c[0] * l, 0, 255); out[i * 4 + 1] = clamp(c[1] * l, 0, 255); out[i * 4 + 2] = clamp(c[2] * l, 0, 255); out[i * 4 + 3] = clamp(c[4] ?? 0.5) * 255; } return { name, w: n, h: n, ch: 4, data: out, quality }; };

/** Old tarmac, tile 4 m: grey bitumen worn down to pale stone chips, hairline cracks. */
function asphalt() {
  const big = fbm(1, 3, 4), mid = fbm(2, 11, 3), chip = worley(3, 96), chip2 = worley(4, 58), warp = fbm(5, 5, 3), crk = worley(6, 4), crk2 = worley(8, 11), wear = fbm(7, 5, 4);
  return tile('asphalt', 58, { k: 5, lit: 0.75, at(u, v) {
    const b = big(u, v), m = mid(u, v), a = chip(u, v), ca = a[0], ci = a[2], q = chip2(u + 0.013, v), show = ss(0.35, 0.7, wear(u, v));
    const stone = (1 - ss(0.2, 0.42, ca)) * (ci < 0.35 + show * 0.4 ? 1 : 0.25), stone2 = (1 - ss(0.22, 0.36, q[0])) * (q[2] < 0.22 ? 1 : 0);
    let c = mixc([92, 92, 95], [118, 117, 116], b * 0.6 + m * 0.4); c = mixc(c, ci < 0.12 ? [172, 160, 146] : [142, 140, 138], stone * 0.42 * (0.5 + show * 0.5)); c = mixc(c, [168, 163, 156], stone2 * 0.4);
    const w = (warp(u, v) - 0.5) * 0.12, w2 = (warp(v, u) - 0.5) * 0.12, e = crk(u + w, v + w2), d = e[1] - e[0], e2 = crk2(u + w * 1.4, v + w2 * 1.4), d2 = e2[1] - e2[0], on = ss(0.5, 0.62, big(u + 0.4, v + 0.2)), on2 = ss(0.6, 0.72, big(v + 0.1, u + 0.6));
    const cr = Math.max((1 - ss(0.0, 0.016, d)) * on, (1 - ss(0.0, 0.035, d2)) * on2 * 0.8); c = mixc(c, [46, 45, 47], cr * 0.8);
    return [c[0], c[1], c[2], stone * 0.02 + stone2 * 0.02 + m * 0.05 - cr * 0.06, 0.5 + (m - 0.5) * 0.7 + stone * 0.12 - cr * 0.5];
  } });
}
/** Cast concrete of lanes and yards, tile 6 m: 3 m bays, joints, stains, map cracks, exposed aggregate. */
function concrete() {
  const big = fbm(21, 2, 5), mid = fbm(22, 9, 4), fine = fbm(23, 70, 2), warp = fbm(24, 5, 3), crk = worley(25, 5), pit = worley(26, 70), st = fbm(27, 4, 4);
  return tile('concrete', 58, { k: 7, at(u, v) {
    const m = mid(u, v), b = big(u, v), f = fine(u, v), bx = Math.floor(u * 2), by = Math.floor(v * 2), bay = [0.1, -0.35, 0.3, -0.05][bx + by * 2], jx = Math.abs(u * 2 - Math.round(u * 2)) * 3, jy = Math.abs(v * 2 - Math.round(v * 2)) * 3, j = Math.min(jx, jy + (m - 0.5) * 0.03);
    let c = mixc([138, 134, 126], [168, 163, 152], clamp(0.2 + b * 0.5 + m * 0.35 + bay * 0.3)); c = mixc(c, [104, 99, 90], ss(0.55, 0.78, st(u, v)) * 0.55); c = mixc(c, [160, 142, 116], ss(0.52, 0.75, st(v + 0.3, u)) * 0.45);
    const w = (warp(u, v) - 0.5) * 0.14, e = crk(u + w, v - w), cr = (1 - ss(0, 0.014, e[1] - e[0])) * ss(0.46, 0.6, big(v, u)), p = pit(u, v), hole = (1 - ss(0.12, 0.3, p[0])) * (p[2] < 0.14 ? 1 : 0), jo = 1 - ss(0.012, 0.03, j);
    c = mixc(c, [62, 58, 52], Math.max(cr * 0.75, jo * 0.8, hole * 0.45)); c = c.map((q) => q * (0.95 + f * 0.1));
    return [c[0], c[1], c[2], m * 0.07 + f * 0.012 - jo * 0.05 - cr * 0.03 - hole * 0.03, 0.5 + (m - 0.5) * 0.9 - jo * 0.4 - cr * 0.3];
  } });
}
/** Square cement footpath tiles with a raised grid, tile 4.8 m = 16 x 16; some cracked, sunk or missing. */
function paver() {
  const r = rng(31), G = 16, tone = [], state = []; for (let i = 0; i < G * G; i++) { tone.push(r()); const q = r(); state.push(q < 0.035 ? 2 : q < 0.13 ? 1 : 0); }
  const big = fbm(32, 3, 4), mid = fbm(33, 14, 3), fine = fbm(34, 80, 2), crk = worley(35, 40), dirt = fbm(36, 5, 4);
  return tile('paver', 60, { k: 9, at(u, v) {
    const x = u * G, y = v * G, i = Math.floor(x), k = Math.floor(y) * G + i, fx = x - i, fy = y - Math.floor(y), s = state[k], t = tone[k], red = (i + Math.floor(y)) % 8 === 0 || (i - Math.floor(y) + G) % 8 === 0, m = mid(u, v), f = fine(u, v);
    const e = Math.min(fx, 1 - fx, fy, 1 - fy), joint = 1 - ss(0.018, 0.045, e), sub = Math.min(Math.abs(fx * 4 - Math.round(fx * 4)), Math.abs(fy * 4 - Math.round(fy * 4))), groove = 1 - ss(0.05, 0.14, sub);
    let c = red ? mixc([146, 84, 62], [172, 104, 78], t) : mixc([150, 143, 128], [184, 176, 158], t * 0.7 + m * 0.3), h = 0.06 - joint * 0.045 - groove * 0.012 + (t - 0.5) * 0.012;
    c = mixc(c, [112, 104, 90], groove * 0.32);
    if (s === 1) { const q = crk(u, v), cr = 1 - ss(0, 0.07, q[1] - q[0]); c = mixc(c, [70, 64, 56], cr * 0.8); h -= cr * 0.02 + 0.008; }
    if (s === 2) { c = mixc([128, 104, 76], [152, 128, 96], m); h = 0.005 + m * 0.02; }
    const du = ss(0.42, 0.75, dirt(u, v)); c = mixc(c, [138, 120, 94], du * 0.45); c = mixc(c, [74, 66, 54], joint * (s === 2 ? 0.3 : 0.8)); c = c.map((q) => q * (0.94 + f * 0.12) * (0.92 + big(u, v) * 0.16));
    return [c[0], c[1], c[2], h + m * 0.006, s === 2 ? 0.12 : 0.75 - joint * 0.55 - groove * 0.12 + (m - 0.5) * 0.2];
  } });
}
/** Interlocking zigzag blocks in terracotta and dull yellow, tile 3.2 m: 32 courses. */
function unipave() {
  const r = rng(41), U = 16, Vn = 32, tone = [], gone = []; for (let i = 0; i < U * Vn; i++) { tone.push(r()); gone.push(r() < 0.012); }
  const big = fbm(42, 3, 4), mid = fbm(43, 12, 3), fine = fbm(44, 80, 2), dirt = fbm(45, 4, 4);
  return tile('unipave', 58, { k: 9, at(u, v) {
    const y0 = v * Vn + Math.abs(((u * U * 2) % 1) - 0.5) * 0.7 - 0.175, row = Math.floor(y0), fy = y0 - row, x = u * U + ((row + Vn) % 2) * 0.5 + (fy - 0.5) * 0.12, i = ((Math.floor(x) % U) + U) % U, fx = x - Math.floor(x), k = (((row % Vn) + Vn) % Vn) * U + i, t = tone[k], m = mid(u, v), f = fine(u, v);
    const e = Math.min(Math.min(fx, 1 - fx) * 2, Math.min(fy, 1 - fy)), joint = 1 - ss(0.03, 0.09, e), band = ((row % Vn) + Vn) % Vn % 16 < 3;
    let c = band ? mixc([168, 146, 96], [188, 166, 112], t) : mixc([132, 72, 54], [166, 98, 74], t * 0.75 + m * 0.25), h = 0.045 - joint * 0.04 + (t - 0.5) * 0.008;
    if (gone[k]) { c = [118, 98, 74]; h = 0.004; }
    c = mixc(c, [136, 116, 92], ss(0.4, 0.75, dirt(u, v)) * 0.5); c = mixc(c, [68, 54, 44], joint * 0.72); c = c.map((q) => q * (0.94 + f * 0.12) * (0.92 + big(u, v) * 0.16));
    return [c[0], c[1], c[2], h + m * 0.005, gone[k] ? 0.12 : 0.72 - joint * 0.5 + (m - 0.5) * 0.2];
  } });
}
/** Bricks laid flat in herringbone (the park walks and drives), tile 4 m = 32 half-bricks. */
function brick() {
  const B = 32, id = new Int32Array(B * B).fill(-1), ori = new Uint8Array(B * B), first = new Uint8Array(B * B); let n = 0;
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const q = (((x - y) % 4) + 4) % 4, k = y * B + x; if (q === 0) { const b = y * B + ((x + 1) % B); id[k] = id[b] = n++; ori[k] = ori[b] = 0; first[k] = 1; } else if (q === 2) { const b = ((y + B - 1) % B) * B + x; id[k] = id[b] = n++; ori[k] = ori[b] = 1; first[b] = 1; } }
  const r = rng(51), tone = Array.from({ length: n }, () => r()), hi = Array.from({ length: n }, () => r()), big = fbm(52, 3, 4), mid = fbm(53, 12, 3), fine = fbm(54, 90, 2), moss = fbm(55, 4, 4);
  return tile('brick', 58, { k: 9, at(u, v) {
    const x = u * B, y = v * B, i = Math.floor(x), j = Math.floor(y), k = j * B + i, t = tone[id[k]], fx = x - i, fy = y - j, m = mid(u, v), f = fine(u, v);
    let l, w; if (ori[k] === 0) { l = first[k] ? fx : 1 - fx; w = Math.min(fy, 1 - fy); } else { l = first[k] ? fy : 1 - fy; w = Math.min(fx, 1 - fx); }
    const joint = 1 - ss(0.03, 0.11, Math.min(l, w) + (m - 0.5) * 0.04);
    let c = mixc([124, 66, 48], [172, 104, 76], t * 0.8 + m * 0.2); if (t > 0.9) c = mixc(c, [96, 62, 58], 0.6); c = mixc(c, [134, 118, 92], ss(0.45, 0.8, moss(u, v)) * 0.55); c = mixc(c, [92, 88, 56], ss(0.55, 0.8, moss(v, u)) * 0.4); c = mixc(c, [86, 72, 56], joint * 0.75); c = c.map((q) => q * (0.93 + f * 0.14) * (0.92 + big(u, v) * 0.16));
    return [c[0], c[1], c[2], 0.05 - joint * 0.045 + (hi[id[k]] - 0.5) * 0.02 + m * 0.01, 0.7 - joint * 0.5 + (m - 0.5) * 0.25];
  } });
}
/** Wear of the carriageway over 24 m, three grey maps: patches and trenches, sealed cracks, stains and dust. */
function wear() {
  const n = 512, P = new Float32Array(n * n).fill(0.5), S = new Float32Array(n * n), r = rng(61), rough = fbm(62, 20, 3), st = fbm(63, 5, 5), st2 = fbm(64, 11, 4), W = worley(65, 5), warp = fbm(66, 6, 3);
  const rect = (cx, cy, hx, hy, a, v) => { const c = Math.cos(a), s = Math.sin(a), R = Math.ceil(Math.hypot(hx, hy)) + 2; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const px = Math.abs(x * c + y * s) - hx, py = Math.abs(-x * s + y * c) - hy, X = (((cx + x) | 0) + n * 4) % n, Y = (((cy + y) | 0) + n * 4) % n, d = Math.max(px, py) + (rough(X / n, Y / n) - 0.5) * 5; if (d < 0) { P[Y * n + X] = v; if (d > -1.8) S[Y * n + X] = Math.max(S[Y * n + X], 0.55); } } };
  for (let i = 0; i < 15; i++) rect(r() * n, r() * n, 12 + r() * 40, 9 + r() * 26, (r() < 0.8 ? 0 : 1.57) + (r() - 0.5) * 0.12, r() < 0.62 ? 0.14 + r() * 0.2 : 0.72 + r() * 0.2);
  for (let i = 0; i < 4; i++) rect(r() * n, r() * n, 60 + r() * 150, 7 + r() * 5, r() < 0.5 ? 0.02 : 1.55, 0.2 + r() * 0.12); // cable trenches
  const out = Buffer.alloc(n * n * 3 * 3), put = (c, i, v) => out.fill(clamp(v) * 255, (c * n * n + i) * 3, (c * n * n + i) * 3 + 3);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, u = x / n, v = y / n, w = (warp(u, v) - 0.5) * 0.12, e = W(u + w, v - w); put(0, i, P[i]); put(1, i, Math.max(S[i], (1 - ss(0.008, 0.028, e[1] - e[0])) * ss(0.44, 0.56, st(v, u)))); put(2, i, 0.5 + (st(u, v) - 0.5) * 1.5 + (st2(u, v) - 0.5) * 0.5); }
  return { name: 'wear', w: n, h: n * 3, ch: 3, data: out, quality: 72 };
}
export const cityGround = () => [asphalt(), concrete(), paver(), unipave(), brick(), wear()];
