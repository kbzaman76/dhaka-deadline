/**
 * The finished city as bytes. Working it out takes seconds on a phone, reading it takes a moment. tools/snapshot.ts writes it at build
 * time, the page, its workers and the server read it, and every number comes back exactly as it was, bit for bit. The distance fields of
 * the ground are not in it: they follow from the plan faster than they could be sent.
 * Layout: length of the table (4 bytes), table (JSON), then the columns it points to. Compression is up to whoever stores it.
 */
import { boothSolid, type Booth } from '../booths';
import { ColliderWorld, type Collider } from '../colliders';
import { MAT_SURF, type LootSpot, type Part, type Veg } from './types';
import { VEIL, type Doorway, type PropPlacement } from './structures/kit';
import { LAND_Y, blockHeight, type City } from './dhaka/city-base';
import { CityGround } from './dhaka/ground';
import { getPlan, sendPlan, type Bld } from './dhaka/plan';
import { QUIET, type Quiet } from './dhaka/quiet';
import { roofSolids } from './dhaka/roofs';
import { addVegetationColliders } from './vegetation';

type Row = Record<string, unknown>;
/** Where a column lies: first byte and element count. n: numbers, d: numbers through a list of the different ones, s: strings through a list, b: booleans, l: lists of numbers (lengths, then values), j: anything else as JSON. */
type Col = { k: 'n'; o: number; n: number } | { k: 'd'; o: number; n: number; w: 1 | 2; dn: number } | { k: 's'; o: number; n: number; w: 1 | 2; list: string[] } | { k: 'b'; o: number; n: number } | { k: 'l'; o: number; n: number; v: Col } | { k: 'j'; v: unknown[] };
/** Rows of the same keys in the same order share a shape. */
interface Table { n: number; shapes: string[][]; /** offset of the shape number per row, -1 when there is only one */ s: number; cols: Record<string, Col> }
const TABLES = ['parts', 'props', 'doors', 'loot', 'veg', 'booths', 'blocks', 'quiet', 'solids'] as const;
type Name = (typeof TABLES)[number];
interface Head { v: string; /** first: parts whose solids come before the booths'. differ: numbers of the solids that are not what solids() makes of the lists; those are written out */ solids: { first: number; n: number; differ: number[] }; tables: Record<Name, Table>; veil: { o: number; n: number }; /** plan.json */ plan: { o: number; n: number }; size: number }

