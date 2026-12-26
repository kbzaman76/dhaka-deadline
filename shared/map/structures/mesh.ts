/**
 * Turns Parts and prop placements into merged vertex data. Pure (no three.js), so the page, its worker and the offline
 * light bake build the same geometry in the same order. Two stages:
 *   buildBase: the whole map once: walls, floors, roofs (light from an atlas, a run of rows per 64 m tile), the plain version of every prop, all signs.
 *   buildNear: one tile's full props, stairs, rafters and small parts, made when the camera comes close (light per face, traced on the spot).
 */
import type { Mat, Part } from '../types';
import { VEIL, type PropPlacement } from './kit';
import { cityPiece } from '../dhaka/pieces';
import type { LightField } from './light';
import { PIECES } from './pieces';
import { FINE4 } from './pieces4';
import { signKey } from './sign-key';

// ------------------------------------------------------------------ surface looks
/** Layers of the texture array, in order. */
export const LAYERS = [
  'plain', 'brick', 'plaster', 'plasterWorn', 'concrete', 'tin', 'tinRust', 'plank', 'grain', 'bamboo', 'metal', 'rust',
  'hull', 'container', 'thatch', 'tile', 'herring', 'burlap', 'cloth', 'glass', 'shutter', 'louver', 'door', 'brickStack', 'chain', 'net',
] as const;
export type Layer = (typeof LAYERS)[number];
/** Metres covered by one repeat. 0 = stretch over the face. */
export const SCALE: Record<Layer, number> = {
  plain: 4, brick: 2, plaster: 4.5, plasterWorn: 4.5, concrete: 4, tin: 2.4, tinRust: 2.6, plank: 1.6, grain: 1.2, bamboo: 1.2, metal: 3, rust: 3,
  hull: 6, container: 2.2, thatch: 2, tile: 1.6, herring: 1.6, burlap: 1, cloth: 1.2, glass: 3, shutter: 1, louver: 0, door: 0, brickStack: 1.6, chain: 0.8, net: 1,
};
interface Surf { l: Layer; c: number; r: number; m?: number }
/** Colour (sRGB), roughness and metalness per material. */
export const SURF: Record<Mat, Surf> = {
  brick: { l: 'brick', c: 0xffffff, r: 0.92 }, brickDark: { l: 'brick', c: 0xb9a69c, r: 0.94 },
  plasterCream: { l: 'plaster', c: 0xe3cc9a, r: 0.92 }, plasterBlue: { l: 'plaster', c: 0x8db3bb, r: 0.92 }, plasterPink: { l: 'plaster', c: 0xd99f88, r: 0.92 },
  plasterGreen: { l: 'plaster', c: 0x9db78c, r: 0.92 }, plasterWhite: { l: 'plaster', c: 0xe9e2d2, r: 0.9 },
  concrete: { l: 'concrete', c: 0xb5ae9f, r: 0.95 }, concreteDark: { l: 'concrete', c: 0x8b857a, r: 0.95 },
  tinRust: { l: 'tinRust', c: 0xffffff, r: 0.72, m: 0.15 }, tinBlue: { l: 'tin', c: 0x4f86a6, r: 0.5, m: 0.2 }, tinGrey: { l: 'tin', c: 0xb4bab8, r: 0.45, m: 0.35 }, tinGreen: { l: 'tin', c: 0x4d8166, r: 0.5, m: 0.2 },
  wood: { l: 'plank', c: 0xb98a58, r: 0.88 }, woodDark: { l: 'plank', c: 0x7a5537, r: 0.88 }, bamboo: { l: 'bamboo', c: 0xd0b076, r: 0.85 },
  metal: { l: 'metal', c: 0x8e979b, r: 0.5, m: 0.45 }, metalRust: { l: 'rust', c: 0xffffff, r: 0.85, m: 0.1 },
  hullRust: { l: 'rust', c: 0xffe9dc, r: 0.85, m: 0.1 }, hullRed: { l: 'hull', c: 0x96402f, r: 0.75, m: 0.1 }, hullBlack: { l: 'hull', c: 0x3a4247, r: 0.6, m: 0.15 },
  paintYellow: { l: 'metal', c: 0xdba436, r: 0.55, m: 0.1 }, paintRed: { l: 'metal', c: 0xb6452f, r: 0.55, m: 0.1 }, paintBlue: { l: 'metal', c: 0x34719a, r: 0.55, m: 0.1 }, paintGreen: { l: 'metal', c: 0x437f5c, r: 0.55, m: 0.1 },
  clothRed: { l: 'cloth', c: 0xbd4632, r: 0.95 }, clothBlue: { l: 'cloth', c: 0x3372a4, r: 0.95 }, clothYellow: { l: 'cloth', c: 0xe0aa42, r: 0.95 }, clothGreen: { l: 'cloth', c: 0x479062, r: 0.95 },
  thatch: { l: 'thatch', c: 0xd1b173, r: 0.98 }, asphalt: { l: 'concrete', c: 0x5e5b56, r: 0.95 }, glass: { l: 'glass', c: 0xffffff, r: 0.18 },
  tile: { l: 'tile', c: 0xb9684d, r: 0.7 }, sandbag: { l: 'burlap', c: 0xbcab83, r: 0.98 }, signage: { l: 'plain', c: 0xffffff, r: 0.7 },
};
/** Style tags carried in Part.text that swap the texture layer. */
const TAG_LAYER: Record<string, Layer> = { '#earth': 'concrete', '#herring': 'herring', '#pavers': 'tile', '#grain': 'grain', '#plank': 'plank', '#stack': 'brickStack', '#shutter': 'shutter', '#hull': 'hull', '#rust': 'rust', '#plain': 'plain', '#tin': 'tin', '#worn': 'plasterWorn' };

