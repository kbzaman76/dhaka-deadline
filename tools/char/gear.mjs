/** Gear that every outfit wears: vests, helmet, the life clock on the left forearm, the things held while healing, reloading and throwing. */
import { J, PROP } from './skeleton.mjs';
import { BVH, box, clamp, cls, dye, hex, K, lerp, mulc, orient, PAT, rad, smooth, Soup, strap, tube, V } from './kit.mjs';

const TORSO = new Set([J.Hips, J.Abdomen, J.Torso, J.Chest, J.Neck, J.ShoulderL, J.ShoulderR]);
export class Fit {
  /** Radius field R(theta, y) of the clothed torso, dilated and smoothed so armour sits over folds instead of following them. */
  constructor(body, rest) {
    this.body = body; this.rest = rest; const tri = [];
    for (let t = 0; t < body.tri.length; t += 3) {
      let ok = true;
      for (let k = 0; k < 3; k++) { const i = body.tri[t + k]; let w = 0; for (let q = 0; q < 4; q++) if (TORSO.has(body.j[i * 4 + q])) w += body.w[i * 4 + q]; if (w < 0.55) ok = false; }
      if (ok) tri.push(body.tri[t], body.tri[t + 1], body.tri[t + 2]);
    }
    this.bvh = new BVH(body.p, tri); this.all = new BVH(body);
    this.y0 = 0.84; this.y1 = 1.56; this.nt = 72; this.ny = 46; this.zc = rest[J.Torso].z;
    const { nt, ny } = this, raw = new Float32Array(nt * ny);
    for (let y = 0; y < ny; y++) for (let t = 0; t < nt; t++) {
      const a = (t / nt) * Math.PI * 2, yy = this.y0 + ((this.y1 - this.y0) * y) / (ny - 1), dx = Math.sin(a), dz = -Math.cos(a);
      const d = this.bvh.ray(dx * 0.6, yy, this.zc + dz * 0.6, -dx, 0, -dz); raw[y * nt + t] = d < 0.6 ? 0.6 - d : 0;
    }
    for (let y = 0; y < ny; y++) for (let t = 0; t < nt; t++) if (!raw[y * nt + t]) { let s = 0, n = 0; for (let k = 1; k < nt / 2 && !n; k++) for (const q of [t + k, t - k]) { const v = raw[y * nt + ((q + nt) % nt)]; if (v) { s += v; n++; } } raw[y * nt + t] = n ? s / n : 0.1; }
    const at = (f, y, t) => f[clamp(y, 0, ny - 1) * nt + ((t + nt) % nt)];
    let f = raw.map((_, i) => { const y = (i / nt) | 0, t = i % nt; let m = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) m = Math.max(m, at(raw, y + b, t + a)); return m; });
    for (let it = 0; it < 3; it++) f = f.map((_, i) => { const y = (i / nt) | 0, t = i % nt; let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += at(f, y + b, t + a) * (2 - Math.abs(a)) * (2 - Math.abs(b)); return s / 16; });
    this.R = f.map((v, i) => Math.max(v, raw[i]));
  }
  r(th, y) {
    const { nt, ny } = this, a = ((th / (Math.PI * 2)) * nt + nt * 4) % nt, b = clamp(((y - this.y0) / (this.y1 - this.y0)) * (ny - 1), 0, ny - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, R = this.R, n = (x) => x % nt;
    return lerp(lerp(R[j * nt + i], R[j * nt + n(i + 1)], u), lerp(R[(j + 1) * nt + i], R[(j + 1) * nt + n(i + 1)], u), v);
  }
  pt(th, y, off = 0) { const r = this.r(th, y) + off; return V(Math.sin(th) * r, y, this.zc - Math.cos(th) * r); }
  /** Smooth torso weights by height; arms never pull on armour. */
  skin(p) {
    const R = this.rest, y = p.y, c = [[J.Hips, R[J.Hips].y + 0.02], [J.Abdomen, R[J.Abdomen].y + 0.06], [J.Torso, R[J.Torso].y + 0.08], [J.Chest, R[J.Chest].y + 0.04]];
    if (y <= c[0][1]) return [[J.Hips, 1]];
    for (let i = 0; i < 3; i++) if (y < c[i + 1][1]) { const f = smooth(c[i][1], c[i + 1][1], y); return [[c[i][0], 1 - f], [c[i + 1][0], f]]; }
    return [[J.Chest, 1]];
  }
}

