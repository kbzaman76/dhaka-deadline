/** Clothes of Dhaka, cut to fit a body: shirts, panjabi, kameez, lungi, sari, orna, gamcha, bags. Cloth below the hips hangs on the cloth bones (see src/render/char/cloth.ts). */
import * as THREE from 'three';
import { J } from './skeleton.mjs';
import { brick, bump, BVH, clamp, CLOTH, Field, fresh, lathe, lerp, rad, smooth, smoothNormals, Soup, steps, TAIL, UV, V } from './kit.mjs';

const PI = Math.PI, wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a)), near = (th, at, w) => Math.exp(-((wrapA(th - at) / w) ** 2));
/** Measures of a body: R rest joints, core and arms as soups. */
export function bodyOf(R, core, arms, woman) {
  const r = R.rest, sh = Math.abs(r[J.UpperArmL].x), el = Math.abs(r[J.LowerArmL].x), wr = Math.abs(r[J.WristL].x);
  const b = { R, rest: r, woman, zc: -0.05, hip: r[J.UpperLegL].y, knee: r[J.LowerLegL].y, sh, el, wr, armY: r[J.UpperArmL].y };
  b.armZ = (x) => (x < el ? lerp(r[J.UpperArmL].z, r[J.LowerArmL].z, clamp((x - sh) / (el - sh))) : lerp(r[J.LowerArmL].z, r[J.WristL].z, clamp((x - el) / (wr - el))));
  b.F = new Field(core.clone().keep((c) => Math.abs(c.x) < sh + 0.045), b.zc); b.arm = new BVH(arms); return b;
}
/** Weights of the trunk by height. */
export function trunk(b, y) {
  const R = b.rest, c = [[J.Hips, R[J.Hips].y + 0.02], [J.Abdomen, R[J.Abdomen].y + 0.06], [J.Torso, R[J.Torso].y + 0.08], [J.Chest, R[J.Chest].y + 0.04]];
  if (y <= c[0][1]) return [[J.Hips, 1]];
  for (let i = 0; i < 3; i++) if (y < c[i + 1][1]) { const f = smooth(c[i][1], c[i + 1][1], y); return [[c[i][0], 1 - f], [c[i + 1][0], f]]; }
  return [[J.Chest, 1]];
}
/** Weights of cloth hanging from the hips at angle th (0 = front, growing to the wearer's right). slit: height from which the two halves part at the sides; half: +1 front, -1 back. */
export function hang(b, th, y, slit = 0, half = 0) {
  const u = smooth(b.hip + 0.045, b.hip - 0.11, y), l = smooth(b.knee + 0.1, b.knee - 0.1, y); if (u <= 0) return trunk(b, y);
  let a = wrapA(th); if (slit && half) { const c = half > 0 ? 0 : PI, d = wrapA(a - c); a = c + d * (1 - 0.46 * smooth(slit, slit - 0.16, y)); }
  const f = (((a / (PI * 2)) % 1) + 1) % 1 * 8, i = Math.floor(f) % 8, k = (i + 1) % 8, s = f - Math.floor(f), o = trunk(b, y).map(([j, w]) => [j, w * (1 - u)]);
  o.push([CLOTH + i, u * (1 - l) * (1 - s)], [CLOTH + k, u * (1 - l) * s], [CLOTH + 8 + i, u * l * (1 - s)], [CLOTH + 8 + k, u * l * s]); return o;
}
/** Cloth round the body axis, from the first height down to the last. dye may be a function of height. */
export function loft(b, { ys, ths = null, seg = 28, r, dye, a0 = -PI, a1 = PI, sk, y = null, zc = b.zc, ru = 0.17, v = UV.y, fold = null }) {
  const s = new Soup(), cols = ths ?? steps(a0, a1, seg), dy = typeof dye === 'function' ? dye : () => dye;
  const row = (h, d) => cols.map((th) => { const yy = y ? y(th, h) : h, q = r(th, yy, h), p = V(Math.sin(th) * q, yy, zc - Math.cos(th) * q); const i = s.d(p, d, sk(th, yy), th * ru, v); if (fold) { const k = 1 + fold(th, yy); for (let e = 0; e < 3; e++) s.c[i * 3 + e] *= k; } return i; });
  let last = null, prev = null; for (let j = 0; j + 1 < ys.length; j++) { const d = dy((ys[j] + ys[j + 1]) / 2), top = d === last ? prev : row(ys[j], d); prev = row(ys[j + 1], d); s.sheet([top, prev], false); last = d; }
  return s.face(0, (p) => V(p.x, 0, p.z - zc));
}
/** Mean radius of the bare arm at x. */
export const armR = (b, x) => { let q = 0; const c = V(-x, b.armY, b.armZ(x)); for (let i = 0; i < 12; i++) { const y = Math.cos((i * PI) / 6), z = Math.sin((i * PI) / 6), h = b.arm.ray(c.x, c.y + y * 0.3, c.z + z * 0.3, 0, -y, -z, 0.3); q += h < 0.3 ? 0.3 - h : 0.04; } return q / 12; };
/** Sleeves along both arms. r(t, a): radius from the shoulder end (0) to the hem (1); only: -1 left, 1 right. */
export function sleeves(b, x0, x1, r, dye, { n = 5, seg = 12, drop = 0, only = 0, u = 0.045 } = {}) {
  const s = new Soup(), dy = typeof dye === 'function' ? dye : () => dye;
  for (const d of only ? [only] : [-1, 1]) {
    const t0 = s.tri.length, S = d < 0 ? 'L' : 'R', [cl, up, fo, tw] = [J['Shoulder' + S], J['UpperArm' + S], J['LowerArm' + S], J['Twist' + S]];
    const row = (t, dd) => steps(0, 1, seg).map((e) => { const a = e * PI * 2, x = lerp(x0, x1, t), q = r(t, a), el = smooth(b.el - 0.045, b.el + 0.045, x), c = 1 - smooth(b.sh - 0.02, b.sh + 0.06, x), k = smooth(b.el + 0.03, b.wr, x); return s.d(V(d * x, b.armY + Math.cos(a) * q - drop * t * (0.5 - 0.5 * Math.cos(a)), b.armZ(x) + Math.sin(a) * q), dd, [[cl, c], [up, (1 - c) * (1 - el)], [fo, (1 - c) * el * (1 - k)], [tw, (1 - c) * el * k]], a * u, UV.x); });
    const ts = Array.isArray(n) ? n : steps(0, 1, n); let last = null, prev = null; for (let j = 0; j + 1 < ts.length; j++) { const dd = dy((ts[j] + ts[j + 1]) / 2), top = dd === last ? prev : row(ts[j], dd); prev = row(ts[j + 1], dd); s.sheet([top, prev], false); last = dd; }
    s.face(t0, (p) => V(0, p.y - b.armY, p.z - b.armZ(Math.abs(p.x))));
  }
  return s;
}
/** Sleeve that hugs the arm with some air, down to x1. */
export function fitSleeves(b, x0, x1, dye, { loose = 0.01, flare = 0, only = 0, n = 5 } = {}) {
  const N = 6, R = steps(0, 1, N).map((t) => armR(b, lerp(x0, x1, t)));
  return sleeves(b, x0, x1, (t, a) => { const i = Math.min(N - 1, (t * N) | 0), q = lerp(R[i], R[i + 1], t * N - i); return q + (t < 0.04 ? 0.0015 : loose) + loose * 0.3 * Math.sin(a * 2 + t * 13) * smooth(0, 0.2, t) + flare * t * t; }, dye, { n, only, drop: flare * 0.7 });
}
/** Sleeve turned up: a fat double fold ending at x. */
export function rolled(b, x, dye, { only = 0, w = 0.034, r = null } = {}) {
  const R = r ?? armR(b, x - 0.01) + 0.011, prof = [[-w, -0.006], [-w * 0.92, 0.004], [-w * 0.5, 0.0085], [-0.004, 0.006], [0, 0], [-0.006, -0.014]];
  return sleeves(b, 0, 1, () => 0, dye, { n: 1, only }).keep(() => false).add(...(only ? [only] : [-1, 1]).map((d) => { const s = new Soup(), S = d < 0 ? 'L' : 'R', t = s.tri.length; s.sheet(prof.map(([dx, o], i) => steps(0, 1, 12).map((e) => { const a = e * PI * 2, X = x + dx, q = R + o + 0.0012 * Math.sin(a * 3 + i), f = smooth(b.el - 0.045, b.el + 0.045, X); return s.d(V(d * X, b.armY + Math.cos(a) * q, b.armZ(X) + Math.sin(a) * q), dye, [[J['UpperArm' + S], 1 - f], [J['LowerArm' + S], f]], a * 0.045, UV.x); })), false); return s.face(t, (p) => V(0, p.y - b.armY, p.z - b.armZ(Math.abs(p.x)))); }));
}
export const hull = (...s) => new BVH(fresh(...s));

