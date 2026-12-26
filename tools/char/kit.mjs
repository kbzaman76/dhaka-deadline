/** Mesh kit of tools/build-characters.mjs: soups with colours, bone weights and cloth coordinates, rays, occlusion, creases, simplification. */
import * as THREE from 'three';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { J, JOINTS, PARENT } from './skeleton.mjs';
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const Q = () => new THREE.Quaternion();
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
/** 0 at a, 1 at b; a may be larger than b. */
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rad = (d) => (d * Math.PI) / 180;
/** n steps from a to b. */
export const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** Piecewise linear table [[x, y], ...], x growing. */
export const table = (t) => (x) => { let i = 0; while (i < t.length - 2 && x > t[i + 1][0]) i++; const [a, b] = [t[i], t[i + 1]]; return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0]))); };
/** The same with rounded corners. */
export const curve = (t) => { const f = table(t); return (x, w = 0.012) => (f(x - w) + 2 * f(x) + f(x + w)) / 4; };
export const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }; // -> linear
export const mixc = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
export const mulc = (a, k) => a.map((x) => x * k);
export const bump = (x, at, w) => Math.exp(-(((x - at) / w) ** 2));

// ------------------------------------------------------------------ surfaces
/** What a surface is made of; the numbers are read by src/render/char/material.ts. */
export const PAT = { smooth: 0, cloth: 1, lungi: 2, gamcha: 3, leather: 4, denim: 5, jersey: 6, floral: 7, jamdani: 8, stripe: 9, check: 10, loom: 11, patch: 12, block: 13, khadi: 14, face: 15, hair: 16, skin: 17, straw: 18, temple: 19, kantha: 20, stripe2: 21, light: 24, screen: 25 };
/** [roughness, pattern, second colour, detail strength] */
export const K = {
  skin: [0.62, PAT.skin, 0, 0.35], cloth: [0.93, PAT.cloth, 0, 1], leather: [0.62, PAT.leather, 0, 0.55], denim: [0.9, PAT.denim, 0, 1], hair: [0.56, PAT.hair, 0, 0.6],
  rubber: [0.78, 0, 0, 0.5], metal: [0.38, 0, 0, 0.6], plastic: [0.42, 0, 0, 0.4], glass: [0.12, 0, 0, 0], shoe: [0.7, PAT.leather, 0, 0.7], straw: [0.85, PAT.straw, 0, 0.6],
};
export const cls = (k, det) => [K[k][0], K[k][1], 0, det ?? K[k][3]];
/** Second colours of all patterns; the file carries the list. Entry 0 is nothing. */
export const PALETTE = [[0, 0, 0]];
export const alt = (h) => { const c = hex(h), k = PALETTE.findIndex((q, i) => i && q.every((x, n) => Math.abs(x - c[n]) < 1e-4)); if (k > 0) return k; if (PALETTE.length > 31) throw new Error('palette is full'); return PALETTE.push(c) - 1; };
/** A dyed cloth: colour, pattern, second colour. */
export const dye = (h, pat = 'cloth', second = null, o = {}) => ({ c: Array.isArray(h) ? h : hex(h), m: [o.rough ?? 0.93, PAT[pat], second ? alt(second) : 0, o.detail ?? 1] });
export const mat = (h, k, det) => ({ c: Array.isArray(h) ? h : hex(h), m: cls(k, det) });

/** Where the second cloth coordinate comes from: across a ribbon (metres), or the height, the arm, or both from the place itself. */
export const UV = { y: -127, x: -126, flat: 127 };
const across = (v) => clamp(Math.round((v / 0.2) * 120), -120, 120);