/**
 * Padded sheet over a parametric surface: a raised, bevelled panel whose rim tucks back to `base`.

 */
function panel(s, F, { map, nu = 6, nv = 6, base = -0.006, off = 0.02, bevel = 0.012, edge = 0.035, col, m, bulge = 0, skin, core }) {
  const t0 = s.tri.length;
  const us = [0, 0.0001, edge, ...Array.from({ length: nu - 1 }, (_, i) => lerp(edge, 1 - edge, (i + 1) / nu)), 1 - edge, 0.9999, 1];
  const vs = [0, 0.0001, edge, ...Array.from({ length: nv - 1 }, (_, i) => lerp(edge, 1 - edge, (i + 1) / nv)), 1 - edge, 0.9999, 1];
  const h = (x, arr, i) => (i === 0 || i === arr.length - 1 ? 0 : i === 1 || i === arr.length - 2 ? 1 : 2);
  const id = vs.map((v, j) => us.map((u, i) => {
    const e = Math.min(h(u, us, i), h(v, vs, j)), o = e === 0 ? base : e === 1 ? off - bevel : off + bulge * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2);
    const q = map(u, v), p = q.isVector3 ? q.clone().addScaledVector(q.n, o) : F.pt(q.th, q.y, o);
    return s.v(p, typeof col === 'function' ? col(u, v) : col, m, skin ? skin(p) : F.skin(p));
  }));
  for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < us.length - 1; i++) {
    if ((i === 0 || i === us.length - 2) && (j === 0 || j === vs.length - 2)) continue; // corners stay open under the rim
    s.quad(id[j][i], id[j][i + 1], id[j + 1][i + 1], id[j + 1][i]);
  }
  orient(s, t0, core ?? ((p) => V(p.x, 0, p.z - F.zc)));
}

/** Over-the-shoulder path in the plane x = const, from the front at yf over the trapezius to the back at yb. */
function overShoulder(F, xf, xb, yf, yb, n = 9) {
  const zc = F.zc, pts = [];
  for (let i = 0; i < n; i++) {
    const a = lerp(-10, 190, i / (n - 1)), x = lerp(xf, xb, i / (n - 1)), cy = lerp(yf, yb, i / (n - 1)) + 0.01, dy = Math.sin(rad(a)), dz = -Math.cos(rad(a));
    const d = F.bvh.ray(x, cy + dy * 0.4, zc + dz * 0.4, 0, -dy, -dz), r = d < 0.4 ? 0.4 - d : 0.1; // the torso only: the head is in the way of a vertical ray
    const p = V(x, cy + dy * r, zc + dz * r); p.n = V(0, dy, dz); pts.push(p);
  }
  for (let i = 1; i < n - 1; i++) { const t = V().subVectors(pts[i + 1], pts[i - 1]).normalize(), nn = V(t.x * 0, t.z, -t.y); if (nn.dot(pts[i].n) < 0) nn.negate(); pts[i].n = nn.normalize(); }
  return pts;
}

