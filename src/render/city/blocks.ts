/**
 * The closed buildings of the city (map.city.blocks): about 2,700 boxes that look like Dhaka.
 * blocks-plan decides what each one is, blocks-walls draws the boxes (one multi-draw call, facades laid out in the shader),
 * blocks-parts adds what sticks out near the camera (three instanced calls), blocks-signs paints the signboards.
 */
import * as THREE from 'three';
import type { City } from '../../../shared/map/dhaka/city';
import type { V3 } from '../../contracts';
import type { Quality } from '../../quality';
import { taken } from '../../prep/box';
import { uploadOnce } from '../free';
import { SUN_DIR } from '../look';
import { SURF_M, partDepth, partMaterial, wallDepth, wallMaterial, type Uni } from './blocks-mat';
import { blocksData } from './blocks-data';
import { Pools, signAtlas, wallMesh } from './blocks-mesh';
import { RANGES } from './blocks-parts';
import { HM, heightMap, sunMap } from './blocks-plan';
import { TEX_FILES, blockTextures } from './blocks-tex';

export const BLOCK_ASSETS: string[] = TEX_FILES;
export interface BlocksApi { update(camPos: V3): void; dispose(): void }

export function createBlocks(scene: THREE.Scene, city: City, q: Quality): BlocksApi {
  let heights: Float32Array | undefined; const t0 = performance.now(), H = () => (heights ??= heightMap(city)), made = taken('blocks', () => blocksData(city, H(), q)), t1 = performance.now();
  const sun = new THREE.DataTexture(taken('sun', () => sunMap(H(), SUN_DIR)), HM.w, HM.h, THREE.RedFormat); sun.magFilter = sun.minFilter = THREE.LinearFilter; sun.unpackAlignment = 1; sun.needsUpdate = true; uploadOnce(sun);
  const t2 = performance.now(), tex = blockTextures(q), t3 = performance.now(), R = RANGES[q.name];
  const uni: Uni = { uMat: { value: tex.mat }, uUp: { value: tex.up }, uGnd: { value: tex.gnd }, uPick: { value: tex.pick }, uSign: { value: null }, uRects: { value: null }, uSunH: { value: sun }, uShadowR: { value: q.shadowRange }, uRail: { value: new THREE.Vector2(R[1] * 0.78, R[1] * 0.96) }, uSc: { value: SURF_M }, uCam: { value: new THREE.Vector3() } };
  const signs = signAtlas(q, (t) => { uni.uSign.value = t; }), t4 = performance.now(); uni.uRects.value = signs.rects;
  const kinds = ['box', 'cut', 'tank'] as const, wm = wallMaterial(q, uni), wd = wallDepth(), pm = kinds.map((k) => partMaterial(q, uni, k)), pd = kinds.map((k) => partDepth(uni, k));
  const walls = wallMesh(made.walls, q, wm, wd), t5 = performance.now(), parts = made.parts, pools = new Pools(parts, q, pm, pd), t6 = performance.now();
  const group = new THREE.Group(); group.name = 'blocks'; group.add(walls.mesh, ...pools.meshes); scene.add(group);
  const cam = uni.uCam.value as THREE.Vector3;
  console.debug(`city blocks: ${(t6 - t0).toFixed(0)} ms (plan ${(t1 - t0).toFixed(0)}, sun ${(t2 - t1).toFixed(0)}, textures ${(t3 - t2).toFixed(0)}, signs ${(t4 - t3).toFixed(0)}, walls ${(t5 - t4).toFixed(0)}, parts ${(t6 - t5).toFixed(0)}), ${walls.tris} wall triangles, ${parts.count} parts`);
  return {
    update(p) { cam.copy(p); pools.update(p.x, p.y, p.z); },
    dispose() { scene.remove(group); walls.dispose(); pools.dispose(); for (const m of [wm, wd, ...pm, ...pd]) m.dispose(); tex.dispose(); signs.dispose(); sun.dispose(); },
  };
}
