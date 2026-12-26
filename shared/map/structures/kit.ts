/** Building kit: a local-frame emitter plus the parts every area shares (walls with openings, stairs, roofs, furniture). No three.js. */
import { mulberry32, type Rng } from '../../math';
import type { LootSpot, Mat, Part } from '../types';
import type { Terrain } from '../terrain';

/** A visual-only object drawn by the renderer: either a GLB prop or a procedural piece. Its collision, if any, comes from hidden Parts. */
export interface PropPlacement {
  k: string;
  x: number; y: number; z: number;
  rot: number;
  s: number;
  /** Piece parameters (sizes in metres, end points, variants). */
  a?: number[];
  m?: Mat;
  t?: string;
  tint?: number;
}

export interface Opt { solid?: boolean; soft?: boolean; tx?: number; tz?: number; tint?: number; text?: string; rot?: number }

/** A walk-through opening: centre on the wall line at floor height, unit normal pointing out. */
export interface Doorway { x: number; y: number; z: number; nx: number; nz: number; w: number; t: number; area: string }

export class Ctx {
  doors: Doorway[] = [];
  parts: Part[] = [];
  loot: LootSpot[] = [];
  keepOut: { x: number; z: number; r: number }[] = [];
  props: PropPlacement[] = [];
  rng: Rng = mulberry32(1);
  constructor(readonly terrain: Terrain) {}
}

/** Emitter with its own origin and yaw. y arguments are the bottom of the part, x/z its centre. */
export class K {
  readonly co: number;
  readonly si: number;
  constructor(readonly c: Ctx, readonly area: string, readonly ox: number, readonly oy: number, readonly oz: number, readonly rot = 0, public tint = 1) {
    this.co = Math.cos(rot); this.si = Math.sin(rot);
  }
  wx(x: number, z: number) { return this.ox + x * this.co + z * this.si; }
  wz(x: number, z: number) { return this.oz - x * this.si + z * this.co; }
  /** Child frame. */
  at(x: number, y: number, z: number, rot = 0, tint = this.tint) {
    return new K(this.c, this.area, this.wx(x, z), this.oy + y, this.wz(x, z), this.rot + rot, tint);
  }
  private push(t: Part['t'], x: number, y: number, z: number, sx: number, sy: number, sz: number, mat: Mat, o: Opt | undefined, solid: boolean) {
    const p: Part = { t, x: this.wx(x, z), y: this.oy + y + sy / 2, z: this.wz(x, z), hx: sx / 2, hy: sy / 2, hz: sz / 2, rot: this.rot + (o?.rot ?? 0), mat };
    if (!(o?.solid ?? solid)) p.solid = false;
    if (o?.soft) p.soft = true;
    if (o?.tx) p.tx = o.tx;
    if (o?.tz) p.tz = o.tz;
    if (o?.text) p.text = o.text;
    const tint = o?.tint !== undefined ? (o.tint < 0 ? o.tint : o.tint * this.tint) : this.tint;
    if (tint !== 1) p.tint = tint;
    this.c.parts.push(p);
    return p;
  }
  /** Solid box: centre x,z and bottom y; full sizes. */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, mat: Mat, o?: Opt) { return this.push('box', x, y, z, sx, sy, sz, mat, o, true); }
  /** Decoration box, never collides. */
  deco(x: number, y: number, z: number, sx: number, sy: number, sz: number, mat: Mat, o?: Opt) { return this.push('box', x, y, z, sx, sy, sz, mat, o, false); }
  /** Collider the renderer skips. */
  hide(x: number, y: number, z: number, sx: number, sy: number, sz: number, mat: Mat, o?: Opt) { return this.push('box', x, y, z, sx, sy, sz, mat, { ...o, tint: -1 }, true); }
  cyl(x: number, y: number, z: number, r: number, h: number, mat: Mat, o?: Opt) { return this.push('cyl', x, y, z, r * 2, h, r * 2, mat, o, true); }
  prism(x: number, y: number, z: number, sx: number, sy: number, sz: number, mat: Mat, o?: Opt) { return this.push('prism', x, y, z, sx, sy, sz, mat, o, false); }
  cone(x: number, y: number, z: number, r: number, h: number, mat: Mat, o?: Opt) { return this.push('cone', x, y, z, r * 2, h, r * 2, mat, o, false); }
  /** Wedge whose top rises along local +Z (after o.rot). */
  ramp(x: number, y: number, z: number, w: number, rise: number, run: number, mat: Mat, o?: Opt) { return this.push('ramp', x, y, z, w, rise, run, mat, o, true); }
  prop(k: string, x: number, y: number, z: number, rot = 0, s = 1, o?: { a?: number[]; m?: Mat; t?: string; tint?: number }) {
    const p: PropPlacement = { k, x: this.wx(x, z), y: this.oy + y, z: this.wz(x, z), rot: this.rot + rot, s, ...o };
    if (p.tint === undefined && this.tint !== 1) p.tint = this.tint;
    this.c.props.push(p);
    return p;
  }
  loot(x: number, y: number, z: number, tier: 1 | 2 | 3) { this.c.loot.push({ x: this.wx(x, z), y: this.oy + y, z: this.wz(x, z), tier, area: this.area }); }
  /** Register an opening whose outer face is at local (x,z), facing local +Z. The walk check drives a body through every one. */
  door(x: number, y: number, z: number, w: number, t = 0.22) { this.c.doors.push({ x: this.wx(x, z - t / 2), y: this.oy + y, z: this.wz(x, z - t / 2), nx: this.si, nz: this.co, w, t, area: this.area }); }
  keep(x: number, z: number, r: number) { this.c.keepOut.push({ x: this.wx(x, z), z: this.wz(x, z), r }); }
  /** Circles covering a rectangle. */
  keepRect(x: number, z: number, w: number, d: number, pad = 1) {
    const lo = Math.min(w, d), hi = Math.max(w, d), n = Math.max(1, Math.ceil(hi / lo)), seg = hi / n, r = Math.hypot(lo / 2, seg / 2) + pad;
    for (let i = 0; i < n; i++) { const q = -hi / 2 + seg * (i + 0.5); if (w >= d) this.keep(x + q, z, r); else this.keep(x, z + q, r); }
  }
  get r() { return this.c.rng; }
}