/**
 * A long cloth laid over the body: knots { p, n: way out, w: half width, off, free: hangs without touching, sk } give the middle line.
 * Folds run along it. edge: dye of a border of the width bw at both long sides; ends: [length, dye] for a band at each end. stiff: 0 soft cloth .. 1 a strap that bridges every bump.
 */
export function ribbon(h, b, knots, dye, { across = 5, along = knots.length * 2, fold = 0.006, folds = 1.5, off = 0.012, edge = null, bw = 0.2, ends = null, u0 = 0, stiff = 0 } = {}) {
  const s = new Soup(), m = across, cp = new THREE.CatmullRomCurve3(knots.map((q) => q.p), false, 'centripetal'), cn = new THREE.CatmullRomCurve3(knots.map((q) => q.n)), out = [];
  const es = steps(-1, 1, m - 1); if (edge) { es.splice(1, 0, -1 + bw); es.splice(es.length - 1, 0, 1 - bw); }
  const len = cp.getLength(), ts = steps(0, 1, along); if (ends) for (const e of [ends[0] / len, 1 - ends[0] / len]) { let k = 0; ts.forEach((t, i) => { if (Math.abs(t - e) < Math.abs(ts[k] - e)) k = i; }); if (k > 0 && k < ts.length - 1) ts[k] = e; }
  let run = 0, was = null; const rows = ts.map((t, i) => {
    const f = t * (knots.length - 1), j = Math.min(knots.length - 2, f | 0), q = f - j, A = knots[j], C = knots[j + 1], p = cp.getPoint(t), d = cp.getTangent(t), nr = cn.getPoint(t).normalize(), side = d.clone().cross(nr).normalize(), w = lerp(A.w, C.w, q), of = lerp(A.off ?? off, C.off ?? off, q), free = q < 0.5 ? A.free : C.free, fd = lerp(A.fold ?? fold, C.fold ?? fold, q);
    if (was) run += p.distanceTo(was); was = p; const sk = A.sk || C.sk ? null : trunk(b, p.y);
    const cells = es.map((e) => { const wave = Math.sin(e * PI * folds + i * 0.35) * fd, c = p.clone().addScaledVector(side, e * w), v = free ? c.clone().addScaledVector(nr, wave) : h.press(c, nr, of + wave + 0.004 * (1 - e * e)), a = A.sk ?? sk ?? trunk(b, v.y), z = C.sk ?? sk ?? trunk(b, v.y); return { v, c, nr, up: v.clone().sub(c).dot(nr), u: run + u0, e: e * w, sk: a === z ? a : [...a.map(([x, k]) => [x, k * (1 - q)]), ...z.map(([x, k]) => [x, k * q])] }; });
    cells.top = Math.max(...cells.map((x) => x.up)); return cells;
  });
  if (stiff) { const top = rows.map((r, i) => { const a = rows[Math.max(0, i - 1)].top, c = rows[Math.min(rows.length - 1, i + 1)].top; return Math.max(r.top, (a + r.top + c) / 3); }); rows.forEach((r, i) => { for (const x of r) x.v.addScaledVector(x.nr, (top[i] - x.up) * stiff); }); }
  for (let c = 0; c + 1 < es.length; c++) {
    const rim = edge && (c === 0 || c === es.length - 2);
    for (const [i0, i1, dd] of ends ? [[0, 1, 2], [1, 2, 0], [2, 3, 2]].map(([a, z, k]) => { const at = [0, ts.findIndex((t) => t >= ends[0] / len - 1e-6), ts.findIndex((t) => t >= 1 - ends[0] / len - 1e-6), ts.length - 1]; return [at[a], at[z], k ? ends[1] : null]; }) : [[0, ts.length - 1, null]]) {
      if (i1 <= i0) continue; const t0 = s.tri.length, kk = dd ?? (rim ? edge : dye);
      s.sheet(rows.slice(i0, i1 + 1).map((r) => [r[c], r[c + 1]].map((q) => { out.push(q.nr); return s.d(q.v, kk, q.sk, q.u, q.e, true); })), false);
      const a = V(), g = V(), k = V(); for (let t = t0; t < s.tri.length; t += 3) { s.at(s.tri[t], a); s.at(s.tri[t + 1], g).sub(a); s.at(s.tri[t + 2], k).sub(a); if (g.cross(k).dot(out[s.tri[t]]) < 0) { const q = s.tri[t + 1]; s.tri[t + 1] = s.tri[t + 2]; s.tri[t + 2] = q; } }
    }
  }
  return s;
}
/** Knot helper: x, y, forward distance from the axis, half width. */
export const kn = (b, x, y, f, w, o = {}) => ({ p: V(x, y, b.zc - f), n: o.n ?? V(x * (o.k ?? 1.4), y > (o.top ?? 1.47) ? 1 : 0.07, -f * 4 - 0.0001).normalize(), w, ...o });
/** Loose shell over a part of the body, pushed out along its normals. */
export function over(s, off, dye) { const o = s.clone(), { acc, id } = smoothNormals(o); for (let i = 0; i < o.n; i++) { o.dyeAt(i, dye); o.x[i * 2 + 1] = UV.flat; } return o.map((p, i) => p.addScaledVector(acc[id[i]], typeof off === 'function' ? off(p) : off)); }

