/** Mesh kit of dev/people-build.ts: soups with bone weights, slices of the body for cloth to hang on, occlusion, simplification, the GLB writer. */
import fs from 'node:fs';
import * as THREE from 'three';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

export type V3 = THREE.Vector3;
export type Skin = [number, number][];
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 at a, 1 at b; a may be larger than b. */
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rad = (d: number) => (d * Math.PI) / 180;

/** Best four influences, normalised. */
export function norm4(sk: Skin): Skin {
  const m = new Map<number, number>(); for (const [j, w] of sk) if (w > 0.002) m.set(j, (m.get(j) ?? 0) + w);
  const e = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), s = e.reduce((a, x) => a + x[1], 0) || 1;
  return e.map(([j, w]) => [j, w / s]);
}

export class Soup {
  p: number[] = []; /** colour slot */ k: number[] = []; sk: Skin[] = []; tri: number[] = []; /** normals, after creased() */ nr: number[] = []; ao: number[] = [];
  get n() { return this.k.length; }
  v(p: V3, k: number, sk: Skin) { this.p.push(p.x, p.y, p.z); this.k.push(k); this.sk.push(norm4(sk)); return this.k.length - 1; }
  t(a: number, b: number, c: number) { this.tri.push(a, b, c); }
  at(i: number, out = V()) { return out.fromArray(this.p, i * 3); }
  add(o: Soup) { const b = this.n; for (const x of o.p) this.p.push(x); for (const x of o.k) this.k.push(x); for (const x of o.sk) this.sk.push(x); for (const x of o.nr) this.nr.push(x); for (const x of o.ao) this.ao.push(x); for (const i of o.tri) this.tri.push(i + b); return this; }
  clone() { return new Soup().add(this); }
  /** Keeps the triangles whose centre passes. */
  keep(f: (c: V3, k: number) => boolean) { const o: number[] = [], c = V(), q = V(); for (let t = 0; t < this.tri.length; t += 3) { c.set(0, 0, 0); for (let e = 0; e < 3; e++) c.add(this.at(this.tri[t + e], q)); c.divideScalar(3); if (f(c, this.k[this.tri[t]])) o.push(this.tri[t], this.tri[t + 1], this.tri[t + 2]); } this.tri = o; return this.compact(); }
  map(f: (p: V3, i: number) => void) { const p = V(); for (let i = 0; i < this.n; i++) { this.at(i, p); f(p, i); p.toArray(this.p, i * 3); } return this; }
  compact() {
    const id = new Int32Array(this.n).fill(-1), o = new Soup();
    for (const i of this.tri) { if (id[i] < 0) { id[i] = o.n; o.p.push(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]); o.k.push(this.k[i]); o.sk.push(this.sk[i]); if (this.nr.length) o.nr.push(this.nr[i * 3], this.nr[i * 3 + 1], this.nr[i * 3 + 2]); if (this.ao.length) o.ao.push(this.ao[i]); } o.tri.push(id[i]); }
    Object.assign(this, { p: o.p, k: o.k, sk: o.sk, nr: o.nr, ao: o.ao, tri: o.tri }); return this;
  }
  /** Joins vertices with the same place and colour. */
  weld() {
    const m = new Map<string, number>(), id: number[] = [], o = new Soup();
    for (let i = 0; i < this.n; i++) { const k = `${Math.round(this.p[i * 3] * 8000)},${Math.round(this.p[i * 3 + 1] * 8000)},${Math.round(this.p[i * 3 + 2] * 8000)},${this.k[i]}`; let r = m.get(k); if (r === undefined) { r = o.n; m.set(k, r); o.p.push(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]); o.k.push(this.k[i]); o.sk.push(this.sk[i]); } id.push(r); }
    for (let t = 0; t < this.tri.length; t += 3) { const a = id[this.tri[t]], b = id[this.tri[t + 1]], c = id[this.tri[t + 2]]; if (a !== b && b !== c && a !== c) o.t(a, b, c); }
    this.nr = []; this.ao = []; Object.assign(this, { p: o.p, k: o.k, sk: o.sk, tri: o.tri }); return this;
  }
  /** Turns triangles from t0 on so that they look the way out(p) points. */
  orient(t0: number, out: (p: V3) => V3) {
    const a = V(), b = V(), c = V(), m = V();
    for (let t = t0; t < this.tri.length; t += 3) { this.at(this.tri[t], a); this.at(this.tri[t + 1], b); this.at(this.tri[t + 2], c); m.copy(a).add(b).add(c).divideScalar(3); b.sub(a); c.sub(a); if (b.cross(c).dot(out(m)) < 0) { const q = this.tri[t + 1]; this.tri[t + 1] = this.tri[t + 2]; this.tri[t + 2] = q; } }
    return this;
  }
  /** Sheet between rows of vertex ids; closed joins the last column to the first. */
  sheet(rows: number[][], closed: boolean) { for (let j = 0; j + 1 < rows.length; j++) { const n = rows[j].length; for (let i = 0; i < n - (closed ? 0 : 1); i++) { const k = (i + 1) % n, a = rows[j][i], b = rows[j][k], c = rows[j + 1][k], d = rows[j + 1][i]; if ((i + j) & 1) { this.t(a, b, c); this.t(a, c, d); } else { this.t(a, b, d); this.t(b, c, d); } } } return this; }
  /** Cuts along a plane n.p = d and returns the part with n.p > d. */
  clip(n: V3, d: number) {
    const o: number[] = [], made = new Map<string, number>(), h = (i: number) => this.p[i * 3] * n.x + this.p[i * 3 + 1] * n.y + this.p[i * 3 + 2] * n.z - d;
    const mid = (a: number, b: number) => { const k = a < b ? a + '|' + b : b + '|' + a; let r = made.get(k); if (r === undefined) { const f = h(a) / (h(a) - h(b)); r = this.v(this.at(a).lerp(this.at(b), f), this.k[a], [...this.sk[a].map(([j, w]) => [j, w * (1 - f)] as [number, number]), ...this.sk[b].map(([j, w]) => [j, w * f] as [number, number])]); made.set(k, r); } return r; };
    for (let t = 0, e = this.tri.length; t < e; t += 3) {
      const v = [this.tri[t], this.tri[t + 1], this.tri[t + 2]], up = v.map((i) => h(i) >= 0), c = up.filter(Boolean).length; if (c === 3) { o.push(...v); continue; } if (!c) continue;
      const s = c === 1 ? up.indexOf(true) : up.indexOf(false), [a, b, g] = [v[s], v[(s + 1) % 3], v[(s + 2) % 3]], ab = mid(a, b), ag = mid(a, g); if (c === 1) o.push(a, ab, ag); else o.push(ab, b, g, ab, g, ag);
    }
    this.tri = o; return this.compact();
  }
}

