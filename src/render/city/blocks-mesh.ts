/** The three.js side of the closed buildings: meshes and textures around the arrays that blocks-walls, blocks-parts and blocks-signs work out, which may happen in a worker. */
import * as THREE from 'three';
import type { Quality } from '../../quality';
import { readyBatch } from '../batch';
import { SUN_DIR } from '../look';
import { painted } from '../painted';
import { BOX, CAPS, CUT, RANGES, TANK, type PartLists } from './blocks-parts';
import { SIGN_COUNT, bareSigns, paintSigns, signSheet } from './blocks-signs';
import type { Walls } from './blocks-walls';

// ------------------------------------------------------------------ walls
export interface WallMesh { mesh: THREE.BatchedMesh; tris: number; verts: number; dispose(): void }
export function wallMesh(w: Walls, q: Quality, mat: THREE.Material, depth: THREE.Material): WallMesh {
  const M = readyBatch([['position', w.pos, 3], ['normal', w.nor, 4, true], ['aUv', w.uv, 2], ['aW', w.w, 3], ['aSt', w.st, 4, true], ['aMo', w.mo, 4, true], ['aTi', w.ti, 4, true], ['aAc', w.ac, 4, true]], w.idx, w.list, mat);
  M.name = 'blocks-walls'; M.matrixAutoUpdate = false; M.frustumCulled = false; M.castShadow = M.receiveShadow = q.shadows; M.customDepthMaterial = depth; M.raycast = () => {};
  return { mesh: M, tris: w.ni / 3, verts: w.nv, dispose() { M.dispose(); } };
}