// ------------------------------------------------------------------ writing
class Out {
  a = new Uint8Array(1 << 16); n = 0;
  put(b: ArrayLike<number>) { while (this.n + b.length > this.a.length) { const c = new Uint8Array(this.a.length * 2); c.set(this.a); this.a = c; } const o = this.n; this.a.set(b, o); this.n += b.length; return o; }
}
/** Same byte of every number side by side: equal exponents and round values then pack well. */
function planes(v: Float64Array): Uint8Array { const b = new Uint8Array(v.buffer, v.byteOffset, v.byteLength), n = v.length, o = new Uint8Array(n * 8); for (let k = 0; k < 8; k++) for (let i = 0; i < n; i++) o[k * n + i] = b[i * 8 + k]; return o; }
const index = (l: number[], w: 1 | 2) => { const o = new Uint8Array(l.length * w); l.forEach((v, i) => { o[i] = v; if (w === 2) o[l.length + i] = v >> 8; }); return o; };
function numbers(v: number[], o: Out): Col {
  const at = new Map<number | string, number>(), list: number[] = [], ix = v.map((x) => { const k = Object.is(x, -0) ? '-0' : x; let i = at.get(k); if (i === undefined) { at.set(k, (i = list.length)); list.push(x); } return i; });
  const w = list.length <= 256 ? 1 : 2; if (list.length > 65536 || list.length * 8 + v.length * w >= v.length * 8) return { k: 'n', o: o.put(planes(Float64Array.from(v))), n: v.length };
  const p = o.put(planes(Float64Array.from(list))); o.put(index(ix, w)); return { k: 'd', o: p, n: v.length, w, dn: list.length };
}
function column(v: unknown[], o: Out): Col {
  if (v.every((x) => typeof x === 'number')) return numbers(v as number[], o);
  if (v.every((x) => typeof x === 'boolean')) return { k: 'b', o: o.put(v.map((x) => (x ? 1 : 0))), n: v.length };
  if (v.every((x) => typeof x === 'string')) { const list = [...new Set(v as string[])]; if (list.length <= 65536) { const at = new Map(list.map((s, i) => [s, i])), w = list.length <= 256 ? 1 : 2; return { k: 's', o: o.put(index((v as string[]).map((s) => at.get(s)!), w)), n: v.length, w, list }; } }
  if (v.every((x) => Array.isArray(x) && x.length < 256 && x.every((q) => typeof q === 'number'))) { const l = v as number[][]; const p = o.put(l.map((q) => q.length)); return { k: 'l', o: p, n: v.length, v: numbers(l.flat(), o) }; }
  return { k: 'j', v };
}
function table(rows: Row[], o: Out): Table {
  const at = new Map<string, number>(), shapes: string[][] = [], vals = new Map<string, unknown[]>(), s = rows.map((r) => {
    const keys = Object.keys(r).filter((k) => r[k] !== undefined), id = keys.join(); let i = at.get(id); if (i === undefined) { at.set(id, (i = shapes.length)); shapes.push(keys); }
    for (const k of keys) { const l = vals.get(k); if (l) l.push(r[k]); else vals.set(k, [r[k]]); } return i;
  });
  if (shapes.length > 256) throw new Error('snapshot: rows of more than 256 kinds');
  return { n: rows.length, shapes, s: shapes.length > 1 ? o.put(s) : -1, cols: Object.fromEntries([...vals].map(([k, v]) => [k, column(v, o)])) };
}
/** version: fingerprint of the city. To be called before the first nav is built, which adds to QUIET what it can work out by itself. */
export function encodeCity(c: City, version: string, plan: unknown): Uint8Array {
  const o = new Out(), at = c.col.list.findIndex((k) => k.x === c.booths[0]?.x && k.z === c.booths[0].z && k.surf === 'metal');
  // the solids belong to buildings, parts, booths and trees and are made of those again; whatever the city adds or changes beyond that is written out
  let first = 0; { let n = at - c.blocks.length - derive((w) => roofSolids(c.blocks, LAND_Y, blockHeight, w)).length; while (n > 0 && first < c.parts.length) if (stands(c.parts[first++])) n--; }
  const made = solids(c.blocks, c.parts, c.booths, c.veg, first), list = c.col.list, differ: number[] = []; for (let i = 0; i < list.length; i++) if (!made[i] || JSON.stringify(made[i]) !== JSON.stringify(list[i])) differ.push(i);
  if (differ.length > 2000) console.warn(`snapshot: ${differ.length} of ${list.length} solids are of an unknown kind and stored one by one`);
  const rows: Record<Name, unknown[]> = { solids: differ.map((i) => list[i]), parts: c.parts, props: c.props, doors: c.doors, loot: c.loot, veg: c.veg, booths: c.booths, blocks: c.blocks, quiet: QUIET };
  const tables = Object.fromEntries(TABLES.map((n) => [n, table(rows[n] as Row[], o)])) as Record<Name, Table>, veil = c.parts.map((p) => (VEIL.has(p) ? 1 : 0));
  const head: Head = { v: version, solids: { first, n: list.length, differ }, tables, veil: { o: o.put(veil), n: veil.length }, plan: { o: 0, n: 0 }, size: 0 };
  const p = new TextEncoder().encode(JSON.stringify(plan)); head.plan = { o: o.put(p), n: p.length };
  head.size = o.n; const t = new TextEncoder().encode(JSON.stringify(head)), out = new Uint8Array(4 + t.length + o.n);
  new DataView(out.buffer).setUint32(0, t.length, true); out.set(t, 4); out.set(o.a.subarray(0, o.n), 4 + t.length); return out;
}