// ------------------------------------------------------------------ walls
export const T = 0.22; // wall thickness
export const HEAD = 2.3; // top of every opening above the floor
export const FH = 3; // floor to floor
export const SLAB = 0.2;

export interface Look {
  wall: Mat;
  trim: Mat; // sills, sunshades, cornices
  wood: Mat; // shutters and doors
  signs?: string[];
  awn?: Mat;
  /** Barred windows instead of open ones. */
  bars?: boolean;
  /** Skip the concrete sunshade over windows. */
  plain?: boolean;
}

/**
 * One storey of wall. The frame k sits on the outer face with +Z pointing out; the wall fills z in [-T, 0].
 * bays, left to right seen from outside: '.' blank, 'W' window, 'w' small high window, 'D' door, 'S' shop front, 'G' plain gap,
 * 'A' steel sliding window (open enough to climb through), 'X' closed shutters painted on a solid wall, 'O' round-headed niche, 'V' framed opening without shutters, 'C' doorway without a leaf.
 */
export function wall(k: K, width: number, y: number, h: number, bays: string, L: Look, t = T) {
  const n = bays.length, bw = width / n;
  const ops: { x: number; w: number; sill: number; c: string; i: number }[] = [];
  for (let i = 0; i < n; i++) {
    const c = bays[i], x = -width / 2 + bw * (i + 0.5);
    if (c === 'W') ops.push({ x, w: Math.min(1.25, bw - 0.5), sill: 0.95, c, i });
    else if (c === 'w') k.prop('win', x, y + 1.6, 0, 0, 1, { a: [0.7, 0.7, 0, L.plain ? 0 : 1], m: L.wood });
    else if (c === 'D') ops.push({ x, w: Math.min(1.45, bw - 0.24), sill: 0, c, i });
    else if (c === 'S') ops.push({ x, w: Math.min(2.7, bw - 0.36), sill: 0, c, i });
    else if (c === 'V') ops.push({ x, w: Math.min(1.3, bw - 0.35), sill: 0.95, c, i });
    else if (c === 'A') ops.push({ x, w: Math.min(1.6, bw - 0.35), sill: 0.9, c, i });
    else if (c === 'C') ops.push({ x, w: Math.min(1.4, bw - 0.2), sill: 0, c, i });
    else if (c === 'G') ops.push({ x, w: bw - 0.44, sill: 0, c, i });
    else if (c === 'X') k.prop('win', x, y + 0.95, 0, 0, 1, { a: [Math.min(1.2, bw - 0.5), 1.35, 0, L.plain ? 0 : 1], m: L.wood });
    else if (c === 'O') k.prop('niche', x, y + 0.5, 0, 0, 1, { a: [Math.min(1.1, bw - 0.4), 1.9], m: L.trim });
  }
  if (!ops.length) { k.box(0, y, -t / 2, width, h, t, L.wall); return; }
  if (h > HEAD + 0.02) k.box(0, y + HEAD, -t / 2, width, h - HEAD, t, L.wall);
  let x0 = -width / 2;
  // between doorways: one low strip under all the windows, then the piers standing on it
  const run = (x1: number) => {
    const ws = ops.filter((o) => o.sill && o.x > x0 && o.x < x1); if (x1 - x0 < 0.01) return;
    const lo = ws.length ? Math.min(...ws.map((o) => o.sill)) : HEAD;
    k.box((x0 + x1) / 2, y, -t / 2, x1 - x0, lo, t, L.wall);
    if (!ws.length) return;
    let q = x0;
    for (const e of [...ws.map((o) => [o.x - o.w / 2, o.x + o.w / 2, o.sill]), [x1, x1, lo]]) { if (e[0] - q > 0.01) k.box((e[0] + q) / 2, y + lo, -t / 2, e[0] - q, HEAD - lo, t, L.wall, e[0] - q < 0.37 ? { solid: false } : undefined); if (e[2] > lo + 0.01) k.box((e[0] + e[1]) / 2, y + lo, -t / 2, e[1] - e[0], e[2] - lo, t, L.wall); q = e[1]; }
  };
  for (const o of ops) {
    if (!o.sill) { run(o.x - o.w / 2); x0 = o.x + o.w / 2; k.door(o.x, y, 0, o.w, t); }
    if (o.c === 'V') k.prop('bare', o.x, y + o.sill, 0, 0, 1, { a: [o.w, HEAD - o.sill, t], m: L.trim });
    else if (o.c === 'A') { k.prop('sash', o.x, y + o.sill, 0, 0, 1, { a: [o.w, HEAD - o.sill, t, L.plain ? 0 : 1], m: L.wood }); if (L.bars) { k.prop('win', o.x, y + o.sill, 0, 0, 1, { a: [o.w, HEAD - o.sill, 2, 0, t], m: L.wood }); k.hide(o.x, y + o.sill, -t / 2, o.w, HEAD - o.sill, 0.06, 'metal', { soft: true }); } }
    else if (o.c === 'W' || o.c === 'w') {
      k.prop('win', o.x, y + o.sill, 0, 0, 1, { a: [o.w, HEAD - o.sill, L.bars || o.c === 'w' ? 2 : 1, L.plain ? 0 : 1, t], m: L.wood });
      if (L.bars) k.hide(o.x, y + o.sill, -t / 2, o.w, HEAD - o.sill, 0.06, 'metal', { soft: true });
    } else if (o.c === 'D') k.prop('door', o.x, y, 0, 0, 1, { a: [o.w, HEAD, t, (k.r() * 3) | 0], m: L.wood });
    else if (o.c === 'S') {
      const sg = L.signs?.shift();
      k.prop('shop', o.x, y, 0, 0, 1, { a: [o.w, HEAD, t, k.r()], m: L.wood });
      if (sg) k.deco(o.x, y + HEAD + 0.1, 0.09, Math.min(bw - 0.12, o.w + 0.5), 0.62, 0.1, 'signage', { text: sg });
      if (L.awn) awning(k.at(o.x, y + HEAD + 0.05, 0), Math.min(bw - 0.1, o.w + 0.4), L.awn);
    }
  }
  run(width / 2);
}

