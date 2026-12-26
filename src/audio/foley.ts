/** Physical sounds: feet, cloth, weapon handling, throwables, wood, water, explosions. */
import { add, blast, burst, diffuse, dull, eq, fade, make, modes, normalize, roll, room, saturate, sweep, Rnd, type Buf, type Burst, type Mode } from './dsp';

export type StepSurf = 'grass' | 'dirt' | 'sand' | 'road' | 'concrete' | 'brick' | 'metal' | 'wood' | 'water';
export const STEP_SURFS: StepSurf[] = ['grass', 'dirt', 'sand', 'road', 'concrete', 'brick', 'metal', 'wood', 'water'];

const bubble = (o: Buf, sr: number, t: number, f: number, a: number) => sweep(o, sr, { t, f0: f, f1: f * 1.9, tf: 0.03, d: 0.012, a: 0.002, amp: a });
export const cloth = (o: Buf, sr: number, r: Rnd, t: number, len: number, a: number, f = 1500) => {
  burst(o, sr, r, { t, a: len * 0.35, d: len * 0.3, type: 'bp', f0: f, f1: f * 0.65, tf: len, q: 0.6, amp: a, grain: 0.6, grainRate: 420 });
  burst(o, sr, r, { t: t + len * 0.25, a: len * 0.25, d: len * 0.2, type: 'bp', f0: f * 2.6, q: 0.8, amp: a * 0.35, grain: 0.7, grainRate: 300 });
};
export const thunk = (o: Buf, sr: number, r: Rnd, t: number, f: number, a: number, m?: readonly Mode[], ma = 0.5) => {
  sweep(o, sr, { t, f0: f * 1.6, f1: f, tf: 0.008, d: 0.022, amp: a, h2: 0.3 });
  burst(o, sr, r, { t, d: 0.005, type: 'bp', f0: f * 9, q: 0.7, amp: a * 0.5 });
  if (m) modes(o, sr, t, m, a * ma, r.j(1, 0.02));
};
const CLIP: Mode[] = [[1650, 0.8, 0.008], [2740, 1, 0.007], [4350, 0.6, 0.005], [6600, 0.3, 0.003]];
const MAG: Mode[] = [[430, 1, 0.014], [910, 0.9, 0.013], [1710, 0.6, 0.01], [2980, 0.4, 0.006]];
const STEEL: Mode[] = [[780, 0.8, 0.02], [1360, 1, 0.017], [2230, 0.8, 0.012], [3600, 0.5, 0.008], [5400, 0.25, 0.005]];

