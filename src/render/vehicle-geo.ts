/**
 * The three-wheelers as geometry, built from code: the green CNG and the painted battery rickshaw, their wheels and handlebar,
 * and the jointed figure of a driver without weapons. Metres, origin on the ground in the middle, nose toward -Z.
 * One draw per batch: colour, metal, roughness and glow sit on the vertices, pictures come from the sheet in vehicle-art.ts.
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { HANDLE, VEH, WHEEL_R } from '../../shared/vehicle';
import { cellUv, type Cell } from './vehicle-art';

type P = [number, number, number];
interface Look { c: number | string; /** metal */ m?: number; /** roughness */ r?: number; /** own light */ g?: number; /** smoothing group, 0 = facets */ s?: number; t?: Cell; /** part of the picture: u0, v0, u1, v1 */ uv?: [number, number, number, number]; /** no dust */ clean?: boolean }
const L = (c: number | string, r = 0.6, m = 0, o: Partial<Look> = {}): Look => ({ c, r, m, ...o });

const GREEN = '#0b6b38', GREEN2 = '#0a5a30', TARP = '#17382a', RUBBER = '#151515', IRON = '#2b2d2c', DARK = '#1a1c1a', CHROME = '#c9cdd0';
const DUST = new THREE.Color('#8b7657');

