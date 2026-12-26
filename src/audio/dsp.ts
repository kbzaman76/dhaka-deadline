/** Small offline synthesis toolkit. Pure Float32Array maths, no WebAudio, so it runs in a worker. */
export const TAU = Math.PI * 2;
export type Buf = Float32Array<ArrayBuffer>;
export const make = (sec: number, sr: number): Buf => new Float32Array(Math.ceil(sec * sr));
export const dbGain = (d: number) => Math.pow(10, d / 20);

/** xorshift noise source: fast, seedable, white. */
export class Rnd {
  s: number;
  constructor(seed: number) {
    this.s = (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ (seed << 7)) | 0 || 1;
    for (let i = 0; i < 12; i++) this.n();
  }
  n(): number { let x = this.s; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.s = x; return x * 4.656612873077393e-10; }
  u(): number { return this.n() * 0.5 + 0.5; }
  r(a: number, b: number): number { return a + (b - a) * this.u(); }
  /** v with a relative wobble of k. */
  j(v: number, k: number): number { return v * (1 + k * this.n()); }
}

/** Topology-preserving state-variable filter; safe to sweep. */
export class Svf {
  a1 = 0; a2 = 0; a3 = 0; k = 1; s1 = 0; s2 = 0; lp = 0; bp = 0; hp = 0;
  constructor(private sr: number, fc = 1000, q = 0.707) { this.set(fc, q); }
  set(fc: number, q: number) {
    const g = Math.tan(Math.PI * Math.min(Math.max(fc, 5) / this.sr, 0.49));
    this.k = 1 / q; this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  }
  run(x: number) {
    const v3 = x - this.s2, v1 = this.a1 * this.s1 + this.a2 * v3, v2 = this.s2 + this.a2 * this.s1 + this.a3 * v3;
    this.s1 = 2 * v1 - this.s1; this.s2 = 2 * v2 - this.s2;
    this.lp = v2; this.bp = v1 * this.k; this.hp = x - this.bp - v2;
  }
}

export type EqType = 'lp' | 'hp' | 'peak' | 'ls' | 'hs' | 'bp';
/** RBJ biquad over the whole buffer, in place. */
export function eq(b: Float32Array, sr: number, type: EqType, f: number, q = 0.707, db = 0): void {
  const w = TAU * Math.min(f, sr * 0.49) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = Math.pow(10, db / 40), sq = 2 * Math.sqrt(A) * al;
  let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
  if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = (1 + c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  else if (type === 'ls') { b0 = A * (A + 1 - (A - 1) * c + sq); b1 = 2 * A * (A - 1 - (A + 1) * c); b2 = A * (A + 1 - (A - 1) * c - sq); a0 = A + 1 + (A - 1) * c + sq; a1 = -2 * (A - 1 + (A + 1) * c); a2 = A + 1 + (A - 1) * c - sq; }
  else { b0 = A * (A + 1 + (A - 1) * c + sq); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - sq); a0 = A + 1 - (A - 1) * c + sq; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - sq; }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  let z1 = 0, z2 = 0;
  for (let i = 0; i < b.length; i++) { const x = b[i], y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; b[i] = y; }
}

