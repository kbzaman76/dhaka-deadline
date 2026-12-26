/** What structures.ts draws, as finished arrays, without three.js: worked out in the structures worker, or on the page when there is none. */
import type { PropPlacement } from '../../shared/map/structures/kit';
import { LightField, type FieldData } from '../../shared/map/structures/light';
import { LIGHTMAP } from '../../shared/map/structures/lightmap';
import { buildBase, buildNear, hasNear, isWhole, TILE, tileKey, type Chunk, type PropGeo, type SignDef } from '../../shared/map/structures/mesh';
import type { Part } from '../../shared/map/types';
import type { LightRow } from './pixels';

/** A finished chunk with its arrays cut to length. */
export interface Packed { key: string; cell: string; kind: Chunk['kind']; nv: number; ni: number; pos: Float32Array; uv: Float32Array; nor: Int8Array; lm: Uint8Array; col: Uint8Array; dat: Uint8Array; idx: Uint16Array | Uint32Array; min: number[]; max: number[] }
export function pack(c: Chunk): Packed {
  const n = c.nv, ix = c.idx.a.subarray(0, c.idx.n);
  return { key: c.key, cell: c.cell, kind: c.kind, nv: n, ni: c.idx.n, pos: c.pos.a.slice(0, n * 3), uv: c.uv.a.slice(0, n * 2), nor: c.nor.slice(0, n * 4), lm: new Uint8Array(c.lm.buffer.slice(0, n * 4)), col: c.col.a.slice(0, n * 4), dat: c.dat.a.slice(0, n * 4), idx: n < 65535 ? new Uint16Array(ix) : ix.slice(), min: c.min, max: c.max };
}

/** One chunk within a bulk: its first vertex and index. */
export interface Piece { key: string; cell: string; kind: Chunk['kind']; nv: number; ni: number; v0: number; i0: number; min: number[]; max: number[] }
/** Many chunks in the very arrays that go to the graphics card. Indices count from the start of the bulk. */
export interface Bulk { nv: number; ni: number; pos: Float32Array; uv: Float32Array; nor: Int8Array; lm: Uint8Array; col: Uint8Array; dat: Uint8Array; idx: Uint16Array | Uint32Array; list: Piece[] }
function bulk(l: Chunk[]): Bulk | null {
  if (!l.length) return null;
  const nv = l.reduce((n, c) => n + c.nv, 0), ni = l.reduce((n, c) => n + c.idx.n, 0), lm = new Uint32Array(nv);
  const o: Bulk = { nv, ni, pos: new Float32Array(nv * 3), uv: new Float32Array(nv * 2), nor: new Int8Array(nv * 4), lm: new Uint8Array(lm.buffer), col: new Uint8Array(nv * 4), dat: new Uint8Array(nv * 4), idx: nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), list: [] };
  let v0 = 0, i0 = 0;
  for (const c of l) {
    const n = c.nv, a = c.idx.a, k = c.idx.n; o.pos.set(c.pos.a.subarray(0, n * 3), v0 * 3); o.uv.set(c.uv.a.subarray(0, n * 2), v0 * 2); o.nor.set(c.nor.subarray(0, n * 4), v0 * 4); lm.set(c.lm.subarray(0, n), v0); o.col.set(c.col.a.subarray(0, n * 4), v0 * 4); o.dat.set(c.dat.a.subarray(0, n * 4), v0 * 4);
    for (let i = 0; i < k; i++) o.idx[i0 + i] = a[i] + v0;
    o.list.push({ key: c.key, cell: c.cell, kind: c.kind, nv: n, ni: k, v0, i0, min: c.min, max: c.max }); v0 += n; i0 += k;
  }
  return o;
}

export interface TileRow { key: string; y: number; rows: number; hash: number }
/** A 64 m tile with a close-up version. props: it holds props, whose plain versions want traced light. */
export interface SquareRef { key: string; x: number; z: number; props: boolean }
export interface Base { batches: { b: Bulk; cast: boolean }[]; signs: Packed[]; defs: SignDef[]; W: number; H: number; tiles: TileRow[]; squares: SquareRef[] }
/** Which chunks throw shadows. */
export interface Casting { shadows: boolean; high: boolean }
export const casts = (kind: Chunk['kind'], c: Casting) => c.shadows && (kind === 'main' || kind === 'mid' || kind === 'big' || kind === 'near' || (kind === 'detail' && c.high));

