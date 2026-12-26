/** What Dhaka is made of: beds, horns, bells, birds, tea glasses. Pure maths, rendered in the worker after the guns; only on the city map. */
import { drift, flow, hum } from './beds';
import { TAU, add, burst, diffuse, dull, eq, fade, loopify, make, modes, normalize, room, sweep, Svf, Rnd, type Buf } from './dsp';

/** Left, then right (see Recipe.ch): the other ear hears the same endless loop from somewhere else in it, which for noise is another noise. */
const wide = (l: Buf): Buf => { const n = l.length, k = Math.round(n * 0.43), o = new Float32Array(n * 2); o.set(l); o.set(l.subarray(k), n); o.set(l.subarray(0, k), n * 2 - k); normalize(o, 0.8); return o; };
/** Phase-continuous tone: pitch f(u) Hz and level g(u) over u = 0..1, harmonics as amplitudes of 1f, 2f, 3f... */
function voice(o: Buf, sr: number, t: number, d: number, f: (u: number) => number, g: (u: number) => number, h: readonly number[]): void {
  const i0 = Math.round(t * sr), n = Math.min(o.length - i0, Math.round(d * sr)); let ph = 0;
  for (let i = 0; i < n; i++) { const u = i / n, q = f(u); ph += TAU * q / sr; let v = 0; for (let k = 0; k < h.length; k++) if (h[k] && q * (k + 1) < sr * 0.46) v += h[k] * Math.sin(ph * (k + 1)); o[i0 + i] += v * g(u); }
}
/** Runs a filter over a finished loop as if it had always been going round, so the seam stays shut. */
export const around = (b: Buf, sr: number, f: (b: Buf) => void): Buf => { const n = Math.min(b.length, Math.round(0.3 * sr)), t = new Float32Array(b.length + n); t.set(b.subarray(b.length - n)); t.set(b, n); f(t); b.set(t.subarray(n)); return b; };
/** One turn of a diaphragm horn: a sine driven hard, read from a table because the horns are long. */
export const reed = (bite: number, bias: number): Float32Array => { const m = Math.tanh(bias * bite) * 0.7; return Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((Math.sin((TAU * i) / 2048) + bias) * bite) - m); };
/** An engine: every firing knocks on a few resonances. next(t) = seconds to the next firing. */
function engine(o: Buf, sr: number, r: Rnd, next: (t: number) => number, knock: (n: number) => number, body: readonly (readonly [f: number, q: number, g: number])[], breath: number): void {
  const F = body.map(([f, q]) => new Svf(sr, f, q)), G = body.map((b) => b[2] * Math.sqrt(sr / b[0])), k = Math.exp(-1 / (0.0011 * sr)), kn = Math.exp(-1 / (0.007 * sr)); let e = 0, en = 0, at = 0.002, n = 0;
  for (let i = 0; i < o.length; i++) {
    if (i >= at * sr) { const a = knock(n++); e += a; en += a; at += next(i / sr); }
    e *= k; en *= kn; const x = e * (0.55 + 0.45 * r.n()); let y = breath * en * r.n(); for (let j = 0; j < F.length; j++) { F[j].run(x); y += G[j] * F[j].bp; } o[i] += y;
  }
}
const arch = (u: number, p = 1) => Math.sin(Math.PI * Math.pow(u, p));

