/** Source models, bodies and garments for dev/people-build.ts. Cloth is lofted or draped around a slice of the body, so it always fits. */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { B, EXTRAS, NB, OPT, RIGS, SLOT, type LookId, type SlotName } from '../src/render/city/people-rig';
import { BVH, clamp, creased, Fit, Glb, lerp, occlusion, rad, simplify, smooth, Soup, V, type Skin, type V3 } from './people-build-mesh';

const S = SLOT;
let ASSETS = '';
// ------------------------------------------------------------------ source models
interface Src { j: any; acc(i: number): ArrayLike<number>; bind: Record<string, THREE.Matrix4>; joints: string[] } // eslint-disable-line @typescript-eslint/no-explicit-any
const files = new Map<string, Src>();
function open(f: string): Src {
  let s = files.get(f); if (s) return s;
  const j = JSON.parse(fs.readFileSync(path.join(ASSETS, f + '.gltf'), 'utf8')), bufs = j.buffers.map((b: { uri: string }) => Buffer.from(b.uri.split(',')[1], 'base64'));
  const acc = (i: number) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = ({ SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 } as Record<string, number>)[a.type], T = ({ 5126: Float32Array, 5123: Uint16Array, 5121: Uint8Array, 5125: Uint32Array } as unknown as Record<number, Float32ArrayConstructor>)[a.componentType], b = bufs[v.buffer], o = b.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new T(b.buffer.slice(o, o + a.count * n * T.BYTES_PER_ELEMENT)); };
  const sk = j.skins[0], ib = acc(sk.inverseBindMatrices), bind: Record<string, THREE.Matrix4> = {}, joints: string[] = sk.joints.map((k: number) => j.nodes[k].name);
  joints.forEach((n, i) => (bind[n] = new THREE.Matrix4().fromArray(ib, i * 16).invert()));
  files.set(f, (s = { j, acc, bind, joints })); return s;
}
const jointAt = (s: Src, n: string) => { const e = s.bind[n].elements; return V(-e[12], e[13], -e[14]); };
const boneOf = (n: string): number => {
  const m = /^(.*)\.([LR])$/.exec(n); if (!m) return ({ Root: B.Hips, Body: B.Hips, Hips: B.Hips, Abdomen: B.Spine, Torso: B.Chest, Chest: B.Chest, Neck: B.Neck, Head: B.Head } as Record<string, number>)[n] ?? B.Hips;
  const l = m[2] === 'L', b = m[1]; if (b === 'Shoulder') return l ? B.ClavL : B.ClavR; if (b === 'UpperArm') return l ? B.ArmL : B.ArmR; if (b === 'LowerArm') return l ? B.ForeL : B.ForeR; if (b === 'UpperLeg') return l ? B.ThighL : B.ThighR; if (b === 'LowerLeg') return l ? B.ShinL : B.ShinR; if (b === 'Foot' || b === 'PT') return l ? B.FootL : B.FootR; return l ? B.HandL : B.HandR;
};
/** The packs have flat hands: let the fingers hang a little bent. */
const CURL: Record<string, number[]> = { Index: [0, 22, 28, 18], Middle: [0, 25, 30, 20], Ring: [0, 28, 32, 20], Pinky: [0, 31, 34, 20] };
/** ... and spread: bring them side by side (metres across the hand), the thumb along the palm. */
const CLOSE: Record<string, number> = { Index: -0.0085, Middle: 0, Ring: 0.0065, Pinky: 0.0125 };
function relax(s: Src): (p: V3, w: [string, number][]) => V3 {
  const M = new Map<string, THREE.Matrix4>();
  for (const side of ['L', 'R']) for (const f in CURL) { let acc = new THREE.Matrix4(); for (let i = 1; i <= 4; i++) { const n = `${f}${i}.${side}`; if (!s.bind[n]) continue; const e = s.bind[n].elements, r = new THREE.Matrix4().makeTranslation(e[12], e[13], e[14]).multiply(new THREE.Matrix4().makeRotationZ(rad(side === 'L' ? -CURL[f][i - 1] : CURL[f][i - 1]))).multiply(new THREE.Matrix4().makeTranslation(-e[12], -e[13], -e[14])); acc = acc.clone().multiply(r); M.set(n, new THREE.Matrix4().makeTranslation(0, 0, CLOSE[f] * (i === 1 ? 0.45 : 1)).multiply(acc)); } }
  for (const side of ['L', 'R']) { const a = s.bind[`Thumb1.${side}`]; if (!a) continue; const g = side === 'L' ? 1 : -1, b = s.bind[`Thumb2.${side}`].elements, about = (e: number[], m: THREE.Matrix4) => new THREE.Matrix4().makeTranslation(e[12], e[13], e[14]).multiply(m).multiply(new THREE.Matrix4().makeTranslation(-e[12], -e[13], -e[14])), r1 = about(a.elements, new THREE.Matrix4().makeRotationY(rad(16) * g)), r2 = r1.clone().multiply(about(b, new THREE.Matrix4().makeRotationY(rad(26) * g))); M.set(`Thumb1.${side}`, r1.clone()); M.set(`Thumb2.${side}`, r2); for (const i of [3, 4]) M.set(`Thumb${i}.${side}`, r2); }
  const q = V(); return (p, w) => { const o = V(); let t = 0; for (const [n, x] of w) { q.copy(p); const m = M.get(n); if (m) q.applyMatrix4(m); o.addScaledVector(q, x); t += x; } return t ? o.divideScalar(t) : p; };
}
/** Parts of a source model: want maps "part/material" (part by the end of its node name) to a slot; everything else is left out. */
function take(f: string, want: Record<string, number>): Soup {
  const s = open(f), o = new Soup(), fix = relax(s), used = new Set<string>();
  for (const nd of s.j.nodes) { if (nd.mesh === undefined) continue;
    for (const pr of s.j.meshes[nd.mesh].primitives) {
      const key = Object.keys(want).find((k) => { const [a, b] = k.split('/'); return nd.name.endsWith(a) && s.j.materials[pr.material].name === b; }); if (!key) continue; used.add(key);
      const P = s.acc(pr.attributes.POSITION), Jn = s.acc(pr.attributes.JOINTS_0), W = s.acc(pr.attributes.WEIGHTS_0), I = s.acc(pr.indices), b = o.n, wk = W instanceof Float32Array ? 1 : W instanceof Uint8Array ? 1 / 255 : 1 / 65535;
      for (let i = 0; i < P.length / 3; i++) { const w: [string, number][] = [0, 1, 2, 3].map((k) => [s.joints[Jn[i * 4 + k]], W[i * 4 + k] * wk]); const p = fix(V(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), w); o.v(V(-p.x, p.y, -p.z), want[key], w.map(([n, x]) => [boneOf(n), x])); }
      for (let i = 0; i < I.length; i++) o.tri.push(b + I[i]);
    } }
  for (const k in want) if (!used.has(k)) throw new Error(`${f} has no ${k}`);
  return o.weld();
}