// ------------------------------------------------------------------ buffers
class F32 { a = new Float32Array(48); n = 0; need(k: number) { if (this.n + k > this.a.length) { const b = new Float32Array(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } } }
class U8 { a = new Uint8Array(64); n = 0; need(k: number) { if (this.n + k > this.a.length) { const b = new Uint8Array(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } } }
class U32 { a = new Uint32Array(48); n = 0; need(k: number) { if (this.n + k > this.a.length) { const b = new Uint32Array(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } } }

export interface Chunk {
  key: string;
  i: number;
  /** main: walls and roofs, always drawn. near + detail: full props, swapped for their plain version at a distance: far (small ones, given up further out) or big. fine: close up only. cut: nets and fences. sign: painted boards. */
  /** main: always. mid: only within the far range (wall ends, whatever a hull stands in for). dist: only beyond it. */
  kind: 'main' | 'mid' | 'dist' | 'near' | 'detail' | 'fine' | 'far' | 'big' | 'cut' | 'sign';
  cell: string;
  pos: F32; uv: F32;
  nor: Int8Array; // x, y, z, unused
  lm: Uint32Array; // light: sky, sun, lamp bytes, or (dat.w < 255) two 16-bit atlas coordinates; while building face rectangle * 4 + corner
  col: U8; // rgb + roughness
  dat: U8; // layer, emissive, metal, where the light is: 255 in the vertex, 128 one atlas texel for the face, 0 atlas
  idx: U32;
  nv: number; cap: number; // vertices in use, vertices there is room for
  min: [number, number, number]; max: [number, number, number];
}
const newChunk = (key: string, cell: string, i: number, kind: Chunk['kind']): Chunk => ({ key, cell, i, kind, pos: new F32(), nor: new Int8Array(0), uv: new F32(), lm: new Uint32Array(0), col: new U8(), dat: new U8(), idx: new U32(), nv: 0, cap: 0, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] });
/** Make room in every buffer of a chunk at once, so the hot path checks one number per face. */
function room(c: Chunk, v: number, i: number) {
  if (c.nv + v > c.cap) {
    c.cap = Math.max(c.cap * 2, c.nv + v, 128);
    const nor = new Int8Array(c.cap * 4), lm = new Uint32Array(c.cap); nor.set(c.nor.subarray(0, c.nv * 4)); lm.set(c.lm.subarray(0, c.nv)); c.nor = nor; c.lm = lm;
    for (const [b, k] of [[c.pos, 3], [c.uv, 2]] as const) { const a = new Float32Array(c.cap * k); a.set(b.a.subarray(0, b.n)); b.a = a; }
    for (const b of [c.col, c.dat]) { const a = new Uint8Array(c.cap * 4); a.set(b.a.subarray(0, b.n)); b.a = a; }
  }
  if (c.idx.n + i > c.idx.a.length) { const a = new Uint32Array(Math.max(c.idx.n + i, Math.ceil(c.cap * 1.5))); a.set(c.idx.a.subarray(0, c.idx.n)); c.idx.a = a; }
}
/** Light of one tile: rows y..y+rows of the atlas, its faces, and a fingerprint of the parts it was packed for. */
export interface TileLight { key: string; y: number; rows: number; hash: number; /** x, y (from the tile's first row), w, h per face */ ri: Uint32Array; /** corners and normal per face, on request */ geom?: Float32Array }
export interface MeshOut { chunks: Chunk[]; lmW: number; lmH: number; tiles: TileLight[]; signs: SignDef[] }
/** One painted board: text, width / height, and the tallest it is used at (metres). */
export interface SignDef { t: string; ar: number; h: number }
export interface PropGeo { pos: ArrayLike<number>; nor: ArrayLike<number>; col: ArrayLike<number>; idx: ArrayLike<number> }
export type V = [number, number, number];

/** Light of a face when there is no light field: open sky, full sun. */
export const PLAIN_LIGHT = 225 | (255 << 8);
/** Light of a distant prop face by its slant alone, until the worker has traced it. */
const guess = (ny: number) => (ny > 0.5 ? 228 : ny < -0.5 ? 120 : 185) | ((ny < -0.5 ? 0 : 255) << 8);
const LM = 0.55; // metres per light texel
export const LM_W = 1024;

export class Mesher {
  chunks = new Map<string, Chunk>();
  cur!: Chunk;
  signs: SignDef[] = [];
  private signIx = new Map<string, number>();
  /** Boards with the same text and about the same shape share one painting. */
  private signId(t: string, ar: number, h: number) {
    const k = signKey(t, ar); let i = this.signIx.get(k);
    if (i === undefined) { i = this.signs.push({ t, ar, h }) - 1; this.signIx.set(k, i); if (i > 65535) throw new Error('structures: more than 65,536 different signs'); }
    if (h > this.signs[i].h) this.signs[i].h = h;
    return i;
  }
  /** Colour bytes of a sign face are free: they carry its index. */
  private signFace(i: number) { this.r = i & 255; this.g = i >> 8; this.b = 0; this.ro = 180; this.layer = 0; }
  // current surface
  layer = 0; r = 255; g = 255; b = 255; ro = 230; me = 0; em = 0; sc = 4; sname: Layer = 'plain';
  // current frame: columns x,y,z,t
  m = new Float64Array(12);
  // light rectangles
  private rq = new U32(); // w, h
  private rg = new F32(); // on request: 4 corners + normal
  private tiles: { key: string; r0: number; hash: number }[] = [];
  private flat = -1; // shared light in use
  /** Light goes into the vertices, not the atlas. */
  loose = false;
  private order: Chunk[] = [];
  private base = ''; private area = '';
  /** Props are built twice: in full, then again with far on, where every primitive drops what would be thinner than a pixel at a distance. */
  far = false; prop = false; whole = false; private skip = false; private force = false; private slabs = new Map<string, number[][]>();
  constructor(readonly stage: 'base' | 'near', readonly glb: Map<string, PropGeo> | null, readonly field: LightField | null, readonly geom = false, readonly quick = false) { this.frame(0, 0, 0, 0); }

  // ---- state
  target(x: number, z: number, kind: Chunk['kind'], y = 0) {
    this.base = Math.floor(x / CELL) + ',' + Math.floor(z / CELL); if (kind === 'fine') this.base += ',' + Math.floor((y + 0.4) / 3.2); /* furniture is judged storey by storey */ this.area = tileKey(x, z); this.midC = null;
    this.kind(kind);
  }
  kind(kind: Chunk['kind']) {
    if (this.stage === 'base') this.skip = this.far ? kind === 'cut' || kind === 'fine' : kind !== 'main' && kind !== 'sign';
    else this.skip = kind === 'sign' || (kind === 'main' && !this.prop);
    if (this.skip) return;
    if (this.far && kind !== 'sign') { this.cur = this.scratch; return; } else if (this.prop && kind === 'main') kind = 'near';
    this.cur = this.chunk(kind);
  }
  /** The current part has a stand-in at a distance. */
  veiled = false; private midC: Chunk | null = null;
  private scratch: Chunk = newChunk('scratch', '', -1, 'far'); private crumbs: Chunk = newChunk('crumbs', '', -1, 'far');
  private chunk(kind: Chunk['kind']) {
    const id = kind === 'cut' ? this.area + ':cut' : kind === 'sign' ? 'all:sign' : this.base + ':' + kind;
    let c = this.chunks.get(id);
    if (!c) { c = newChunk(id, this.base, this.order.length, kind); this.chunks.set(id, c); this.order.push(c); }
    return c;
  }
  /** The plain version of a prop is gathered apart, then filed by its size: small ones are given up at a distance. */
  fileFar(as?: 'dist') {
    const s = this.scratch, d = [0, 1, 2].map((k) => Math.max(s.max[k], this.crumbs.max[k]) - Math.min(s.min[k], this.crumbs.min[k])), big = Math.max(d[0], d[2]) > 5 || d[1] > 3.2;
    this.file(s, as ?? (big ? 'big' : 'far')); this.file(this.crumbs, as ?? 'far');
  }
  private file(s: Chunk, kind: Chunk['kind']) {
    const n = s.nv; if (!n) return;
    const c = this.chunk(kind), v0 = c.nv; room(c, n, s.idx.n);
    c.pos.a.set(s.pos.a.subarray(0, n * 3), v0 * 3); c.uv.a.set(s.uv.a.subarray(0, n * 2), v0 * 2); c.nor.set(s.nor.subarray(0, n * 4), v0 * 4); c.lm.set(s.lm.subarray(0, n), v0); c.col.a.set(s.col.a.subarray(0, n * 4), v0 * 4); c.dat.a.set(s.dat.a.subarray(0, n * 4), v0 * 4);
    for (let i = 0; i < s.idx.n; i++) c.idx.a[c.idx.n + i] = s.idx.a[i] + v0;
    c.pos.n += n * 3; c.uv.n += n * 2; c.col.n += n * 4; c.dat.n += n * 4; c.idx.n += s.idx.n; c.nv += n;
    for (let k = 0; k < 3; k++) { c.min[k] = Math.min(c.min[k], s.min[k]); c.max[k] = Math.max(c.max[k], s.max[k]); s.min[k] = 1e9; s.max[k] = -1e9; }
    s.nv = s.pos.n = s.uv.n = s.col.n = s.dat.n = s.idx.n = 0;
  }
  /** Start of a tile's run of atlas faces. */
  tile(key: string, hash: number) { this.tiles.push({ key, r0: this.rq.n / 2, hash }); }
  frame(x: number, y: number, z: number, rot: number, s = 1) {
    const c = Math.cos(rot) * s, q = Math.sin(rot) * s, m = this.m;
    m[0] = c; m[1] = 0; m[2] = -q; m[3] = 0; m[4] = s; m[5] = 0; m[6] = q; m[7] = 0; m[8] = c; m[9] = x; m[10] = y; m[11] = z;
  }
  /** Run fn in a child frame: translate then rotate Y, X, Z. */
  sub(x: number, y: number, z: number, ry: number, rx: number, rz: number, fn: () => void) {
    const o = this.m, k = o.slice();
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
    // R = Ry * Rx * Rz, columns
    const R = [cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz, -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz, sy * cx, -sx, cy * cx];
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = k[r] * R[c * 3] + k[3 + r] * R[c * 3 + 1] + k[6 + r] * R[c * 3 + 2];
    for (let r = 0; r < 3; r++) o[9 + r] = k[r] * x + k[3 + r] * y + k[6 + r] * z + k[9 + r];
    fn();
    o.set(k);
  }
  mat(m: Mat, tint = 1, layer?: Layer) {
    const s = SURF[m];
    this.sname = layer ?? s.l; this.layer = LAYERS.indexOf(this.sname); this.sc = SCALE[this.sname];
    // some materials keep their colour in their own texture: give them a paint colour when another texture is asked for
    this.rgb(s.c === 0xffffff && layer && layer !== s.l && layer !== 'plasterWorn' && layer !== 'herring' ? (m.startsWith('brick') ? 0xb4694d : 0x8a5238) : s.c, tint); this.ro = (s.r * 255) | 0; this.me = ((s.m ?? 0) * 255) | 0; this.em = 0;
    if (this.sname === 'louver' || this.sname === 'door') { this.ro = 215; this.me = 0; } // old oil paint, long gone dull
    return this;
  }
  /** Flat colour surface. */
  paint(hex: number, rough = 0.85, layer: Layer = 'plain', metal = 0, emis = 0) {
    this.sname = layer; this.layer = LAYERS.indexOf(layer); this.sc = SCALE[layer];
    this.rgb(hex, 1); this.ro = (rough * 255) | 0; this.me = (metal * 255) | 0; this.em = (emis * 255) | 0;
    return this;
  }
  rgb(hex: number, t = 1) { const q = (v: number) => Math.min(255, Math.max(0, v * t)) | 0; this.r = q((hex >> 16) & 255); this.g = q((hex >> 8) & 255); this.b = q(hex & 255); }
  /** All following quads share one light sample taken at this local point; null returns to per-face light. */
  lit(p: V | null) {
    if (!p) { this.flat = -1; return; }
    const q = this.pt(p[0], p[1], p[2]);
    this.flat = this.far && this.quick ? guess(1) : this.field ? this.field.probe(q[0], q[1], q[2], 0, 0, 0, 0.25, 12) : PLAIN_LIGHT;
  }
  pt(x: number, y: number, z: number): V { const m = this.m; return [m[0] * x + m[3] * y + m[6] * z + m[9], m[1] * x + m[4] * y + m[7] * z + m[10], m[2] * x + m[5] * y + m[8] * z + m[11]]; }
  dir(x: number, y: number, z: number): V { const m = this.m, a = m[0] * x + m[3] * y + m[6] * z, b = m[1] * x + m[4] * y + m[7] * z, c = m[2] * x + m[5] * y + m[8] * z, l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; }