// ---------------------------------------------------------------- beds. Kept flat on purpose: the swells are played live, so no pattern comes round
/** The whole city from far away: thousands of engines nobody can tell apart. */
export function hum_(sr: number): Buf {
  const L = 8.5, x = 0.8;
  const r = new Rnd(201), g = drift(r, L, 2, 9), o = flow(sr, L + x, r, 'bp', (t) => 300 + 60 * g(t), 0.42, (t) => 0.8 + 0.2 * g(t));
  add(o, flow(sr, L + x, r, 'lp', () => 1200, 0.5, (t) => 0.2 + 0.05 * g(t)), 0, 1); eq(o, sr, 'lp', 1600, 0.6);
  const l = loopify(o, sr, x); // engines idling in the jam, each with its own slow beat
  hum(l, sr, L, Array.from({ length: 6 }, (_, i) => [62 + i * 24 + r.r(0, 14), 0.07 / (1 + i * 0.1), r.r(0.15, 0.7), 0.9] as [number, number, number, number]), r);
  return wide(around(l, sr, (b) => eq(b, sr, 'hp', 60)));
}
/** A main road round the corner: tyres and engines washing past, left and right each on their own. */
export function road(sr: number): Buf {
  const L = 8, x = 0.8;
  const r = new Rnd(211), g = drift(r, L, 3, 11), h = drift(r, L, 4, 13);
  const o = flow(sr, L + x, r, 'bp', (t) => 560 + 160 * g(t), 0.4, (t) => 0.62 + 0.38 * g(t));
  add(o, flow(sr, L + x, r, 'bp', (t) => 1500 + 300 * h(t), 0.6, (t) => 0.13 + 0.13 * h(t)), 0, 1);
  eq(o, sr, 'hp', 110); eq(o, sr, 'lp', 2100, 0.6); return wide(loopify(o, sr, x));
}
/** Dry-season leaves in a light wind: thousands of tiny touches, not a hiss. */
export function leaves(sr: number): Buf {
  const L = 6.5, x = 0.8;
  const r = new Rnd(224), g = drift(r, L, 2, 9), o = make(L + x, sr), a = new Svf(sr, 3300, 0.55), k = Math.exp(-1 / (0.004 * sr)); let e = 0.4;
  for (let i = 0; i < o.length; i++) { e *= k; if (r.u() < 420 / sr) e += r.r(0.1, 0.9) * (0.5 + 0.5 * g(i / sr)); a.run(r.n() * (0.18 + e)); o[i] = a.bp; }
  eq(o, sr, 'hp', 900); eq(o, sr, 'hs', 7000, 0.7, -5); return wide(loopify(o, sr, x));
}
/** Still water at a stone edge: small laps, a drop, a fish now and then. */
export function lake(sr: number): Buf {
  const r = new Rnd(231), L = 7.5, x = 0.8, o = flow(sr, L + x, r, 'bp', () => 520, 0.5, () => 0.05);
  for (let t = 0.05; t < L + x - 0.5; t += r.r(0.22, 0.8)) {
    const a = r.r(0.25, 0.7);
    burst(o, sr, r, { t, a: r.r(0.05, 0.14), d: r.r(0.05, 0.12), type: 'bp', f0: r.r(380, 620), f1: r.r(700, 1300), tf: 0.12, q: 0.9, amp: a * 0.2 });
    for (let k = 0; k < 3; k++) { const f = r.r(420, 1150); sweep(o, sr, { t: t + r.r(0.02, 0.4), f0: f, f1: f * r.r(1.5, 2.1), tf: 0.03, d: r.r(0.008, 0.018), a: 0.002, amp: a * r.r(0.05, 0.22), len: 0.12 }); }
  }
  eq(o, sr, 'hp', 220); eq(o, sr, 'lp', 3200, 0.6); const l = loopify(o, sr, x); normalize(l, 0.8); return l;
}
const VOWEL = [[620, 1150], [480, 1750], [340, 900], [420, 2000], [560, 980], [300, 2150]];
/** People talking on the bench of a tea stall, from behind their backs: pitch and rhythm of talk, no words. A stove hisses under it. */
export function murmur(sr: number): Buf {
  const L = 8.5, x = 0.8, o = make(L + x, sr), E = Float32Array.from({ length: 513 }, (_, i) => Math.sin(Math.PI * Math.pow(i / 512, 0.6)));
  for (const [seed, f0, lv, start] of [[241, 112, 1, 0.1], [242, 138, 0.8, 1.9], [243, 97, 0.7, 3.4], [244, 188, 0.4, 0.8]] as const) {
    const r = new Rnd(seed), A = new Svf(sr, 600, 5), B = new Svf(sr, 1200, 8); let t = start, ph = 0;
    while (t < L + x - 0.4) {
      const n = 3 + Math.floor(r.u() * 8), lift = r.r(0.92, 1.18); let [a0, b0] = VOWEL[0];
      for (let s = 0; s < n && t < L + x - 0.3; s++) {
        const d = r.r(0.11, 0.24), [a1, b1] = VOWEL[Math.floor(r.u() * 6)], p = f0 * lift * (1.1 - 0.25 * s / n) * r.r(0.94, 1.07), i0 = Math.round(t * sr), m = Math.round(d * sr), v = lv * r.r(0.5, 1), p1 = p * r.r(0.92, 1.05);
        for (let i = 0; i < m && i0 + i < o.length; i++) {
          const u = i / m; if ((i & 63) === 0) { const w = Math.min(1, u * 2.2); A.set(a0 + (a1 - a0) * w, 5); B.set(b0 + (b1 - b0) * w, 8); }
          ph += (p + (p1 - p) * u) / sr; if (ph >= 1) ph -= 1;
          const y = ph < 0.42 ? Math.sin(Math.PI * ph / 0.42) : -0.35, e = E[(u * 512) | 0]; A.run(y); B.run(y);
          o[i0 + i] += (A.bp + 0.45 * B.bp + 0.12 * y) * v * e;
        }
        [a0, b0] = [a1, b1]; t += d * r.r(0.8, 1.15);
      }
      t += r.r(0.35, 1.9);
    }
  }
  eq(o, sr, 'lp', 1500, 0.6); eq(o, sr, 'hp', 130); const w = dull(o, sr, 900); diffuse(w, sr, 31, 0.6); diffuse(w, sr, 47, 0.55); add(o, w, Math.round(0.02 * sr), 0.8);
  add(o, flow(sr, L + x, new Rnd(245), 'bp', () => 1500, 0.8, () => 0.035), 0, 1);
  const l = loopify(o, sr, x); normalize(l, 0.8); return l;
}
/** Seconds one turn of the ceiling fan takes. */
export const FAN = 1 / 4.2;
/** A room with a ceiling fan: blades three to a turn, a little out of true, mains hum in the regulator. */
export function indoor(sr: number): Buf {
  const L = 25 * FAN, rev = 1 / FAN, x = 0.5;
  const r = new Rnd(251), o = flow(sr, L + x, r, 'lp', () => 260, 0.6, () => 0.6);
  add(o, flow(sr, L + x, r, 'bp', () => 620, 0.7, (t) => 0.1 + 0.2 * Math.pow(0.5 + 0.5 * Math.sin(TAU * rev * 3 * t), 2) * (0.75 + 0.25 * Math.sin(TAU * rev * t))), 0, 1);
  eq(o, sr, 'hp', 70); const l = loopify(o, sr, x); hum(l, sr, L, [[100, 0.09], [200, 0.05], [300, 0.028], [400, 0.012]], r); return wide(l);
}
/** A diesel bus standing in the jam: slow uneven idle, a loose panel. */
export function idle(sr: number): Buf {
  const r = new Rnd(261), L = 5, x = 0.4, o = make(L + x, sr);
  engine(o, sr, r, () => r.j(1 / 26, 0.04), (n) => 0.75 + 0.2 * r.n() + (n % 6 === 0 ? 0.3 : 0), [[78, 4, 0.7], [165, 5, 0.6], [410, 6, 0.5], [930, 7, 0.28]], 0.45);
  eq(o, sr, 'hp', 45); const l = loopify(o, sr, x); normalize(l, 0.8); return l;
}