// ------------------------------------------------------------------ bodies
interface Body { rest: V3[]; zc: number; hip: number; knee: number; sh: number; el: number; wr: number; armY: number; armZ(x: number): number; bare: Fit; arm: BVH; rig: number }
function bodyOf(f: string, rig: number, bare: Soup): Body {
  const s = open(f), at = (n: string) => jointAt(s, n), rest: V3[] = []; const set = (b: number, n: string) => (rest[b] = at(n));
  set(B.Hips, 'Hips'); set(B.Spine, 'Abdomen'); set(B.Chest, 'Torso'); set(B.Neck, 'Neck'); set(B.Head, 'Head');
  for (const [l, d] of [['L', 0], ['R', B.ClavR - B.ClavL]] as const) { set(B.ClavL + d, 'Shoulder.' + l); set(B.ArmL + d, 'UpperArm.' + l); set(B.ForeL + d, 'LowerArm.' + l); set(B.HandL + d, 'Wrist.' + l); }
  for (const [l, d] of [['L', 0], ['R', 3]] as const) { set(B.ThighL + d, 'UpperLeg.' + l); set(B.ShinL + d, 'LowerLeg.' + l); set(B.FootL + d, 'Foot.' + l); rest[B.FootL + d].y = 0.085; }
  const hip = rest[B.ThighL].y, knee = rest[B.ShinL].y, zc = -0.05;
  rest[B.FrontU] = V(0, hip, rest[B.ThighL].z); rest[B.BackU] = rest[B.FrontU].clone(); rest[B.FrontL] = V(0, knee, rest[B.ShinL].z - 0.06); rest[B.BackL] = V(0, knee, rest[B.ShinL].z + 0.06);
  const sh = Math.abs(rest[B.ArmL].x), el = Math.abs(rest[B.ForeL].x), wr = Math.abs(rest[B.HandL].x), z0 = rest[B.ForeL].z, z1 = rest[B.HandL].z;
  const core = bare.clone().keep((c) => Math.abs(c.x) < sh + 0.05);
  return { rest, zc, hip, knee, sh, el, wr, armY: rest[B.ArmL].y, armZ: (x) => (x < el ? lerp(rest[B.ArmL].z, z0, (x - sh) / (el - sh)) : lerp(z0, z1, (x - el) / (wr - el))), bare: new Fit(core, zc), arm: new BVH(bare), rig };
}
/** Weights of the trunk by height. */
const trunk = (b: Body, y: number): Skin => { const h = b.rest[B.Hips].y + 0.02, s = b.rest[B.Spine].y + 0.05, c = b.rest[B.Chest].y + 0.06; if (y <= h) return [[B.Hips, 1]]; if (y < s) { const f = smooth(h, s, y); return [[B.Hips, 1 - f], [B.Spine, f]]; } const f = smooth(s, c, y); return [[B.Spine, 1 - f], [B.Chest, f]]; };
/** Weights of cloth that hangs from the hips: front and back sheets follow the leading and the trailing leg. th 0 is the front. */
function hang(b: Body, th: number, y: number, legs = 0.45, slit = 0): Skin {
  const u = smooth(b.hip + 0.05, b.hip - 0.2, y), l = smooth(b.knee + 0.1, b.knee - 0.12, y), sd = Math.sin(th), c = Math.cos(th), f = lerp(0.5 + 0.5 * clamp(c * 1.5, -1, 1), c > 0 ? 1 : 0, slit ? smooth(slit, slit - 0.2, y) : 0), g = legs * sd * sd * u, right = sd > 0;
  const o: Skin = trunk(b, y).map(([j, w]) => [j, w * (1 - u)]); const s = u - g;
  o.push([B.FrontU, s * f * (1 - l)], [B.BackU, s * (1 - f) * (1 - l)], [B.FrontL, s * f * l], [B.BackL, s * (1 - f) * l], [right ? B.ThighR : B.ThighL, g * (1 - l)], [right ? B.ShinR : B.ShinL, g * l]); return o;
}
interface Loft { ys: number[]; /** the angles of the columns, instead of seg even ones from a0 to a1 */ ths?: number[]; seg?: number; r: (th: number, y: number) => number; k: number | ((y: number) => number); a0?: number; a1?: number; sk: (th: number, y: number) => Skin; y?: (th: number, y: number) => number; zc?: number }
/** Cloth around the body axis, from the first height down to the last. */
function loft(b: Body, o: Loft): Soup {
  const s = new Soup(), full = o.a0 === undefined && !o.ths, n = o.seg ?? 28, a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2, zc = o.zc ?? b.zc, cols = o.ths ? o.ths.length : full ? n : n + 1, kk = typeof o.k === 'number' ? () => o.k as number : o.k;
  const row = (y: number, k: number) => Array.from({ length: cols }, (_, i) => { const th = o.ths ? o.ths[i] : a0 + ((a1 - a0) * i) / n, yy = o.y ? o.y(th, y) : y, r = o.r(th, yy); return s.v(V(Math.sin(th) * r, yy, zc - Math.cos(th) * r), k, o.sk(th, yy)); });
  for (let j = 0; j + 1 < o.ys.length; j++) { const k = kk((o.ys[j] + o.ys[j + 1]) / 2); s.sheet([row(o.ys[j], k), row(o.ys[j + 1], k)], full); } s.orient(0, (p) => V(p.x, 0, p.z - zc));
  return s;
}
/** n steps from a to b. */
const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** Sleeves along both arms: radius r(t) around the arm, t = 0 at the shoulder end, 1 at the hem. */
function sleeves(b: Body, x0: number, x1: number, r: (t: number, a: number) => number, k: number, n = 5, seg = 10, drop = 0): Soup {
  const s = new Soup();
  for (const d of [-1, 1]) {
    const t0 = s.tri.length, [cl, up, fo] = d < 0 ? [B.ClavL, B.ArmL, B.ForeL] : [B.ClavR, B.ArmR, B.ForeR];
    const row = (t: number) => Array.from({ length: seg }, (_, i) => { const a = (i / seg) * Math.PI * 2, x = lerp(x0, x1, t), q = r(t, a), e = smooth(b.el - 0.05, b.el + 0.05, x), c = 1 - smooth(b.sh - 0.02, b.sh + 0.06, x), w = 0.6 * smooth(b.wr - 0.01, b.wr + 0.04, x); return s.v(V(d * x, b.armY + Math.cos(a) * q - drop * t * (0.5 - 0.5 * Math.cos(a)), b.armZ(x) + Math.sin(a) * q), k, [[cl, c], [up, (1 - c) * (1 - e)], [fo, (1 - c) * e * (1 - w)], [d < 0 ? B.HandL : B.HandR, (1 - c) * e * w]]); });
    const axis = (p: V3) => V(0, p.y - b.armY, p.z - b.armZ(Math.abs(p.x))); s.sheet(steps(0, 1, n).map(row), true); s.orient(t0, axis);
  }
  return s;
}
/** Mean radius of the bare arm at x. */
const armR = (b: Body, x: number) => { let q = 0; const c = V(-x, b.armY, b.armZ(x)); for (let i = 0; i < 12; i++) { const d = V(0, Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)), h = b.arm.ray(c.clone().addScaledVector(d, 0.3), d.clone().negate(), 0.3); q += h < 0.3 ? 0.3 - h : 0.04; } return q / 12; };