  private rect(w: number, h: number, a: V, b: V, c: V, d: V, n: V) {
    const q = this.rq; q.need(2);
    q.a[q.n++] = w; q.a[q.n++] = h;
    if (this.geom) { const g = this.rg; g.need(15); for (const p of [a, b, c, d, n]) { g.a[g.n++] = p[0]; g.a[g.n++] = p[1]; g.a[g.n++] = p[2]; } }
    return q.n / 2 - 1;
  }

  // ---- emitters (world space corners, counter-clockwise from outside)
  /** a->b runs along u, a->d along v. Normals default to flat. */
  wquad(a: V, b: V, c: V, d: V, uv: number[], n?: V[]) {
    if (this.skip) return;
    let k = this.cur;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) { const ex = c[0] - a[0], ey = c[1] - a[1], ez = c[2] - a[2], fx = d[0] - b[0], fy = d[1] - b[1], fz = d[2] - b[2]; nx = ey * fz - ez * fy; ny = ez * fx - ex * fz; nz = ex * fy - ey * fx; l = Math.hypot(nx, ny, nz); if (l < 1e-9) return; } // a side of no length: the diagonals still span the face
    nx /= l; ny /= l; nz /= l;
    let li = this.flat, one = 255;
    if (this.far && !this.force) { const lu = Math.max(Math.hypot(ux, uy, uz), Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2])), lv = Math.max(Math.hypot(vx, vy, vz), Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2])); if (Math.min(lu, lv) < 0.1) return; if (!n && k === this.scratch && Math.max(lu, lv) < 1.1) k = this.crumbs; }
    let soft = false;
    if (this.loose) { if (li < 0 && this.field && !(this.far && this.quick) && (ux * ux + uy * uy + uz * uz > 1.7 || vx * vx + vy * vy + vz * vz > 1.7)) { soft = true; const e = this.edge, f = this.field; for (let i = 0; i < 4; i++) { const p = i === 0 ? a : i === 1 ? b : i === 2 ? c : d, q = n?.[i]; e[i] = f.probe(p[0] * 0.9 + (a[0] + c[0]) * 0.05, p[1] * 0.9 + (a[1] + c[1]) * 0.05, p[2] * 0.9 + (a[2] + c[2]) * 0.05, q ? q[0] : nx, q ? q[1] : ny, q ? q[2] : nz, this.far ? 2 : 0.6, 7); } li = 0; }
      else if (li < 0) li = this.far && this.quick ? guess(ny) : this.field ? this.field.probe((a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4, (a[2] + b[2] + c[2] + d[2]) / 4, nx, ny, nz, this.far ? 2 : 0.6, 7) : PLAIN_LIGHT; }
    else {
      if (this.field && this.covered(a, b, c, d, nx, ny, nz)) return;
      const lu = Math.max(Math.hypot(ux, uy, uz), Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2])), lv = Math.max(Math.hypot(vx, vy, vz), Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]));
      const w = lu < 0.35 ? 1 : Math.min(200, Math.round(lu / LM) + 1), h = lv < 0.35 ? 1 : Math.min(120, Math.round(lv / LM) + 1);
      one = w > 1 && h > 1 ? 0 : 128;
      if (this.veiled || Math.max(lu, lv) < 0.6 || (Math.min(lu, lv) < 0.3 && Math.abs(lu > lv ? uy : vy) > 0.8 * Math.max(lu, lv))) k = this.midC ??= this.chunk('mid');
      li = this.rect(w, h, a, b, c, d, [nx, ny, nz]);
    }
    if (k.nv + 4 > k.cap || k.idx.n + 6 > k.idx.a.length) room(k, 4, 6);
    const v0 = k.nv, P = k.pos, N = k.nor, U = k.uv, C = k.col, D = k.dat, I = k.idx;
    for (let i = 0; i < 4; i++) {
      const p = i === 0 ? a : i === 1 ? b : i === 2 ? c : d, q = n?.[i];
      P.a[P.n++] = p[0]; P.a[P.n++] = p[1]; P.a[P.n++] = p[2];
      const o = (v0 + i) * 4; N[o] = (q ? q[0] : nx) * 127; N[o + 1] = (q ? q[1] : ny) * 127; N[o + 2] = (q ? q[2] : nz) * 127;
      U.a[U.n++] = uv[i * 2]; U.a[U.n++] = uv[i * 2 + 1];
      k.lm[v0 + i] = soft ? this.edge[i] : one === 255 ? li : li * 4 + i; // atlas faces are resolved after packing
      C.a[C.n++] = this.r; C.a[C.n++] = this.g; C.a[C.n++] = this.b; C.a[C.n++] = this.ro;
      D.a[D.n++] = this.layer; D.a[D.n++] = this.em; D.a[D.n++] = this.me; D.a[D.n++] = one;
      for (let q2 = 0; q2 < 3; q2++) { if (p[q2] < k.min[q2]) k.min[q2] = p[q2]; if (p[q2] > k.max[q2]) k.max[q2] = p[q2]; }
    }
    I.a[I.n++] = v0; I.a[I.n++] = v0 + 1; I.a[I.n++] = v0 + 2; I.a[I.n++] = v0; I.a[I.n++] = v0 + 2; I.a[I.n++] = v0 + 3;
    k.nv += 4;
  }
  private edge = [0, 0, 0, 0];
  private near8 = new Float64Array(15);
  /** Faces nobody can see: pressed against or inside another solid, or lying on the ground. */
  private covered(a: V, b: V, c: V, d: V, nx: number, ny: number, nz: number) {
    const e = 0.012, p = this.near8, f = this.field!; let i = 0;
    const cx = (a[0] + b[0] + c[0] + d[0]) / 4, cy = (a[1] + b[1] + c[1] + d[1]) / 4, cz = (a[2] + b[2] + c[2] + d[2]) / 4;
    if (ny < 0.5 && Math.max(a[1], b[1], c[1], d[1]) < f.height(cx, cz) + (ny < -0.5 ? 0.2 : 0.03)) return true;
    // corners drawn in by half a centimetre, so solids that end flush with the face still count
    for (const q of [null, a, b, c, d]) { const x = q ? q[0] + Math.sign(cx - q[0]) * 0.005 : cx, y = q ? q[1] + Math.sign(cy - q[1]) * 0.005 : cy, z = q ? q[2] + Math.sign(cz - q[2]) * 0.005 : cz; p[i++] = x + nx * e; p[i++] = y + ny * e; p[i++] = z + nz * e; }
    return f.buried(p, 5);
  }
  /** Local-space quad. uv in metres along the edges unless the surface stretches. swap turns the grain. */
  quad(a: V, b: V, c: V, d: V, o?: { uv?: number[]; swap?: boolean; n?: V[]; both?: boolean }) {
    const A = this.pt(...a), B = this.pt(...b), C = this.pt(...c), D = this.pt(...d);
    let uv = o?.uv;
    if (!uv) {
      if (this.sc === 0) uv = [0, 0, 1, 0, 1, 1, 0, 1];
      else {
        const lu = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]) / this.sc, lv = Math.hypot(D[0] - A[0], D[1] - A[1], D[2] - A[2]) / this.sc;
        const o1 = (A[0] * 0.37 + A[2] * 0.61) % 1, o2 = (A[1] * 0.53 + A[0] * 0.19) % 1;
        uv = o?.swap ? [o1, o2, o1, o2 + lu, o1 + lv, o2 + lu, o1 + lv, o2] : [o1, o2, o1 + lu, o2, o1 + lu, o2 + lv, o1, o2 + lv];
      }
    }
    const n = o?.n?.map((q) => this.dir(...q));
    this.wquad(A, B, C, D, uv, n);
    if (o?.both) this.wquad(B, A, D, C, [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]], n && [n[1], n[0], n[3], n[2]].map((q) => [-q[0], -q[1], -q[2]] as V));
  }
  tri(a: V, b: V, c: V, both = false) { this.quad(a, b, c, c, { uv: this.triUV(a, b, c), both }); }
  private triUV(a: V, b: V, c: V) {
    const s = this.sc || 1, lu = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, e: V = [(b[0] - a[0]) / lu, (b[1] - a[1]) / lu, (b[2] - a[2]) / lu];
    const w: V = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], t = w[0] * e[0] + w[1] * e[1] + w[2] * e[2], h = Math.sqrt(Math.max(0, w[0] ** 2 + w[1] ** 2 + w[2] ** 2 - t * t));
    return [0, 0, lu / s, 0, t / s, h / s, t / s, h / s];
  }
  /** Local box, bottom-centre anchored. skip: any of 'x','X','y','Y','z','Z' (lower = negative side). */
  box(cx: number, y0: number, cz: number, sx: number, sy: number, sz: number, skip = '') {
    if (this.far) { if (Math.max(Math.min(sx, sy), Math.min(Math.max(sx, sy), sz)) < 0.1) return; if (sx * sz < 2) skip += 'y'; }
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y1 = y0 + sy, z0 = cz - sz / 2, z1 = cz + sz / 2;
    const g = this.sname === 'plank' || this.sname === 'grain';
    const f = (a: V, b: V, c: V, d: V, lu: number, lv: number) => this.quad(a, b, c, d, { swap: g && lu > lv });
    if (!skip.includes('Z')) f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], sx, sy);
    if (!skip.includes('z')) f([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], sx, sy);
    if (!skip.includes('X')) f([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], sz, sy);
    if (!skip.includes('x')) f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], sz, sy);
    if (!skip.includes('Y')) f([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], sx, sz);
    if (!skip.includes('y')) f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], sx, sz);
  }
  /** Tapered upright tube or cylinder. r0 bottom, r1 top. caps: 1 top, 2 bottom, 3 both. */
  cyl(cx: number, y0: number, cz: number, r0: number, r1: number, h: number, n: number, caps = 1, smooth = true, inside = false) {
    if (this.far) { const r = Math.max(r0, r1); if (r < 0.04) return; n = Math.min(n, r < 0.2 ? 4 : r < 0.7 ? 6 : r < 1.6 ? 9 : 14); if (h > r) caps &= 1; this.force = true; }
    const sl = (r0 - r1) / h, su = Math.max(1, Math.round((Math.PI * 2 * Math.max(r0, r1)) / (this.sc || 1)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      const A: V = [cx + sb * r0, y0, cz + cb * r0], B: V = [cx + sa * r0, y0, cz + ca * r0], C: V = [cx + sa * r1, y0 + h, cz + ca * r1], D: V = [cx + sb * r1, y0 + h, cz + cb * r1];
      const nA: V = [sb, sl, cb], nB: V = [sa, sl, ca], v = h / (this.sc || 1), u0 = (i / n) * su, u1 = ((i + 1) / n) * su;
      if (inside) this.quad(A, B, C, D, { uv: [u1, 0, u0, 0, u0, v, u1, v], n: smooth ? [neg(nA), neg(nB), neg(nB), neg(nA)] : undefined });
      else this.quad(B, A, D, C, { uv: [u0, 0, u1, 0, u1, v, u0, v], n: smooth ? [nB, nA, nA, nB] : undefined });
      const s = this.sc || 1;
      if (caps & 1 && r1 > 0.001) { const t: V = [cx, y0 + h, cz]; this.quad(C, D, t, t, { uv: [C[0] / s, C[2] / s, D[0] / s, D[2] / s, cx / s, cz / s, cx / s, cz / s] }); }
      if (caps & 2) { const t: V = [cx, y0, cz]; this.quad(A, B, t, t, { uv: [A[0] / s, A[2] / s, B[0] / s, B[2] / s, cx / s, cz / s, cx / s, cz / s] }); }
    }
    this.force = false;
  }
  /** Surface of revolution from [radius, y] pairs, bottom to top. */
  lathe(cx: number, y0: number, cz: number, prof: [number, number][], n: number, smooth = false, a0 = 0) {
    const s = this.sc || 1;
    let run = 0;
    if (this.far) {
      const r = Math.max(...prof.map((q) => q[0])); if (r < 0.04) return;
      n = Math.min(n, r < 0.2 ? 4 : r < 0.7 ? 6 : r < 1.6 ? 8 : 14); prof = simplify(prof, Math.max(0.03, r * 0.07)); this.force = true;
    }
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, h0] = prof[j], [r1, h1] = prof[j + 1], dl = Math.hypot(r1 - r0, h1 - h0), nr = (h1 - h0) / (dl || 1), ny = (r0 - r1) / (dl || 1);
      const su = Math.max(1, Math.round((Math.PI * 2 * Math.max(r0, r1)) / s));
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * Math.PI * 2, b = a0 + ((i + 1) / n) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
        const A: V = [cx + sa * r0, y0 + h0, cz + ca * r0], B: V = [cx + sb * r0, y0 + h0, cz + cb * r0], C: V = [cx + sb * r1, y0 + h1, cz + cb * r1], D: V = [cx + sa * r1, y0 + h1, cz + ca * r1];
        const u0 = (i / n) * su, u1 = ((i + 1) / n) * su, N = smooth ? ([[sa * nr, ny, ca * nr], [sb * nr, ny, cb * nr], [sb * nr, ny, cb * nr], [sa * nr, ny, ca * nr]] as V[]) : undefined;
        if (r0 < 2e-3) this.quad(A, C, D, D, { uv: [u0, run / s, u1, (run + dl) / s, u0, (run + dl) / s, u0, (run + dl) / s], n: N && [N[0], N[2], N[3], N[3]] });
        else if (r1 < 2e-3) this.quad(A, B, C, C, { uv: [u0, run / s, u1, run / s, u0, (run + dl) / s, u0, (run + dl) / s], n: N });
        else this.quad(A, B, C, D, { uv: [u0, run / s, u1, run / s, u1, (run + dl) / s, u0, (run + dl) / s], n: N });
      }
      run += dl;
    }
    this.force = false;
  }
  /** Round or square bar between two local points. */
  bar(a: V, b: V, r: number, n = 4) {
    const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; if (this.far) { if (r < 0.025) return; n = 3; this.force = true; } d[0] /= l; d[1] /= l; d[2] /= l;
    const up: V = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    let e: V = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]];
    const el = Math.hypot(...e); e = [e[0] / el, e[1] / el, e[2] / el];
    const f: V = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]];
    const o = n === 4 ? Math.PI / 4 : 0, R = n === 4 ? r * 1.414 : r, v = l / (this.sc || 1);
    for (let i = 0; i < n; i++) {
      const p = o + (i / n) * Math.PI * 2, q = o + ((i + 1) / n) * Math.PI * 2, c0 = Math.cos(p) * R, s0 = Math.sin(p) * R, c1 = Math.cos(q) * R, s1 = Math.sin(q) * R;
      const P = (t: V, c: number, s: number): V => [t[0] + e[0] * c + f[0] * s, t[1] + e[1] * c + f[1] * s, t[2] + e[2] * c + f[2] * s];
      const w = (2 * r) / (this.sc || 1), uv = [i * w, 0, (i + 1) * w, 0, (i + 1) * w, v, i * w, v];
      const n0: V = [e[0] * Math.cos(p) + f[0] * Math.sin(p), e[1] * Math.cos(p) + f[1] * Math.sin(p), e[2] * Math.cos(p) + f[2] * Math.sin(p)], n1: V = [e[0] * Math.cos(q) + f[0] * Math.sin(q), e[1] * Math.cos(q) + f[1] * Math.sin(q), e[2] * Math.cos(q) + f[2] * Math.sin(q)];
      this.quad(P(a, c0, s0), P(a, c1, s1), P(b, c1, s1), P(b, c0, s0), { uv, n: n > 4 ? [n0, n1, n1, n0] : undefined });
    }
    this.force = false;
  }
  /** Append a GLB prop in the current frame (vertex colours, one light sample). */
  glbProp(name: string, tint = 1): boolean {
    const g = this.glb?.get(name);
    if (!g) return false;
    if (this.skip) return true;
    if (this.far) { this.glbFar(name, g, tint); return true; }
    const k = this.cur, v0 = k.nv, n = g.pos.length / 3, li = this.flat >= 0 ? this.flat : (this.lit([0, 0.6, 0]), this.flat);
    room(k, n, g.idx.length);
    for (let i = 0; i < n; i++) {
      const p = this.pt(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]), q = this.dir(g.nor[i * 3], g.nor[i * 3 + 1], g.nor[i * 3 + 2]);
      for (let a = 0; a < 3; a++) { k.pos.a[k.pos.n++] = p[a]; k.nor[(v0 + i) * 4 + a] = q[a] * 127; k.col.a[k.col.n++] = Math.min(255, g.col[i * 3 + a] * tint); if (p[a] < k.min[a]) k.min[a] = p[a]; if (p[a] > k.max[a]) k.max[a] = p[a]; }
      k.col.a[k.col.n++] = 205;
      k.uv.a[k.uv.n++] = (p[0] + p[2]) / 4; k.uv.a[k.uv.n++] = p[1] / 4;
      k.lm[v0 + i] = li;
      k.dat.a[k.dat.n++] = 0; k.dat.a[k.dat.n++] = 0; k.dat.a[k.dat.n++] = 0; k.dat.a[k.dat.n++] = 255;
    }
    for (let i = 0; i < g.idx.length; i++) k.idx.a[k.idx.n++] = v0 + g.idx[i];
    k.nv += n;
    return true;
  }

  // ---- parts
  part(p: Part) {
    if ((p.tint ?? 1) < 0) return;
    if (!(Number.isFinite(p.x + p.y + p.z + p.hx + p.hy + p.hz + p.rot) && p.hx >= 0 && p.hy >= 0 && p.hz >= 0)) throw new Error('structures: broken part ' + JSON.stringify(p));
    if (!SURF[p.mat]) throw new Error(`structures: unknown material "${p.mat}"`);
    const tag = p.text?.startsWith('#') ? p.text : undefined, tint = p.tint ?? 1;
    this.frame(p.x, p.y, p.z, p.rot);
    this.mat(p.mat, tint, tag ? TAG_LAYER[tag] : undefined);
    if (tag === '#stack' && p.mat === 'concreteDark') this.rgb(0xa8916f, tint);
    if (p.mat.startsWith('plaster') && !tag && p.hy > 0.5 && ((Math.abs(p.x * 7 + p.z * 3) | 0) % 5) < 1 && p.solid !== false) { this.sname = 'plasterWorn'; this.layer = LAYERS.indexOf('plasterWorn'); }
    if (p.mat === 'signage') { this.signPart(p); return; }
    const go = () => {
      switch (p.t) {
        case 'box': this.partBox(p, tag); break;
        case 'cyl': this.cyl(0, -p.hy, 0, p.hx, p.hx, p.hy * 2, roundness(p.hx), 1); break;
        case 'cone': this.lathe(0, -p.hy, 0, [[p.hx, 0], [0.001, p.hy * 2]], p.hx > 1.5 ? 16 : 10); break;
        case 'ramp': this.partRamp(p, tag); break;
        case 'prism': this.partPrism(p, tag); break;
      }
    };
    if (p.tx || p.tz) this.sub(0, 0, 0, 0, p.tx ?? 0, p.tz ?? 0, go); else go();
  }
  /** Box whose texture is projected from world space, so walls made of many pieces read as one surface. */
  private partBox(p: Part, tag?: string) {
    const { hx, hy, hz } = p, s = this.sc, tilt = !!(p.tx || p.tz);
    if (tilt || s === 0 || this.sname === 'plank' || this.sname === 'grain' || p.solid === false && hy < 0.2 && hx < 3) { this.box(0, -hy, 0, hx * 2, hy * 2, hz * 2); return; }
    const co = Math.cos(p.rot), si = Math.sin(p.rot), px = (p.x * co - p.z * si) / s, pz = (p.x * si + p.z * co) / s, y0 = (p.y - hy) / s, y1 = (p.y + hy) / s;
    const x0 = px - hx / s, x1 = px + hx / s, z0 = pz - hz / s, z1 = pz + hz / s;
    void tag;
    this.quad([-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz], { uv: [x0, y0, x1, y0, x1, y1, x0, y1] });
    this.quad([hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz], { uv: [-x1, y0, -x0, y0, -x0, y1, -x1, y1] });
    this.quad([hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz], { uv: [-z1, y0, -z0, y0, -z0, y1, -z1, y1] });
    this.quad([-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz], { uv: [z0, y0, z1, y0, z1, y1, z0, y1] });
    this.quad([-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz], { uv: [x0, -z1, x1, -z1, x1, -z0, x0, -z0] });
    this.quad([-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz], { uv: [x0, z0, x1, z0, x1, z1, x0, z1] });
  }
  private partRamp(p: Part, tag?: string) {
    const { hx, hy, hz } = p, near = this.stage === 'near';
    if (tag === '#flight' && !near) { // seen from afar: a sloping slab
      const t = Math.min(0.24, hy); this.quad([-hx, hy, hz], [hx, hy, hz], [hx, -hy, -hz], [-hx, -hy, -hz]); this.quad([-hx, -hy - t, -hz], [hx, -hy - t, -hz], [hx, hy - t, hz], [-hx, hy - t, hz]);
      this.quad([hx, hy - t, hz], [hx, -hy - t, -hz], [hx, -hy, -hz], [hx, hy, hz]); this.quad([-hx, -hy - t, -hz], [-hx, hy - t, hz], [-hx, hy, hz], [-hx, -hy, -hz]);
      return;
    }
    if (tag === '#flight') {
      // hanging flight: steps on a sloping soffit
      const n = Math.max(2, Math.round((hy * 2) / 0.18)), dz = (hz * 2) / n, dy = (hy * 2) / n, th = 0.2, sof = (z: number) => Math.max(-hy, -hy + ((z + hz) / hz) * hy - th), zk = -hz + (th / hy) * hz;
      for (let i = 0; i < n; i++) {
        const z0 = -hz + i * dz, z1 = z0 + dz, y = -hy + (i + 0.5) * dy, yp = i ? y - dy : -hy;
        this.quad([hx, yp, z0], [-hx, yp, z0], [-hx, y, z0], [hx, y, z0]);
        this.quad([-hx, y, z1], [hx, y, z1], [hx, y, z0], [-hx, y, z0]);
        this.quad([hx, sof(z1), z1], [hx, sof(z0), z0], [hx, y, z0], [hx, y, z1]);
        this.quad([-hx, sof(z0), z0], [-hx, sof(z1), z1], [-hx, y, z1], [-hx, y, z0]);
      }
      this.quad([-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, zk], [-hx, -hy, zk]);
      this.quad([-hx, -hy, zk], [hx, -hy, zk], [hx, hy - th, hz], [-hx, hy - th, hz]);
      this.quad([-hx, hy - th, hz], [hx, hy - th, hz], [hx, hy - dy / 2, hz], [-hx, hy - dy / 2, hz]);
      return;
    }
    if (tag === '#steps' && near) {
      const n = Math.max(2, Math.round((hy * 2) / 0.18)), dz = (hz * 2) / n, dy = (hy * 2) / n;
      for (let i = 0; i < n; i++) {
        const z0 = -hz + i * dz, z1 = z0 + dz, y = -hy + (i + 0.5) * dy, yp = i ? y - dy : -hy;
        this.quad([hx, yp, z0], [-hx, yp, z0], [-hx, y, z0], [hx, y, z0]);
        this.quad([-hx, y, z1], [hx, y, z1], [hx, y, z0], [-hx, y, z0]);
        this.quad([hx, -hy, z1], [hx, -hy, z0], [hx, y, z0], [hx, y, z1]);
        this.quad([-hx, -hy, z0], [-hx, -hy, z1], [-hx, y, z1], [-hx, y, z0]);
      }
      const yt = hy - dy / 2;
      this.quad([-hx, -hy, hz], [hx, -hy, hz], [hx, yt, hz], [-hx, yt, hz]);
      this.quad([-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]);
      return;
    }
    if (tag === '#sheet' || tag === '#plank') {
      const L = Math.hypot(hy * 2, hz * 2), a = Math.atan2(hy, hz), th = tag === '#plank' ? 0.07 : 0.05, ov = tag === '#sheet' ? 0.12 : 0;
      this.sub(0, 0, 0, 0, -a, 0, () => {
        // local z follows the slope
        const x = hx + ov, z = L / 2 + ov;
        this.quad([-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z]);
        this.quad([-x, -th, -z], [x, -th, -z], [x, -th, z], [-x, -th, z]);
        this.quad([-x, -th, z], [x, -th, z], [x, 0, z], [-x, 0, z]); this.quad([x, -th, -z], [-x, -th, -z], [-x, 0, -z], [x, 0, -z]);
        this.quad([x, -th, z], [x, -th, -z], [x, 0, -z], [x, 0, z]); this.quad([-x, -th, -z], [-x, -th, z], [-x, 0, z], [-x, 0, -z]);
        this.kind('near');
        if (tag === '#plank') { const n = Math.floor(L / 0.45); this.mat('woodDark', 1.1, 'grain'); for (let i = 1; i < n; i++) this.box(0, 0, -L / 2 + (i * L) / n, hx * 2 - 0.1, 0.035, 0.05, 'y'); }
        else { this.mat('woodDark', 1, 'grain'); const n = Math.max(2, Math.round(hx / 0.9)); for (let i = 0; i <= n; i++) this.box(-hx + 0.08 + (i * (hx * 2 - 0.16)) / n, -th - 0.1, 0, 0.07, 0.1, L, 'Y'); }
      });
      return;
    }
    this.quad([-hx, hy, hz], [hx, hy, hz], [hx, -hy, -hz], [-hx, -hy, -hz]);
    this.quad([-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]);
    this.tri([hx, -hy, hz], [hx, -hy, -hz], [hx, hy, hz]); this.tri([-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz]);
  }
  /** Gable roof: two sheets with thickness, ridge cap, rafters; closed triangles only when no separate gable piece is given. */
  private partPrism(p: Part, tag?: string) {
    const { hx, hy, hz } = p, L = Math.hypot(hy * 2, hz), a = Math.atan2(hy * 2, hz), corr = this.sname === 'tin' || this.sname === 'tinRust', th = this.sname === 'thatch' ? 0.22 : 0.05;
    const mt = p.mat, tint = p.tint ?? 1;
    for (const s of [0, Math.PI]) this.sub(0, 0, 0, s, 0, 0, () => this.sub(0, 0, hz / 2, 0, a, 0, () => {
      const x = hx, z = L / 2, sc = this.sc;
      const uv = [0, 0, (x * 2) / sc, 0, (x * 2) / sc, L / sc, 0, L / sc];
      this.quad([-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z], { uv });
      this.quad([-x, -th, -z], [x, -th, -z], [x, -th, z], [-x, -th, z], { uv });
      if (corr) { this.mat(mt, tint * 0.8, this.sname === 'tinRust' ? 'rust' : 'plain'); }
      this.quad([-x, -th, z], [x, -th, z], [x, 0, z], [-x, 0, z]);
      this.quad([x, -th, z], [x, -th, -z], [x, 0, -z], [x, 0, z]); this.quad([-x, -th, -z], [-x, -th, z], [-x, 0, z], [-x, 0, -z]);
      if (corr) {
        this.mat(mt, tint);
        // two visible sheet laps and the fascia board
        for (const f of [-0.33, 0.33]) this.box(f * x * 2 * 0.5, 0, 0, 0.09, 0.018, L, 'y');
      }
      this.kind('near'); this.mat('woodDark', 0.95, 'grain');
      const n = Math.max(2, Math.round(hx / 0.75));
      for (let i = 0; i <= n; i++) this.box(-hx + 0.1 + (i * (hx * 2 - 0.2)) / n, -th - 0.1, 0, 0.07, 0.1, L - 0.05, 'Y');
      this.kind('main'); this.mat(mt, tint);
    }));
    if (corr) { this.mat(mt, tint * 0.92, 'metal'); this.sub(0, hy, 0, 0, 0, 0, () => { for (const s of [1, -1]) this.quad([-hx * s, -0.12, 0.26 * s], [hx * s, -0.12, 0.26 * s], [hx * s, 0.03, 0], [-hx * s, 0.03, 0]); }); this.mat(mt, tint); }
    else if (this.sname === 'thatch') { this.mat(mt, tint * 0.85); this.bar([-hx, hy + 0.02, 0], [hx, hy + 0.02, 0], 0.13, 6); }
    if (!tag) { for (const s of [-1, 1]) { const x = s * (hx - 0.3); if (s > 0) this.tri([x, -hy, hz], [x, -hy, -hz], [x, hy, 0]); else this.tri([x, -hy, -hz], [x, -hy, hz], [x, hy, 0]); } }
  }
  /** Painted board: the +Z face goes to the sign atlas, the rest is a plain frame. */
  private signPart(p: Part) {
    const { hx, hy, hz } = p, keep = this.cur;
    this.mat('woodDark', 1, 'grain');
    this.box(0, -hy, -0.01, hx * 2, hy * 2, hz * 2 - 0.02);
    const i = this.signId(p.text ?? '', hx / hy, hy * 2);
    this.kind('sign');
    this.paint(0xffffff, 0.7); this.signFace(i);
    this.loose = true; this.quad([-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz], { uv: [0, 0, 1, 0, 1, 1, 0, 1] });
    this.cur = keep; this.loose = false;
  }
  /** Flat text decal in the current frame facing +Z (posters, station boards on pieces). */
  sign(text: string, x: number, y: number, z: number, w: number, h: number) {
    if (this.stage === 'near') return; // all signs belong to the base
    const keep = this.cur, was = this.skip, i = this.signId(text, w / h, h);
    this.kind('sign'); this.paint(0xffffff, 0.75); this.signFace(i);
    this.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], { uv: [0, 0, 1, 0, 1, 1, 0, 1] });
    this.cur = keep; this.skip = was;
  }

  // ---- light atlas
  /** Distant stand-in for a GLB prop: cut along its length into slabs, each two boxes with the prop's own width, height and average colour there. */
  private glbFar(name: string, g: PropGeo, tint: number) {
    let S = this.slabs.get(name);
    if (!S) {
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < g.pos.length; i++) { const a = i % 3; lo[a] = Math.min(lo[a], g.pos[i]); hi[a] = Math.max(hi[a], g.pos[i]); }
      const ax = hi[0] - lo[0] > hi[2] - lo[2] ? 0 : 2, o = 2 - ax, len = hi[ax] - lo[ax], n = len > 2.6 ? 6 : 1, mid = lo[1] + (hi[1] - lo[1]) * (n > 1 ? 0.52 : 2);
      const acc = Array.from({ length: n * 2 }, () => [1e9, -1e9, 1e9, -1e9, 0, 0, 0, 0]); // y0 y1 w0 w1 r g b weight
      for (let t = 0; t < g.idx.length; t += 3) {
        const v = [g.idx[t], g.idx[t + 1], g.idx[t + 2]], p = v.map((q) => [g.pos[q * 3], g.pos[q * 3 + 1], g.pos[q * 3 + 2]]), e = [0, 1, 2].map((q) => p[1][q] - p[0][q]), f = [0, 1, 2].map((q) => p[2][q] - p[0][q]);
        const area = Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) + 1e-6;
        for (let a = 0; a <= 3; a++) for (let b = 0; a + b <= 3; b++) {
          const u = a / 3, w = b / 3, q = [0, 1, 2].map((k) => p[0][k] + e[k] * u + f[k] * w), s = Math.min(n - 1, Math.max(0, Math.floor(((q[ax] - lo[ax]) / len) * n))), c = acc[s * 2 + (q[1] > mid ? 1 : 0)];
          c[0] = Math.min(c[0], q[1]); c[1] = Math.max(c[1], q[1]); c[2] = Math.min(c[2], q[o]); c[3] = Math.max(c[3], q[o]); for (let k = 0; k < 3; k++) c[4 + k] += g.col[v[0] * 3 + k] * area; c[7] += area;
        }
      }
      S = []; const step = len / n;
      acc.forEach((c, i) => { if (c[7] === 0 || c[1] - c[0] < 0.05) return; const s = i >> 1, y0 = i & 1 ? Math.min(c[0], mid) : c[0], along = lo[ax] + (s + 0.5) * step, across = (c[2] + c[3]) / 2, wd = c[3] - c[2]; S!.push([ax === 0 ? along : across, y0, ax === 0 ? across : along, ax === 0 ? step : wd, c[1] - y0, ax === 0 ? wd : step, c[4] / c[7], c[5] / c[7], c[6] / c[7]]); });
      this.slabs.set(name, S);
    }
    this.mat('signage', 1); this.sc = 4;
    for (const b of S) { this.r = Math.min(255, b[6] * tint); this.g = Math.min(255, b[7] * tint); this.b = Math.min(255, b[8] * tint); this.ro = 205; this.box(b[0], b[1], b[2], b[3], b[4], b[5]); }
  }

  finish(): MeshOut {
    const q = this.rq, n = q.n / 2, xy = new Uint32Array(n * 2), tiles: TileLight[] = []; let top = 0;
    this.tiles.forEach((t, ti) => {
      const r0 = t.r0, r1 = this.tiles[ti + 1]?.r0 ?? n, m = r1 - r0, key = new Float64Array(m); if (!m) return;
      // tall first, then wide, then in order: the same input always packs the same way
      for (let i = 0; i < m; i++) key[i] = -(q.a[(r0 + i) * 2 + 1] * 1024 + q.a[(r0 + i) * 2]) * 4294967296 + i;
      key.sort(); let x = 0, y = 0, rowH = 0; const ri = new Uint32Array(m * 4); let h32 = t.hash;
      for (let j = 0; j < m; j++) {
        const i = ((key[j] % 4294967296) + 4294967296) % 4294967296, r = r0 + i, w = q.a[r * 2], h = q.a[r * 2 + 1];
        if (x + w > LM_W) { x = 0; y += rowH; rowH = 0; }
        ri[i * 4] = x; ri[i * 4 + 1] = y; ri[i * 4 + 2] = w; ri[i * 4 + 3] = h; xy[r * 2] = x; xy[r * 2 + 1] = top + y; x += w; if (h > rowH) rowH = h;
      }
      for (let i = 0; i < ri.length; i++) h32 = Math.imul(h32 ^ ri[i], 16777619) >>> 0;
      tiles.push({ key: t.key, y: top, rows: y + rowH, hash: h32, ri, geom: this.geom ? this.rg.a.slice(r0 * 15, r1 * 15) : undefined }); top += y + rowH;
    });
    const lmH = Math.max(4, Math.ceil(top / 4) * 4); if (lmH > 8192) throw new Error('structures: light atlas is ' + lmH + ' rows high, more than 8,192');
    for (const c of this.order) {
      const a = c.lm, uv = new Uint16Array(a.buffer), D = c.dat.a;
      for (let v = 0; v < c.nv; v++) {
        if (D[v * 4 + 3] === 255) continue;
        const r = a[v] >>> 2, k = a[v] & 3, w = q.a[r * 2], h = q.a[r * 2 + 1];
        const cx = w === 1 ? 0.5 : k === 0 || k === 3 ? 0.5 : w - 0.5, cy = h === 1 ? 0.5 : k < 2 ? 0.5 : h - 0.5;
        uv[v * 2] = ((xy[r * 2] + cx) / LM_W) * 65535; uv[v * 2 + 1] = ((xy[r * 2 + 1] + cy) / lmH) * 65535;
      }
    }
    return { chunks: this.order, lmW: LM_W, lmH, tiles, signs: this.signs };
  }
}
const neg = (v: V): V => [-v[0], -v[1], -v[2]];