type Contact = (o: Buf, sr: number, r: Rnd, t: number, a: number) => void;
const b = (o: Buf, sr: number, r: Rnd, t: number, x: Omit<Burst, 't'>, a: number) => burst(o, sr, r, { ...x, t, amp: x.amp * a, f0: r.j(x.f0, 0.1), d: r.j(x.d, 0.15) });
const CONTACT: Record<StepSurf, Contact> = {
  grass(o, sr, r, t, a) {
    b(o, sr, r, t, { d: 0.02, type: 'bp', f0: 170, q: 0.8, amp: 0.4, a: 0.003 }, a);
    b(o, sr, r, t, { a: 0.016, d: 0.034, type: 'bp', f0: 2300, f1: 3600, tf: 0.06, q: 0.7, amp: 0.3, grain: 0.8, grainRate: 900 }, a);
    b(o, sr, r, t + 0.012, { a: 0.02, d: 0.03, type: 'bp', f0: 5200, q: 0.8, amp: 0.12, grain: 0.9, grainRate: 700 }, a);
  },
  dirt(o, sr, r, t, a) {
    b(o, sr, r, t, { a: 0.0015, d: 0.02, type: 'bp', f0: 150, q: 0.8, amp: 0.7 }, a);
    b(o, sr, r, t, { a: 0.001, d: 0.02, type: 'bp', f0: 620, q: 0.8, amp: 0.3 }, a);
    b(o, sr, r, t + 0.004, { a: 0.006, d: 0.03, type: 'bp', f0: 2500, q: 0.7, amp: 0.2, grain: 0.95, grainRate: 600 }, a);
  },
  sand(o, sr, r, t, a) {
    b(o, sr, r, t, { a: 0.006, d: 0.024, type: 'bp', f0: 130, q: 0.8, amp: 0.3 }, a);
    b(o, sr, r, t, { a: 0.018, d: 0.04, type: 'bp', f0: 1150, f1: 650, tf: 0.06, q: 0.6, amp: 0.42, grain: 0.4, grainRate: 2600 }, a);
    b(o, sr, r, t + 0.01, { a: 0.025, d: 0.035, type: 'bp', f0: 4200, q: 0.7, amp: 0.13, grain: 0.5, grainRate: 2400 }, a);
  },
  road(o, sr, r, t, a) {
    b(o, sr, r, t, { a: 0.0004, d: 0.006, type: 'bp', f0: 1500, q: 0.8, amp: 0.6 }, a);
    b(o, sr, r, t, { a: 0.001, d: 0.016, type: 'bp', f0: 210, q: 0.9, amp: 0.7 }, a);
    b(o, sr, r, t + 0.006, { a: 0.004, d: 0.026, type: 'bp', f0: 4300, q: 0.7, amp: 0.13, grain: 0.95, grainRate: 480 }, a);
  },
  concrete(o, sr, r, t, a) {
    b(o, sr, r, t, { a: 0.0003, d: 0.0042, type: 'bp', f0: 2300, q: 0.8, amp: 0.75 }, a);
    b(o, sr, r, t, { a: 0.0006, d: 0.013, type: 'bp', f0: 430, q: 1, amp: 0.6 }, a);
    b(o, sr, r, t, { a: 0.001, d: 0.018, type: 'bp', f0: 140, q: 0.9, amp: 0.4 }, a);
    b(o, sr, r, t + 0.01, { a: 0.012, d: 0.02, type: 'bp', f0: 3300, q: 0.8, amp: 0.08 }, a);
  },
  brick(o, sr, r, t, a) {
    b(o, sr, r, t, { a: 0.0003, d: 0.0038, type: 'bp', f0: 1750, q: 1, amp: 0.7 }, a);
    modes(o, sr, t, [[510, 0.6, 0.012], [835, 0.8, 0.011], [1290, 0.4, 0.007]], a * 0.5, r.j(1, 0.09));
    b(o, sr, r, t, { a: 0.001, d: 0.016, type: 'bp', f0: 180, q: 0.9, amp: 0.4 }, a);
    b(o, sr, r, t + 0.006, { a: 0.004, d: 0.03, type: 'bp', f0: 3100, q: 0.9, amp: 0.16, grain: 0.95, grainRate: 420 }, a);
  },
  metal(o, sr, r, t, a) {
    const s = r.j(1, 0.06);
    b(o, sr, r, t, { a: 0.0002, d: 0.003, type: 'bp', f0: 2600, q: 0.7, amp: 0.55 }, a);
    modes(o, sr, t, [[196, 0.8, 0.045], [337, 0.7, 0.06], [523, 0.5, 0.055], [871, 0.45, 0.05], [1310, 0.35, 0.04], [2140, 0.22, 0.03], [3310, 0.12, 0.02]], a * 0.42, s);
    b(o, sr, r, t + 0.008, { a: 0.003, d: 0.03, type: 'bp', f0: 3900, q: 1.2, amp: 0.08, grain: 0.95, grainRate: 260 }, a);
  },
  wood(o, sr, r, t, a) {
    b(o, sr, r, t, { a: 0.0004, d: 0.005, type: 'bp', f0: 1250, q: 0.8, amp: 0.4 }, a);
    modes(o, sr, t, [[131, 0.65, 0.026], [214, 0.9, 0.026], [358, 0.9, 0.021], [590, 0.75, 0.015], [1010, 0.45, 0.009], [1630, 0.2, 0.006]], a * 0.62, r.j(1, 0.08));
    b(o, sr, r, t + 0.01, { a: 0.008, d: 0.02, type: 'bp', f0: 2400, q: 0.9, amp: 0.05, grain: 0.8 }, a);
  },
  water(o, sr, r, t, a) {
    b(o, sr, r, t, { a: 0.007, d: 0.045, type: 'bp', f0: 900, f1: 480, tf: 0.05, q: 0.6, amp: 0.45, grain: 0.3, grainRate: 700 }, a);
    b(o, sr, r, t + 0.015, { a: 0.02, d: 0.05, type: 'bp', f0: 3600, q: 0.6, amp: 0.15, grain: 0.7, grainRate: 700 }, a);
    for (let i = 0; i < 6; i++) bubble(o, sr, t + r.r(0.02, 0.15), r.r(420, 1300), a * r.r(0.06, 0.2));
  },
};
/** One footfall: heel, then the roll onto the toe. */
export function step(surf: StepSurf, v: number, sr: number): Buf {
  const r = new Rnd(v * 97 + surf.length * 13 + surf.charCodeAt(0) * 7), wet = surf === 'water', out = make(wet ? 0.42 : surf === 'metal' ? 0.4 : 0.26, sr);
  CONTACT[surf](out, sr, r, 0.001, 1);
  CONTACT[surf](out, sr, r, r.r(0.052, 0.078), r.r(0.35, 0.55));
  eq(out, sr, 'hp', 60, 0.7); saturate(out, 0.9); fade(out, sr, 0, 0.09); normalize(out, 0.9);
  return out;
}

