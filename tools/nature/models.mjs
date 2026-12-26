/** Builds the vegetation meshes. Attributes: position, normal, uv (into an atlas layer), COLOR_0 = (layer*51, ao, flex, leaf). */
import fs from 'node:fs';
import path from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { rng } from './ground.mjs';

globalThis.window ??= globalThis; globalThis.self ??= globalThis;
globalThis.document ??= { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(_v) {} }) };
const THREE = await import('three');
const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
const { ConvexGeometry } = await import('three/addons/geometries/ConvexGeometry.js');
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

const L = { leafA: 0, leafB: 1, bark: 2, strip: 3, rock: 4 };
const cell = (x, y, w, h, pad = 5) => [(x + pad) / 1024, (y + pad) / 1024, (w - pad * 2) / 1024, (h - pad * 2) / 1024];
const REG = {
  mango: cell(0, 0, 512, 512), banyan: cell(512, 0, 512, 512), bush: cell(0, 512, 512, 512), tea: cell(512, 512, 512, 512),
  frond: cell(2, 0, 338, 1024, 2), bamboo: cell(346, 2, 332, 508, 2), kash: cell(346, 514, 332, 510, 2), banana: cell(687, 0, 336, 1024, 2),
  pad: cell(768, 0, 256, 256, 4), petal: cell(800, 258, 192, 252, 0), fruit: cell(768, 512, 256, 256, 12),
};

class MB {
  p = []; n = []; t = []; c = []; i = [];
  v(p, n, u, w, layer, ao, flex, leaf) {
    this.p.push(p.x, p.y, p.z); const l = n.length() || 1; this.n.push(n.x / l, n.y / l, n.z / l); this.t.push(u, w);
    this.c.push(layer * 51, clamp(ao) * 255 | 0, clamp(flex) * 255 | 0, clamp(leaf) * 255 | 0); return this.p.length / 3 - 1;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  get tris() { return this.i.length / 3; }
}

/** Swept tube. o: {sides, layer, x0 (strip column) or wrap (bark repeats), vs (v per metre), ao(t,y), flex(t,y), cap} */
function tube(mb, pts, rad, o) {
  const S = o.sides, rows = []; let len = 0;
  const T = V(), N = V(1, 0, 0), B = V();
  for (let k = 0; k < pts.length; k++) {
    if (k) len += pts[k].distanceTo(pts[k - 1]);
    T.subVectors(pts[Math.min(k + 1, pts.length - 1)], pts[Math.max(0, k - 1)]).normalize();
    N.addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-4) N.set(0, 0, 1).addScaledVector(T, -T.z); N.normalize(); B.crossVectors(T, N);
    const row = [], strip = o.x0 !== undefined, cnt = strip ? S : S + 1, t = k / (pts.length - 1);
    for (let j = 0; j < cnt; j++) {
      const a = (j / S) * Math.PI * 2, d = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)), f = o.flute ? 1 + o.flute(a, t) : 1;
      const u = strip ? (o.x0 + 6 + (1 - Math.abs((2 * j) / S - 1)) * 180) / 1024 : (j / S) * (o.wrap ?? 1), p = pts[k].clone().addScaledVector(d, rad[k] * f);
      row.push(mb.v(p, d, u, (o.v0 ?? 0) + len * (o.vs ?? 0.4), o.layer, o.ao ? o.ao(t, p.y) : 1, o.flex ? o.flex(t, p.y) : 0, 0));
    }
    rows.push(row);
  }
  for (let k = 0; k < rows.length - 1; k++) for (let j = 0; j < S; j++) { const j2 = o.x0 !== undefined ? (j + 1) % S : j + 1; mb.quad(rows[k][j], rows[k + 1][j], rows[k + 1][j2], rows[k][j2]); }
}
const curve = (pts, n) => new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(n);

/** A single leaf card. nrm(p) gives the fluffy normal. */
function card(mb, c, right, up, w, h, reg, layer, nrm, ao, flex, leaf, pivot = 0.5) {
  const [x, y, rw, rh] = reg, ids = [];
  for (const [sx, sy] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
    const p = c.clone().addScaledVector(right, (sx * w) / 2).addScaledVector(up, (sy - pivot) * h);
    ids.push(mb.v(p, nrm(p), x + (sx * 0.5 + 0.5) * rw, y + (1 - sy) * rh, layer, typeof ao === 'function' ? ao(p) : ao, typeof flex === 'function' ? flex(p) : flex, leaf));
  }
  mb.quad(...ids);
}

