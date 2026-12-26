/** The CC0 source models (Quaternius "Ultimate Modular Men / Women") on our skeleton: joints, clips, and parts of bodies to dress. */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { J, JOINTS } from './skeleton.mjs';
import { clamp, lerp, mat, mulc, Q, rad, smooth, Soup, V, weld } from './kit.mjs';

let ASSETS = '';
export const setAssets = (d) => { ASSETS = d; };
const files = new Map();
export const get = (f) => { let s = files.get(f); if (!s) files.set(f, (s = loadGltf(path.join(ASSETS, f + '.gltf')))); return s; };

/** Source joint -> ours. */
function mapJoint(n) {
  const m = /^(.*)\.([LR])$/.exec(n);
  if (!m) return { Root: 'Hips', Body: 'Hips' }[n] ?? n;
  const [, b, s] = m;
  if (/^(Index|Middle|Ring|Pinky)1$/.test(b)) return 'Wrist' + s;
  if (s === 'R' && b === 'Index2') return 'IndexR';
  if (s === 'R' && /^Index[34]$/.test(b)) return 'IndexTipR';
  if (/^(Index|Middle|Ring|Pinky)2$/.test(b)) return 'Fingers' + s;
  if (/^(Index|Middle|Ring|Pinky)[34]$/.test(b)) return 'Tips' + s;
  if (b === 'Thumb1') return 'Thumb' + s;
  if (/^Thumb[23]$/.test(b)) return 'ThumbTip' + s;
  if (b === 'PT') return 'Foot' + s;
  return b + s;
}
/** Which source joint drives each of ours when sampling clips. */
const SRC = { FingersL: 'Middle2.L', TipsL: 'Middle3.L', ThumbL: 'Thumb1.L', ThumbTipL: 'Thumb2.L', TwistL: 'LowerArm.L',
  FingersR: 'Middle2.R', TipsR: 'Middle3.R', ThumbR: 'Thumb1.R', ThumbTipR: 'Thumb2.R', IndexR: 'Index2.R', IndexTipR: 'Index3.R', TwistR: 'LowerArm.R' };
const srcName = (n) => SRC[n] ?? n.replace(/([LR])$/, (m, s, o) => (/(Shoulder|Arm|Wrist|Leg|Foot)$/.test(n.slice(0, o)) ? '.' + s : m));

/** The source arms are a touch short for shouldering a rifle; the upper arm grows by this much. */
const ARM_GROW = 0.04;
const growArm = (x, shoulder, elbow) => { const a = Math.abs(x); return a < shoulder ? x : Math.sign(x) * (a + ARM_GROW * clamp((a - shoulder) / (elbow - shoulder))); };

function loadGltf(file) {
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  const bufs = j.buffers.map((b) => Buffer.from(b.uri.split(',')[1], 'base64'));
  const acc = (i) => {
    const a = j.accessors[i], bv = j.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
    const T = { 5126: Float32Array, 5123: Uint16Array, 5121: Uint8Array, 5125: Uint32Array }[a.componentType];
    const b = bufs[bv.buffer], off = b.byteOffset + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return { a: new T(b.buffer.slice(off, off + a.count * n * T.BYTES_PER_ELEMENT)), n, count: a.count, norm: !!a.normalized };
  };
  const skin = j.skins[0], ibm = acc(skin.inverseBindMatrices), bind = {}, parent = {};
  skin.joints.forEach((ji, k) => {
    const p = V(), q = Q(), s = V();
    new THREE.Matrix4().fromArray(ibm.a, k * 16).invert().decompose(p, q, s);
    bind[j.nodes[ji].name] = { p, q };
  });
  j.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => (parent[c] = i)));
  return { j, acc, bind, parent, joints: skin.joints.map((ji) => j.nodes[ji].name) };
}

