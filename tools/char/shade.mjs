/** Shading painted into the vertex colours, the .glb writer and the two small textures of the fighters. */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { MeshoptEncoder } from 'meshoptimizer';
import { clamp, hex, lerp, mixc, mulc, occlusion, PAT, smooth, V } from './kit.mjs';

/** Paints occlusion, edge light, seams and dust into the vertex colours. */
export function paint(s, bvh, { dust = 1, range = 0.28, floor = 0.42 } = {}) {
  const n = V(), p = V(), dustC = hex('#8f7350'), key = new Map(), cols = [];
  for (let i = 0; i < s.n; i++) { const k = [0, 1, 2].map((x) => Math.round(s.p[i * 3 + x] * 5000)).join(); if (!key.has(k)) key.set(k, []); key.get(k).push(i); }
  for (const ids of key.values()) { // one occlusion value per position keeps hard edges from flickering
    n.set(0, 0, 0); for (const i of ids) n.add(V().fromArray(s.nr, i * 3)); if (n.lengthSq() < 0.01) n.fromArray(s.nr, ids[0] * 3); n.normalize(); p.fromArray(s.p, ids[0] * 3);
    const ao = occlusion(bvh, p, n, range), r0 = s.c[ids[0] * 3]; let seam = false; for (const i of ids) if (Math.abs(s.c[i * 3] - r0) > 0.01) seam = true;
    for (const i of ids) cols[i] = seam ? ao * 0.92 : ao;
  }
  for (let i = 0; i < s.n; i++) {
    const kind = s.m[i * 4 + 1]; if (kind === PAT.light || kind === PAT.screen) continue; // their colour is a place on the screen
    const y = s.p[i * 3 + 1], ny = s.nr[i * 3 + 1], face = kind === PAT.face, skin = face || kind === PAT.skin;
    let c = [s.c[i * 3], s.c[i * 3 + 1], s.c[i * 3 + 2]];
    const a = smooth(0.12, 0.95, face ? 0.35 + 0.65 * cols[i] : cols[i]); let k = lerp(floor, 1.08, a);
    k *= 1 + 0.1 * ny; // painted top light
    c = skin ? [c[0] * lerp(0.7, 1.04, a), c[1] * lerp(0.56, 1.02, a) * (1 + 0.1 * ny), c[2] * lerp(0.5, 1, a) * (1 + 0.1 * ny)] : mulc(c, k);
    const g = (1 - smooth(0.03, 0.42, y)) * 0.17 * dust; if (!skin || y < 0.3) c = mixc(c, mulc(dustC, 0.8), skin ? g * 0.6 : g);
    s.c[i * 3] = c[0]; s.c[i * 3 + 1] = c[1]; s.c[i * 3 + 2] = c[2];
  }
}
// ------------------------------------------------------------------------------------------------ GLB writer
export class Glb {
  constructor() { this.json = { asset: { version: '2.0', generator: 'kaal build-characters' }, extensionsUsed: ['EXT_meshopt_compression'], extensionsRequired: ['EXT_meshopt_compression'], buffers: [{ byteLength: 0 }, { byteLength: 0, extensions: { EXT_meshopt_compression: { fallback: true } } }], bufferViews: [], accessors: [], materials: [], meshes: [], nodes: [], scenes: [{ nodes: [] }], scene: 0 }; this.bin = []; this.len = 0; this.raw = 0; this.mats = {}; }
  view(arr, stride, mode) {
    const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength), count = arr.byteLength / stride;
    const enc = MeshoptEncoder.encodeGltfBuffer(bytes, count, stride, mode);
    while (this.len % 4) { this.bin.push(Buffer.from([0])); this.len++; }
    const off = this.len; this.bin.push(Buffer.from(enc)); this.len += enc.length; while (this.raw % 4) this.raw++;
    this.json.bufferViews.push({ buffer: 1, byteOffset: this.raw, byteLength: arr.byteLength, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: off, byteLength: enc.length, byteStride: stride, count, mode } } });
    this.raw += arr.byteLength; return this.json.bufferViews.length - 1;
  }
  attr(arr, norm) { const n = 4, ct = { Int16Array: 5122, Uint8Array: 5121, Int8Array: 5120 }[arr.constructor.name]; const bv = this.view(arr, n * arr.BYTES_PER_ELEMENT, 'ATTRIBUTES'); this.json.accessors.push({ bufferView: bv, componentType: ct, normalized: norm, count: arr.length / n, type: 'VEC4' }); return this.json.accessors.length - 1; }
  index(arr) { const bv = this.view(arr, 2, 'TRIANGLES'); this.json.accessors.push({ bufferView: bv, componentType: 5123, count: arr.length, type: 'SCALAR' }); return this.json.accessors.length - 1; }
  mat(n) { if (this.mats[n] === undefined) { this.mats[n] = this.json.materials.length; this.json.materials.push({ name: n }); } return this.mats[n]; }
  mesh(name, primitives, extras) { this.json.meshes.push({ name, primitives, extras }); this.json.nodes.push({ name, mesh: this.json.meshes.length - 1, extras }); this.json.scenes[0].nodes.push(this.json.nodes.length - 1); }
  save(file) {
    while (this.len % 4) { this.bin.push(Buffer.from([0])); this.len++; }
    this.json.buffers[0].byteLength = this.len; this.json.buffers[1].byteLength = this.raw;
    let js = Buffer.from(JSON.stringify(this.json)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
    const h = Buffer.alloc(20); h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + this.len, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16);
    const b = Buffer.alloc(8); b.writeUInt32LE(this.len, 0); b.write('BIN\0', 4);
    fs.writeFileSync(file, Buffer.concat([h, js, b, ...this.bin])); return 28 + js.length + this.len;
  }
}
export const POS_SCALE = 2.048;