// ------------------------------------------------------------------ reading
/** Opens a snapshot. Every table is only unpacked when somebody asks for it. */
export class CityFile {
  readonly head: Head; private readonly base: number;
  constructor(readonly bytes: Uint8Array) {
    const n = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0, true); this.base = 4 + n;
    this.head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + n))) as Head;
    if (bytes.length !== this.base + this.head.size) throw new Error('snapshot: cut short');
  }
  private at(o: number, n: number) { return this.bytes.subarray(this.base + o, this.base + o + n); }
  private f64(o: number, n: number) { const s = this.at(o, n * 8), v = new Float64Array(n), b = new Uint8Array(v.buffer); for (let k = 0; k < 8; k++) for (let i = 0, p = k * n, q = k; i < n; i++, p++, q += 8) b[q] = s[p]; return v; }
  private ix(o: number, n: number, w: 1 | 2): ArrayLike<number> { const s = this.at(o, n * w); if (w === 1) return s; const v = new Uint16Array(n); for (let i = 0; i < n; i++) v[i] = s[i] | (s[n + i] << 8); return v; }
  private col(c: Col): ArrayLike<unknown> {
    if (c.k === 'n') return this.f64(c.o, c.n);
    if (c.k === 'd') { const l = this.f64(c.o, c.dn), ix = this.ix(c.o + c.dn * 8, c.n, c.w), v = new Float64Array(c.n); for (let i = 0; i < c.n; i++) v[i] = l[ix[i]]; return v; }
    if (c.k === 's') { const ix = this.ix(c.o, c.n, c.w), v = new Array<string>(c.n); for (let i = 0; i < c.n; i++) v[i] = c.list[ix[i]]; return v; }
    if (c.k === 'b') return Array.from(this.at(c.o, c.n), (x) => x === 1);
    if (c.k === 'l') { const l = this.at(c.o, c.n), f = this.col(c.v) as Float64Array, v = new Array<number[]>(c.n); for (let i = 0, p = 0; i < c.n; i++) { v[i] = Array.from(f.subarray(p, p + l[i])); p += l[i]; } return v; }
    return c.v;
  }
  rows<T>(name: Name): T[] {
    const t = this.head.tables[name], cols = Object.fromEntries(Object.entries(t.cols).map(([k, c]) => [k, this.col(c)])), at: Record<string, number> = {}, out = new Array<Row>(t.n), sh = t.s < 0 ? null : this.at(t.s, t.n); for (const k in cols) at[k] = 0;
    for (let i = 0; i < t.n; i++) { const r: Row = {}; for (const k of t.shapes[sh ? sh[i] : 0]) r[k] = cols[k][at[k]++]; out[i] = r; }
    return out as T[];
  }
  /** The map data the city was made from, as in plan.json. */
  plan(): unknown { return JSON.parse(new TextDecoder().decode(this.at(this.head.plan.o, this.head.plan.n))); }
  parts(): Part[] { const p = this.rows<Part>('parts'), v = this.at(this.head.veil.o, this.head.veil.n); for (let i = 0; i < p.length; i++) if (v[i]) VEIL.add(p[i]); return p; }
}
const stands = (p: Part) => !(p.solid === false || p.t === 'prism' || p.t === 'cone');
/** Catches what others add to a world. */
function derive(f: (w: ColliderWorld) => void): Collider[] { const l: Collider[] = []; f({ add: (c: Collider) => { l.push(c); } } as unknown as ColliderWorld); return l; }
/** The solids in the order getCity() adds them, which the numbers in ray hits rest on. first: parts that were there before the booths. */
const solids = (blocks: Bld[], parts: Part[], booths: Booth[], veg: Veg[], first: number): Collider[] => derive((col) => {
  let done = 0; const flush = (to: number) => { for (; done < to; done++) { const p = parts[done]; if (stands(p)) col.add({ t: p.t as Collider['t'], x: p.x, y: p.y, z: p.z, hx: p.hx, hy: p.hy, hz: p.hz, rot: p.rot, surf: MAT_SURF[p.mat], soft: p.soft }); } };
  for (const b of blocks) { const h = blockHeight(b); col.add({ t: 'box', x: b.x, y: LAND_Y + h / 2 - 0.5, z: b.z, hx: b.hx, hy: h / 2 + 0.5, hz: b.hz, rot: b.rot, surf: 'concrete' }); }
  roofSolids(blocks, LAND_Y, blockHeight, col); flush(first); for (const b of booths) boothSolid(b, col); flush(parts.length); addVegetationColliders(veg, col);
});
const lazy = <T,>(make: () => T) => { let v: T | undefined; return () => (v ??= make()); };
/** The city of a snapshot. Lists nobody asks for are never unpacked: a page keeps no parts and props, its worker has them. at: the distance fields, when they were worked out elsewhere; null = nobody here will ask. */
export function decodeCity(f: CityFile, at?: CityGround | null): City {
  sendPlan(() => f.plan());
  const ground = at ?? (at === null ? (null as unknown as CityGround) : new CityGround()), rows = <T,>(n: Name) => lazy(() => f.rows<T>(n)), booths = rows<Booth>('booths'), blocks = rows<Bld>('blocks'), veg = rows<Veg>('veg');
  if (!QUIET.length) QUIET.push(...f.rows<Quiet>('quiet'));
  const parts = lazy(() => f.parts()), props = rows<PropPlacement>('props'), doors = rows<Doorway>('doors'), loot = rows<LootSpot>('loot'), sum = f.head.solids;
  const col = lazy(() => { const l = solids(blocks(), f.parts(), booths(), veg(), sum.first), own = f.rows<Collider>('solids'), c = new ColliderWorld(ground); sum.differ.forEach((i, k) => { l[i] = own[k]; }); l.length = sum.n; for (const s of l) c.add(s); return c; });
  return { ground, get booths() { return booths(); }, get blocks() { return blocks(); }, get veg() { return veg(); }, get plan() { return getPlan(); }, get col() { return col(); }, get parts() { return parts(); }, get props() { return props(); }, get doors() { return doors(); }, get loot() { return loot(); } };
}
