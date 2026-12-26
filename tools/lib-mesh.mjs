/** Mesh helpers shared by build-guns.mjs and build-items.mjs. Triangles are {p:[V,V,V], m:[hex, metal, rough, wear, kind]}. */
import * as THREE from 'three';
import fs from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { meshopt, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const tf = (fn) => (t) => ({ p: t.p.map((v) => fn(v.clone())), m: t.m });
const tri = (a, b, c, m) => ({ p: [a, b, c], m });
const quad = (a, b, c, d, m) => [tri(a, b, c, m), tri(a, c, d, m)];
const solid = (t) => t.filter(({ p: [a, b, c] }) => b.clone().sub(a).cross(c.clone().sub(a)).length() > 1e-9);

/** Extrude a polygon in the XY plane by +-hz with a bevel of size b on both faces. */
export function prism(poly, hz, m, b = 0, z0 = 0) {
  let P = poly.map(([x, y]) => new THREE.Vector2(x, y));
  if (THREE.ShapeUtils.area(P) < 0) P = P.reverse();
  const n = P.length, ins = P.map((p, i) => { // inset by b along the corner bisector
    const a = P[(i + n - 1) % n], c = P[(i + 1) % n];
    const d1 = p.clone().sub(a).normalize(), d2 = c.clone().sub(p).normalize(), n1 = new THREE.Vector2(-d1.y, d1.x), n2 = new THREE.Vector2(-d2.y, d2.x);
    const bis = n1.add(n2), l = bis.length() || 1; bis.divideScalar(l);
    return p.clone().addScaledVector(bis, b / Math.max(0.35, l / 2));
  });
  const out = [], v = (q, z) => V(q.x, q.y, z + z0), hs = hz - b;
  const cap = THREE.ShapeUtils.triangulateShape(ins, []);
  for (const [i, j, k] of cap) { out.push(tri(v(ins[i], hz), v(ins[j], hz), v(ins[k], hz), m), tri(v(ins[k], -hz), v(ins[j], -hz), v(ins[i], -hz), m)); }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    out.push(...quad(v(P[i], -hs), v(P[j], -hs), v(P[j], hs), v(P[i], hs), m));
    if (b > 0) out.push(...quad(v(P[i], hs), v(P[j], hs), v(ins[j], hz), v(ins[i], hz), m), ...quad(v(ins[i], -hz), v(ins[j], -hz), v(P[j], -hs), v(P[i], -hs), m));
  }
  return solid(out);
}
export function box(x0, y0, z0, x1, y1, z1, m, b = 0) {
  b = Math.min(b, (x1 - x0) * 0.49, (y1 - y0) * 0.49, (z1 - z0) * 0.49);
  const poly = b > 0 ? [[x0 + b, y0], [x1 - b, y0], [x1, y0 + b], [x1, y1 - b], [x1 - b, y1], [x0 + b, y1], [x0, y1 - b], [x0, y0 + b]] : [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return prism(poly, (z1 - z0) / 2, m, b, (z0 + z1) / 2);
}
/** Surface of revolution around the X axis: profile [[x, r], ...] going forward; ends with r > 0 get a cap. */
export function lathe(profile, [cx, cy, cz], seg, m) {
  const pr = profile.map((p) => [...p]), out = [];
  if (pr[0][1] > 0.02) pr.unshift([pr[0][0], 0.01]);
  if (pr[pr.length - 1][1] > 0.02) pr.push([pr[pr.length - 1][0], 0.01]);
  const at = ([x, r], a) => V(cx + x, cy + Math.cos(a) * r, cz + Math.sin(a) * r);
  for (let i = 0; i < pr.length - 1; i++) for (let k = 0; k < seg; k++) {
    const a0 = (k + 0.5) / seg * Math.PI * 2, a1 = (k + 1.5) / seg * Math.PI * 2;
    out.push(...quad(at(pr[i], a0), at(pr[i], a1), at(pr[i + 1], a1), at(pr[i + 1], a0), m));
  }
  return solid(out);
}

const srgb = new Map();
const lin = (hex) => { if (!srgb.has(hex)) srgb.set(hex, new THREE.Color(hex)); return srgb.get(hex); };

/** Soup -> vertex arrays with face-weighted normals, AO, edge distances. */
export function bake(tris, { ao = 48, aoDist = 0.15, crease = 52, seed = 1, simplify = 0, sharp = 30, groundAo = 0, edges: wear = true } = {}) {
  tris = tris.filter(({ p: [a, b, c] }) => b.clone().sub(a).cross(c.clone().sub(a)).length() > 1e-10);
  const Q = 2e4, key = (v) => `${Math.round(v.x * Q)},${Math.round(v.y * Q)},${Math.round(v.z * Q)}`;
  if (simplify && tris.length > simplify) tris = reduce(tris, simplify, key);
  const N = tris.length, fn = [], area = [], ids = new Map(), pid = new Int32Array(N * 3), pos = [];
  tris.forEach((t, i) => {
    const n = t.p[1].clone().sub(t.p[0]).cross(t.p[2].clone().sub(t.p[0])); area.push(n.length() / 2); fn.push(n.normalize());
    t.p.forEach((v, k) => { const s = key(v); let j = ids.get(s); if (j === undefined) { ids.set(s, (j = pos.length)); pos.push(v); } pid[i * 3 + k] = j; });
  });
  const around = pos.map(() => []); for (let i = 0; i < N * 3; i++) around[pid[i]].push(i);
  // normals: every face meeting at the point within the crease angle, weighted by its area
  const cosC = Math.cos(crease * Math.PI / 180), nor = [];
  for (let i = 0; i < N * 3; i++) {
    const f = (i / 3) | 0, n = V(0, 0, 0);
    for (const j of around[pid[i]]) { const g = (j / 3) | 0; if (fn[f].dot(fn[g]) >= cosC) n.addScaledVector(fn[g], area[g]); }
    nor.push(n.lengthSq() > 0 ? n.normalize() : fn[f].clone());
  }
  // convex sharp edges
  const edges = new Map(), ek = (a, b) => (a < b ? a + '_' + b : b + '_' + a);
  for (let f = 0; f < N; f++) for (let k = 0; k < 3; k++) { const e = ek(pid[f * 3 + k], pid[f * 3 + (k + 1) % 3]); if (!edges.has(e)) edges.set(e, []); edges.get(e).push(f); }
  const cosS = Math.cos(sharp * Math.PI / 180), dist = new Float32Array(N * 9).fill(1);
  for (let f = 0; f < N; f++) for (let k = 0; k < 3; k++) {
    const a = pid[f * 3 + k], b = pid[f * 3 + (k + 1) % 3], c = pid[f * 3 + (k + 2) % 3];
    let mark = false;
    for (const g of edges.get(ek(a, b))) {
      if (g === f || fn[f].dot(fn[g]) > cosS) continue;
      const far = [0, 1, 2].map((q) => pid[g * 3 + q]).find((q) => q !== a && q !== b);
      if (far !== undefined && fn[f].dot(pos[far].clone().sub(pos[a])) < -1e-6) mark = true;
    }
    if (!mark) continue;
    const h = pos[c].clone().sub(pos[a]).cross(pos[b].clone().sub(pos[a])).length() / Math.max(1e-9, pos[a].distanceTo(pos[b]));
    // channel k = distance to edge (k, k+1): zero on its two ends, h at the opposite corner
    dist[(f * 3 + k) * 3 + k] = 0; dist[(f * 3 + (k + 1) % 3) * 3 + k] = 0; dist[(f * 3 + (k + 2) % 3) * 3 + k] = Math.min(1, h);
  }
  // ambient occlusion
  const flat = new Float32Array(N * 9); tris.forEach((t, i) => t.p.forEach((v, k) => v.toArray(flat, i * 9 + k * 3)));
  const rays = []; for (let i = 0; i < ao; i++) { const z = 1 - (i + 0.5) / ao, r = Math.sqrt(1 - z * z), a = i * 2.399963; rays.push([r * Math.cos(a), r * Math.sin(a), z]); }
  const memo = new Map(), occ = new Float32Array(N * 3);
  const lo = V(1e9, 1e9, 1e9); pos.forEach((p) => lo.min(p));
  for (let i = 0; i < N * 3; i++) {
    const n = nor[i], f = (i / 3) | 0, c = tris[f].p[0].clone().add(tris[f].p[1]).add(tris[f].p[2]).divideScalar(3);
    const o = pos[pid[i]].clone().lerp(c, 0.12).addScaledVector(fn[f], 0.0006);
    const mk = pid[i] + '|' + n.toArray().map((x) => x.toFixed(1)).join() + '|' + fn[f].toArray().map((x) => x.toFixed(1)).join();
    if (!memo.has(mk)) {
      const t = Math.abs(n.y) < 0.9 ? V(0, 1, 0).cross(n).normalize() : V(1, 0, 0).cross(n).normalize(), b = n.clone().cross(t);
      let s = 0, w = 0;
      for (const [x, y, z] of rays) {
        const d = V(0, 0, 0).addScaledVector(t, x).addScaledVector(b, y).addScaledVector(n, z); w += z;
        if (d.dot(fn[f]) <= 0.01) { s += z * 0.5; continue; }
        let h = cast(flat, o, d, aoDist);
        if (groundAo && d.y < 0) h = Math.min(h, (o.y - lo.y + 0.002) / -d.y);
        s += z * (h >= aoDist ? 1 : Math.sqrt(h / aoDist) * 0.8);
      }
      memo.set(mk, s / w);
    }
    occ[i] = memo.get(mk);
  }
  const P = new Float32Array(N * 9), No = new Float32Array(N * 9), C = new Uint8Array(N * 12), E = new Uint16Array(N * 12), Ma = new Uint8Array(N * 12);
  let rnd = seed * 7919; const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
  const tone = new Map();
  for (let i = 0; i < N * 3; i++) {
    const t = tris[(i / 3) | 0], [hex, me, ro, we, ki] = t.m, c = lin(hex), o = occ[i];
    if (!tone.has(t.m)) tone.set(t.m, 0.95 + rand() * 0.1);
    const g = Math.min(1, 0.3 + 0.76 * o) * tone.get(t.m);
    pos[pid[i]].toArray(P, i * 3); nor[i].toArray(No, i * 3);
    for (let k = 0; k < 3; k++) { C[i * 4 + k] = Math.round(Math.min(1, c.toArray()[k] * g) * 255); E[i * 4 + k] = simplify || !wear ? 65535 : coarse(dist[i * 3 + k] * 65535); }
    C[i * 4 + 3] = 255; E[i * 4 + 3] = 0;
    Ma.set([me * 255, ro * 255, we * 255, ki * 40], i * 4);
  }
  return { P, No, C, E, Ma, tris: N };
}
/** Six significant bits are plenty for a wear line and compress far better. */
function coarse(x) { x = Math.round(x); if (x >= 65535) return 65535; let s = 1; while (x / s >= 64) s *= 2; return Math.min(65534, Math.round(x / s) * s); }
function cast(a, o, d, max) {
  let best = max;
  for (let i = 0; i < a.length; i += 9) {
    const x0 = a[i], y0 = a[i + 1], z0 = a[i + 2], ax = a[i + 3] - x0, ay = a[i + 4] - y0, az = a[i + 5] - z0, bx = a[i + 6] - x0, by = a[i + 7] - y0, bz = a[i + 8] - z0;
    const px = d.y * bz - d.z * by, py = d.z * bx - d.x * bz, pz = d.x * by - d.y * bx, det = ax * px + ay * py + az * pz;
    if (det < 1e-14 && det > -1e-14) continue;
    const inv = 1 / det, tx = o.x - x0, ty = o.y - y0, tz = o.z - z0, u = (tx * px + ty * py + tz * pz) * inv;
    if (u < 0 || u > 1) continue;
    const qx = ty * az - tz * ay, qy = tz * ax - tx * az, qz = tx * ay - ty * ax, v = (d.x * qx + d.y * qy + d.z * qz) * inv;
    if (v < 0 || u + v > 1) continue;
    const h = (bx * qx + by * qy + bz * qz) * inv;
    if (h > 1e-5 && h < best) best = h;
  }
  return best;
}
await MeshoptSimplifier.ready;
function reduce(tris, target, key) {
  const mats = [...new Set(tris.map((t) => t.m))], ids = new Map(), pos = [], col = [], idx = [], mat = [];
  for (const t of tris) for (const v of t.p) {
    const k = key(v) + '|' + mats.indexOf(t.m); let j = ids.get(k);
    if (j === undefined) { ids.set(k, (j = pos.length / 3)); pos.push(...v.toArray()); col.push(...lin(t.m[0]).toArray()); mat.push(t.m); }
    idx.push(j);
  }
  const P = new Float32Array(pos), I = new Uint32Array(idx);
  let [r] = MeshoptSimplifier.simplifyWithAttributes(I, P, 3, new Float32Array(col), 3, [0.3, 0.3, 0.3], null, target * 3, 0.06, ['Prune']);
  if (r.length > target * 3 * 1.7) [r] = MeshoptSimplifier.simplifySloppy(I, P, 3, null, target * 3, 0.08);
  const out = [];
  for (let i = 0; i < r.length; i += 3) out.push({ p: [0, 1, 2].map((k) => V(...P.subarray(r[i + k] * 3, r[i + k] * 3 + 3))), m: mat[r[i]] });
  return out.filter(({ p: [a, b, c] }) => b.clone().sub(a).cross(c.clone().sub(a)).length() > 1e-10);
}

/** nodes: [{name, mesh, extras}] -> meshopt GLB. */
export async function writeGlb(nodes, file, bits = 13) {
  await MeshoptEncoder.ready; await MeshoptDecoder.ready;
  const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(), mat = doc.createMaterial('mesh').setRoughnessFactor(0.5).setMetallicFactor(0.3);
  for (const { name, mesh, extras } of nodes) {
    const acc = (type, arr, norm) => doc.createAccessor().setType(type).setArray(arr).setNormalized(!!norm).setBuffer(buf);
    const prim = doc.createPrimitive().setMaterial(mat).setAttribute('POSITION', acc('VEC3', mesh.P)).setAttribute('NORMAL', acc('VEC3', mesh.No))
      .setAttribute('COLOR_0', acc('VEC4', mesh.C, true)).setAttribute('_EDGE', acc('VEC4', mesh.E, true)).setAttribute('_MAT', acc('VEC4', mesh.Ma, true));
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)).setExtras(extras ?? {}));
  }
  doc.createExtension(KHRMeshQuantization); doc.createExtension(EXTMeshoptCompression).setRequired(true);
  await doc.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: bits, quantizeNormal: 8 }));
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const bin = await io.writeBinary(doc); fs.writeFileSync(file, bin);
  console.log(file, (bin.length / 1024).toFixed(0) + ' KB');
}
