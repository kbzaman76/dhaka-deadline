/**
 * Trees of central Dhaka. Attributes as in nature.glb: position, normal, uv (into an atlas layer), COLOR_0 = (layer * 51, ao, flex, leaf).
 * Layers: 0 env-veg0 (mango, banyan, bush), 1 env-veg1 (fronds), 2 env-veg2 (bark), 3 env-veg3 (palm stems), 4 city-leaf.
 */
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';
import { clamp, lerp, rng, ss } from './noise.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), BARK = 2, CITY = 4;
const cell = (x, y, w, h, p = 5) => [(x + p) / 1024, (y + p) / 1024, (w - p * 2) / 1024, (h - p * 2) / 1024];
const REG = { fine: cell(0, 0, 512, 512), droop: cell(512, 0, 512, 512, 2), maho: cell(0, 512, 512, 512), bougain: cell(512, 512, 256, 256), gada: cell(768, 512, 256, 256, 2), clip: cell(512, 768, 256, 256) };
REG.fig = Object.assign(cell(512, 0, 512, 512), { layer: 0 });
const PAINT = Object.fromEntries(['white', 'black', 'yellow', 'green', 'ochre', 'steel', 'concrete', 'soil'].map((k, i) => [k, cell(768 + (i % 2) * 128, 768 + (i >> 1) * 64, 128, 64, 6)]));