/** Leafy crown: dark opaque cores + cards scattered over ellipsoid blobs, normals puffed out from the blob and crown centres. */
function crown(mb, blobs, o) {
  const r = rng(o.seed), cc = V(); let W = 0;
  for (const b of blobs) { const w = b.r.x * b.r.y * b.r.z; cc.addScaledVector(b.c, w); W += w; }
  cc.multiplyScalar(1 / W);
  let y0 = 1e9, y1 = -1e9; for (const b of blobs) { y0 = Math.min(y0, b.c.y - b.r.y); y1 = Math.max(y1, b.c.y + b.r.y); }
  const inside = (p, skip, k) => blobs.some((b, i) => i !== skip && ((p.x - b.c.x) / b.r.x) ** 2 + ((p.y - b.c.y) / b.r.y) ** 2 + ((p.z - b.c.z) / b.r.z) ** 2 < k * k);
  const aoAt = (p, b) => { const h = (p.y - y0) / (y1 - y0), lh = (p.y - b.c.y) / b.r.y; return lerp(o.aoMin ?? 0.34, 1, clamp(0.15 + h * 0.5 + ss(-0.9, 0.9, lh) * 0.42)); };
  const flexAt = (p) => 0.18 + 0.3 * clamp((p.y - y0) / (y1 - y0)) + 0.16;
  for (const b of blobs) if (o.core !== 0) { // core
    const g = new THREE.IcosahedronGeometry(1, o.coreDetail ?? 0), P = g.attributes.position, k = o.core ?? 0.74, q = [V(), V(), V()], e1 = V(), e2 = V(), n = V(), span = o.size * 1.25;
    for (let i = 0; i < P.count; i += 3) { // each face shows a card-sized patch of the leaf mass, so leaves keep their scale
      const d = [0, 1, 2].map((j) => V().fromBufferAttribute(P, i + j)), id = [];
      d.forEach((v, j) => q[j].set(v.x * b.r.x, v.y * b.r.y, v.z * b.r.z).multiplyScalar(k).add(b.c));
      e1.subVectors(q[1], q[0]).normalize(); n.crossVectors(e1, e2.subVectors(q[2], q[0])).normalize(); e2.crossVectors(n, e1);
      const st = q.map((v) => [v.clone().sub(q[0]).dot(e1), v.clone().sub(q[0]).dot(e2)]), mx = Math.min(...st.map((v) => v[0])), my = Math.min(...st.map((v) => v[1])), w = Math.max(span, ...st.map((v) => Math.max(v[0] - mx, v[1] - my))), ox = r() * (1 - Math.max(...st.map((v) => v[0] - mx)) / w), oy = r() * (1 - Math.max(...st.map((v) => v[1] - my)) / w);
      q.forEach((v, j) => id.push(mb.v(v, d[j].clone().add(V(0, 0.25, 0)), o.reg[0] + o.reg[2] * clamp((st[j][0] - mx) / w + ox), o.reg[1] + o.reg[3] * clamp((st[j][1] - my) / w + oy), L.leafA, aoAt(v, b) * (o.coreAo ?? 0.6), flexAt(v), 0.02)));
      mb.tri(...id);
    }
  }
  const area = blobs.map((b) => (b.r.x * b.r.z + b.r.x * b.r.y + b.r.y * b.r.z) / 3), sum = area.reduce((a, b) => a + b, 0);
  blobs.forEach((b, bi) => {
    const n = Math.max(3, Math.round((o.cards * area[bi]) / sum)), off = r() * 6;
    for (let i = 0; i < n; i++) {
      const y = 1 - ((i + 0.5) / n) * (1 + (o.under ?? 0.7)), rad = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + off + (r() - 0.5) * 0.5, d = V(Math.cos(a) * rad, y, Math.sin(a) * rad);
      const p = V(d.x * b.r.x, d.y * b.r.y, d.z * b.r.z).multiplyScalar(lerp(0.8, 1.0, r())).add(b.c);
      if (inside(p, bi, 0.74)) continue;
      const N = d.clone().multiplyScalar(0.75).add(V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.25)).normalize(), R = V().crossVectors(Math.abs(N.y) > 0.9 ? V(1, 0, 0) : UP, N).normalize(), U = V().crossVectors(N, R), q = r() * 6.283;
      const R2 = R.clone().multiplyScalar(Math.cos(q)).addScaledVector(U, Math.sin(q)), U2 = U.clone().multiplyScalar(Math.cos(q)).addScaledVector(R, -Math.sin(q)), s = o.size * lerp(0.82, 1.2, r());
      const nrm = (v) => V((v.x - b.c.x) / b.r.x, (v.y - b.c.y) / b.r.y, (v.z - b.c.z) / b.r.z).normalize().multiplyScalar(0.62).add(v.clone().sub(cc).normalize().multiplyScalar(0.38)).add(V(0, 0.18, 0));
      const hue = 0.25 + r() * 0.75;
      card(mb, p, R2, U2, s, s, o.reg, L.leafA, nrm, (v) => aoAt(v, b), flexAt, hue);
    }
  });
}

