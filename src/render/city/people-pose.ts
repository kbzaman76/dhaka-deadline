/**
 * How the people of Dhaka move: every clip is worked out from a few lines of body mechanics when the game loads, about 900 frames in
 * some tens of milliseconds. Feet are planted by construction: a foot on the ground moves back exactly as fast as the body moves on,
 * legs and arms find their knees and elbows by two-bone IK, and four cloth bones carry lungi, sari and burqa in front of the leading
 * and behind the trailing leg. Result: one 3x4 skinning matrix per bone and frame, ready for a texture.
 */
import { B, NB } from './people-rig';

type V = [number, number, number];
type M = Float64Array; // 3 x 3, rows
const rad = Math.PI / 180, TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a: number, b: number, t: number) => a + (b - a) * t, smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a: V) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V): V => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], perp = (a: V, d: V): V => norm(add(a, d, -dot(a, d)));
const mv = (m: M, v: V): V => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const mm = (a: M, b: M): M => { const o = new Float64Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]; return o; };
/** Turn (about Y), nod (about X, positive looks up), tilt (about Z), in degrees. */
const euler = (y: number, x: number, z: number): M => { const a = cos(y * rad), b = sin(y * rad), c = cos(x * rad), d = sin(x * rad), e = cos(z * rad), f = sin(z * rad); return Float64Array.of(a * e + b * d * f, -a * f + b * d * e, b * c, c * f, c * e, -d, -b * e + a * d * f, b * f + a * d * e, a * c); };
/** Rotation that takes the frame (a0, b0) to (a, b); both pairs orthonormal. */
const frame = (a0: V, b0: V, a: V, b: V): M => { const c0 = cross(a0, b0), c = cross(a, b), o = new Float64Array(9); for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) o[r * 3 + k] = a[r] * a0[k] + b[r] * b0[k] + c[r] * c0[k]; return o; };

/** Hand as a place (offset from a bone in metres of a grown man), or as swinging arm angles. */
type Arm = { swing: number; out: number; flex: number; twist?: number; hand?: V } | { on: B; at: V; pole: V; dir?: V; palm?: V };
interface Pose { hip: V; hips: V; spine: V; chest: V; head: V; feet: [Foot, Foot]; arms: [Arm, Arm]; shrug?: [number, number] }
interface Foot { /** ankle */ p: V; pitch: number; yaw: number; knee: number }
export interface Rig { rest: V[]; leg: number; /** size against the man */ k: number; armK: number; headK: number; stand: number }

export function rigOf(flat: number[]): Rig {
  const rest: V[] = []; for (let i = 0; i < NB; i++) rest.push([flat[i * 3], flat[i * 3 + 1], flat[i * 3 + 2]]);
  const leg = len(sub(rest[B.ThighR], rest[B.ShinR])) + len(sub(rest[B.ShinR], rest[B.FootR])), arm = len(sub(rest[B.ArmR], rest[B.ForeR])) + len(sub(rest[B.ForeR], rest[B.HandR]));
  return { rest, leg, k: leg / 0.88, armK: arm / 0.415, headK: (rest[B.Head][1] - rest[B.Chest][1]) / 0.42, stand: rest[B.ThighR][1] };
}