// ---------------------------------------------------------------- horns, bells, passing engines
/** Diaphragm horns: [start, length] blasts of a chord. Heard down a street: soft top, the facades answer. */
function horn(sr: number, seed: number, sec: number, f: readonly number[], bite: number, blasts: readonly (readonly [number, number])[], fc: number, bend = 0.03): Buf {
  const r = new Rnd(seed), o = make(sec, sr), det = f.map((q) => q * r.r(0.996, 1.004)), W = reed(bite, 0.25);
  for (const [t, d] of blasts) {
    const i0 = Math.round(t * sr), n = Math.round(d * sr), ph = det.map(() => r.u());
    for (let i = 0; i < n + 0.03 * sr && i0 + i < o.length; i++) {
      const s = i / sr, e = Math.min(1, s / 0.014) * (i > n ? Math.exp(-(i - n) / (0.008 * sr)) : 1), b = 1 - bend * Math.exp(-s / 0.03); let v = 0;
      for (let k = 0; k < det.length; k++) { let p = ph[k] + det[k] * b / sr; if (p >= 1) p -= 1; ph[k] = p; v += W[(p * 2048) | 0]; }
      o[i0 + i] += v * e / det.length;
    }
  }
  eq(o, sr, 'peak', 2400, 1, 6); eq(o, sr, 'hp', 240); const d = dull(o, sr, fc, 2), w = dull(d, sr, 1700); diffuse(w, sr, 43, 0.6); diffuse(w, sr, 71, 0.6);
  add(d, w, Math.round(0.11 * sr), 0.4); add(d, w, Math.round(0.27 * sr), 0.22); add(d, w, Math.round(0.46 * sr), 0.1);
  fade(d, sr, 0.001, 0.25); normalize(d, 0.8); return d;
}
export const HORNS: ((sr: number) => Buf)[] = [
  (s) => horn(s, 301, 1.5, [408, 512], 3.2, [[0.01, 0.13], [0.24, 0.42]], 3600), // car
  (s) => horn(s, 302, 1.9, [311, 370, 466], 4.5, [[0.01, 0.95]], 2900, 0.06), // bus, compressed air
  (s) => horn(s, 303, 1.4, [596], 5.5, [[0.01, 0.08], [0.17, 0.08], [0.33, 0.2]], 4200), // three-wheeler
  (s) => horn(s, 304, 1.1, [466, 488], 4, [[0.01, 0.24]], 3800), // motorbike
  (s) => horn(s, 305, 2.1, [262, 330], 4, [[0.01, 0.4], [0.55, 0.7]], 2400, 0.05), // truck
];
/** Rickshaw bell: a steel dome under the thumb. v 0 a long ring, 1 ting-ting, 2 two short rings. */
export function bell(v: number, sr: number): Buf {
  const r = new Rnd(311 + v), o = make(1.7, sr), F = [2140, 2330, 2050][v], hit = (t: number, a: number) => modes(o, sr, t, [[F, 1, 0.2], [F * 1.006, 0.6, 0.17], [F * 2.63, 0.5, 0.085], [F * 4.42, 0.22, 0.035]], a * r.r(0.75, 1), r.r(0.9985, 1.0015));
  const ring = (t: number, n: number, gap: number) => { for (let i = 0; i < n; i++) hit(t + i * gap + r.r(0, 0.006), i === 0 ? 0.55 : 0.4); };
  if (v === 0) ring(0.005, 13, 0.047); else if (v === 1) { hit(0.005, 1); hit(0.15, 0.8); hit(0.52, 1); hit(0.665, 0.8); } else { ring(0.005, 6, 0.05); ring(0.55, 7, 0.048); }
  room(o, sr, 0.25, 29, 3800); fade(o, sr, 0.0005, 0.6); normalize(o, 0.75); return o;
}
/** Something drives by a street away. v 0: a CNG, one cylinder working hard. 1: a bus, with its air brake at the end. */
export function pass(v: number, sr: number): Buf {
  const r = new Rnd(321 + v), S = 7.5, o = make(S, sr), f0 = v ? 82 : 47;
  engine(o, sr, r, (t) => { // the gear changes once on the way
    const gear = v ? (t < 2.6 ? 0.72 + 0.13 * t : 0.78 + 0.05 * (t - 2.6)) : t < 2.2 ? 0.8 + 0.12 * t : 0.84 + 0.045 * (t - 2.2); return r.j(1 / (f0 * gear * (1 - 0.028 * Math.tanh((t - 3.7) / 0.8))), 0.035);
  }, () => r.r(0.75, 1), v ? [[104, 3, 0.5], [212, 4, 0.7], [470, 4, 0.7], [980, 5, 0.4]] : [[182, 5, 0.7], [410, 6, 0.8], [930, 8, 0.6], [1750, 8, 0.25]], v ? 0.5 : 0.35);
  add(o, flow(sr, S, r, 'bp', () => (v ? 620 : 1100), 0.5, () => (v ? 0.5 : 0.2)), 0, 1);
  for (let i = 0; i < o.length; i++) { const q = (i / sr - 3.7) / (v ? 1.5 : 1.15); o[i] /= Math.pow(1 + q * q, 0.9); }
  if (v) burst(o, sr, r, { t: 6.1, a: 0.01, d: 0.16, type: 'bp', f0: 3400, f1: 2300, tf: 0.2, q: 0.6, amp: 0.16 });
  const d = dull(o, sr, v ? 1900 : 2500); eq(d, sr, 'hp', 95); room(d, sr, 0.3, 57, 1300); fade(d, sr, 0.4, 0.8); normalize(d, 0.8); return d;
}

