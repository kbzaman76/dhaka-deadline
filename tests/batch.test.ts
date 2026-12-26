/** What the quick start rests on: finished arrays put straight into three's BatchedMesh, walls and props built apart, and names inside three that have no public door. */
process.env.DEADLINE_MAP = 'city';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import type { PropGeo } from '../shared/map/structures/mesh';
import type { Base } from '../src/render/structures-data';

type Inside = { _geometryInfo: Record<string, unknown>[]; _geometryCount: number; _nextVertexStart: number; _nextIndexStart: number; _geometryInitialized: boolean; _instanceInfo: unknown[] };
test('a ready batch is the same inside as one that three filled piece by piece', async () => {
  const { readyBatch } = await import('../src/render/batch');
  const parts = [new THREE.BoxGeometry(1, 2, 3).translate(4, 0, 0), new THREE.SphereGeometry(1, 5, 4), new THREE.PlaneGeometry(2, 2)], nv = parts.reduce((n, g) => n + g.attributes.position.count, 0), ni = parts.reduce((n, g) => n + g.index!.count, 0);
  const mat = new THREE.MeshBasicMaterial(), slow = new THREE.BatchedMesh(parts.length, nv, ni, mat), pos = new Float32Array(nv * 3), idx = new Uint16Array(ni); let v0 = 0, i0 = 0;
  const runs = parts.map((g) => {
    slow.addInstance(slow.addGeometry(g)); const p = g.attributes.position, box = new THREE.Box3().setFromBufferAttribute(p as THREE.BufferAttribute), r = { v0, nv: p.count, i0, ni: g.index!.count, min: box.min.toArray(), max: box.max.toArray() };
    pos.set(p.array, v0 * 3); for (let i = 0; i < r.ni; i++) idx[i0 + i] = g.index!.getX(i) + v0; v0 += r.nv; i0 += r.ni; return r;
  });
  const quick = readyBatch([['position', pos.slice(), 3]], idx.slice(), runs, mat), a = slow as unknown as Inside, b = quick as unknown as Inside;
  // three works the spheres out when it first needs them
  for (let i = 0; i < parts.length; i++) { slow.getBoundingBoxAt(i, new THREE.Box3()); slow.getBoundingSphereAt(i, new THREE.Sphere()); assert.deepEqual(Object.keys(b._geometryInfo[i]).sort(), Object.keys(a._geometryInfo[i]).sort()); for (const k of ['vertexStart', 'vertexCount', 'reservedVertexCount', 'indexStart', 'indexCount', 'reservedIndexCount', 'start', 'count', 'active', 'boundingBox']) assert.deepEqual(b._geometryInfo[i][k], a._geometryInfo[i][k], k); }
  for (const k of ['_geometryCount', '_nextVertexStart', '_nextIndexStart', '_geometryInitialized'] as const) assert.equal(b[k], a[k], k);
  assert.equal(b._instanceInfo.length, a._instanceInfo.length);
  assert.deepEqual([...quick.geometry.attributes.position.array], [...slow.geometry.attributes.position.array]); assert.deepEqual([...quick.geometry.index!.array], [...slow.geometry.index!.array]);
  assert.deepEqual(Object.keys(a).filter((k) => k.startsWith('_')).sort(), Object.keys(b).filter((k) => k.startsWith('_')).sort());
});

test('walls and props built by two workers are the same as built by one', async () => {
  const [{ NodeIO }, { ALL_EXTENSIONS }, { MeshoptDecoder }] = await Promise.all([import('@gltf-transform/core'), import('@gltf-transform/extensions'), import('meshoptimizer')]);
  const [{ getMap }, { fieldOf, propsOf }, { LightField }, { makeBase, makeProps, Town }, { joinBase }, { SUN }] = await Promise.all([import('../shared/map'), import('../shared/map/structures/scene'), import('../shared/map/structures/light'), import('../src/render/structures-data'), import('../src/render/structures-join'), import('../src/render/sun')]);
  await MeshoptDecoder.ready; const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read('public/models/props.glb'), glb = new Map<string, PropGeo>();
  for (const n of doc.getRoot().listNodes()) {
    const m = n.getMesh(); if (!m) continue; const p = m.listPrimitives()[0], P = p.getAttribute('POSITION')!, N = p.getAttribute('NORMAL')!, C = p.getAttribute('COLOR_0'), c = P.getCount(), pos = new Float32Array(c * 3), nor = new Float32Array(c * 3), col = new Uint8Array(c * 3), W = n.getWorldMatrix(), e: number[] = [];
    for (let i = 0; i < c; i++) { P.getElement(i, e); for (let r = 0; r < 3; r++) pos[i * 3 + r] = W[r] * e[0] + W[4 + r] * e[1] + W[8 + r] * e[2] + W[12 + r]; N.getElement(i, e); nor.set(e.slice(0, 3), i * 3); if (C) { C.getElement(i, e); col.set(e.slice(0, 3).map((v) => v * 255), i * 3); } }
    glb.set((n.getName() || m.getName()).replace(/_\d+$/, ''), { pos, nor, col, idx: p.getIndices()!.getArray()! } as unknown as PropGeo);
  }
  const map = getMap(), field = new LightField(fieldOf(map, [SUN.x, SUN.y, SUN.z])), props = propsOf(map), town = new Town(map.parts, props), c = { shadows: true, high: false };
  const pieces = (x: Base) => { const o = new Map<string, string>(); for (const { b, cast } of x.batches) for (const p of b.list) { const h = (k: 'pos' | 'uv' | 'nor' | 'lm' | 'col' | 'dat', n: number) => Buffer.from(b[k].buffer, b[k].byteOffset + p.v0 * n * b[k].BYTES_PER_ELEMENT, p.nv * n * b[k].BYTES_PER_ELEMENT).toString('base64'); assert.ok(!o.has(p.key), 'twice ' + p.key); o.set(p.key, JSON.stringify([cast, p.cell, p.kind, p.nv, p.ni, p.min, p.max]) + h('pos', 3) + h('uv', 2) + h('nor', 4) + h('lm', 4) + h('col', 4) + h('dat', 4) + [...b.idx.subarray(p.i0, p.i0 + p.ni)].map((i) => i - p.v0).join()); } return o; };
  const whole = makeBase(town, glb, field, c), both = joinBase(makeBase(town, glb, field, c, true), makeProps(props, glb, c)), A = pieces(whole), B = pieces(both);
  assert.ok(A.size > 1000); assert.equal(B.size, A.size); assert.deepEqual([...A].filter(([k, v]) => B.get(k) !== v).map(([k]) => k), []);
  assert.deepEqual(both.tiles, whole.tiles); assert.equal(both.H, whole.H); assert.equal(both.defs.length, whole.defs.length);
});

test('three still has the inner names that src/render/warm.ts and send.ts use', () => {
  assert.equal(THREE.REVISION, '188', 'look through batch.ts, warm.ts and send.ts before moving to another three.js');
  const src = (f: string) => readFileSync(`node_modules/three/src/${f}`, 'utf8');
  assert.match(src('extras/PMREMGenerator.js'), /_cubeMapGenerator/); assert.match(src('renderers/webgl/WebGLTextures.js'), /__webglTexture/); assert.match(src('renderers/webgl/WebGLTextures.js'), /dataReady/);
});