/** Cloth or tin awning hanging off a wall. */
export function awning(k: K, w: number, m: Mat, out = 1.35) { k.prop('awning', 0, 0, 0, 0, 1, { a: [w, out, 0.5], m }); }

/** Four walls of one storey. bays: front(+Z), back, left(-X), right(+X), each left to right from outside. */
export function storey(k: K, w: number, d: number, y: number, h: number, bays: [string, string, string, string], L: Look, t = T) {
  wall(k.at(0, 0, d / 2), w, y, h, bays[0], L, t);
  wall(k.at(0, 0, -d / 2, Math.PI), w, y, h, bays[1], L, t);
  wall(k.at(-w / 2, 0, 0, -Math.PI / 2), d - 2 * t, y, h, bays[2], L, t);
  wall(k.at(w / 2, 0, 0, Math.PI / 2), d - 2 * t, y, h, bays[3], L, t);
}

/** Slab in the frame's x-z rectangle [x0,x1]x[z0,z1] with one rectangular hole. */
export function slabHole(k: K, y: number, th: number, x0: number, x1: number, z0: number, z1: number, hx0: number, hx1: number, hz0: number, hz1: number, m: Mat, o?: Opt) {
  const b = (a: number, b2: number, c: number, d: number) => { if (b2 - a > 0.02 && d - c > 0.02) k.box((a + b2) / 2, y, (c + d) / 2, b2 - a, th, d - c, m, o); };
  b(x0, x1, z0, hz0); b(x0, x1, hz1, z1); b(x0, hx0, hz0, hz1); b(hx1, x1, hz0, hz1);
}

