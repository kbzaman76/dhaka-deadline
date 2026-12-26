/** Gunshots. Each gun is a stack of layers: blast pulse, crack, air burst, tuned body, sub, action, then drive and EQ. */
import { add, blast, burst, diffuse, dull, eq, fade, make, modes, normalize, peak, roll, room, saturate, sweep, Rnd, Svf, type Buf, type Burst, type Mode, type Roll } from './dsp';

type GunId = 1 | 2 | 3 | 4 | 5 | 6 | 7;
interface Clank { t: number; m: Mode[]; amp: number; n: number } // n: contact noise amount
interface Gun {
  len: number; // body length, s
  tau: number; blast: number; // muzzle pressure pulse
  crack: [amp: number, hp: number, d: number]; // supersonic / broadband edge
  snap?: number; // N-wave, for supersonic rounds
  air: Omit<Burst, 't'>;
  body: Omit<Burst, 't'>[];
  sub: [f0: number, f1: number, tf: number, d: number, amp: number];
  ground: [t: number, amp: number]; // first bounce off the ground
  clank: Clank[];
  drive: number; asym: number;
  mass: number; // level of everything after the edge, edge = 1
  dark: [fc: number, tau: number]; // where the top end settles, and how fast
  eq: [Parameters<typeof eq>[2], number, number, number][];
  tail: { len: number; slaps: [t: number, g: number, fc: number][]; roll: Omit<Roll, 't'>; low: Omit<Roll, 't'> };
  far: { len: number; fc: number; slaps: [number, number, number][]; roll: Omit<Roll, 't'>; low: Omit<Roll, 't'>; body: number };
}

// Ringing parts, tuned by hand to steel of different sizes.
const SLIDE: Mode[] = [[2140, 1, 0.006], [3370, 0.8, 0.005], [5120, 0.6, 0.004], [7480, 0.35, 0.003]];
const BOLT: Mode[] = [[1180, 0.7, 0.012], [1930, 1, 0.011], [3090, 0.8, 0.009], [4760, 0.5, 0.006], [6900, 0.3, 0.004]];
const HEAVY: Mode[] = [[640, 0.9, 0.018], [1120, 1, 0.016], [1870, 0.8, 0.013], [2950, 0.6, 0.01], [4400, 0.35, 0.007]];