/** Fewer points for a profile without moving its outline by more than e. */
function simplify(p: [number, number][], e: number): [number, number][] {
  if (p.length < 3) return p;
  const [x0, y0] = p[0], [x1, y1] = p[p.length - 1], l = Math.hypot(x1 - x0, y1 - y0); let k = 0, far = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = l < 1e-6 ? Math.hypot(p[i][0] - x0, p[i][1] - y0) : Math.abs((x1 - x0) * (y0 - p[i][1]) - (x0 - p[i][0]) * (y1 - y0)) / l; if (d > far) { far = d; k = i; } }
  return far <= e ? [p[0], p[p.length - 1]] : [...simplify(p.slice(0, k + 1), e).slice(0, -1), ...simplify(p.slice(k), e)];
}

/** Edge of the square cells everything is culled by, metres. */
export const CELL = 16;
/** Edge of a map tile: the unit that is built, lit, baked and loaded on its own. A multiple of CELL. */
export const TILE = 64;
export const tileKey = (x: number, z: number) => Math.floor(x / TILE) + ',' + Math.floor(z / TILE);
/** Sides of a drawn cylinder of radius r. */
export const roundness = (r: number) => (r > 9 ? 48 : r > 4 ? 36 : r > 1.5 ? 24 : r > 0.5 ? 14 : 8);