// ---------------------------------------------------------------- birds
/** House crow, the loudest bird of Dhaka: a flat nasal "kaa", rough in the throat, falling at the end. */
export function crow(v: number, sr: number): Buf {
  const r = new Rnd(331 + v), calls = [[0.02, 0.44, 0.85], [0.02, 0.5], [0.02, 0.36, 0.72, 1.1], [0.02]][v], f0 = [505, 455, 540, 430][v], o = make(calls[calls.length - 1] + 0.95, sr);
  for (const c of calls) {
    const d = r.r(0.24, 0.31) * (v === 3 ? 1.35 : 1), i0 = Math.round(c * sr), n = Math.round(d * sr), A = new Svf(sr, 1250, 3), B = new Svf(sr, 1850, 4), C = new Svf(sr, 3050, 4), lv = r.r(0.75, 1), rough = r.r(68, 92); let ph = 0, j = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n; j += (r.n() - j) * 0.05; ph += f0 * (0.86 + 0.2 * Math.sin(Math.PI * Math.pow(u, 0.55)) - 0.12 * u) * (1 + 0.1 * j) / sr; if (ph >= 1) ph -= 1;
      const y = ((1 - 2 * ph) * 0.8 + 0.4 * r.n()) * (0.62 + 0.38 * Math.sin(TAU * rough * i / sr)), e = Math.min(1, u / 0.09) * Math.pow(Math.max(0, 1 - u), 0.45);
      A.run(y); B.run(y); C.run(y); o[i0 + i] += (A.bp + 0.85 * B.bp + 0.5 * C.bp) * e * lv;
    }
  }
  eq(o, sr, 'hp', 480); const d = dull(o, sr, 4600); room(d, sr, 0.35, 41, 2600); fade(d, sr, 0.001, 0.4); normalize(d, 0.8); return d;
}
/** Black kite high over the roofs: a thin whistle that rises, then shivers down. */
export function kite(v: number, sr: number): Buf {
  const o = make(2.6, sr), base = v ? 2550 : 2750, d = v ? 1.5 : 1.85, n = v ? 7 : 9;
  voice(o, sr, 0.03, d, (u) => u < 0.3 ? base * (0.86 + 0.26 * Math.sin(Math.PI * u / 0.6)) : base * (1.12 - 0.26 * (u - 0.3) / 0.7) * (1 + 0.085 * Math.sin(TAU * n * (u - 0.3) / 0.7)), (u) => Math.min(1, u / 0.06) * (u < 0.3 ? 1 : (0.62 + 0.38 * Math.cos(TAU * n * (u - 0.3) / 0.7)) * Math.pow(1 - (u - 0.3) / 0.7, 0.7)), [0.7, 0.07]);
  const w = dull(o, sr, 4200); room(w, sr, 0.6, 59, 2600); fade(w, sr, 0.001, 0.6); normalize(w, 0.75); return w;
}
/** Shalik (common myna): scolding gurgles, clicks and thin whistles thrown together. */
export function myna(v: number, sr: number): Buf {
  const r = new Rnd(351 + v), o = make(2.3, sr); let t = 0.02;
  while (t < 1.6) {
    const k = r.u();
    if (k < 0.4) { const f = r.r(820, 1250), n = 2 + Math.floor(r.u() * 3); for (let i = 0; i < n; i++, t += 0.085) voice(o, sr, t, 0.055, (u) => f * (1.12 - 0.25 * u), (u) => 0.55 * arch(u, 0.5), [1, 0.7, 0.45, 0.25]); t += 0.05; }
    else if (k < 0.75) { const a = r.r(1900, 2900), b = a * r.r(0.7, 1.35), d = r.r(0.07, 0.15); voice(o, sr, t, d, (u) => a + (b - a) * u, (u) => 0.6 * arch(u, 0.7), [1, 0.18]); t += d + r.r(0.03, 0.09); }
    else { const f = r.r(2200, 3300), d = r.r(0.14, 0.22); voice(o, sr, t, d, (u) => f * (1 + 0.14 * Math.sin(TAU * 34 * u * d)), (u) => 0.45 * arch(u), [1, 0.25]); t += d + r.r(0.05, 0.14); }
  }
  const d = dull(o, sr, 5200); room(d, sr, 0.3, 33, 3200); fade(d, sr, 0.001, 0.4); normalize(d, 0.75); return d;
}
/** Chorui (house sparrow): a few dry chirps out of step. */
export function sparrow(v: number, sr: number): Buf {
  const r = new Rnd(361 + v), o = make(1.8, sr), n = [6, 4, 7][v]; let t = 0.02;
  for (let i = 0; i < n; i++) { const f = r.r(3300, 3900), top = r.r(1.25, 1.5), d = r.r(0.05, 0.085); voice(o, sr, t, d, (u) => f * (1 + (top - 1) * arch(u, 0.7) - 0.1 * u), (u) => 0.7 * arch(u, 0.45) * (0.7 + 0.3 * Math.sin(TAU * 210 * u * d)), [1, 0.3, 0.08]); t += d + r.r(0.08, 0.24); }
  room(o, sr, 0.22, 27, 4200); fade(o, sr, 0.001, 0.3); normalize(o, 0.75); return o;
}

// ---------------------------------------------------------------- tea
/** Small thick tea glasses. v 0, 1: set down or knocked together; 2: a spoon going round. */
export function clink(v: number, sr: number): Buf {
  const r = new Rnd(371 + v), o = make(1.2, sr), hit = (t: number, f: number, a: number, k = 1) => { modes(o, sr, t, [[f, 1, 0.05 * k], [f * 2.31, 0.7, 0.028 * k], [f * 3.9, 0.35, 0.014 * k]], a); burst(o, sr, r, { t, d: 0.002, type: 'hp', f0: 3000, amp: a * 0.12 }); };
  if (v === 0) { hit(0.005, 2360, 0.9, 1.4); hit(0.052, 2710, 0.5, 1.2); hit(0.41, 2480, 0.6); }
  else if (v === 1) { hit(0.005, 2820, 0.8, 1.6); hit(0.13, 2150, 0.5, 0.6); }
  else for (let i = 0; i < 7; i++) hit(0.005 + i * 0.125 + r.r(0, 0.012), i & 1 ? 2560 : 2940, r.r(0.35, 0.75), 0.55);
  room(o, sr, 0.18, 17, 3500); fade(o, sr, 0.0003, 0.3); normalize(o, 0.75); return o;
}