// ------------------------------------------------------------------ stairs
export const RUN = 4.3; // run of one 3 m flight (35 degrees)
/**
 * Free-standing zigzag stair, flights side by side, n flights of `rise`. Local: first flight on the left (-X lane) climbs toward +Z.
 * Total size 2*w+0.1 by run+2*land. Returns the height reached and which end (+1 = +Z) and lane it stops at.
 */
export function zigzag(k: K, n: number, rise: number, w: number, m: Mat, o: { run?: number; land?: number; frame?: Mat; rail?: boolean; lastLand?: boolean } = {}) {
  const run = o.run ?? rise / Math.tan(0.6), land = o.land ?? 1.3, x = w / 2 + 0.05;
  for (let i = 0; i < n; i++) {
    const up = i % 2 === 0, lx = up ? -x : x, y = i * rise;
    k.ramp(lx, y, 0, w, rise, run, m, { rot: up ? 0 : Math.PI, text: i ? '#flight' : '#steps' });
    if (o.rail !== false) k.prop('railslope', lx + (up ? -w / 2 : w / 2), y, up ? -run / 2 : run / 2, up ? 0 : Math.PI, 1, { a: [run, rise], m: o.frame ?? 'metal' });
    if (i < n - 1 || o.lastLand !== false) {
      const lz = (up ? 1 : -1) * (run / 2 + land / 2);
      k.box(0, y + rise - 0.12, lz, 2 * w + 0.1, 0.12, land, m);
      if (o.rail !== false) rail(k.at(0, y + rise, lz + (up ? 1 : -1) * (land / 2 - 0.04)), 2 * w + 0.1, o.frame ?? 'metal');
    }
  }
  const H = n * rise;
  if (o.frame) for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(sx * (w + 0.05), 0, sz * (run / 2 + land - 0.08), 0.14, H + 0.9, 0.14, o.frame);
  return { run, land, H, end: n % 2 ? 1 : -1 };
}

/** Waist-high railing along local X, centred. Solid but shoot-through. */
export function rail(k: K, len: number, m: Mat = 'metal', h = 0.95, kind = 0) {
  k.prop('rail', 0, 0, 0, 0, 1, { a: [len, h, kind], m });
  k.hide(0, 0, 0, len, h, 0.08, m, { soft: true });
}

/** Gable roof with overhang: ridge along local X. Two hidden wedges give it a walkable, bullet-proof body. */
export function gable(k: K, x: number, y: number, z: number, w: number, d: number, rise: number, m: Mat, o: { over?: number; end?: Mat; rot?: number; solid?: boolean } = {}) {
  const ov = o.over ?? 0.45, f = k.at(x, y, z, o.rot ?? 0);
  const sl = rise / (d / 2), H = rise + ov * sl;
  f.prism(0, -ov * sl, 0, w + ov * 2, H, d + ov * 2, m, { text: o.end ? '#' + o.end : undefined });
  if (o.end) f.prop('gable', 0, 0, 0, 0, 1, { a: [w, d, rise], m: o.end });
  if (o.solid !== false) {
    f.ramp(0, 0, d / 4, w, rise, d / 2, m, { tint: -1, rot: Math.PI });
    f.ramp(0, 0, -d / 4, w, rise, d / 2, m, { tint: -1 });
  }
}

/** Lean-to roof sheet: high edge at local -Z, falling toward +Z. Solid wedge, drawn as a thin sheet. */
export function leanto(k: K, x: number, y: number, z: number, w: number, d: number, drop: number, m: Mat, rot = 0) {
  k.at(x, y, z, rot).ramp(0, 0, 0, w, drop, d, m, { rot: Math.PI, text: '#sheet' });
}

export function post(k: K, x: number, y: number, z: number, h: number, m: Mat, s = 0.16, solid = true) { k.box(x, y, z, s, h, s, m, { solid }); }