export function makeVest(F, lvl, o) {
  const s = new Soup(), g = o.g === 'f' ? 0.92 : 1;
  const C = [null,
    { a: hex('#6b7050'), b: hex('#4f543a'), t: hex('#33362a') },
    { a: hex('#a78a5c'), b: hex('#8a6f47'), t: hex('#4a3d2a') },
    { a: hex('#3a4048'), b: hex('#2a2e34'), t: hex('#17191c') }][lvl];
  const top = 1.445, bot = lvl === 1 ? 1.12 : 1.09, th = [0, 0.014, 0.026, 0.036][lvl], W = rad(lvl === 1 ? 50 : 54);
  const plate = (back) => ({ map: (u, v) => { // shooter's-cut plate: the top corners slope in toward the neck
    const cut = smooth(0.72, 1, v) * 0.42, a = (u * 2 - 1) * W * (1 - cut) * g; return { th: (back ? Math.PI : 0) + (back ? -a : a) * (back ? 1 : -1) * -1, y: lerp(bot, top - (back ? 0 : 0.02), v) };
  } });
  const cum = lvl === 1 ? 0.007 : 0.013;
  // cummerbund wraps both flanks under the arms
  for (const sd of [1, -1]) panel(s, F, { map: (u, v) => { const a = lerp(38, 142, u) ; return { th: sd * rad(sd > 0 ? a : 180 - a), y: lerp(bot + 0.02, lvl === 1 ? 1.25 : 1.29, v) }; }, nu: 6, nv: lvl === 1 ? 2 : 4, off: cum, bevel: 0.004, edge: 0.05, col: lvl > 1 ? (u, v) => (Math.round(v * 6) % 2 ? C.b : mulc(C.b, 0.72)) : C.b, m: cls('cloth') });
  for (const back of [false, true]) panel(s, F, { ...plate(back), nu: 6, nv: 5, off: th, bevel: Math.min(0.012, th * 0.6), edge: 0.05, col: C.a, m: cls('cloth'), bulge: lvl * 0.002 });
  for (const x of [0.078 * g, -0.078 * g]) {
    const pts = overShoulder(F, x, x * 1.02, 1.42, 1.42);
    strap(s, pts, lvl === 1 ? 0.044 : 0.056, lvl === 1 ? 0.012 : 0.02, C.b, cls('cloth'), [[J.Chest, 1]]);
    if (lvl === 3) strap(s, pts.slice(2, 7).map((p) => { const q = p.clone().addScaledVector(p.n, 0.018); q.n = p.n; return q; }), 0.062, 0.012, C.a, cls('cloth'), [[J.Chest, 1]]);
  }
  const at = (deg, y, off = 0) => { const a = rad(deg), p = F.pt(a, y, off), e = 0.03, t1 = F.pt(a + 0.12, y).sub(F.pt(a - 0.12, y)).normalize(), t2 = F.pt(a, y + e).sub(F.pt(a, y - e)).normalize(); const n = V().crossVectors(t1, t2).normalize(); if (n.dot(V(Math.sin(a), 0, -Math.cos(a))) < 0) n.negate(); const r = V().crossVectors(t2, n).normalize(); return { p, n, u: t2, r }; };
  const pouch = (deg, y, w, h, d, col, lid, o2 = {}) => { const f = at(deg, y, th - 0.004); box(s, f.p, f.r, f.u, f.n, w, h, d, Math.min(0.01, d * 0.35), col, cls(o2.k ?? 'cloth'), F.skin(f.p), { lid, top: o2.top ?? 1 }); };
  if (lvl === 1) {
    for (const a of [-20, 20]) pouch(a, 1.19, 0.066, 0.085, 0.022, C.b, C.t);
    pouch(-24, 1.35, 0.045, 0.05, 0.014, C.b, C.t);
    pouch(180, 1.33, 0.11, 0.035, 0.006, C.t, C.t);
  } else {
    for (const a of [-27, 0, 27]) pouch(a, 1.175, 0.066, 0.12, 0.032, C.b, C.t);
    if (lvl === 3) for (const a of [-27, 0, 27]) pouch(a, 1.165, 0.052, 0.085, 0.048, C.a, C.t);
    pouch(26, 1.355, 0.042, 0.085, 0.03, C.t, C.t, { k: 'plastic' }); // radio
    { const f = at(26, 1.44, th + 0.012); box(s, f.p, f.r, V(0, 1, 0), f.n, 0.009, 0.09, 0.009, 0.002, C.t, cls('rubber'), [[J.Chest, 1]]); }
    pouch(-24, 1.35, 0.06, 0.045, 0.012, C.b, C.b);
    for (const y of [1.2, 1.25, 1.30]) pouch(180, y, 0.2, 0.018, 0.005, C.t, C.t); // webbing rows
    pouch(180, 1.42, 0.07, 0.022, 0.014, C.t, C.t); // drag handle
    for (const a of [92, -92]) pouch(a, 1.19, 0.09, 0.1, lvl === 3 ? 0.026 : 0.014, C.a, C.a); // side plates
  }
  if (lvl === 3) {
    // shoulder guards ride the upper arm, plus a high collar and a groin flap
    for (const sd of ['L', 'R']) {
      const jx = F.rest[J['UpperArm' + sd]], q = sd === 'L' ? -1 : 1;
      const f = (u, v) => { const a = lerp(-75, 75, u), x = jx.x + q * lerp(-0.035, 0.115, v), dy = Math.cos(rad(a)), dz = -Math.sin(rad(a)); const d = F.all.ray(x, jx.y + dy * 0.3, jx.z + dz * 0.3, 0, -dy, -dz); const r = (d < 0.3 ? 0.3 - d : 0.06) + 0.004; const p = V(x, jx.y + dy * r, jx.z + dz * r); p.n = V(q * 0.25, dy, dz).normalize(); return p; };
      panel(s, F, { map: q > 0 ? (u, v) => f(1 - u, v) : f, nu: 6, nv: 3, off: 0.02, bevel: 0.007, base: 0, edge: 0.08, col: (u, v) => (v < 0.3 ? C.b : C.a), m: cls('cloth'), core: (p) => V(0, p.y - jx.y, p.z - jx.z), skin: (p) => { const w = smooth(0, 0.07, Math.abs(p.x) - Math.abs(jx.x) + 0.03); return [[J['Shoulder' + sd], 1 - w], [J['UpperArm' + sd], w]]; } });
    }
    const n = 14, rows = [[1.475, 0.012], [1.475, 0.024], [1.525, 0.03], [1.535, 0.02], [1.50, 0.008]], neck = (a) => { const d = F.all.ray(Math.sin(a) * 0.4, 1.53, F.rest[J.Neck].z - Math.cos(a) * 0.4, -Math.sin(a), 0, Math.cos(a)); return clamp(0.4 - (d < 0.4 ? d : 0.33), 0.05, 0.085); };
    const rr = Array.from({ length: n + 1 }, (_, i) => neck(rad(lerp(32, 328, i / n)))); const rs = rr.map((_, i) => (rr[Math.max(0, i - 1)] + rr[i] + rr[Math.min(n, i + 1)]) / 3 + 0.012);
    const t0 = s.tri.length; tube(s, rows.map(([y, off]) => Array.from({ length: n + 1 }, (_, i) => { const a = rad(lerp(32, 328, i / n)), low = y < 1.5 && off < 0.025 ? 0.03 : 0; return s.v(V(Math.sin(a) * (rs[i] + off + low), y - Math.abs(Math.cos(a / 2 - Math.PI / 2)) * 0.0, F.rest[J.Neck].z - Math.cos(a) * (rs[i] + off + low)), C.b, cls('cloth'), [[J.Chest, 0.75], [J.Neck, 0.25]]); })), false); orient(s, t0, (p) => V(p.x, 0, p.z - F.rest[J.Neck].z));
    panel(s, F, { map: (u, v) => ({ th: (u * 2 - 1) * rad(30 - 8 * (1 - v)) , y: lerp(0.90, 1.05, v) }), nu: 4, nv: 3, off: 0.026, bevel: 0.007, col: C.a, m: cls('cloth'), skin: () => [[J.Hips, 0.7], [J.Abdomen, 0.3]] });
  }
  return s;
}

