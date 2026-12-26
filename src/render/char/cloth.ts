/**
 * Moves the bones of hanging cloth: lungi, sari, panjabi and shirt tails, orna. Eight strips stand round the hips, each with a bone above the knee and one
 * below it. A strip follows whichever leg pushes out farthest its way; where no leg pushes it hangs from the hips. It moves out at once, so no leg
 * shows through, and falls back softly. One more bone is a pendulum for a braid. All of it costs a few microseconds a fighter.
 */
import * as THREE from 'three';
import { CLOTH, J, NJ, TAIL, type Rig } from './rig';

type V = THREE.Vector3; type Qt = THREE.Quaternion;
const N = 8, RING = 0.16, HEEL = 0.09, { sin, cos, exp, atan2, max, min, hypot } = Math;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), qt = () => new THREE.Quaternion();
const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x), smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const DIR = Array.from({ length: N }, (_, c) => v3(sin((c / N) * Math.PI * 2), 0, -cos((c / N) * Math.PI * 2)));
const O = v3(), O1 = v3(), B = v3(), B1 = v3(), d = v3(), a = v3(), b = v3(), up = v3(), acc = v3(), E = [v3(), v3()], KN = [v3(), v3()], AN = [v3(), v3()], HE = [v3(), v3()], LIFT = [...AN, ...HE, ...KN], SHIN = [...AN, ...HE, v3(), v3()];
const hang = qt(), hangU = qt(), yaw = qt(), q = qt(), q1 = qt(), t = qt(), X = v3(1, 0, 0), Y = v3(0, 1, 0);

/** Adds w * r to the running mean o of rotations. */
function mean(o: Qt, r: Qt, w: number) { const s = o.x * r.x + o.y * r.y + o.z * r.z + o.w * r.w < 0 ? -w : w; o.set(o.x + r.x * s, o.y + r.y * s, o.z + r.z * s, o.w + r.w * s); }
/** How far out the strip that looks towards d must be to cover a joint at n: the cloth runs straight from strip to strip, so a leg between two of them needs both farther out. */
function clear(n: V, d: V) { const p = n.dot(d); return (p > 0 ? min(p * 1.17, hypot(n.x, n.z) * 1.085) : p) + HEEL; }
/** Weights of the two legs and of free hanging, from how far each reaches this way. */
const W = [0, 0, 0];
function share(l: number, r: number, h: number, soft: number, pl = 1, pr = 1, ph = 1) { const m = max(l, r, h); W[0] = pl * exp((l - m) / soft); W[1] = pr * exp((r - m) / soft); W[2] = ph * exp((h - m) / soft); const s = W[0] + W[1] + W[2]; W[0] /= s; W[1] /= s; W[2] /= s; }

export class Cloth {
  /** Where the pendulum hangs, bind pose; null = none. */
  tail: V | null = null;
  private readonly up = Array.from({ length: N }, qt); private readonly low = Array.from({ length: N }, qt);
  private at = -1; private tip = v3(); private was = v3(); private yaw = 0;

