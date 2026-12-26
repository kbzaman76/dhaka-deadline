/**
 * Dresses the people of Dhaka and writes public/models/people.glb:  npx tsx dev/people-build.ts <assets dir with men/ and women/>
 *
 * Bodies, heads and hands come from the same CC0 packs as the fighters (Quaternius "Ultimate Modular Men / Women"); lungi, panjabi, kameez,
 * orna, sari, burqa, hijab, gamcha, caps, bags, basket and tea carrier are made here (people-build-kit.ts). Per look one vertex buffer of
 * 24 bytes a vertex and three levels of detail. Colours are slots (src/render/city/people-rig.ts), so every person can have his own.
 */
import { pathToFileURL } from 'node:url';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import * as THREE from 'three';
import { B, EXTRAS, LODS, OPT, RIGS, SLOT as S, type LookId } from '../src/render/city/people-rig';
import { armR, bodyOf, box, extra, fresh, hang, loft, press, ribbon, setAssets, sleeves, steps, take, trunk, tube, type Body, type Knot } from './people-build-kit';
import { BVH, clamp, creased, Fit, Glb, lerp, occlusion, rad, simplify, smooth, Soup, V, type Skin, type V3 } from './people-build-mesh';

export interface Look { id: LookId; rig: number; rest: V3[]; base: Soup; extras: Soup[]; tris: [number, number, number] }
const HEAD: Skin = [[B.Head, 1]], CHEST: Skin = [[B.Chest, 1]], PI = Math.PI;
const front = (th: number) => Math.cos(th), bump = (th: number, at: number, w: number) => { const d = Math.atan2(Math.sin(th - at), Math.cos(th - at)); return Math.exp(-(d * d) / (w * w)); };