// ------------------------------------------------------------------ props with colliders
/** Collider boxes for props: [cx, y, cz, sx, sy, sz] in prop space at scale 1. */
const BODY: Record<string, { b: number[][]; m: Mat; soft?: boolean }> = {
  table: { b: [[0, 0, 0, 1.5, 0.78, 0.8]], m: 'wood' },
  counter: { b: [[0, 0, 0, 2, 0.95, 0.6]], m: 'wood' },
  shelf: { b: [[0, 0, 0, 1.6, 1.9, 0.42]], m: 'wood' },
  bed: { b: [[0, 0, 0, 1.1, 0.5, 2]], m: 'wood' },
  bench: { b: [], m: 'wood' },
  desk: { b: [[0, 0, 0, 1.5, 0.78, 0.75]], m: 'wood' },
  sacks: { b: [[0, 0, 0, 1.7, 0.8, 1.1]], m: 'sandbag' },
  crate: { b: [[0, 0, 0, 1, 1, 1]], m: 'wood' },
  boxes: { b: [[0, 0, 0, 0.98, 0.95, 0.92]], m: 'wood' },
  barrel: { b: [[0, 0, 0, 0.6, 0.95, 0.6]], m: 'metal' },
  cage: { b: [], m: 'wood' },
  pickup: { b: [[0, 0.3, 0, 1.95, 0.75, 4.9], [0, 1.05, -0.35, 1.7, 0.75, 1.7]], m: 'metal' },
  truck: { b: [[0, 0.4, 0, 2.3, 0.8, 5.2], [0, 1.2, -1.5, 2.2, 1.6, 1.8]], m: 'metal' },
  sports: { b: [[0, 0.2, 0, 1.9, 0.7, 4.4], [0, 0.9, 0.1, 1.6, 0.5, 2]], m: 'metal' },
  wreck: { b: [[0, 0, 0, 2, 0.95, 4.7], [0, 0.95, 0.1, 1.7, 0.6, 2.2]], m: 'metalRust' },
  dumpster: { b: [[0, 0, 0, 2.1, 1.45, 1.15]], m: 'metal' },
  pipes: { b: [[0, 0, 0, 0.95, 0.9, 4.2]], m: 'metal' },
  tyres: { b: [[0, 0, 0, 0.7, 0.75, 0.7]], m: 'wood' },
  sofa: { b: [[0, 0, 0, 2.2, 0.5, 0.95]], m: 'wood' },
  generator: { b: [[0, 0, 0, 2.2, 1.35, 1]], m: 'metal' },
  tubewell: { b: [[0, 0, 0, 1.3, 0.16, 1.3], [0, 0.16, 0, 0.3, 0.9, 0.3]], m: 'concrete' },
  tank: { b: [[0, 0, 0, 1.15, 1.35, 1.15]], m: 'metal' },
  stove: { b: [[0, 0, 0, 1, 0.55, 0.7]], m: 'brick' },
  winch: { b: [[0, 0, 0, 2, 1.25, 1.4]], m: 'metal' },
  console: { b: [[0, 0, 0, 1.8, 1.15, 0.7]], m: 'metal' },
  rack: { b: [[0, 0, 0, 0.7, 2, 0.8]], m: 'metal' },
  locker: { b: [[0, 0, 0, 0.9, 1.85, 0.5]], m: 'metal' },
  cart: { b: [[0, 0, 0, 1.3, 0.8, 2.2]], m: 'wood' },
  rickshaw: { b: [[0, 0, 0, 1, 1.1, 2.3]], m: 'metal' },
  seat: { b: [[0, 0, 0, 1.1, 0.48, 1.25]], m: 'wood' },
  lever: { b: [[0, 0, 0, 2.2, 0.75, 0.6]], m: 'metal' },
  bricks: { b: [[0, 0, 0, 1.2, 0.95, 0.9]], m: 'brick' },
  drums: { b: [[0, 0, 0, 1.3, 0.95, 1.3]], m: 'metal' },
  basket: { b: [], m: 'bamboo' },
  trolley: { b: [[0, 0, 0, 1.1, 0.55, 1.9]], m: 'wood' },
  hay: { b: [], m: 'thatch' },
  sleepers: { b: [[0, 0, 0, 2.4, 0.8, 1.3]], m: 'wood' },
  machine: { b: [[0, 0, 0, 1.6, 1.5, 1.6]], m: 'metal' },
  plates: { b: [[0, 0, 0, 2.6, 0.55, 3.6]], m: 'metalRust' },
  chain: { b: [[0, 0, 0, 1.6, 0.6, 1.4]], m: 'metalRust' },
  jersey: { b: [[0, 0, 0, 2, 0.85, 0.5]], m: 'concrete' },
  cinder: { b: [[0, 0, 0, 1.4, 0.9, 0.9]], m: 'concrete' },
  copier: { b: [[0, 0, 0.35, 0.74, 0.98, 0.64]], m: 'metal' }, press: { b: [[0.05, 0, 0, 2.6, 1.35, 1.1]], m: 'metal' }, sewing: { b: [[0, 0, 0.28, 1, 0.76, 0.46]], m: 'wood' }, deg: { b: [[0, 0, 0, 0.88, 0.95, 0.88]], m: 'brick' }, chair: { b: [], m: 'wood' },
};
/** Place a prop together with its hidden collider. */
export function prop(k: K, name: string, x: number, y: number, z: number, rot = 0, s = 1, o?: { a?: number[]; m?: Mat; t?: string; tint?: number }) {
  k.prop(name, x, y, z, rot, s, o);
  const B = BODY[name];
  if (!B) return;
  const f = k.at(x, y, z, rot);
  for (const [cx, cy, cz, sx, sy, sz] of B.b) f.hide(cx * s, cy * s, cz * s, sx * s, sy * s, sz * s, B.m, { soft: B.soft });
}

