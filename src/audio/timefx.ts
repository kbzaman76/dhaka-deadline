/** Sounds of time: ticks, winding, bells, the steal, the rift; plus the interface. */
import { add, blast, burst, eq, fade, make, modes, normalize, reverse, roll, room, saturate, sweep, Rnd, type Buf, type Mode } from './dsp';
import { cloth, thunk } from './foley';

const TICK: Mode[] = [[1480, 0.6, 0.0065], [2650, 1, 0.0045], [4120, 0.65, 0.003], [6300, 0.3, 0.002]];
const CASE: Mode[] = [[262, 0.5, 0.018], [430, 0.7, 0.016], [715, 0.4, 0.01]];
/** One beat of an escapement: sharp steel contact inside a small case. */
export function tick(o: Buf, sr: number, r: Rnd, t: number, pitch: number, a: number, body = 1): void {
  modes(o, sr, t, TICK, a * 0.6, pitch); modes(o, sr, t, CASE, a * body * 0.6, 0.5 + pitch * 0.5);
  burst(o, sr, r, { t, d: 0.0012, type: 'bp', f0: 4200 * pitch, q: 0.7, amp: a * 0.35 });
}
/** Warm struck bell. Each partial is a close pair, so it shimmers slowly as it dies. */
export function bell(o: Buf, sr: number, t: number, f: number, a: number, d: number, bright = 1): void {
  const p: Mode[] = [[0.5, 0.3, d * 1.2], [1, 1, d], [1.5, 0.16, d * 0.6], [2.004, 0.5 * bright, d * 0.62], [2.99, 0.26 * bright, d * 0.4], [4.18, 0.15 * bright, d * 0.25], [5.43, 0.08 * bright, d * 0.16], [6.8, 0.05 * bright, d * 0.1]];
  modes(o, sr, t, p.map(([m, g, x]) => [m * f, g * 0.78, x] as Mode), a, 1, 0.0008);
  modes(o, sr, t, p.map(([m, g, x]) => [m * f + 0.7 + m * 0.35, g * 0.22, x] as Mode), a, 1, 0.0008);
}