/** Head ellipsoid shared by the helmet and the hair that has to fit inside it. */
export function headFit(body, rest) {
  const lo = V(9, 9, 9), hi = V(-9, -9, -9), y0 = rest[J.Head].y + 0.045;
  for (let i = 0; i < body.n; i++) if (body.j[i * 4] === J.Head && body.p[i * 3 + 1] > y0) { const p = V().fromArray(body.p, i * 3); lo.min(p); hi.max(p); }
  const c = V(0, (y0 + hi.y) / 2 - 0.012, (lo.z + hi.z) / 2), r = V((hi.x - lo.x) / 2, hi.y - c.y, (hi.z - lo.z) / 2);
  let k = 0; const e = (p) => Math.sqrt(((p.x - c.x) / r.x) ** 2 + ((p.y - c.y) / r.y) ** 2 + ((p.z - c.z) / r.z) ** 2);
  for (let i = 0; i < body.n; i++) if (body.j[i * 4] === J.Head && body.p[i * 3 + 1] > c.y + 0.03) k = Math.max(k, e(V().fromArray(body.p, i * 3)));
  r.multiplyScalar(Math.min(k, 1.16)); r.x = Math.max(r.x, 0.088);
  /** Rim height by azimuth (0 = front): high over the brow, low over ears and nape. */
  const rim = (az) => { const f = Math.cos(az); return c.y + lerp(lerp(-0.052, -0.068, smooth(0, -1, f)), 0.028, smooth(0.42, 0.8, f)); };
  return { c, r, e, rim };
}
/** chin: how much higher than a man's the chin sits. */
export function makeHelmet(H, chin = 0) {
  const s = new Soup(), n = 20, col = hex('#4f5640'), dk = hex('#272a22'), sk = [[J.Head, 1]], { c, r } = H, off = 0.019;
  const pt = (az, el, o) => { const x = Math.sin(az) * Math.cos(el), z = -Math.cos(az) * Math.cos(el), y = Math.sin(el); return V(c.x + x * (r.x + o), c.y + y * (r.y + o * 0.9), c.z + z * (r.z + o)); };
  const elRim = (az) => Math.asin(clamp((H.rim(az) - c.y) / (r.y + off), -0.95, 0.9));
  const rows = [];
  const lv = [[0, 0.004, -0.012], [0, 0.026, -0.006], [0, 0.027, 0.006], [0.09, off + 0.003, 0], [0.3, off, 0], [0.55, off, 0], [0.8, off, 0]];
  for (const [t, o, dy] of lv) rows.push(Array.from({ length: n }, (_, i) => { const az = (i / n) * Math.PI * 2, e0 = elRim(az), p = pt(az, lerp(e0, Math.PI / 2, t), o); p.y += dy; return s.v(p, t === 0 && o > 0.02 ? mulc(col, 0.8) : t === 0 ? dk : col, cls('plastic'), sk); }));
  tube(s, rows); const topv = s.v(pt(0, Math.PI / 2, off + 0.002), col, cls('plastic'), sk), last = rows[rows.length - 1];
  for (let i = 0; i < n; i++) s.t(last[i], last[(i + 1) % n], topv);
  orient(s, 0, (p) => p.sub(c));
  // shroud on the brow, rails over the ears, rear battery pack
  const at = (az, el, o) => { const p = pt(az, el, o), nn = V((p.x - c.x) / r.x ** 2, (p.y - c.y) / r.y ** 2, (p.z - c.z) / r.z ** 2).normalize(), rr = V().crossVectors(V(0, 1, 0), nn).normalize(), u = V().crossVectors(nn, rr); return [p, rr, u, nn]; };
  box(s, ...at(0, 0.62, off - 0.002), 0.05, 0.042, 0.012, 0.004, dk, cls('plastic'), sk, { top: 0.85 });
  box(s, ...at(Math.PI, 0.18, off - 0.002), 0.075, 0.05, 0.02, 0.006, dk, cls('plastic'), sk);
  for (const q of [1, -1]) { box(s, ...at((q * Math.PI) / 2, 0.16, off - 0.002), 0.11, 0.022, 0.011, 0.004, dk, cls('plastic'), sk); box(s, ...at(q * 1.72, -0.55, off - 0.012), 0.062, 0.07, 0.026, 0.01, dk, cls('rubber'), sk); }
  // chin strap
  for (const q of [1, -1]) { const pts = [[1.45, -0.075, 0.004], [1.0, -0.115, -0.002], [0.45, chin - 0.143, 0.003], [0, chin - 0.149, 0.004]].map(([a, y, o]) => { const p = V(q * Math.sin(a) * (r.x * 0.86 + o), c.y + y, c.z - Math.cos(a) * (r.z * 0.82 + o)); p.n = V(q * Math.sin(a), -0.25, -Math.cos(a)).normalize(); return p; }); strap(s, q > 0 ? pts : pts.reverse(), 0.016, 0.005, dk, cls('leather'), sk); }
  return s;
}