/** Shipping container. open: cut end toward +Z, so it is a room; else a solid block. len 6 or 12. */
export function container(k: K, x: number, y: number, z: number, rot: number, len: 6 | 12, m: Mat, open = false) {
  const L = len === 6 ? 6.06 : 12.19, W = 2.44, H = 2.6, f = k.at(x, y, z, rot);
  f.prop('container', 0, 0, 0, 0, 1, { a: [W, H, L, open ? 1 : 0], m });
  if (!open) { f.hide(0, 0, 0, W, H, L, 'metal'); return; }
  f.hide(0, 0, 0, W, 0.16, L, 'metal'); f.hide(0, H - 0.1, 0, W, 0.1, L, 'metal');
  for (const s of [-1, 1]) f.hide(s * (W / 2 - 0.05), 0.16, 0, 0.1, H - 0.26, L, 'metal');
  f.hide(0, 0.16, -L / 2 + 0.05, W - 0.2, H - 0.26, 0.1, 'metal');
}

/** Plank ramp leaning on something: foot at local -Z end. */
export function plank(k: K, x: number, y: number, z: number, rot: number, rise: number, run: number, w = 1.2, m: Mat = 'wood') {
  k.at(x, y, z, rot).ramp(0, 0, 0, w, rise, run, m, { text: '#plank' });
}

export function sandbags(k: K, x: number, z: number, len: number, rot: number, h = 1.05, y = 0) {
  const f = k.at(x, y, z, rot);
  f.prop('bags', 0, 0, 0, 0, 1, { a: [len, h] });
  f.hide(0, 0, 0, len, h, 0.62, 'sandbag');
}

/** Market stall: posts, tarp, counter with goods. Open at the back (-Z). */
export function stall(k: K, x: number, z: number, rot: number, w: number, m: Mat, goods: number, y = 0) {
  const f = k.at(x, y, z, rot);
  f.prop('stall', 0, 0, 0, 0, 1, { a: [w, 2.1, goods], m });
  f.hide(0, 0, 0.45, w - 0.2, 0.85, 0.85, 'wood');
}

/** Utility pole; returns the world point wires hang from. */
export function pole(k: K, x: number, z: number, h = 7.5, lamp = 0, rot = 0, y = 0): [number, number, number] {
  k.prop('pole', x, y, z, rot, 1, { a: [h, lamp] });
  k.hide(x, y, z, 0.26, h, 0.26, 'concrete');
  return [k.wx(x, z), k.oy + y + h - 0.35, k.wz(x, z)];
}
export function wire(c: Ctx, a: [number, number, number], b: [number, number, number], sag = 0.6, n = 2) {
  c.props.push({ k: 'wire', x: a[0], y: a[1], z: a[2], rot: 0, s: 1, a: [b[0] - a[0], b[1] - a[1], b[2] - a[2], sag, n] });
}
/** Bare warm bulb; the light bake picks these up. */
export function bulb(k: K, x: number, y: number, z: number, drop = 0.35, power = 1) { k.prop('bulb', x, y, z, 0, 1, { a: [drop, power] }); }

// ------------------------------------------------------------------ round and arched work (drawn by pieces3.ts)
/** Angles run from local +Z toward +X (left to right seen from outside), radians. */
export interface ArcOpt { a0?: number; a1?: number; sides?: number; solid?: boolean; tint?: number }
const DOME_KINDS = ['hemi', 'onion', 'bulb', 'cone', 'bangla'], ARCH_KINDS = ['round', 'pointed', 'cusped', 'segment', 'flat'], PILLAR_KINDS = ['plain', 'tuscan', 'lotus', 'square', 'octagon'];
export type DomeKind = 'hemi' | 'onion' | 'bulb' | 'cone' | 'bangla';
export type ArchKind = 'round' | 'pointed' | 'cusped' | 'segment' | 'flat';
export type PillarKind = 'plain' | 'tuscan' | 'lotus' | 'square' | 'octagon';