  /** G, P: rotation and place of every joint, model space. time: any clock in seconds; vf, vr: speed forward and to the right. */
  solve(m: Float32Array, G: Qt[], P: V[], rig: Rig, k: number, time: number, yawNow: number, vf: number, vr: number): void {
    const R = rig.rest, raw = time - this.at, cut = this.at < 0 || raw < 0 || raw > 0.5, dt = cut ? 0.1 : raw; this.at = time;
    const hip = R[J.UpperLegL].y, knee = R[J.LowerLegL].y, L1 = hip - knee, H = G[J.Hips]; O.set(0, hip, R[J.UpperLegL].z);
    // hanging: straight down while the body is upright, along the body when it lies in the water or on the ground
    up.copy(Y).applyQuaternion(H); a.set(0, 0, -1).applyQuaternion(H); if (up.y < 0.5 && Math.abs(a.y) > 0.8) a.copy(up).multiplyScalar(a.y > 0 ? -1 : 1);
    const lie = smooth(0.86, 0.5, up.y); yaw.setFromAxisAngle(Y, atan2(-a.x, -a.z)); hang.copy(yaw); const sway = 1 - lie;
    q.setFromAxisAngle(X, clamp(-vf * 0.032, -0.26, 0.16) * sway); hang.multiply(q); q.setFromAxisAngle(a.set(0, 0, 1), clamp(-vr * 0.03, -0.18, 0.18) * sway); hang.multiply(q); if (lie > 0) hang.slerp(H, lie);
    a.copy(O).sub(R[J.Hips]).applyQuaternion(H); O1.copy(P[J.Hips]).add(a);
    let flex = 9; for (let i = 0; i < 2; i++) {
      const u = i ? J.UpperLegR : J.UpperLegL; E[i].copy(O).sub(R[u]).applyQuaternion(G[u]).add(P[u]); KN[i].copy(P[u + 1]).sub(O1); AN[i].copy(P[u + 2]).sub(O1); SHIN[i + 4].lerpVectors(KN[i], AN[i], 0.4); HE[i].set(0, -0.045, 0.045).applyQuaternion(G[u + 2]).add(AN[i]);
      a.copy(P[u + 1]).sub(P[u]).applyQuaternion(t.copy(hang).invert()); flex = min(flex, atan2(-a.z, -a.y));
    }
    hangU.copy(hang); if (flex > 0.3) { q.setFromAxisAngle(X, flex * smooth(0.3, 1.0, flex)); hangU.multiply(q); } // sitting: the back of the cloth goes under the thighs
    const split = smooth(0.12, 0.4, Math.abs(a.copy(KN[0]).sub(KN[1]).applyQuaternion(t.copy(hang).invert()).z)); // one leg well ahead of the other
    const ride = 1 - 0.34 * smooth(0.45, 1.0, hypot(AN[0].x - AN[1].x, AN[0].z - AN[1].z)) * sway; // legs wide apart: the cloth is taut and rides up the calves
    const quick = cut ? 1 : 1 - exp(-dt * 110), slow = cut ? 1 : 1 - exp(-dt * 11);
    for (let c = 0; c < N; c++) {
      d.copy(DIR[c]).applyQuaternion(hang); B.set(DIR[c].x * RING, knee, O.z + DIR[c].z * RING);
      // above the knee
      a.set(0, -L1, 0).applyQuaternion(hangU); share(d.dot(KN[0]), d.dot(KN[1]), d.dot(a) - 0.035, 0.03); const wl = W[0], wr = W[1], wh = W[2];
      q.set(0, 0, 0, 0); mean(q, hangU, wh + 1e-5); mean(q, G[J.UpperLegL], wl); mean(q, G[J.UpperLegR], wr); q.normalize();
      const from = O1.x * wh + E[0].x * wl + E[1].x * wr, fy = O1.y * wh + E[0].y * wl + E[1].y * wr, fz = O1.z * wh + E[0].z * wl + E[1].z * wr;
      // the strip of the other side is pulled across to the leg that leads
      if (split > 0 && DIR[c].x) { const pull = split * (DIR[c].x > 0 ? wl : wr) * Math.abs(DIR[c].x) * 0.17; if (pull > 0.004) { a.copy(B).sub(O).applyQuaternion(q); b.set(DIR[c].x > 0 ? -pull : pull, 0, 0).applyQuaternion(hang).add(a); a.normalize(); b.normalize(); q.premultiply(q1.setFromUnitVectors(a, b)); } }
      // a heel kicked up behind lifts the cloth from inside: turn the strip out until it clears ankle and knee
      a.copy(B).sub(O).applyQuaternion(q); let need = -9;
      for (let i = 0; i < 6; i++) { const n = LIFT[i], D = -n.y, w = i < 4 ? smooth(L1 * 1.6, L1 * 1.2, D) : 1; if (w <= 0 || D < 0.05) continue; const out = clear(n, d), r2 = out * out + D * D - RING * RING; if (out > 0 && r2 > 0) need = max(need, (atan2(out, D) - atan2(RING, Math.sqrt(r2))) * w); }
      const lift = min(need, 1.35) - (atan2(a.dot(d), -a.y) - atan2(RING, L1)); if (lift > 0 && need > 0 && sway > 0) q.premultiply(q1.setFromAxisAngle(b.set(0, -1, 0).cross(d).normalize(), lift * sway));
      const s = this.up[c]; a.copy(B).sub(O).applyQuaternion(q); b.copy(B).sub(O).applyQuaternion(s); s.slerp(q, a.dot(d) >= b.dot(d) ? quick : slow);
      put(m, CLOTH + c, s, from, fy, fz, O, k); B1.copy(B).sub(O).applyQuaternion(s); B1.x += from; B1.y += fy; B1.z += fz;
      // below it
      acc.copy(B1).sub(O1); a.set(0, -L1, 0).applyQuaternion(hang).add(acc); share(d.dot(AN[0]), d.dot(AN[1]), d.dot(a) - RING * 0.8, 0.05, wl + 0.04, wr + 0.04, 0.6);
      q.set(0, 0, 0, 0); mean(q, hang, W[2] + 1e-5); mean(q, G[J.LowerLegL], W[0]); mean(q, G[J.LowerLegR], W[1]); q.normalize();
      if (sway > 0) { // never inside the ankle, never much farther out than it
        a.set(0, -1, 0).applyQuaternion(q); const now = atan2(a.dot(d), -a.y); a.set(0, -1, 0).applyQuaternion(hang); let want = atan2(a.dot(d), -a.y), must = -9;
        for (const n of SHIN) { const D = acc.y - n.y; if (D > 0.05) must = max(must, atan2(clear(n, d) - acc.dot(d), D)); } must = min(must, 1.35); want = max(want, must) + 0.3;
        const turn = now < must ? must - now : now > want ? want - now : 0; if (turn) q.premultiply(q1.setFromAxisAngle(b.set(0, -1, 0).cross(d).normalize(), turn * sway));
      }
      const l = this.low[c]; a.set(0, -1, 0).applyQuaternion(q); b.set(0, -1, 0).applyQuaternion(l); l.slerp(q, a.dot(d) >= b.dot(d) ? quick : slow);
      put(m, CLOTH + N + c, l, B1.x, B1.y, B1.z, B, k, ride);
    }
    if (this.tail) this.swing(m, G, P, R, k, dt, cut, yawNow, vf, vr, lie);
  }