/**
 * The life clock: a glass bracer that covers the left forearm from the rolled-up sleeve to the wrist. Two wide faces carry the
 * same digits: `phi` is the way each face looks round the arm (T-pose: 0 front, 90 up), measured in the poses people are seen
 * in. A sees the owner's own camera and everybody behind him, B everybody in front. The digits run along the arm, `read` = +1
 * from elbow to hand, and stand upright on both. Between them, on the ridge that points at the sky, runs a light.
 */
const CLOCK = { from: 0.030, to: 0.226, d: 0.0405, half: 0.047, bulge: 0.0085, A: { phi: 90, read: -1 }, B: { phi: -67, read: 1 }, taper: [1.07, 0.95] };
/** Widest arm that fits inside the bracer. */
export const ARM_MAX = 0.0385;
const forearm = (rest) => {
  const el = rest[J.LowerArmL], wr = rest[J.WristL], ex = Math.abs(el.x), wx = Math.abs(wr.x);
  return { ex, wx, cyz: (x) => { const f = (x - ex) / (wx - ex); return [lerp(el.y, wr.y, f), lerp(el.z, wr.z, f)]; } };
};
export function makeClock(F) {
  const s = new Soup(), { ex, wx, cyz } = forearm(F.rest), sk = [[J.LowerArmL, 1]], { from, to, d, half, bulge, A, B, taper } = CLOCK, x0 = ex + from, x1 = ex + to;
  const shell = hex('#101415'), rim = hex('#394145'), rub = hex('#191c1d');
  const kx = (x) => lerp(taper[0], taper[1], (x - x0) / (x1 - x0)), at = (x, y, z) => { const [cy, cz] = cyz(x); return V(-x, cy + y, cz + z); };
  /** Point of a face in the section plane: t = -1 lower edge .. 1 upper edge. */
  const face = (f, t, o = 0) => { const a = rad(f.phi), r = d + bulge * (1 - t * t) + o, u = f.phi > 0 ? -1 : 1; return [Math.sin(a) * r + Math.cos(a) * t * half * u, -Math.cos(a) * r + Math.sin(a) * t * half * u]; };
  const lens = (o) => { // the closed section, from the lower edge of A over the ridge and B round the underside
    const pts = [-1, -0.5, 0, 0.5, 1].map((t) => face(A, t, o)), b = [1, 0.5, 0, -0.5, -1].map((t) => face(B, t, o)), arc = (p, q, n, r) => { const a0 = Math.atan2(p[0], -p[1]); let a1 = Math.atan2(q[0], -q[1]); if (a1 > a0) a1 -= Math.PI * 2; return Array.from({ length: n }, (_, i) => { const a = lerp(a0, a1, (i + 1) / (n + 1)); return [Math.sin(a) * (r + o), -Math.cos(a) * (r + o)]; }); };
    return [...pts, ...arc(pts[4], b[0], 2, 0.064), ...b, ...arc(b[4], pts[0], 3, 0.056)];
  };
  const ring = (x, o, col, m, k = 1) => { const q = kx(clamp(x, x0, x1)) * k; return lens(o).map(([y, z]) => s.v(at(x, y * q, z * q), col, m, sk)); };
  const skinTube = (rows) => { const t0 = s.tri.length; tube(s, rows); orient(s, t0, (p) => { const [cy, cz] = cyz(-p.x); return V(0, p.y - cy, p.z - cz); }); };
  // the bracer: a dark shell between two raised metal collars
  skinTube([ring(x0 - 0.004, -0.004, rim, cls('metal'), 0.9), ring(x0, 0.0035, rim, cls('metal')), ring(x0 + 0.008, 0.0035, rim, cls('metal'))]);
  skinTube([ring(x0 + 0.008, 0.0035, shell, cls('plastic')), ring(x0 + 0.010, 0, shell, cls('plastic')), ring(x1 - 0.010, 0, shell, cls('plastic')), ring(x1 - 0.008, 0.0035, shell, cls('plastic'))]);
  skinTube([ring(x1 - 0.008, 0.0035, rim, cls('metal')), ring(x1, 0.0035, rim, cls('metal')), ring(x1 + 0.004, -0.004, rim, cls('metal'), 0.9)]);
  // the two screens, a hair above the shell. Colour = where on the screen: x along the line of digits, y up
  const xa = x0 + 0.012, xb = x1 - 0.012, N = 4;
  for (const f of [A, B]) {
    const t0 = s.tri.length, rows = [0, 1].map((e) => Array.from({ length: N + 1 }, (_, i) => { const v = i / N, x = e ? xb : xa, [y, z] = face(f, v * 1.94 - 0.97, 0.0022), k = kx(x); return s.v(at(x, y * k, z * k), [f.read > 0 ? e : 1 - e, v, 0], [0.2, PAT.screen, 0, 0], sk); }));
    for (let i = 0; i < N; i++) s.quad(rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]);
    orient(s, t0, (p) => { const [cy, cz] = cyz(-p.x); return V(0, p.y - cy, p.z - cz); });
  }
  // light along the ridge
  { const a = face(A, 1), b = face(B, 1), t0 = s.tri.length, g = (x, u) => { const q = lerp(0.22, 0.78, u), y = lerp(a[0], b[0], q), z = lerp(a[1], b[1], q), l = Math.hypot(y, z), r = 0.0672 * kx(x); return s.v(at(x, (y / l) * r, (z / l) * r), [u, (x - xa) / (xb - xa), 0], [0.3, PAT.light, 0, 0], sk); };
    const r0 = [0, 0.5, 1].map((u) => g(xa, u)), r1 = [0, 0.5, 1].map((u) => g(xb, u)); for (let i = 0; i < 2; i++) s.quad(r0[i], r0[i + 1], r1[i + 1], r1[i]); orient(s, t0, (p) => { const [cy, cz] = cyz(-p.x); return V(0, p.y - cy, p.z - cz); }); }
  // two clasps on the underside
  for (const e of [0.28, 0.72]) { const x = lerp(xa, xb, e), a = rad(-168), n = V(0, Math.sin(a), -Math.cos(a)), t = V(0, Math.cos(a), Math.sin(a)); box(s, at(x, n.y * 0.052, n.z * 0.052), V(-1, 0, 0), t, n, 0.026, 0.044, 0.007, 0.002, rub, cls('rubber'), sk); }
  s.anchor = at((x0 + x1) / 2, Math.sin(rad(12)) * 0.07, -Math.cos(rad(12)) * 0.07);
  return s;
}