class Shape {
  private pos: number[] = []; private col: number[] = []; private uv: number[] = []; private mat: number[] = []; private sg: number[] = [];
  get tris() { return this.pos.length / 9; }
  constructor(private dusty = 0.45) {}
  tri(a: P, b: P, c: P, o: Look, ua?: [number, number], ub?: [number, number], uc?: [number, number]) {
    const k = new THREE.Color(o.c), R = cellUv(o.t ?? 'white'), w = (R[0] + R[2]) / 2, h = (R[1] + R[3]) / 2;
    [a, b, c].forEach((p, i) => {
      this.pos.push(...p);
      const d = o.clean || o.g ? 0 : this.dusty * Math.min(1, Math.max(0, (0.75 - p[1]) / 0.6)), q = k.clone().lerp(DUST, d); this.col.push(q.r, q.g, q.b);
      const u = [ua, ub, uc][i]; this.uv.push(...(u ? [R[0] + (R[2] - R[0]) * u[0], R[1] + (R[3] - R[1]) * u[1]] : [w, h]));
      this.mat.push(o.m ?? 0, Math.min(1, (o.r ?? 0.6) + d * 0.35), o.g ?? 0, 0);
    });
    this.sg.push(o.s ?? 0);
  }
  /** Corners in order around the face, the first one is the lower left of the picture. */
  quad(a: P, b: P, c: P, d: P, o: Look) {
    const [u0, v0, u1, v1] = o.uv ?? [0, 0, 1, 1];
    if (o.t) { this.tri(a, b, c, o, [u0, v0], [u1, v0], [u1, v1]); this.tri(a, c, d, o, [u0, v0], [u1, v1], [u0, v1]); } else { this.tri(a, b, c, o); this.tri(a, c, d, o); }
  }
  /** Faces to build: any of l r (x) d u (y) f b (z). */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o: Look, f = 'lrdufb') {
    if (f.includes('f')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], o);
    if (f.includes('b')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], o);
    if (f.includes('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], o);
    if (f.includes('r')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], o);
    if (f.includes('u')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], o);
    if (f.includes('d')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], o);
  }
  /** Skin over rows of points. */
  loft(rows: P[][], o: Look) {
    const n = rows.length - 1, m = rows[0].length - 1, [u0, v0, u1, v1] = o.uv ?? [0, 0, 1, 1];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const U = (q: number) => u0 + ((u1 - u0) * q) / m, V = (q: number) => v0 + ((v1 - v0) * q) / n;
      const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], d = rows[i + 1][j];
      if (o.t) { this.tri(a, b, c, o, [U(j), V(i)], [U(j + 1), V(i)], [U(j + 1), V(i + 1)]); this.tri(a, c, d, o, [U(j), V(i)], [U(j + 1), V(i + 1)], [U(j), V(i + 1)]); } else { this.tri(a, b, c, o); this.tri(a, c, d, o); }
    }
  }
  /** Round bar through the points. */
  tube(path: P[], r: number | number[], n: number, o: Look, caps = false) {
    const rows: P[][] = [], t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
    path.forEach((p, i) => {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)]; t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      if (!i) u.set(0, 1, 0).cross(t).lengthSq() < 0.01 ? u.set(1, 0, 0) : u.normalize(); else u.addScaledVector(t, -u.dot(t)).normalize();
      v.crossVectors(t, u); const R = typeof r === 'number' ? r : r[i], row: P[] = [];
      for (let k = 0; k <= n; k++) { const q = (k / n) * Math.PI * 2, c = Math.cos(q) * R, s = Math.sin(q) * R; row.push([p[0] + u.x * c + v.x * s, p[1] + u.y * c + v.y * s, p[2] + u.z * c + v.z * s]); }
      rows.push(row);
    });
    this.loft(rows, o);
    if (caps) for (const i of [0, rows.length - 1]) for (let k = 1; k < n - 1; k++) this.tri(rows[i][0], rows[i][k], rows[i][k + 1], { ...o, s: 0 });
  }
  /** Body of revolution about the x axis: profile of [x, radius]. */
  wheel(prof: [number, number][], n: number, o: Look | ((i: number) => Look), cx = 0, cy = 0, cz = 0) {
    for (let i = 0; i < prof.length - 1; i++) {
      const rows = [prof[i], prof[i + 1]].map(([x, r]) => Array.from({ length: n + 1 }, (_, k): P => { const a = (k / n) * Math.PI * 2; return [cx + x, cy + Math.cos(a) * r, cz + Math.sin(a) * r]; }));
      this.loft(rows, typeof o === 'function' ? o(i) : o);
    }
  }
  /** Round lens or ball end looking along -z (or +z). */
  lens(x: number, y: number, z: number, r: number, depth: number, n: number, o: Look) {
    for (let k = 0; k < n; k++) { const a = (k / n) * 6.2832, b = ((k + 1) / n) * 6.2832; this.tri([x, y, z + depth], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], o); }
  }
  build(): THREE.BufferGeometry {
    const n = this.pos.length / 3, nor = new Float32Array(n * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), sum = new Map<string, THREE.Vector3>(), P0 = this.pos;
    const key = (i: number) => `${Math.round(P0[i * 3] * 2000)},${Math.round(P0[i * 3 + 1] * 2000)},${Math.round(P0[i * 3 + 2] * 2000)},${this.sg[(i / 3) | 0]}`, face: THREE.Vector3[] = [];
    for (let t = 0; t < n; t += 3) {
      a.fromArray(P0, t * 3); b.fromArray(P0, t * 3 + 3).sub(a); c.fromArray(P0, t * 3 + 6).sub(a); const f = new THREE.Vector3().crossVectors(b, c); face.push(f);
      if (this.sg[t / 3]) for (let i = 0; i < 3; i++) { const k = key(t + i), s = sum.get(k); if (s) s.add(f); else sum.set(k, f.clone()); }
    }
    for (let i = 0; i < n; i++) { a.copy(this.sg[(i / 3) | 0] ? sum.get(key(i))! : face[(i / 3) | 0]).normalize(); nor.set([a.x, a.y, a.z], i * 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('_mat', new THREE.Float32BufferAttribute(this.mat, 4));
    return mergeVertices(g, 1e-4);
  }
}

/** Runs a part for the left (-1) and the right (+1) side. */
const both = (f: (s: 1 | -1) => void) => { f(-1); f(1); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Side wall with a wheel arch cut into its lower edge. */
function wall(S: Shape, s: number, z0: number, z1: number, yb: number, yt: number, x: (y: number) => number, cz: number, cy: number, r: number, n: number, o: Look) {
  const zs: number[] = [z0]; for (let i = 0; i <= n; i++) zs.push(cz - r * Math.cos((i / n) * Math.PI)); zs.push(z1);
  const row = (f: (z: number) => number): P[] => zs.filter((z) => z >= z0 - 1e-6 && z <= z1 + 1e-6).map((z) => { const y = f(z); return [s * x(y), y, z]; });
  const low = (z: number) => { const d = r * r - (z - cz) ** 2; return Math.max(yb, d > 0 ? cy + Math.sqrt(d) : yb); };
  S.loft([row(low), row((z) => lerp(low(z), yt, 0.55)), row(() => yt)], o);
}
const tyre = (w: number, r: number): [number, number][] => [[-w * 0.5, r * 0.62], [-w * 0.5, r * 0.86], [-w * 0.3, r], [w * 0.3, r], [w * 0.5, r * 0.86], [w * 0.5, r * 0.62]];

export function wheelGeometry(k: 0 | 1): THREE.BufferGeometry {
  const S = new Shape(0.25), r = WHEEL_R[k], w = k ? 0.085 : 0.1, n = 14;
  S.wheel(tyre(w, r), n, L(RUBBER, 0.95, 0, { s: 1 }));
  const rim = k ? L('#d7dade', 0.32, 0.85) : L('#b9bdbb', 0.4, 0.7);
  both((s) => {
    S.wheel([[s * w * 0.42, r * 0.64], [s * w * 0.18, r * 0.5], [s * w * 0.3, r * 0.22], [s * w * 0.52, r * 0.18], [s * w * 0.52, 0.001]], n, (i) => ({ ...rim, s: i === 1 ? 2 : 0, c: i === 1 ? (k ? '#c8201f' : '#8f9492') : rim.c }));
    for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283, y = Math.cos(a) * r * 0.36, z = Math.sin(a) * r * 0.36; S.box(s * w * 0.24 - 0.012, s * w * 0.24 + 0.012, y - 0.016, y + 0.016, z - 0.016, z + 0.016, L(DARK, 0.7, 0.4), s > 0 ? 'rfbud' : 'lfbud'); }
  });
  return S.build();
}
/** Low version for the bodies that do not turn their wheels. */
function stillWheels(S: Shape, k: 0 | 1, n: number) {
  const d = VEH[k], r = WHEEL_R[k], w = k ? 0.085 : 0.1;
  for (const [x, z] of [[0, -d.axle], [-d.track, d.axle], [d.track, d.axle]]) S.wheel([[-w / 2, 0.001], [-w / 2, r * 0.55], [-w / 2, r], [w / 2, r], [w / 2, r * 0.55], [w / 2, 0.001]], n, (i) => (i === 0 || i === 4 ? L('#a5a9a7', 0.5, 0.5) : L(RUBBER, 0.95)), x, r, z);
}

// ------------------------------------------------------------------------------------------------ the CNG
/** Outline of the nose at one height: half width at the back, how far forward. */
const nose = (y: number, hw: number, zf: number, zb: number): P[] => [[-1, zb, 1], [-1, lerp(zb, zf, 0.36), 1], [-0.88, lerp(zb, zf, 0.74), 1], [-0.52, lerp(zb, zf, 0.95), 1], [0, zf, 1], [0.52, lerp(zb, zf, 0.95), 1], [0.88, lerp(zb, zf, 0.74), 1], [1, lerp(zb, zf, 0.36), 1], [1, zb, 1]].map(([u, z]) => [u * hw, y, z] as P);
const noseLow = (y: number, hw: number, zf: number, zb: number): P[] => [[-1, zb], [-0.8, lerp(zb, zf, 0.8)], [0, zf], [0.8, lerp(zb, zf, 0.8)], [1, zb]].map(([u, z]) => [u * hw, y, z] as P);
const arch = (z: number, hw: number, ys: number, yt: number, low: boolean): P[] => (low ? [[-1, 0], [-0.8, 0.8], [0, 1], [0.8, 0.8], [1, 0]] : [[-1, 0], [-0.985, 0.38], [-0.88, 0.7], [-0.62, 0.9], [0, 1], [0.62, 0.9], [0.88, 0.7], [0.985, 0.38], [1, 0]]).map(([u, v]) => [u * hw, lerp(ys, yt, v), z] as P);

function cng(lod: 0 | 1 | 2): [THREE.BufferGeometry, THREE.BufferGeometry | null] {
  const S = new Shape(), C = new Shape(0), low = lod > 0, N = low ? noseLow : nose, body = L(GREEN, 0.36, 0.12, { s: 1 }), trim = L(GREEN2, 0.45, 0.1), tarp = L(TARP, 0.92, 0, { s: 2, t: 'canvas', clean: true });
  // nose and cowl
  S.loft([N(0.34, 0.37, -1.0, -0.6), N(0.58, 0.5, -1.2, -0.6), N(0.82, 0.565, -1.22, -0.6), N(0.98, 0.585, -1.08, -0.62)], body);
  S.quad([-0.36, 0.34, -0.61], [0.36, 0.34, -0.61], [0.58, 0.97, -0.63], [-0.58, 0.97, -0.63], L('#0d3b22', 0.7)); // inside of the leg shield
  { const a = N(0.98, 0.585, -1.08, -0.62), m = a.length - 1; for (let i = 0; i < m; i++) S.tri(a[i], a[i + 1], [0, 1.0, -0.66], L('#131614', 0.75, 0, { clean: true })); }
  // floor, sill, driver's box
  S.box(-0.6, 0.6, 0.28, 0.355, -0.64, 1.27, L(DARK, 0.85), low ? 'lrub' : 'lrdub');
  S.box(-0.35, 0.35, 0.355, 0.6, -0.44, -0.02, L(GREEN2, 0.6), 'lrf');
  // back: low side walls with arches, tail
  const xs = (y: number) => 0.6 + 0.045 * Math.sin(Math.min(1, Math.max(0, (y - 0.25) / 0.7)) * Math.PI);
  both((s) => wall(S, s, 0.05, 1.18, 0.29, 0.78, xs, 1, 0.2, 0.275, low ? 4 : 9, body));
  S.loft([[-0.6, -0.5, 0.5, 0.6], [-0.645, -0.52, 0.52, 0.645], [-0.625, -0.5, 0.5, 0.625]].map((x, i) => x.map((q, j): P => [q, [0.29, 0.62, 1.02][i], j % 3 ? 1.31 : 1.18])), body);
  both((s) => S.quad([s * 0.622, 0.78, 0.92], [s * 0.622, 0.78, 1.18], [s * 0.62, 1.02, 1.18], [s * 0.6, 1.02, 0.98], body));
  S.box(-0.6, 0.6, 0.62, 0.66, 0.9, 1.29, L(DARK, 0.8), 'u');
  // soft top: roof, back curtain, quarters
  const st: [number, number, number, number][] = [[-0.8, 0.53, 1.47, 1.63], [-0.5, 0.585, 1.44, 1.715], [0.1, 0.61, 1.43, 1.735], [0.7, 0.61, 1.42, 1.72], [1.02, 0.605, 1.4, 1.66], [1.2, 0.59, 1.36, 1.54]];
  S.loft((low ? [st[0], st[1], st[3], st[5]] : st).map(([z, hw, a, b]) => arch(z, hw, a, b, low)), tarp);
  S.loft([[-0.6, -0.5, 0, 0.5, 0.6].map((x): P => [x, 1.0, Math.abs(x) > 0.55 ? 1.2 : 1.32]), [-0.6, -0.5, 0, 0.5, 0.6].map((x): P => [x, 1.3, Math.abs(x) > 0.55 ? 1.2 : 1.29]), arch(1.2, 0.59, 1.36, 1.54, true)], tarp);
  both((s) => S.loft([[[s * 0.612, 0.99, 0.98], [s * 0.605, 0.99, 1.2]], [[s * 0.612, 1.2, 0.76], [s * 0.605, 1.2, 1.2]], [[s * 0.61, 1.425, 0.66], [s * 0.592, 1.37, 1.2]]] as P[][], tarp));
  S.quad([-0.26, 1.13, 1.318], [0.26, 1.13, 1.318], [0.25, 1.31, 1.3], [-0.25, 1.31, 1.3], L('#ffffff', 0.25, 0.1, { t: 'window', clean: true }));
  // seats
  const vinyl = L('#5d1717', 0.5, 0, { t: 'seat', clean: true });
  const cushion = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o: Look) => { S.box(x0, x1, y0, y1, z0, z1, { ...o, t: undefined }, 'lrf'); S.quad([x0, y1, z1], [x1, y1, z1], [x1, y1 + 0.01, z0 + 0.03], [x0, y1 + 0.01, z0 + 0.03], o); };
  cushion(-0.34, 0.34, 0.6, 0.7, -0.46, -0.03, vinyl); cushion(-0.56, 0.56, 0.52, 0.7, 0.32, 0.84, vinyl);
  S.quad([-0.56, 0.68, 0.8], [0.56, 0.68, 0.8], [0.55, 1.2, 0.95], [-0.55, 1.2, 0.95], vinyl);
  S.box(-0.56, 0.56, 0.355, 0.52, 0.36, 0.4, L(DARK, 0.8), 'f');
  // windscreen frame and pillars
  const fr = L('#101211', 0.55, 0.2), bar = low ? 3 : 5;
  both((s) => {
    S.tube([[s * 0.565, 0.96, -1.0], [s * 0.525, 1.48, -0.8]], 0.024, bar, fr); S.tube([[s * 0.605, 0.78, 0.05], [s * 0.6, 1.44, 0.03]], 0.02, bar, fr);
    if (!low) S.tube([[s * 0.61, 0.78, 0.92], [s * 0.605, 1.42, 0.64]], 0.016, 4, fr);
  });
  S.quad([-0.44, 1.5, -0.815], [0.44, 1.5, -0.815], [0.43, 1.6, -0.79], [-0.43, 1.6, -0.79], L('#ffffff', 0.6, 0, { t: 'hire', uv: [1, 0, 0, 1], clean: true }));
  // lamps, plates, louvres
  S.lens(0, 0.83, -1.225, 0.095, -0.035, low ? 6 : 12, L('#fff3cf', 0.12, 0.1, { g: 0.35, clean: true }));
  S.quad([0.2, 0.4, 1.322], [-0.2, 0.4, 1.322], [-0.2, 0.5, 1.322], [0.2, 0.5, 1.322], L('#ffffff', 0.5, 0, { t: 'plate0', uv: [1, 0, 0, 1], clean: true }));
  S.quad([-0.38, 0.62, 1.325], [0.38, 0.62, 1.325], [0.38, 0.9, 1.322], [-0.38, 0.9, 1.322], L('#ffffff', 0.6, 0.3, { t: 'grill' }));
  both((s) => S.box(Math.min(s * 0.44, s * 0.56), Math.max(s * 0.44, s * 0.56), 0.5, 0.6, 1.29, 1.33, L('#c3150f', 0.25, 0, { g: 0.12, clean: true }), 'bdulr'));
  if (lod < 2) {
    S.quad([-0.17, 0.4, -1.13], [0.17, 0.4, -1.13], [0.17, 0.49, -1.2], [-0.17, 0.49, -1.2], L('#ffffff', 0.5, 0, { t: 'plate0', uv: [1, 0, 0, 1], clean: true }));
    both((s) => S.box(Math.min(s * 0.34, s * 0.44), Math.max(s * 0.34, s * 0.44), 0.78, 0.85, -1.19, -1.1, L('#ff8a1e', 0.3, 0, { g: 0.15, clean: true }), 'fudlr'));
    S.tube([[-0.58, 0.36, 1.3], [-0.55, 0.35, 1.36], [0.55, 0.35, 1.36], [0.58, 0.36, 1.3]], 0.022, bar, L(IRON, 0.5, 0.6));
  }
  if (!low) {
    S.wheel([[-0.02, 0.112], [0.02, 0.112]], 1, fr); // nothing visible, keeps the ring's place
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, b = ((i + 1) / 12) * 6.283, R = 0.112, r = 0.092; S.quad([Math.cos(a) * r, 0.83 + Math.sin(a) * r, -1.235], [Math.cos(b) * r, 0.83 + Math.sin(b) * r, -1.235], [Math.cos(b) * R, 0.83 + Math.sin(b) * R, -1.205], [Math.cos(a) * R, 0.83 + Math.sin(a) * R, -1.205], L(CHROME, 0.18, 0.95, { s: 3, clean: true })); }
    S.quad([-0.09, 1.02, -0.71], [0.09, 1.02, -0.71], [0.09, 1.12, -0.8], [-0.09, 1.12, -0.8], L('#ffffff', 0.4, 0, { t: 'dash', clean: true }));
    S.box(-0.1, 0.1, 0.99, 1.13, -0.86, -0.8, fr, 'lrfu');
    S.tube([[-0.36, 1.05, -1.03], [0.1, 1.22, -0.94]], 0.007, 3, fr); // wiper
    // mirrors, bumper, yellow line, step rubber, silencer
    both((s) => { S.tube([[s * 0.57, 1.0, -0.98], [s * 0.7, 1.12, -0.96]], 0.008, 4, fr); S.box(Math.min(s * 0.66, s * 0.78), Math.max(s * 0.66, s * 0.78), 1.1, 1.22, -0.985, -0.955, fr); S.quad([s * 0.67, 1.11, -0.954], [s * 0.77, 1.11, -0.954], [s * 0.77, 1.21, -0.954], [s * 0.67, 1.21, -0.954], L('#bcd0d6', 0.05, 0.9, { clean: true })); });
    S.tube([[-0.42, 0.44, -1.02], [-0.3, 0.46, -1.26], [0.3, 0.46, -1.26], [0.42, 0.44, -1.02]], 0.02, 6, L(CHROME, 0.25, 0.9));
    both((s) => { S.quad([s * 0.652, 0.66, 0.07], [s * 0.652, 0.66, 1.17], [s * 0.65, 0.7, 1.17], [s * 0.65, 0.7, 0.07], L('#f5c51c', 0.45, 0, { clean: true })); S.box(Math.min(s * 0.56, s * 0.64), Math.max(s * 0.56, s * 0.64), 0.27, 0.365, -0.6, 0.05, L(RUBBER, 0.9)); });
    S.tube([[0.2, 0.24, 1.0], [0.24, 0.23, 1.38]], 0.03, 7, L('#4a3b30', 0.7, 0.5), true);
    S.tube([[-0.58, 1.452, -0.52], [-0.6, 1.44, 0.1], [-0.6, 1.43, 0.7], [-0.6, 1.38, 1.18]], 0.014, 4, L('#0c1f17', 0.8)); S.tube([[0.58, 1.452, -0.52], [0.6, 1.44, 0.1], [0.6, 1.43, 0.7], [0.6, 1.38, 1.18]], 0.014, 4, L('#0c1f17', 0.8));
    both((s) => { for (const [a, b] of [[-0.02, -0.02], [-0.44, -0.44]]) S.tube([[s * 0.36, 0.36, a], [s * 0.36, 0.6, b]], 0.012, 3, L(IRON, 0.6, 0.4)); });
  }
  if (low) stillWheels(S, 0, lod === 1 ? 10 : 6);
  if (lod === 1) { both((s) => S.tube([[s * 0.05, 0.98, -0.8], [s * 0.3, 1.02, -0.68]], 0.016, 3, fr)); }
  // wire: doors for the passengers, a half door for the driver, the grille between them
  if (lod < 2) {
    const wire = L('#cfd6d2', 0.45, 0.4, { t: 'wire' }), rod = L('#9aa39f', 0.4, 0.6);
    both((s) => {
      C.quad([s * 0.628, 0.78, 0.09], [s * 0.628, 0.78, 0.76], [s * 0.622, 1.22, 0.76], [s * 0.622, 1.22, 0.09], { ...wire, uv: [0, 0, 0.62, 0.8] });
      C.quad([s * 0.6, 0.38, -0.58], [s * 0.615, 0.38, 0.0], [s * 0.61, 0.98, 0.0], [s * 0.6, 0.98, -0.58], { ...wire, uv: [0.4, 0, 1, 0.9] });
      if (!low) { S.tube([[s * 0.628, 0.78, 0.09], [s * 0.624, 1.22, 0.09], [s * 0.624, 1.22, 0.76], [s * 0.628, 0.78, 0.76]], 0.011, 4, rod); S.tube([[s * 0.603, 0.38, -0.58], [s * 0.603, 0.98, -0.58], [s * 0.612, 0.98, 0.0]], 0.011, 4, rod); }
    });
    C.quad([-0.58, 0.72, 0.03], [0.58, 0.72, 0.03], [0.57, 1.44, 0.03], [-0.57, 1.44, 0.03], wire);
  }
  return [S.build(), C.tris ? C.build() : null];
}
/** Fork, wheel cover and handlebar, around the pivot (front wheel centre at rest). */
export function frontGeometry(k: 0 | 1): THREE.BufferGeometry {
  const S = new Shape(0.3), r = WHEEL_R[k], z0 = -VEH[k].axle, [gx, gy, gz] = HANDLE[k], steel = L(k ? CHROME : IRON, 0.35, 0.8), grip = L(RUBBER, 0.9), at = (x: number, y: number, z: number): P => [x, y - r, z - z0];
  both((s) => S.tube([at(s * 0.075, r, z0), at(s * 0.075, r * 2.15, z0 + 0.06)], 0.018, 5, steel));
  // cover over the wheel
  const R = r + 0.055, o = k ? L('#c8201f', 0.3, 0.1, { s: 1 }) : L(GREEN, 0.36, 0.12, { s: 1 });
  S.loft(Array.from({ length: 8 }, (_, i) => { const a = 0.15 + (i / 7) * 2.75, y = Math.sin(a) * R, z = -Math.cos(a) * R; return [[-0.085, 0.9], [-0.06, 1], [0.06, 1], [0.085, 0.9]].map(([x, q]): P => [x, y * q, z * q]); }), o);
  // the column goes up to the middle of the bar, which is the axis of steering
  S.tube([at(0, r * 2.1, z0 + 0.06), at(0, gy - 0.02, gz - 0.01)], 0.02, 5, steel);
  const sweep = k ? 0.03 : 0.02;
  S.tube([at(-gx - 0.06, gy, gz + sweep), at(-gx * 0.45, gy + 0.01, gz - 0.02), at(0, gy, gz - 0.03), at(gx * 0.45, gy + 0.01, gz - 0.02), at(gx + 0.06, gy, gz + sweep)], 0.013, 6, steel);
  both((s) => {
    S.tube([at(s * (gx - 0.06), gy, gz + sweep * 0.7), at(s * (gx + 0.075), gy, gz + sweep * 1.1)], 0.021, 7, grip, true);
    S.tube([at(s * (gx - 0.08), gy - 0.005, gz - 0.02), at(s * (gx - 0.02), gy - 0.01, gz - 0.06), at(s * (gx + 0.07), gy - 0.012, gz - 0.055)], 0.007, 4, L(CHROME, 0.3, 0.8));
  });
  if (k) {
    S.box(-0.1, 0.1, gy - 0.05 - r, gy + 0.03 - r, gz - 0.13 - z0, gz - 0.05 - z0, L('#1b2f86', 0.4, 0.1)); S.quad(at(-0.07, gy + 0.032, gz - 0.06), at(0.07, gy + 0.032, gz - 0.06), at(0.07, gy + 0.034, gz - 0.125), at(-0.07, gy + 0.034, gz - 0.125), L('#ffffff', 0.4, 0, { t: 'dash', clean: true }));
    both((s) => { S.tube([at(s * gx * 0.6, gy + 0.01, gz - 0.02), at(s * (gx + 0.05), gy + 0.17, gz - 0.06)], 0.006, 4, steel); S.box(s * (gx + 0.05) - 0.055, s * (gx + 0.05) + 0.055, gy + 0.16 - r, gy + 0.24 - r, gz - 0.085 - z0, gz - 0.065 - z0, L(DARK, 0.5)); });
  }
  return S.build();
}
/** Pivot of the steering in the vehicle, and its axis. */
export function steerAxis(k: 0 | 1) {
  const p = new THREE.Vector3(0, WHEEL_R[k], -VEH[k].axle), [, y, z] = HANDLE[k];
  return { p, axis: new THREE.Vector3(0, y, z).sub(p).normalize() };
}