/** Median-split BVH for rays. */
export class BVH {
  private ord: Uint32Array; private nodes: { b: Float64Array; a: number; e: number; l: number; r: number }[] = []; private P: ArrayLike<number>; private T: ArrayLike<number>;
  constructor(s: Soup) { this.P = s.p; this.T = s.tri; const n = s.tri.length / 3; this.ord = Uint32Array.from({ length: n }, (_, i) => i); if (n) this.build(0, n); }
  private mid(t: number, k: number) { return this.P[this.T[t * 3] * 3 + k] + this.P[this.T[t * 3 + 1] * 3 + k] + this.P[this.T[t * 3 + 2] * 3 + k]; }
  private build(a: number, e: number): number {
    const b = Float64Array.of(1e9, 1e9, 1e9, -1e9, -1e9, -1e9), c = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let i = a; i < e; i++) { const t = this.ord[i]; for (let q = 0; q < 3; q++) for (let k = 0; k < 3; k++) { const v = this.P[this.T[t * 3 + q] * 3 + k]; b[k] = Math.min(b[k], v); b[k + 3] = Math.max(b[k + 3], v); } for (let k = 0; k < 3; k++) { const v = this.mid(t, k); c[k] = Math.min(c[k], v); c[k + 3] = Math.max(c[k + 3], v); } }
    const id = this.nodes.push({ b, a, e, l: -1, r: -1 }) - 1;
    if (e - a > 6) { let ax = 0; for (let k = 1; k < 3; k++) if (c[k + 3] - c[k] > c[ax + 3] - c[ax]) ax = k; const s = Array.from(this.ord.subarray(a, e)).sort((x, y) => this.mid(x, ax) - this.mid(y, ax)); this.ord.set(s, a); const m = (a + e) >> 1; this.nodes[id].l = this.build(a, m); this.nodes[id].r = this.build(m, e); }
    return id;
  }
  /** Distance to the nearest hit or Infinity. */
  ray(o: V3, d: V3, max = Infinity): number {
    if (!this.nodes.length) return Infinity;
    let best = max; const st = [0], P = this.P, T = this.T, ix = 1 / d.x, iy = 1 / d.y, iz = 1 / d.z;
    while (st.length) {
      const nd = this.nodes[st.pop()!], b = nd.b, x1 = (b[0] - o.x) * ix, x2 = (b[3] - o.x) * ix, y1 = (b[1] - o.y) * iy, y2 = (b[4] - o.y) * iy, z1 = (b[2] - o.z) * iz, z2 = (b[5] - o.z) * iz;
      const lo = Math.max(Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2)), hi = Math.min(Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2)); if (hi < Math.max(0, lo) || lo > best) continue;
      if (nd.l >= 0) { st.push(nd.l, nd.r); continue; }
      for (let i = nd.a; i < nd.e; i++) {
        const t = this.ord[i] * 3, A = T[t] * 3, B = T[t + 1] * 3, C = T[t + 2] * 3, ax = P[B] - P[A], ay = P[B + 1] - P[A + 1], az = P[B + 2] - P[A + 2], bx = P[C] - P[A], by = P[C + 1] - P[A + 1], bz = P[C + 2] - P[A + 2];
        const px = d.y * bz - d.z * by, py = d.z * bx - d.x * bz, pz = d.x * by - d.y * bx, det = ax * px + ay * py + az * pz; if (Math.abs(det) < 1e-13) continue;
        const inv = 1 / det, tx = o.x - P[A], ty = o.y - P[A + 1], tz = o.z - P[A + 2], u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
        const qx = ty * az - tz * ay, qy = tz * ax - tx * az, qz = tx * ay - ty * ax, v = (d.x * qx + d.y * qy + d.z * qz) * inv; if (v < 0 || u + v > 1) continue;
        const r = (bx * qx + by * qy + bz * qz) * inv; if (r > 1e-5 && r < best) best = r;
      }
    }
    return best === max ? Infinity : best;
  }
}
const HEMI = Array.from({ length: 64 }, (_, i) => { const u = (i + 0.5) / 64, a = i * 2.399963, r = Math.sqrt(u); return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]; });
/** 1 = open sky, 0 = buried. */
export function occlusion(b: BVH, p: V3, n: V3, range = 0.26, hard = false): number {
  const t = V(...(Math.abs(n.y) < 0.9 ? [0, 1, 0] : [1, 0, 0]) as [number, number, number]).cross(n).normalize(), s = n.clone().cross(t), o = p.clone().addScaledVector(n, 0.004), d = V(); let q = 0;
  for (const h of HEMI) { d.set(0, 0, 0).addScaledVector(t, h[0]).addScaledVector(s, h[1]).addScaledVector(n, h[2]); const r = b.ray(o, d, range); if (r < range) q += hard ? 1 : 1 - (r / range) * 0.75; }
  return 1 - q / HEMI.length;
}