export interface Burst {
  t?: number; // start, s
  a?: number; // attack, s
  d: number; // decay time constant, s
  d2?: number; mix2?: number; // slower second decay and its share
  type?: 'lp' | 'bp' | 'hp';
  f0: number; f1?: number; tf?: number; // cutoff glides f0 -> f1 with time constant tf
  q?: number;
  amp: number; // RMS level at the top of the envelope
  grain?: number; // 0..1: how much the noise breaks into random crackles
  grainRate?: number; // crackles per second
}
/** Filtered noise with an envelope. */
export function burst(out: Float32Array, sr: number, rnd: Rnd, o: Burst): void {
  const i0 = Math.round((o.t ?? 0) * sr), a = Math.max(1, (o.a ?? 0.0001) * sr), q = o.q ?? 0.707, type = o.type ?? 'lp';
  const f1 = o.f1 ?? o.f0, tf = (o.tf ?? 0.02) * sr, ny = sr / 2, fc0 = Math.min(o.f0, ny * 0.95);
  const bw = type === 'bp' ? Math.min(ny, fc0 / q * 1.57) : type === 'lp' ? Math.min(ny, fc0 * 1.1) : Math.max(ny * 0.05, ny - fc0);
  const norm = o.amp / Math.sqrt(bw / ny / 3);
  const f = new Svf(sr, o.f0, q), mix2 = o.mix2 ?? 0, k1 = Math.exp(-1 / (o.d * sr)), k2 = Math.exp(-1 / ((o.d2 ?? o.d) * sr));
  let e1 = 1 - mix2, e2 = mix2, gr = 0;
  const g = o.grain ?? 0, gp = (o.grainRate ?? 900) / sr, gk = Math.exp(-1 / (0.0016 * sr));
  for (let i = i0, n = 0; i < out.length; i++, n++) {
    if ((n & 15) === 0) { f.set(f1 + (o.f0 - f1) * Math.exp(-n / tf), q); if (n > a && e1 + e2 < 1e-4) break; }
    let env: number;
    if (n < a) env = n / a; else { e1 *= k1; e2 *= k2; env = e1 + e2; }
    let x = rnd.n();
    if (g > 0) { gr *= gk; if (rnd.u() < gp) gr = rnd.r(0.5, 2.2); x *= 1 - g + g * gr; }
    f.run(x);
    if (i >= 0) out[i] += (type === 'lp' ? f.lp : type === 'bp' ? f.bp : f.hp) * env * norm;
  }
}

/** Friedlander pressure pulse: the real shape of a muzzle blast. */
export function blast(out: Float32Array, sr: number, t: number, tau: number, amp: number, b = 1.4): void {
  const i0 = Math.round(t * sr), n = Math.min(out.length - i0, Math.ceil(tau * 9 * sr));
  for (let i = 0; i < n; i++) { const x = i / sr / tau; out[i0 + i] += amp * (1 - x) * Math.exp(-b * x); }
}

/** Sine glide f0 -> f1 with exponential amplitude decay. */
export function sweep(out: Float32Array, sr: number, o: { t?: number; f0: number; f1: number; tf: number; d: number; a?: number; amp: number; h2?: number; len?: number }): void {
  const i0 = Math.round((o.t ?? 0) * sr), a = Math.max(1, (o.a ?? 0.001) * sr);
  const kf = Math.exp(-1 / (o.tf * sr)), kd = Math.exp(-1 / (o.d * sr)), end = o.len ? Math.min(out.length, i0 + o.len * sr) : out.length;
  let ph = 0, df = o.f0 - o.f1, e = o.amp;
  const h2 = o.h2 ?? 0;
  for (let i = i0, n = 0; i < end; i++, n++) {
    ph += TAU * (o.f1 + df) / sr; df *= kf;
    if (n >= a) { e *= kd; if (e < 1e-5) break; }
    const s = Math.sin(ph);
    out[i] += (h2 ? s + h2 * Math.sin(2 * ph) : s) * (n < a ? o.amp * n / a : e);
  }
}

/** [frequency, amplitude, decay time constant] */
export type Mode = [number, number, number];
/** Struck resonances: a bank of decaying sines started at zero phase. */
export function modes(out: Float32Array, sr: number, t: number, list: readonly Mode[], amp = 1, scale = 1, soft = 0): void {
  const i0 = Math.round(t * sr);
  for (const [f, a, d] of list) {
    const w = TAU * f * scale / sr;
    if (w > 3) continue;
    const r = Math.exp(-1 / (d * sr)), c = 2 * r * Math.cos(w), r2 = r * r, n = Math.min(out.length - i0, Math.ceil(d * 9.5 * sr));
    let y1 = 0, y2 = -a * amp * Math.sin(w) / r;
    // The recursion yields sin(w n) r^n; y2 is the value one sample before zero.
    const at = soft * sr;
    for (let i = 0; i < n; i++) { const y = c * y1 - r2 * y2; y2 = y1; y1 = y; out[i0 + i] += i < at ? y * (i / at) : y; }
  }
}