export function click(sr: number): Buf { const r = new Rnd(2), o = make(0.07, sr); tick(o, sr, r, 0.0005, 1.25, 0.7, 0.5); fade(o, sr, 0, 0.03); normalize(o, 0.7); return o; }
export function open(sr: number): Buf {
  const r = new Rnd(4), o = make(0.32, sr);
  tick(o, sr, r, 0.001, 0.95, 0.5); tick(o, sr, r, 0.055, 1.3, 0.45, 0.6);
  burst(o, sr, r, { t: 0, a: 0.05, d: 0.05, type: 'bp', f0: 900, f1: 2200, tf: 0.08, q: 0.9, amp: 0.07 });
  bell(o, sr, 0.056, 880, 0.06, 0.09); fade(o, sr, 0, 0.12); normalize(o, 0.75); return o;
}
/** Paying with seconds: a clock being wound, ratchet click by click, then the spring catches. */
export function buy(sr: number): Buf {
  const r = new Rnd(8), o = make(0.95, sr); let t = 0.002;
  for (let i = 0; i < 9; i++) {
    const p = 0.8 + i * 0.045; tick(o, sr, r, t, p, 0.45 + i * 0.035, 0.8);
    modes(o, sr, t + 0.011, TICK, 0.12, p * 0.8); // pawl dropping back
    burst(o, sr, r, { t: t + 0.004, a: 0.012, d: 0.008, type: 'bp', f0: 1500 + i * 130, q: 2.2, amp: 0.07, grain: 0.5, grainRate: 1200 });
    t += 0.046 - i * 0.0012;
  }
  thunk(o, sr, r, t + 0.02, 170, 0.45); tick(o, sr, r, t + 0.02, 1.05, 0.8); bell(o, sr, t + 0.022, 587.3, 0.24, 0.16, 0.8);
  fade(o, sr, 0, 0.3); normalize(o, 0.88); return o;
}
export function deny(sr: number): Buf {
  const r = new Rnd(10), o = make(0.34, sr);
  for (const [t, f] of [[0.001, 178], [0.105, 141]]) {
    thunk(o, sr, r, t, f, 0.7); modes(o, sr, t, [[f * 2, 0.8, 0.03], [f * 3.02, 0.6, 0.024], [f * 5.1, 0.35, 0.014]], 0.6);
    burst(o, sr, r, { t, d: 0.004, type: 'bp', f0: 1300, q: 0.8, amp: 0.25 });
  }
  saturate(o, 1.8); fade(o, sr, 0, 0.1); normalize(o, 0.8); return o;
}
export function timePickup(sr: number): Buf {
  const r = new Rnd(14), o = make(0.85, sr);
  tick(o, sr, r, 0.001, 1, 0.4); tick(o, sr, r, 0.05, 1.15, 0.45); tick(o, sr, r, 0.094, 1.32, 0.5);
  bell(o, sr, 0.096, 880, 0.3, 0.2); bell(o, sr, 0.165, 1174.7, 0.26, 0.24); fade(o, sr, 0, 0.3); normalize(o, 0.8); return o;
}
export function hit(v: number, sr: number): Buf {
  const r = new Rnd(16 + v), o = make(0.07, sr);
  modes(o, sr, 0.0005, [[1750, 1, 0.0055], [2900, 0.7, 0.004], [4700, 0.35, 0.0025]], 0.7, r.j(1, 0.02));
  burst(o, sr, r, { t: 0.0005, d: 0.0022, type: 'bp', f0: 3100, q: 0.7, amp: 0.4 }); modes(o, sr, 0.0005, [[520, 0.7, 0.007]], 0.5);
  fade(o, sr, 0, 0.03); normalize(o, 0.85); return o;
}
/** Hard crack, then a clean steel ping two octaves above the hitmarker's body. */
export function headshot(sr: number): Buf {
  const r = new Rnd(18), o = make(0.7, sr);
  blast(o, sr, 0.0005, 0.0004, 0.5); burst(o, sr, r, { t: 0.0005, d: 0.0045, type: 'bp', f0: 2300, q: 0.6, amp: 0.7 });
  thunk(o, sr, r, 0.0005, 190, 0.6);
  modes(o, sr, 0.0008, [[2093, 1, 0.13], [2099, 0.6, 0.12], [3322, 0.5, 0.085], [4186, 0.42, 0.07], [5587, 0.28, 0.045], [7902, 0.14, 0.025]], 0.42);
  modes(o, sr, 0.0008, [[1046.5, 0.4, 0.05]], 0.4);
  saturate(o, 1.3); fade(o, sr, 0, 0.3); normalize(o, 0.92); return o;
}
export function kill(sr: number): Buf {
  const r = new Rnd(20), o = make(1.15, sr);
  sweep(o, sr, { t: 0.001, f0: 170, f1: 48, tf: 0.035, d: 0.11, amp: 0.9, h2: 0.3 }); burst(o, sr, r, { t: 0.001, d: 0.012, type: 'bp', f0: 900, q: 0.6, amp: 0.45 });
  tick(o, sr, r, 0.001, 0.8, 0.8); tick(o, sr, r, 0.085, 0.62, 0.9);
  bell(o, sr, 0.086, 293.7, 0.5, 0.26, 1.1); bell(o, sr, 0.086, 440, 0.24, 0.2, 0.8);
  saturate(o, 1.5); fade(o, sr, 0, 0.45); normalize(o, 0.92); return o;
}
export const STEAL_LAND = 0.78;
/** The signature. Their seconds rush backwards through you, then land on your wrist as one warm bell. */
export function steal(sr: number): Buf {
  const r = new Rnd(22), L = STEAL_LAND, o = make(2.5, sr);
  // Written forwards as a clock slowing and falling in pitch, then reversed: each tick swells into its own attack.
  const rev = make(L, sr); let t = 0.004, dt = 0.02;
  for (let i = 0; t < L - 0.03; i++) {
    const u = t / L, p = 1.5 - 0.75 * u, a = 0.85 * Math.pow(1 - u, 1.1) + 0.12;
    modes(rev, sr, t, [[1480, 0.7, 0.03], [2650, 1, 0.022], [4120, 0.6, 0.014], [430, 0.5, 0.05], [740, 0.4, 0.035]], a * 0.4, p);
    burst(rev, sr, r, { t, d: 0.012, type: 'bp', f0: 3600 * p, q: 0.9, amp: a * 0.14 }); t += dt; dt *= 1.13;
  }
  burst(rev, sr, r, { t: 0, d: 0.2, type: 'bp', f0: 3400, f1: 420, tf: 0.24, q: 1.4, amp: 0.26 });
  sweep(rev, sr, { t: 0, f0: 440, f1: 110, tf: 0.3, d: 0.22, amp: 0.2, h2: 0.4 });
  reverse(rev); add(o, rev, 0, 0.8);
  // landing
  thunk(o, sr, r, L, 88, 0.75); tick(o, sr, r, L, 0.85, 0.7);
  bell(o, sr, L, 293.7, 0.42, 0.62, 0.7); bell(o, sr, L + 0.004, 440, 0.3, 0.55, 0.7); bell(o, sr, L + 0.012, 587.3, 0.34, 0.5, 0.75); bell(o, sr, L + 0.09, 880, 0.1, 0.4, 0.5);
  room(o, sr, 0.28, 17); saturate(o, 1.2); fade(o, sr, 0.002, 0.9); normalize(o, 0.92); return o;
}
/** Your clock runs out: the beat stretches, sinks, and the last tock does not get an answer. */
export function death(sr: number): Buf {
  const r = new Rnd(24), o = make(3.4, sr); let t = 0.02, dt = 0.075;
  thunk(o, sr, r, 0.001, 70, 0.8); burst(o, sr, r, { t: 0.001, d: 0.03, type: 'bp', f0: 500, q: 0.7, amp: 0.35 });
  for (let i = 0; i < 11; i++) { const p = 1.02 - i * 0.052; tick(o, sr, r, t, p, 0.75 - i * 0.012, 0.8 + i * 0.09); modes(o, sr, t + dt * 0.45, TICK, 0.14, p * 0.72); t += dt; dt *= 1.2; }
  sweep(o, sr, { t: 0.02, a: 0.06, f0: 300, f1: 52, tf: 0.62, d: 0.75, amp: 0.24, h2: 0.5 }); // mainspring letting go
  burst(o, sr, r, { t: 0.02, a: 0.05, d: 0.5, type: 'bp', f0: 1500, f1: 240, tf: 0.5, q: 2.5, amp: 0.09, grain: 0.7, grainRate: 160 });
  thunk(o, sr, r, t, 58, 1); tick(o, sr, r, t, 0.42, 1, 1.8); sweep(o, sr, { t, f0: 84, f1: 36, tf: 0.1, d: 0.32, amp: 0.7, h2: 0.35 });
  bell(o, sr, t, 146.8, 0.16, 0.45, 0.6);
  room(o, sr, 0.3, 21); saturate(o, 1.4); fade(o, sr, 0, 0.8); normalize(o, 0.92); return o;
}
export function lowTime(sr: number): Buf { const r = new Rnd(26), o = make(0.2, sr); tick(o, sr, r, 0.0005, 0.86, 1, 1.7); thunk(o, sr, r, 0.0005, 150, 0.32); fade(o, sr, 0, 0.08); normalize(o, 0.9); return o; }