// ------------------------------------------------------------------ from a pose to matrices
const LEGS = [[B.ThighL, B.ShinL, B.FootL], [B.ThighR, B.ShinR, B.FootR]], ARMS = [[B.ClavL, B.ArmL, B.ForeL, B.HandL], [B.ClavR, B.ArmR, B.ForeR, B.HandR]];
/** Middle joint of a two-bone chain. */
function joint(a: V, e: V, l1: number, l2: number, pole: V): V { const d = sub(e, a), l = clamp(len(d), Math.abs(l1 - l2) + 0.002, l1 + l2 - 0.0008), n = norm(d), x = (l * l + l1 * l1 - l2 * l2) / (2 * l); return add(add(a, n, x), perp(pole, n), Math.sqrt(Math.max(0, l1 * l1 - x * x))); }
function solve(rig: Rig, s: Pose, out: Float32Array, o: number): void {
  const r = rig.rest, R: M[] = [], P: V[] = [], put = (b: B, m: M, p: V) => { R[b] = m; P[b] = p; }, from = (b: B, c: B) => add(P[b], mv(R[b], sub(r[c], r[b])));
  put(B.Hips, euler(...s.hips), add(r[B.Hips], s.hip)); put(B.Spine, euler(...s.spine), from(B.Hips, B.Spine)); put(B.Chest, euler(...s.chest), from(B.Spine, B.Chest));
  put(B.Neck, euler(lerp(s.chest[0], s.head[0], 0.5), lerp(s.chest[1], s.head[1], 0.45), lerp(s.chest[2], s.head[2], 0.5)), from(B.Chest, B.Neck)); put(B.Head, euler(...s.head), from(B.Neck, B.Head));
  const th = [0, 0], sh = [0, 0];
  for (let i = 0; i < 2; i++) {
    const [a, k, f] = LEGS[i], sg = i ? 1 : -1, F = s.feet[i], h = from(B.Hips, a), l1 = len(sub(r[k], r[a])), l2 = len(sub(r[f], r[k])), yaw = euler(-sg * F.yaw, 0, 0), pole = norm(add(mv(yaw, [0, 0, -1]), [sg, 0, 0], F.knee));
    let e = F.p; const d = sub(e, h), l = len(d); if (l > l1 + l2 - 0.001) e = add(h, d, (l1 + l2 - 0.001) / l);
    const n = joint(h, e, l1, l2, pole), d1 = norm(sub(n, h)), d2 = norm(sub(e, n)), rd1 = norm(sub(r[k], r[a])), rd2 = norm(sub(r[f], r[k])), fw = perp(pole, norm(sub(e, h)));
    put(a, frame(rd1, perp([0, 0, -1], rd1), d1, perp(fw, d1)), h); put(k, frame(rd2, perp([0, 0, -1], rd2), d2, perp(fw, d2)), n); put(f, euler(-sg * F.yaw, -F.pitch, 0), e);
    th[i] = Math.atan2(-d1[2], -d1[1]); sh[i] = Math.atan2(-d2[2], -d2[1]);
  }
  for (let i = 0; i < 2; i++) {
    const [c, u, f, h] = ARMS[i], sg = i ? 1 : -1, A = s.arms[i], l1 = len(sub(r[f], r[u])), l2 = len(sub(r[h], r[f])), Rc = R[B.Chest];
    put(c, mm(Rc, euler(0, 0, sg * (s.shrug?.[i] ?? 0))), from(B.Chest, c)); const S = from(c, u); let d1: V, d2: V, f1: V, dir: V | undefined, palm: V | undefined, tw = 0;
    if ('on' in A) {
      const k = A.on === B.Head ? rig.headK : rig.armK, q = (v: V): V => mv(R[A.on], v), w = add(P[A.on], q([A.at[0] * k, A.at[1] * k, A.at[2] * k])), e = joint(S, w, l1, l2, mv(Rc, A.pole)); d1 = norm(sub(e, S)); const v = sub(w, e); d2 = norm(v); f1 = perp(sub(norm(sub(w, S)), d1), d1); dir = A.dir && norm(q(A.dir)); palm = A.palm && q(A.palm);
    } else {
      const a = A.swing * rad, b = A.out * rad, g = (A.swing + A.flex) * rad; d1 = mv(Rc, [sg * sin(b), -cos(b) * cos(a), -cos(b) * sin(a)]); d2 = mv(Rc, [sg * sin(b) * 0.4, -cos(b) * cos(g), -cos(b) * sin(g)]); d2 = norm(d2); f1 = perp(mv(Rc, [0, sin(a), -cos(a)]), d1); tw = A.twist ?? 0; dir = A.hand && mv(Rc, A.hand);
    }
    const h0 = cross(d1, f1), f2 = norm(cross(h0, d2)), side: V = [sg, 0, 0], fr: V = [0, 0, -1], P2 = (x: V, y: V): V => { const v = cross(x, y); return sg > 0 ? [-v[0], -v[1], -v[2]] : v; };
    put(u, frame(side, fr, d1, f1), S); const E = add(S, d1, l1), W = add(E, d2, l2), roll = (x: V, y: V, t: number): V => add([x[0] * cos(t), x[1] * cos(t), x[2] * cos(t)], y, sin(t));
    let hd = dir ?? d2, hf: V; if (palm) { const pn = perp(palm, hd); hf = cross(hd, pn); if (sg > 0) hf = [-hf[0], -hf[1], -hf[2]]; hf = norm(hf); if (Math.abs(dot(hf, hd)) > 0.01) hf = perp(hf, hd); const g = perp(hf, d2); tw = Math.atan2(dot(g, P2(d2, f2)), dot(g, f2)) / rad; } else hf = perp(roll(f2, P2(d2, f2), tw * rad), hd);
    hd = norm(hd); put(f, frame(side, fr, d2, roll(f2, P2(d2, f2), clamp(tw, -150, 150) * 0.5 * rad)), E); put(h, frame(side, fr, hd, hf), W);
  }
  // cloth: the front sheet lies on the leading thigh, the back one behind the trailing leg; both hang straight below the knee unless a shin is in the way
  const yaw = s.hips[0], fu = Math.max(th[0], th[1]), bu = Math.min(th[0], th[1]), fl = Math.max(sh[0], sh[1], -0.06), bl = Math.max(-0.72, Math.min(sh[0], sh[1], 0.06)), mid: V = [(P[B.ThighL][0] + P[B.ThighR][0]) / 2, (P[B.ThighL][1] + P[B.ThighR][1]) / 2, (P[B.ThighL][2] + P[B.ThighR][2]) / 2];
  const ex = (t: number) => euler(yaw * 0.6, t / rad, 0); put(B.FrontU, ex(fu), mid); put(B.BackU, ex(bu), mid); put(B.FrontL, ex(fl), from(B.FrontU, B.FrontL)); put(B.BackL, ex(bl), from(B.BackU, B.BackL));
  for (let b = 0; b < NB; b++) { const m = R[b], q = mv(m, r[b]), p = P[b]; for (let i = 0; i < 3; i++) { const w = o + b * 12 + i * 4; out[w] = m[i * 3]; out[w + 1] = m[i * 3 + 1]; out[w + 2] = m[i * 3 + 2]; out[w + 3] = p[i] - q[i]; } }
}