/** Bind positions of our skeleton for one source body, in game space (facing -Z). */
export function restOf(src) {
  const sh = Math.abs(src.bind['UpperArm.L'].p.x), el = Math.abs(src.bind['LowerArm.L'].p.x);
  const g = (n) => { const p = src.bind[n].p; return V(growArm(-p.x, sh, el), p.y, -p.z); };
  const mean = (names) => names.reduce((a, n) => a.add(g(n)), V()).multiplyScalar(1 / names.length);
  const out = JOINTS.map((n) => {
    const s = n.slice(-1);
    if (n.startsWith('Fingers')) return mean((s === 'R' ? ['Middle2.', 'Ring2.', 'Pinky2.'] : ['Index2.', 'Middle2.', 'Ring2.', 'Pinky2.']).map((x) => x + s));
    if (n.startsWith('Tips')) return mean((s === 'R' ? ['Middle3.', 'Ring3.', 'Pinky3.'] : ['Index3.', 'Middle3.', 'Ring3.', 'Pinky3.']).map((x) => x + s));
    return g(srcName(n));
  });
  // ankles: the source foot joint sits on the sole, 8 cm under the ankle. Ours is the true ankle, on the shin line.
  for (const s of ['L', 'R']) { const f = out[J['Foot' + s]]; f.y = 0.085; }
  return { rest: out, sh, el };
}

// ------------------------------------------------------------------ clips
export const FPS = 30;
export const CLIPS = ['Idle', 'Walk', 'Run', 'Run_Back', 'Death', 'HitRecieve', 'HitRecieve_2'];
const Y180 = new THREE.Quaternion(0, 1, 0, 0);
export function bakeClip(src, name) {
  const a = src.j.animations.find((x) => x.name.split('|').pop() === name);
  const ch = a.channels.map((c) => ({ node: c.target.node, path: c.target.path, t: src.acc(a.samplers[c.sampler].input).a, v: src.acc(a.samplers[c.sampler].output).a }));
  const dur = Math.max(...ch.map((c) => c.t[c.t.length - 1]));
  const loop = !/Death|Hit/.test(name);
  const n = Math.round(dur * FPS) + (loop ? 0 : 1);
  const frames = [];
  for (let f = 0; f < n; f++) {
    const t = loop ? (f / n) * dur : Math.min(dur, f / FPS);
    const loc = src.j.nodes.map((nd) => ({ p: V(...(nd.translation ?? [0, 0, 0])), q: Q().fromArray(nd.rotation ?? [0, 0, 0, 1]) }));
    for (const c of ch) {
      let k = 0; while (k < c.t.length - 2 && c.t[k + 1] <= t) k++;
      const k1 = Math.min(k + 1, c.t.length - 1), w = k1 === k ? 0 : clamp((t - c.t[k]) / (c.t[k1] - c.t[k]));
      if (c.path === 'translation') loc[c.node].p.fromArray(c.v, k * 3).lerp(V().fromArray(c.v, k1 * 3), w);
      else if (c.path === 'rotation') loc[c.node].q.fromArray(c.v, k * 4).slerp(Q().fromArray(c.v, k1 * 4), w);
    }
    const g = [];
    const at = (i) => {
      if (g[i]) return g[i];
      const P = src.parent[i] === undefined ? null : at(src.parent[i]);
      return (g[i] = P ? { p: loc[i].p.clone().applyQuaternion(P.q).add(P.p), q: P.q.clone().multiply(loc[i].q) } : loc[i]);
    };
    const byName = {}; src.j.nodes.forEach((nd, i) => { if (src.bind[nd.name]) byName[nd.name] = at(i); });
    // model-space rotation of each joint relative to the T-pose, turned to face -Z
    const rot = JOINTS.map((jn) => {
      const s = srcName(jn);
      const q = byName[s].q.clone().multiply(src.bind[s].q.clone().invert());
      return Y180.clone().multiply(q).multiply(Y180.clone().invert()).normalize();
    });
    const h = byName.Hips.p, b = src.bind.Hips.p;
    // ankle positions, for exact leg placement
    const ank = ['L', 'R'].map((s) => {
      const fb = src.bind['Foot.' + s], o = byName['Foot.' + s];
      const q = o.q.clone().multiply(fb.q.clone().invert());
      const p = V(0, 0.085 - fb.p.y, 0).applyQuaternion(q).add(o.p);
      return V(-p.x, p.y, -p.z);
    });
    frames.push({ rot, hip: V(-(h.x - b.x), h.y - b.y, -(h.z - b.z)), ank });
  }
  return { name, dur, loop, frames };
}