/** Big plain pieces that gain nothing from a second, simpler version. */
const WHOLE = new Set(['gable', 'hip', 'coachRoof', 'hullA', 'hullB', 'strawcap', 'mudheap', 'helipad', 'coal', 'matrack']);
/** Models people recognise from far away: always drawn in full. */
const ALWAYS = new Set(['pickup', 'truck', 'sports', 'wreck']);
/** Room furniture and small goods: only worth drawing at close range. */
const FINE = new Set([...FINE4, 'counter', 'shelf', 'bed', 'locker', 'desk', 'rack', 'table', 'bench', 'stove', 'boxes', 'pots', 'cage', 'seat', 'lever', 'console', 'basket', 'papers', 'planks', 'pallet', 'cone', 'sofa', 'bulb', 'machine', 'baluster', 'cornice']);

/** Props without a plain version: always drawn as they are, with light of their own. */
export const isWhole = (p: PropPlacement) => ALWAYS.has(p.k) || WHOLE.has(p.k);

/** Unlit parts too small to see from afar, and the ones with a richer near version. */
const small = (p: Part) => p.solid === false && Math.max(p.hx, p.hy, p.hz) < 0.4 && p.mat !== 'signage';
const hasNear = (p: Part) => (p.tint ?? 1) >= 0 && (small(p) || p.t === 'prism' || (p.t === 'ramp' && !!p.text));
const partHash = (h: number, p: Part) => { for (const v of [p.x, p.y, p.z, p.hx, p.hy, p.hz, p.rot, p.tx ?? 0, p.tz ?? 0]) h = Math.imul(h ^ Math.round(v * 200), 16777619) >>> 0; return h; };