export const FIELDS = { p: 3, c: 3, m: 4, j: 4, w: 4, x: 2 };
/** Growable vertex soup. c: linear RGB; m: see K; x: cloth coordinates [metres along, code of the other one]. */
export class Soup {
  constructor() { this.p = []; this.c = []; this.m = []; this.j = []; this.w = []; this.x = []; this.tri = []; }
  v(p, c, m, sk, u = 0, v = UV.flat) { this.p.push(p.x, p.y, p.z); this.c.push(c[0], c[1], c[2]); this.m.push(m[0], m[1], m[2], m[3]); const s = norm4(sk); this.j.push(...s.j); this.w.push(...s.w); this.x.push(u, v); return this.p.length / 3 - 1; }
  /** Dyed vertex. v: metres across a ribbon. */
  d(p, dy, sk, u = 0, v = UV.flat, ribbon = false) { return this.v(p, dy.c, dy.m, sk, u, ribbon ? across(v) : v); }
  t(a, b, c) { this.tri.push(a, b, c); }
  quad(a, b, c, d) { this.tri.push(a, b, c, a, c, d); }
  get n() { return this.p.length / 3; }
  at(i, o = V()) { return o.fromArray(this.p, i * 3); }
  add(...l) { for (const o of l) { const b = this.n; for (const k in FIELDS) { const T = this[k], S = o[k]; for (let i = 0; i < S.length; i++) T.push(S[i]); } if (o.nr) { this.nr ??= []; for (const v of o.nr) this.nr.push(v); } for (const i of o.tri) this.tri.push(i + b); } return this; }
  clone() { return new Soup().add(this); }
  copy(s, i) { for (const k in FIELDS) { const n = FIELDS[k]; for (let q = 0; q < n; q++) this[k].push(s[k][i * n + q]); } return this.n - 1; }
  skin(i) { return [0, 1, 2, 3].map((k) => [this.j[i * 4 + k], this.w[i * 4 + k]]); }
  setSkin(i, sk) { const s = norm4(sk); for (let k = 0; k < 4; k++) { this.j[i * 4 + k] = s.j[k]; this.w[i * 4 + k] = s.w[k]; } }
  dyeAt(i, d) { for (let k = 0; k < 3; k++) this.c[i * 3 + k] = d.c[k]; for (let k = 0; k < 4; k++) this.m[i * 4 + k] = d.m[k]; }
  map(f) { const p = V(); for (let i = 0; i < this.n; i++) { this.at(i, p); f(p, i); p.toArray(this.p, i * 3); } return this; }
  compact() {
    const id = new Int32Array(this.n).fill(-1), o = new Soup(); if (this.nr) o.nr = [];
    for (const i of this.tri) { if (id[i] < 0) { id[i] = o.copy(this, i); if (this.nr) o.nr.push(this.nr[i * 3], this.nr[i * 3 + 1], this.nr[i * 3 + 2]); } o.tri.push(id[i]); }
    Object.assign(this, o); return this;
  }
  /** Keeps the triangles whose centre passes. */
  keep(f) { const o = [], c = V(), q = V(); for (let t = 0; t < this.tri.length; t += 3) { c.set(0, 0, 0); for (let e = 0; e < 3; e++) c.add(this.at(this.tri[t + e], q)); c.divideScalar(3); if (f(c, this.tri[t])) o.push(this.tri[t], this.tri[t + 1], this.tri[t + 2]); } this.tri = o; return this.compact(); }
  /** Cuts every triangle that crosses the plane n.p = d (and passes the test) along it. */
  split(n, d, test = null) {
    const o = [], made = new Map(), h = (i) => this.p[i * 3] * n.x + this.p[i * 3 + 1] * n.y + this.p[i * 3 + 2] * n.z - d, c = V(), q = V();
    const mid = (a, b) => { const k = a < b ? a + '|' + b : b + '|' + a; let r = made.get(k); if (r === undefined) { const f = h(a) / (h(a) - h(b)); r = this.copy(this, a); for (const [g, w] of [['p', 3], ['c', 3]]) for (let e = 0; e < w; e++) this[g][r * w + e] = lerp(this[g][a * w + e], this[g][b * w + e], f); this.x[r * 2] = lerp(this.x[a * 2], this.x[b * 2], f); this.setSkin(r, [...this.skin(a).map(([j, w]) => [j, w * (1 - f)]), ...this.skin(b).map(([j, w]) => [j, w * f])]); made.set(k, r); } return r; };
    for (let t = 0, e = this.tri.length; t < e; t += 3) {
      const v = [this.tri[t], this.tri[t + 1], this.tri[t + 2]], s = v.map((i) => { const x = h(i); return x > 1e-6 ? 1 : x < -1e-6 ? -1 : 0; });
      if (!s.includes(1) || !s.includes(-1) || (test && !test(c.copy(this.at(v[0], q)).add(this.at(v[1], q)).add(this.at(v[2], q)).divideScalar(3)))) { o.push(...v); continue; }
      const on = s.indexOf(0); if (on >= 0) { const [a, b, g] = [v[on], v[(on + 1) % 3], v[(on + 2) % 3]], m = mid(b, g); o.push(a, b, m, a, m, g); continue; }
      const one = s.filter((x) => x === 1).length === 1 ? s.indexOf(1) : s.indexOf(-1), [a, b, g] = [v[one], v[(one + 1) % 3], v[(one + 2) % 3]], ab = mid(a, b), ag = mid(a, g); o.push(a, ab, ag, ab, b, g, ab, g, ag);
    }
    this.tri = o; return this;
  }
  /** Cuts along a plane and keeps the part with n.p > d. */
  clip(n, d) { this.split(n, d); return this.keep((c) => c.dot(n) > d); }
  /** Turns triangles from t0 on so that they look the way out(p) points. */
  face(t0, out) {
    const a = V(), b = V(), c = V(), m = V();
    for (let t = t0; t < this.tri.length; t += 3) { this.at(this.tri[t], a); this.at(this.tri[t + 1], b); this.at(this.tri[t + 2], c); m.copy(a).add(b).add(c).divideScalar(3); b.sub(a); c.sub(a); if (b.cross(c).dot(out(m)) < 0) { const q = this.tri[t + 1]; this.tri[t + 1] = this.tri[t + 2]; this.tri[t + 2] = q; } }
    return this;
  }
  /** Sheet between rows of vertex ids; closed joins the last column to the first. */
  sheet(rows, closed) { for (let j = 0; j + 1 < rows.length; j++) { const n = rows[j].length; for (let i = 0; i < n - (closed ? 0 : 1); i++) { const k = (i + 1) % n, a = rows[j][i], b = rows[j][k], c = rows[j + 1][k], d = rows[j + 1][i]; if ((i + j) & 1) { this.t(a, b, c); this.t(a, c, d); } else { this.t(a, b, d); this.t(b, c, d); } } } return this; }
}
export const fresh = (...a) => new Soup().add(...a);
export const append = (dst, src) => dst.add(src);
/** [[joint, weight], ...] -> best four, normalised */
export function norm4(sk) {
  const m = new Map(); for (const [j, w] of sk) if (w > 0.002) m.set(j, (m.get(j) ?? 0) + w);
  const e = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), s = e.reduce((a, x) => a + x[1], 0) || 1;
  while (e.length < 4) e.push([0, 0]);
  return { j: e.map((x) => x[0]), w: e.map((x) => x[1] / s) };
}