export const GUNS: Record<GunId, Gun> = {
  // Doel 9: a tight dry snap, almost no low end, slide chatter right behind it.
  1: {
    len: 0.3, tau: 0.00034, blast: 0.95, crack: [0.45, 2900, 0.0028],
    air: { d: 0.009, d2: 0.034, mix2: 0.2, f0: 12000, f1: 1100, tf: 0.012, amp: 0.42 },
    body: [{ type: 'bp', f0: 1450, f1: 900, tf: 0.02, q: 1.3, d: 0.017, amp: 0.34 }, { type: 'bp', f0: 620, f1: 430, tf: 0.02, q: 1.2, d: 0.024, amp: 0.3 }],
    sub: [230, 95, 0.014, 0.026, 0.42], ground: [0.0032, 0.4],
    clank: [{ t: 0.021, m: SLIDE, amp: 0.11, n: 0.05 }, { t: 0.052, m: SLIDE, amp: 0.15, n: 0.07 }],
    drive: 1.9, asym: 0.12, mass: 0.62, dark: [1300, 0.022], eq: [['hp', 70, 0.7, 0], ['peak', 1700, 0.9, 2.5]],
    tail: { len: 0.75, slaps: [[0.045, 0.2, 2600], [0.118, 0.13, 1900]], roll: { decay: 0.17, f0: 3400, f1: 700, tf: 0.12, amp: 0.13, lumps: 5, floor: 0.25 }, low: { decay: 0.15, f0: 260, f1: 160, tf: 0.2, amp: 0.05, lumps: 3, floor: 0.3 } },
    far: { len: 1.1, fc: 2100, body: 1, slaps: [[0.07, 0.34, 1300], [0.19, 0.24, 900], [0.36, 0.13, 700]], roll: { decay: 0.25, f0: 1500, f1: 450, tf: 0.25, amp: 0.1, lumps: 7, floor: 0.2 }, low: { decay: 0.2, f0: 240, f1: 140, tf: 0.2, amp: 0.05, lumps: 3, floor: 0.2 } },
  },
  // Bichhu: light and nervous. Short enough that 14 rounds a second stay separate; the bolt is half the sound.
  2: {
    len: 0.24, tau: 0.0003, blast: 0.8, crack: [0.42, 3600, 0.0022],
    air: { d: 0.0075, d2: 0.026, mix2: 0.22, f0: 9500, f1: 1000, tf: 0.01, amp: 0.4 },
    body: [{ type: 'bp', f0: 980, f1: 700, tf: 0.015, q: 1.5, d: 0.017, amp: 0.42 }, { type: 'bp', f0: 2300, f1: 1600, tf: 0.02, q: 2, d: 0.012, amp: 0.2 }, { type: 'bp', f0: 380, q: 1.1, d: 0.02, amp: 0.24 }],
    sub: [200, 88, 0.012, 0.022, 0.4], ground: [0.0028, 0.35],
    clank: [{ t: 0.015, m: SLIDE, amp: 0.16, n: 0.09 }, { t: 0.036, m: BOLT, amp: 0.2, n: 0.1 }],
    drive: 2.1, asym: 0.1, mass: 0.66, dark: [1500, 0.02], eq: [['hp', 75, 0.7, 0], ['peak', 1050, 1, 2.5]],
    tail: { len: 0.7, slaps: [[0.038, 0.17, 2200], [0.1, 0.11, 1600]], roll: { decay: 0.14, f0: 2800, f1: 600, tf: 0.12, amp: 0.12, lumps: 5, floor: 0.25 }, low: { decay: 0.14, f0: 260, f1: 160, tf: 0.2, amp: 0.05, lumps: 3, floor: 0.3 } },
    far: { len: 0.9, fc: 1900, body: 1, slaps: [[0.06, 0.28, 1200], [0.16, 0.2, 900], [0.31, 0.1, 700]], roll: { decay: 0.2, f0: 1400, f1: 450, tf: 0.2, amp: 0.08, lumps: 6, floor: 0.2 }, low: { decay: 0.16, f0: 240, f1: 140, tf: 0.2, amp: 0.045, lumps: 3, floor: 0.2 } },
  },
  // Gorjon 12: a wide boom. Slower pulse, most energy between 60 and 600 Hz, a long throaty burst.
  3: {
    len: 0.62, tau: 0.0014, blast: 1, crack: [0.4, 2000, 0.005],
    air: { d: 0.034, d2: 0.085, mix2: 0.3, f0: 7500, f1: 1500, tf: 0.03, amp: 0.62 },
    body: [{ type: 'bp', f0: 420, f1: 210, tf: 0.05, q: 0.9, d: 0.075, amp: 0.62 }, { type: 'bp', f0: 900, f1: 520, tf: 0.04, q: 1.1, d: 0.04, amp: 0.36 }, { type: 'bp', f0: 1700, f1: 1100, tf: 0.05, q: 0.8, d: 0.045, amp: 0.26 }],
    sub: [185, 72, 0.028, 0.045, 0.6], ground: [0.0045, 0.4],
    clank: [{ t: 0.034, m: HEAVY, amp: 0.05, n: 0.02 }],
    drive: 2.6, asym: 0.16, mass: 0.66, dark: [1050, 0.06], eq: [['hp', 52, 0.7, 0], ['peak', 280, 0.8, 3.5], ['peak', 1500, 0.8, 2]],
    tail: { len: 1.4, slaps: [[0.055, 0.24, 1500], [0.15, 0.17, 1100], [0.29, 0.09, 800]], roll: { decay: 0.3, f0: 2200, f1: 380, tf: 0.16, amp: 0.17, lumps: 7, floor: 0.25 }, low: { decay: 0.34, f0: 210, f1: 110, tf: 0.3, amp: 0.12, lumps: 4, floor: 0.35 } },
    far: { len: 1.8, fc: 1100, body: 1, slaps: [[0.09, 0.42, 800], [0.24, 0.3, 600], [0.46, 0.17, 500]], roll: { decay: 0.42, f0: 1000, f1: 300, tf: 0.3, amp: 0.13, lumps: 9, floor: 0.2 }, low: { decay: 0.4, f0: 190, f1: 95, tf: 0.3, amp: 0.13, lumps: 5, floor: 0.25 } },
  },
  // Bagh-47: the bark. Two loud vocal bands near 480 and 1150 Hz, hard drive, loose stamped-steel receiver.
  4: {
    len: 0.4, tau: 0.00062, blast: 1, crack: [0.55, 2600, 0.0036], snap: 0.5,
    air: { d: 0.017, d2: 0.058, mix2: 0.24, f0: 11500, f1: 650, tf: 0.017, amp: 0.5 },
    body: [{ type: 'bp', f0: 640, f1: 410, tf: 0.03, q: 1.5, d: 0.04, amp: 0.62 }, { type: 'bp', f0: 1350, f1: 950, tf: 0.025, q: 1.7, d: 0.024, amp: 0.42 }, { type: 'bp', f0: 230, q: 0.9, d: 0.045, amp: 0.3 }],
    sub: [185, 64, 0.02, 0.036, 0.7], ground: [0.0036, 0.5],
    clank: [{ t: 0.024, m: BOLT, amp: 0.12, n: 0.05 }, { t: 0.061, m: BOLT, amp: 0.17, n: 0.08 }],
    drive: 2.7, asym: 0.18, mass: 0.68, dark: [950, 0.028], eq: [['hp', 42, 0.7, 0], ['peak', 520, 1.2, 2], ['peak', 1180, 1.2, 3.5], ['peak', 3200, 0.8, 1.5]],
    tail: { len: 1.15, slaps: [[0.05, 0.22, 2300], [0.132, 0.15, 1600], [0.25, 0.07, 1100]], roll: { decay: 0.25, f0: 3000, f1: 520, tf: 0.15, amp: 0.15, lumps: 7, floor: 0.25 }, low: { decay: 0.25, f0: 240, f1: 130, tf: 0.25, amp: 0.08, lumps: 4, floor: 0.3 } },
    far: { len: 1.6, fc: 1700, body: 1, slaps: [[0.08, 0.38, 1100], [0.21, 0.27, 800], [0.4, 0.15, 600]], roll: { decay: 0.36, f0: 1400, f1: 380, tf: 0.3, amp: 0.11, lumps: 9, floor: 0.2 }, low: { decay: 0.32, f0: 220, f1: 120, tf: 0.3, amp: 0.08, lumps: 4, floor: 0.25 } },
  },
  // Chil DMR: a whip crack. Bright, clean, fast, then a long open ring-out.
  5: {
    len: 0.45, tau: 0.00048, blast: 1, crack: [0.66, 3000, 0.0045], snap: 0.85,
    air: { d: 0.015, d2: 0.062, mix2: 0.18, f0: 14000, f1: 900, tf: 0.021, amp: 0.55 },
    body: [{ type: 'bp', f0: 1900, f1: 1150, tf: 0.03, q: 1.4, d: 0.026, amp: 0.4 }, { type: 'bp', f0: 760, f1: 480, tf: 0.03, q: 1.2, d: 0.036, amp: 0.42 }],
    sub: [200, 60, 0.018, 0.042, 0.6], ground: [0.0034, 0.42],
    clank: [{ t: 0.03, m: BOLT, amp: 0.07, n: 0.03 }, { t: 0.074, m: SLIDE, amp: 0.12, n: 0.05 }],
    drive: 2, asym: 0.12, mass: 0.62, dark: [950, 0.03], eq: [['hp', 45, 0.7, 0], ['peak', 2600, 0.8, 3]],
    tail: { len: 1.7, slaps: [[0.065, 0.24, 3000], [0.17, 0.18, 2200], [0.33, 0.11, 1500], [0.55, 0.05, 1000]], roll: { decay: 0.4, f0: 3800, f1: 620, tf: 0.22, amp: 0.15, lumps: 9, floor: 0.22 }, low: { decay: 0.34, f0: 240, f1: 130, tf: 0.3, amp: 0.07, lumps: 5, floor: 0.3 } },
    far: { len: 2.1, fc: 2400, body: 1, slaps: [[0.1, 0.38, 1500], [0.26, 0.29, 1000], [0.49, 0.18, 750], [0.8, 0.08, 550]], roll: { decay: 0.52, f0: 1800, f1: 420, tf: 0.35, amp: 0.11, lumps: 12, floor: 0.16 }, low: { decay: 0.4, f0: 220, f1: 120, tf: 0.3, amp: 0.07, lumps: 5, floor: 0.25 } },
  },
  // Shokun .50: a cannon. Slow heavy pulse, chest-deep drop, echo that keeps rolling for seconds.
  6: {
    len: 0.95, tau: 0.0021, blast: 1.1, crack: [0.9, 2600, 0.0075], snap: 1.1,
    air: { d: 0.042, d2: 0.16, mix2: 0.26, f0: 12000, f1: 340, tf: 0.03, amp: 0.62 },
    body: [{ type: 'bp', f0: 420, f1: 130, tf: 0.05, q: 0.8, d: 0.09, amp: 0.5 }, { type: 'bp', f0: 1500, f1: 700, tf: 0.03, q: 1, d: 0.03, amp: 0.4 }, { type: 'lp', f0: 120, d: 0.17, amp: 0.6 }],
    sub: [140, 36, 0.045, 0.105, 1.05], ground: [0.0052, 0.45],
    clank: [],
    drive: 3, asym: 0.18, mass: 0.7, dark: [330, 0.038], eq: [['hp', 26, 0.7, 0], ['ls', 85, 0.7, 4], ['peak', 360, 0.8, -1.5], ['peak', 2400, 0.7, 2.5]],
    tail: { len: 3, slaps: [[0.075, 0.3, 1900], [0.2, 0.24, 1400], [0.41, 0.17, 1000], [0.72, 0.11, 700], [1.15, 0.06, 500]], roll: { decay: 0.78, f0: 2600, f1: 300, tf: 0.3, amp: 0.19, lumps: 15, floor: 0.2 }, low: { decay: 0.85, f0: 170, f1: 75, tf: 0.6, amp: 0.17, lumps: 8, floor: 0.3 } },
    far: { len: 3.4, fc: 1700, body: 1, slaps: [[0.13, 0.27, 1000], [0.33, 0.24, 760], [0.62, 0.19, 560], [1.02, 0.13, 440], [1.52, 0.08, 350]], roll: { decay: 0.95, f0: 1100, f1: 240, tf: 0.5, amp: 0.13, lumps: 18, floor: 0.16 }, low: { decay: 0.95, f0: 160, f1: 70, tf: 0.6, amp: 0.15, lumps: 9, floor: 0.25 } },
  },
  // Toofan: an AK's bigger, slower-voiced brother. Chugging low mids with the belt and links jangling.
  7: {
    len: 0.42, tau: 0.00085, blast: 1, crack: [0.42, 2300, 0.0036], snap: 0.3,
    air: { d: 0.02, d2: 0.06, mix2: 0.24, f0: 8800, f1: 480, tf: 0.016, amp: 0.5 },
    body: [{ type: 'bp', f0: 410, f1: 270, tf: 0.03, q: 1.3, d: 0.046, amp: 0.7 }, { type: 'bp', f0: 860, f1: 620, tf: 0.03, q: 1.5, d: 0.028, amp: 0.42 }, { type: 'lp', f0: 170, d: 0.05, amp: 0.36 }],
    sub: [155, 54, 0.02, 0.042, 0.85], ground: [0.004, 0.32],
    clank: [{ t: 0.017, m: SLIDE, amp: 0.09, n: 0.05 }, { t: 0.031, m: HEAVY, amp: 0.17, n: 0.06 }, { t: 0.046, m: SLIDE, amp: 0.1, n: 0.06 }, { t: 0.058, m: HEAVY, amp: 0.18, n: 0.07 }, { t: 0.069, m: SLIDE, amp: 0.08, n: 0.04 }],
    drive: 2.9, asym: 0.2, mass: 0.6, dark: [420, 0.022], eq: [['hp', 36, 0.7, 0], ['peak', 210, 0.8, 4], ['peak', 1050, 0.9, -3], ['peak', 3400, 0.9, 1.5]],
    tail: { len: 1.25, slaps: [[0.055, 0.23, 1900], [0.145, 0.16, 1300], [0.28, 0.08, 900]], roll: { decay: 0.28, f0: 2400, f1: 430, tf: 0.15, amp: 0.15, lumps: 7, floor: 0.25 }, low: { decay: 0.3, f0: 220, f1: 115, tf: 0.25, amp: 0.1, lumps: 4, floor: 0.3 } },
    far: { len: 1.7, fc: 1350, body: 1, slaps: [[0.085, 0.4, 900], [0.225, 0.28, 700], [0.43, 0.16, 520]], roll: { decay: 0.38, f0: 1150, f1: 330, tf: 0.3, amp: 0.12, lumps: 9, floor: 0.2 }, low: { decay: 0.36, f0: 200, f1: 105, tf: 0.3, amp: 0.1, lumps: 4, floor: 0.25 } },
  },
};