class MB {
  p = []; n = []; t = []; c = []; i = [];
  v(p, n, u, w, layer, ao, flex, leaf) { this.p.push(p.x, p.y, p.z); const l = n.length() || 1; this.n.push(n.x / l, n.y / l, n.z / l); const k = layer === BARK || layer === 3 ? 1 / 8 : 1; this.t.push(u * k, w * k + (k < 1 ? 0.25 : 0)); // stems repeat: the loader multiplies them back, so they fit 0..1 and pack small
    this.c.push(layer * 51, (clamp(ao) * 255) | 0, (clamp(flex) * 255) | 0, (clamp(leaf) * 255) | 0); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
}
const curve = (pts, n) => new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(n);
/** Bark tube along a path. */
function tube(mb, pts, rad, o) {
  const S = o.sides, rows = [], T = V(), N = V(1, 0, 0), B = V(); let len = 0;
  pts.forEach((q, k) => {
    if (k) len += q.distanceTo(pts[k - 1]); T.subVectors(pts[Math.min(k + 1, pts.length - 1)], pts[Math.max(0, k - 1)]).normalize(); N.addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-4) N.set(0, 0, 1).addScaledVector(T, -T.z); N.normalize(); B.crossVectors(T, N);
    const row = [], t = k / (pts.length - 1); for (let j = 0; j <= S; j++) { const a = (j / S) * Math.PI * 2, d = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); row.push(mb.v(q.clone().addScaledVector(d, rad[k] * (o.flute ? 1 + o.flute(a, t) : 1)), d, (j / S) * (o.wrap ?? 1), len * 0.38, BARK, o.ao ? o.ao(t, q.y) : 0.75, o.flex ? o.flex(t, q.y) : 0, 0)); } rows.push(row);
  });
  for (let k = 0; k < rows.length - 1; k++) for (let j = 0; j < S; j++) mb.quad(rows[k][j], rows[k + 1][j], rows[k + 1][j + 1], rows[k][j + 1]);
}
function card(mb, c, right, up, w, h, reg, nrm, ao, flex, leaf, pivot = 0.5) {
  const [x, y, rw, rh] = reg, ids = [];
  for (const [sx, sy] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const p = c.clone().addScaledVector(right, (sx * w) / 2).addScaledVector(up, (sy - pivot) * h); ids.push(mb.v(p, nrm(p), x + (sx * 0.5 + 0.5) * rw, y + (1 - sy) * rh, reg.layer ?? CITY, typeof ao === 'function' ? ao(p) : ao, typeof flex === 'function' ? flex(p) : flex, leaf)); }
  mb.quad(...ids);
}
/** Dark opaque cores with leaf cards scattered over them. o: seed, cards, size, reg, under (how far cards wrap below), flat (0..1: cards lie level, an umbrella), core, coreAo. */
function crown(mb, blobs, o) {
  const r = rng(o.seed), cc = V(); let W = 0; for (const b of blobs) { const w = b.r.x * b.r.y * b.r.z; cc.addScaledVector(b.c, w); W += w; } cc.multiplyScalar(1 / W);
  let y0 = 1e9, y1 = -1e9; for (const b of blobs) { y0 = Math.min(y0, b.c.y - b.r.y); y1 = Math.max(y1, b.c.y + b.r.y); }
  const aoAt = (p, b) => lerp(o.aoMin ?? 0.3, 1, clamp(0.12 + ((p.y - y0) / (y1 - y0)) * 0.45 + ss(-0.9, 0.9, (p.y - b.c.y) / b.r.y) * 0.46)), flexAt = (p) => 0.3 + 0.28 * clamp((p.y - y0) / (y1 - y0)), inside = (p, skip) => blobs.some((b, i) => i !== skip && ((p.x - b.c.x) / b.r.x) ** 2 + ((p.y - b.c.y) / b.r.y) ** 2 + ((p.z - b.c.z) / b.r.z) ** 2 < 0.52);
  if (o.core !== 0) for (const b of blobs) {
    const g = new THREE.IcosahedronGeometry(1, 0), P = g.attributes.position, k = o.core ?? 0.76, q = [V(), V(), V()], e1 = V(), e2 = V(), n = V();
    for (let i = 0; i < P.count; i += 3) {
      const d = [0, 1, 2].map((j) => V().fromBufferAttribute(P, i + j)); d.forEach((v, j) => q[j].set(v.x * b.r.x, v.y * b.r.y, v.z * b.r.z).multiplyScalar(k).add(b.c));
      e1.subVectors(q[1], q[0]).normalize(); n.crossVectors(e1, e2.subVectors(q[2], q[0])).normalize(); e2.crossVectors(n, e1);
      const st = q.map((v) => [v.clone().sub(q[0]).dot(e1), v.clone().sub(q[0]).dot(e2)]), mx = Math.min(...st.map((v) => v[0])), my = Math.min(...st.map((v) => v[1])), w = Math.max(o.size * 1.25, ...st.map((v) => Math.max(v[0] - mx, v[1] - my))), ox = r() * (1 - Math.max(...st.map((v) => v[0] - mx)) / w), oy = r() * (1 - Math.max(...st.map((v) => v[1] - my)) / w);
      mb.tri(...q.map((v, j) => mb.v(v, d[j].clone().add(V(0, 0.25, 0)), o.reg[0] + o.reg[2] * clamp((st[j][0] - mx) / w + ox), o.reg[1] + o.reg[3] * clamp((st[j][1] - my) / w + oy), o.reg.layer ?? CITY, aoAt(v, b) * (o.coreAo ?? 0.6), flexAt(v), 0.02)));
    }
  }
  const area = blobs.map((b) => (b.r.x * b.r.z + b.r.x * b.r.y + b.r.y * b.r.z) / 3), sum = area.reduce((a, b) => a + b, 0), flat = o.flat ?? 0;
  blobs.forEach((b, bi) => {
    const n = Math.max(2, Math.round((o.cards * area[bi]) / sum)), off = r() * 6;
    for (let i = 0; i < n; i++) {
      const y = 1 - ((i + 0.5) / n) * (1 + (o.under ?? 0.6)), rad = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + off + (r() - 0.5) * 0.5, d = V(Math.cos(a) * rad, y, Math.sin(a) * rad), p = V(d.x * b.r.x, d.y * b.r.y, d.z * b.r.z).multiplyScalar(lerp(0.8, 1.02, r())).add(b.c); if (inside(p, bi)) continue;
      const N = d.clone().multiplyScalar(0.75).add(V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.2 * (1 - flat * 0.55))).add(V(0, flat * 1.5, 0)).normalize(), R = V().crossVectors(Math.abs(N.y) > 0.9 ? V(1, 0, 0) : UP, N).normalize(), U = V().crossVectors(N, R), q = r() * 6.283, s = o.size * lerp(0.82, 1.2, r());
      card(mb, p, R.clone().multiplyScalar(Math.cos(q)).addScaledVector(U, Math.sin(q)), U.clone().multiplyScalar(Math.cos(q)).addScaledVector(R, -Math.sin(q)), s, s, o.reg, (v) => V((v.x - b.c.x) / b.r.x, (v.y - b.c.y) / b.r.y, (v.z - b.c.z) / b.r.z).normalize().multiplyScalar(0.62).add(v.clone().sub(cc).normalize().multiplyScalar(0.38)).add(V(0, 0.18 + flat * 0.35, 0)), (v) => aoAt(v, b), flexAt, 0.25 + r() * 0.75);
    }
  });
}
const trunkAo = (t, y) => lerp(0.5, 0.95, ss(-0.2, 1.6, y));