/** Hand props, modelled around the origin of their own matrix. */
export function makeProps() {
  const s = new Soup(), I = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)];
  const cyl = (r, y0, y1, c, m, sk, n = 8, r2 = r) => { const a = [], b = []; for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; a.push(s.v(V(Math.cos(t) * r, y0, -Math.sin(t) * r), c, m, sk)); b.push(s.v(V(Math.cos(t) * r2, y1, -Math.sin(t) * r2), c, m, sk)); } tube(s, [a, b]); const t = s.v(V(0, y1, 0), c, m, sk), u = s.v(V(0, y0, 0), c, m, sk); for (let i = 0; i < n; i++) { s.t(b[i], b[(i + 1) % n], t); s.t(a[(i + 1) % n], a[i], u); } };
  const sy = [[PROP.syringe, 1]], mg = [[PROP.magazine, 1]], gr = [[PROP.grenade, 1]];
  cyl(0.017, -0.055, 0.04, hex('#d8d4c8'), cls('plastic'), sy); cyl(0.0175, -0.02, 0.012, hex('#c2352b'), cls('plastic'), sy); cyl(0.011, 0.04, 0.062, hex('#c2352b'), cls('plastic'), sy, 8, 0.007); cyl(0.0022, 0.062, 0.095, hex('#c9ced2'), cls('metal'), sy, 4);
  cyl(0.013, -0.07, -0.055, hex('#3a3d40'), cls('plastic'), sy);
  const mc = hex('#2c2d2e'); for (const [y, z, w] of [[-0.05, 0.004, 1]]) { box(s, V(0, y - 0.045, z), I[0], I[2].clone().negate(), I[1], 0.024, 0.058, 0.13, 0.004, mc, cls('metal'), mg); }
  cyl(0.030, -0.035, 0.03, hex('#4a5a36'), cls('metal'), gr, 10, 0.026); cyl(0.022, -0.045, -0.035, hex('#3b492b'), cls('metal'), gr, 10, 0.03); cyl(0.013, 0.03, 0.05, hex('#8d8f86'), cls('metal'), gr, 6); box(s, V(0.012, 0.02, 0), I[2], I[1], I[0], 0.012, 0.07, 0.02, 0.003, hex('#8d8f86'), cls('metal'), gr);
  return s;
}

// ------------------------------------------------------------------------------------------------ shading bake