  /** A braid: hangs from the nape, rests on the back, swings with every turn and step. */
  private swing(m: Float32Array, G: Qt[], P: V[], R: V[], k: number, dt: number, cut: boolean, yawNow: number, vf: number, vr: number, lie: number) {
    const T = this.tail!, C = G[J.Chest], len = 0.34, tip = this.tip, was = this.was; a.copy(T).sub(R[J.Chest]).applyQuaternion(C).add(P[J.Chest]); // its root
    const turn = Math.atan2(sin(yawNow - this.yaw), cos(yawNow - this.yaw)); this.yaw = yawNow; for (const p of [tip, was]) p.applyAxisAngle(Y, -turn);
    if (cut) { tip.set(0, -len, 0).applyQuaternion(C).add(a); was.copy(tip); }
    const h = min(dt, 0.05), drag = exp(-h * 5); acc.copy(tip).sub(was).multiplyScalar(drag); was.copy(tip); tip.add(acc); tip.y -= 9.8 * h * h * (1 - lie * 0.8); b.set(-vr, 0, vf).multiplyScalar(h * h * 0.9); tip.add(b);
    b.copy(tip).sub(a).normalize(); t.copy(C).invert(); b.applyQuaternion(t); b.z = clamp(b.z, 0, 0.62); b.x = clamp(b.x, -0.5, 0.5); b.y = -max(0.3, hypot(b.y, 0)); b.normalize(); // in the frame of the chest: never into the back
    q.setFromUnitVectors(acc.set(0, -1, 0), b); q.premultiply(C); tip.copy(b).multiplyScalar(len).applyQuaternion(C).add(a); put(m, TAIL, q, a.x, a.y, a.z, T, k);
  }
}
/** Matrix of a bone that turns by r about its bind place c, which now is at x, y, z; s shortens it along the body. */
function put(m: Float32Array, j: number, r: Qt, x: number, y: number, z: number, c: V, k: number, s = 1) {
  const i = j * 16, x2 = r.x * 2, y2 = r.y * 2, z2 = r.z * 2, xx = r.x * x2, xy = r.x * y2, xz = r.x * z2, yy = r.y * y2, yz = r.y * z2, zz = r.z * z2, wx = r.w * x2, wy = r.w * y2, wz = r.w * z2;
  const A = 1 - yy - zz, D = (xy - wz) * s, F = xz + wy, g = xy + wz, e = (1 - xx - zz) * s, h = yz - wx, n = xz - wy, o = (yz + wx) * s, l = 1 - xx - yy;
  m[i] = A * k; m[i + 1] = g * k; m[i + 2] = n * k; m[i + 4] = D * k; m[i + 5] = e * k; m[i + 6] = o * k; m[i + 8] = F * k; m[i + 9] = h * k; m[i + 10] = l * k;
  m[i + 12] = x - (A * c.x + D * c.y + F * c.z); m[i + 13] = y - (g * c.x + e * c.y + h * c.z); m[i + 14] = z - (n * c.x + o * c.y + l * c.z); m[i + 15] = 1;
}
void NJ;
