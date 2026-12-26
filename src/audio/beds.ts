/** Seamless loops, far birds and the instruments the score plays. */
import { TAU, add, burst, dull, eq, fade, loopify, make, modes, normalize, room, saturate, string, sweep, Svf, Rnd, type Buf } from './dsp';
import { tick } from './timefx';

/** Slow wander in 0..1 that repeats exactly every L seconds. */
export const drift = (r: Rnd, L: number, lo: number, hi: number) => {
  const p = Array.from({ length: 5 }, (_, i) => [Math.round(lo + (hi - lo) * i / 4), r.r(0, TAU), r.r(0.5, 1)] as const);
  const s = p.reduce((a, x) => a + x[2], 0);
  return (t: number) => { let v = 0; for (const [n, ph, a] of p) v += a * Math.sin(TAU * n * t / L + ph); return 0.5 + 0.5 * v / s * 1.5; };
};
/** Noise through a filter whose cutoff and level follow curves. */
export function flow(sr: number, sec: number, r: Rnd, type: 'lp' | 'bp', fc: (t: number) => number, q: number, g: (t: number) => number): Buf {
  const o = make(sec, sr), f = new Svf(sr); let a = 0, da = 0;
  for (let i = 0; i < o.length; i++) {
    if ((i & 63) === 0) { const t = i / sr; f.set(fc(t), q); const n = g(t + 64 / sr); if (i === 0) a = g(0); da = (n - a) / 64; }
    a += da; f.run(r.n()); o[i] = (type === 'lp' ? f.lp : f.bp) * a;
  }
  return o;
}
/** Sum of sines, every one snapped to whole cycles so the buffer loops exactly. */
export function hum(o: Buf, sr: number, L: number, list: [f: number, a: number, trem?: number, depth?: number][], r: Rnd): void {
  for (const [f, a, tr = 0, dep = 0] of list) {
    const w = TAU * Math.round(f * L) / L / sr, wt = TAU * Math.round(tr * L) / L / sr, p0 = r.r(0, TAU), p1 = r.r(0, TAU);
    let c = Math.cos(p0), s = Math.sin(p0), g = 1, dg = 0; const cw = Math.cos(w), sw = Math.sin(w); // rotating phasor, re-aimed every 128 samples
    for (let i = 0; i < o.length; i++) {
      if ((i & 127) === 0) { c = Math.cos(w * i + p0); s = Math.sin(w * i + p0); const m = (k: number) => 1 - dep * (0.5 + 0.5 * Math.sin(wt * k + p1)); g = m(i); dg = (m(i + 128) - g) / 128; }
      o[i] += a * s * g; g += dg; const t = c * cw - s * sw; s = s * cw + c * sw; c = t;
    }
  }
}