const T0 = 0.0006;

/** The first few hundred milliseconds, heard close and dry. */
export function gunBody(id: number, v: number, sr: number, bright = 1): Buf {
  const g = GUNS[id as GunId], r = new Rnd(id * 131 + v * 17 + 5), out = make(g.len, sr), edge = make(0.045, sr);
  const p = r.j(1, 0.045), t2 = r.j(1, 0.08); // per-variant pitch and timing
  // 1. mass: air, tuned bands and thump, driven hard, then closing down like a door
  burst(out, sr, r, { ...g.air, t: T0, a: 0.0004, f0: g.air.f0 * p, d: r.j(g.air.d, 0.1) });
  for (const b of g.body) burst(out, sr, r, { ...b, t: T0, a: 0.0012, f0: b.f0 * p * r.j(1, 0.03), f1: (b.f1 ?? b.f0) * p, d: r.j(b.d, 0.1), amp: r.j(b.amp, 0.1) });
  const s = g.sub; sweep(out, sr, { t: T0, a: 0.0015, f0: s[0] * p, f1: s[1], tf: s[2], d: r.j(s[3], 0.08), amp: s[4], h2: 0.25 });
  saturate(out, g.drive, g.asym);
  const lp = new Svf(sr, 18000, 0.6), dt = g.dark[1] * sr;
  for (let i = 0; i < out.length; i++) { if ((i & 15) === 0) lp.set(g.dark[0] + (18000 - g.dark[0]) * Math.exp(-i / dt), 0.6); lp.run(out[i]); out[i] = lp.lp; }
  normalize(out, g.mass);
  // 2. edge: pressure pulse, N-wave, broadband crack, and the same again off the ground a few ms later
  blast(edge, sr, T0, r.j(g.tau, 0.08), g.blast);
  if (g.snap) { blast(edge, sr, T0 + 0.0009 * t2, 0.00016, g.snap, 0.9); blast(edge, sr, T0 + 0.00125 * t2, 0.00016, -g.snap * 0.8, 0.9); }
  burst(edge, sr, r, { t: T0, a: 0.00005, d: g.crack[2], type: 'hp', f0: g.crack[1] * p, amp: g.crack[0] * r.j(1, 0.12) * bright });
  add(edge, dull(edge, sr, 3200), Math.round(g.ground[0] * t2 * sr), -g.ground[1]);
  eq(edge, sr, 'hs', 6500, 0.7, -5); eq(edge, sr, 'peak', 1100, 0.7, 3);
  saturate(edge, 1.7, 0.05); fade(edge, sr, 0, 0.012); normalize(edge, 1);
  add(out, edge, 0, 1);
  // 3. action, clean on top
  for (const c of g.clank) {
    const t = c.t * r.j(1, 0.07), a = c.amp * r.j(1, 0.2);
    modes(out, sr, t, c.m, a, r.j(1, 0.03));
    burst(out, sr, r, { t, d: 0.0035, type: 'bp', f0: 3600 * p, q: 0.8, amp: c.n });
  }
  for (const [ty, f, q, d] of g.eq) eq(out, sr, ty, f, q, d);
  fade(out, sr, 0, g.len * 0.35);
  normalize(out, 0.97);
  return out;
}