export function build(assets: string): Look[] {
  setAssets(assets);
  // ---------------------------------------------------------------- bodies
  const teeM = take('men/Casual_2', { '_Body/LightBrown': S.top, '_Body/Skin': S.skin }), jeans = take('men/Casual_2', { '_Legs/LightBlue': S.low }), trousers = take('men/Suit', { '_Legs/Suit': S.low });
  const teeF = take('women/Casual', { '_Body/White': S.top, '_Body/Skin': S.skin }), salwar0 = take('women/Casual', { '_Legs/Orange': S.low });
  const M = bodyOf('men/Casual_2', 0, fresh(teeM, jeans)), F = bodyOf('women/Casual', 1, fresh(teeF, salwar0));
  const oxford = take('men/Suit', { '_Feet/Black': S.shoe }), trainers = take('men/Casual_2', { '_Feet/Red_Dark': S.shoe, '_Feet/White': S.white }), sandals = take('men/Beach', { '_Feet/Skin': S.skin, '_Feet/Red_Dark': S.shoe }), flats = take('women/Formal', { '_Feet/Skin': S.skin, '_Feet/Red': S.shoe });
  const faceM = take('men/Worker', { '_Head/Skin': S.skin, '_Head/Eyebrows': S.hair, '_Head/Eye': S.dark }), hair = (f: string) => fresh(faceM, take(f, { '_Head/Hair': S.hair })), proud = (s: Soup) => s.map((p, i) => { if (s.k[i] === S.dark || (s.k[i] === S.hair && p.z < -0.135 && p.y < 1.72)) { p.z -= 0.0025; if (s.k[i] === S.hair && p.y > 1.692) p.y = 1.7145 + (p.y - 1.708) * 0.7; } });
  proud(faceM);
  const headSuit = hair('men/Suit'), headCrop = faceM, headYoung = hair('men/Casual_Hoodie'), headBoy = hair('men/Beach');
  const headF = take('women/Adventurer', { '_Head/Skin': S.skin, '_Head/Hair_Brown': S.hair, '_Head/Brown': S.dark }), faceF = take('women/Casual', { '_Head/Skin': S.skin, '_Head/Hair_Brown': S.hair, '_Head/Brown': S.dark }); proud(headF); proud(faceF);
  const tash = () => take('men/Worker', { '_Head/Moustache': S.hair });
  const beard = () => take('men/King', { '_Head/Hair_White': S.hair }).keep((c) => c.y < 1.668 && c.z < -0.035);
  const hullOf = (...s: Soup[]) => new BVH(fresh(...s));

  // ---------------------------------------------------------------- garments
  /** Shirt collar, open in front. */
  const collar = (b: Body, head: Soup, y: number, k: number) => {
    const f = new Fit(fresh(head.clone().keep((c) => c.y < y + 0.12), (b === M ? teeM : teeF).clone().keep((c) => Math.abs(c.x) < 0.1)), -0.043), s = new Soup(), n = 14, sk: Skin = [[B.Chest, 0.65], [B.Neck, 0.35]];
    const at = (a: number, h: number, o: number) => { const r = Math.min(f.r(a, y + 0.035), 0.075) + o; return V(Math.sin(a) * r, h, -0.043 - Math.cos(a) * r); };
    const rows = [[-0.004, 0.006], [0.034, 0.009], [0.037, 0.014], [-0.004, 0.032]].map(([h, o], j) => steps(rad(14), rad(346), n).map((a) => { const fr = smooth(0.55, 1, front(a)); return s.v(at(a + (j === 3 ? Math.sin(a) * -0.05 * fr : 0), y + h - (j === 3 ? fr * 0.034 : 0) + 0.012 * (1 - front(a)) * 0.5, o + (j === 3 ? 0.006 * fr : 0)), k, sk); }));
    const mid = V(0, 0, -0.043); s.sheet([rows[0], rows[1]], false); s.orient(0, (p) => mid.clone().sub(p).setY(0)); const t = s.tri.length; s.sheet([rows[1], rows[2], rows[3]], false); s.orient(t, (p) => p.clone().sub(mid).setY(0.02)); return s;
  };
  /** Shirt that hangs over the trousers. */
  const shirt = (b: Body, tee: Soup, hem: number, k: number, cut = 1.31, more = 0) => fresh(tee.clone().clip(V(0, 1, 0), cut), loft(b, { ys: [cut + 0.004, cut - 0.08, cut - 0.18, cut - 0.28, cut - 0.36, hem], k, seg: 24, r: (th, y) => { const t = smooth(cut + 0.004, hem, y); return Math.max(b.bare.r(th, y) + lerp(0.0015, 0.016 + more, t), b.bare.r(th, 1.03) * lerp(0.9, 1.06, t)) + 0.005 * t * Math.sin(th * 7 + y * 20); }, y: (th, y) => (y === hem ? y + 0.035 * Math.sin(th) ** 2 : y), sk: (th, y) => hang(b, th, y, 0.2) }));
  const tee = (b: Body, t: Soup, k: number) => { const s = t.clone(); s.k = s.k.map((q) => (q === S.top ? k : q)); return s; };
  /** Drops what a garment covers for good, so nothing pokes through it. */
  const under = (s: Soup, y: number) => s.clone().clip(V(0, -1, 0), -y);
  /** Hands and neck only: the arm under a long sleeve is never seen. */
  const cuffed = (b: Body, s: Soup, x0 = b.sh + 0.1) => s.keep((c, q) => q !== S.skin || Math.abs(c.x) > b.wr - 0.01 || Math.abs(c.x) < x0 - 0.02);
  const longSleeves = (b: Body, k: number, loose = 0.008, x0 = b.sh + 0.1, cuff = 0) => { const R = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => armR(b, lerp(x0, b.wr + 0.02, t))); return sleeves(b, x0, b.wr + 0.03, (t, a) => { const i = Math.min(4, (t * 5) | 0), r = lerp(R[i], R[i + 1], t * 5 - i); return r + (t < 0.05 ? 0.002 : loose) + loose * 0.35 * Math.sin(a * 2 + t * 17) + cuff * t * t; }, k, 6, 10, cuff * 0.8); };
  /** Knee-long shirt with open sides: panjabi and kameez. */
  const tunic = (b: Body, t: Soup, top: number, hem: number, slit: number, ease: number, flare: number, k: number) => {
    const r = (th: number, y: number) => { const q = smooth(top, top - 0.16, y), w = smooth(b.hip + 0.12, hem, y), waist = b.bare.r(th, Math.max(y, b.hip - 0.06)); return Math.max(waist, y < b.hip ? b.bare.r(th, y) : 0) + lerp(0.002, ease, q) + flare * w + 0.006 * w * Math.sin(th * 8 + 1) + 0.003 * q * Math.sin(th * 5 + y * 26); };
    const y = (th: number, q: number) => (q === top ? q + 0.05 * Math.cos(th) ** 2 : q === hem ? q + 0.02 * Math.sin(th) ** 2 : q), sk = (th: number, q: number) => hang(b, th, q, 0.35, slit);
    const e = rad(5), low = steps(slit, hem, 4), o = { r, y, sk, k }, half = (m: number) => [m - PI / 2 - e, ...Array.from({ length: 13 }, (_, i) => m - PI / 2 + (i * PI) / 12), m + PI / 2 + e]; // the columns of the upper part, so that no seam opens
    return fresh(t.clone().clip(V(0, 1, 0), top - 0.012), loft(b, { ...o, ys: [top, top - 0.07, top - 0.16, top - 0.25, (top - 0.25 + slit) / 2, slit], seg: 24 }), loft(b, { ...o, ys: low, ths: half(0) }), loft(b, { ...o, ys: low, ths: half(PI).slice(1, -1) }));
  };
  /** Wrapped cloth to the ankles: lungi and sari. fold: depth of the pleats in front. */
  const wrap = (b: Body, top: number, hem: number, hx: number, hz: number, pleat: number, k: number | ((y: number) => number), o: { rise?: number; ys?: number[] } = {}) => loft(b, {
    ys: o.ys ?? [top, top - 0.02, ...steps(top - 0.1, hem, 7)], seg: 30, k, sk: (th, y) => hang(b, th, y, 0.4),
    r: (th, y) => { const t = smooth(b.hip - 0.02, hem, y), body = b.bare.r(th, y), hip = b.bare.r(th, b.hip - 0.08) + 0.014, ell = 1 / Math.hypot(Math.sin(th) / hx, Math.cos(th) / hz), base = y > b.hip - 0.08 ? body + 0.014 : Math.max(body + 0.012, lerp(hip, ell, t)); const g = smooth(top, top - 0.25, y); return base + g * (pleat * bump(th, 0.12, 0.5) * (0.6 + 0.8 * Math.cos(th * 16)) + 0.007 * (0.4 + t) * Math.sin(th * 7 + 0.6)); },
    y: (th, y) => (y === hem ? y + (o.rise ?? 0) * bump(th, 0.1, 0.4) : y),
  });
  const waistRoll = (b: Body, y: number, k: number) => { const f = (d: number, o: number) => ({ y: y + d, o }); const rows = [f(0.03, 0.002), f(0.022, 0.02), f(-0.002, 0.024), f(-0.024, 0.012)]; return loft(b, { ys: rows.map((q) => q.y), k, seg: 24, r: (th, h) => b.bare.r(th, h) + rows.reduce((a, q) => (Math.abs(q.y - h) < 1e-6 ? q.o : a), 0) + 0.004 * Math.sin(th * 9), sk: (_t, h) => trunk(b, h) }); };
  /** Knitted or embroidered prayer cap. */
  const cap = (h: BVH, k: number) => {
    const s = new Soup(), c = V(0, 1.735, -0.045), n = 16, at = (a: number, y: number) => { const d = V(Math.sin(a), 0, -Math.cos(a)); return press(h, c.clone().setY(y), d, 0).sub(c).setY(0).length(); };
    const rows = [[1.75, 0, 0.006], [1.782, 0.3, 0.007], [1.81, 0.55, 0.008], [1.829, 0.8, 0.006], [1.838, 1, -0.02]].map(([y, f, o]) => Array.from({ length: n }, (_, i) => { const a = (i / n) * PI * 2, r = Math.max(0.03, lerp(at(a, 1.756), at(a, Math.min(y, 1.818)), f) + o); return s.v(V(Math.sin(a) * r, y + 0.01 * front(a) * (1 - f), c.z - Math.cos(a) * r), k, HEAD); }));
    s.sheet(rows, true); s.orient(0, (p) => p.clone().sub(c)); const m = s.v(V(0, 1.843, c.z), k, HEAD), t = s.tri.length; for (let i = 0; i < n; i++) s.t(rows[4][i], rows[4][(i + 1) % n], m); s.orient(t, () => V(0, 1, 0)); return s;
  };
  const glasses = (z: number) => { const s = new Soup(); for (const d of [-1, 1]) { const o = [[-1, -1], [1, -1], [1.05, 0.9], [-1.05, 0.9]].map(([x, y]) => V(d * 0.032 + x * 0.0225, 1.695 + y * 0.0155, z + Math.abs(d * 0.032 + x * 0.0225) * 0.35)), i = o.map((p) => p.clone().sub(V(d * 0.032, 1.695, z)).multiplyScalar(0.8).add(V(d * 0.032, 1.695, z))); for (let e = 0; e < 4; e++) { const f = (e + 1) % 4, a = [o[e], o[f], i[f], i[e]].map((p) => s.v(p, S.dark, HEAD)), t = s.tri.length; s.t(a[0], a[1], a[2]); s.t(a[0], a[2], a[3]); s.orient(t, () => V(0, 0, -1)); } { const A = V(d * 0.0555, 1.703, z + 0.02), E = V(d * 0.094, 1.7, z + 0.128), t = s.tri.length, q = [[A, -1], [E, -1], [E, 1], [A, 1]].map(([p, u]) => s.v((p as V3).clone().setY((p as V3).y + (u as number) * 0.0022), S.dark, HEAD)); s.t(q[0], q[1], q[2]); s.t(q[0], q[2], q[3]); s.orient(t, () => V(d, 0, 0)); } } return s.add(box(V(0, 1.698, z), 0.011, 0.002, 0.002, S.dark, HEAD)); };
  /** Bag at the right hip on a strap from the left shoulder, or a handbag under the right arm. */
  const sling = (b: Body, h: BVH) => { const z = b.zc, knots: Knot[] = [[0.17, 1.02, 0.02], [0.13, 1.16, 0.12], [-0.02, 1.36, 0.17], [-0.085, 1.505, 0.03], [-0.04, 1.42, -0.12], [0.08, 1.22, -0.13], [0.175, 1.02, -0.03]].map(([x, y, f]) => ({ p: V(x, y, z - f), n: V(x * 0.8, y > 1.47 ? 1 : 0.12, -f * 3).normalize(), w: 0.016 })); return fresh(ribbon(h, b, knots, S.gear, { across: 2, along: 16, fold: 0, off: 0.012 }), box(V(0.215, 0.9, z), 0.034, 0.115, 0.15, S.gear, [[B.Hips, 0.75], [B.ThighR, 0.25]], undefined, 0.94), box(V(0.252, 0.93, z), 0.006, 0.07, 0.142, S.gear, [[B.Hips, 0.75], [B.ThighR, 0.25]])); };
  const handbag = (b: Body, h: BVH) => { const z = b.zc, x = b.sh + 0.012, knots: Knot[] = [[x + 0.055, 1.2, 0.05], [x + 0.03, 1.36, 0.08], [x - 0.02, 1.505, 0.0], [x + 0.03, 1.36, -0.085], [x + 0.055, 1.2, -0.05]].map(([px, y, f]) => ({ p: V(px, y, z - f), n: V(0.4, y > 1.47 ? 1 : 0.1, -f * 6).normalize(), w: 0.008, free: y < 1.45, sk: CHEST })); return fresh(ribbon(h, b, knots, S.gear, { across: 2, along: 10, fold: 0, off: 0.02 }), box(V(x + 0.055, 1.115, z), 0.036, 0.085, 0.13, S.gear, [[B.Chest, 0.6], [B.Hips, 0.4]], undefined, 0.82), box(V(x + 0.092, 1.135, z), 0.003, 0.03, 0.05, S.metal, [[B.Chest, 0.6], [B.Hips, 0.4]])); };
  const phone = (b: Body) => extra(box(V(b.wr + 0.105, b.armY - 0.037, b.armZ(b.wr) - 0.012), 0.072, 0.0045, 0.036, S.dark, [[B.HandR, 1]]), 7);
  /** Scarf around the neck, both ends in front: gamcha or winter shawl. */
  const scarf = (b: Body, h: BVH, k: number, w: number, len: number, edge?: number) => { const z = b.zc, side = (d: number): Knot[] => [[0.095, 1.5 - len, 0.15], [0.092, 1.5 - len * 0.55, 0.16], [0.085, 1.4, 0.13], [0.078, 1.5, 0.045], [0.045, 1.545, -0.055]].map(([x, y, f]) => ({ p: V(x * d, y, z - f), n: V(x * d * 2.2, y > 1.47 ? 0.75 : 0.08, -f * 3 - 0.001).normalize(), w, off: 0.02 })); const L = side(-1), R = side(1).reverse(); return ribbon(h, b, [...L, ...R], k, { along: 26, across: 6, fold: 0.006, folds: 2.2, off: 0.02, edge }); };
  /** Cloth on the head with an oval for the face, falling onto the shoulders. */
  const veil = (b: Body, head: Soup, over: Soup, k: number, drop: number) => {
    const s = new Soup(), h = hullOf(head, headF), hb = hullOf(over, head.clone().keep((c) => c.y < 1.6)), c = V(0, 1.665, -0.05), n = 22, pt = (al: number, ph: number) => V(Math.sin(al) * Math.sin(ph), Math.sin(al) * Math.cos(ph), -Math.cos(al)); // ph 0 = up
    const open = (ph: number) => { const u = Math.cos(ph); return u > 0 ? lerp(rad(60), rad(43), u) : lerp(rad(60), rad(62), -u); };
    const rows = [0, 0.02, 0.1, 0.22, 0.36, 0.5, 0.64, 0.8, 1].map((t, j) => Array.from({ length: n }, (_, i) => { const ph = (i / n) * PI * 2, a0 = open(ph), al = lerp(a0, PI - 0.02, t), d = pt(al, ph), q = press(h, c.clone(), d, 0, 0.3), r = Math.min(q.distanceTo(c), d.y < -0.2 ? lerp(0.125, 0.105, smooth(-0.2, -0.8, d.y)) + 0.03 * smooth(-0.1, 0.3, d.z) : 0.2); return s.v(c.clone().addScaledVector(d, r + (j === 0 ? -0.004 : 0.012) + 0.003 * Math.sin(ph * 6 + j)), k, d.y < -0.55 ? [[B.Head, 0.6], [B.Neck, 0.4]] : HEAD); }));
    s.sheet(rows, true); s.orient(0, (p) => p.clone().sub(c));
    const N = V(0, 1.5, -0.045), t0 = s.tri.length, m = 24, cape = steps(0, 1, 6).map((t, j) => Array.from({ length: m }, (_, i) => { const th = (i / m) * PI * 2, be = lerp(rad(16), rad(lerp(76, drop, Math.cos(th) ** 2)), t), d = V(Math.sin(th) * Math.sin(be), Math.cos(be), -Math.cos(th) * Math.sin(be)), q = press(hb, N.clone(), d, 0, 0.42), r = clamp(q.distanceTo(N), j < 2 ? 0.07 : 0.08, j === 0 ? 0.105 : 0.27) + 0.012 + (j > 1 ? 0.008 * Math.sin(th * 7 + j * 0.8) : 0), p = N.clone().addScaledVector(d, r), f = smooth(1.6, 1.47, p.y); return s.v(p, k, [[B.Neck, 1 - f], [B.Chest, f]]); }));
    s.sheet(cape, true); s.orient(t0, (p) => p.clone().sub(N).setY(0.05)); return s;
  };
  /** A woman's hair, combed back over the ears from a parting. */
  const combed = (head: Soup) => {
    const s = new Soup(), h = hullOf(head), c = V(0, 1.665, -0.045), n = 20, open = (ph: number) => { const u = Math.cos(ph); return u > 0 ? lerp(rad(84), rad(50), u ** 0.8) : lerp(rad(84), rad(128), -u); };
    const rows = [0, 0.04, 0.2, 0.42, 0.68, 0.9, 1].map((t, j) => Array.from({ length: n }, (_, i) => { const ph = (i / n) * PI * 2, al = lerp(open(ph), PI - 0.02, t), d = V(Math.sin(al) * Math.sin(ph), Math.sin(al) * Math.cos(ph), -Math.cos(al)), q = press(h, c.clone(), d, 0, 0.3), up = Math.max(0, d.y); return s.v(c.clone().addScaledVector(d, Math.min(q.distanceTo(c), 0.17) + (j === 0 ? -0.004 : 0.011 + 0.008 * up - 0.007 * Math.exp(-((d.x / 0.07) ** 2)) * up) + 0.002 * Math.sin(ph * 10)), S.hair, HEAD); }));
    s.sheet(rows, true); return s.orient(0, (p) => p.clone().sub(c));
  };
  const braid = (d: number, x: number, len: number) => { const s = tube(steps(0, 1, 9).map((t) => ({ c: V(x + d * 0.03 * t, 1.665 - len * t, lerp(0.046, 0.105, smooth(0, 0.35, t)) - 0.02 * t), r: (t > 0.92 ? 0.008 : 0.0225 - 0.007 * t) * (1 + 0.16 * Math.cos(t * PI * 14)) })), 6, S.hair, (p) => { const f = smooth(1.6, 1.42, p.y); return [[B.Head, 1 - f], [B.Chest, f]]; }); return s; };
  const bun = () => tube([[0.052, 0.018], [0.066, 0.04], [0.088, 0.046], [0.106, 0.034], [0.114, 0.012]].map(([z, r]) => ({ c: V(0, 1.665, z), r, rz: r * 0.92 })), 10, S.hair, HEAD, 'z');
  /** Orna: a long scarf, low on the chest, both ends behind the shoulders. */
  const orna = (b: Body, h: BVH, edge: number) => { const z = b.zc, half = (d: number): Knot[] => [[0.115, 1.0, -0.15], [0.115, 1.2, -0.13], [0.105, 1.4, -0.12], [0.1, 1.51, 0.0], [0.082, 1.4, 0.13]].map(([x, y, f]) => ({ p: V(x * d, y, z - f), n: V(x * d * 1.2, y > 1.47 ? 1 : 0.08, -f * 4).normalize(), w: y > 1.45 ? 0.05 : 0.066, off: y > 1.45 ? 0.026 : 0.02, free: y < 1.1 })); return ribbon(h, b, [...half(-1), { p: V(0, 1.27, z - 0.17), n: V(0, 0.05, -1), w: 0.075, off: 0.02 }, ...half(1).reverse()], S.acc, { along: 26, fold: 0.008, folds: 2, edge }); };

  // ---------------------------------------------------------------- looks
  const out: Look[] = [];
  const add = (id: LookId, b: Body, parts: Soup[], extras: Record<string, Soup>, tris: [number, number, number]) => { const want = EXTRAS[id], list: Soup[] = [phone(b)]; for (const k in extras) list.push(extra(extras[k], want[k])); for (const k in want) if (k !== 'phone' && !extras[k]) throw new Error(`${id} lacks ${k}`); out.push({ id, rig: b.rig, rest: b.rest, base: fresh(...parts), extras: list, tris }); };
  const noTop = (s: Soup) => s.clone().keep((_c, k) => k === S.skin);

  { const body = fresh(cuffed(M, tee(M, teeM, S.top).clip(V(0, 1, 0), 1.03)), longSleeves(M, S.top), collar(M, headSuit, 1.503, S.top)), belt = loft(M, { ys: [1.055, 1.01], k: S.shoe, seg: 24, r: (th, y) => M.bare.r(th, y) + 0.011, sk: (_t, y) => trunk(M, y) }), h = hullOf(body, trousers);
    add('office', M, [body, belt, trousers, oxford, headSuit], { glasses: glasses(-0.176), tash: tash(), bag: sling(M, h) }, [1750, 760, 210]); }
  { const body = fresh(shirt(M, teeM, 0.86, S.top), collar(M, headCrop, 1.503, S.top)), h = hullOf(body);
    add('shirt', M, [body, under(jeans, 0.95), sandals, headCrop], { tash: tash(), beard: beard(), gamcha: scarf(M, h, S.acc, 0.045, 0.34) }, [1750, 760, 210]); }
  { const hood = take('men/Casual_Hoodie', { '_Body/Purple': S.top, '_Body/Skin': S.skin }), h = hullOf(hood);
    add('student', M, [hood, jeans, trainers, headYoung], { glasses: glasses(-0.176), bag: sling(M, h) }, [1850, 780, 210]); }
  { const body = fresh(cuffed(M, tunic(M, teeM, 1.33, 0.55, 0.86, 0.02, 0.035, S.top), M.sh + 0.08), longSleeves(M, S.top, 0.014, M.sh + 0.08, 0.016), loft(M, { ys: [1.5, 1.535], k: S.top, seg: 16, zc: -0.043, r: (th, y) => Math.min(M.bare.r(th, 1.53), 0.07) + 0.012 - (y > 1.52 ? 0.004 : 0), sk: () => [[B.Chest, 0.6], [B.Neck, 0.4]] })), h = hullOf(body), hh = hullOf(headCrop);
    add('panjabi', M, [body, under(trousers, 0.95), sandals, headCrop], { cap: cap(hh, S.white), beard: beard(), shawl: scarf(M, h, S.acc, 0.085, 0.52), glasses: glasses(-0.176) }, [1850, 780, 220]); }
  const lungi0 = wrap(M, 1.05, 0.13, 0.2, 0.155, 0.01, S.low, { rise: 0.05 }), lungi = fresh(lungi0, waistRoll(M, 1.045, S.low), tube([[0, 0.01], [0.012, 0.022], [0.035, 0.02], [0.05, 0.006]].map(([d, r]) => ({ c: V(0.02, 1.05, M.zc - M.bare.r(0, 1.05) - d + 0.012), r, rz: r * 0.8 })), 7, S.low, [[B.Hips, 0.5], [B.Spine, 0.5]], 'z'));
  { const genji = take('men/Beach', { '_Body/Skin': S.skin, '_Body/LightBrown': S.top }).clip(V(0, 1, 0), 1.035), h = hullOf(genji), t = V(0, 1.875, -0.045);
    const basket = fresh(tube([[1.836, 0.06], [1.842, 0.1], [1.858, 0.108], [1.872, 0.09]].map(([y, r]) => ({ c: V(0, y, t.z), r })), 10, S.acc, HEAD), tube([[1.874, 0.17], [1.885, 0.2], [1.96, 0.275], [2.0, 0.295], [2.004, 0.28], [1.975, 0.255]].map(([y, r]) => ({ c: V(0, y, t.z), r })), 14, S.straw, HEAD, 'y', false), ...[[-0.13, 0.05, 0.1], [0.11, 0.1, 0.105], [0.02, -0.12, 0.11], [0.14, -0.08, 0.085], [-0.13, -0.1, 0.09], [0, 0.02, 0.12]].map(([x, z, r], i) => tube([[-0.7, 0.5], [0, 1], [0.6, 0.75], [0.95, 0.2]].map(([y, q]) => ({ c: V(x, 2.0 + y * r * 0.8, t.z + z), r: r * q })), 7, i % 3 === 1 ? S.red : S.green, HEAD)));
    add('worker', M, [genji, lungi, sandals, headYoung], { tash: tash(), gamcha: scarf(M, h, S.acc, 0.05, 0.36), basket }, [1700, 740, 210]); }
  { const body = fresh(shirt(M, teeM, 0.86, S.top, 1.31, 0.03), collar(M, headCrop, 1.503, S.top)), h = hullOf(body);
    add('lungi', M, [body, lungi0.clone().clip(V(0, -1, 0), -0.96), sandals, headCrop], { tash: tash(), gamcha: scarf(M, h, S.acc, 0.05, 0.36), cap: cap(hullOf(headCrop), S.white), beard: beard() }, [1800, 760, 210]); }
  { const jacket = take('men/Suit', { '_Body/Suit': S.top, '_Body/White': S.trim, '_Body/Tie': S.trim, '_Body/Skin': S.skin });
    add('blazer', M, [jacket, trousers, oxford, headSuit], { glasses: glasses(-0.176), tash: tash(), beard: beard() }, [1750, 760, 210]); }
  { const body = fresh(cuffed(F, tunic(F, teeF, 1.37, 0.44, 0.92, 0.018, 0.05, S.top), F.sh + 0.07), longSleeves(F, S.top, 0.011, F.sh + 0.07, 0.012)), h = hullOf(body);
    const puffy = salwar0.clone().map((p) => { const t = smooth(1.0, 0.6, p.y) * smooth(0.12, 0.28, p.y), x = Math.sign(p.x) * 0.097, dx = p.x - x, dz = p.z + 0.066; p.x = x + dx * (1 + 0.28 * t); p.z = -0.066 + dz * (1 + 0.28 * t); });
    add('kameez', F, [body, orna(F, h, S.trim), under(puffy, 0.95), flats, headF, combed(headF)], { bag: handbag(F, h), glasses: glasses(-0.18), braid: braid(0, 0, 0.42), bun: bun() }, [1950, 820, 230]);
    add('hijab', F, [body, under(puffy, 0.95), flats, faceF, veil(F, faceF, body, S.acc, 112)], { bag: handbag(F, h), glasses: glasses(-0.18) }, [1900, 800, 230]); }
  { const body = fresh(tee(F, teeF, S.acc), sleeves(F, F.sh + 0.06, F.sh + 0.17, (t) => armR(F, F.sh + 0.1) + 0.004 + 0.004 * t, S.acc, 2)), skirt = wrap(F, 1.13, 0.035, 0.215, 0.18, 0.016, (y) => (y < 0.11 ? S.trim : S.top), { ys: [1.13, 1.11, 1.02, 0.9, 0.76, 0.6, 0.42, 0.24, 0.11, 0.1, 0.035] }), mid = loft(F, { ys: [1.3, 1.2, 1.12, 1.08], k: S.top, seg: 24, r: (th, y) => F.bare.r(th, y) + 0.008 + 0.003 * Math.sin(th * 6 + y * 40), sk: (_t, y) => trunk(F, y) }), h = hullOf(body, skirt, mid), z = F.zc;
    const kn = (x: number, y: number, f: number, w: number, free = false, sk?: Skin): Knot => ({ p: V(x, y, z - f), n: V(x * 1.6, y > 1.47 ? 1 : 0.06, -f * 4).normalize(), w, off: 0.02, free, sk });
    const T: Skin = [[B.Chest, 1]], Bk: Skin = [[B.Hips, 0.5], [B.BackU, 0.5]], achal = ribbon(h, F, [kn(0.17, 1.06, 0.03, 0.05, false, [[B.Hips, 1]]), kn(0.11, 1.17, 0.13, 0.1, false, [[B.Spine, 1]]), kn(0.0, 1.31, 0.17, 0.12, false, T), kn(-0.085, 1.44, 0.1, 0.085, false, T), kn(-0.095, 1.51, 0, 0.06, false, T), kn(-0.1, 1.4, -0.12, 0.075, false, T), kn(-0.1, 1.15, -0.14, 0.095, false, [[B.Chest, 0.6], [B.Hips, 0.4]]), kn(-0.1, 0.85, -0.225, 0.11, true, Bk), kn(-0.1, 0.6, -0.235, 0.12, true, [[B.BackU, 1]])], S.top, { along: 26, across: 6, fold: 0.009, folds: 2.4, edge: S.trim });
    add('sari', F, [body, mid, skirt, achal, flats.clone(), headF, combed(headF), bun()], { bag: handbag(F, h), glasses: glasses(-0.18) }, [1950, 820, 230]); }
  { const robe = loft(F, { ys: [1.38, 1.3, 1.18, 1.04, 0.9, 0.72, 0.52, 0.32, 0.14, 0.04], k: S.top, seg: 28, r: (th, y) => { const t = smooth(1.36, 0.05, y); return lerp(F.bare.r(th, Math.max(y, 0.98)) + 0.012, 1 / Math.hypot(Math.sin(th) / 0.245, Math.cos(th) / 0.215), t) + 0.012 * smooth(1.0, 0.3, y) * Math.sin(th * 7 + 1) + 0.004 * Math.sin(th * 5 + y * 14); }, y: (th, y) => (y === 1.38 ? y + 0.05 * Math.cos(th) ** 2 : y), sk: (th, y) => hang(F, th, y, 0.35) });
    const body = fresh(cuffed(F, tee(F, teeF, S.top).clip(V(0, 1, 0), 1.37), F.sh + 0.06), robe, longSleeves(F, S.top, 0.02, F.sh + 0.06, 0.03)), h = hullOf(body), v = veil(F, faceF, body, S.acc, 128);
    const niqab = (() => { const s = new Soup(), hv = hullOf(faceF, v), rows = steps(0, 1, 5).map((t) => steps(-1, 1, 8).map((u) => { const y = lerp(1.672, 1.44, t), a = u * lerp(rad(62), rad(50), t), d = V(Math.sin(a), 0, -Math.cos(a)), p = press(hv, V(0, y, -0.05), d, 0.012, 0.35); return s.v(V(p.x, y, Math.min(p.z, t > 0.4 ? -0.165 * Math.cos(a) - 0.02 : p.z)), S.acc, t > 0.75 ? [[B.Head, 0.5], [B.Chest, 0.5]] : HEAD); })); s.sheet(rows, false); return s.orient(0, (p) => V(p.x, 0, p.z + 0.02)); })();
    add('burqa', F, [body, flats.clone(), faceF, v], { bag: handbag(F, h), niqab }, [1700, 740, 220]); }
  // ---------------------------------------------------------------- the young ones
  const kid = { leg: 0.62, girth: 0.68, trunk: 0.66, arm: 0.62, hand: 0.74, head: 0.86 }, teen = { leg: 0.86, girth: 0.84, trunk: 0.85, arm: 0.86, hand: 0.9, head: 0.95 };
  { const shorts = take('men/Casual_Hoodie', { '_Legs/LightBlue': S.low, '_Legs/Skin': S.skin }), body = fresh(shirt(M, teeM, 0.93, S.top), collar(M, headYoung, 1.503, S.top));
    out.push(reshape({ id: 'pupil', rig: 2, rest: M.rest, base: fresh(body, under(shorts, 1.0), oxford, headYoung), extras: [phone(M)], tris: [1500, 640, 190] }, kid)); }
  { const body = fresh(teeM.clone().clip(V(0, 1, 0), 1.32), loft(M, { ys: [1.33, 1.25, 1.14, 1.05, 0.95, 0.8, 0.62], k: S.top, seg: 24, r: (th, y) => { const w = smooth(1.06, 0.62, y); return M.bare.r(th, Math.max(y, 1.05)) + 0.004 + 0.075 * w + 0.012 * w * Math.sin(th * 10); }, y: (th, y) => (y === 1.33 ? y + 0.05 * Math.cos(th) ** 2 : y), sk: (th, y) => hang(M, th, y, 0.4) })), h = hullOf(body);
    const sash = ribbon(h, M, [[-0.1, 1.06, 0.11], [-0.095, 1.3, 0.15], [-0.09, 1.515, 0.02], [-0.03, 1.35, -0.11], [0, 1.24, -0.12]].map(([x, y, f]) => ({ p: V(x, y, M.zc - f), n: V(x * 1.2, y > 1.47 ? 1 : 0.05, -f * 4).normalize(), w: 0.024 })), S.acc, { across: 3, along: 12, fold: 0.002, off: 0.01 }), sash2 = sash.clone().map((p) => { p.x = -p.x; }); sash2.sk = sash2.sk.slice(); for (let t = 0; t < sash2.tri.length; t += 3) { const q = sash2.tri[t + 1]; sash2.tri[t + 1] = sash2.tri[t + 2]; sash2.tri[t + 2] = q; }
    const belt = loft(M, { ys: [1.075, 1.035], k: S.acc, seg: 22, r: (th, y) => M.bare.r(th, y) + 0.014, sk: (_t, y) => trunk(M, y) });
    out.push(reshape({ id: 'schoolgirl', rig: 2, rest: M.rest, base: fresh(body, sash, sash2, belt, under(trousers, 0.95), oxford, headF, combed(headF), braid(-1, -0.075, 0.3), braid(1, 0.075, 0.3)), extras: [phone(M)], tris: [1500, 640, 190] }, kid)); }
  { const wr = M.wr + 0.075, hy = M.armY - 0.05, hz = M.armZ(M.wr), HR: Skin = [[B.HandR, 1]], HL: Skin = [[B.HandL, 1]]; // hangs along the arm: in the T-pose "down" is outward
    const carrier = fresh(box(V(wr + 0.09, hy, hz), 0.085, 0.004, 0.004, S.metal, HR), box(V(wr + 0.18, hy, hz), 0.004, 0.012, 0.11, S.metal, HR), box(V(wr + 0.275, hy, hz), 0.003, 0.055, 0.125, S.metal, HR), ...[-0.07, 0, 0.07].flatMap((z) => [-0.026, 0.026].map((y) => tube([{ c: V(wr + 0.27, hy + y, hz + z), r: 0.019 }, { c: V(wr + 0.2, hy + y, hz + z), r: 0.024 }], 6, S.tea, HR, 'x'))),
      box(V(-wr - 0.07, hy, hz), 0.06, 0.004, 0.055, S.dark, HL), tube([[0.12, 0.03], [0.135, 0.062], [0.19, 0.082], [0.25, 0.085], [0.262, 0.07]].map(([x, r]) => ({ c: V(-wr - x, hy, hz), r })), 9, S.metal, HL, 'x'), tube([{ c: V(-wr - 0.205, hy, hz - 0.07), r: 0.014 }, { c: V(-wr - 0.17, hy, hz - 0.12), r: 0.009 }, { c: V(-wr - 0.14, hy, hz - 0.145), r: 0.007 }], 5, S.metal, HL, 'x'));
    out.push(reshape({ id: 'teaboy', rig: 3, rest: M.rest, base: fresh(shirt(M, teeM, 0.92, S.top), under(jeans, 1.0), sandals, headBoy), extras: [phone(M), extra(carrier, EXTRAS.teaboy.carrier)], tris: [1600, 700, 200] }, teen)); }
  return out;
}