function place(M: Mesher, p: PropPlacement, far: boolean) {
  const fn = PIECES[p.k] ?? cityPiece(p.k);
  if (!fn) throw new Error(`structures: unknown prop "${p.k}"`);
  if (!Number.isFinite(p.x + p.y + p.z + p.rot + p.s) || p.a?.some((v) => !Number.isFinite(v))) throw new Error('structures: broken prop ' + JSON.stringify(p));
  const fine = FINE.has(p.k), always = ALWAYS.has(p.k), whole = isWhole(p);
  const hull = p.k === 'hull'; if (M.stage === 'base' ? fine : always || hull) return; // furniture has no plain version, vehicles have only one
  M.far = far && !whole; M.prop = !whole;
  M.target(p.x, p.z, fine ? 'fine' : whole ? 'main' : 'detail', p.y); M.lit(null); M.frame(p.x, p.y, p.z, p.rot, p.s);
  fn(M, p);
  if (M.far) M.fileFar(hull ? 'dist' : undefined);
}
/** Glows without a drawn lamp: k.prop('glow', x, y, z, 0, 1, { a: [strength] }). Strength 0.5 is a bare bulb. */
export const SILENT = new Set(['glow']);

/** The whole map: parts, plain props, signs. geom keeps the corners of every atlas face, for whoever fills in the light. quick: guess the light of plain props. */
export function buildBase(parts: Part[], props: PropPlacement[], glb: Map<string, PropGeo> | null, field: LightField | null, geom = false, quick = false): MeshOut {
  const M = new Mesher('base', glb, field, geom, quick), by = new Map<string, Part[]>();
  for (const p of parts) { if ((p.tint ?? 1) < 0) continue; const k = tileKey(p.x, p.z), l = by.get(k); if (l) l.push(p); else by.set(k, [p]); }
  for (const [key, list] of by) {
    M.tile(key, list.reduce(partHash, 2166136261));
    for (const p of list) { if (small(p)) continue; M.veiled = VEIL.has(p); M.target(p.x, p.z, 'main'); M.lit(null); M.part(p); }
  }
  M.loose = true; M.veiled = false;
  for (const p of props) if (!SILENT.has(p.k)) place(M, p, true);
  return M.finish();
}
/** The full props and small parts of one tile (parts and props whose origin is in it). */
export function buildNear(parts: Part[], props: PropPlacement[], glb: Map<string, PropGeo> | null, field: LightField | null): Chunk[] {
  const M = new Mesher('near', glb, field); M.loose = true;
  for (const p of parts) if (hasNear(p)) { M.target(p.x, p.z, small(p) ? 'detail' : 'near'); M.lit(null); M.part(p); }
  for (const p of props) if (!SILENT.has(p.k)) place(M, p, false);
  return M.finish().chunks.filter((c) => c.nv);
}
/** Things that glow, as x, y, z, strength. */
export function lampsOf(props: PropPlacement[]): number[] {
  const out: number[] = [];
  for (const p of props) {
    const put = (x: number, y: number, z: number, i: number) => out.push(p.x + (x * Math.cos(p.rot) + z * Math.sin(p.rot)) * p.s, p.y + y * p.s, p.z + (z * Math.cos(p.rot) - x * Math.sin(p.rot)) * p.s, i);
    if (p.k === 'glow') put(0, 0, 0, p.a?.[0] ?? 0.5); else if (p.k === 'bulb') put(0, -p.a![0] - 0.12, 0, 0.5 * (p.a![1] ?? 1)); else if (p.k === 'stall') put(0, p.a![1] - 0.3, 0.3, 0.35); else if (p.k === 'lampPost') put(0, (p.a?.[0] ?? 4.2) - 0.1, 0, 0.8);
  }
  return out;
}
export { hasNear };