// ------------------------------------------------------------------ parts of the source bodies
/** want: "end of the node name/material" -> dye. Everything else is left out. */
export function take(R, f, want) {
  const src = get(f), o = new Soup(), ix = src.joints.map((n) => J[mapJoint(n)]), used = new Set();
  for (const nd of src.j.nodes) {
    if (nd.mesh === undefined) continue;
    for (const pr of src.j.meshes[nd.mesh].primitives) {
      const name = src.j.materials[pr.material].name, key = Object.keys(want).find((k) => { const [a, b] = k.split('/'); return nd.name.endsWith(a) && b === name; }); if (!key) continue; used.add(key);
      const P = src.acc(pr.attributes.POSITION).a, Jn = src.acc(pr.attributes.JOINTS_0).a, W = src.acc(pr.attributes.WEIGHTS_0).a, I = src.acc(pr.indices).a, ws = W instanceof Float32Array ? 1 : W instanceof Uint8Array ? 1 / 255 : 1 / 65535, base = o.n;
      for (let i = 0; i < P.length / 3; i++) {
        const p = V(growArm(-P[i * 3], R.sh, R.el), P[i * 3 + 1], -P[i * 3 + 2]), sk = [];
        for (let k = 0; k < 4; k++) {
          const w = W[i * 4 + k] * ws, j = ix[Jn[i * 4 + k]]; if (!w) continue;
          if (j === J.LowerArmL || j === J.LowerArmR) { // hand twist is spread along the forearm
            const e = Math.abs(R.rest[j].x), wr = Math.abs(R.rest[j === J.LowerArmL ? J.WristL : J.WristR].x), t = smooth(e + 0.02, wr, Math.abs(p.x));
            sk.push([j, w * (1 - t)], [j === J.LowerArmL ? J.TwistL : J.TwistR, w * t]);
          } else sk.push([j, w]);
        }
        o.d(p, want[key], sk.length ? sk : [[J.Hips, 1]]);
      }
      for (let i = 0; i < I.length; i += 3) o.t(base + I[i], base + I[i + 1], base + I[i + 2]);
    }
  }
  for (const k in want) if (!used.has(k)) throw new Error(`${f} has no ${k}`);
  return weld(o);
}
/** Thinner or fuller limbs and trunk on the same bones. belly: metres a paunch stands out. */
export function build(s, R, { arm = 1, leg = 1, trunk = 1, belly = 0, zc = -0.05 } = {}) {
  const r = R.rest, sh = Math.abs(r[J.UpperArmL].x), el = Math.abs(r[J.LowerArmL].x), wr = Math.abs(r[J.WristL].x), hip = r[J.UpperLegL], knee = r[J.LowerLegL], ank = r[J.FootL];
  return s.map((p) => {
    const x = Math.abs(p.x), a = smooth(sh - 0.01, sh + 0.09, x) * (1 - smooth(wr - 0.05, wr + 0.01, x)), l = smooth(hip.y + 0.06, hip.y - 0.12, p.y) * smooth(0.05, 0.16, p.y), t = (1 - smooth(sh - 0.04, sh + 0.05, x)) * smooth(hip.y - 0.05, hip.y + 0.08, p.y) * (1 - smooth(1.42, 1.5, p.y));
    if (a > 0 && p.y > 1.2) { const cy = r[J.UpperArmL].y, cz = x < el ? lerp(r[J.UpperArmL].z, r[J.LowerArmL].z, clamp((x - sh) / (el - sh))) : lerp(r[J.LowerArmL].z, r[J.WristL].z, clamp((x - el) / (wr - el))), k = lerp(1, arm, a); p.y = cy + (p.y - cy) * k; p.z = cz + (p.z - cz) * k; }
    if (l > 0 && x < 0.3) { const cz = p.y > knee.y ? lerp(knee.z, hip.z, clamp((p.y - knee.y) / (hip.y - knee.y))) : lerp(ank.z, knee.z, clamp((p.y - ank.y) / (knee.y - ank.y))), cx = Math.sign(p.x) * Math.abs(hip.x), k = lerp(1, leg, l); p.x = cx + (p.x - cx) * k; p.z = cz + (p.z - cz) * k; }
    if (t > 0) { const k = lerp(1, trunk, t); p.x *= k; p.z = zc + (p.z - zc) * k; if (belly && p.z < zc) p.z -= belly * Math.exp(-(((p.y - (hip.y + 0.17)) / 0.095) ** 2)) * smooth(0.17, 0.02, x) * clamp((zc - p.z) / 0.1); }
  });
}
export const skinDye = (h, k = 1) => mat(mulc(mat(h, 'skin').c, k), 'skin');
export { rad };