// ------------------------------------------------------------------ legs
/** One foot of a gait: s 0 = heel down in front, duty = share of the cycle on the ground, L = way of the body in one cycle. */
function step(rig: Rig, sg: number, s: number, L: number, duty: number, o: { lift: number; toe: number; heel: number; x: number; yaw?: number; shift?: number }): Foot {
  s -= Math.floor(s); const k = rig.k, a = (L * duty) / 2, ank = rig.rest[B.FootR][1], ball = 0.115 * k, heel = 0.05 * k; let z: number, y = 0, pitch: number;
  if (s < duty) { z = -a + (s / duty) * 2 * a; pitch = -o.heel * (1 - smooth(0, 0.13, s)) + o.toe * smooth(duty * 0.52, duty, s) ** 1.4; }
  else { const u = (s - duty) / (1 - duty), m = L * (1 - duty), u2 = u * u, u3 = u2 * u; z = a * (2 * u3 - 3 * u2 + 1) + m * (u3 - 2 * u2 + u) - a * (-2 * u3 + 3 * u2) + m * (u3 - u2); y = o.lift * k * sin(Math.PI * u) ** 1.5; pitch = lerp(o.toe, -o.heel, smooth(0.02, 0.86, u)); }
  const t = pitch * rad, piv = pitch > 0 ? -ball : heel; // roll over the ball or the heel
  const dz = -piv, dy = ank; return { p: [sg * o.x * k, y + dy * cos(t) + (pitch > 0 ? dz * sin(t) : -dz * sin(-t)), z + (o.shift ?? 0) * k + piv + dz * cos(t) - dy * sin(t)], pitch, yaw: o.yaw ?? 6, knee: 0.06 };
}
interface Gait { L: number; duty: number; lift: number; toe: number; heel: number; x: number; bob: number; lean: number; twist: number; crouch?: number; shift?: number }
/** Body over two stepping feet. */
function gait(rig: Rig, t: number, g: Gait): Pose {
  const c = cos(TAU * t), k = rig.k, feet = [step(rig, -1, t, g.L, g.duty, g), step(rig, 1, t + 0.5, g.L, g.duty, g)] as [Foot, Foot], st = t - Math.floor(t);
  // over the standing foot: left stands in the first half
  const side = -sin(TAU * (st - 0.05)) * 0.02 * k; let y = -0.018 * k - (g.crouch ?? 0) * k + g.bob * k * -cos(2 * TAU * (st - (g.duty > 0.5 ? 0.05 : 0.18)));
  for (let i = 0; i < 2; i++) { const f = feet[i].p, hx = (i ? 1 : -1) * rig.rest[B.ThighR][0] + side, reach = rig.leg * 0.994; y = Math.min(y, f[1] + Math.sqrt(Math.max(0.01, reach * reach - (f[0] - hx) ** 2 - (f[2] - rig.rest[B.ThighR][2] * 0) ** 2)) - rig.stand); }
  const tw = g.twist * c, r = 2.6 * sin(TAU * (st - 0.03));
  return { hip: [side, y, 0], hips: [-tw, -g.lean * 0.4, r], spine: [tw * 0.1, -g.lean * 0.8, -r * 0.3], chest: [tw, -g.lean, -r * 0.55], head: [0, -g.lean * 0.15 - 2, 0], feet, arms: [relax(-1, 0), relax(1, 0)] };
}
/** Standing, the weight on one leg and slowly over to the other. */
function stand(rig: Rig, t: number, o: { wide?: number; sway?: number } = {}): Pose {
  const k = rig.k, w = sin(TAU * t), v = clamp(w * 1.7, -1, 1) * (o.sway ?? 1), br = sin(TAU * t * 3), x = (o.wide ?? 0.105) * k, a = rig.rest[B.FootR][1], z = rig.rest[B.FootR][2] * 0;
  return { hip: [v * 0.032 * k, -0.012 * k - 0.004 * Math.abs(v), 0.005], hips: [v * 3, -1, v * -2.4], spine: [v * 1.5, -1 + br * 0.5, v * -0.4], chest: [-v * 1.5, -2 + br * 0.8, v * 1.3], head: [v * 5, -2, v * 0.8], feet: [{ p: [-x, a, z - 0.03 * k], pitch: 0, yaw: 11, knee: 0.12 }, { p: [x, a, z + 0.03 * k], pitch: 0, yaw: 13, knee: 0.12 }], arms: [relax(-1, 0), relax(1, 0)] };
}
function sit(rig: Rig, t: number): Pose {
  const k = rig.k, br = sin(TAU * t * 3), w = sin(TAU * t), a = rig.rest[B.FootR][1], y = 0.545 + 0.085 * k - rig.stand;
  return { hip: [0, y, 0.02], hips: [0, 6, 0], spine: [w * 1.5, 0 + br * 0.5, 0], chest: [w * 3, -6 + br, 0], head: [w * 14, -5 + 2 * sin(TAU * t * 2), 0], feet: [{ p: [-0.125 * k, a, -0.42 * k], pitch: 0, yaw: 9, knee: 0.16 }, { p: [0.115 * k, a, -0.36 * k], pitch: 0, yaw: 9, knee: 0.16 }], arms: [relax(-1, 0), relax(1, 0)] };
}
/** Down on the haunches, hands over the head. */
function cower(rig: Rig, t: number): Pose {
  const k = rig.k, a = rig.rest[B.FootR][1], sh = 0.004 * sin(TAU * t * 5), br = sin(TAU * t);
  const s: Pose = { hip: [sh, 0.36 * k - rig.stand, 0.1 * k], hips: [0, -24, 0], spine: [0, -38 - br, 0], chest: [2 * sin(TAU * t), -47 - br * 2, 0], head: [0, -58 - br * 2, 0], feet: [{ p: [-0.13 * k, a + 0.045 * k, -0.02 * k], pitch: 22, yaw: 14, knee: 0.32 }, { p: [0.13 * k, a, -0.14 * k], pitch: 0, yaw: 14, knee: 0.32 }], arms: [relax(-1, 0), relax(1, 0)] };
  over(s, 0); over(s, 1); return s;
}