export function land(v: number, sr: number): Buf {
  const r = new Rnd(41 + v), o = make(0.5, sr);
  thunk(o, sr, r, 0.002, 62, 0.9); thunk(o, sr, r, r.r(0.03, 0.045), 74, 0.6);
  burst(o, sr, r, { t: 0.002, a: 0.002, d: 0.035, type: 'bp', f0: 420, f1: 200, tf: 0.03, q: 0.7, amp: 0.45 });
  burst(o, sr, r, { t: 0.006, a: 0.006, d: 0.045, type: 'bp', f0: 2300, q: 0.6, amp: 0.13, grain: 0.85, grainRate: 700 });
  cloth(o, sr, r, 0.02, 0.18, 0.14, 1300); modes(o, sr, 0.05, CLIP, 0.05, 0.9); modes(o, sr, 0.093, CLIP, 0.035, 1.1);
  saturate(o, 1.6, 0.1); eq(o, sr, 'hp', 38); fade(o, sr, 0, 0.15); normalize(o, 0.92); return o;
}
export function jump(v: number, sr: number): Buf {
  const r = new Rnd(71 + v), o = make(0.34, sr);
  thunk(o, sr, r, 0.002, 110, 0.18); cloth(o, sr, r, 0.0, 0.2, 0.3, 1100);
  burst(o, sr, r, { t: 0.03, a: 0.06, d: 0.05, type: 'bp', f0: 520, f1: 900, tf: 0.1, q: 0.8, amp: 0.13 });
  modes(o, sr, 0.04, CLIP, 0.04, 0.85); fade(o, sr, 0.001, 0.1); normalize(o, 0.8); return o;
}
export function splash(v: number, sr: number): Buf {
  const r = new Rnd(83 + v), o = make(1.15, sr);
  burst(o, sr, r, { a: 0.004, d: 0.06, type: 'lp', f0: 900, f1: 240, tf: 0.06, amp: 0.7 });
  burst(o, sr, r, { t: 0.012, a: 0.02, d: 0.13, d2: 0.3, mix2: 0.25, type: 'bp', f0: 2600, f1: 1100, tf: 0.18, q: 0.45, amp: 0.4, grain: 0.35, grainRate: 1200 });
  burst(o, sr, r, { t: 0.12, a: 0.06, d: 0.2, type: 'bp', f0: 4300, q: 0.6, amp: 0.12, grain: 0.85, grainRate: 420 });
  for (let i = 0; i < 22; i++) { const u = r.u(); bubble(o, sr, 0.05 + u * 0.75, r.r(260, 1100), r.r(0.06, 0.24) * (1 - u * 0.6)); }
  saturate(o, 1.2); eq(o, sr, 'hp', 55); fade(o, sr, 0, 0.4); normalize(o, 0.92); return o;
}

