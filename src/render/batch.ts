/** A batch around arrays that are finished already. BatchedMesh.addGeometry() would allocate its own and copy piece by piece, vertex by vertex. */
import * as THREE from 'three';

/** One piece within the arrays: first vertex and index, how many, and its box. */
export interface Run { v0: number; nv: number; i0: number; ni: number; min: number[]; max: number[] }
export type Column = [name: string, data: THREE.TypedArray, size: number, /** 0..255 stands for 0..1 */ unit?: boolean, /** its bytes will change later */ keep?: boolean];
/** Gives the arrays of a finished attribute back once they are on the graphics card: nobody reads them again, and a lost context reloads the page. */
function release(this: THREE.BufferAttribute) { this.array = new (this.array.constructor as new (n: number) => THREE.TypedArray)(0); }
/** Indices count from the start of the arrays. Every piece gets one instance. Leans on fields of BatchedMesh in three r188, which tests/batch.test.ts watches. */
export function readyBatch(cols: Column[], idx: Uint16Array | Uint32Array, runs: Run[], mat: THREE.Material): THREE.BatchedMesh {
  const nv = cols[0][1].length / cols[0][2], B = new THREE.BatchedMesh(runs.length, nv, idx.length, mat), g = B.geometry, X = B as unknown as { _geometryInitialized: boolean; _geometryInfo: unknown[]; _geometryCount: number; _nextVertexStart: number; _nextIndexStart: number };
  for (const [n, a, k, unit, keep] of cols) { const t = new THREE.BufferAttribute(a, k, unit); if (!keep) t.onUpload(release); g.setAttribute(n, t); }
  const ix = new THREE.BufferAttribute(idx, 1); ix.onUpload(release); g.setIndex(ix); X._geometryInitialized = true;
  runs.forEach((c, i) => {
    const box = new THREE.Box3(new THREE.Vector3(...c.min), new THREE.Vector3(...c.max));
    X._geometryInfo.push({ vertexStart: c.v0, vertexCount: c.nv, reservedVertexCount: c.nv, indexStart: c.i0, indexCount: c.ni, reservedIndexCount: c.ni, start: c.i0, count: c.ni, boundingBox: box, boundingSphere: box.getBoundingSphere(new THREE.Sphere()), active: true });
    X._geometryCount = i + 1; B.addInstance(i);
  });
  X._nextVertexStart = nv; X._nextIndexStart = idx.length; return B;
}