export function saturate(b: Float32Array, drive: number, asym = 0): void {
  const o = Math.tanh(asym), n = 1 / Math.tanh(drive);
  for (let i = 0; i < b.length; i++) b[i] = (Math.tanh(b[i] * drive + asym) - o) * n;
}
export function peak(b: Float32Array): number { let p = 0; for (let i = 0; i < b.length; i++) { const a = Math.abs(b[i]); if (a > p) p = a; } return p; }
export function normalize(b: Float32Array, to = 0.95): void { const p = peak(b); if (p > 0) { const g = to / p; for (let i = 0; i < b.length; i++) b[i] *= g; } }
export function fade(b: Float32Array, sr: number, inS: number, outS: number): void {
  const a = Math.round(inS * sr), z = Math.min(b.length, Math.round(outS * sr));
  for (let i = 0; i < a; i++) b[i] *= i / a;
  for (let i = 0; i < z; i++) { const k = i / z; b[b.length - 1 - i] *= k * k * (3 - 2 * k); }
}
export function add(out: Float32Array, src: Float32Array, at: number, g: number): void {
  const n = Math.min(src.length, out.length - at);
  for (let i = Math.max(0, -at); i < n; i++) out[at + i] += src[i] * g;
}
export function reverse(b: Float32Array): void { b.reverse(); }

/** Schroeder all-pass: smears a click into a small cloud without colouring it. */
export function diffuse(b: Float32Array, sr: number, ms: number, g: number): void {
  const n = Math.max(1, Math.round(ms * sr / 1000)), d = new Float32Array(n);
  for (let i = 0, p = 0; i < b.length; i++) { const z = d[p], x = b[i] - g * z; d[p] = x; b[i] = z + g * x; if (++p === n) p = 0; }
}

/** Dry sound plus a small dark cloud behind it; the attack stays untouched. */
export function room(b: Buf, sr: number, wet: number, ms: number, fc = 2800): void {
  const w = dull(b, sr, fc); diffuse(w, sr, ms, 0.6); diffuse(w, sr, ms * 1.73, 0.55); diffuse(w, sr, ms * 2.91, 0.5); add(b, w, Math.round(ms * 0.0006 * sr), wet);
}

/** Copy of src seen through n one-pole low-passes: a reflection off something soft or far. */
export function dull(src: Float32Array, sr: number, fc: number, poles = 1): Buf {
  const k = 1 - Math.exp(-TAU * fc / sr), out = new Float32Array(src);
  for (let p = 0; p < poles; p++) { let y = 0; for (let i = 0; i < out.length; i++) { y += k * (out[i] - y); out[i] = y; } }
  return out;
}

export interface Roll { t: number; decay: number; f0: number; f1: number; tf: number; amp: number; lumps: number; floor: number; q?: number; hp?: number }
/** Outdoor tail: low-passed noise whose level lumps up and down like echoes coming back from many distances. */
export function roll(out: Float32Array, sr: number, rnd: Rnd, o: Roll): void {
  const i0 = Math.round(o.t * sr), n = out.length - i0; if (n <= 0) return;
  const env = new Float32Array((n >> 5) + 2), es = sr / 32, len = n / sr;
  for (let i = 0; i < env.length; i++) env[i] = o.floor;
  for (let k = 0; k < o.lumps; k++) {
    const u = Math.pow((k + rnd.u()) / o.lumps, 1.35), t0 = u * len * 0.8, w = 0.018 + 0.16 * u * rnd.r(0.6, 1.4), a = rnd.r(0.35, 1);
    for (let i = Math.floor(t0 * es); i < env.length; i++) { const x = (i / es - t0) / w; if (x > 7) break; env[i] += a * x * Math.exp(1 - x); }
  }
  const f = new Svf(sr, o.f0, o.q ?? 0.6), h = new Svf(sr, o.hp ?? 45, 0.7), norm = o.amp / Math.sqrt(Math.min(1, o.f0 * 1.1 / (sr / 2)) / 3);
  for (let i = 0; i < n; i++) {
    if ((i & 31) === 0) f.set(o.f1 + (o.f0 - o.f1) * Math.exp(-i / sr / o.tf), o.q ?? 0.6);
    f.run(rnd.n()); h.run(f.lp);
    const p = i / 32, j = p | 0, e = env[j] + (env[j + 1] - env[j]) * (p - j);
    out[i0 + i] += h.hp * norm * e * Math.exp(-i / sr / o.decay) * Math.min(1, i / (0.008 * sr));
  }
}

