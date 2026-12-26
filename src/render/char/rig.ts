/** Skeleton, animation clips and outfit geometry, read once from models/char.glb (made by tools/build-characters.mjs). */
import * as THREE from 'three';
import { gltf } from '../../assets';

export const CHAR_FILE = 'models/char.glb';

/** Joint indices. The bind pose is a T-pose facing -Z and every joint's bind rotation is identity. */
export const enum J {
  Hips, Abdomen, Torso, Chest, Neck, Head,
  ShoulderL, UpperArmL, LowerArmL, TwistL, WristL, FingersL, TipsL, ThumbL, ThumbTipL,
  ShoulderR, UpperArmR, LowerArmR, TwistR, WristR, FingersR, TipsR, ThumbR, ThumbTipR, IndexR, IndexTipR,
  UpperLegL, LowerLegL, FootL, UpperLegR, LowerLegR, FootR,
}
export const NJ = 32;
/** After the joints: three hand props, one matrix of per-character shader parameters, then the bones of hanging cloth (cloth.ts): eight strips above the knee, eight below, a pendulum. */
export const PROP_SYRINGE = NJ, PROP_MAG = NJ + 1, PROP_NADE = NJ + 2, PARAMS = NJ + 3, CLOTH = NJ + 4, TAIL = CLOTH + 16, NMAT = TAIL + 1;
export const PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 8, 10, 11, 10, 13, 3, 15, 16, 17, 17, 19, 20, 19, 22, 19, 24, 0, 26, 27, 0, 29, 30];

export interface Clip {
  name: string; dur: number; n: number; loop: boolean;
  /** Parent-relative rotations, [joint][frame] xyzw. */
  rot: Float32Array;
  hip: Float32Array; // hips offset from the bind position, [frame] xyz
  ank: Float32Array; // ankle positions, [L/R][frame] xyz
  /** Phase (0..1) where the left foot is planted under the hips. */
  mid: number;
  /** Metres of ground covered by one cycle at stride scale 1. */
  travel: number;
}
export interface Rig { rest: THREE.Vector3[]; off: THREE.Vector3[]; thigh: number; shin: number; upper: number; fore: number; /** leg length relative to the clip actor */ leg: number; /** per joint: turns the bone's true rest direction onto the axis the IK aims (+-X arms, -Y legs) */ fix: THREE.Quaternion[]; /** rest direction of each thumb */ thumb: THREE.Vector3[] }
export interface Outfit { id: string; rig: Rig; attrs: Record<string, THREE.BufferAttribute | THREE.InterleavedBufferAttribute>; groups: Record<string, Uint16Array>; clock: THREE.Vector3; /** how far pack or clothes reach behind the body: upper half, lower half */ back: [number, number]; /** where a braid hangs from */ tail: THREE.Vector3 | null }

export interface CharData { clips: Record<string, Clip>; rigs: Rig[]; outfits: Outfit[]; scale: number; /** second colours of the cloth patterns, linear */ palette: THREE.Vector3[] }
let data: CharData | null = null;

const ANKLE = 0.085;