// ------------------------------------------------------------------ rays
/** Small median-split BVH for the ambient occlusion and shrink-wrap rays. */
export class BVH {
  constructor(pos, tri) {
    if (pos.tri) { tri = pos.tri; pos = pos.p; }
    this.P = pos; this.T = tri; const n = tri.length / 3; this.ord = Uint32Array.from({ length: n }, (_, i) => i);
    this.cen = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) this.cen[i * 3 + k] = (pos[tri[i * 3] * 3 + k] + pos[tri[i * 3 + 1] * 3 + k] + pos[tri[i * 3 + 2] * 3 + k]) / 3;
    this.nodes = []; if (n) this.build(0, n);
  }
  build(a, b) {
    const box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], cb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let i = a; i < b; i++) {
      const t = this.ord[i];
      for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) { const v = this.P[this.T[t * 3 + c] * 3 + k]; box[k] = Math.min(box[k], v); box[k + 3] = Math.max(box[k + 3], v); }
      for (let k = 0; k < 3; k++) { const v = this.cen[t * 3 + k]; cb[k] = Math.min(cb[k], v); cb[k + 3] = Math.max(cb[k + 3], v); }
    }
    const id = this.nodes.push({ box, a, b, l: -1, r: -1 }) - 1;
    if (b - a > 6) {
      let ax = 0; for (let k = 1; k < 3; k++) if (cb[k + 3] - cb[k] > cb[ax + 3] - cb[ax]) ax = k;
      const s = Array.from(this.ord.subarray(a, b)).sort((x, y) => this.cen[x * 3 + ax] - this.cen[y * 3 + ax]); this.ord.set(s, a);
      const m = (a + b) >> 1; this.nodes[id].l = this.build(a, m); this.nodes[id].r = this.build(m, b);
    }
    return id;
  }
  /** Distance to the closest hit, or Infinity. this.hit = triangle. */
  ray(ox, oy, oz, dx, dy, dz, max = Infinity) {
    let best = max; this.hit = -1; if (!this.nodes.length) return Infinity;
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz, st = [0], P = this.P, T = this.T;
    while (st.length) {
      const nd = this.nodes[st.pop()], b = nd.box;
      const x1 = (b[0] - ox) * ix, x2 = (b[3] - ox) * ix, y1 = (b[1] - oy) * iy, y2 = (b[4] - oy) * iy, z1 = (b[2] - oz) * iz, z2 = (b[5] - oz) * iz;
      const lo = Math.max(Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2)), hi = Math.min(Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2));
      if (hi < Math.max(0, lo) || lo > best) continue;
      if (nd.l >= 0) { st.push(nd.l, nd.r); continue; }
      for (let i = nd.a; i < nd.b; i++) {
        const t = this.ord[i] * 3, A = T[t] * 3, B = T[t + 1] * 3, C = T[t + 2] * 3;
        const e1x = P[B] - P[A], e1y = P[B + 1] - P[A + 1], e1z = P[B + 2] - P[A + 2], e2x = P[C] - P[A], e2y = P[C + 1] - P[A + 1], e2z = P[C + 2] - P[A + 2];
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-12) continue;
        const inv = 1 / det, tx = ox - P[A], ty = oy - P[A + 1], tz = oz - P[A + 2], u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
        const d = (e2x * qx + e2y * qy + e2z * qz) * inv; if (d > 1e-5 && d < best) { best = d; this.hit = this.ord[i]; }
      }
    }
    return best === max ? Infinity : best;
  }
  /** Presses a point onto the hull from outside along n, off metres above it. */
  press(p, n, off, reach = 0.25) { const o = p.clone().addScaledVector(n, reach), h = this.ray(o.x, o.y, o.z, -n.x, -n.y, -n.z, reach * 2.2); return h < Infinity ? o.addScaledVector(n, Math.max(off - h, -reach - 0.05)) : p.clone(); }
}
/** Cosine-weighted hemisphere directions. */
const HEMI = Array.from({ length: 72 }, (_, i) => { const u = (i + 0.5) / 72, a = i * 2.399963; const r = Math.sqrt(u); return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]; });
/** 1 = open sky, 0 = buried. hard: counts rays that are stopped, near or far. */
export function occlusion(bvh, p, n, range, hard = false) {
  const t = Math.abs(n.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0), a = V().crossVectors(t, n).normalize(), b = V().crossVectors(n, a);
  let o = 0;
  for (const h of HEMI) {
    const d = bvh.ray(p.x + n.x * 0.004, p.y + n.y * 0.004, p.z + n.z * 0.004, a.x * h[0] + b.x * h[1] + n.x * h[2], a.y * h[0] + b.y * h[1] + n.y * h[2], a.z * h[0] + b.z * h[1] + n.z * h[2], range);
    if (d < range) o += hard ? 1 : 1 - (d / range) * 0.75;
  }
  return 1 - o / HEMI.length;
}
/** Takes away triangles that other cloth or hair lies on closely. */
export function unseen(s, range = 0.03) {
  const b = new BVH(s), a = V(), n = V(), e = V(), c = V(), o = [], pts = [[0.34, 0.33, 0.33], [0.9, 0.05, 0.05], [0.05, 0.9, 0.05], [0.05, 0.05, 0.9]];
  for (let t = 0; t < s.tri.length; t += 3) { const v = [0, 1, 2].map((k) => s.at(s.tri[t + k])); n.copy(e.copy(v[1]).sub(v[0])).cross(c.copy(v[2]).sub(v[0])).normalize(); if (pts.some((w) => occlusion(b, a.set(0, 0, 0).addScaledVector(v[0], w[0]).addScaledVector(v[1], w[1]).addScaledVector(v[2], w[2]), n, range, true) > 0.05)) o.push(s.tri[t], s.tri[t + 1], s.tri[t + 2]); }
  s.tri = o; return s.compact();
}