/** Presses a point onto a body from outside along n, off metres above the skin. */
const press = (hull: BVH, p: V3, n: V3, off: number, reach = 0.25) => { const o = p.clone().addScaledVector(n, reach), h = hull.ray(o, n.clone().negate(), reach * 2.2); return h < Infinity ? o.addScaledVector(n, Math.max(off - h, -reach - 0.05)) : p.clone(); };
interface Knot { p: V3; n: V3; w: number; off?: number; free?: boolean; sk?: Skin }
/** A long cloth laid over the body: knots give the middle line, the way out, the half width. Folds run along it; edge = slot of a border. */
function ribbon(hull: BVH, b: Body, knots: Knot[], k: number, o: { across?: number; along?: number; fold?: number; folds?: number; off?: number; edge?: number } = {}): Soup {
  const s = new Soup(), n = o.along ?? knots.length * 2, m = o.across ?? 5, cp = new THREE.CatmullRomCurve3(knots.map((q) => q.p), false, 'centripetal'), cn = new THREE.CatmullRomCurve3(knots.map((q) => q.n)), out: V3[] = [];
  const es = steps(-1, 1, m - 1), border = o.edge !== undefined; if (border) { es.splice(1, 0, -0.8); es.splice(es.length - 1, 0, 0.8); }
  const rows = steps(0, 1, n).map((t, i) => {
    const f = t * (knots.length - 1), j = Math.min(knots.length - 2, f | 0), u = f - j, A = knots[j], C = knots[j + 1], p = cp.getPoint(t), d = cp.getTangent(t), nr = cn.getPoint(t).normalize(), side = d.clone().cross(nr).normalize(), w = lerp(A.w, C.w, u), off = lerp(A.off ?? o.off ?? 0.012, C.off ?? o.off ?? 0.012, u), free = u < 0.5 ? A.free : C.free;
    return es.map((e) => { const wave = Math.sin(e * Math.PI * (o.folds ?? 1.5) + i * 0.35) * (o.fold ?? 0.006), c = p.clone().addScaledVector(side, e * w), v = free ? c.addScaledVector(nr, wave) : press(hull, c, nr, off + wave + 0.004 * (1 - e * e)); return { v, nr, sk: A.sk ? ([...A.sk.map(([a, x]) => [a, x * (1 - u)]), ...(C.sk ?? A.sk).map(([a, x]) => [a, x * u])] as Skin) : trunk(b, v.y) }; });
  });
  for (let c = 0; c + 1 < es.length; c++) { const kk = border && (c === 0 || c === es.length - 2) ? o.edge! : k, t0 = s.tri.length; s.sheet(rows.map((r) => [r[c], r[c + 1]].map((q) => { out.push(q.nr); return s.v(q.v, kk, q.sk); })), false);
    const a = V(), g = V(), h = V(); for (let t = t0; t < s.tri.length; t += 3) { s.at(s.tri[t], a); s.at(s.tri[t + 1], g).sub(a); s.at(s.tri[t + 2], h).sub(a); if (g.cross(h).dot(out[s.tri[t]]) < 0) { const q = s.tri[t + 1]; s.tri[t + 1] = s.tri[t + 2]; s.tri[t + 2] = q; } } }
  return s;
}
/** Closed little solids. */
function tube(rings: { c: V3; r: number; rz?: number }[], seg: number, k: number, sk: Skin | ((p: V3) => Skin), axis: 'x' | 'y' | 'z' = 'y', cap = true): Soup {
  const s = new Soup(), f = typeof sk === 'function' ? sk : () => sk, pt = (g: { c: V3; r: number; rz?: number }, a: number) => { const u = Math.cos(a) * g.r, v = Math.sin(a) * (g.rz ?? g.r); return axis === 'y' ? V(g.c.x + u, g.c.y, g.c.z + v) : axis === 'x' ? V(g.c.x, g.c.y + u, g.c.z + v) : V(g.c.x + u, g.c.y + v, g.c.z); };
  const rows = rings.map((g) => Array.from({ length: seg }, (_, i) => { const p = pt(g, (i / seg) * Math.PI * 2); return s.v(p, k, f(p)); })); s.sheet(rows, true); const near = (p: V3) => { let b = rings[0].c, d = 9; for (let i = 0; i < rings.length; i++) for (const c of i ? [rings[i].c, rings[i].c.clone().lerp(rings[i - 1].c, 0.5)] : [rings[i].c]) { const q = c.distanceTo(p); if (q < d) { d = q; b = c; } } return p.clone().sub(b); }; s.orient(0, near);
  if (cap) for (const [g, r] of [[rings[0], rows[0]], [rings[rings.length - 1], rows[rows.length - 1]]] as const) { const t = s.tri.length, m = s.v(g.c.clone(), k, f(g.c)), inner = g === rings[0] ? rings[1].c : rings[rings.length - 2].c; for (let i = 0; i < seg; i++) s.t(r[i], r[(i + 1) % seg], m); s.orient(t, () => g.c.clone().sub(inner)); }
  return s;
}
function box(c: V3, hx: number, hy: number, hz: number, k: number, sk: Skin, rot?: THREE.Quaternion, taper = 1): Soup {
  const s = new Soup(), q = V(); for (const [ax, u, v] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]] as const) for (const d of [-1, 1]) { const id = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const e = [0, 0, 0]; e[ax] = d; e[u] = a; e[v] = b; const t = e[1] > 0 ? taper : 1; q.set(e[0] * hx * t, e[1] * hy, e[2] * hz * t); if (rot) q.applyQuaternion(rot); return s.v(q.clone().add(c), k, sk); }); const t0 = s.tri.length; s.t(id[0], id[1], id[2]); s.t(id[0], id[2], id[3]); s.orient(t0, (p) => p.clone().sub(c)); }
  return s;
}
/** Marks a piece as an extra that a person may have or not. */
const extra = (s: Soup, n: number) => { s.k = s.k.map((k) => (k & 15) + n * OPT); return s; };
const fresh = (...a: Soup[]) => { const o = new Soup(); for (const x of a) o.add(x); return o; };

export { S as slots };
export { B, EXTRAS, NB, OPT, RIGS, BVH, Fit, Glb, MeshoptEncoder, MeshoptSimplifier, THREE, armR, bodyOf, box, clamp, creased, extra, fresh, hang, jointAt, lerp, loft, occlusion, open, press, rad, ribbon, simplify, sleeves, smooth, steps, take, trunk, tube };
export type { Body, Knot, LookId, SlotName };
export const setAssets = (d: string) => { ASSETS = d; };