/** Outline of a body at a height: a convex ring around the axis (0, zc), so cloth spans hollows the way it does. */
export class Fit {
  private rows = new Map<number, Float32Array>();
  readonly N = 72;
  constructor(readonly s: Soup, readonly zc: number, private y0 = 0.05, private y1 = 1.62) {}
  private row(j: number): Float32Array {
    let r = this.rows.get(j); if (r) return r;
    const y = j / 100, pts: [number, number][] = [], { p, tri } = this.s;
    for (let t = 0; t < tri.length; t += 3) for (let e = 0; e < 3; e++) { const a = tri[t + e] * 3, b = tri[t + ((e + 1) % 3)] * 3, u = p[a + 1] - y, v = p[b + 1] - y; if (u > 0 === v > 0) continue; const f = u / (u - v); pts.push([lerp(p[a], p[b], f), lerp(p[a + 2], p[b + 2], f) - this.zc]); }
    r = new Float32Array(this.N);
    // support function, then the envelope back to a radius
    const H = 144, sup = new Float32Array(H).fill(-1); for (let h = 0; h < H; h++) { const a = (h / H) * Math.PI * 2, x = Math.sin(a), z = -Math.cos(a); for (const q of pts) sup[h] = Math.max(sup[h], q[0] * x + q[1] * z); }
    for (let i = 0; i < this.N; i++) { const a = (i / this.N) * Math.PI * 2; let b = 9; for (let h = 0; h < H; h++) { const c = Math.cos(a - (h / H) * Math.PI * 2); if (c > 0.05 && sup[h] > 0) b = Math.min(b, sup[h] / c); } r[i] = pts.length ? b : 0; }
    this.rows.set(j, r); return r;
  }
  /** th = 0 in front, growing toward +X (the wearer's right). */
  r(th: number, y: number): number {
    const a = (((th / (Math.PI * 2)) % 1) + 1) % 1 * this.N, i = a | 0, u = a - i, b = clamp(y, this.y0, this.y1) * 100, j = b | 0, v = b - j, A = this.row(j), B = this.row(j + 1), n = (i + 1) % this.N;
    return lerp(lerp(A[i], A[n], u), lerp(B[i], B[n], u), v);
  }
  pt(th: number, y: number, r: number) { return V(Math.sin(th) * r, y, this.zc - Math.cos(th) * r); }
}