// ------------------------------------------------------------------ parts
/** Corner mesh of a part: front, right side and cap; the shader mirrors them toward the camera. */
function corner(cap: boolean): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), p = [-0.5, 0, 1, 0.5, 0, 1, 0.5, 1, 1, -0.5, 1, 1, 0.5, 0, 1, 0.5, 0, 0, 0.5, 1, 0, 0.5, 1, 1], n = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0], i = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7];
  if (cap) { p.push(-0.5, 1, 1, 0.5, 1, 1, 0.5, 1, 0, -0.5, 1, 0); n.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0); i.push(8, 9, 10, 8, 10, 11); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(i); return g;
}
/** Half a barrel that turns to the camera, and its lid. */
function barrel(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), p: number[] = [], i: number[] = [], S = 5, C = 9; for (let a = 0; a <= S; a++) p.push((a / S) * 2 - 1, 0, 0, (a / S) * 2 - 1, 1, 0); for (let a = 0; a < S; a++) i.push(a * 2, a * 2 + 2, a * 2 + 1, a * 2 + 1, a * 2 + 2, a * 2 + 3);
  const o = p.length / 3; p.push(0, 0, 1); for (let a = 0; a <= C; a++) p.push(a / C, 1, 1); for (let a = 0; a < C; a++) i.push(o, o + 1 + a, o + 2 + a);
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length), 3)); g.setIndex(i); return g;
}
export class Pools {
  readonly meshes: THREE.Mesh[] = []; readonly used = [0, 0, 0]; private near = [0, 0, 0]; dropped = 0;
  private attrs: THREE.InstancedBufferAttribute[][] = []; private lx = 1e9; private ly = 0; private lz = 0; private readonly range = [0, 1, 2, 3].map(() => ({ start: 0, count: 0 }));
  private ranges: { start: number; count: number }[][] = [];
  constructor(private readonly src: PartLists, private readonly q: Quality, mats: THREE.Material[], depths: THREE.Material[]) {
    void this.range;
    for (let k = 0; k < 3; k++) {
      const c = k === TANK ? barrel() : corner(k === BOX), g = new THREE.InstancedBufferGeometry(), cap = CAPS[q.name][k]; g.setAttribute('position', c.getAttribute('position')); g.setAttribute('normal', c.getAttribute('normal')); g.setIndex(c.index);
      const at = [new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), new THREE.InstancedBufferAttribute(new Uint8Array(cap * 4), 4, true), new THREE.InstancedBufferAttribute(new Uint8Array(cap * 4), 4, true)];
      at.forEach((a, i) => { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(['iA', 'iB', 'iC', 'iD'][i], a); }); g.instanceCount = 0; this.attrs.push(at); this.ranges.push(at.map(() => ({ start: 0, count: 0 })));
      const m = new THREE.Mesh(g, mats[k]); m.name = 'blocks-' + ['boxes', 'cutouts', 'tanks'][k]; m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = q.shadows; m.castShadow = q.shadows && (k !== CUT || q.name === 'high'); m.customDepthMaterial = depths[k]; m.raycast = () => {};
      // only what stands near the shadow box is drawn into it, and small things only at high quality
      m.onBeforeShadow = () => { g.instanceCount = this.near[k]; }; m.onAfterShadow = () => { g.instanceCount = this.used[k]; };
      this.meshes.push(m);
    }
  }
  /** Copy what is in reach of the camera into the instance buffers. Nothing is allocated. */
  update(x: number, y: number, z: number, force = false) {
    if (!force && Math.abs(x - this.lx) + Math.abs(y - this.ly) + Math.abs(z - this.lz) < 2) return; this.lx = x; this.ly = y; this.lz = z; this.dropped = 0;
    const R = RANGES[this.q.name], fine = this.q.name === 'high', sh = this.q.shadows ? this.q.shadowRange + (fine ? 12 : 4) : 0;
    for (let k = 0; k < 3; k++) {
      const at = this.attrs[k], cap = CAPS[this.q.name][k]; let n = 0;
      for (let pass = 0; pass < 2; pass++) {
        if (pass === 1) this.near[k] = n;
        for (let c = 0; c < 4; c++) {
          const l = this.src.lists[k * 4 + c], u = l.run, reach = R[c] + 2;
          for (let i = 0; i < l.rn; i++) {
            const o = i * 7, dx = x - u[o], dz = z - u[o + 2], hl = u[o + 5], far = reach + hl; if (dx > far || dx < -far || dz > far || dz < -far) continue;
            const nx = u[o + 3], nz = u[o + 4], face = dx * nx + dz * nz, wall = nx !== 0 || nz !== 0; const dy = Math.max(0, Math.abs(y - u[o + 1]) - u[o + 6]), fl = Math.max(0, Math.sqrt(dx * dx + dz * dz) - hl), d2 = fl * fl + dy * dy; if (d2 > reach * reach) continue;
            const cast = sh && !wall && c > 1 ? sh + 24 : sh, inShade = d2 < cast * cast && (c > 0 || fine) && (!wall || nx * SUN_DIR.x + nz * SUN_DIR.z > -0.05); // stair rooms and tanks throw their shadows far; what hangs on a wall away from the sun is in the shade of its house
            if (inShade !== (pass === 0)) continue; if (wall && face < -2.2 && !inShade && d2 > 196) continue; if (!wall && y < u[o + 1] - 8 && (c < 2 || fl > reach * 0.5)) continue; // behind the wall by more than one refill step, and not just round the corner; roof things the shader has already shrunk away
            const s = l.at[i], m = Math.min(l.at[i + 1] - s, cap - n); if (m < l.at[i + 1] - s) this.dropped += l.at[i + 1] - s - m; if (m <= 0) continue;
            copy(at[0].array as Float32Array, l.a, n * 4, s * 4, m * 4); copy(at[1].array as Float32Array, l.b, n * 4, s * 4, m * 4); copy(at[2].array as Uint8Array, l.c, n * 4, s * 4, m * 4); copy(at[3].array as Uint8Array, l.d, n * 4, s * 4, m * 4); n += m;
          }
        }
      }
      this.used[k] = n; (this.meshes[k].geometry as THREE.InstancedBufferGeometry).instanceCount = n; this.meshes[k].visible = n > 0;
      for (let a = 0; a < 4; a++) { const r = this.ranges[k][a]; r.count = n * 4; at[a].updateRanges.length = 0; if (n) { at[a].updateRanges.push(r); at[a].needsUpdate = true; } }
    }
  }
  dispose() { for (const m of this.meshes) m.geometry.dispose(); }
}
/** Plain loop: subarray() would allocate a view for every wall. */
function copy(to: Float32Array | Uint8Array, from: Float32Array | Uint8Array, a: number, b: number, n: number) { for (let i = 0; i < n; i++) to[a + i] = from[b + i]; }

// ------------------------------------------------------------------ signs
/** rects: x, y, w, h of every sign, 0..1. */
export interface SignAtlas { rects: THREE.DataTexture; dispose(): void }
let warned = false;
export function signAtlas(q: Quality, use: (t: THREE.Texture) => void): SignAtlas {
  const s = signSheet(q.name), { W, H, cells } = s; if (s.z < 1 && !warned) { warned = true; console.warn(`city signs: ${SIGN_COUNT} do not fit at full size, painted at ${Math.round(s.z * 100)} %`); }
  const n = Math.min(256, cells.length), d = new Float32Array(256 * 4); for (let i = 0; i < 256; i++) { const r = cells[i % n]; d.set([(r[0] + 1) / W, (r[1] + 1) / H, (r[2] - 2) / W, (r[3] - 2) / H], i * 4); }
  const rects = new THREE.DataTexture(d, 256, 1, THREE.RGBAFormat, THREE.FloatType); rects.needsUpdate = true;
  // 16 bits are enough for flat sign paint and half the memory; the shader decodes sRGB
  const look = (t: THREE.Texture) => { t.type = THREE.UnsignedShort5551Type; t.anisotropy = q.name === 'high' ? 8 : q.name === 'mid' ? 4 : 1; };
  const stop = painted('signs', s, SIGN_COUNT, false, [139, 135, 124, 255], look, (g) => bareSigns(g, s), (g, from, until) => paintSigns(g, s.k, cells, from, until), use);
  return { rects, dispose() { stop(); rects.dispose(); } };
}