// ------------------------------------------------------------------ upper body
/** Neck hole of a shirt that gets a collar: a round cut this far from the axis of the neck. */
const NECK = 0.068, NZ = -0.043;
export function neckhole(s) { const N = 14, d = Array.from({ length: N }, (_, i) => V(Math.sin((i / N) * PI * 2), 0, -Math.cos((i / N) * PI * 2))), at = (n) => NECK + n.z * NZ, by = (c) => Math.max(...d.map((n) => c.dot(n) - at(n))); for (const n of d) s.split(n, at(n), (c) => c.y > 1.42 && by(c) < 0.02); return s.keep((c) => c.y < 1.42 || by(c) > 0); }
/** Where a collar stands on the shirt. */
const seat = (shirt) => { const h = new BVH(shirt); return (a, r = NECK + 0.006) => { const y = 1.7 - h.ray(Math.sin(a) * r, 1.7, NZ - Math.cos(a) * r, 0, -1, 0); return Number.isFinite(y) ? clamp(y, 1.46, 1.55) : 1.51; }; };
/** Cuts an opening down the front: half width x0 at height y0, growing by k a metre above it, or parted all the way down. */
export function openFront(s, b, y0, x0, k) { const inside = (c) => c.z < b.zc && c.y > y0; for (const d of [-1, 1]) s.split(V(d, -k, 0), x0 - k * y0, (c) => inside(c) && c.x * d > 0); s.split(V(0, 1, 0), y0, (c) => c.z < b.zc && Math.abs(c.x) < x0 + 0.05); return s.keep((c) => !(inside(c) && Math.abs(c.x) < x0 + k * (c.y - y0))); }
/** Turn-down collar, open in front. neck: head and chest; shirt: soup with the neck hole. */
export function collar(b, neck, shirt, dye, { open = 14, spread = 0, tall = 0.032 } = {}) {
  const f = new Field(neck, NZ, 1.3, 1.62), sit = seat(shirt), s = new Soup(), n = 20, sk = [[J.Chest, 0.65], [J.Neck, 0.35]], at = (a, h, r) => V(Math.sin(a) * r, h, NZ - Math.cos(a) * r);
  const rows = [0, 1, 2, 3, 4].map((j) => steps(rad(open), rad(360 - open), n).map((a) => {
    const fr = smooth(0.35, 1, Math.cos(a)), base = Math.min(sit(a), sit(a, NECK + 0.02)), top = Math.max(base + tall * (1 - 0.35 * fr - 0.4 * spread * fr), 1.548 - fr * (0.03 + 0.03 * spread)), u = Math.min(f.r(a, 1.55), 0.07) + 0.009, a2 = a + Math.sin(a) * (spread * 0.5 - 0.04) * fr;
    const p = j === 0 ? at(a, base - 0.006, NECK + 0.001) : j === 1 ? at(a, top, u) : j === 2 ? at(a, top + 0.002, u + 0.006) : j === 3 ? at(a, lerp(top, base, 0.45) + 0.002, Math.max(NECK + 0.012, u + 0.012)) : at(a2, base + 0.004 - 0.034 * fr, NECK + 0.026 + fr * (0.004 + spread * 0.02));
    return s.d(p, dye, sk, a * 0.08, UV.y); }));
  const mid = V(0, 0, NZ); s.sheet(rows.slice(0, 2), false); s.face(0, (p) => mid.clone().sub(p).setY(0)); const t = s.tri.length; s.sheet(rows.slice(1), false); return s.face(t, (p) => p.clone().sub(mid).setY(0.02));
}
/** Standing band collar of a panjabi. */
export function band(b, neck, shirt, dye, { h = 0.028, open = 5 } = {}) {
  const f = new Field(neck, NZ, 1.3, 1.62), sit = seat(shirt), a = rad(open), base = (th) => Math.min(sit(th), sit(th, NECK + 0.012));
  return loft(b, { ys: [0, 1, 2, 3, 4], zc: NZ, a0: a, a1: PI * 2 - a, seg: 20, dye, ru: 0.08, sk: () => [[J.Chest, 0.62], [J.Neck, 0.38]], y: (th, q) => { const y = base(th), t = Math.max(y + h, 1.545 - 0.03 * smooth(0.3, 1, Math.cos(th)) + (h - 0.028)); return [t - 0.012, t, t + 0.0004, lerp(y, t, 0.5), y - 0.004][q]; },
    r: (th, yy, q) => { const u = Math.min(f.r(th, 1.55), 0.07) + 0.007; return [u - 0.002, u, u + 0.004, lerp(NECK, u, 0.5) + 0.006, NECK + 0.006][q]; } });
}
/** Button strip down the front with its buttons. */
export function placket(b, h, dye, button, { y0 = 1.49, y1 = 0.9, w = 0.016, n = 5, off = 0.004, sk = null, skew = 0 } = {}) {
  const ks = steps(y0, y1, 6).map((y) => ({ p: V(skew, y, b.zc - 0.1), n: V(0, y > 1.45 ? 0.4 : 0.02, -1).normalize(), w, off, sk: sk ? sk(y) : y < b.hip + 0.05 ? hang(b, 0, y) : null })), s = ribbon(h, b, ks, dye, { across: 2, along: 9, fold: 0 }), hb = hull(s);
  if (button) for (const y of steps(y0 - 0.035, y1 + 0.05, n - 1)) { const p = hb.press(V(skew, y, b.zc - 0.1), V(0, 0, -1), 0.0025), t = s.tri.length, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => s.d(p.clone().add(V(u * 0.0052, v * 0.0052, 0)), button, sk ? sk(y) : y < b.hip + 0.05 ? hang(b, 0, y) : trunk(b, y))); s.quad(...q); s.face(t, () => V(0, 0, -1)); }
  return s;
}
/** Sewn-on pocket. */
export function pocket(b, h, x, y, w, ht, dye, flap = null) { const s = new Soup(), c = V(x, y, b.zc - 0.08), n = V(x * 1.1, 0.02, -0.22).normalize(), r = V(0, 1, 0).cross(n).normalize(), at = (u, v, o) => h.press(c.clone().addScaledVector(r, u * w / 2).add(V(0, v * ht / 2, 0)), n, o); const g = (us, vs, o, d) => { const t = s.tri.length; s.sheet(vs.map((v, j) => us.map((u, i) => { const rim = i === 0 || j === 0 || i === us.length - 1 || j === vs.length - 1, p = at(u, v, rim ? 0.0005 : o); return s.d(p, d, trunk(b, p.y), u * w / 2, UV.y); })), false); s.face(t, () => n); }; g([-1, -0.94, 0.94, 1], [-1, -0.92, 0.92, 1], 0.005, dye); if (flap) g([-1.04, -0.98, 0.98, 1.04], [0.55, 0.62, 1.0, 1.06], 0.0095, flap); return s; }
/** Short shirt that hangs over trousers or lungi. top: soup with the chest, cut at `cut`. */
export function shirt(b, top, dye, { hem = 0.86, cut = 1.31, ease = 0.016, tail = 0.03, open = 0, folds = 0.005 } = {}) {
  return fresh(top.clone().clip(V(0, 1, 0), cut), loft(b, { ys: [cut + 0.004, cut - 0.08, cut - 0.17, cut - 0.26, cut - 0.35, hem], dye, seg: 26, ...(open ? { a0: rad(open), a1: PI * 2 - rad(open) } : {}),
    r: (th, y) => { const t = smooth(cut + 0.004, hem, y); return Math.max(b.F.r(th, y) + lerp(0.0015, ease, t), b.F.r(th, 1.03) * lerp(0.9, 1.06, t)) + folds * t * Math.sin(th * 7 + y * 20); }, y: (th, y) => (y === hem ? y + tail * Math.sin(th) ** 2 : y), sk: (th, y) => hang(b, th, y), fold: (th, y) => 0.13 * smooth(cut, hem, y) * Math.sin(th * 7 + y * 20) }));
}
/** Long shirt with open sides: panjabi, kameez, kurti. dyes: { main, hem, bw } hem band. */
export function tunic(b, chest, dye, { top = 1.33, hem = 0.55, slit = 0.86, ease = 0.02, flare = 0.035, folds = 0.006, bandDye = null, bw = 0.03 } = {}) {
  const F = b.F, r = (th, y) => { const q = smooth(top, top - 0.16, y), w = smooth(b.hip + 0.12, hem, y), waist = F.r(th, Math.max(y, b.hip - 0.06)); return Math.max(waist, y < b.hip ? F.r(th, y) * 0.985 : 0) + lerp(0.002, ease, q) + flare * w + folds * w * Math.sin(th * 8 + 1) + 0.003 * q * Math.sin(th * 5 + y * 26); };
  const y = (th, q) => (q === top ? q + 0.05 * Math.cos(th) ** 2 : q <= hem + bw + 1e-6 && slit ? q + 0.02 * Math.sin(th) ** 2 : q), e = rad(5), low = [...steps(slit, hem + (bandDye ? bw : 0), 4), ...(bandDye ? [hem] : [])], dy = bandDye ? (q) => (q < hem + bw ? bandDye : dye) : dye, o = { r, y, dye: dy, fold: (th, q) => 0.16 * smooth(b.hip + 0.16, hem, q) * Math.sin(th * 8 + 1) + 0.05 * Math.sin(th * 5 + q * 26) };
  const half = (m) => [m - PI / 2 - e, ...steps(m - PI / 2, m + PI / 2, 12), m + PI / 2 + e];
  const up = loft(b, { ...o, ys: [top, top - 0.07, top - 0.16, top - 0.25, (top - 0.25 + slit) / 2, slit], seg: 24, a0: -PI, a1: PI, sk: (th, q) => hang(b, th, q) });
  return fresh(chest.clone().clip(V(0, 1, 0), top - 0.012), up, loft(b, { ...o, ys: low, ths: half(0), sk: (th, q) => hang(b, th, q, slit, 1) }), loft(b, { ...o, ys: low, ths: half(PI).slice(1, -1), sk: (th, q) => hang(b, th, q, slit, -1) }));
}
/** Row of embroidery round neck and chest of a panjabi or kameez: a U or V shaped strip. */
export function yoke(b, h, dye, { y0 = 1.5, y1 = 1.3, w = 0.055, bw = 0.012, round = true } = {}) {
  const pts = steps(-1, 1, 12).map((t) => { const a = Math.abs(t), x = round ? w * Math.sign(t) * Math.min(1, a * 1.9) ** 0.5 : w * t, y = round ? y1 + (y0 - y1) * a ** 2.2 : y1 + (y0 - y1) * a; return { p: V(x, y, b.zc - 0.08), n: V(x, y > 1.46 ? 0.5 : 0.03, -0.2).normalize(), w: bw, off: 0.003 }; });
  return ribbon(h, b, pts, dye, { across: 2, along: 24, fold: 0, off: 0.004 });
}