// ---- weapon handling ----
export function dry(sr: number): Buf {
  const r = new Rnd(3), o = make(0.16, sr);
  modes(o, sr, 0.001, CLIP, 0.25, 0.8); burst(o, sr, r, { t: 0.001, d: 0.002, type: 'bp', f0: 3000, q: 0.8, amp: 0.2 });
  thunk(o, sr, r, 0.046, 310, 0.5, STEEL, 0.55); burst(o, sr, r, { t: 0.046, d: 0.0025, type: 'bp', f0: 2400, q: 0.8, amp: 0.4 });
  eq(o, sr, 'hp', 140); fade(o, sr, 0, 0.05); normalize(o, 0.85); return o;
}
export function reloadStart(sr: number): Buf {
  const r = new Rnd(5), o = make(0.52, sr);
  cloth(o, sr, r, 0, 0.16, 0.09, 1200);
  modes(o, sr, 0.055, CLIP, 0.35, 0.95); burst(o, sr, r, { t: 0.055, d: 0.002, type: 'bp', f0: 3300, q: 0.8, amp: 0.25 }); // catch
  burst(o, sr, r, { t: 0.075, a: 0.06, d: 0.02, type: 'bp', f0: 1300, f1: 2300, tf: 0.08, q: 1.2, amp: 0.2, grain: 0.6, grainRate: 600 }); // mag sliding out
  thunk(o, sr, r, 0.152, 235, 0.42, MAG, 0.7);
  cloth(o, sr, r, 0.2, 0.24, 0.12, 1000);
  modes(o, sr, 0.31, MAG, 0.1, 1.15); eq(o, sr, 'hp', 110); fade(o, sr, 0.001, 0.14); normalize(o, 0.85); return o;
}
export function reloadEnd(sr: number): Buf {
  const r = new Rnd(6), o = make(0.62, sr);
  burst(o, sr, r, { t: 0, a: 0.03, d: 0.01, type: 'bp', f0: 2200, f1: 1400, tf: 0.04, q: 1.2, amp: 0.14, grain: 0.6, grainRate: 600 });
  thunk(o, sr, r, 0.042, 175, 0.85, MAG, 0.55); burst(o, sr, r, { t: 0.042, d: 0.004, type: 'bp', f0: 1900, q: 0.7, amp: 0.4 }); modes(o, sr, 0.05, CLIP, 0.2);
  burst(o, sr, r, { t: 0.2, a: 0.045, d: 0.012, type: 'bp', f0: 1500, f1: 2600, tf: 0.06, q: 1.1, amp: 0.2, grain: 0.5, grainRate: 900 }); // bolt back
  modes(o, sr, 0.252, STEEL, 0.36, 1.1); burst(o, sr, r, { t: 0.252, d: 0.003, type: 'bp', f0: 2800, q: 0.8, amp: 0.3 });
  thunk(o, sr, r, 0.345, 215, 0.75, STEEL, 0.75); burst(o, sr, r, { t: 0.345, d: 0.005, type: 'bp', f0: 2300, q: 0.7, amp: 0.5 }); modes(o, sr, 0.353, CLIP, 0.25, 0.9); // slams home
  eq(o, sr, 'hp', 90); room(o, sr, 0.18, 5); fade(o, sr, 0.001, 0.16); normalize(o, 0.9); return o;
}
export function swap(sr: number): Buf {
  const r = new Rnd(9), o = make(0.42, sr);
  cloth(o, sr, r, 0, 0.2, 0.22, 1250); modes(o, sr, 0.07, CLIP, 0.09, 0.8); modes(o, sr, 0.11, CLIP, 0.06, 1.05);
  thunk(o, sr, r, 0.2, 200, 0.42, MAG, 0.5); modes(o, sr, 0.212, CLIP, 0.12, 0.9);
  eq(o, sr, 'hp', 100); fade(o, sr, 0.001, 0.14); normalize(o, 0.85); return o;
}
export function pickup(sr: number): Buf {
  const r = new Rnd(12), o = make(0.3, sr);
  cloth(o, sr, r, 0, 0.1, 0.24, 1500); thunk(o, sr, r, 0.052, 260, 0.5, MAG, 0.45); modes(o, sr, 0.07, CLIP, 0.12, 1.1);
  eq(o, sr, 'hp', 120); fade(o, sr, 0.001, 0.12); normalize(o, 0.85); return o;
}
export function armorHit(v: number, sr: number): Buf {
  const r = new Rnd(15 + v), o = make(0.28, sr);
  thunk(o, sr, r, 0.001, 130, 0.7); burst(o, sr, r, { t: 0.001, d: 0.004, type: 'bp', f0: 2100, q: 0.7, amp: 0.55 });
  modes(o, sr, 0.001, [[690, 0.8, 0.026], [1130, 1, 0.03], [1810, 0.7, 0.022], [3050, 0.4, 0.013]], 0.42, r.j(1, 0.05));
  burst(o, sr, r, { t: 0.006, d: 0.03, type: 'bp', f0: 2600, q: 0.8, amp: 0.08, grain: 0.9, grainRate: 600 });
  saturate(o, 1.5); eq(o, sr, 'hp', 80); fade(o, sr, 0, 0.1); normalize(o, 0.9); return o;
}
export function hurt(v: number, sr: number): Buf {
  const r = new Rnd(25 + v), o = make(0.5, sr);
  thunk(o, sr, r, 0.001, 82 * r.j(1, 0.08), 1); burst(o, sr, r, { t: 0.001, d: 0.012, type: 'bp', f0: 720, q: 0.7, amp: 0.55 });
  burst(o, sr, r, { t: 0.002, d: 0.005, type: 'bp', f0: 1900, q: 0.7, amp: 0.3 });
  burst(o, sr, r, { t: 0.02, a: 0.05, d: 0.09, type: 'bp', f0: 340, f1: 180, tf: 0.1, q: 0.8, amp: 0.2 }); // blood rush
  cloth(o, sr, r, 0.01, 0.12, 0.12, 1200);
  saturate(o, 1.8, 0.12); eq(o, sr, 'hp', 45); fade(o, sr, 0, 0.2); normalize(o, 0.92); return o;
}
export function whiz(v: number, sr: number): Buf {
  const r = new Rnd(33 + v), o = make(0.32, sr), t = 0.035;
  blast(o, sr, t, 0.00014, 0.95, 0.9); blast(o, sr, t + 0.0004, 0.00014, -0.8, 0.9);
  burst(o, sr, r, { t, d: 0.004, type: 'hp', f0: 3500, amp: 0.3 });
  burst(o, sr, r, { t: 0, a: 0.036, d: 0.045 * r.j(1, 0.25), type: 'bp', f0: r.r(6200, 7400), f1: r.r(1300, 1900), tf: 0.05, q: 3.2, amp: 0.42 });
  burst(o, sr, r, { t: 0.004, a: 0.036, d: 0.07, type: 'bp', f0: 2600, f1: 700, tf: 0.05, q: 1.2, amp: 0.2 });
  fade(o, sr, 0.004, 0.1); normalize(o, 0.9); return o;
}