// ------------------------------------------------------------------ arms
const relax = (sg: number, a: number, flex = 0): Arm => ({ swing: a + 2, out: 9, flex: 12 + flex + Math.max(0, a) * 0.55, twist: sg * 0 + 14 });
const swing = (s: Pose, t: number, deg: number, skip = -1): void => { const c = cos(TAU * t) * deg; for (let i = 0; i < 2; i++) if (i !== skip) s.arms[i] = relax(i ? 1 : -1, (i ? c : -c) - 1, 4); };
const over = (s: Pose, i: number): void => { const g = i ? 1 : -1; s.arms[i] = { on: B.Head, at: [g * 0.1, 0.15, -0.045], pole: [g * 0.9, 0.05, -0.8], dir: [-g * 0.55, 0.62, 0.72], palm: [-g * 0.35, -0.8, 0.35] }; (s.shrug ??= [0, 0])[i] = 14; };
const behind = (s: Pose): void => { for (const g of [-1, 1]) s.arms[g > 0 ? 1 : 0] = { on: B.Hips, at: [g * 0.055, 0.1 + (g > 0 ? 0.03 : 0), 0.19], pole: [g * 0.9, 0, 0.75], dir: [-g, -0.25, 0.08], palm: [0, 0, g > 0 ? 1 : 1] }; };
const strap = (s: Pose): void => { s.arms[0] = { on: B.Chest, at: [-0.095, 0.075, -0.17], pole: [-0.75, -0.75, 0.05], dir: [0.5, 0.8, 0.1], palm: [0.35, -0.2, 0.9] }; };
const phone = (s: Pose, j = 0): void => { s.arms[1] = { on: B.Chest, at: [0.075, 0.0 + j, -0.255], pole: [0.75, -0.85, 0.35], dir: [-0.42, 0.72, -0.5], palm: [-0.12, 0.55, 0.85] }; s.head = [s.head[0] * 0.2 - 2, -27, 0]; };
const call = (s: Pose): void => { s.arms[1] = { on: B.Head, at: [0.115, -0.045, -0.055], pole: [0.65, -0.8, -0.35], dir: [-0.03, 0.85, 0.5], palm: [-1, 0.05, 0.1] }; s.head[2] -= 6; };
const basket = (s: Pose): void => { s.arms[1] = { on: B.Head, at: [0.262, 0.2, -0.06], pole: [0.95, -0.35, 0.3], dir: [0.03, 1, -0.06], palm: [-1, 0, 0] }; (s.shrug ??= [0, 0])[1] = 20; s.head = [0, 0, 0]; s.chest[1] *= 0.3; s.spine[1] *= 0.3; s.arms[0] = relax(-1, 0); };
const carry = (s: Pose, c: number): void => { for (const i of [0, 1]) s.arms[i] = { swing: (i ? c : -c) * 4, out: 13, flex: 8, twist: 8, hand: [0, -1, 0] }; };
const lap = (s: Pose): void => { for (const g of [-1, 1]) s.arms[g > 0 ? 1 : 0] = { on: B.Hips, at: [g * 0.1, 0.085, -0.34], pole: [g * 0.8, -0.3, 0.75], dir: [-g * 0.35, -0.12, -0.95], palm: [0, -1, 0.1] }; };
const clasp = (s: Pose): void => { for (const g of [-1, 1]) s.arms[g > 0 ? 1 : 0] = { on: B.Hips, at: [g * 0.075, 0.075 + (g > 0 ? 0.02 : 0), -0.2], pole: [g * 0.95, 0, 0.55], dir: [-g * 0.8, -0.55, -0.12], palm: [-0.1 * g, 0, 1] }; };
const fold = (s: Pose): void => { s.arms[0] = { on: B.Chest, at: [-0.05, -0.1, -0.2], pole: [-0.9, -0.55, 0.05], dir: [0.88, 0.16, 0.36], palm: [-0.35, -0.2, 0.9] }; s.arms[1] = { on: B.Chest, at: [0.045, -0.05, -0.23], pole: [0.9, -0.55, 0.05], dir: [-0.86, -0.18, 0.4], palm: [0.4, -0.2, 0.9] }; };
/** Speaking with the hands: the right one leads, the left one joins in. */
const speak = (s: Pose, t: number, both = true): void => {
  const a = sin(TAU * t * 5), b = sin(TAU * t * 3 + 1), e = 0.5 + 0.5 * sin(TAU * t - 0.6), up = 0.055 * a * e + 0.03 * b;
  s.arms[1] = { on: B.Chest, at: [0.17 + 0.05 * b, -0.1 + up + 0.06 * e, -0.265 - 0.03 * a], pole: [0.75, -0.9, 0.35], dir: [-0.12 + 0.3 * b, 0.35 + 0.35 * a * e, -0.9], palm: [-0.65, 0.75 - 0.45 * e, 0.1] };
  if (both) s.arms[0] = { on: B.Chest, at: [-0.15 - 0.03 * b, -0.2 + 0.5 * up, -0.235], pole: [-0.75, -0.9, 0.35], dir: [0.2, 0.3 + 0.2 * b, -0.9], palm: [0.6, 0.75, 0.1] };
  s.head = [6 * b, -2 + 4 * a * e, 3 * b]; s.chest[0] += 4 * b;
};
const lead = (s: Pose, i: number, child: boolean): void => { const g = i ? 1 : -1; s.arms[i] = child ? { swing: 14, out: 58, flex: 6, twist: 0, hand: [g * 0.9, 0.2, -0.3] } : { swing: 5, out: 17, flex: 9, twist: 10, hand: [g * 0.25, -1, -0.15] }; };