/** Splits vertices where faces meet at more than deg; fills nr. */
export function creased(s: Soup, deg = 46): Soup {
  const cos = Math.cos(rad(deg)), key = new Map<string, number>(), at: number[][] = [], fn: V3[] = [], ar: number[] = [], pid: number[] = [], o = new Soup(), a = V(), b = V(), c = V(), made = new Map<string, number>();
  for (let i = 0; i < s.n; i++) { const k = [0, 1, 2].map((x) => Math.round(s.p[i * 3 + x] * 8000)).join(); let r = key.get(k); if (r === undefined) { r = at.length; key.set(k, r); at.push([]); } pid.push(r); }
  for (let t = 0; t < s.tri.length; t += 3) { s.at(s.tri[t], a); s.at(s.tri[t + 1], b).sub(a); s.at(s.tri[t + 2], c).sub(a); const n = b.clone().cross(c); ar.push(Math.sqrt(n.length())); fn.push(n.normalize()); for (let k = 0; k < 3; k++) at[pid[s.tri[t + k]]].push(t / 3); }
  for (let t = 0; t < s.tri.length; t += 3) for (let k = 0; k < 3; k++) {
    const i = s.tri[t + k], n = V(), f = fn[t / 3]; for (const q of at[pid[i]]) if (fn[q].dot(f) > cos) n.addScaledVector(fn[q], ar[q]); n.normalize();
    const kk = `${i}|${Math.round(n.x * 14)},${Math.round(n.y * 14)},${Math.round(n.z * 14)}`; let r = made.get(kk);
    if (r === undefined) { r = o.n; made.set(kk, r); o.p.push(s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]); o.k.push(s.k[i]); o.sk.push(s.sk[i]); o.nr.push(n.x, n.y, n.z); }
    o.tri.push(r);
  }
  return o;
}

/** Fewer triangles: keeps silhouettes, colour borders and the loops that joints need (bent = the same vertices in a bent pose). */
export function simplify(s: Soup, target: number, bent: Float32Array | null, o: { err?: number; sloppy?: boolean; colour?: number; lock?: (k: number, p: V3) => boolean; /** the head counts this many times its size */ head?: number } = {}): number[] {
  if (s.tri.length / 3 <= target) return s.tri.slice();
  let nr = s.nr; if (!nr.length) { const q = creased(s, 180); const m = new Map<string, number>(); for (let i = 0; i < q.n; i++) m.set(q.p.slice(i * 3, i * 3 + 3).join(), i); nr = []; for (let i = 0; i < s.n; i++) { const j = m.get(s.p.slice(i * 3, i * 3 + 3).join()) ?? 0; nr.push(q.nr[j * 3], q.nr[j * 3 + 1], q.nr[j * 3 + 2]); } }
  const W = 10, at = new Float32Array(s.n * W), cw = o.colour ?? 0.6;
  for (let i = 0; i < s.n; i++) { for (let k = 0; k < 3; k++) { at[i * W + k] = nr[i * 3 + k]; at[i * W + 3 + k] = bent ? bent[i * 3 + k] : 0; } const c = s.k[i] & 15; at[i * W + 6] = (c & 1) * cw; at[i * W + 7] = ((c >> 1) & 1) * cw; at[i * W + 8] = ((c >> 2) & 1) * cw; at[i * W + 9] = ((c >> 3) & 1) * cw; }
  const pos = Float32Array.from(s.p); if (o.head) for (let i = 0; i < s.n; i++) { const y = s.p[i * 3 + 1], g = 1 + (o.head - 1) * smooth(1.48, 1.58, y); pos[i * 3] *= g; pos[i * 3 + 1] = y > 1.53 ? 1.53 + (y - 1.53) * g : y; pos[i * 3 + 2] *= g; }
  const lock = o.lock ? Uint8Array.from(s.k, (k, i) => (o.lock!(k, s.at(i)) ? 1 : 0)) : null;
  let [ix] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(s.tri), pos, 3, at, W, [0.1, 0.1, 0.1, 0.5, 0.5, 0.5, 1, 1, 1, 1], lock, target * 3, o.err ?? 0.06, o.sloppy ? ['Permissive', 'Prune'] : ['Prune']);
  if (o.sloppy && ix.length / 3 > target * 1.4) ix = MeshoptSimplifier.simplifySloppy(Uint32Array.from(s.tri), pos, 3, null, target * 3, 1)[0];
  return Array.from(ix);
}

