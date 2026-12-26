/** Opens public/models/people.glb: one geometry per look and level of detail, and the clips baked for the four rigs. Kept for the whole session. */
import * as THREE from 'three';
import { gltf } from '../../assets';
import { bakeClips, type Clips } from './people-pose';
import { LODS, NB, type LookId } from './people-rig';
import { shade } from './people-shade';

export const PEOPLE_GLB = 'models/people.glb';
/** Frames side by side in a row of the pose texture. */
export const ROW = 8;
export interface PeopleData { /** look -> level -> geometry */ geo: Map<LookId, THREE.BufferGeometry[]>; clips: Clips; pose: THREE.DataTexture; verts: number; indices: number; /** milliseconds it took */ ms: { mesh: number; bake: number } }
let data: PeopleData | null = null;
export function peopleData(): PeopleData {
  if (data) return data; const t0 = performance.now(), scene = gltf(PEOPLE_GLB).scene, geo = new Map<LookId, THREE.BufferGeometry[]>(); let rest: number[][] = [], verts = 0, indices = 0;
  for (const node of scene.children) {
    if (node.userData.rest) { rest = node.userData.rest as number[][]; continue; }
    const lods: THREE.BufferGeometry[] = []; for (const m of node.children as THREE.Mesh[]) {
      const a = m.geometry.attributes, P = a._p.array, J = a._j.array, W = a._w.array, s = shade(P, m.geometry.index!.array), n = s.n, pos = new Float32Array(n * 3), c = new Uint8Array(n * 4), j = new Uint8Array(n * 4), w = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) { const v = s.from[i] * 4, o = i * 4; pos[i * 3] = P[v] / 2000; pos[i * 3 + 1] = P[v + 1] / 2000; pos[i * 3 + 2] = P[v + 2] / 2000; c[o] = P[v + 3] & 255; c[o + 1] = ((P[v + 3] >> 8) & 127) * 2; for (let k = 0; k < 4; k++) { j[o + k] = J[v + k]; w[o + k] = W[v + k]; } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(s.nr, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(c, 4)); g.setAttribute('aJ', new THREE.BufferAttribute(j, 4)); g.setAttribute('aW', new THREE.BufferAttribute(w, 4, true)); g.setIndex(new THREE.BufferAttribute(s.index, 1));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.15); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 2.1, 1)); verts += n; indices += s.index.length; lods.push(g);
    }
    if (lods.length !== LODS) throw new Error('people.glb: ' + node.name); geo.set(node.name as LookId, lods);
  }
  const t1 = performance.now(), clips = bakeClips(rest), w = ROW * NB * 3, h = Math.ceil(clips.frames / ROW), px = new Float32Array(w * h * 4); px.set(clips.data);
  const pose = new THREE.DataTexture(px, w, h, THREE.RGBAFormat, THREE.FloatType); pose.needsUpdate = true; pose.name = 'people-pose';
  return (data = { geo, clips, pose, verts, indices, ms: { mesh: t1 - t0, bake: performance.now() - t1 } });
}