/** The same clothes on a smaller body: every bone gets its own length and girth. */
function reshape(l: Look, q: { leg: number; girth: number; trunk: number; arm: number; hand: number; head: number }): Look {
  const r = l.rest, o = r.map((v) => v.clone()), leg = V(q.girth, q.leg, q.girth), tr = V(q.trunk, q.trunk, q.trunk), arm = V(q.arm, q.girth, q.girth), hd = V(q.hand, q.hand, q.hand), S1: V3[] = [], mul = (a: V3, b: V3) => V(a.x * b.x, a.y * b.y, a.z * b.z), set = (b: number, from: number, k: V3) => { o[b] = o[from].clone().add(mul(r[b].clone().sub(r[from]), k)); };
  o[B.FootL].set(r[B.FootL].x * q.trunk, r[B.FootL].y * q.hand, r[B.FootL].z * q.girth); set(B.ShinL, B.FootL, leg); set(B.ThighL, B.ShinL, leg); o[B.ShinL].x = o[B.ThighL].x = o[B.FootL].x; for (const d of [0, 1, 2]) o[B.ThighR + d].copy(o[B.ThighL + d]).setX(-o[B.ThighL + d].x);
  o[B.Hips].set(0, o[B.ThighL].y + (r[B.Hips].y - r[B.ThighL].y) * q.trunk, r[B.Hips].z * q.girth); set(B.Spine, B.Hips, tr); set(B.Chest, B.Spine, tr); set(B.Neck, B.Chest, tr); set(B.Head, B.Neck, tr);
  for (const d of [0, 4]) { set(B.ClavL + d, B.Chest, tr); set(B.ArmL + d, B.ClavL + d, tr); set(B.ForeL + d, B.ArmL + d, arm); set(B.HandL + d, B.ForeL + d, arm); }
  o[B.FrontU] = V(0, o[B.ThighL].y, r[B.FrontU].z * q.girth); o[B.BackU] = o[B.FrontU].clone(); o[B.FrontL] = V(0, o[B.ShinL].y, r[B.FrontL].z * q.girth); o[B.BackL] = V(0, o[B.ShinL].y, r[B.BackL].z * q.girth);
  for (let b = 0; b < r.length; b++) S1[b] = b === B.Head ? V(q.head, q.head, q.head) : b === B.HandL || b === B.HandR ? hd : b === B.FootL || b === B.FootR ? V(q.hand, q.hand, q.hand) : b >= B.ThighL ? leg : b >= B.ArmL && b !== B.ClavR ? arm : tr;
  const c = V(), v = V(), go = (s: Soup) => s.map((p, i) => { c.set(0, 0, 0); for (const [b, w] of s.sk[i]) c.addScaledVector(v.copy(p).sub(r[b]).multiply(S1[b]).add(o[b]), w); p.copy(c); });
  go(l.base); l.extras.forEach(go); return { ...l, rest: o };
}