// ------------------------------------------------------------------ wrapped cloth
/** Lungi or sari round the hips. hx, hz: half width and depth at the hem; pleat: depth of the front pleats at angle pa. */
export function wrap(b, dye, { top = 1.05, hem = 0.13, hx = 0.2, hz = 0.155, pleat = 0.01, pa = 0.12, pw = 0.5, rise = 0, ys = null, folds = 0.007, ease = 0.014, seg = 30, pn = 16, tuck = 0 } = {}) {
  const F = b.F; return loft(b, { ys: ys ?? [top, top - 0.02, ...steps(top - 0.1, hem, 7)], seg, dye, ru: 0.25, fold: (th, y) => smooth(top, top - 0.2, y) * (0.14 * Math.sin(th * 7 + 0.6) + 0.22 * near(th, pa, pw) * Math.cos(th * pn)), sk: (th, y) => hang(b, th, y),
    r: (th, y) => { const t = smooth(b.hip - 0.02, hem, y), body = F.r(th, y), hip = F.r(th, b.hip - 0.08) + ease, ell = 1 / Math.hypot(Math.sin(th) / hx, Math.cos(th) / hz), base = y > b.hip - 0.08 ? body + ease : Math.max(body + 0.012, lerp(hip, ell, t)), g = smooth(top, top - 0.25, y); return base - (tuck ? tuck * smooth(0.4, 0.5, y) : 0) + g * (pleat * near(th, pa, pw) * (0.6 + 0.8 * Math.cos(th * pn)) + folds * (0.4 + t) * Math.sin(th * 7 + 0.6)); },
    y: (th, y) => (y <= hem + 0.05 ? y + rise * near(th, pa, 0.45) : y) });
}
/** Rolled top of a lungi with the knot in front. */
export function waistRoll(b, y, dye, { knot = 0.02 } = {}) {
  const f = [[0.03, 0.002], [0.022, 0.02], [-0.002, 0.024], [-0.024, 0.012]], s = loft(b, { ys: f.map(([d]) => y + d), dye, seg: 24, ru: 0.19, r: (th, h, q) => b.F.r(th, h) + f.reduce((a, [d, o]) => (Math.abs(y + d - q) < 1e-6 ? o : a), 0) + 0.004 * Math.sin(th * 9), sk: (_t, h) => trunk(b, h) });
  const z = b.zc - b.F.r(0, y); return s.add(lathe([[0, 0.012], [0.012, 0.025], [0.034, 0.022], [0.048, 0.007]].map(([d, r]) => ({ c: V(knot, y + 0.004 - d * 0.35, z - d + 0.012), r, rz: r * 0.72 })), 8, dye, trunk(b, y), 'z'));
}
/** Belt or cord. */
export const belt = (b, y0, y1, dye, off = 0.011) => loft(b, { ys: [y0, y0 - 0.002, y1 + 0.002, y1], dye, seg: 24, r: (th, y, q) => b.F.r(th, y) + (q === y0 || q === y1 ? off * 0.3 : off), sk: (_t, y) => trunk(b, y) });