// ------------------------------------------------------------------------------------------------ the battery rickshaw
export const PAINTS = 3;
const PAINT: { a: string; b: string; seat: string; roof: string }[] = [
  { a: '#1a4fb4', b: '#ffd21f', seat: '#b3201c', roof: '#c8201f' }, { a: '#c8201f', b: '#ffd21f', seat: '#1b3f8f', roof: '#0f8a4a' }, { a: '#0f8a4a', b: '#ff8a1e', seat: '#7a1f5c', roof: '#1a4fb4' },
];
function ebike(lod: 0 | 1 | 2, paint: number): [THREE.BufferGeometry, THREE.BufferGeometry | null] {
  const S = new Shape(0.4), C = new Shape(0), low = lod > 0, T = PAINT[paint], N = low ? noseLow : nose, a = L(T.a, 0.3, 0.1, { s: 1 }), b = L(T.b, 0.35, 0.05), chrome = L(CHROME, 0.22, 0.95), vinyl = L(T.seat, 0.45, 0, { t: 'seat', clean: true }), pic = (t: Cell, uv?: Look['uv']): Look => L('#ffffff', 0.4, 0, { t, uv });
  // front shield
  S.loft([N(0.36, 0.34, -1.06, -0.66), N(0.62, 0.4, -1.24, -0.68), N(0.88, 0.42, -1.22, -0.7), N(1.0, 0.4, -1.1, -0.74)], a);
  S.quad([-0.34, 0.36, -0.665], [0.34, 0.36, -0.665], [0.4, 0.99, -0.735], [-0.4, 0.99, -0.735], b);
  { const q = N(1.0, 0.4, -1.1, -0.74); for (let i = 0; i < q.length - 1; i++) S.tri(q[i], q[i + 1], [0, 1.015, -0.8], b); }
  S.quad([0.2, 0.47, -1.245], [-0.2, 0.47, -1.245], [-0.21, 0.74, -1.262], [0.21, 0.74, -1.262], pic('front', [1, 0, 0, 1]));
  S.lens(0, 0.88, -1.235, 0.085, -0.04, low ? 6 : 12, L('#fff3cf', 0.12, 0.1, { g: 0.35, clean: true }));
  // chassis and floor
  S.box(-0.5, 0.5, 0.33, 0.395, -0.7, 1.3, L('#30343a', 0.7, 0.3), low ? 'lrub' : 'lrdub');
  if (!low) S.box(-0.34, 0.34, 0.2, 0.33, 0.0, 0.84, L(DARK, 0.8), 'lrdfb');
  // the driver's bench, back to back with the small seat behind him
  S.box(-0.42, 0.42, 0.395, 0.62, -0.6, -0.12, a, 'lrfb'); S.box(-0.4, 0.4, 0.395, 0.62, 0.0, 0.3, a, 'lrfb');
  const cushion = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => { S.box(x0, x1, y0, y1, z0, z1, { ...vinyl, t: undefined }, 'lrfb'); S.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], vinyl); };
  cushion(-0.43, 0.43, 0.62, 0.72, -0.62, -0.12); cushion(-0.42, 0.42, 0.62, 0.73, -0.01, 0.34); cushion(-0.48, 0.48, 0.62, 0.74, 0.56, 1.06);
  S.quad([-0.42, 0.74, -0.1], [0.42, 0.74, -0.1], [0.42, 1.12, -0.05], [-0.42, 1.12, -0.05], vinyl); S.quad([-0.42, 0.74, 0.0], [0.42, 0.74, 0.0], [0.42, 1.12, -0.04], [-0.42, 1.12, -0.04], vinyl);
  S.quad([-0.48, 0.74, 1.02], [0.48, 0.74, 1.02], [0.48, 1.2, 1.12], [-0.48, 1.2, 1.12], vinyl);
  // painted sides with arches, painted back
  const xs = () => 0.532, arc = low ? 4 : 8;
  both((s) => {
    wall(S, s, 0.52, 1.28, 0.34, 0.6, xs, 1.02, 0.235, 0.3, arc, a);
    S.quad([s * 0.534, 0.6, s > 0 ? 1.28 : 0.52], [s * 0.534, 0.6, s > 0 ? 0.52 : 1.28], [s * 0.534, 0.84, s > 0 ? 0.52 : 1.28], [s * 0.534, 0.84, s > 0 ? 1.28 : 0.52], pic('side'));
    S.quad([s * 0.535, 0.395, s > 0 ? 0.32 : -0.62], [s * 0.535, 0.395, s > 0 ? -0.62 : 0.32], [s * 0.5, 0.6, s > 0 ? -0.6 : 0.3], [s * 0.5, 0.6, s > 0 ? 0.3 : -0.6], pic('border', [0, 0, 0.5, 1]));
  });
  S.box(-0.532, 0.532, 0.34, 0.48, 1.24, 1.3, a, 'b'); S.quad([-0.532, 0.46, 1.302], [0.532, 0.46, 1.302], [0.532, 1.14, 1.302], [-0.532, 1.14, 1.302], pic('back'));
  both((s) => S.quad([s * 0.532, 0.84, 1.1], [s * 0.532, 0.84, 1.3], [s * 0.532, 1.14, 1.3], [s * 0.53, 1.14, 1.14], a)); S.box(-0.532, 0.532, 1.14, 1.165, 1.12, 1.305, b, 'ubf');
  S.quad([0.17, 0.355, 1.304], [-0.17, 0.355, 1.304], [-0.17, 0.445, 1.304], [0.17, 0.445, 1.304], L('#ffffff', 0.5, 0, { t: 'plate1', uv: [1, 0, 0, 1], clean: true }));
  both((s) => S.box(Math.min(s * 0.4, s * 0.51), Math.max(s * 0.4, s * 0.51), 0.36, 0.44, 1.29, 1.325, L('#c3150f', 0.25, 0, { g: 0.12, clean: true }), 'bdulr'));
  // posts and roof
  const bar = low ? 3 : 6;
  both((s) => { S.tube([[s * 0.39, 0.98, -1.0], [s * 0.47, 1.36, -0.92], [s * 0.5, 1.74, -0.82]], 0.016, bar, chrome); S.tube([[s * 0.505, 0.4, 0.42], [s * 0.505, 1.76, 0.42]], 0.015, bar, chrome); S.tube([[s * 0.515, 1.14, 1.24], [s * 0.505, 1.76, 1.26]], 0.015, bar, chrome); });
  const rf = (z: number, y: number): P[] => (low ? [-0.56, 0, 0.56] : [-0.565, -0.5, -0.25, 0, 0.25, 0.5, 0.565]).map((x): P => [x, y + 0.075 * (1 - (x / 0.565) ** 2) - (Math.abs(x) > 0.55 ? 0.012 : 0), z]);
  S.loft([rf(-0.98, 1.735), rf(-0.85, 1.775), rf(1.25, 1.775), rf(1.36, 1.74)], L(T.roof, 0.4, 0.05, { s: 2, clean: true }));
  S.quad([-0.56, 1.765, 1.35], [0.56, 1.765, 1.35], [0.56, 1.765, -0.96], [-0.56, 1.765, -0.96], pic('hood')); // ceiling
  both((s) => S.quad([s * 0.568, 1.68, s > 0 ? 1.36 : -0.97], [s * 0.568, 1.68, s > 0 ? -0.97 : 1.36], [s * 0.568, 1.77, s > 0 ? -0.97 : 1.36], [s * 0.568, 1.77, s > 0 ? 1.36 : -0.97], pic('border')));
  S.quad([0.568, 1.68, -0.975], [-0.568, 1.68, -0.975], [-0.568, 1.77, -0.975], [0.568, 1.77, -0.975], pic('border', [0, 0, 0.5, 1])); S.quad([-0.568, 1.68, 1.365], [0.568, 1.68, 1.365], [0.568, 1.77, 1.365], [-0.568, 1.77, 1.365], pic('border', [0, 0, 0.5, 1]));
  if (lod < 2) {
    // tassels all round
    const fr = L('#ffffff', 0.7, 0, { t: 'fringe', clean: true }), y0 = 1.565, y1 = 1.685;
    both((s) => { C.quad([s * 0.57, y0, -0.97], [s * 0.57, y0, 0.2], [s * 0.57, y1, 0.2], [s * 0.57, y1, -0.97], fr); C.quad([s * 0.57, y0, 0.2], [s * 0.57, y0, 1.36], [s * 0.57, y1, 1.36], [s * 0.57, y1, 0.2], fr); });
    C.quad([-0.57, y0, -0.977], [0.57, y0, -0.977], [0.57, y1, -0.977], [-0.57, y1, -0.977], fr); C.quad([-0.57, y0, 1.367], [0.57, y0, 1.367], [0.57, y1, 1.367], [-0.57, y1, 1.367], fr);
    // side rails and the bar of the windscreen
    both((s) => S.tube([[s * 0.505, 0.98, 0.42], [s * 0.53, 1.0, 0.8], [s * 0.52, 1.1, 1.14]], 0.013, bar, chrome));
    S.tube([[-0.47, 1.36, -0.92], [0.47, 1.36, -0.92]], 0.011, bar, chrome);
  }
  if (!low) {
    for (let i = 0; i < 12; i++) { const p = (i / 12) * 6.283, q = ((i + 1) / 12) * 6.283, R = 0.102, r = 0.083; S.quad([Math.cos(p) * r, 0.88 + Math.sin(p) * r, -1.245], [Math.cos(q) * r, 0.88 + Math.sin(q) * r, -1.245], [Math.cos(q) * R, 0.88 + Math.sin(q) * R, -1.215], [Math.cos(p) * R, 0.88 + Math.sin(p) * R, -1.215], { ...chrome, s: 3, clean: true }); }
    S.tube([[-0.4, 0.42, -1.0], [-0.3, 0.44, -1.29], [0.3, 0.44, -1.29], [0.4, 0.42, -1.0]], 0.018, 6, chrome);
    both((s) => S.box(Math.min(s * 0.26, s * 0.34), Math.max(s * 0.26, s * 0.34), 0.84, 0.91, -1.2, -1.12, L('#ff8a1e', 0.3, 0, { g: 0.15, clean: true }), 'fudlr'));
    // paper flowers over the windscreen
    for (let i = 0; i < 7; i++) { const x = -0.45 + i * 0.15, y = 1.69, z = -0.985, c = ['#ff5c9d', '#ffd21f', '#fff6e2', '#ff8a1e'][i % 4], r = 0.036; for (const [p, q] of [[[r, 0], [0, r]], [[0, r], [-r, 0]], [[-r, 0], [0, -r]], [[0, -r], [r, 0]]]) S.tri([x, y, z - 0.03], [x + p[0], y + p[1], z], [x + q[0], y + q[1], z], L(c, 0.8, 0, { clean: true })); }
    both((s) => S.box(Math.min(s * 0.5, s * 0.57), Math.max(s * 0.5, s * 0.57), 0.335, 0.375, -0.2, 0.5, L(CHROME, 0.4, 0.8), 'lrud')); // steps
  }
  if (low) stillWheels(S, 1, lod === 1 ? 10 : 6);
  if (lod === 1) both((s) => S.tube([[0, 1.0, -0.88], [s * 0.34, 1.04, -0.78]], 0.016, 3, chrome));
  return [S.build(), C.tris ? C.build() : null];
}

