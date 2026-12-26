/**
 * Quaternius CC0 props -> public/models/props.glb (one named mesh per prop, sRGB vertex colours, no textures).
 *   node tools/build-props.mjs "<assets folder>"
 */
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import path from 'node:path';
import { statSync, mkdirSync } from 'node:fs';

const root = process.argv[2];
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const T = 'toonenv/', Z = 'zombie/Environment/glTF/', V = 'zombie/Vehicles/glTF/';
// muted palette for the flat-colour pack
const PAL = { Grey: 0x8a8f90, Grey2: 0x6d7172, DarkGrey: 0x4b4f50, Black: 0x292826, Red: 0x9c4231, DarkRed: 0x6f2f25, Yellow: 0xd2a23c, White: 0xd8d2c0, Wood: 0x9c7348, Wood_Light: 0xb98d58, Cardboard: 0xa98257, Tape: 0xb6a988, Rust: 0x7d4a30, Rust2: 0x94603f, Green: 0x55704a, Orange: 0xc7703a, Brown: 0x7d5a40, Sack: 0xb3a077, Oil: 0x2a2320, Blue: 0x3f6485, Headlights: 0xf2e6c4, BrakeLight: 0x9a2a22, Light: 0xffe2ac };
/** name: [file, scale or [target axis size], max triangles, options] */
const LIST = {
  crate: [T + 'Crate', { unit: 1 }, 264], boxes: [T + 'CardboardBoxes_2', 1, 108],
  barrel: [Z + 'Barrel', 0.84, 260], barrelBlue: [Z + 'Barrel', 0.84, 260, { hue: 0x3f6f8f }],
  pickup: [V + 'Vehicle_Pickup', 0.95, 2200, { body: 0x3d6d86 }], pickupWhite: [V + 'Vehicle_Pickup', 0.95, 2200, { body: 0xd6cfbe }],
  truck: [V + 'Vehicle_Truck', 1.08, 2400, { body: 0xb98a2e }], sports: [V + 'Vehicle_Sports', 0.84, 2000, { body: 0x8f3b30 }],
  wreck: [T + 'Debris_BrokenCar', 0.88, 1500], dumpster: [T + 'TrashContainer', 0.87, 302], pipes: [T + 'Pipes', 1, 420],
  tyres: [Z + 'Wheels_Stack', 1.15, 620], sofa: [T + 'Sofa', 0.66, 416], pallet: [T + 'Pallet', 0.78, 176], cone: [T + 'TrafficCone', 1, 168],
  planks: [T + 'WoodPlanks', 1, 150], papers: [T + 'Debris_Papers_1', 1, 12],
};
const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const out = new Document(); out.createBuffer();
const scene = out.createScene('props');
let atlas = null, tris = 0;
for (const [name, [file, scale, max, opt = {}]] of Object.entries(LIST)) {
  const doc = await io.read(path.join(root, file + '.gltf'));
  const P = [], N = [], C = [], I = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const m = node.getWorldMatrix(), tp = (v, w) => [0, 1, 2].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + (w ? m[12 + r] : 0));
    for (const pr of mesh.listPrimitives()) {
      const mat = pr.getMaterial(), tex = mat?.getBaseColorTexture(), pos = pr.getAttribute('POSITION'), nor = pr.getAttribute('NORMAL'), uv = pr.getAttribute('TEXCOORD_0'), idx = pr.getIndices(), base = P.length / 3;
      if (tex && !atlas) { const r = await sharp(Buffer.from(tex.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }); atlas = { d: r.data, w: r.info.width, h: r.info.height }; }
      const flat = PAL[mat?.getName()] ?? 0x9a968c;
      for (let i = 0; i < pos.getCount(); i++) {
        P.push(...tp(pos.getElement(i, []), 1)); const n = tp(nor.getElement(i, []), 0), l = Math.hypot(...n) || 1; N.push(n[0] / l, n[1] / l, n[2] / l);
        let c = rgb(flat);
        if (tex) {
          const [u, v] = uv.getElement(i, []), x = Math.min(atlas.w - 1, Math.max(0, Math.floor((u - Math.floor(u)) * atlas.w))), y = Math.min(atlas.h - 1, Math.max(0, Math.floor((v - Math.floor(v)) * atlas.h))), o = (y * atlas.w + x) * 3;
          c = [atlas.d[o], atlas.d[o + 1], atlas.d[o + 2]];
          const mx = Math.max(...c), mn = Math.min(...c), sat = mx ? (mx - mn) / mx : 0, lum = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11);
          if ((opt.hue || opt.body) && sat > 0.35 && lum > 45) { const t = rgb(opt.hue ?? opt.body), k = Math.min(1.25, 0.55 + lum / 230); c = t.map((q) => Math.min(255, q * k)); }
          else c = c.map((q) => lum + (q - lum) * 0.62); // pull the toy saturation down
        }
        C.push(...c);
      }
      if (idx) for (let i = 0; i < idx.getCount(); i++) I.push(base + idx.getScalar(i)); else for (let i = 0; i < pos.getCount(); i++) I.push(base + i);
    }
  }
  // centre on x/z, sit on y = 0, scale
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < P.length; i++) { const a = i % 3; lo[a] = Math.min(lo[a], P[i]); hi[a] = Math.max(hi[a], P[i]); }
  const s = typeof scale === 'number' ? [scale, scale, scale] : [0, 1, 2].map((a) => scale.unit / (hi[a] - lo[a]));
  for (let i = 0; i < P.length; i++) { const a = i % 3; P[i] = (P[i] - (a === 1 ? lo[1] : (lo[a] + hi[a]) / 2)) * s[a]; }
  let index = new Uint32Array(I); const pos = new Float32Array(P), before = I.length / 3;
  if (before > max) { const attr = new Float32Array(P.length * 2); for (let i = 0; i < P.length / 3; i++) for (let k = 0; k < 3; k++) { attr[i * 6 + k] = N[i * 3 + k]; attr[i * 6 + 3 + k] = C[i * 3 + k] / 255; } [index] = MeshoptSimplifier.simplifyWithAttributes(index, pos, 3, attr, 6, [0.3, 0.3, 0.3, 0.8, 0.8, 0.8], null, max * 3, 0.06, ['Prune']); if (index.length / 3 > max * 1.25) [index] = MeshoptSimplifier.simplifySloppy(index, pos, 3, null, max * 3, 0.05); }
  const map = new Map(), order = []; const ix = index.map((v) => { if (!map.has(v)) { map.set(v, order.length); order.push(v); } return map.get(v); });
  const pick = (src, Ty, k = 1) => { const a = new Ty(order.length * 3); order.forEach((v, i) => { for (let q = 0; q < 3; q++) a[i * 3 + q] = src[v * 3 + q] * k; }); return a; };
  const acc = (a, norm) => out.createAccessor().setType('VEC3').setArray(a).setNormalized(!!norm).setBuffer(out.getRoot().listBuffers()[0]);
  const prim = out.createPrimitive().setAttribute('POSITION', acc(pick(P, Float32Array))).setAttribute('NORMAL', acc(pick(N, Float32Array))).setAttribute('COLOR_0', acc(pick(C, Uint8Array), true)).setIndices(out.createAccessor().setType('SCALAR').setArray(new Uint16Array(ix)).setBuffer(out.getRoot().listBuffers()[0]));
  scene.addChild(out.createNode(name).setMesh(out.createMesh(name).addPrimitive(prim)));
  tris += ix.length / 3;
  console.log(name.padEnd(12), before, '->', ix.length / 3, 'size', [0, 1, 2].map((a) => ((hi[a] - lo[a]) * s[a]).toFixed(2)).join(' x '));
}
await out.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 12, quantizeNormal: 8 }));
out.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
out.createExtension(KHRMeshQuantization).setRequired(true);
mkdirSync('public/models', { recursive: true });
await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }).write('public/models/props.glb', out);
console.log('tris', tris, 'bytes', statSync('public/models/props.glb').size);