/** Arching frond or big leaf, folded along the rib. */
function frond(mb, o) {
  const { base, az, pitch, len, droop, width, segs, fold, reg, layer, centre, leaf = 0.7 } = o, dir = V(Math.cos(az), 0, Math.sin(az)), side = V(-dir.z, 0, dir.x), [x, y, w, h] = reg, rows = [];
  const p = base.clone(); let prev = 0;
  for (let k = 0; k <= segs; k++) {
    const t = k / segs, tm = (t + prev) / 2, a = pitch - droop * Math.pow(tm, 1.25);
    if (k) p.addScaledVector(dir, Math.cos(a) * len * (t - prev)).addScaledVector(UP, Math.sin(a) * len * (t - prev));
    prev = t;
    const a2 = pitch - droop * Math.pow(t, 1.25), up = V().addScaledVector(dir, -Math.sin(a2)).addScaledVector(UP, Math.cos(a2)), f = fold * (o.foldTip ? lerp(1, o.foldTip, t) : 1), ao = lerp(o.ao0 ?? 0.5, 1, ss(0, 0.55, t)), fx = lerp(o.flex0 ?? 0.45, 1, t * t);
    const row = [];
    for (const s of [-1, 0, 1]) {
      const q = p.clone().addScaledVector(side, (s * Math.cos(f) * width) / 2).addScaledVector(up, s ? (-Math.sin(f) * width) / 2 : 0);
      const n = up.clone().multiplyScalar(0.8).addScaledVector(side, s * 0.38).add(q.clone().sub(centre).normalize().multiplyScalar(0.35));
      row.push(mb.v(q, n, x + (s * 0.5 + 0.5) * w, y + (1 - t) * h, layer, ao, fx, leaf));
    }
    rows.push(row);
  }
  for (let k = 0; k < segs; k++) for (let j = 0; j < 2; j++) mb.quad(rows[k][j], rows[k][j + 1], rows[k + 1][j + 1], rows[k + 1][j]);
}
function ball(mb, c, rad, reg, layer, ao, flex, sy = 1) {
  const g = new THREE.IcosahedronGeometry(1, 0), P = g.attributes.position, ids = [];
  for (let i = 0; i < P.count; i++) { const d = V().fromBufferAttribute(P, i); ids.push(mb.v(V(d.x, d.y * sy, d.z).multiplyScalar(rad).add(c), d, reg[0] + reg[2] * (0.5 + d.x * 0.45), reg[1] + reg[3] * (0.5 - d.y * 0.45), layer, ao, flex, 0)); }
  for (let i = 0; i < P.count; i += 3) mb.tri(ids[i], ids[i + 1], ids[i + 2]);
}