export function heal(sr: number): Buf {
  const r = new Rnd(28), o = make(1.2, sr);
  cloth(o, sr, r, 0, 0.16, 0.26, 1700); cloth(o, sr, r, 0.17, 0.2, 0.2, 1300); thunk(o, sr, r, 0.3, 160, 0.2);
  bell(o, sr, 0.34, 440, 0.2, 0.3, 0.4); bell(o, sr, 0.46, 659.3, 0.2, 0.32, 0.4);
  burst(o, sr, r, { t: 0.32, a: 0.12, d: 0.14, type: 'bp', f0: 1400, f1: 2400, tf: 0.2, q: 0.9, amp: 0.05 }); fade(o, sr, 0, 0.4); normalize(o, 0.8); return o;
}
export function adren(sr: number): Buf {
  const r = new Rnd(30), o = make(1.5, sr);
  tick(o, sr, r, 0.001, 0.9, 0.7); burst(o, sr, r, { t: 0.02, a: 0.01, d: 0.07, type: 'bp', f0: 5200, f1: 2600, tf: 0.08, q: 0.8, amp: 0.3 });
  for (const [t, a] of [[0.2, 0.9], [0.33, 0.6], [0.62, 1], [0.74, 0.7]]) { thunk(o, sr, r, t, 58, a); }
  const up = make(0.7, sr); burst(up, sr, r, { d: 0.22, type: 'bp', f0: 3800, f1: 500, tf: 0.22, q: 1.6, amp: 0.3 }); sweep(up, sr, { f0: 660, f1: 165, tf: 0.25, d: 0.2, amp: 0.22, h2: 0.5 }); reverse(up); add(o, up, Math.round(0.04 * sr), 0.8);
  bell(o, sr, 0.745, 587.3, 0.14, 0.22, 1); saturate(o, 1.6); fade(o, sr, 0, 0.5); normalize(o, 0.9); return o;
}
export function pulse(sr: number): Buf {
  const o = make(2.6, sr);
  for (const [t, a] of [[0.001, 1], [0.42, 0.36], [0.84, 0.15], [1.26, 0.06]]) {
    sweep(o, sr, { t, a: 0.003, f0: 1244, f1: 1108, tf: 0.12, d: 0.17, amp: a * 0.55, h2: 0.12 }); sweep(o, sr, { t, a: 0.003, f0: 1250, f1: 1111, tf: 0.12, d: 0.26, amp: a * 0.35 });
    sweep(o, sr, { t, a: 0.002, f0: 300, f1: 92, tf: 0.05, d: 0.09, amp: a * 0.6, h2: 0.3 });
  }
  room(o, sr, 0.4, 23); fade(o, sr, 0, 0.9); normalize(o, 0.85); return o;
}
export function riftStart(sr: number): Buf {
  const r = new Rnd(34), o = make(4.2, sr), L = 1.1, up = make(L, sr);
  burst(up, sr, r, { d: 0.32, type: 'bp', f0: 1800, f1: 180, tf: 0.35, q: 1, amp: 0.4 });
  modes(up, sr, 0, [[73.4, 1, 0.5], [110, 0.7, 0.45], [147, 0.6, 0.4], [293, 0.4, 0.3], [441, 0.25, 0.25]], 0.4); reverse(up); add(o, up, 0, 0.75);
  modes(o, sr, L, [[55, 1, 1.1], [73.4, 0.9, 1.2], [110.6, 0.8, 1], [147.2, 0.7, 0.9], [205, 0.4, 0.7], [311, 0.35, 0.6], [463, 0.42, 0.5], [698, 0.32, 0.36], [1130, 0.2, 0.22], [1850, 0.08, 0.1]], 0.42, 1, 0.003);
  sweep(o, sr, { t: L, f0: 120, f1: 38, tf: 0.08, d: 0.35, amp: 0.8, h2: 0.3 }); burst(o, sr, r, { t: L, d: 0.03, d2: 0.2, mix2: 0.2, f0: 3000, f1: 400, tf: 0.05, amp: 0.35 });
  for (let i = 0; i < 6; i++) tick(o, sr, r, L + 0.5 * i, i & 1 ? 0.55 : 0.66, 0.34 * Math.pow(0.8, i), 1.8);
  room(o, sr, 0.35, 29); saturate(o, 1.7); eq(o, sr, 'hp', 32); fade(o, sr, 0.004, 1.4); normalize(o, 0.92); return o;
}
export function airdrop(sr: number): Buf {
  const r = new Rnd(36), o = make(2.4, sr);
  // field radio: squelch, two beacon tones, squelch
  for (const t of [0, 0.62]) burst(o, sr, r, { t, a: 0.004, d: 0.025, type: 'bp', f0: 2100, q: 0.8, amp: 0.25 });
  for (const [t, f] of [[0.05, 740], [0.21, 988], [0.41, 740]]) sweep(o, sr, { t, a: 0.006, f0: f, f1: f, tf: 1, d: 0.06, amp: 0.4, h2: 0.35 });
  const radio = o.slice(); eq(radio, sr, 'hp', 520); eq(radio, sr, 'lp', 2900); saturate(radio, 2.4); o.set(radio); for (let i = 0; i < o.length; i++) o[i] *= 0.4;
  // the load leaving the ramp: rush of air, canopy cracking open
  burst(o, sr, r, { t: 0.55, a: 0.42, d: 0.2, type: 'bp', f0: 260, f1: 1300, tf: 0.4, q: 0.8, amp: 0.3 });
  thunk(o, sr, r, 1.16, 66, 0.9); burst(o, sr, r, { t: 1.16, a: 0.004, d: 0.07, d2: 0.24, mix2: 0.3, f0: 2600, f1: 380, tf: 0.07, amp: 0.5 }); cloth(o, sr, r, 1.18, 0.5, 0.16, 900);
  roll(o, sr, r, { t: 1.18, decay: 0.4, f0: 900, f1: 260, tf: 0.3, amp: 0.08, lumps: 6, floor: 0.2 });
  fade(o, sr, 0.001, 0.8); normalize(o, 0.88); return o;
}
export function spawn(sr: number): Buf {
  const r = new Rnd(38), o = make(1.7, sr);
  burst(o, sr, r, { a: 0.24, d: 0.05, type: 'bp', f0: 380, f1: 1500, tf: 0.25, q: 0.8, amp: 0.3 });
  thunk(o, sr, r, 0.27, 60, 0.9); burst(o, sr, r, { t: 0.27, a: 0.003, d: 0.06, d2: 0.2, mix2: 0.3, f0: 3000, f1: 420, tf: 0.06, amp: 0.5 }); cloth(o, sr, r, 0.3, 0.4, 0.16, 950);
  tick(o, sr, r, 0.62, 1, 0.6, 1.3); tick(o, sr, r, 0.87, 0.8, 0.6, 1.3); bell(o, sr, 0.62, 587.3, 0.16, 0.36, 0.7);
  saturate(o, 1.4); eq(o, sr, 'hp', 40); fade(o, sr, 0.001, 0.5); normalize(o, 0.9); return o;
}