/**
 * Many-sided round wall made of ordinary wall() bays, one character of `bays` per side: a tower or a bow front with real doors and windows.
 * r is the distance from the centre to the outer faces. A full circle unless a0 and a1 are given.
 */
export function ringWall(k: K, r: number, y: number, h: number, bays: string, L: Look, o: { a0?: number; a1?: number; t?: number } = {}) {
  const n = bays.length, a0 = o.a0 ?? 0, full = o.a1 === undefined, step = full ? (Math.PI * 2) / n : (o.a1! - a0) / n, w = 2 * r * Math.tan(step / 2);
  for (let i = 0; i < n; i++) { const a = a0 + (i + (full ? 0 : 0.5)) * step; wall(k.at(Math.sin(a) * r, 0, Math.cos(a) * r, a), w, y, h, bays[i], L, o.t ?? T); }
}

/** Smooth round wall, ring slab, kerb or drum shell between radii r0 and r1. Solid (as straight pieces) unless solid is false. */
export function tube(k: K, x: number, y: number, z: number, r0: number, r1: number, h: number, m: Mat, o: ArcOpt = {}) {
  const a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2, full = a1 - a0 > Math.PI * 2 - 1e-6, n = o.sides ?? Math.max(3, Math.round(((a1 - a0) / (Math.PI * 2)) * (r1 > 14 ? 64 : r1 > 5 ? 40 : 24)));
  k.prop('tube', x, y, z, 0, 1, { a: [r0, r1, h, a0, a1, n, full ? 0 : 1], m, tint: o.tint });
  if (o.solid === false) return;
  const q = Math.min(n, Math.max(3, Math.ceil(((a1 - a0) * r1) / Math.max(1.2, r1 * 0.32)))), st = (a1 - a0) / q, c = Math.cos(st / 2), out = r1 * (1 + c) * 0.5, inn = r0 * c;
  for (let i = 0; i < q; i++) { const a = a0 + (i + 0.5) * st, mid = (out + inn) / 2; k.hide(x + Math.sin(a) * mid, y, z + Math.cos(a) * mid, 2 * out * Math.tan(st / 2), h, Math.max(0.05, out - inn), m, { rot: a }); }
}

/** Solid round drum or pier. */
export function drum(k: K, x: number, y: number, z: number, r: number, h: number, m: Mat, o?: Opt) { return k.cyl(x, y, z, r, h, m, o); }

/** Dome standing on y. ribs draws raised ribs, finial 1 a gilt spire, 2 a spire with a crescent; inside also draws the ceiling. */
export function dome(k: K, x: number, y: number, z: number, r: number, h: number, m: Mat, o: { kind?: DomeKind; ribs?: number; finial?: 0 | 1 | 2; inside?: boolean; sides?: number; solid?: boolean; tint?: number } = {}) {
  const kind = o.kind ?? 'hemi'; k.prop('dome', x, y, z, 0, 1, { a: [r, h, DOME_KINDS.indexOf(kind), o.ribs ?? 0, o.finial ?? 0, o.inside ? 1 : 0, o.sides ?? 0], m, tint: o.tint });
  if (o.solid === false) return;
  const n = h > 2 ? 5 : 3; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; k.cyl(x, y + (i * h) / n, z, r * (kind === 'cone' ? 1 - t : Math.sqrt(1 - t * t)), h / n, m, { tint: -1 }); }
}

/**
 * Row of arches. The frame k sits on the outer face with +Z pointing out, like wall(); the wall fills z in [-t, 0], centred on x.
 * n openings with piers between them (half piers at the ends). Openings with sill 0 are walk-through and registered as doorways.
 */
export function arcade(k: K, width: number, y: number, h: number, n: number, m: Mat, o: { kind?: ArchKind; pier?: number; t?: number; sill?: number; spring?: number; crown?: number; trim?: Mat | false; doors?: boolean } = {}) {
  const kind = o.kind ?? 'round', bw = width / n, pier = o.pier ?? Math.max(0.3, bw * 0.22), t = o.t ?? 0.34, ow = bw - pier, sill = o.sill ?? 0, crown = o.crown ?? h - 0.4;
  const spring = Math.max(sill, o.spring ?? (kind === 'flat' ? crown : crown - Math.min((crown - sill) * 0.6, ow * (kind === 'segment' ? 0.22 : kind === 'round' ? 0.5 : 0.58))));
  if (ow < 0.2 || crown > h) throw new Error('arcade: openings do not fit');
  k.prop('arcade', 0, y, 0, 0, 1, { a: [width, h, n, pier, t, ARCH_KINDS.indexOf(kind), sill, spring, crown, o.trim === false ? 0 : 1], m, t: o.trim || undefined });
  for (let i = 0; i <= n; i++) { const c = -width / 2 + i * bw, x0 = Math.max(-width / 2, c - pier / 2), x1 = Math.min(width / 2, c + pier / 2); k.hide((x0 + x1) / 2, y, -t / 2, x1 - x0, h, t, m); }
  k.hide(0, y + crown, -t / 2, width, h - crown, t, m);
  if (sill > 0.01) k.hide(0, y, -t / 2, width, sill, t, m);
  else if (o.doors !== false && ow >= 1.1) for (let i = 0; i < n; i++) k.door(-width / 2 + (i + 0.5) * bw, y, 0, ow, t);
}