// ------------------------------------------------------------------ topology
/** Weld by position, colour, material and cloth coordinates. */
export function weld(s) {
  const o = new Soup(), map = new Map(), id = new Int32Array(s.n).fill(-1);
  const get = (i) => {
    if (id[i] >= 0) return id[i];
    const k = [0, 1, 2].map((x) => Math.round(s.p[i * 3 + x] * 20000)).join() + '|' + [0, 1, 2].map((x) => Math.round(s.c[i * 3 + x] * 1000)).join() + '|' + s.m[i * 4 + 1] + ',' + s.m[i * 4 + 2] + '|' + Math.round(s.x[i * 2] * 2000) + ',' + s.x[i * 2 + 1];
    let r = map.get(k); if (r === undefined) { r = o.copy(s, i); map.set(k, r); }
    return (id[i] = r);
  };
  for (let t = 0; t < s.tri.length; t += 3) { const a = get(s.tri[t]), b = get(s.tri[t + 1]), c = get(s.tri[t + 2]); if (a !== b && b !== c && a !== c) o.t(a, b, c); }
  return o;
}
const keyOf = (s, i, k = 20000) => Math.round(s.p[i * 3] * k) + ',' + Math.round(s.p[i * 3 + 1] * k) + ',' + Math.round(s.p[i * 3 + 2] * k);
/** Area-weighted smooth normals over position-welded vertices. */
export function smoothNormals(s) {
  const key = new Map(), id = []; const acc = [];
  for (let i = 0; i < s.n; i++) { const k = keyOf(s, i); let r = key.get(k); if (r === undefined) { r = acc.length; key.set(k, r); acc.push(V()); } id.push(r); }
  const a = V(), b = V(), c = V();
  for (let t = 0; t < s.tri.length; t += 3) { s.at(s.tri[t], a); s.at(s.tri[t + 1], b).sub(a); s.at(s.tri[t + 2], c).sub(a); b.cross(c); for (let k = 0; k < 3; k++) acc[id[s.tri[t + k]]].add(b); }
  acc.forEach((n) => n.normalize());
  return { acc, id };
}
/** Splits vertices where faces meet at more than `deg`, giving clean hard edges and smooth curves elsewhere. deg may depend on the pattern of the vertex. */
export function creased(s, deg = 38) {
  const angle = typeof deg === 'function' ? deg : () => deg, key = new Map(), at = [], fn = [], out = new Soup(); out.nr = [];
  const a = V(), b = V(), c = V(), pid = new Int32Array(s.n);
  for (let i = 0; i < s.n; i++) { const k = keyOf(s, i); let r = key.get(k); if (r === undefined) { r = at.length; key.set(k, r); at.push([]); } pid[i] = r; }
  for (let t = 0; t < s.tri.length; t += 3) { s.at(s.tri[t], a); s.at(s.tri[t + 1], b).sub(a); s.at(s.tri[t + 2], c).sub(a); const n = V().crossVectors(b, c), ar = n.length(); fn.push(n.normalize()); n.area = Math.sqrt(ar); for (let k = 0; k < 3; k++) at[pid[s.tri[t + k]]].push(t / 3); }
  const made = new Map();
  for (let t = 0; t < s.tri.length; t += 3) {
    const f = fn[t / 3], id = [], cos = Math.cos(rad(angle(s.m[s.tri[t] * 4 + 1])));
    for (let k = 0; k < 3; k++) {
      const i = s.tri[t + k], n = V();
      for (const o of at[pid[i]]) if (fn[o].dot(f) > cos) n.addScaledVector(fn[o], fn[o].area);
      n.normalize(); const kk = i + '|' + Math.round(n.x * 15) + ',' + Math.round(n.y * 15) + ',' + Math.round(n.z * 15);
      let r = made.get(kk); if (r === undefined) { r = out.copy(s, i); made.set(kk, r); out.nr.push(n.x, n.y, n.z); }
      id.push(r);
    }
    out.t(...id);
  }
  return out;
}