/** Minimal GLB with meshopt-packed views; read back by three's GLTFLoader. */
export class Glb {
  private bin: Buffer[] = []; private len = 0; private raw = 0; private mats = new Map<string, number>();
  private json = { asset: { version: '2.0', generator: 'dev/people-build.ts' }, extensionsUsed: ['EXT_meshopt_compression'], extensionsRequired: ['EXT_meshopt_compression'], buffers: [{ byteLength: 0 }, { byteLength: 0, extensions: { EXT_meshopt_compression: { fallback: true } } }] as { byteLength: number; extensions?: object }[], bufferViews: [] as object[], accessors: [] as object[], materials: [] as object[], meshes: [] as object[], nodes: [] as object[], scenes: [{ nodes: [] as number[] }], scene: 0 };
  private view(arr: ArrayBufferView, stride: number, mode: 'ATTRIBUTES' | 'TRIANGLES') {
    const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength), count = arr.byteLength / stride, enc = MeshoptEncoder.encodeGltfBuffer(bytes, count, stride, mode);
    while (this.len % 4) { this.bin.push(Buffer.from([0])); this.len++; } const off = this.len; this.bin.push(Buffer.from(enc)); this.len += enc.length; while (this.raw % 4) this.raw++;
    this.json.bufferViews.push({ buffer: 1, byteOffset: this.raw, byteLength: arr.byteLength, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: off, byteLength: enc.length, byteStride: stride, count, mode } } });
    this.raw += arr.byteLength; return this.json.bufferViews.length - 1;
  }
  attr(arr: Int16Array | Uint8Array | Int8Array, norm: boolean) { const ct = arr instanceof Int16Array ? 5122 : arr instanceof Uint8Array ? 5121 : 5120; this.json.accessors.push({ bufferView: this.view(arr, 4 * arr.BYTES_PER_ELEMENT, 'ATTRIBUTES'), componentType: ct, normalized: norm, count: arr.length / 4, type: 'VEC4' }); return this.json.accessors.length - 1; }
  index(arr: Uint16Array) { this.json.accessors.push({ bufferView: this.view(arr, 2, 'TRIANGLES'), componentType: 5123, count: arr.length, type: 'SCALAR' }); return this.json.accessors.length - 1; }
  mat(n: string) { let m = this.mats.get(n); if (m === undefined) { m = this.json.materials.length; this.mats.set(n, m); this.json.materials.push({ name: n }); } return m; }
  mesh(name: string, primitives: object[], extras: object) { this.json.meshes.push({ name, primitives }); this.json.nodes.push({ name, mesh: this.json.meshes.length - 1, extras }); this.json.scenes[0].nodes.push(this.json.nodes.length - 1); }
  save(file: string) {
    while (this.len % 4) { this.bin.push(Buffer.from([0])); this.len++; } this.json.buffers[0].byteLength = this.len; this.json.buffers[1].byteLength = this.raw;
    let js = Buffer.from(JSON.stringify(this.json)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
    const h = Buffer.alloc(20); h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + this.len, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16); const b = Buffer.alloc(8); b.writeUInt32LE(this.len, 0); b.write('BIN\0', 4);
    fs.writeFileSync(file, Buffer.concat([h, js, b, ...this.bin])); return 28 + js.length + this.len;
  }
}