// ------------------------------------------------------------------ the clips
export const enum C { Walk, WalkBack, WalkStrap, WalkHead, WalkCarry, WalkPhone, WalkCall, WalkLead, Run, Flee, Stand, StandBack, StandHead, StandCarry, StandLead, Phone, Call, Talk, Listen, Clasp, Sit, SitPhone, SitTalk, Cower }
export const NC = 24;
export interface Clip { /** first frame */ at: number; n: number; /** seconds of one turn, or metres for gaits */ dur: number; gait: boolean }
interface Def { n: number; dur: number; gait?: boolean; rigs: number; f: (rig: Rig, t: number, L: number) => Pose }
const MAN = 1, WOMAN = 2, CHILD = 4, BOY = 8, ADULT = MAN | WOMAN, ALL = 15;
const walkG = (L: number, o: Partial<Gait> = {}): Gait => ({ L, duty: 0.61, lift: 0.035, toe: 46, heel: 19, x: 0.075, bob: 0.013, lean: 2.5, twist: 5.5, shift: 0.0, ...o });
const walk = (o: Partial<Gait>, arms: (s: Pose, t: number, rig: Rig) => void) => (rig: Rig, t: number, L: number): Pose => { const s = gait(rig, t, walkG(L, { ...(rig.stand > 1 ? { x: 0.05, twist: 7 } : {}), ...o })); arms(s, t, rig); return s; };
const DEFS: Def[] = [];
DEFS[C.Walk] = { n: 16, dur: 1.36, gait: true, rigs: ALL, f: walk({}, (s, t) => swing(s, t, 21)) };
DEFS[C.WalkBack] = { n: 16, dur: 0.98, gait: true, rigs: MAN, f: walk({ lean: 9, toe: 32, heel: 11, lift: 0.022, x: 0.09, twist: 3 }, (s) => { behind(s); s.head[1] = -5; }) };
DEFS[C.WalkStrap] = { n: 16, dur: 1.32, gait: true, rigs: MAN, f: walk({}, (s, t) => { swing(s, t, 19, 0); strap(s); }) };
DEFS[C.WalkHead] = { n: 16, dur: 1.2, gait: true, rigs: MAN, f: walk({ bob: 0.006, twist: 3.5, lean: 0 }, (s, t) => { basket(s); s.arms[0] = relax(-1, -cos(TAU * t) * 17, 4); }) };
DEFS[C.WalkCarry] = { n: 16, dur: 1.3, gait: true, rigs: BOY, f: walk({ twist: 4 }, (s, t) => carry(s, cos(TAU * t))) };
DEFS[C.WalkPhone] = { n: 16, dur: 1.12, gait: true, rigs: ADULT, f: walk({ toe: 38, twist: 4 }, (s, t) => { swing(s, t, 11, 1); phone(s, 0.006 * sin(2 * TAU * t)); }) };
DEFS[C.WalkCall] = { n: 16, dur: 1.26, gait: true, rigs: ADULT, f: walk({}, (s, t) => { swing(s, t, 17, 1); call(s); }) };
DEFS[C.WalkLead] = { n: 16, dur: 1.04, gait: true, rigs: ADULT | CHILD, f: walk({ twist: 3 }, (s, t, rig) => { const c = rig.k < 0.8; swing(s, t, 15, c ? 1 : 0); lead(s, c ? 1 : 0, c); if (c) s.head = [8 * sin(TAU * t), 1, 0]; }) };
const runG: Partial<Gait> = { duty: 0.4, lift: 0.13, toe: 58, heel: 6, bob: 0.028, lean: 13, twist: 9, crouch: 0.045, x: 0.055 };
DEFS[C.Run] = { n: 16, dur: 1.95, gait: true, rigs: ALL, f: walk(runG, (s, t) => { const c = cos(TAU * t); for (let i = 0; i < 2; i++) { const a = (i ? c : -c) * 38; s.arms[i] = { swing: a - 4, out: 12, flex: 82 + a * 0.35, twist: 10 }; } s.head[1] = -4; }) };
DEFS[C.Flee] = { n: 16, dur: 1.75, gait: true, rigs: ALL, f: walk({ ...runG, lean: 27, crouch: 0.1 }, (s, t) => { const c = cos(TAU * t); s.head[1] = -20; over(s, 0); over(s, 1); s.chest[0] = 5 * c; }) };
DEFS[C.Stand] = { n: 16, dur: 7.2, rigs: ALL, f: (r, t) => { const s = stand(r, t); s.head[0] += 13 * sin(TAU * t * 2 + 0.7); return s; } };
DEFS[C.StandBack] = { n: 16, dur: 8, rigs: MAN, f: (r, t) => { const s = stand(r, t); s.chest[1] = -6; s.spine[1] = -4; behind(s); s.head[0] += 12 * sin(TAU * t * 2 + 0.7); return s; } };
DEFS[C.StandHead] = { n: 16, dur: 6.4, rigs: MAN, f: (r, t) => { const s = stand(r, t, { sway: 0.5 }); basket(s); return s; } };
DEFS[C.StandCarry] = { n: 16, dur: 6.4, rigs: BOY, f: (r, t) => { const s = stand(r, t); carry(s, 0); s.head[0] += 16 * sin(TAU * t * 2 + 0.7); return s; } };
DEFS[C.StandLead] = { n: 16, dur: 6.8, rigs: ADULT | CHILD, f: (r, t) => { const s = stand(r, t, { sway: 0.4 }), c = r.k < 0.8; lead(s, c ? 1 : 0, c); s.head[0] += 14 * sin(TAU * t * 2); if (c) s.head[1] = 6; return s; } };
DEFS[C.Phone] = { n: 16, dur: 7, rigs: ADULT | BOY, f: (r, t) => { const s = stand(r, t, { sway: 0.8 }); s.chest[1] = -5; phone(s, 0.003 * sin(TAU * t * 7)); return s; } };
DEFS[C.Call] = { n: 16, dur: 6, rigs: ADULT, f: (r, t) => { const s = stand(r, t); s.head[0] += 10 * sin(TAU * t * 2); call(s); s.arms[0] = { on: B.Hips, at: [-0.17, 0.09, -0.02], pole: [-1, 0, 0.2], dir: [0.55, -0.35, -0.75], palm: [0.6, 0, 0.8] }; return s; } };
DEFS[C.Talk] = { n: 28, dur: 5.6, rigs: ADULT, f: (r, t) => { const s = stand(r, t, { sway: 0.8 }); speak(s, t); return s; } };
DEFS[C.Listen] = { n: 24, dur: 6.4, rigs: ADULT, f: (r, t) => { const s = stand(r, t, { sway: 0.8 }); fold(s); s.head = [3 * sin(TAU * t), -3 + 5 * Math.max(0, sin(TAU * t * 6)) * smooth(0.1, 0.5, sin(TAU * t)), 4]; return s; } };
DEFS[C.Clasp] = { n: 24, dur: 6.8, rigs: ALL, f: (r, t) => { const s = stand(r, t, { sway: 0.7, wide: 0.09 }); clasp(s); s.head = [4 * sin(TAU * t), -3 + 4 * Math.max(0, sin(TAU * t * 5)) * smooth(0, 0.5, -sin(TAU * t)), -3]; return s; } };
DEFS[C.Sit] = { n: 16, dur: 9, rigs: ADULT, f: (r, t) => { const s = sit(r, t); lap(s); return s; } };
DEFS[C.SitPhone] = { n: 16, dur: 8, rigs: ADULT, f: (r, t) => { const s = sit(r, t); lap(s); s.chest = [0, -10, 0]; phone(s, 0.003 * sin(TAU * t * 7) - 0.03); return s; } };
DEFS[C.SitTalk] = { n: 28, dur: 5.6, rigs: ADULT, f: (r, t) => { const s = sit(r, t); lap(s); const a = s.arms[0]; speak(s, t, false); s.arms[0] = a; s.head[0] += 24; s.chest[0] += 10; return s; } };
DEFS[C.Cower] = { n: 10, dur: 2.4, rigs: ALL, f: (r, t) => cower(r, t) };

export interface Clips { /** clip[rig][id] */ clip: (Clip | undefined)[][]; rigs: Rig[]; frames: number; data: Float32Array }
/** data: frames x NB x 12 floats. */
export function bakeClips(rest: number[][]): Clips {
  const rigs = rest.map(rigOf), clip: (Clip | undefined)[][] = rigs.map(() => []); let frames = 0;
  rigs.forEach((_, i) => DEFS.forEach((d, c) => { if (d.rigs & (1 << i)) { clip[i][c] = { at: frames, n: d.n, dur: d.gait ? d.dur * rigs[i].k : d.dur, gait: !!d.gait }; frames += d.n; } }));
  const data = new Float32Array(frames * NB * 12);
  rigs.forEach((rig, i) => clip[i].forEach((c, id) => { if (c) for (let f = 0; f < c.n; f++) solve(rig, DEFS[id].f(rig, f / c.n, c.dur), data, (c.at + f) * NB * 12); }));
  return { clip, rigs, frames, data };
}