// ------------------------------------------------------------------ levels of detail, shade, file
/** The same vertices with every joint bent, so that simplifying keeps the loops at knees, elbows and hips. */
function bent(s: Soup, rest: V3[]): Float32Array {
  const par = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 0, 16, 17, 0, 0, 19, 20], q = (x: number, y: number, z: number, d: number) => new THREE.Quaternion().setFromAxisAngle(V(x, y, z), rad(d)), loc = rest.map(() => new THREE.Quaternion());
  loc[B.ArmL] = q(0, 0, 1, 60); loc[B.ArmR] = q(0, 0, 1, -60); loc[B.ForeL] = q(0, 1, 0, -80); loc[B.ForeR] = q(0, 1, 0, 80); loc[B.ThighL] = q(1, 0, 0, 50); loc[B.ThighR] = q(1, 0, 0, -20); loc[B.ShinL] = q(1, 0, 0, -70); loc[B.ShinR] = q(1, 0, 0, -30); loc[B.FrontU] = q(1, 0, 0, 45); loc[B.FrontL] = q(1, 0, 0, -40); loc[B.BackL] = q(1, 0, 0, -20); loc[B.Chest] = q(1, 0, 0, -12);
  const gq: THREE.Quaternion[] = [], gp: V3[] = []; rest.forEach((r, i) => { const p = par[i]; if (p < 0) { gq[i] = loc[i]; gp[i] = r.clone(); } else { gq[i] = gq[p].clone().multiply(loc[i]); gp[i] = r.clone().sub(rest[p]).applyQuaternion(gq[p]).add(gp[p]); } });
  const o = new Float32Array(s.n * 3), v = V(), a = V(); for (let i = 0; i < s.n; i++) { a.set(0, 0, 0); for (const [b, w] of s.sk[i]) a.addScaledVector(v.copy(s.at(i)).sub(rest[b]).applyQuaternion(gq[b]).add(gp[b]), w); a.toArray(o, i * 3); } return o;
}
export interface Done { id: LookId; rig: number; rest: V3[]; s: Soup; lod: number[][] }
/** Takes away triangles that other cloth lies on. */
function unseen(s: Soup) {
  const b = new BVH(s), a = V(), n = V(), e = V(), c = V(), o: number[] = [], pts = [[0.34, 0.33, 0.33], [0.9, 0.05, 0.05], [0.05, 0.9, 0.05], [0.05, 0.05, 0.9]];
  for (let t = 0; t < s.tri.length; t += 3) { const v = [0, 1, 2].map((k) => s.at(s.tri[t + k])); n.copy(e.copy(v[1]).sub(v[0])).cross(c.copy(v[2]).sub(v[0])).normalize(); if (pts.some((w) => occlusion(b, a.set(0, 0, 0).addScaledVector(v[0], w[0]).addScaledVector(v[1], w[1]).addScaledVector(v[2], w[2]), n, 0.05, true) > 0.06)) o.push(s.tri[t], s.tri[t + 1], s.tri[t + 2]); }
  s.tri = o; s.compact();
}
/** Simplifies, shades and joins the pieces of a look. Extras keep their own share of triangles; eyes and brows stay whole up to the middle level. */
export function finish(l: Look): Done {
  const all = new Soup(), lod: number[][] = [[], [], []], pieces = [{ s: l.base, t: l.tris }, ...l.extras.map((s) => { const n = s.tri.length / 3; return { s, t: [Math.min(n, 170), Math.min(n, 74), Math.min(Math.ceil(n * 0.4), 30)] as [number, number, number] }; })];
  const face = (k: number, p: V3) => k < OPT && l.rig < 2 && Math.abs(p.x) < 0.072 && p.y > 1.672 && p.y < 1.72 && p.z < -0.105;
  const whole = new BVH(l.base);
  for (const { s, t } of pieces) {
    s.weld(); if (s === l.base) unseen(s); const g = new Soup().add(s); g.tri = simplify(s, t[0], bent(s, l.rest), { lock: face, err: 0.05 }); g.compact();
    const occ = s === l.base ? whole : new BVH(fresh(l.base, s)), c = creased(g, 180), nr = new Map<string, V3>(), key = (q: Soup, i: number) => q.p.slice(i * 3, i * 3 + 3).join(), p = V(); for (let i = 0; i < c.n; i++) nr.set(key(c, i), V().fromArray(c.nr, i * 3));
    g.ao = Array.from({ length: g.n }, (_, i) => occlusion(occ, g.at(i, p), nr.get(key(g, i)) ?? V(0, 1, 0)));
    const b = all.n, bp = bent(g, l.rest), shift = (ix: number[]) => ix.map((i) => i + b), eyes: number[] = [], rest = new Soup().add(g); rest.tri = [];
    for (let q = 0; q < g.tri.length; q += 3) (g.tri.slice(q, q + 3).every((i) => (g.k[i] === S.dark || g.k[i] === S.hair) && face(g.k[i], g.at(i, p)) && p.z < -0.13) ? eyes : rest.tri).push(...g.tri.slice(q, q + 3));
    all.add(g); lod[0].push(...shift(g.tri)); lod[1].push(...shift([...eyes, ...simplify(rest, t[1] - eyes.length / 3, bp, { err: 0.4, sloppy: true, colour: 0.4 })])); lod[2].push(...shift(simplify(rest, s === l.base ? Math.round(t[2] * 1.35) : t[2], bp, { err: 1, sloppy: true, colour: 0.24, head: 2 })));
  }
  return { id: l.id, rig: l.rig, rest: l.rest, s: all, lod };
}
/** Triangles in the order the vertices come, which packs best. */
const sorted = (ix: Uint16Array) => { const t = Array.from({ length: ix.length / 3 }, (_, i) => { const v = [ix[i * 3], ix[i * 3 + 1], ix[i * 3 + 2]], m = v.indexOf(Math.min(...v)); return [v[m], v[(m + 1) % 3], v[(m + 2) % 3]]; }); return Uint16Array.from(t.sort((a, b) => Math.max(...a) - Math.max(...b)).flat()); };
/** _P: place in half millimetres, w = colour code + 256 * light 0-127. _J, _W: four bones and their shares. */
export function write(looks: Done[], file: string): number {
  const glb = new Glb();
  for (const l of looks) {
    const n = l.s.n, [ord, next] = MeshoptEncoder.reorderMesh(Uint32Array.from(l.lod.flat()), true, true), p = new Int16Array(next * 4), j = new Uint8Array(next * 4), w = new Uint8Array(next * 4);
    for (let i = 0; i < n; i++) { const q = ord[i] * 4; if (ord[i] === 0xffffffff) continue; for (let k = 0; k < 3; k++) p[q + k] = Math.round(l.s.p[i * 3 + k] * 2000); p[q + 3] = l.s.k[i] + 256 * Math.round(clamp(l.s.ao[i]) * 31) * 4; let sum = 0; l.s.sk[i].forEach(([b, x], k) => { j[q + k] = b; w[q + k] = Math.round(x * 31) * 8; sum += w[q + k]; }); w[q] += 255 - sum; for (let k = 0; k < 4; k++) if (!w[q + k]) j[q + k] = 0; }
    const attributes = { _P: glb.attr(p, false), _J: glb.attr(j, false), _W: glb.attr(w, true) };
    glb.mesh(l.id, l.lod.map((ix, k) => ({ attributes, indices: glb.index(sorted(Uint16Array.from(ix, (i) => ord[i]))), material: glb.mat('lod' + k) })), { rig: l.rig });
  }
  const rest: number[][] = []; for (const l of looks) rest[l.rig] ??= l.rest.flatMap((v) => v.toArray().map((x) => +x.toFixed(4)));
  glb.mesh('rigs', [{ attributes: { _R: glb.attr(new Int16Array(4), false) }, material: glb.mat('none') }], { names: RIGS, rest }); return glb.save(file);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) { console.error('usage: npx tsx dev/people-build.ts <assets dir>'); process.exit(1); }
  await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
  const looks = build(process.argv[2]).map(finish), size = write(looks, 'public/models/people.glb');
  for (const l of looks) console.log(l.id.padEnd(11), 'verts', String(l.s.n).padStart(5), 'tris', l.lod.map((x) => x.length / 3).join(' / ')); console.log(`people.glb ${(size / 1024).toFixed(0)} KB, ${LODS} levels`);
}