/** Parts and props by tile. */
export class Town {
  /** What the close-up version of a tile is made of. */
  readonly near = new Map<string, { x: number; z: number; parts: Part[]; props: PropPlacement[] }>();
  private walls: Map<string, Part[]> | null = null;
  constructor(readonly parts: Part[], readonly props: PropPlacement[]) {
    const at = (x: number, z: number) => { const key = tileKey(x, z); let s = this.near.get(key); if (!s) this.near.set(key, (s = { x: Math.floor(x / TILE) * TILE, z: Math.floor(z / TILE) * TILE, parts: [], props: [] })); return s; };
    for (const p of parts) if (hasNear(p)) at(p.x, p.z).parts.push(p);
    for (const p of props) at(p.x, p.z).props.push(p);
  }
  /** Every part of a tile, for tiles whose walls have to be lit again. */
  wallsOf(key: string): Part[] {
    if (!this.walls) { this.walls = new Map(); for (const p of this.parts) { const k = tileKey(p.x, p.z), l = this.walls.get(k); if (l) l.push(p); else this.walls.set(k, [p]); } }
    return this.walls.get(key) ?? [];
  }
}
/**
 * What is seen from afar. half: without the plain versions of props. They take longest and need neither walls nor light, so that another
 * worker can make them at the same time (makeProps, joinBase).
 */
export function makeBase(t: Town, glb: Map<string, PropGeo>, field: LightField, c: Casting, half = false): Base {
  const m = buildBase(t.parts, half ? t.props.filter(isWhole) : t.props, glb, field, false, true); field.forget();
  return { ...sort(m.chunks, c), defs: m.signs, W: m.lmW, H: m.lmH, tiles: m.tiles.map((q) => ({ key: q.key, y: q.y, rows: q.rows, hash: q.hash })), squares: [...t.near].map(([key, s]) => ({ key, x: s.x, z: s.z, props: s.props.length > 0 })) };
}
export function makeProps(props: PropPlacement[], glb: Map<string, PropGeo>, c: Casting): Base {
  const m = buildBase([], props.filter((p) => !isWhole(p)), glb, null, false, true); return { ...sort(m.chunks, c), defs: m.signs, W: 0, H: 0, tiles: [], squares: [] };
}
function sort(all: Chunk[], c: Casting): Pick<Base, 'batches' | 'signs'> {
  const solid: Chunk[] = [], signs: Packed[] = [];
  for (const k of all) if (k.nv) { if (k.kind === 'sign') signs.push(pack(k)); else solid.push(k); }
  return { batches: [true, false].flatMap((cast) => { const b = bulk(solid.filter((k) => casts(k.kind, c) === cast)); return b ? [{ b, cast }] : []; }), signs };
}
/** Tiles whose geometry still matches the bake are filled from its picture; the keys of the others are returned, lit plainly until the worker has traced them. */
export function lightPlan(tiles: TileRow[], w: number, h: number): { todo: LightRow[]; stale: string[] } {
  const B = LIGHTMAP.h && w === LIGHTMAP.w * 3 && h === LIGHTMAP.h ? LIGHTMAP : null, todo: LightRow[] = [], stale: string[] = [];
  for (const t of tiles) { const b = B?.tiles[t.key]; if (!!b && b[0] === t.hash && b[2] === t.rows) todo.push([b[1], t.y, t.rows]); else stale.push(t.key); }
  return { todo, stale };
}
/** Open sky and sun, until better is known. */
export const plainLight = (W: number, H: number) => { const d = new Uint8Array(W * H * 4); new Uint32Array(d.buffer).fill(0xff00ffd7); return d; };

export type Job = { t: 'near'; key: string } | { t: 'light'; key: string; /** trace the walls too: the bake does not have them */ walls: boolean };
export type Done = { t: 'near'; key: string; chunks: Packed[] } | { t: 'light'; key: string; hash: number; rows: number; rgba: Uint8Array; /** light bytes of the plain props, by chunk */ far: { key: string; lm: Uint8Array }[] };
/** Runs jobs; the page uses it directly when it cannot start a worker. */
export class Builder {
  constructor(readonly field: LightField, readonly glb: Map<string, PropGeo>, readonly town: Town) {}
  run(j: Job): Done {
    this.field.forget(); const s = this.town.near.get(j.key), props = s?.props ?? [];
    if (j.t === 'near') return { t: 'near', key: j.key, chunks: buildNear(s?.parts ?? [], props, this.glb, this.field).map(pack) };
    const m = buildBase(j.walls ? this.town.wallsOf(j.key) : [], props, this.glb, this.field, true), t = m.tiles[0], far = m.chunks.filter((c) => c.nv && (c.kind === 'far' || c.kind === 'big' || c.kind === 'dist')).map((c) => ({ key: c.key, lm: new Uint8Array(c.lm.buffer.slice(0, c.nv * 4)) }));
    return { t: 'light', key: j.key, hash: t?.hash ?? 0, rows: t?.rows ?? 0, rgba: t ? this.field.tile(t.ri, t.geom!, t.ri.length / 4, 1024, t.rows, 12, 0, 1, true) : new Uint8Array(0), far };
  }
}
export type { FieldData };