// ---- throwables, explosions ----
export function explosion(v: number, sr: number, far: boolean): Buf {
  const r = new Rnd(51 + v + (far ? 7 : 0)), o = make(far ? 3.2 : 2.9, sr), T = 0.001;
  blast(o, sr, T, 0.0042, 1.3); blast(o, sr, T + 0.012, 0.005, 0.6); blast(o, sr, T + 0.031, 0.007, 0.4);
  burst(o, sr, r, { t: T, d: 0.012, type: 'hp', f0: 1800, amp: 0.6 });
  burst(o, sr, r, { t: T, a: 0.0006, d: 0.085, d2: 0.32, mix2: 0.28, f0: 9000, f1: 260, tf: 0.05, amp: 0.95 });
  burst(o, sr, r, { t: T, a: 0.002, d: 0.16, type: 'bp', f0: 300, f1: 130, tf: 0.12, q: 0.7, amp: 0.8 });
  sweep(o, sr, { t: T, a: 0.002, f0: 118, f1: 30, tf: 0.075, d: 0.14, amp: 1.15, h2: 0.3 });
  burst(o, sr, r, { t: T, a: 0.004, d: 0.2, d2: 0.45, mix2: 0.3, f0: 190, f1: 75, tf: 0.2, amp: 0.7 });
  saturate(o, 3.2, 0.2);
  for (let i = 0; i < o.length; i++) o[i] *= 0.72; // leave room for a clean front edge
  blast(o, sr, T, 0.0032, 0.85); burst(o, sr, r, { t: T, d: 0.008, type: 'hp', f0: 1400, amp: 0.32 });
  if (!far) {
    for (let i = 0; i < 26; i++) { // dirt and brick raining down
      const u = r.u(), t = 0.22 + u * 1.5, a = (1 - u) * r.r(0.02, 0.09);
      burst(o, sr, r, { t, d: r.r(0.004, 0.014), type: 'bp', f0: r.r(500, 3600), q: 1.1, amp: a });
      sweep(o, sr, { t, f0: r.r(120, 260), f1: 80, tf: 0.02, d: 0.014, amp: a * 1.2 });
    }
    burst(o, sr, r, { t: 0.12, a: 0.2, d: 0.35, type: 'bp', f0: 2400, q: 0.6, amp: 0.05, grain: 0.9, grainRate: 500 });
  }
  const src = far ? dull(o, sr, 650, 2) : o.slice(0, Math.round(0.4 * sr));
  if (far) { o.fill(0); normalize(src, 1); add(o, src, 0, 0.85); }
  const back = make(o.length / sr, sr);
  for (const [t, a, fc] of [[0.14, 0.24, 900], [0.36, 0.18, 650], [0.7, 0.11, 480], [1.15, 0.06, 380]]) add(back, dull(src, sr, fc, 2), Math.round(t * r.j(1, 0.15) * sr), a * (far ? 1.6 : 1.1));
  diffuse(back, sr, 11.3, 0.6); diffuse(back, sr, 23.9, 0.55); add(o, back, 0, 1);
  roll(o, sr, r, { t: 0.05, decay: far ? 0.9 : 0.6, f0: far ? 900 : 1700, f1: 230, tf: 0.4, amp: far ? 0.13 : 0.12, lumps: 14, floor: 0.2 });
  roll(o, sr, r, { t: 0.05, decay: far ? 1 : 0.75, f0: 150, f1: 65, tf: 0.5, amp: 0.17, lumps: 8, floor: 0.3, hp: 28 });
  eq(o, sr, 'hp', far ? 34 : 26); fade(o, sr, 0, 1.2); normalize(o, 0.97); return o;
}
export function nadeBounce(v: number, sr: number): Buf {
  const r = new Rnd(61 + v), o = make(0.36, sr), s = r.j(1, 0.07);
  const M: Mode[] = [[890, 0.7, 0.03], [1690, 1, 0.034], [2870, 0.7, 0.026], [4480, 0.35, 0.016]];
  thunk(o, sr, r, 0.001, 210, 0.5); modes(o, sr, 0.001, M, 0.5, s); burst(o, sr, r, { t: 0.001, d: 0.002, type: 'bp', f0: 3200, q: 0.8, amp: 0.35 });
  modes(o, sr, r.r(0.09, 0.12), M, 0.18, s * 1.02); modes(o, sr, r.r(0.16, 0.19), M, 0.08, s * 1.03);
  eq(o, sr, 'hp', 120); fade(o, sr, 0, 0.12); normalize(o, 0.85); return o;
}
export function nadeThrow(sr: number): Buf {
  const r = new Rnd(67), o = make(0.55, sr);
  modes(o, sr, 0.002, [[3120, 1, 0.022], [4870, 0.7, 0.016], [6900, 0.4, 0.01]], 0.3); burst(o, sr, r, { t: 0.002, d: 0.002, type: 'bp', f0: 3600, q: 0.8, amp: 0.2 });
  cloth(o, sr, r, 0.05, 0.2, 0.15, 1100);
  burst(o, sr, r, { t: 0.1, a: 0.11, d: 0.06, type: 'bp', f0: 480, f1: 1500, tf: 0.12, q: 1.1, amp: 0.36 });
  eq(o, sr, 'hp', 120); fade(o, sr, 0, 0.18); normalize(o, 0.8); return o;
}
export function smoke(sr: number): Buf {
  const r = new Rnd(69), o = make(2.8, sr);
  thunk(o, sr, r, 0.001, 140, 0.8, STEEL, 0.25); burst(o, sr, r, { t: 0.001, d: 0.02, f0: 3500, f1: 700, tf: 0.02, amp: 0.45 });
  burst(o, sr, r, { t: 0.02, a: 0.05, d: 0.5, d2: 1.1, mix2: 0.6, type: 'bp', f0: 5200, f1: 3300, tf: 0.7, q: 0.7, amp: 0.22, grain: 0.12, grainRate: 2500 });
  burst(o, sr, r, { t: 0.02, a: 0.08, d: 0.9, type: 'bp', f0: 1100, f1: 700, tf: 0.8, q: 0.7, amp: 0.08 });
  eq(o, sr, 'hp', 70); fade(o, sr, 0, 1.2); normalize(o, 0.85); return o;
}
export function crate(sr: number): Buf {
  const r = new Rnd(77), o = make(1.0, sr);
  modes(o, sr, 0.002, STEEL, 0.32, 0.85); burst(o, sr, r, { t: 0.002, d: 0.003, type: 'bp', f0: 2600, q: 0.8, amp: 0.25 });
  modes(o, sr, 0.1, STEEL, 0.4, 0.75); thunk(o, sr, r, 0.1, 220, 0.4);
  // hinge: stick-slip pulses through a wooden box
  let t = 0.2, dt = 0.011; for (let i = 0; i < 34 && t < 0.52; i++) { modes(o, sr, t, [[640, 0.5, 0.008], [1180, 0.8, 0.007], [2150, 0.4, 0.004]], 0.22 * r.r(0.5, 1), 0.9 + i * 0.012); dt *= r.r(0.92, 1.05); t += dt; }
  thunk(o, sr, r, 0.58, 96, 0.9, [[142, 1, 0.05], [231, 0.8, 0.04], [418, 0.5, 0.025], [760, 0.3, 0.014]], 0.7); burst(o, sr, r, { t: 0.58, d: 0.02, type: 'bp', f0: 700, q: 0.7, amp: 0.25 });
  eq(o, sr, 'hp', 55); room(o, sr, 0.3, 9); fade(o, sr, 0.001, 0.25); normalize(o, 0.9); return o;
}