/** [body, wire and tassels] for a kind, paint and level of detail. */
export const bodyGeometry = (k: 0 | 1, lod: 0 | 1 | 2, paint = 0) => (k ? ebike(lod, paint) : cng(lod));

/** Flames and brake lamps that light up. */
export function brakeGeometry(k: 0 | 1): THREE.BufferGeometry {
  const S = new Shape(0), z = k ? 1.328 : 1.334, [a, b, y0, y1] = k ? [0.41, 0.5, 0.37, 0.43] : [0.45, 0.55, 0.51, 0.59];
  both((s) => S.quad([s * a, y0, z], [s * b, y0, z], [s * b, y1, z], [s * a, y1, z], L('#ff3a20', 0.4, 0, { g: 1 })));
  return S.build();
}

// ------------------------------------------------------------------------------------------------ a man without weapons
export const CIV = { hip: 0.92, thigh: 0.43, shin: 0.42, chest: 0.5, shoulder: 0.19, upper: 0.29, fore: 0.27 };
/** Pieces, each hanging from its own joint at the origin along -Y; the trunk stands on the hips. White parts take the shirt colour. */
export function civGeometry(): Record<'trunk' | 'head' | 'thigh' | 'shin' | 'upper' | 'fore', THREE.BufferGeometry> {
  const SKIN = '#8a5a3c', cloth = L('#ffffff', 0.9, 0, { s: 1 }), skin = L(SKIN, 0.65, 0, { s: 1, clean: true }), hair = L('#14110f', 0.7, 0, { s: 2, clean: true });
  const ring = (y: number, rx: number, rz: number, z = 0, n = 8): P[] => Array.from({ length: n + 1 }, (_, i): P => { const a = (i / n) * 6.2832; return [Math.sin(a) * rx, y, z - Math.cos(a) * rz]; });
  const T = new Shape(0); T.loft([ring(-0.06, 0.155, 0.11), ring(0.1, 0.15, 0.105), ring(0.32, 0.185, 0.12, -0.005), ring(0.46, 0.18, 0.1), ring(0.52, 0.07, 0.065)], cloth); T.loft([ring(0.5, 0.055, 0.055), ring(0.6, 0.05, 0.05, -0.012)], skin);
  const H = new Shape(0); H.loft([ring(0, 0.045, 0.05, -0.02), ring(0.05, 0.072, 0.085, -0.02), ring(0.13, 0.08, 0.1, -0.005), ring(0.2, 0.07, 0.085), ring(0.235, 0.02, 0.03)], skin);
  H.loft([ring(0.115, 0.083, 0.07, 0.035), ring(0.17, 0.087, 0.1, 0.006), ring(0.225, 0.072, 0.086, 0.002), ring(0.25, 0.015, 0.02)], hair); H.tri([0, 0.12, -0.124], [0.016, 0.08, -0.1], [-0.016, 0.08, -0.1], skin);
  const G = new Shape(0); G.tube([[0, 0.02, 0], [0, -0.2, 0], [0, -CIV.thigh, 0]], [0.085, 0.076, 0.056], 7, cloth);
  const B = new Shape(0); B.tube([[0, 0.02, 0], [0, -0.16, 0.012], [0, -CIV.shin + 0.05, 0]], [0.057, 0.055, 0.05], 7, cloth); B.tube([[0, -CIV.shin + 0.06, 0], [0, -CIV.shin, 0]], 0.036, 6, skin); B.box(-0.042, 0.042, -CIV.shin - 0.075, -CIV.shin, -0.16, 0.06, L('#3b2a1e', 0.8));
  const U = new Shape(0); U.tube([[0, 0.03, 0], [0, -0.14, 0], [0, -0.19, 0]], [0.06, 0.052, 0.055], 7, cloth); U.tube([[0, -0.18, 0], [0, -CIV.upper, 0]], [0.04, 0.036], 6, skin);
  const F = new Shape(0); F.tube([[0, 0.01, 0], [0, -0.12, 0], [0, -CIV.fore, 0]], [0.037, 0.034, 0.025], 6, skin); F.box(-0.02, 0.02, -CIV.fore - 0.09, -CIV.fore + 0.01, -0.035, 0.035, skin);
  return { trunk: T.build(), head: H.build(), thigh: G.build(), shin: B.build(), upper: U.build(), fore: F.build() };
}