export function charData(): CharData {
  if (data) return data;
  const outfits: Outfit[] = [], clips: Record<string, Clip> = {};
  interface AnimExtras { fps: number; clips: { name: string; dur: number; n: number; loop: boolean; at: number }[]; rest: number[][]; scale: number; palette: [number, number, number][] }
  const raw = new Map<string, { ud: Record<string, unknown>; meshes: THREE.Mesh[] }>();
  for (const o of gltf(CHAR_FILE).scene.children) {
    const meshes: THREE.Mesh[] = []; o.traverse((m) => { if ((m as THREE.Mesh).isMesh) meshes.push(m as THREE.Mesh); });
    raw.set(o.name, { ud: o.userData, meshes });
  }
  const src = raw.get('anim')!, anim = src.ud as unknown as AnimExtras, q = src.meshes[0].geometry.attributes._q.array, scale = anim.scale;

  const rigs: Rig[] = anim.rest.map((r) => {
    const rest = Array.from({ length: NJ }, (_, i) => new THREE.Vector3(r[i * 3], r[i * 3 + 1], r[i * 3 + 2]));
    const off = rest.map((v, i) => (PARENT[i] < 0 ? v.clone() : v.clone().sub(rest[PARENT[i]])));
    const fix = rest.map(() => new THREE.Quaternion()), aim = (j: J, x: number, y: number) => fix[j].setFromUnitVectors(off[j + 1].clone().normalize(), new THREE.Vector3(x, y, 0));
    aim(J.UpperArmL, -1, 0); aim(J.UpperArmR, 1, 0); fix[J.LowerArmL].setFromUnitVectors(off[J.WristL].clone().normalize(), new THREE.Vector3(-1, 0, 0)); fix[J.LowerArmR].setFromUnitVectors(off[J.WristR].clone().normalize(), new THREE.Vector3(1, 0, 0));
    for (const j of [J.UpperLegL, J.LowerLegL, J.UpperLegR, J.LowerLegR]) aim(j, 0, -1);
    return { rest, off, fix, thumb: [off[J.ThumbTipL].clone().normalize(), off[J.ThumbTipR].clone().normalize()], thigh: off[J.LowerLegL].length(), shin: off[J.FootL].length(), upper: off[J.LowerArmL].length(), fore: off[J.WristL].length(), leg: 1 };
  });
  for (const r of rigs) r.leg = (r.thigh + r.shin) / (rigs[0].thigh + rigs[0].shin);

  const g = new THREE.Quaternion(), pq = new THREE.Quaternion();
  for (const c of anim.clips) {
    const { n } = c, rot = new Float32Array(NJ * n * 4), hip = new Float32Array(n * 3), ank = new Float32Array(n * 6);
    const read = (j: number, f: number, out: THREE.Quaternion) => { const k = (c.at + j * n + f) * 4; return out.set(q[k] / 32767, q[k + 1] / 32767, q[k + 2] / 32767, q[k + 3] / 32767).normalize(); };
    for (let j = 0; j < NJ; j++) for (let f = 0; f < n; f++) {
      read(j, f, g); if (PARENT[j] >= 0) g.premultiply(read(PARENT[j], f, pq).invert());
      const k = (j * n + f) * 4;
      if (f && g.x * rot[k - 4] + g.y * rot[k - 3] + g.z * rot[k - 2] + g.w * rot[k - 1] < 0) g.set(-g.x, -g.y, -g.z, -g.w);
      rot[k] = g.x; rot[k + 1] = g.y; rot[k + 2] = g.z; rot[k + 3] = g.w;
    }
    const v = (row: number, f: number, k: number) => (q[(c.at + (NJ + row) * n + f) * 4 + k] / 32767) * scale;
    for (let f = 0; f < n; f++) for (let k = 0; k < 3; k++) { hip[f * 3 + k] = v(0, f, k); ank[f * 3 + k] = v(1, f, k); ank[(n + f) * 3 + k] = v(2, f, k); }
    const clip: Clip = { name: c.name, dur: c.dur, n, loop: c.loop, rot, hip, ank, mid: 0, travel: 1 };
    if (c.loop && c.name !== 'Idle') measure(clip, c.name === 'Run_Back' ? -1 : 1, rigs[0].rest[J.Hips].z);
    clips[c.name] = clip;
  }

  for (let i = 0; raw.has('s' + i); i++) {
    const { ud, meshes } = raw.get('s' + i)!, a = meshes[0].geometry.attributes as Record<string, THREE.BufferAttribute>, groups: Record<string, Uint16Array> = {};
    for (const m of meshes) groups[(m.material as THREE.Material).name] = m.geometry.index!.array as Uint16Array;
    outfits.push({
      id: ud.id as string, rig: rigs[ud.rig as number], groups, clock: new THREE.Vector3(...(ud.clock as [number, number, number])), back: ud.back as [number, number],
      tail: ud.tail ? new THREE.Vector3(...(ud.tail as [number, number, number])) : null,
      attrs: { ...split(a._p, 'position', 'aU'), ...split(a._n, 'normal', 'aV'), aCol: a._c, aMat: a._m, skinIndex: a._j, skinWeight: a._w },
    });
  }
  return (data = { clips, rigs, outfits, scale, palette: anim.palette.map((c) => new THREE.Vector3(...c)) });
}
/** The fourth numbers of place and normal are the cloth coordinates: one buffer read as two attributes. */
function split(a: THREE.BufferAttribute, xyz: string, w: string) { const b = new THREE.InterleavedBuffer(a.array as THREE.TypedArray, 4); return { [xyz]: new THREE.InterleavedBufferAttribute(b, 3, 0, true), [w]: new THREE.InterleavedBufferAttribute(b, 1, 3, true) }; }

/** Finds when the left foot passes under the hips on the ground, and how fast it travels there. */
function measure(c: Clip, dir: number, hz: number) {
  const { n, ank } = c, at = (f: number, k: number) => ank[((f % n) + n) % n * 3 + k];
  let best = 0, bd = 9;
  for (let f = 0; f < n; f++) { const lo = at(f, 1) < ANKLE + 0.03, d = Math.abs(at(f, 2) - hz) + (lo ? 0 : 5); if (d < bd) { bd = d; best = f; } }
  // sub-frame crossing
  const z0 = at(best, 2) - hz, z1 = at(best + 1, 2) - hz, z_ = at(best - 1, 2) - hz;
  let mid = best; if (z0 * z1 < 0) mid = best + z0 / (z0 - z1); else if (z0 * z_ < 0) mid = best - z0 / (z0 - z_);
  c.mid = (mid / n + 1) % 1;
  // stance speed: central part of the plant
  let s = 0, k = 0; for (let f = best - 2; f < best + 2; f++) { s += (at(f + 1, 2) - at(f, 2)) * dir; k++; }
  c.travel = (s / k) * n;
}

/** Indices of the vertex groups that make up one look, joined and cached. */
const geos = new Map<string, THREE.BufferGeometry>();
export function charGeometry(skin: number, vest: number, helmet: boolean, far: boolean): THREE.BufferGeometry {
  const key = `${skin}|${vest}|${helmet ? 1 : 0}|${far ? 1 : 0}`;
  let g = geos.get(key);
  if (!g) {
    const o = charData().outfits[skin], f = far ? 'f' : '', want = ['body', helmet ? 'hairU' : 'hair', helmet ? 'helm' : '', vest ? 'v' + vest : 'drape', 'pack', 'clock'].filter(Boolean).map((n) => f + n);
    if (!far) want.push('props');
    const parts = want.map((n) => o.groups[n]).filter(Boolean), ix = new Uint16Array(parts.reduce((a, p) => a + p.length, 0));
    let at = 0; for (const p of parts) { ix.set(p, at); at += p.length; }
    g = new THREE.BufferGeometry();
    for (const k in o.attrs) g.setAttribute(k, o.attrs[k]);
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.3);
    geos.set(key, g);
  }
  return g;
}