/** Equal-power overlap of the end onto the start, giving a seamless loop that is `x` seconds shorter. */
export function loopify(b: Buf, sr: number, x: number): Buf {
  const n = Math.round(x * sr), len = b.length - n, out = b.slice(0, len);
  for (let i = 0; i < n; i++) { const k = i / n * Math.PI / 2; out[i] = b[i] * Math.sin(k) + b[len + i] * Math.cos(k); }
  return out;
}

/** Cubic resample with a rate curve, for pitch bends and vari-speed. rate(t) = source seconds per output second. */
export function warp(src: Float32Array, sr: number, sec: number, rate: (t: number) => number): Buf {
  const out = make(sec, sr); let p = 0;
  for (let i = 0; i < out.length; i++) {
    const j = p | 0; if (j + 2 >= src.length || p < 0) break;
    const f = p - j, a = src[j ? j - 1 : 0], b = src[j], c = src[j + 1], d = src[j + 2];
    out[i] = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
    p += rate(i / sr);
  }
  return out;
}

/** Karplus-Strong string. pluck: 0 bridge .. 0.5 middle; damp: brightness loss per period. */
export function string(sr: number, sec: number, f: number, rnd: Rnd, o: { pluck: number; damp: number; sustain: number; bright: number; buzz?: number }): Buf {
  const s = o.damp * 0.5, T = sr / f - s, N = Math.floor(T - 0.2), frac = T - N, ap = (1 - frac) / (1 + frac), out = make(sec, sr);
  const d = new Float32Array(N), k = 1 - Math.exp(-TAU * o.bright / sr); let y = 0;
  for (let i = 0; i < N; i++) { y += k * (rnd.n() - y); d[i] = y; }
  const e = d.slice(), P = Math.max(1, Math.round(o.pluck * N)); let mean = 0;
  for (let i = 0; i < N; i++) { d[i] = e[i] - e[(i + N - P) % N]; mean += d[i] / N; }
  for (let i = 0; i < N; i++) d[i] -= mean;
  const g = Math.pow(0.001, 1 / (f * o.sustain)), bz = o.buzz ?? 0; let last = 0, ax = 0, ay = 0;
  for (let i = 0, p = 0; i < out.length; i++) {
    const x = d[p]; out[i] = x;
    let v = g * ((1 - s) * x + s * last); last = x;
    if (bz && v > 0) v -= bz * v * v; // the string rattling against its bridge
    const z = ap * v + ax - ap * ay; ax = v; ay = z; d[p] = z;
    if (++p === N) p = 0;
  }
  return out;
}

// ---- loudness, shared by the mixer trims and the checker ----
/** Loudest 100 ms of the buffer in LUFS (ITU K-weighting, no gate). */
export function loudness(src: Float32Array, sr: number, win = 0.1, pre?: number): number {
  const b = new Float32Array(src);
  if (pre) eq(b, sr, 'hp', pre, 0.707);
  eq(b, sr, 'hs', 1682, 0.71, 4); eq(b, sr, 'hp', 38, 0.5);
  const n = Math.round(win * sr); let s = 0, m = 0;
  for (let i = 0; i < b.length; i++) { s += b[i] * b[i]; if (i >= n) s -= b[i - n] * b[i - n]; if (s > m) m = s; }
  return -0.691 + 10 * Math.log10(m / n + 1e-12);
}