/** Umbrella tree: short bole, limbs arching out and forking, a wide flat crown. R crown radius, H top height. */
function umbrella(lod, o) {
  const mb = new MB(), r = rng(o.seed), { R, H, fork } = o, S = lod ? 5 : 9, blobs = [{ c: V(0, H - 1.1, 0), r: V(R * 0.36, o.thick * 1.15, R * 0.36) }];
  const main = curve([V(0, -0.4, 0), V(o.lean * 0.2, fork * 0.45, 0.03), V(o.lean, fork, 0.08)], lod ? 2 : 4); tube(mb, main, main.map((p) => lerp(o.bole, o.bole * 0.8, clamp(p.y / fork)) + o.bole * 0.55 * Math.exp(-Math.max(0, p.y + 0.2) * 2.4)), { sides: S, wrap: 3, ao: trunkAo, flute: (a, t) => (Math.sin(a * 3 + 1) * 0.1 + Math.sin(a * 5) * 0.05) * (o.roots ? 2 : 1) * (1 - t * 0.6) });
  for (let i = 0; i < o.limbs; i++) {
    const a = (i / o.limbs) * 6.283 + (r() - 0.5) * 0.45, d = V(Math.cos(a), 0, Math.sin(a)), L = R * lerp(0.6, 0.76, r()), yE = H - lerp(1.7, 2.3, r()), b = V(o.lean, fork - 0.25, 0.08);
    const path = curve([b, b.clone().addScaledVector(d, L * 0.24).setY(lerp(fork, yE, 0.44)), b.clone().addScaledVector(d, L * 0.6).setY(lerp(fork, yE, 0.82)), b.clone().addScaledVector(d, L).setY(yE)], lod ? 3 : 5);
    tube(mb, path, path.map((_, k) => lerp(o.limb ?? o.bole * 0.5, 0.07, Math.pow(k / (path.length - 1), 0.8))), { sides: lod ? 3 : 5, ao: (t) => lerp(0.8, 0.6, t), flex: (t) => 0.08 * t });
    const ring = V(d.x * R * 0.7, 0, d.z * R * 0.7), s = lerp(0.88, 1.1, r());
    blobs.push({ c: ring.clone().setY(H - lerp(1.75, 2.25, r())), r: V(R * 0.33 * s, o.thick * lerp(0.75, 0.95, r()), R * 0.33 * s) });
    if (!lod) for (const q of [-1, 1]) { // forks
      const m = path[3], a2 = a + q * lerp(0.35, 0.62, r()), e = V(Math.cos(a2) * R * 0.74, H - lerp(1.6, 2.2, r()), Math.sin(a2) * R * 0.74), p2 = curve([m, m.clone().lerp(e, 0.5).add(V(0, 0.32, 0)), e], 3); tube(mb, p2, p2.map((_, k) => lerp(0.13, 0.04, k / 3)), { sides: 3, ao: () => 0.62, flex: (t) => 0.08 + 0.08 * t });
    }
    const a3 = a + Math.PI / o.limbs, R2 = R * lerp(0.36, 0.42, r()); blobs.push({ c: V(Math.cos(a3) * R2, H - lerp(1.25, 1.6, r()), Math.sin(a3) * R2), r: V(R * 0.3, o.thick * lerp(0.85, 1.05, r()), R * 0.3) });
  }
  if (o.roots) for (let i = 0, n = lod ? 4 : 8; i < n; i++) { // a banyan is a bundle: old roots that became trunks lean on the first one and part again above
    const a = (i / n) * 6.283 + 0.25 + (r() - 0.5) * 0.3, tw = (r() - 0.5) * 0.7, w = lerp(0.24, 0.37, r()), at = (q, y, k) => V(Math.cos(a + tw * k) * q, y, Math.sin(a + tw * k) * q);
    tube(mb, curve([at(1.02, -0.75, 0), at(0.93, 0.5, 0.15), at(0.7, fork * 0.62, 0.6), at(0.74, fork + 0.25, 0.9), at(1.5, fork + 1.75, 1.1)], lod ? 3 : 6), (lod ? [1.5, 1, 0.85, 0.45] : [1.7, 1.25, 1, 0.9, 0.88, 0.75, 0.4]).map((k) => k * w), { sides: lod ? 4 : 6, wrap: 1, ao: (t, y) => trunkAo(t, y) * (0.82 + 0.18 * t), flex: () => 0.01 });
  }
  if (o.roots) for (let i = 0; i < (lod ? 5 : 16); i++) { // thin aerial roots under the crown; every fourth has reached the soil
    const a = i * 2.39996 + 0.5, down = i % 4 === 1, q = R * lerp(0.2, 0.52, r()), y1 = down ? -0.75 : lerp(1.9, 4.2, r()), t = V(Math.cos(a) * q, H - 2.15, Math.sin(a) * q), g = V(t.x + (r() - 0.5) * 0.5, y1, t.z + (r() - 0.5) * 0.5), w = down ? lerp(0.045, 0.065, r()) : lerp(0.02, 0.035, r());
    tube(mb, curve([t, t.clone().lerp(g, 0.5).add(V((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3)), g], lod ? 1 : 3), lod ? [w * 1.2, w * 1.4] : down ? [w * 0.7, w * 0.8, w, w * 1.5] : [w, w, w * 0.8, w * 0.3], { sides: 3, ao: () => 0.6, flex: (k) => (down ? 0.01 : 0.02 + 0.1 * k) });
  }
  crown(mb, blobs, { seed: o.seed + 1, cards: lod ? o.cards * 0.27 : o.cards, size: lod ? o.size * 1.75 : o.size, reg: o.reg, under: o.roots ? 0.7 : 0.42, flat: o.roots ? 0.25 : 0.72, aoMin: 0.26, core: lod ? 0.82 : 0.76, coreAo: 0.55 });
  return mb;
}
/** Tall straight bole with an oval crown (mahogany). */
function upright(lod, o) {
  const mb = new MB(), r = rng(o.seed), { H, fork } = o, p = curve([V(0, -0.4, 0), V(0.05, fork * 0.5, 0.02), V(-0.05, fork, 0.05), V(0.1, H * 0.86, 0)], lod ? 3 : 7), blobs = [];
  tube(mb, p, p.map((q) => lerp(o.bole, 0.06, Math.pow(clamp(q.y / (H * 0.86)), 1.3)) + o.bole * 0.6 * Math.exp(-Math.max(0, q.y + 0.2) * 2.6)), { sides: lod ? 5 : 8, wrap: 2, ao: (t, y) => trunkAo(t, y) * lerp(1, 0.55, ss(fork, H * 0.7, y)), flex: (t) => 0.15 * t * t });
  for (let i = 0; i < o.n; i++) { const t = i / (o.n - 1), a = i * 2.39996, w = o.R * Math.sin(lerp(0.75, 2.75, t)), off = i === o.n - 1 ? 0 : w * 0.5, y = lerp(fork + 1.1, H - 1.2, t), s = lerp(0.9, 1.12, r()), c = V(Math.cos(a) * off, y, Math.sin(a) * off); blobs.push({ c, r: V(w * 0.72 * s, (H - fork) * 0.19 * s, w * 0.72 * s) }); if (!lod && i < o.n - 1) { const b = V(0, y - 1.3, 0), q = curve([b, b.clone().lerp(c, 0.5).add(V(0, -0.1, 0)), c], 3); tube(mb, q, [0.13, 0.1, 0.07, 0.04], { sides: 4, ao: () => 0.6, flex: () => 0.08 }); } }
  crown(mb, blobs, { seed: o.seed + 1, cards: lod ? o.cards * 0.28 : o.cards, size: lod ? o.size * 1.6 : o.size, reg: REG.maho, under: 0.62, aoMin: 0.3 });
  return mb;
}
/** Debdaru: a green column of hanging leaves. */
function column(lod, o) {
  const mb = new MB(), r = rng(o.seed), { H, R } = o, p = [V(0, -0.3, 0), V(0, 1.4, 0), V(0.03, H * 0.95, 0)]; tube(mb, p, [0.23, 0.17, 0.03], { sides: lod ? 4 : 7, wrap: 1, ao: trunkAo, flex: (t) => 0.3 * t * t });
  const prof = (t) => R * (0.62 + 0.38 * Math.sin(Math.min(1, t * 1.5) * 1.57)) * (1 - Math.pow(t, 3.2) * 0.86), rows = lod ? 6 : 12, sides = lod ? 5 : 7, y0 = 1.5, S = lod ? 6 : 8; // core first: a closed dark sleeve
  const ring = [0, 0.3, 0.72, 1].map((t) => Array.from({ length: S + 1 }, (_, j) => { const a = (j / S) * 6.283, q = prof(t) * 0.7, y = lerp(y0 + 0.5, H - 0.7, t); return mb.v(V(Math.cos(a) * q, y, Math.sin(a) * q), V(Math.cos(a), 0.25, Math.sin(a)), REG.droop[0] + REG.droop[2] * (0.1 + 0.8 * ((j % 3) / 2)), REG.droop[1] + REG.droop[3] * (0.08 + 0.4 * (1 - t)), CITY, lerp(0.3, 0.6, t), 0.3 * t, 0.02); }));
  for (let k = 0; k < 3; k++) for (let j = 0; j < S; j++) mb.quad(ring[k][j], ring[k + 1][j], ring[k + 1][j + 1], ring[k][j + 1]);
  for (let i = 0; i < rows; i++) { const t = (i + 0.7) / rows, y = lerp(y0 + 1.0, H + 0.35, t), q = prof(t), h = (lod ? 2.7 : 1.75) * lerp(0.9, 1.1, r()); for (let j = 0; j < sides; j++) { const a = (j / sides) * 6.283 + i * 0.9 + r() * 0.35, d = V(Math.cos(a), 0, Math.sin(a)), rt = V(-d.z, 0, d.x), up = V(-d.x * 0.24, 1, -d.z * 0.24).normalize(), w = Math.max(0.55, ((q * 6.283) / sides) * 1.75); card(mb, V(d.x * q * 0.86, y, d.z * q * 0.86), rt, up, w, h, REG.droop, (v) => V(v.x, 0.35, v.z), (v) => lerp(0.42, 1, ss(y0, H, v.y)) * lerp(0.7, 1, ss(y - h, y, v.y)), 0.18 + 0.35 * t, 0.3 + r() * 0.7, 1); } }
  return mb;
}
function box(mb, c, h, reg, ao = 0.9, skip = '') { // axis box with one texture patch per face
  const [x, y, w, hh] = reg;
  for (const [ax, s] of [['x', 1], ['x', -1], ['y', 1], ['y', -1], ['z', 1], ['z', -1]]) { if (skip.includes(s > 0 ? ax.toUpperCase() : ax)) continue; const n = V(); n[ax] = s; const a = ax === 'y' ? V(1, 0, 0) : V().crossVectors(UP, n), b = V().crossVectors(n, a), ids = []; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = c.clone().add(V(n.x * h.x, n.y * h.y, n.z * h.z)).add(V(a.x * h.x, a.y * h.y, a.z * h.z).multiplyScalar(i)).add(V(b.x * h.x, b.y * h.y, b.z * h.z).multiplyScalar(j)); ids.push(mb.v(p, n, x + w * (0.5 + i * 0.5), y + hh * (0.5 - j * 0.5), CITY, ao, 0, 0)); } mb.quad(...ids); }
}
/** Clipped hedge, 2 m along X, 0.9 high. */
function hedge(lod) {
  const mb = new MB(), r = rng(71), hx = 1.03, hz = 0.32, H = 0.92, reg = REG.clip, n = lod ? 1 : 4, q = (x, y, z, nx, ny, nz, u, v, ao) => mb.v(V(x, y, z), V(nx, ny, nz), reg[0] + reg[2] * u, reg[1] + reg[3] * v, CITY, ao, y > 0.4 ? 0.08 : 0, 0.02), j = () => (lod ? 0 : (r() - 0.5) * 0.09);
  const row = [[-hz * 0.9, -0.05, -1, 0.1, 0.4], [-hz, 0.5, -1, 0.3, 0.8], [-hz * 0.86, H, -0.5, 1, 1], [hz * 0.86, H, 0.5, 1, 1], [hz, 0.5, 1, 0.3, 0.8], [hz * 0.9, -0.05, 1, 0.1, 0.4]], g = [];
  for (let i = 0; i <= n; i++) g.push(row.map(([z, y, nz, ny, ao], k) => q(lerp(-hx, hx, i / n), y + (y > 0 ? j() : 0), z + j(), 0, ny, nz, i / n, 1 - k / 5, ao)));
  for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) mb.quad(g[i][k], g[i + 1][k], g[i + 1][k + 1], g[i][k + 1]);
  for (const s of [-1, 1]) { const e = row.map(([z, y, , , ao]) => q(s * hx, y, z, s, 0.2, 0, 0.5 + z, 1 - Math.max(0, y) / H, ao)); for (let k = 1; k < 5; k++) mb.tri(e[0], e[k], e[k + 1]); }
  if (!lod) for (let i = 0; i < 9; i++) { const N = V((r() - 0.5) * 0.7, 1, (r() - 0.5) * 0.7).normalize(), R = V(1, 0, 0).addScaledVector(N, -N.x).normalize(); card(mb, V(lerp(-0.85, 0.85, i / 8), H - 0.02 + r() * 0.05, (r() - 0.5) * 0.3), R, V().crossVectors(N, R), 0.62, 0.62, REG.maho, () => UP.clone(), 1, 0.12, 0.6 + r() * 0.4); }
  return mb;
}
function bougain(lod) {
  const mb = new MB(); crown(mb, [{ c: V(0, 0.75, 0), r: V(0.86, 0.72, 0.7) }, { c: V(0.6, 0.6, 0.12), r: V(0.6, 0.5, 0.55) }, { c: V(-0.55, 0.55, -0.1), r: V(0.62, 0.5, 0.55) }], { seed: 81, cards: lod ? 14 : 60, size: lod ? 1.1 : 0.72, reg: REG.bougain, under: 0.45, aoMin: 0.38, core: 0.74, coreAo: 0.5 });
  return mb;
}
/** Winter marigold bed, 1.6 x 1.0 m. */
function flower(lod) {
  const mb = new MB(), r = rng(91), n = lod ? 3 : 9;
  for (let i = 0; i < n; i++) { const a = r() * 3.14, z = lerp(-0.42, 0.42, (i + 0.5) / n), s = lod ? 1.3 : 0.62; card(mb, V((r() - 0.5) * (lod ? 0.3 : 1.1), -0.03, z), lod ? V(1, 0, 0) : V(Math.cos(a), 0, Math.sin(a)), V((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3).normalize(), s, lod ? 0.5 : 0.52, REG.gada, (p) => V(p.x * 0.3, 1, p.z * 0.3), (p) => lerp(0.55, 1, ss(0, 0.3, p.y)), (p) => p.y * 0.3, 0.6 + r() * 0.4, 0); }
  return mb;
}
/** Steel median railing, 2.4 m along X, 0.95 high. */
function rail(lod) {
  const mb = new MB(); for (const x of lod ? [-1.17] : [-1.17, 1.17]) box(mb, V(x, 0.48, 0), V(0.035, 0.5, 0.035), PAINT.white, 0.9, 'y');
  for (const [y, c] of [[0.9, 'white'], [0.16, 'green']]) box(mb, V(0, y, 0), V(1.2, 0.025, 0.025), PAINT[c], 0.95, 'xX');
  const n = lod ? 5 : 13; for (let i = 0; i < n; i++) { const x = lerp(-1.02, 1.02, i / (n - 1)); if (lod) { const w = 0.03, [u, v, a, b] = PAINT.green; mb.quad(...[[-w, 0.16], [w, 0.16], [w, 0.88], [-w, 0.88]].map(([dx, y]) => mb.v(V(x + dx, y, 0), V(0, 0.3, 1), u + a * 0.5, v + b * y, CITY, 0.85, 0, 0))); } else box(mb, V(x, 0.52, 0), V(0.012, 0.36, 0.012), PAINT.green, 0.85, 'yY'); }
  return mb;
}

export async function buildTrees(nature, out) {
  await MeshoptEncoder.ready; await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }), old = await io.read(nature), nodes = new Map(old.getRoot().listNodes().map((n) => [n.getName(), n]));
  const copy = (name) => (lod) => {
    const node = nodes.get(`${name}_${lod}`), q = node.getMesh().listPrimitives()[0], m = new THREE.Matrix4().fromArray(node.getWorldMatrix()), nm = new THREE.Matrix3().getNormalMatrix(m), mb = new MB(), e = [], A = (k) => q.getAttribute(k), P = A('POSITION'), N = A('NORMAL'), T = A('TEXCOORD_0'), C = A('COLOR_0'), p = V(), n = V();
    for (let i = 0; i < P.getCount(); i++) { p.fromArray(P.getElement(i, e)).applyMatrix4(m); mb.p.push(p.x, p.y, p.z); n.fromArray(N.getElement(i, e)).applyMatrix3(nm).normalize(); mb.n.push(n.x, n.y, n.z); T.getElement(i, e); mb.t.push(e[0], e[1]); C.getElement(i, e); for (let k = 0; k < 4; k++) mb.c.push(Math.round(e[k] * 255)); const L = Math.round(e[0] * 5); if (L === 2 || L === 3) { const o = i * 2; mb.t[o] /= 8; mb.t[o + 1] = mb.t[o + 1] / 8 + 0.25; } }
    mb.i = Array.from(q.getIndices().getArray()); return mb;
  };
  const kinds = {
    rainA: (l) => umbrella(l, { seed: 201, R: 8.4, H: 9.6, fork: 2.7, bole: 0.55, lean: 0.25, limbs: 7, thick: 1.05, cards: 300, size: 1.75, reg: REG.fine }),
    rainB: (l) => umbrella(l, { seed: 217, R: 7.2, H: 8.7, fork: 2.3, bole: 0.5, lean: -0.3, limbs: 6, thick: 1.0, cards: 250, size: 1.7, reg: REG.fine }),
    krishna: (l) => umbrella(l, { seed: 233, R: 4.7, H: 7.1, fork: 2.4, bole: 0.3, lean: 0.2, limbs: 5, thick: 0.95, cards: 170, size: 1.45, reg: REG.fine }),
    debdaru: (l) => column(l, { seed: 241, H: 9.4, R: 0.95 }),
    mahogany: (l) => upright(l, { seed: 251, H: 11.6, fork: 3.4, bole: 0.33, R: 3.1, n: 8, cards: 210, size: 1.6 }),
    mangoA: copy('mangoA'), mangoB: copy('mangoB'), palmA: copy('palmA'), bush: copy('bush'),
    banyan: (l) => umbrella(l, { seed: 263, R: 6.6, H: 9.8, fork: 2.9, bole: 0.6, limb: 0.42, lean: 0.1, limbs: 7, thick: 1.75, cards: 400, size: 1.7, reg: REG.fig, roots: true }),
    hedge, bougain, flower, rail,
  };
  const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene();
  for (const [name, fn] of Object.entries(kinds)) for (const lod of [0, 1]) {
    const m = fn(lod), prim = doc.createPrimitive(), acc = (t, a, norm = false) => doc.createAccessor().setType(t).setNormalized(norm).setArray(a).setBuffer(buf);
    prim.setAttribute('POSITION', acc('VEC3', new Float32Array(m.p))).setAttribute('NORMAL', acc('VEC3', new Float32Array(m.n))).setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(m.t))).setAttribute('COLOR_0', acc('VEC4', new Uint8Array(m.c), true)).setIndices(acc('SCALAR', new Uint16Array(m.i)));
    scene.addChild(doc.createNode(`${name}_${lod}`).setMesh(doc.createMesh(`${name}_${lod}`).addPrimitive(prim))); console.log(`${name}_${lod}`, m.i.length / 3, 'tris', m.p.length / 3, 'verts');
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 12, quantizeNormal: 8, quantizeTexcoord: 12 }));
  await io.write(out, doc);
}