/** One column with base and capital, solid. r is the radius (half the side for 'square'). */
export function pillar(k: K, x: number, y: number, z: number, h: number, r: number, m: Mat, kind: PillarKind = 'tuscan', o: { solid?: boolean; tint?: number } = {}) {
  k.prop('pillar', x, y, z, 0, 1, { a: [h, r, PILLAR_KINDS.indexOf(kind)], m, tint: o.tint });
  if (o.solid !== false) k.hide(x, y, z, r * 1.9, h, r * 1.9, m);
}
/** n columns in a line along local X, centred, first and last at the ends. */
export function colonnade(k: K, width: number, y: number, h: number, n: number, r: number, m: Mat, kind: PillarKind = 'tuscan') { for (let i = 0; i < n; i++) pillar(k, n < 2 ? 0 : -width / 2 + (i * width) / (n - 1), y, 0, h, r, m, kind); }

/** Open pavilion on 4, 6 or 8 columns with an eave and a small roof. w is the distance across the flats, h the height of the columns. */
export function chhatri(k: K, x: number, y: number, z: number, w: number, h: number, m: Mat, o: { sides?: 4 | 6 | 8; roof?: 'dome' | 'flat' | 'pyramid' | 'bangla'; dome?: DomeKind; eave?: number; roofMat?: Mat; solid?: boolean; tint?: number } = {}) {
  const n = o.sides ?? 4, eave = o.eave ?? w * 0.16;
  k.prop('chhatri', x, y, z, 0, 1, { a: [w, h, n, ['dome', 'flat', 'pyramid', 'bangla'].indexOf(o.roof ?? 'dome'), eave, DOME_KINDS.indexOf(o.dome ?? 'onion')], m, t: o.roofMat, tint: o.tint });
  if (o.solid === false) return;
  const c = Math.max(0.07, w * 0.045), R = w / 2 / Math.cos(Math.PI / n) - c * 1.6;
  for (let i = 0; i < n; i++) { const a = Math.PI / n + (i / n) * Math.PI * 2; k.hide(x + Math.sin(a) * R, y, z + Math.cos(a) * R, c * 2.2, h, c * 2.2, m); }
  k.hide(x, y + h - 0.1, z, w + eave, 0.28, w + eave, m);
}

/** Barrel roof: length along local X, span along Z, springing at y. Solid as five steps, so it stops bullets and can be stood on. */
export function vault(k: K, x: number, y: number, z: number, len: number, span: number, rise: number, m: Mat, o: { t?: number; sides?: number; ends?: boolean; solid?: boolean; tint?: number } = {}) {
  const t = o.t ?? 0.16; k.prop('vault', x, y, z, 0, 1, { a: [len, span, rise, t, o.sides ?? 12, o.ends ? 1 : 0], m, tint: o.tint });
  if (o.solid === false) return;
  const R = (span * span) / (8 * rise) + rise / 2, n = 7, top = (q: number) => Math.sqrt(Math.max(0, R * R - q * q)) - R + rise;
  for (let i = 0; i < n; i++) { const a = -span / 2 + (i * span) / n, b = a + span / n, lo = Math.max(0, Math.min(top(a), top(b)) - t), hi = top((a + b) / 2); k.hide(x, y + lo, z + (a + b) / 2, len, Math.max(0.1, hi - lo), span / n, m); }
}

/**
 * Parts that need not be drawn from afar, because a 'hull' prop stands in for them there: everything pushed into ctx.parts since index `from`.
 * k.prop('hull', 0, 0, 0, 0, 1, { a: [width, depth, height, storeys, bays in front, bays at the side, stair house x or 99, foot], m: wall material }) draws the stand-in.
 */
export const VEIL = new WeakSet<Part>();
export const veil = (c: Ctx, from: number) => { for (let i = from; i < c.parts.length; i++) VEIL.add(c.parts[i]); };