// ------------------------------------------------------------------ levels of detail
/** A second pose with every hinge bent, so simplification keeps the loops that knees, elbows and knuckles need. */
function bentPose(s, rest) {
  const ax = (x, y, z, d) => new THREE.Quaternion().setFromAxisAngle(V(x, y, z).normalize(), rad(d));
  const loc = JOINTS.map((n) => {
    if (n === 'LowerArmL') return ax(0, 1, 0, -95); if (n === 'LowerArmR') return ax(0, 1, 0, 95);
    if (n === 'UpperArmL') return ax(0, 0, 1, 55); if (n === 'UpperArmR') return ax(0, 0, 1, -55);
    if (/^(Fingers|Tips|Index)/.test(n)) return ax(0, 0, 1, n.endsWith('L') ? 55 : -55);
    if (n.startsWith('UpperLeg')) return ax(1, 0, 0, 60); if (n.startsWith('LowerLeg')) return ax(1, 0, 0, -95);
    if (n === 'Torso' || n === 'Abdomen') return ax(1, 0, 0, -18);
    return Q();
  });
  const gq = [], gp = [];
  JOINTS.forEach((_, i) => { const p = PARENT[i]; if (p < 0) { gq[i] = loc[i]; gp[i] = rest[i].clone(); } else { gq[i] = gq[p].clone().multiply(loc[i]); gp[i] = rest[i].clone().sub(rest[p]).applyQuaternion(gq[p]).add(gp[p]); } });
  // cloth bones: each of the eight columns swings its own way, so the folds along them stay
  const hip = V(0, rest[J.UpperLegL].y, rest[J.UpperLegL].z), knee = rest[J.LowerLegL].y, cloth = (j) => { const c = (j - CLOTH) % 8, l = (j - CLOTH) >> 3, a = (c / 8) * Math.PI * 2, q = ax(Math.cos(a), 0, Math.sin(a), 30 + 12 * (c % 3)), h = V(0, knee, hip.z); return l ? { o: h, q: q.clone().multiply(q), p: h.clone().sub(hip).applyQuaternion(q).add(hip) } : { o: hip, q, p: hip }; }, bones = new Map();
  const out = new Float32Array(s.n * 3), v = V(), r = V();
  for (let i = 0; i < s.n; i++) {
    r.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const w = s.w[i * 4 + k]; if (!w) continue; const j = s.j[i * 4 + k];
      if (j >= CLOTH) { let b = bones.get(j); if (!b) bones.set(j, (b = j < TAIL ? cloth(j) : { o: V(), q: Q(), p: V() })); v.fromArray(s.p, i * 3).sub(b.o).applyQuaternion(b.q).add(b.p); r.addScaledVector(v, w); continue; }
      if (j >= JOINTS.length) { r.set(0, 0, 0); break; }
      v.fromArray(s.p, i * 3).sub(rest[j]).applyQuaternion(gq[j]).add(gp[j]); r.addScaledVector(v, w);
    }
    r.toArray(out, i * 3);
  }
  return out;
}
/** Bones that carry cloth, after the hand props and the shader's matrix: eight columns round the hips above the knee, eight below it, then two that swing. */
export const CLOTH = JOINTS.length + 4, TAIL = CLOTH + 16;
export function simplify(s, target, rest, { lock = null, err = 0.05, flags = [], colorW = 0.6, normals = null, normalW = 0.12, uvW = 0.6 } = {}) {
  if (s.tri.length / 3 <= target) return { idx: Uint32Array.from(s.tri), err: 0 };
  const bent = bentPose(s, rest), nr = normals ?? (() => { const { acc, id } = smoothNormals(s); const o = []; for (const i of id) o.push(acc[i].x, acc[i].y, acc[i].z); return o; })();
  const A = 11, at = new Float32Array(s.n * A);
  for (let i = 0; i < s.n; i++) { for (let k = 0; k < 3; k++) { at[i * A + k] = Math.sqrt(s.c[i * 3 + k]); at[i * A + 3 + k] = nr[i * 3 + k]; at[i * A + 6 + k] = bent[i * 3 + k]; } const v = s.x[i * 2 + 1], cloth = s.m[i * 4 + 1] !== PAT.face; at[i * A + 9] = cloth ? s.x[i * 2] : 0; at[i * A + 10] = Math.abs(v) < 121 ? v / 600 : 0; }
  const [idx, e] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(s.tri), Float32Array.from(s.p), 3, at, A, [colorW, colorW, colorW, normalW, normalW, normalW, 0.7, 0.7, 0.7, uvW, uvW], lock, target * 3, err, flags);
  return { idx, err: e };
}
export const sloppy = (s, target) => MeshoptSimplifier.simplifySloppy(Uint32Array.from(s.tri), Float32Array.from(s.p), 3, null, target * 3, 1)[0];
export const sub = (s, idx) => { const o = new Soup(); for (const k in FIELDS) o[k] = s[k]; if (s.nr) o.nr = s.nr; o.tri = Array.from(idx); return o.compact(); };