/** What comes back from the land: slaps off walls, then lumpy rolling air. */
export function gunTail(id: number, v: number, sr: number): Buf {
  const g = GUNS[id as GunId], r = new Rnd(id * 977 + v * 31 + 3), T = g.tail, out = make(T.len, sr);
  const src = gunBody(id, v + 1, sr);
  for (const [t, a, fc] of T.slaps) add(out, dull(src, sr, fc, 2), Math.round(t * r.j(1, 0.16) * sr), a * r.j(1, 0.2) * 2);
  diffuse(out, sr, 7.1, 0.55); diffuse(out, sr, 13.7, 0.5); diffuse(out, sr, 23.3, 0.45);
  roll(out, sr, r, { ...T.roll, t: 0.012, amp: T.roll.amp * 1.15 });
  roll(out, sr, r, { ...T.low, t: 0.02, hp: 40 });
  eq(out, sr, 'hp', 45, 0.7);
  fade(out, sr, 0.004, T.len * 0.4);
  return out;
}

/** The same shot from across the island: no edge, the land louder than the gun. */
export function gunFar(id: number, v: number, sr: number): Buf {
  const g = GUNS[id as GunId], r = new Rnd(id * 577 + v * 43 + 9), F = g.far, out = make(F.len, sr);
  const src = gunBody(id, v, sr, 0.8), near = dull(src, sr, F.fc, 2);
  eq(near, sr, 'peak', 700, 0.8, 2);
  const k = 0.9 / Math.max(0.05, peak(near)); for (let i = 0; i < near.length; i++) near[i] *= k;
  add(out, near, Math.round(0.002 * sr), 0.8 * F.body);
  diffuse(out, sr, 3.1, 0.35);
  const back = make(F.len, sr);
  for (const [t, a, fc] of F.slaps) add(back, dull(near, sr, fc, 2), Math.round(t * r.j(1, 0.18) * sr), a * r.j(1, 0.25) * 2.1);
  diffuse(back, sr, 9.7, 0.6); diffuse(back, sr, 17.9, 0.55); diffuse(back, sr, 31.3, 0.5);
  add(out, back, 0, 1);
  roll(out, sr, r, { ...F.roll, t: 0.015, amp: F.roll.amp * 1.2 });
  roll(out, sr, r, { ...F.low, t: 0.02, hp: 40 });
  eq(out, sr, 'hp', 48, 0.7);
  fade(out, sr, 0.001, F.len * 0.45);
  normalize(out, 0.9);
  return out;
}

