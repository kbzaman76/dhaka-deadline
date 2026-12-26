/** Shared loader and material for the baked meshes in models/guns.glb and models/items.glb. */
import * as THREE from 'three';
import { gltf } from '../../assets';

/** Float copies of the quantised GLB attributes, node transform applied. One geometry per node, shared by everybody. */
const geos = new Map<string, THREE.BufferGeometry>();
export function bakedGeometry(file: string, node: string): THREE.BufferGeometry {
  const key = file + '#' + node;
  let g = geos.get(key);
  if (g) return g;
  const o = gltf(file).scene.getObjectByName(node);
  let mesh: THREE.Mesh | undefined;
  o?.traverse((c) => { if ((c as THREE.Mesh).isMesh) mesh ??= c as THREE.Mesh; });
  if (!o || !mesh) throw new Error(`${file}: no mesh "${node}"`);
  mesh.updateWorldMatrix(true, false);
  const src = mesh.geometry, n = src.attributes.position.count, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(src.attributes.position, i).applyMatrix4(mesh.matrixWorld).toArray(pos, i * 3);
    v.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(nm).normalize();
    nor[i * 4] = Math.round(v.x * 127); nor[i * 4 + 1] = Math.round(v.y * 127); nor[i * 4 + 2] = Math.round(v.z * 127);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  const rgb = new Uint8Array(n * 3), c = src.attributes.color;
  for (let i = 0; i < n; i++) { rgb[i * 3] = Math.round(c.getX(i) * 255); rgb[i * 3 + 1] = Math.round(c.getY(i) * 255); rgb[i * 3 + 2] = Math.round(c.getZ(i) * 255); }
  g.setAttribute('color', new THREE.BufferAttribute(rgb, 3, true));
  g.setAttribute('_edge', plain(src.attributes._edge, n, Uint16Array, 65535));
  g.setAttribute('_mat', plain(src.attributes._mat, n, Uint8Array, 255));
  if (src.index) g.setIndex(src.index.clone());
  g.computeBoundingSphere(); g.computeBoundingBox();
  geos.set(key, g);
  return g;
}
function plain(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, n: number, T: Uint16ArrayConstructor | Uint8ArrayConstructor, max: number) {
  const out = new T(n * 4);
  for (let i = 0; i < n; i++) { out[i * 4] = Math.round(a.getX(i) * max); out[i * 4 + 1] = Math.round(a.getY(i) * max); out[i * 4 + 2] = Math.round(a.getZ(i) * max); out[i * 4 + 3] = Math.round(a.getW(i) * max); }
  return new THREE.BufferAttribute(out, 4, true);
}

let mat: THREE.MeshStandardMaterial | null = null;
/**
 * One material for every gun and item: vertex colour with baked occlusion, per-vertex metal/roughness, worn bright edges
 * that keep a constant width, wood grain and metal speckle, and a small analytic sky reflection so metal reads as metal
 * even without an environment map. Works for Mesh and InstancedMesh.
 */
export function bakedMaterial(): THREE.MeshStandardMaterial {
  if (mat) return mat;
  mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1 });
  mat.name = 'baked';
  mat.customProgramCacheKey = () => 'kaal-baked-4';
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 _edge; attribute vec4 _mat; varying vec3 vEdge; varying vec4 vMat; varying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = _edge.xyz; vMat = _mat; vObj = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vEdge; varying vec4 vMat; varying vec3 vObj;
float kHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float kNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(kHash(i), kHash(i + vec3(1,0,0)), f.x), mix(kHash(i + vec3(0,1,0)), kHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(kHash(i + vec3(0,0,1)), kHash(i + vec3(1,0,1)), f.x), mix(kHash(i + vec3(0,1,1)), kHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float kWear, kGrain;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float px = length(fwidth(vObj)) * 0.7; // metres per pixel
  float kind = floor(vMat.w * 255.0 / 40.0 + 0.5), near = clamp(1.6 - px / 0.0016, 0.0, 1.0);
  float d = min(vEdge.x, min(vEdge.y, vEdge.z)), w = max(0.0014, px * 0.75);
  float rough = near > 0.0 ? kNoise(vObj * 170.0) : 0.5;
  kWear = (1.0 - smoothstep(w * 0.3, w, d)) * min(1.0, 0.0017 / w) * vMat.z * (0.12 + 1.0 * smoothstep(0.25, 0.75, mix(rough, kNoise(vObj * 45.0), 0.6)));
  kGrain = 0.5;
  if (kind > 0.5 && kind < 1.5) { // wood: long wavy grain
    float a = kNoise(vec3(vObj.x * 90.0, vObj.y * 130.0 + sin(vObj.z * 14.0) * 1.4, vObj.z * 9.0));
    float b = near > 0.0 ? kNoise(vec3(vObj.x * 420.0, vObj.y * 620.0, vObj.z * 24.0)) : 0.5;
    kGrain = a * 0.62 + b * 0.38;
    diffuseColor.rgb *= mix(vec3(0.62, 0.55, 0.5), vec3(1.3, 1.24, 1.12), smoothstep(0.2, 0.82, kGrain));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.7 + vec3(0.05, 0.028, 0.01), kWear);
  } else {
    float m = kNoise(vObj * 38.0);
    diffuseColor.rgb *= 0.86 + 0.2 * m + 0.12 * (rough - 0.5) * near;
    vec3 worn = kind < 0.5 ? mix(diffuseColor.rgb * 2.0, vec3(0.3, 0.31, 0.32), 0.6) : diffuseColor.rgb * 1.75 + 0.03;
    diffuseColor.rgb = mix(diffuseColor.rgb, worn, kWear);
    kGrain = m;
  }
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(vMat.y + (kGrain - 0.5) * 0.18 - kWear * 0.12, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vMat.x * 0.75;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  vec3 vd = normalize(vViewPosition), rv = reflect(-vd, normal);
  float up = dot(rv, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), nv = clamp(dot(normal, vd), 0.0, 1.0);
  float blur = roughnessFactor * 0.9 + 0.08;
  vec3 env = mix(vec3(0.10, 0.085, 0.06), vec3(0.42, 0.52, 0.62), smoothstep(-blur, blur, up));
  env += vec3(0.95, 0.72, 0.45) * exp(-pow(up / (blur * 0.75), 2.0)) * 0.5; // bright horizon band
  vec3 f0 = mix(vec3(0.04), diffuseColor.rgb * 1.6 + 0.05, vMat.x);
  vec3 fr = f0 + (max(vec3(1.0 - roughnessFactor), f0) - f0) * pow(1.0 - nv, 5.0);
  #ifdef USE_ENVMAP
    env *= 0.4;
  #endif
  totalEmissiveRadiance += env * fr * (1.0 - roughnessFactor * 0.55);
  if (vMat.w > 0.6) { totalEmissiveRadiance = vColor.rgb * vec3(0.45, 0.95, 0.62) * (0.75 + 0.55 * nv); diffuseColor.rgb *= 0.08; } // kind 4: glows by itself
}`);
  };
  return mat;
}