// ------------------------------------------------------------------ outline of a body
/** Outline of a body at a height: a convex ring around the axis (0, zc), so cloth spans hollows the way it does. */
export class Field {
  constructor(s, zc, y0 = 0.05, y1 = 1.62) { this.s = s; this.zc = zc; this.y0 = y0; this.y1 = y1; this.rows = new Map(); this.N = 72; }
  row(j) {
    let r = this.rows.get(j); if (r) return r;
    const y = j / 100, pts = [], { p, tri } = this.s;
    for (let t = 0; t < tri.length; t += 3) for (let e = 0; e < 3; e++) { const a = tri[t + e] * 3, b = tri[t + ((e + 1) % 3)] * 3, u = p[a + 1] - y, v = p[b + 1] - y; if (u > 0 === v > 0) continue; const f = u / (u - v); pts.push([lerp(p[a], p[b], f), lerp(p[a + 2], p[b + 2], f) - this.zc]); }
    r = new Float32Array(this.N);
    const H = 144, sup = new Float32Array(H).fill(-1); for (let h = 0; h < H; h++) { const a = (h / H) * Math.PI * 2, x = Math.sin(a), z = -Math.cos(a); for (const q of pts) sup[h] = Math.max(sup[h], q[0] * x + q[1] * z); }
    for (let i = 0; i < this.N; i++) { const a = (i / this.N) * Math.PI * 2; let b = 9; for (let h = 0; h < H; h++) { const c = Math.cos(a - (h / H) * Math.PI * 2); if (c > 0.05 && sup[h] > 0) b = Math.min(b, sup[h] / c); } r[i] = pts.length ? b : 0; }
    this.rows.set(j, r); return r;
  }
  /** th = 0 in front, growing toward +X (the wearer's right). */
  r(th, y) {
    const a = ((((th / (Math.PI * 2)) % 1) + 1) % 1) * this.N, i = a | 0, u = a - i, b = clamp(y, this.y0, this.y1) * 100, j = b | 0, v = b - j, A = this.row(j), B = this.row(j + 1), n = (i + 1) % this.N;
    return lerp(lerp(A[i % this.N], A[n], u), lerp(B[i % this.N], B[n], u), v);
  }
  pt(th, y, off = 0) { const r = this.r(th, y) + off; return V(Math.sin(th) * r, y, this.zc - Math.cos(th) * r); }
}