export function ambWind(sr: number): Buf {
  const r = new Rnd(101), L = 11, x = 2, g = drift(r, L, 1, 6), h = drift(r, L, 1, 5);
  const o = flow(sr, L + x, r, 'lp', (t) => 260 + 420 * g(t), 0.6, (t) => 0.35 + 0.65 * g(t));
  add(o, flow(sr, L + x, r, 'bp', (t) => 2300 + 900 * h(t), 0.6, (t) => 0.02 + 0.09 * h(t) * h(t)), 0, 1); // leaves
  eq(o, sr, 'hp', 70); const l = loopify(o, sr, x); normalize(l, 0.8); return l;
}
export function ambWater(sr: number): Buf {
  const r = new Rnd(103), L = 9, x = 1.5, o = make(L + x, sr);
  add(o, flow(sr, L + x, r, 'lp', (t) => 620 + 160 * Math.sin(t * 1.9), 0.6, (t) => 0.13 + 0.05 * Math.sin(t * 2.7 + 1)), 0, 1);
  for (let t = 0.05; t < L + x - 0.6; t += r.r(0.28, 0.95)) {
    const a = r.r(0.2, 0.7);
    burst(o, sr, r, { t, a: r.r(0.16, 0.4), d: r.r(0.16, 0.36), type: 'bp', f0: r.r(420, 640), f1: r.r(700, 1100), tf: 0.3, q: 0.6, amp: a * 0.3, grain: 0.2, grainRate: 900 });
    for (let k = 0; k < 4; k++) { const f = r.r(380, 900); sweep(o, sr, { t: t + r.r(0.1, 0.55), f0: f, f1: f * 1.7, tf: 0.05, d: 0.016, a: 0.003, amp: a * r.r(0.02, 0.09) }); }
  }
  eq(o, sr, 'hp', 120); const l = loopify(o, sr, x); normalize(l, 0.8); return l;
}
export function ambCrickets(sr: number): Buf {
  const r = new Rnd(107), L = 7.2, o = make(L, sr);
  // each insect: chirps of a few pulses at its own pitch, rate and distance; everything wraps around
  for (const [f, every, n, a, pr] of [[4260, 0.6, 3, 0.4, 34], [4620, 0.72, 4, 0.22, 38], [3880, 0.9, 3, 0.16, 30], [5150, 0.4, 2, 0.08, 45]] as const) {
    const ph = r.r(0, every), m = Math.round(L / every);
    for (let c = 0; c < m; c++) {
      if (r.u() < 0.14) continue;
      for (let k = 0; k < n; k++) {
        const i0 = Math.round((ph + c * L / m + k / pr + r.r(0, 0.002)) * sr), len = Math.round(0.017 * sr), w = TAU * f * r.r(0.997, 1.003) / sr, g = a * (0.7 + 0.3 * k / n);
        for (let i = 0; i < len; i++) { const e = Math.sin(Math.PI * i / len); o[(i0 + i) % o.length] += g * e * e * Math.sin(w * i); }
      }
    }
  }
  normalize(o, 0.6); return o;
}
/** 0, 1: a doel (magpie-robin) phrase far off. 2: a kubo (coucal), low falling hoots. */
export function bird(v: number, sr: number): Buf {
  const r = new Rnd(111 + v), o = make(v === 2 ? 2.6 : 1.9, sr);
  if (v === 2) { let t = 0.05; for (let i = 0; i < 8; i++) { sweep(o, sr, { t, a: 0.03, f0: 415 - i * 9, f1: 372 - i * 9, tf: 0.08, d: 0.05, amp: 0.5 * (1 - i * 0.06), h2: 0.06 }); t += 0.24 - i * 0.008; } }
  else {
    const N = v ? [[0.02, 2900, 3500, 0.1], [0.19, 3300, 2500, 0.13], [0.4, 2450, 2700, 0.16], [0.66, 3700, 3100, 0.09], [0.8, 3700, 3000, 0.09], [0.96, 2600, 2150, 0.2]]
      : [[0.02, 2300, 2750, 0.16], [0.26, 3150, 2950, 0.1], [0.42, 2500, 3300, 0.13], [0.66, 2900, 2050, 0.24]];
    for (const [t, a, b, d] of N) {
      const i0 = Math.round(t * sr), n = Math.round(d * sr); let ph = 0;
      for (let i = 0; i < n; i++) { const u = i / n, e = Math.sin(Math.PI * Math.pow(u, 0.7)); ph += TAU * (a + (b - a) * u + 90 * Math.sin(TAU * 24 * i / sr)) / sr; o[i0 + i] += 0.5 * e * (Math.sin(ph) + 0.05 * Math.sin(2 * ph)); }
    }
  }
  const d = dull(o, sr, 3600); room(d, sr, 0.55, 37, 2600); fade(d, sr, 0.001, 0.5); normalize(d, 0.7); return d;
}
export function windRush(sr: number): Buf {
  const r = new Rnd(121), L = 6, x = 1, g = drift(r, L, 2, 11), f = drift(r, L, 8, 21);
  const o = flow(sr, L + x, r, 'bp', (t) => 380 + 260 * g(t), 0.55, (t) => 0.6 + 0.4 * g(t));
  add(o, flow(sr, L + x, r, 'bp', (t) => 1500 + 900 * g(t), 0.7, (t) => 0.28 * (0.5 + 0.5 * f(t))), 0, 1);
  add(o, flow(sr, L + x, r, 'lp', () => 150, 0.7, (t) => 0.8 * f(t)), 0, 1); // canopy buffeting
  eq(o, sr, 'hp', 45); const l = loopify(o, sr, x); normalize(l, 0.85); return l;
}
/** Old four-engined turboprop: blade-pass buzz, engines a hair apart so they beat. */
export function plane(sr: number): Buf {
  const r = new Rnd(131), L = 6, x = 1, o = make(L, sr);
  for (const [f, a] of [[68, 1], [68.67, 0.9], [67.5, 0.8], [69.17, 0.7]]) hum(o, sr, L, Array.from({ length: 11 }, (_, k) => [f * (k + 1), a * 0.2 * Math.pow(k + 1, -0.85) * (k % 4 === 3 ? 1.5 : 1), 0.33 * (1 + k % 3), 0.35] as [number, number, number, number]), r);
  const g = drift(r, L, 1, 7), n = flow(sr, L + x, r, 'bp', (t) => 420 + 200 * g(t), 0.5, (t) => 0.35 + 0.25 * g(t));
  add(o, loopify(n, sr, x), 0, 1); hum(o, sr, L, [[2140, 0.012, 0.5, 0.6], [2215, 0.01, 0.33, 0.6]], r); // turbine whine
  eq(o, sr, 'hp', 50); normalize(o, 0.85); return o;
}
/** Huge slow clockwork under the ground: beating low hum with wheels turning inside it. */
export function rift(sr: number): Buf {
  const r = new Rnd(141), L = 8, o = make(L, sr);
  hum(o, sr, L, [[55, 0.36, 0.25, 0.4], [55.5, 0.28], [82.5, 0.3, 0.5, 0.6], [110, 0.32, 0.25, 0.5], [110.75, 0.24], [165, 0.2, 0.5, 0.7], [220.5, 0.14, 1, 0.7], [277, 0.15, 0.5, 0.8], [331, 0.17, 0.25, 0.9], [441, 0.12, 1, 0.8], [554, 0.08, 0.5, 0.9], [662, 0.07, 0.25, 0.9]], r);
  const gears = make(L + 1, sr);
  for (let i = 0; i < 16; i++) { // main wheel, two beats a second, alternating
    const t = i * 0.5 + 0.01; modes(gears, sr, t, [[146, 0.8, 0.09], [233, 0.7, 0.07], [391, 0.5, 0.05], [702, 0.3, 0.03], [1240, 0.18, 0.018]], i & 1 ? 0.5 : 0.7, i & 1 ? 0.84 : 1); tick(gears, sr, r, t, i & 1 ? 0.5 : 0.62, 0.34, 1.8);
  }
  for (let i = 0; i < 64; i++) modes(gears, sr, 0.06 + i * 0.125, [[1900, 0.6, 0.006], [3100, 0.4, 0.004]], 0.09 * r.r(0.6, 1), i & 1 ? 0.92 : 1); // small wheels
  for (let i = 0; i < gears.length; i++) o[i % o.length] += gears[i];
  add(o, loopify(flow(sr, L + 1, r, 'bp', () => 260, 1.2, () => 0.12), sr, 1), 0, 1);
  normalize(o, 0.85); return o;
}
export function heartbeat(sr: number): Buf {
  const r = new Rnd(151), o = make(0.86, sr);
  for (const [t, f, a] of [[0.01, 54, 1], [0.24, 66, 0.62]]) { sweep(o, sr, { t, a: 0.007, f0: f * 2, f1: f, tf: 0.02, d: 0.05, amp: a, h2: 0.45 }); burst(o, sr, r, { t, a: 0.006, d: 0.03, type: 'bp', f0: 230, q: 0.8, amp: a * 0.5 }); }
  saturate(o, 2.6, 0.2); eq(o, sr, 'hp', 28); fade(o, sr, 0.002, 0.2); normalize(o, 0.9); return o;
}

