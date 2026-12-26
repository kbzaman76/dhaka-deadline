/** MRT Line 6 as sound: wheels on the viaduct, motors, horn, doors, station speakers. Pure maths, rendered in the worker. */
import { drift, flow, hum } from './beds';
import { around, reed } from './city-bank';
import { TAU, add, burst, diffuse, dull, eq, fade, loopify, make, modes, normalize, room, saturate, Svf, Rnd, type Buf } from './dsp';

/** Seconds one car (15.6 m) takes at full speed (13.5 m/s): the beat of the rolling loop. */
const CAR = 15.6 / 13.5;
/** Rolling at full speed, six cars long: rumble of the girder, wheel hum, and each bogie over the expansion joint. */
export function roll(sr: number): Buf {
  const r = new Rnd(401), L = CAR * 6, x = 0.8, g = drift(r, L, 3, 10);
  const o = flow(sr, L + x, r, 'lp', (t) => 125 + 30 * g(t), 0.8, (t) => 0.8 + 0.3 * g(t));
  add(o, flow(sr, L + x, r, 'bp', (t) => 430 + 90 * g(t), 0.7, () => 0.72), 0, 1); // wheel on rail
  add(o, flow(sr, L + x, r, 'bp', () => 1750, 0.6, (t) => 0.27 + 0.08 * g(t)), 0, 1); // hiss of steel
  const l = loopify(o, sr, x), W = l.length, k = make(CAR * 7, sr);
  hum(l, sr, L, [[212, 0.07, 0.9, 0.5], [318, 0.075, 1.3, 0.6], [424, 0.06, 0.7, 0.6], [637, 0.035, 1.7, 0.7], [852, 0.02, 1.1, 0.7]], r); // the wheels sing
  for (let c = 0; c < 6; c++) for (const [t, a] of [[0.05, 1], [0.05 + 2.2 / 13.5, 0.8], [0.05 + 10.4 / 13.5, 0.95], [0.05 + 12.6 / 13.5, 0.75]]) {
    const at = c * CAR + t; modes(k, sr, at, [[66, 0.6, 0.06], [109, 0.8, 0.045], [181, 0.65, 0.035], [390, 0.42, 0.02], [1150, 0.2, 0.008]], a * r.r(0.75, 1) * 0.7, r.r(0.97, 1.03), 0.004);
  }
  for (let i = 0; i < k.length; i++) l[i % W] += k[i];
  around(l, sr, (b) => eq(b, sr, 'hp', 48)); saturate(l, 0.8); normalize(l, 0.85); return l;
}
/** Motors and gears at full speed; played slower it slides down to a growl. */
export function whine(sr: number): Buf {
  const L = 2, o = make(L, sr), r = new Rnd(411);
  hum(o, sr, L, [[361, 0.2], [722, 0.42, 1, 0.2], [1083, 0.16], [1444, 0.5, 1.5, 0.25], [1449, 0.2], [2166, 0.16, 2, 0.4], [2888, 0.14, 1, 0.4], [4332, 0.04]], r);
  add(o, loopify(flow(sr, L + 0.4, r, 'bp', () => 1450, 3, () => 0.3), sr, 0.4), 0, 1); normalize(o, 0.8); return o;
}
/** Two trumpets of an electric train, a clean open chord unlike any car. */
export function trainHorn(sec: number, sr: number): Buf {
  const r = new Rnd(421), o = make(sec + 1.1, sr), F = [370, 494, 740], ph = [r.u(), r.u(), r.u()], n = sec * sr, W = reed(3, 0.2), A = [1, 0.9, 0.35];
  for (let i = 0; i < n + 0.2 * sr; i++) {
    const s = i / sr, e = Math.min(1, s / 0.035) * (i > n ? Math.exp(-(i - n) / (0.03 * sr)) : 1), b = s < 0.4 ? 1 - 0.05 * Math.exp(-s / 0.05) : 1, w = 1 + 0.0015 * Math.sin(TAU * 5.5 * s); let v = 0;
    for (let k = 0; k < 3; k++) { let p = ph[k] + F[k] * b * w / sr; if (p >= 1) p -= 1; ph[k] = p; v += W[(p * 2048) | 0] * A[k]; }
    o[i] = v * e;
  }
  eq(o, sr, 'peak', 1500, 0.8, 5); eq(o, sr, 'hs', 5000, 0.7, -8); eq(o, sr, 'hp', 260);
  const w = dull(o, sr, 1900); diffuse(w, sr, 53, 0.6); diffuse(w, sr, 83, 0.6); add(o, w, Math.round(0.09 * sr), 0.3); add(o, w, Math.round(0.31 * sr), 0.16); fade(o, sr, 0.001, 0.4); normalize(o, 0.85); return o;
}
/** The last second and a half before the stop, then air out of the brakes and the doors running open. */
export function arrive(sr: number): Buf {
  const r = new Rnd(431), o = make(4.2, sr), A = new Svf(sr, 2900, 22), B = new Svf(sr, 4300, 26);
  for (let i = 0, n = Math.round(1.55 * sr); i < n; i++) { const u = i / n; if ((i & 63) === 0) { A.set(2950 - 260 * u, 22); B.set(4380 - 500 * u, 26); } const e = Math.min(1, u / 0.3) * Math.pow(1 - u, 0.5) * (0.7 + 0.3 * Math.sin(TAU * 17 * u)), y = r.n(); A.run(y); B.run(y); o[i] += (A.bp * 1.5 + B.bp) * e * 0.8; }
  burst(o, sr, r, { t: 1.62, a: 0.012, d: 0.2, d2: 0.5, mix2: 0.3, type: 'bp', f0: 3000, f1: 1900, tf: 0.3, q: 0.5, amp: 0.4 });
  modes(o, sr, 2.42, [[190, 1, 0.03], [340, 0.6, 0.02], [820, 0.3, 0.012]], 0.4);
  burst(o, sr, r, { t: 2.45, a: 0.1, d: 0.32, type: 'bp', f0: 900, f1: 1300, tf: 0.4, q: 0.6, amp: 0.22, grain: 0.4, grainRate: 260 });
  modes(o, sr, 3.22, [[150, 1, 0.04], [290, 0.7, 0.03], [610, 0.4, 0.015]], 0.6); room(o, sr, 0.3, 31, 2400); fade(o, sr, 0.001, 0.4); normalize(o, 0.8); return o;
}
/** Three soft notes from the platform speakers. */
export function chime(sr: number): Buf {
  const o = make(2.6, sr); [[0.005, 493.9], [0.3, 659.3], [0.6, 830.6]].forEach(([t, f], i) => modes(o, sr, t, [[f, 1, 0.42], [f * 2, 0.3, 0.22], [f * 3.01, 0.12, 0.1], [f * 5.4, 0.04, 0.03]], i === 2 ? 0.55 : 0.48, 1, 0.004));
  eq(o, sr, 'hp', 300); room(o, sr, 0.35, 47, 2600); fade(o, sr, 0.001, 0.8); normalize(o, 0.75); return o;
}
/** Doors about to close. */
export function beeps(sr: number): Buf {
  const o = make(1.7, sr); for (let k = 0; k < 6; k++) { const i0 = Math.round((0.01 + k * 0.23) * sr), n = Math.round(0.11 * sr); for (let i = 0; i < n; i++) { const e = Math.min(1, i / 60, (n - i) / 200); o[i0 + i] += e * (0.5 * Math.sin(TAU * 1568 * i / sr) + 0.12 * Math.sin(TAU * 3136 * i / sr)); } }
  room(o, sr, 0.3, 29, 2800); fade(o, sr, 0.001, 0.2); normalize(o, 0.7); return o;
}