// ------------------------------------------------------------------ solids
/** Turns every triangle added since t0 so the shell as a whole faces out(p). */
export function orient(s, t0, out) {
  const at = (i) => V(s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]); let sum = 0;
  for (let t = t0; t < s.tri.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => at(s.tri[t + k])); sum += V().crossVectors(b.clone().sub(a), c.clone().sub(a)).dot(out(a.add(b).add(c).divideScalar(3)).normalize()); }
  if (sum < 0) for (let t = t0; t < s.tri.length; t += 3) [s.tri[t + 1], s.tri[t + 2]] = [s.tri[t + 2], s.tri[t + 1]];
}
/** Bevelled box on a frame: o = centre of the base, r/u/n = right, up, outward. No bottom face. */
export function box(s, o, r, u, n, w, h, d, bv, col, m, skin, { top = 1, lid = null } = {}) {
  const ring = (x, y, z) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => s.v(o.clone().addScaledVector(r, a * x).addScaledVector(u, b * y).addScaledVector(n, z), lid && b > 0 ? lid : col, m, skin, a * x, UV.y));
  const a = ring(w / 2, h / 2, -0.01), b = ring((w / 2) * lerp(1, top, 0.8), (h / 2) * lerp(1, top, 0.8), d - bv), c = ring((w / 2) * top - bv, (h / 2) * top - bv, d);
  for (let k = 0; k < 4; k++) { const q = (k + 1) % 4; s.quad(a[k], a[q], b[q], b[k]); s.quad(b[k], b[q], c[q], c[k]); }
  s.quad(c[0], c[1], c[2], c[3]);
}
/** Flat strap following points (each with .n outward): width w, thickness d. */
export function strap(s, pts, w, d, col, m, skin) {
  let run = 0;
  const row = pts.map((p, i) => {
    if (i) run += p.distanceTo(pts[i - 1]);
    const t = V().subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize(), x = V().crossVectors(t, p.n).normalize(), sk = typeof skin === 'function' ? skin(p) : skin;
    const q = (a, b) => s.v(p.clone().addScaledVector(x, a * w / 2).addScaledVector(p.n, b), col, m, sk, run, across((a * w) / 2));
    return [q(-1, -0.008), q(-1, d * 0.6), q(-0.75, d), q(0.75, d), q(1, d * 0.6), q(1, -0.008)];
  });
  for (let i = 0; i < row.length - 1; i++) for (let k = 0; k < 5; k++) s.quad(row[i][k], row[i][k + 1], row[i + 1][k + 1], row[i + 1][k]);
}
/** Lathe between two rings of points. */
export function tube(s, rings, close = true) { for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < rings[j].length - (close ? 0 : 1); i++) { const k = (i + 1) % rings[j].length; s.quad(rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i]); } }
/** Closed little solid from rings { c: centre, r, rz } along an axis. */
export function lathe(rings, seg, dy, sk, axis = 'y', cap = true) {
  const s = new Soup(), f = typeof sk === 'function' ? sk : () => sk, pt = (g, a) => { const u = Math.cos(a) * g.r, v = Math.sin(a) * (g.rz ?? g.r); return axis === 'y' ? V(g.c.x + u, g.c.y, g.c.z + v) : axis === 'x' ? V(g.c.x, g.c.y + u, g.c.z + v) : V(g.c.x + u, g.c.y + v, g.c.z); };
  let run = 0; const rows = rings.map((g, j) => { if (j) run += g.c.distanceTo(rings[j - 1].c); return Array.from({ length: seg }, (_, i) => { const p = pt(g, (i / seg) * Math.PI * 2); return s.d(p, g.dy ?? dy, f(p), run, UV.flat); }); });
  s.sheet(rows, true); const near = (p) => { let b = rings[0].c, d = 9; for (let i = 0; i < rings.length; i++) for (const c of i ? [rings[i].c, rings[i].c.clone().lerp(rings[i - 1].c, 0.5)] : [rings[i].c]) { const q = c.distanceTo(p); if (q < d) { d = q; b = c; } } return p.clone().sub(b); }; s.face(0, near);
  if (cap) for (const [g, r] of [[rings[0], rows[0]], [rings[rings.length - 1], rows[rows.length - 1]]]) { const t = s.tri.length, m = s.d(g.c.clone(), g.dy ?? dy, f(g.c)), inner = g === rings[0] ? rings[1].c : rings[rings.length - 2].c; for (let i = 0; i < seg; i++) s.t(r[i], r[(i + 1) % seg], m); s.face(t, () => g.c.clone().sub(inner)); }
  return s;
}
/** Plain box with half sizes; taper: size of the top against the bottom. */
export function brick(c, hx, hy, hz, dy, sk, rot = null, taper = 1) {
  const s = new Soup(), q = V(); for (const [ax, u, v] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const d of [-1, 1]) { const id = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const e = [0, 0, 0]; e[ax] = d; e[u] = a; e[v] = b; const t = e[1] > 0 ? taper : 1; q.set(e[0] * hx * t, e[1] * hy, e[2] * hz * t); if (rot) q.applyQuaternion(rot); return s.d(q.clone().add(c), dy, sk, a * [hx, hy, hz][u], UV.flat); }); const t0 = s.tri.length; s.t(id[0], id[1], id[2]); s.t(id[0], id[2], id[3]); s.face(t0, (p) => p.clone().sub(c)); }
  return s;
}
/** Small thing in place of a sphere: rings along y, 5 x 3. */
export const bead = (c, r, dy, sk, seg = 6) => lathe([[-0.8, 0.6], [0, 1], [0.8, 0.6]].map(([y, k]) => ({ c: V(c.x, c.y + y * r, c.z), r: r * k })), seg, dy, sk);