// ------------------------------------------------------------------ scarves
/** Gamcha or shawl round the neck, both ends in front (or one thrown back). */
export function scarf(b, h, dye, { w = 0.045, len = 0.34, off = 0.024, ends = null, edge = null, bw = 0.12, back = false, fold = 0.007 } = {}) {
  const side = (d, l) => [[0.098, 1.5 - l, 0.15], [0.095, 1.5 - l * 0.55, 0.16], [0.087, 1.4, 0.13], [0.080, 1.5, 0.045], [0.045, 1.545, -0.055]].map(([x, y, f]) => ({ p: V(x * d, y, b.zc - f), n: V(x * d * 2.2, y > 1.47 ? 0.75 : 0.08, -f * 3 - 0.001).normalize(), w, off, sk: y < 1.5 - l * 0.6 ? trunk(b, Math.max(y, 1.2)) : null }));
  const thrown = (d) => [[0.105, 1.14, -0.15], [0.108, 1.3, -0.15], [0.105, 1.42, -0.12], [0.095, 1.505, -0.01], [0.055, 1.47, 0.09], [0.0, 1.455, 0.11]].map(([x, y, f]) => ({ p: V(x * d, y, b.zc - f), n: V(x * d * 1.5, y > 1.47 ? 1 : 0.1, -f * 4 - 0.001).normalize(), w, off }));
  const k = back ? [...side(-1, len), ...[[0.05, 1.53, -0.04]].map(([x, y, f]) => ({ p: V(x, y, b.zc - f), n: V(x * 2, 0.8, 0.2).normalize(), w, off })), ...thrown(1).slice(0, 5).reverse()] : [...side(-1, len), ...side(1, len * 0.94).reverse()];
  return ribbon(h, b, k, dye, { along: 28, across: 5, fold, folds: 2.2, off, ends, edge, bw });
}
/** Orna worn across: over the left shoulder, tied at the right hip with two tails. Returns the part on the trunk and the part at the hip. */
export function ornaTied(b, h, dye, { edge = null, w = 0.062, off = 0.02, tail = 0.34 } = {}) {
  const c = [kn(b, 0.165, 1.09, -0.035, w * 0.62), kn(b, 0.1, 1.2, 0.13, w * 0.95), kn(b, 0.0, 1.32, 0.16, w * 1.05), kn(b, -0.075, 1.43, 0.115, w), kn(b, -0.092, 1.512, 0.0, w * 0.9), kn(b, -0.07, 1.42, -0.115, w), kn(b, 0.02, 1.28, -0.14, w * 1.05), kn(b, 0.115, 1.16, -0.115, w * 0.9), kn(b, 0.168, 1.085, -0.035, w * 0.62)];
  const chest = ribbon(h, b, c, dye, { along: 32, across: 6, fold: 0.006, folds: 2.2, off, edge, bw: 0.16 }), y = 1.085, p = h.press(V(0.12, y, b.zc + 0.03), V(1, 0, 0.12).normalize(), 0.014, 0.3), hip = fresh(lathe([[-0.026, 0.3], [-0.012, 1], [0.012, 1], [0.026, 0.35]].map(([d, k]) => ({ c: V(p.x, p.y + d, p.z), r: 0.022 * k, rz: 0.028 * k })), 8, dye, trunk(b, y)));
  for (const [dz, l, a] of [[0.03, tail, 0.5], [-0.018, tail * 0.82, 0.32]]) { const th = PI / 2 + dz * 4, at = (t) => { const yy = y - 0.012 - l * t, r = Math.max(b.F.r(th, yy), b.F.r(th, 1.0)) + 0.03 + 0.03 * t; return { p: V(Math.sin(th) * r, yy, b.zc - Math.cos(th) * r + dz * t), n: V(Math.sin(th), 0.05, -Math.cos(th)), w: lerp(0.016, 0.05, smooth(0, 0.6, t)), free: true, fold: 0.010 * t + 0.003, sk: hang(b, th, yy) }; }; hip.add(ribbon(h, b, steps(0, 1, 4).map(at), dye, { along: 8, across: 5, folds: 2 + a, edge, bw: 0.2 })); }
  return { chest, hip };
}
/** Orna in front, both ends behind the shoulders, swinging on a tail bone. */
export function ornaBack(b, h, dye, { edge = null, w = 0.066, len = 0.62, ends = null } = {}) {
  const half = (d) => [[0.122, 1.47 - len, -0.165], [0.120, 1.47 - len * 0.55, -0.15], [0.107, 1.4, -0.12], [0.1, 1.51, 0.0], [0.082, 1.4, 0.13]].map(([x, y, f]) => kn(b, x * d, y, f, y > 1.45 ? 0.05 : w, { k: 1.2, off: y > 1.45 ? 0.026 : 0.02, free: y < 1.1, sk: y < 1.2 ? [[J.Chest, 0.55], [J.Hips, 0.45]] : null }));
  return ribbon(h, b, [...half(-1), kn(b, 0, 1.27, 0.17, 0.075, { off: 0.02 }), ...half(1).reverse()], dye, { along: 30, across: 6, fold: 0.008, folds: 2, edge, bw: 0.16, ends });
}