// ---- instruments ----
/** Dotara: gut-bright double-struck string over a skin belly. */
export function dotara(f: number, sr: number, seed: number): Buf {
  const r = new Rnd(seed), S = 2.6, o = string(sr, S, f, r, { pluck: 0.13, damp: 0.42, sustain: 2.6, bright: 5200, buzz: 0.05 });
  add(o, string(sr, S, f * 1.0022, r, { pluck: 0.19, damp: 0.5, sustain: 2.1, bright: 4200, buzz: 0.04 }), Math.round(0.004 * sr), 0.7);
  burst(o, sr, r, { d: 0.006, type: 'bp', f0: 900, q: 0.8, amp: 0.35 }); modes(o, sr, 0, [[186, 1, 0.03], [312, 0.6, 0.02]], 0.3); // plectrum on skin
  eq(o, sr, 'hp', 95); eq(o, sr, 'peak', 330, 1.4, 4); eq(o, sr, 'peak', 860, 1.6, 4); eq(o, sr, 'peak', 2300, 1.2, 2); eq(o, sr, 'hs', 5000, 0.7, -5);
  fade(o, sr, 0.0005, 0.7); normalize(o, 0.85); return o;
}
/** Ektara: one buzzing string on a gourd; the score bends it. */
export function ektara(f: number, sr: number): Buf {
  const r = new Rnd(163), o = string(sr, 3, f, r, { pluck: 0.31, damp: 0.6, sustain: 2.9, bright: 3000, buzz: 0.16 });
  modes(o, sr, 0, [[142, 1, 0.05], [228, 0.6, 0.03]], 0.25);
  eq(o, sr, 'hp', 80); eq(o, sr, 'peak', 240, 1.2, 4); eq(o, sr, 'peak', 1150, 2, 6); eq(o, sr, 'hs', 4000, 0.7, -5);
  fade(o, sr, 0.0005, 0.9); normalize(o, 0.85); return o;
}
export function bassPulse(sr: number): Buf {
  const o = make(0.75, sr), f = 73.42;
  for (const [k, a, d] of [[1, 1, 0.2], [2, 0.55, 0.13], [3, 0.32, 0.09], [4, 0.2, 0.06], [5, 0.12, 0.045], [6, 0.08, 0.03]]) modes(o, sr, 0, [[f * k, a * 0.6, d], [f * k * 1.003, a * 0.4, d]], 0.6, 1, 0.006);
  saturate(o, 2.4, 0.25); eq(o, sr, 'peak', 420, 0.7, 5); fade(o, sr, 0.001, 0.3); normalize(o, 0.85); return o;
}
export function drum(sr: number): Buf {
  const r = new Rnd(171), o = make(1.3, sr);
  sweep(o, sr, { a: 0.002, f0: 128, f1: 61, tf: 0.05, d: 0.22, amp: 1, h2: 0.25 }); modes(o, sr, 0, [[148, 0.4, 0.09], [207, 0.35, 0.07], [331, 0.3, 0.05], [512, 0.2, 0.035]], 1);
  burst(o, sr, r, { d: 0.012, type: 'bp', f0: 620, q: 0.7, amp: 0.2 }); saturate(o, 2.2, 0.15); room(o, sr, 0.3, 23, 1400); fade(o, sr, 0, 0.6); normalize(o, 0.88); return o;
}
export function clockTick(low: boolean, sr: number): Buf {
  const r = new Rnd(low ? 173 : 172), o = make(0.5, sr); tick(o, sr, r, 0.0005, low ? 0.7 : 0.92, 1, low ? 1.8 : 1.3);
  room(o, sr, 0.3, 19); fade(o, sr, 0, 0.3); normalize(o, 0.8); return o;
}
/** D and A held by something between a tanpura and a dynamo, always moving a little. */
export function drone(sr: number): Buf {
  const r = new Rnd(181), L = 12, o = make(L, sr);
  const at = (f: number, n: number, a: number, sl: number) => hum(o, sr, L, Array.from({ length: n }, (_, k) => [f * (k + 1) * (1 + 0.0004 * k), a * Math.pow(k + 1, -sl), (1 + (k * 5) % 7) / 12, 0.75] as [number, number, number, number]), r);
  at(73.42, 14, 0.24, 0.7); at(73.7, 8, 0.16, 0.85); at(110, 10, 0.18, 0.8); at(146.83, 7, 0.14, 0.8); at(36.7, 3, 0.1, 0.5);
  add(o, loopify(flow(sr, L + 2, r, 'bp', () => 480, 0.8, () => 0.03), sr, 2), 0, 1); normalize(o, 0.8); return o;
}