/** Pump of the shotgun (3) and bolt of the .50 (6), played a beat after the shot. */
export function gunAction(id: number, sr: number): Buf {
  const r = new Rnd(id * 7 + 1);
  const big = id === 6, out = make(big ? 0.95 : 0.5, sr);
  const slideNoise = (t: number, len: number, f0: number, f1: number, a: number) =>
    burst(out, sr, r, { t, a: len * 0.55, d: len * 0.22, type: 'bp', f0, f1, tf: len, q: 1.3, amp: a, grain: 0.55, grainRate: 700 });
  const hit = (t: number, m: Mode[], a: number, sc: number, low: number) => {
    modes(out, sr, t, m, a, sc);
    modes(out, sr, t, [[low, 1, 0.016], [low * 2.3, 0.5, 0.01]], a * 0.9);
    burst(out, sr, r, { t, d: 0.004, type: 'bp', f0: 2600 * sc, q: 0.7, amp: a * 0.55 });
    burst(out, sr, r, { t: t + 0.001, d: 0.018, type: 'bp', f0: 1100 * sc, q: 0.9, amp: a * 0.16 });
  };
  if (!big) {
    slideNoise(0.0, 0.085, 1700, 2600, 0.13); hit(0.09, HEAVY, 0.4, 1.05, 260);
    slideNoise(0.175, 0.075, 2500, 1600, 0.13); hit(0.255, HEAVY, 0.55, 0.88, 205); modes(out, sr, 0.272, SLIDE, 0.12, 0.8);
  } else {
    hit(0.0, BOLT, 0.3, 0.92, 330); slideNoise(0.05, 0.12, 1300, 2300, 0.12); hit(0.185, HEAVY, 0.42, 0.95, 230);
    modes(out, sr, 0.3, [[3950, 0.7, 0.05], [5630, 0.5, 0.04], [7800, 0.25, 0.03]], 0.12); // spent case
    slideNoise(0.4, 0.11, 2100, 1250, 0.12); hit(0.53, HEAVY, 0.5, 0.86, 190); hit(0.63, BOLT, 0.4, 0.85, 270);
    modes(out, sr, 0.66, [[4100, 0.6, 0.045], [5880, 0.4, 0.035]], 0.08);
  }
  eq(out, sr, 'hp', 110, 0.7); room(out, sr, 0.2, 5); fade(out, sr, 0.001, 0.08); normalize(out, 0.9);
  return out;
}