// ------------------------------------------------------------------ things carried
/** Cloth shoulder bag with a broad strap: bag at one hip, a little behind, strap over the other shoulder. */
export function jhola(b, h, dye, strapDye, { d = 1, w = 0.3, ht = 0.27, y = 0.92, fringe = null, bandDye = null, flap = null } = {}) {
  const at = (x, yy, f) => ({ p: V(x * d, yy, b.zc - f), n: V(x * d * 0.9, yy > 1.47 ? 1 : 0.12, -f * 3).normalize(), w: 0.021 });
  const strap = ribbon(h, b, [at(0.172, 1.04, 0.0), at(0.135, 1.17, 0.12), at(-0.01, 1.355, 0.17), at(-0.088, 1.505, 0.02), at(-0.04, 1.41, -0.12), at(0.075, 1.23, -0.135), at(0.165, 1.04, -0.075)], strapDye, { across: 3, along: 24, fold: 0, off: 0.011, stiff: 0.85 });
  const s = new Soup(), a = rad(118), n = V(Math.sin(a) * d, 0, -Math.cos(a)), r = V(-n.z, 0, n.x), rr = Math.max(b.F.r(a * d, 1.0), b.F.r(a * d, 0.92)) + 0.014, c = V(Math.sin(a) * d * rr, y, b.zc - Math.cos(a) * rr), sk = (p) => { const t = trunk(b, Math.max(p.y, 1.0)), k = CLOTH + (d > 0 ? 3 : 5), f = 0.4 * smooth(1.06, 0.8, p.y); return [...t.map(([j, q]) => [j, q * (1 - f)]), [k, f]]; };
  const ring = (v, k, thick, dy) => steps(0, 1, 16).map((e) => { const t = e * PI * 2, cx = Math.cos(t), sx = Math.sin(t), q = 0.55, x = Math.sign(cx) * Math.abs(cx) ** q * w / 2 * k, o = (Math.sign(sx) * Math.abs(sx) ** q * 0.5 + 0.5) * thick, sag = 0.012 * (1 - (x / (w / 2)) ** 2) * (v > 0.8 ? 1 : 0), p = c.clone().addScaledVector(r, x).addScaledVector(n, o).add(V(0, (v - 0.5) * ht - sag, 0)); return s.d(p, dy, sk(p), e * (w + thick) * 2, UV.y); });
  const prof = [[0, 0.86, 0.035], [0.03, 0.95, 0.062], [0.2, 1.03, 0.085], [0.45, 1.02, 0.086], [0.7, 0.97, 0.07], [0.9, 0.93, 0.045], [1, 0.9, 0.022]], band = (v) => bandDye && v > 0.2 && v < 0.45;
  for (let j = 0; j + 1 < prof.length; j++) { const dy = band((prof[j][0] + prof[j + 1][0]) / 2) ? bandDye : dye; s.sheet([ring(...prof[j], dy), ring(...prof[j + 1], dy)], false); }
  const mid = c.clone().addScaledVector(n, 0.035); s.face(0, (p) => p.clone().sub(mid).setY(0)); const t = s.tri.length, bot = ring(...prof[0], dye), m = s.d(c.clone().add(V(0, -ht / 2, 0)).addScaledVector(n, 0.017), dye, sk(c)); for (let i = 0; i < 16; i++) s.t(bot[i], bot[i + 1], m); s.face(t, () => V(0, -1, 0));
  if (fringe) for (const x of steps(-0.8, 0.8, 8)) { const p = c.clone().addScaledVector(r, x * w / 2 * 0.95).addScaledVector(n, 0.03).add(V(0, -ht / 2 - 0.018, 0)); s.add(brick(p, 0.005, 0.024, 0.005, fringe, sk(p))); }
  if (flap) { const t1 = s.tri.length; s.sheet([[1.0, 0.024], [0.99, 0.05], [0.8, 0.066], [0.62, 0.082], [0.5, 0.09]].map(([v, o], j) => steps(-1, 1, 6).map((u) => { const p = c.clone().addScaledVector(r, u * w / 2 * (0.95 - 0.1 * (j === 4 ? 1 : 0))).addScaledVector(n, o + 0.004 - 0.012 * u ** 4).add(V(0, (v - 0.5) * ht - (j === 4 ? 0.02 * (1 - u * u) : 0), 0)); return s.d(p, flap, sk(p), u * w / 2, UV.y); })), false); s.face(t1, () => n); }
  return { strap, bag: s };
}
/** Bundle in a knotted cloth, tied slantwise across the back. */
export function bundle(b, h, dye, { r = 0.1 } = {}) {
  const back = h.press(V(0.01, 1.27, b.zc + 0.03), V(0, 0, 1), 0, 0.3), c = V(0.01, 1.27, back.z + r * 0.38), sk = (p) => trunk(b, clamp(p.y, 1.2, 1.42)), s = lathe([[-1, 0.25], [-0.86, 0.62], [-0.45, 0.96], [0, 1.04], [0.45, 0.94], [0.86, 0.6], [1, 0.22]].map(([x, k]) => ({ c: V(c.x + x * r * 1.65, c.y + 0.012 * Math.sin(x * 4), c.z), r: r * 0.95 * k, rz: r * 0.74 * k })), 14, dye, sk, 'x').map((p) => { p.applyAxisAngle(V(0, 0, 1), 0); const a = -0.42, x = p.x - c.x, y = p.y - c.y; p.x = c.x + x * Math.cos(a) - y * Math.sin(a); p.y = c.y + x * Math.sin(a) + y * Math.cos(a); p.z = Math.max(p.z, h.press(V(p.x, p.y, b.zc + 0.03), V(0, 0, 1), 0.002, 0.3).z); });
  const k = [kn(b, 0.165, 1.12, -0.1, 0.03), kn(b, 0.15, 1.15, 0.05, 0.032), kn(b, 0.05, 1.27, 0.15, 0.036), kn(b, -0.075, 1.42, 0.12, 0.036), kn(b, -0.095, 1.512, 0.0, 0.034), kn(b, -0.115, 1.41, -0.12, 0.032)]; s.add(ribbon(h, b, k, dye, { across: 4, along: 20, fold: 0.004, folds: 2, off: 0.014, stiff: 0.5 }));
  const knot = h.press(V(0.055, 1.27, b.zc - 0.1), V(0.15, 0, -1).normalize(), 0.03, 0.3); s.add(lathe([[-0.02, 0.4], [0, 1], [0.02, 0.4]].map(([x, q]) => ({ c: V(knot.x, knot.y + x, knot.z), r: 0.02 * q })), 7, dye, trunk(b, 1.27))); return s;
}
/** Handbag under the right arm on two short straps. */
export function handbag(b, h, dye, metal, { y = 1.1 } = {}) {
  const x = b.sh + 0.012, z = b.zc, sk = [[J.Chest, 0.6], [J.Hips, 0.4]], CH = [[J.Chest, 1]], s = new Soup();
  s.add(ribbon(h, b, [[x + 0.05, y + 0.09, 0.05], [x + 0.03, 1.36, 0.08], [x - 0.02, 1.505, 0.0], [x + 0.03, 1.36, -0.085], [x + 0.05, y + 0.09, -0.05]].map(([px, yy, f]) => ({ p: V(px, yy, z - f), n: V(0.4, yy > 1.47 ? 1 : 0.1, -f * 6).normalize(), w: 0.009, free: yy < 1.45, sk: CH })), dye, { across: 2, along: 14, fold: 0, off: 0.014, stiff: 1 }));
  s.add(brick(V(x + 0.055, y, z), 0.036, 0.088, 0.135, dye, sk, null, 0.84), brick(V(x + 0.092, y + 0.02, z), 0.003, 0.03, 0.05, metal, sk)); return s;
}
/** Three-storey lunch carrier on a short strap at the hip. */
export function tiffin(b, steel, dark, { d = 1, y = 0.9, a = 112 } = {}) {
  const th = rad(a) * d, r = Math.max(b.F.r(th, 1.0), b.F.r(th, 0.9)) + 0.072, c = V(Math.sin(th) * r, y, b.zc - Math.cos(th) * r), k = CLOTH + (d > 0 ? 3 : 5), sk = [[J.Hips, 0.62], [k, 0.38]], R = 0.062, s = new Soup();
  for (let i = 0; i < 3; i++) s.add(lathe([[0, 0.94], [0.006, 1], [0.05, 1], [0.052, 1.05], [0.058, 1.05]].map(([q, f]) => ({ c: V(c.x, c.y - 0.1 + i * 0.058 + q, c.z), r: R * f })), 14, steel, sk, 'y', i === 0));
  s.add(lathe([[0.074, 1.04], [0.084, 0.9], [0.092, 0.35], [0.1, 0.12]].map(([q, f]) => ({ c: V(c.x, c.y + q, c.z), r: R * f })), 14, steel, sk));
  const n = V(Math.sin(th), 0, -Math.cos(th)), t = V(-n.z, 0, n.x), q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -th); for (const u of [-1, 1]) s.add(brick(c.clone().addScaledVector(t, u * (R + 0.007)).add(V(0, 0.01, 0)), 0.0035, 0.122, 0.009, dark, sk, q)); s.add(brick(c.clone().add(V(0, 0.135, 0)), R + 0.01, 0.005, 0.01, dark, sk, q)); return s;
}
export { TAIL };