// ------------------------------------------------------------------ kinds
function palm(lod, { h, lean, seed, n, len }) {
  const mb = new MB(), r = rng(seed), top = V(lean, h, lean * 0.35), path = curve([V(0, -0.5, 0), V(lean * 0.06, h * 0.16, 0), V(lean * 0.32, h * 0.52, lean * 0.1), V(lean * 0.72, h * 0.82, lean * 0.24), top], lod ? 5 : 11);
  tube(mb, path, path.map((_, i) => { const t = i / (path.length - 1); return lerp(0.24, 0.135, Math.pow(t, 0.8)) + 0.13 * Math.exp(-t * 16); }), { sides: lod ? 5 : 8, layer: L.strip, x0: 0, vs: 0.25, ao: (t, y) => lerp(0.62, 1, ss(-0.2, 1.6, y)) * lerp(1, 0.55, ss(0.86, 1, t)), flex: (t) => 0.42 * t * t });
  const c = top.clone().add(V(0, 0.1, 0)), N = lod ? Math.round(n * 0.62) : n;
  for (let i = 0; i < N; i++) {
    const t = i / N, ring = (i * 0.618) % 1, pitch = lerp(1.25, -0.28, Math.pow(ring, 0.8)) + (r() - 0.5) * 0.2;
    frond(mb, { base: c, az: t * 6.283 + (r() - 0.5) * 0.4, pitch, len: len * lerp(0.86, 1.08, r()), droop: lerp(1.25, 1.75, r()) - Math.max(0, -pitch) * 0.7, width: len * (lod ? 0.4 : 0.35), segs: lod ? 3 : 6, fold: lerp(0.35, 0.62, r()), foldTip: 1.5, reg: REG.frond, layer: L.leafB, centre: c, ao0: 0.42, leaf: 0.45 + (1 - ring) * 0.5 });
  }
  if (!lod) for (let i = 0; i < 6; i++) { const a = i * 1.1 + 0.4; ball(mb, c.clone().add(V(Math.cos(a) * 0.27, -0.24 - (i % 2) * 0.16, Math.sin(a) * 0.27)), 0.15, REG.fruit, L.strip, 0.72, 0.45, 1.15); }
  return mb;
}
function betel(lod) {
  const mb = new MB(), r = rng(7), H = 9.6, top = V(0.22, H, 0.1), path = curve([V(0, -0.4, 0), V(0.02, H * 0.3, 0.03), V(0.1, H * 0.7, 0.02), top], lod ? 3 : 7);
  tube(mb, path, path.map((_, i) => lerp(0.13, 0.085, i / (path.length - 1)) + 0.05 * Math.exp(-i * 1.4)), { sides: lod ? 4 : 6, layer: L.strip, x0: 384, vs: 0.36, ao: (t, y) => lerp(0.62, 1, ss(-0.1, 1.2, y)), flex: (t) => 0.5 * t * t });
  const c = top.clone().add(V(0.02, 0.95, 0));
  tube(mb, [top, top.clone().lerp(c, 0.5), c], [0.115, 0.125, 0.06], { sides: lod ? 4 : 6, layer: L.strip, x0: 192, vs: 0.12, v0: 0.1, ao: () => 0.9, flex: () => 0.5 });
  const N = lod ? 6 : 9;
  for (let i = 0; i < N; i++) { const pitch = lerp(1.25, 0.15, (i * 0.618) % 1); frond(mb, { base: c, az: (i / N) * 6.283 + r() * 0.4, pitch, len: 2.25 * lerp(0.9, 1.1, r()), droop: 1.75, width: 0.95, segs: lod ? 3 : 5, fold: 0.3, foldTip: 2, reg: REG.frond, layer: L.leafB, centre: c, ao0: 0.55, flex0: 0.55 }); }
  return mb;
}
function bamboo(lod) {
  const mb = new MB(), r = rng(21), N = lod ? 7 : 15, cen = V(0, 5, 0);
  for (let i = 0; i < N; i++) {
    const a = i * 2.39996, d = 0.12 + 0.62 * Math.sqrt(i / N), h = lerp(6.6, 9.4, r()), out = lerp(1.0, 3.0, r()), dir = V(Math.cos(a), 0, Math.sin(a)), b = dir.clone().multiplyScalar(d);
    const path = curve([b.clone().add(V(0, -0.3, 0)), b.clone().addScaledVector(dir, out * 0.08).add(V(0, h * 0.35, 0)), b.clone().addScaledVector(dir, out * 0.38).add(V(0, h * 0.75, 0)), b.clone().addScaledVector(dir, out).add(V(0, h * 0.96, 0))], lod ? 3 : 6);
    tube(mb, path, path.map((_, k) => lerp(lod ? 0.075 : 0.058, 0.018, k / (path.length - 1))), { sides: 3 + (lod ? 0 : 1), layer: L.strip, x0: 192, vs: 0.62, v0: r(), ao: (t, y) => lerp(0.42, 1, ss(0, 3.2, y)), flex: (t) => 0.75 * t * t });
    const M = lod ? 4 : 8, cv = new THREE.CatmullRomCurve3(path);
    for (let k = 0; k < M; k++) {
      const t = lerp(0.36, 1, (k + r() * 0.6) / M), p = cv.getPoint(Math.min(1, t)), y = a + (r() - 0.5) * 3.4, o = V(Math.cos(y), 0, Math.sin(y)), down = V(o.x * 0.55, -1, o.z * 0.55).normalize(), right = V(-o.z, 0, o.x), s = (lod ? 2.1 : 1.55) * lerp(0.8, 1.15, r()), [x, yy, w, hh] = REG.bamboo, ids = [];
      for (const [sx, sy] of [[-1, 1], [1, 1], [1, 0], [-1, 0]]) { const q = p.clone().addScaledVector(right, (sx * s * 0.66) / 2).addScaledVector(down, sy * s); ids.push(mb.v(q, q.clone().sub(cen).setY((q.y - 3.4) * 0.45).normalize().add(V(0, 0.45, 0)), x + (sx * 0.5 + 0.5) * w, yy + sy * hh, L.leafB, lerp(0.5, 1, ss(2, 7.5, q.y)), 0.5 * t * t + 0.25 + sy * 0.25, 0.4 + r() * 0.6)); }
      mb.quad(...ids);
    }
  }
  return mb;
}
function banana(lod) {
  const mb = new MB(), r = rng(33);
  const stems = lod ? [[0, 0, 1]] : [[0, 0, 1], [0.62, 0.3, 0.62], [-0.45, 0.52, 0.48]];
  for (const [x, z, s] of stems) {
    const h = 1.75 * s, top = V(x * 1.15 + 0.06, h, z * 1.15);
    tube(mb, curve([V(x, -0.2, z), V(x * 1.06, h * 0.5, z * 1.05), top], lod ? 2 : 3), (lod ? [0.17, 0.14, 0.08] : [0.18, 0.16, 0.13, 0.08]).map((v) => v * s), { sides: lod ? 4 : 7, layer: L.strip, x0: 576, vs: 0.3, ao: (t, y) => lerp(0.5, 0.95, ss(0, 0.9, y)), flex: (t) => 0.2 * t });
    const N = Math.round((lod ? 6 : 8) * (0.55 + s * 0.45));
    for (let i = 0; i < N; i++) { const pitch = lerp(1.35, 0.35, (i * 0.618) % 1); frond(mb, { base: top, az: (i / N) * 6.283 + r() * 0.5, pitch, len: 2.35 * s * lerp(0.85, 1.1, r()), droop: lerp(1.5, 2.15, r()), width: 0.78 * s, segs: lod ? 3 : 6, fold: -0.32, foldTip: -0.6, reg: REG.banana, layer: L.leafB, centre: top, ao0: 0.5, flex0: 0.3, leaf: 0.5 + r() * 0.5 }); }
  }
  return mb;
}
function kash(lod) {
  const mb = new MB(), r = rng(44), N = lod ? 3 : 7;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI + r() * 0.3, right = V(Math.cos(a), 0, Math.sin(a)), up = V((r() - 0.5) * 0.35, 1, (r() - 0.5) * 0.35).normalize(), c = V((r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7).multiplyScalar(lod ? 0.6 : 1), h = 2.3 * lerp(0.72, 1.08, r());
    card(mb, c, right, up, h * 0.68, h, REG.kash, L.leafB, (p) => V(p.x * 0.5, 0.9, p.z * 0.5), (p) => lerp(0.42, 1, ss(0, 1.1, p.y)), (p) => clamp(p.y / 2.4) * 0.95, 0.35 + r() * 0.6, 0.02);
  }
  return mb;
}
function bush(lod) {
  const mb = new MB(), b = [{ c: V(0, 0.62, 0), r: V(0.92, 0.74, 0.86) }, { c: V(0.72, 0.46, 0.3), r: V(0.62, 0.54, 0.6) }, { c: V(-0.52, 0.42, 0.52), r: V(0.6, 0.5, 0.56) }];
  crown(mb, b, { seed: 5, cards: lod ? 14 : 58, size: lod ? 1.15 : 0.72, reg: REG.bush, under: 0.35, aoMin: 0.3, core: 0.78 });
  return mb;
}
function tea(lod) { // clipped waist-high bush, flat plucking table, long axis X
  const mb = new MB(), r = rng(8), hx = 0.76, hz = 0.6, H = 0.92, S = lod ? 8 : 16, T = 8, K = S / T, rings = [[0.0, 0.62], [0.42, 0.97], [0.82, 1.0], [1, 0.8]], [x, y, w, h] = REG.tea, at = (a) => { const ca = Math.cos(a), sa = Math.sin(a); return [ca, sa, Math.pow(Math.abs(ca) ** 3.4 + Math.abs(sa) ** 3.4, -1 / 3.4)]; };
  // the body is eight separate patches of leaf mass around the bush: a jump between patches hides among leaves, a mirrored repeat does not
  const top = mb.v(V(0, H, 0), UP, x + w * 0.5, y + h * 0.5, L.leafA, lod ? 0.95 : 0.8, 0.12, 0.02);
  for (let t = 0; t < T; t++) {
    const ids = rings.map(([ry, k]) => Array.from({ length: K + 1 }, (_, c) => { const [ca, sa, sq] = at(((t * K + c) / S) * 6.283185); return mb.v(V(ca * sq * hx * k, ry * H * 0.96, sa * sq * hz * k), V(ca, ry > 0.9 ? 2.4 : ry * 1.1, sa), x + w * (0.03 + 0.94 * (t % 2 ? 1 - c / K : c / K)), y + h * (0.03 + 0.94 * (t % 3 === 1 ? 1 - ry : ry)), L.leafA, lerp(0.24, lod ? 0.95 : 0.85, ry), ry * 0.12, 0.02); }));
    for (let k = 0; k < rings.length - 1; k++) for (let c = 0; c < K; c++) mb.quad(ids[k][c], ids[k + 1][c], ids[k + 1][c + 1], ids[k][c + 1]);
    for (let c = 0; c < K; c++) mb.tri(ids[3][c], top, ids[3][c + 1]);
  }
  const nT = lod ? 3 : 10;
  for (let i = 0; i < nT; i++) { // new flush on the plucking table
    const px = lerp(-0.52, 0.52, (i + 0.5) / nT), pz = (((i * 0.618) % 1) - 0.5) * 0.72, N = V((r() - 0.5) * 0.55, 1, (r() - 0.5) * 0.55).normalize(), R = V(1, 0, 0).applyAxisAngle(UP, r() * 6.28).addScaledVector(N, 0); R.addScaledVector(N, -R.dot(N)).normalize();
    card(mb, V(px, H + 0.0 + r() * 0.05, pz), R, V().crossVectors(N, R), lod ? 0.95 : 0.66, lod ? 0.95 : 0.66, REG.tea, L.leafA, (p) => V(p.x * 0.35, 1, p.z * 0.35), 1, 0.2, 0.7 + r() * 0.3);
  }
  if (!lod) for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, ca = Math.cos(a), sa = Math.sin(a), sq = Math.pow(Math.abs(ca) ** 3.4 + Math.abs(sa) ** 3.4, -1 / 3.4), N = V(ca, 0.5 + r() * 0.4, sa).normalize(), R = V().crossVectors(UP, N).normalize(); card(mb, V(ca * sq * hx * 0.99, 0.46 + r() * 0.24, sa * sq * hz * 0.99), R, V().crossVectors(N, R), 0.62, 0.62, REG.tea, L.leafA, (p) => V(ca, 0.55 + p.y, sa), (p) => lerp(0.35, 1, ss(0.1, 0.9, p.y)), 0.14, 0.3 + r() * 0.4); }
  return mb;
}
function lily(lod) {
  const mb = new MB(), r = rng(70), [x, y, w, h] = REG.pad, done = [];
  for (let i = 0, g = 0; i < (lod ? 8 : 15) && g < 400; g++) {
    const s = lerp(0.34, 0.72, r()), a = r() * 6.28, d = Math.sqrt(r()) * 2.1, c = V(Math.cos(a) * d, 0.035 + i * 0.0015, Math.sin(a) * d); if (done.some((q) => Math.hypot(q[0] - c.x, q[1] - c.z) < (q[2] + s) * 0.45)) continue; done.push([c.x, c.z, s]); i++;
    const q = r() * 6.28, R = V(Math.cos(q), (r() - 0.5) * 0.05, Math.sin(q)), F = V(-Math.sin(q), (r() - 0.5) * 0.05, Math.cos(q)); card(mb, c, R, F, s, s, REG.pad, L.strip, () => UP.clone(), 0.75 + r() * 0.25, 0.04, 0.4);
  }
  const [px, py, pw, ph] = REG.petal;
  for (const [fx, fz, s] of lod ? [[0.5, -0.3, 1.3]] : [[0.55, -0.35, 1], [-0.8, 0.6, 0.86], [-0.3, -1.2, 0.72]]) for (const [n, tilt, len] of lod ? [[4, 0.7, 0.3]] : [[7, 0.45, 0.27], [6, 1.0, 0.24]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + tilt, d = V(Math.cos(a), 0, Math.sin(a)), up = d.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(UP, Math.sin(tilt)), rt = V(-d.z, 0, d.x), c = V(fx, 0.12, fz), l = len * s, ids = [];
    for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) ids.push(mb.v(c.clone().addScaledVector(rt, u * l * 0.38).addScaledVector(up, v * l), UP.clone().addScaledVector(d, 0.4), px + (u * 0.5 + 0.5) * pw, py + (1 - v) * ph, L.strip, 1, 0.06, 1));
    mb.quad(...ids);
  }
  return mb;
}
/** Box projection so fissures and strata run the right way on every face. */
function boxUV(p, n, k) { const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z); return ay > ax && ay > az ? [p.x * k, p.z * k] : ax > az ? [p.z * k, -p.y * k] : [p.x * k, -p.y * k]; }
function rock(lod, seed, squash) {
  const mb = new MB(), r = rng(seed), lumps = lod ? [[0, 0, 0, 1, 20]] : [[0, 0, 0, 1, 44], [0.72, -0.2, 0.34, 0.5, 24], [-0.6, -0.24, -0.46, 0.42, 20]];
  for (const [ox, oy, oz, s, n] of lumps) {
    const pts = [];
    for (let i = 0; i < n; i++) { const y = 1 - ((i + 0.5) / n) * 2, a = i * 2.39996 + r() * 0.7, q = Math.sqrt(1 - y * y), k = lerp(0.8, 1.12, r()); pts.push(V((ox + Math.cos(a) * q * k * s) * 1.0, (oy + 0.42 + Math.sign(y) * Math.pow(Math.abs(y), 0.75) * k * s * 0.82) * squash, (oz + Math.sin(a) * q * k * s * 0.8))); }
    const g = new ConvexGeometry(pts), P = g.attributes.position, sm = new Map(), key = (i) => `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) { const k = key(i); sm.set(k, (sm.get(k) ?? V()).add(V().fromBufferAttribute(N, i))); }
    for (let f = 0; f < P.count; f += 3) { const fn = V().fromBufferAttribute(N, f), id = []; for (let j = 0; j < 3; j++) { const p = V().fromBufferAttribute(P, f + j), nn = fn.clone().multiplyScalar(0.72).addScaledVector(sm.get(key(f + j)).clone().normalize(), 0.28), [u, w] = boxUV(p, fn, 0.42); id.push(mb.v(p, nn, u, w, L.rock, lerp(0.42, 1, ss(-0.15, 0.55, p.y)) * (s < 1 ? 0.92 : 1), 0, 0)); } mb.tri(...id); }
  }
  return mb;
}
function banyan(lod) {
  const mb = new MB(), r = rng(91), blobs = [{ c: V(0.3, 8.7, 0), r: V(4.6, 2.5, 4.4) }], S = lod ? 6 : 10;
  const trunkAo = (t, y) => lerp(0.5, 0.95, ss(-0.2, 2.2, y)) * lerp(1, 0.6, ss(3, 6.5, y));
  const main = curve([V(0, -0.5, 0), V(0.05, 1.2, 0.05), V(0.1, 2.8, 0), V(0.05, 4.4, 0.1), V(0.2, 7, 0)], lod ? 4 : 8);
  tube(mb, main, main.map((p) => lerp(1.02, 0.42, ss(0, 6.5, p.y)) + 0.5 * Math.exp(-Math.max(0, p.y + 0.3) * 2.2)), { sides: S + 2, layer: L.bark, wrap: 4, vs: 0.38, flute: (a, t) => (Math.sin(a * 5 + 1) * 0.16 + Math.sin(a * 3) * 0.08) * (1 - t * 0.7), ao: trunkAo, flex: () => 0 });
  const arms = 8;
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * 6.283 + (r() - 0.5) * 0.4, d = V(Math.cos(a), 0, Math.sin(a)), R = lerp(4.9, 6.3, r()), y = lerp(6.1, 7.1, r()), e = d.clone().multiplyScalar(R).setY(y);
    const path = curve([V(d.x * 0.3, lerp(2.4, 3.4, r()), d.z * 0.3), d.clone().multiplyScalar(R * 0.35).setY(y * 0.76), d.clone().multiplyScalar(R * 0.72).setY(y * 0.93), e], lod ? 3 : 6);
    tube(mb, path, path.map((_, k) => lerp(0.42, 0.12, k / (path.length - 1))), { sides: lod ? 4 : 6, layer: L.bark, wrap: 2, vs: 0.38, ao: () => 0.7, flex: (t) => 0.05 * t });
    blobs.push({ c: e.clone().add(V(0, lerp(0.35, 0.95, r()), 0)), r: V(lerp(2.4, 3.1, r()), lerp(1.45, 1.9, r()), lerp(2.4, 3.1, r())) });
    // buttress roots and hanging prop roots
    const b = curve([d.clone().multiplyScalar(1.9).setY(-0.35), d.clone().multiplyScalar(1.15).setY(0.35), d.clone().multiplyScalar(0.62).setY(1.7)], lod ? 2 : 4); tube(mb, b, b.map((_, k) => lerp(0.13, 0.34, k / (b.length - 1))), { sides: lod ? 3 : 5, layer: L.bark, wrap: 1, vs: 0.4, ao: (t, y2) => lerp(0.42, 0.75, ss(0, 1.4, y2)) });
    const cv = new THREE.CatmullRomCurve3(path);
    for (let k = 0; k < (lod ? 1 : 2); k++) { // prop roots that reached the soil, and the strings beside them that did not
      const t = lerp(0.42, 0.88, (k + r()) / 2), p = cv.getPoint(t), g = V(p.x + (r() - 0.5) * 1.1, -0.3, p.z + (r() - 0.5) * 1.1), th = lerp(0.06, 0.13, r());
      tube(mb, curve([p, p.clone().lerp(g, 0.3).add(V((r() - 0.5) * 0.35, 0, (r() - 0.5) * 0.35)), p.clone().lerp(g, 0.7).add(V((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3)), g], lod ? 2 : 5), lod ? [th * 0.7, th, th * 1.9] : [th * 0.6, th * 0.7, th * 0.85, th, th * 1.3, th * 2.3], { sides: lod ? 3 : 5, layer: L.bark, wrap: 1, vs: 0.5, ao: (t2, y2) => lerp(0.62, 0.9, ss(0, 1, y2)) * lerp(1, 0.7, ss(3.5, 6, y2)), flex: () => 0.01 });
      if (!lod) for (let q = 0; q < 2; q++) { const p2 = cv.getPoint(clamp(t + (r() - 0.5) * 0.16, 0.2, 0.95)), y2 = lerp(1.9, 4.2, r()), e2 = V(p2.x + (r() - 0.5) * 0.5, y2, p2.z + (r() - 0.5) * 0.5); tube(mb, [p2, p2.clone().lerp(e2, 0.55).add(V((r() - 0.5) * 0.12, 0, (r() - 0.5) * 0.12)), e2], [0.035, 0.028, 0.006], { sides: 3, layer: L.bark, wrap: 1, vs: 0.5, ao: () => 0.72, flex: (t2) => 0.25 * t2 }); }
    }
  }
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.6; blobs.push({ c: V(Math.cos(a) * 3.4, 9.0, Math.sin(a) * 3.4), r: V(2.6, 1.7, 2.6) }); }
  crown(mb, blobs, { seed: 14, cards: lod ? 130 : 430, size: lod ? 2.7 : 1.75, reg: REG.banyan, under: 0.75, aoMin: 0.3, coreDetail: lod ? 0 : 1 });
  return mb;
}

/** Quaternius tree: skeleton simplified, crown rebuilt from clusters of the original leaves. */
function packTree(raw, name, lod, o) {
  const buf = fs.readFileSync(path.join(raw, 'fbx', name + '.fbx')), g = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), ''); g.updateMatrixWorld(true);
  let mesh; g.traverse((q) => { if (q.isMesh) mesh = q; });
  const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld), P = geo.attributes.position, S = o.scale / 100, pos = [], idx = [], map = new Map(), leaves = [];
  for (const gr of geo.groups) for (let i = gr.start; i < gr.start + gr.count; i++) {
    const p = V().fromBufferAttribute(P, i).multiplyScalar(S);
    if (mesh.material[gr.materialIndex].name.includes('Leaves')) { if (i % 3 === 0) leaves.push(p); continue; }
    const k = `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`; if (!map.has(k)) { map.set(k, pos.length / 3); pos.push(p.x, p.y, p.z); } idx.push(map.get(k));
  }
  // thicker bole for cover: push the lower trunk out from its axis
  const fork = o.fork, axis = (y) => { let x = 0, z = 0, n = 0; for (let i = 0; i < pos.length; i += 3) if (Math.abs(pos[i + 1] - y) < 0.35) { x += pos[i]; z += pos[i + 2]; n++; } return n ? [x / n, z / n] : [0, 0]; }, ax = []; for (let i = 0; i <= 12; i++) ax.push(axis((i / 12) * fork));
  for (let i = 0; i < pos.length; i += 3) { const y = pos[i + 1]; if (y > fork) continue; const t = clamp(y / fork) * 12, k = Math.min(11, t | 0), f = t - k, x = lerp(ax[k][0], ax[k + 1][0], f), z = lerp(ax[k][1], ax[k + 1][1], f), m = lerp(o.thick, 1, ss(0.55, 1, y / fork)) + 0.5 * Math.exp(-y * 3); pos[i] = x + (pos[i] - x) * m; pos[i + 2] = z + (pos[i + 2] - z) * m; }
  const [base] = [ax[0]], F = new Float32Array(pos); for (let i = 0; i < F.length; i += 3) { F[i] -= base[0]; F[i + 2] -= base[1]; if (F[i + 1] < 0.1) F[i + 1] -= 0.3; }
  for (const p of leaves) { p.x -= base[0]; p.z -= base[1]; }
  const [sim] = MeshoptSimplifier.simplify(new Uint32Array(idx), F, 3, (lod ? 110 : 460) * 3, 0.5, ['Prune']);
  const nrm = new Float32Array(F.length), a = V(), b = V(), c = V(), fn = V();
  const mb = new MB();
  for (let i = 0; i < sim.length; i += 3) { a.fromArray(F, sim[i] * 3); b.fromArray(F, sim[i + 1] * 3); c.fromArray(F, sim[i + 2] * 3); fn.crossVectors(b.clone().sub(a), c.clone().sub(a)); for (let j = 0; j < 3; j++) { const k = sim[i + j] * 3; nrm[k] += fn.x; nrm[k + 1] += fn.y; nrm[k + 2] += fn.z; } }
  const topY = Math.max(...leaves.map((p) => p.y)), cache = new Map();
  for (let i = 0; i < sim.length; i += 3) { a.fromArray(F, sim[i] * 3); b.fromArray(F, sim[i + 1] * 3); c.fromArray(F, sim[i + 2] * 3); fn.crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize(); fn.y *= 0.3; const side = Math.abs(fn.x) > Math.abs(fn.z) ? 0 : 1, id = []; for (let j = 0; j < 3; j++) { const k = sim[i + j], key = k * 2 + side; if (!cache.has(key)) { const p = V().fromArray(F, k * 3); cache.set(key, mb.v(p, V().fromArray(nrm, k * 3), (side ? p.x : p.z) * 0.62, -p.y * 0.36, L.bark, lerp(0.5, 0.95, ss(-0.2, 1.3, p.y)) * lerp(1, 0.52, ss(fork * 0.9, topY * 0.75, p.y)), 0.1 * (p.y / topY) ** 2, 0)); } id.push(cache.get(key)); } mb.tri(...id); }
  // k-means over the leaf cards -> blobs
  const r = rng(o.seed), K = o.k; let cs = []; for (let i = 0; i < K; i++) cs.push(leaves[(r() * leaves.length) | 0].clone()); let own = [];
  for (let it = 0; it < 24; it++) { own = leaves.map((p) => { let best = 0, bd = 1e9; cs.forEach((q, i) => { const d = q.distanceToSquared(p); if (d < bd) { bd = d; best = i; } }); return best; }); cs = cs.map((q, i) => { const m = leaves.filter((_, j) => own[j] === i); return m.length ? m.reduce((s, p) => s.add(p), V()).multiplyScalar(1 / m.length) : q; }); }
  const blobs = cs.map((q, i) => { const m = leaves.filter((_, j) => own[j] === i), e = V(); for (const p of m) e.add(V((p.x - q.x) ** 2, (p.y - q.y) ** 2, (p.z - q.z) ** 2)); e.multiplyScalar(1 / Math.max(1, m.length)); const f = o.fat; return { c: q, r: V(Math.max(0.8, Math.sqrt(e.x) * f), Math.max(0.7, Math.sqrt(e.y) * f * 0.94), Math.max(0.9, Math.sqrt(e.z) * f * 1.12)) }; }).filter((q) => q.r.x < 6);
  crown(mb, blobs, { seed: o.seed + 1, cards: lod ? o.cards * 0.31 : o.cards, size: lod ? o.size * 1.45 : o.size, reg: o.reg, under: 0.62, aoMin: 0.3 });
  return mb;
}

export async function buildModels(raw, out) {
  await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
  const kinds = {
    palmA: (l) => palm(l, { h: 9.6, lean: 1.5, seed: 3, n: 17, len: 4.1 }), palmB: (l) => palm(l, { h: 7.4, lean: 2.9, seed: 4, n: 15, len: 3.8 }),
    betel, bamboo, banyan, bush, banana, kash, tea, lily,
    mangoA: (l) => packTree(raw, 'NormalTree_1', l, { scale: 1.28, fork: 3.2, thick: 1.55, k: 7, fat: 1.92, cards: 250, size: 1.5, reg: REG.mango, seed: 11 }),
    mangoB: (l) => packTree(raw, 'NormalTree_3', l, { scale: 1.42, fork: 2.6, thick: 1.6, k: 6, fat: 1.95, cards: 230, size: 1.5, reg: REG.mango, seed: 12 }),
    mangoC: (l) => packTree(raw, 'NormalTree_4', l, { scale: 1.6, fork: 2.9, thick: 1.6, k: 7, fat: 1.9, cards: 240, size: 1.55, reg: REG.banyan, seed: 13 }),
    rockA: (l) => rock(l, 6, 0.86), rockB: (l) => rock(l, 15, 1.12),
  };
  const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene();
  for (const [name, fn] of Object.entries(kinds)) for (const lod of [0, 1]) {
    const m = fn(lod), prim = doc.createPrimitive();
    prim.setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(m.p)).setBuffer(buf)).setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(m.n)).setBuffer(buf))
      .setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(new Float32Array(m.t)).setBuffer(buf)).setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setNormalized(true).setArray(new Uint8Array(m.c)).setBuffer(buf))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(m.p.length / 3 > 65535 ? new Uint32Array(m.i) : new Uint16Array(m.i)).setBuffer(buf));
    scene.addChild(doc.createNode(`${name}_${lod}`).setMesh(doc.createMesh(`${name}_${lod}`).addPrimitive(prim)));
    console.log(`${name}_${lod}`, m.tris, 'tris', m.p.length / 3, 'verts');
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 13, quantizeNormal: 8, quantizeTexcoord: 12 }));
  await new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }).write(out, doc);
}