/**
 * char-detail.webp, tiling 256 px: R cloth folds and wear, G large patches, B fine weave / grain, A unused.
 * char-digits.webp: ten seven-segment digits, colon, plus and minus, then the Bangla 1 and 2 of the cricket shirt, in a 4 x 4 grid of 64 x 90 px cells, as a distance field.
 */
export async function textures(TEX) {
  const n = 256, buf = Buffer.alloc(n * n * 3); let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const lattice = (f) => { const g = Float32Array.from({ length: f * f }, rnd); return (x, y) => { const u = (x / n) * f, v = (y / n) * f, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), at = (p, q) => g[((q + f) % f) * f + ((p + f) % f)]; return lerp(lerp(at(i, j), at(i + 1, j), s), lerp(at(i, j + 1), at(i + 1, j + 1), s), t); }; };
  const N = [4, 8, 16, 32, 64].map(lattice), M = [5, 11, 23].map(lattice), S1 = lattice(6), S2 = lattice(12);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const wx = x + (S1(x, y) - 0.5) * 46, wy = y + (S2(x, y) - 0.5) * 30, wrap = (v) => ((v % n) + n) % n;
    const fold = N[1](wrap(wx), wrap(wy * 1)) * 0.5 + N[2](wrap(wx), wrap(wy)) * 0.3 + N[3](x, y) * 0.2, ridge = 1 - Math.abs(fold * 2 - 1) * 1.6;
    const camo = M[0](wrap(wx), wrap(wy)) * 0.6 + M[1](wrap(wx), wrap(wy)) * 0.3 + M[2](x, y) * 0.1;
    const weave = 0.5 + 0.28 * Math.sin((x / n) * Math.PI * 2 * 64) * Math.sin((y / n) * Math.PI * 2 * 64) + (N[4](x, y) - 0.5) * 0.35;
    const o = (y * n + x) * 3; buf[o] = clamp(fold * 0.75 + ridge * 0.25) * 255; buf[o + 1] = clamp(camo) * 255; buf[o + 2] = clamp(weave) * 255;
  }
  await sharp(buf, { raw: { width: n, height: n, channels: 3 } }).webp({ quality: 82 }).toFile(path.join(TEX, 'char-detail.webp'));
  // digits as a distance field: 0.5 on the edge, 12 px either way, so they stay sharp at any size and can glow
  const cw = 64, ch = 90, W = cw * 4, H = ch * 4, D = 12, w = 40, h = 66, t = 11, q = 1.1, mid = h / 2;
  const seg = {
    a: [[q, 0], [w - q, 0], [w - t - q, t], [t + q, t]], d: [[q, h], [w - q, h], [w - t - q, h - t], [t + q, h - t]], g: [[t / 2 + q, mid], [t + q, mid - t / 2], [w - t - q, mid - t / 2], [w - t / 2 - q, mid], [w - t - q, mid + t / 2], [t + q, mid + t / 2]],
    f: [[0, q], [t, t + q], [t, mid - t / 2 - q], [t / 2, mid - q], [0, mid - t / 2]], e: [[0, h - q], [t, h - t - q], [t, mid + t / 2 + q], [t / 2, mid + q], [0, mid + t / 2]],
  };
  seg.b = seg.f.map(([x, y]) => [w - x, y]); seg.c = seg.e.map(([x, y]) => [w - x, y]);
  const rect = (x, y, a, b) => [[x - a, y - b], [x + a, y - b], [x + a, y + b], [x - a, y + b]];
  const GLYPH = [...['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'].map((g) => [...g].map((k) => seg[k])), [rect(w / 2, h * 0.29, 6.2, 6.2), rect(w / 2, h * 0.71, 6.2, 6.2)], [rect(w / 2, mid, 16, 5), rect(w / 2, mid, 5, 16)], [rect(w / 2, mid, 16, 5)]];
  const inside = (P, x, y) => { let best = Infinity, into = false; for (let i = 0, k = P.length - 1; i < P.length; k = i++) { const [ax, ay] = P[k], [bx, by] = P[i], dx = bx - ax, dy = by - ay, f = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); best = Math.min(best, Math.hypot(x - ax - dx * f, y - ay - dy * f)); if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) into = !into; } return into ? best : -best; };
  // the two Bangla figures: outlines of Hind Siliguri Bold (SIL Open Font License), 40 x 66 like the others
  GLYPH[13] = [[[8.5,2],[19.6,2.2],[19,4.5],[19,6.7],[20.3,10.2],[23.7,14.7],[33.4,25],[35.6,28.3],[37.8,33.2],[38.8,37.1],[39,40.5],[38.6,44.4],[37.5,48.3],[36,50.9],[33.7,53.7],[30.8,55.8],[27.8,57.2],[21.2,58.5],[16.9,58.5],[11.4,57.6],[7.9,56],[6,54.7],[3.7,52.4],[1.9,49],[1.2,46.3],[1,43.1],[1.4,39.9],[2.2,37.3],[3.7,34.8],[5.5,33.1],[7.4,31.8],[11.1,30.2],[17,29.5],[17,38.7],[14.1,39.3],[13,40.5],[12.4,42.1],[12.4,44.8],[12.8,46],[14,47.3],[17.7,48.7],[20.5,48.7],[22.5,48.2],[25.7,46],[26.7,44.4],[27.4,42.1],[27.5,39.3],[27,36.3],[24.4,30.8],[22.1,27.7],[13.2,19.1],[9.3,13.5],[8.2,10.8],[7.7,8.1],[7.9,4.6]]]; GLYPH[14] = [[[8.5,2],[19,2],[18.3,4.4],[18.3,6.3],[19.2,8.3],[22.1,11.2],[30.5,17.3],[33.4,20.6],[35.2,23.8],[36.2,27.1],[36.3,31.4],[35.8,33.9],[34.6,36.6],[32.5,39.3],[29.6,41.5],[27.3,42.5],[23.1,43.5],[29.5,46.9],[36.4,51.5],[36.4,64],[3.6,41.9],[3.6,29.2],[7.4,32],[10.7,33.8],[14.5,35],[17.6,35.3],[20.3,35.2],[22.4,34.4],[24.2,32.6],[25,30.3],[25,27.6],[23.4,24.5],[20.3,21.8],[12.5,16.6],[9,12.5],[8,10],[7.5,7.4],[7.6,4.6]]];
  const dig = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const cell = Math.floor(y / ch) * 4 + Math.floor(x / cw), g = GLYPH[cell], px = (x % cw) + 0.5 - 12, py = (y % ch) + 0.5 - 12; let v = -Infinity; if (g) for (const P of g) v = Math.max(v, inside(P, px, py)); dig.fill(Math.round(clamp(0.5 + v / (2 * D)) * 255), (y * W + x) * 3, (y * W + x) * 3 + 3); }
  await sharp(dig, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 96, smartSubsample: true }).toFile(path.join(TEX, 'char-digits.webp'));
}

