/**
 * Trees, bushes, tea, rocks and lilies. Every item is culled on the CPU and copied into one small instance buffer per model
 * and LOD, so a whole forest costs a couple of dozen draws: near model, light model, then an impostor quad (one draw for all).
 */
import * as THREE from 'three';
import type { Veg } from '../../../shared/map/types';
import { vegVariant } from '../../../shared/map/vegetation';
import { mulberry32, noise2, TAU } from '../../../shared/math';
import { areaById } from '../../../shared/map/terrain';
import { gltf } from '../../assets';
import { SUN_DIR } from '../look';
import { bakeNow, type Bake } from '../warm';
import { IGN, maskUv, type EnvCtx } from './shared';

const NAMES = ['palmA', 'palmB', 'betel', 'bamboo', 'banyan', 'mangoA', 'mangoB', 'mangoC', 'bush', 'banana', 'kash', 'tea', 'rockA', 'rockB', 'lily'];
const COLS = 8, ROWS = 4; // impostor atlas: up to 16 kinds, seen level and from above

/** What to plant and how each model behaves. The default is the island; the city brings its own (render/city/env-trees.ts). */
export interface VegSpec {
  file: string; names: string[]; items: { n: string; v: Veg }[];
  /** Low things take the baked ground shade; tall things keep their own shadow at the root. */
  shade: Record<string, 1>;
  /** Not drawn beyond this many metres. */
  reach: Record<string, number>;
  /** Factors on the two LOD distances. */
  k0: Record<string, number>; k1: Record<string, number>;
  /** One LOD only (saves draws). */
  single: Record<string, 1>;
  /** Casts no live shadow. */
  noCast: Record<string, 1>;
  /** Flat on the ground: no impostor. */
  flat: Record<string, 1>;
  /** LOD distances in metres and impostor cell size in pixels. */
  R0: number; R1: number; cell: number;
  /** Layer 4 is rock (island). In the city it is leaves and paint; stems are packed at 1/8 scale; trunks may carry a lime band. */
  city?: boolean;
}
function islandSpec(c: EnvCtx): VegSpec {
  const { q, map } = c, low = q.name === 'low', high = q.name === 'high', SMALL = low ? 95 : high ? 230 : 150;
  const items: { n: string; v: Veg }[] = map.veg.map((v) => ({ n: vegVariant(v), v }));
  { // water lilies are scenery only: nothing to hide behind, nothing to bump into
    const b = areaById('beel'), r = mulberry32(9), T = map.terrain;
    for (let i = 0, g = 0; i < 46 && g < 900; g++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 36, x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d, h = T.height(x, z);
      if (h > -0.28 || noise2(x * 0.12, z * 0.12, 77) < 0.46) continue;
      items.push({ n: 'lily', v: { k: 'bush', x, y: 0, z, rot: r() * TAU, s: 0.75 + r() * 0.5 } }); i++;
    }
  }
  return {
    file: 'models/nature.glb', names: NAMES, items, shade: { bush: 1, tea: 1, kash: 1, rockA: 1, rockB: 1, banana: 1 }, reach: { bush: SMALL, kash: SMALL, lily: SMALL, banana: SMALL, tea: SMALL * 1.15 },
    k0: { tea: 0.5, bush: 0.8, kash: 0.8, banyan: 1.15, rockA: 1.3, rockB: 1.3 }, k1: { tea: 0.72, banyan: 1.35 }, single: high ? {} : { bush: 1, kash: 1, rockA: 1, rockB: 1, lily: 1 }, noCast: high ? { lily: 1 } : { lily: 1, kash: 1, tea: 1, bush: 1, rockB: 1 }, flat: { lily: 1 },
    R0: low ? 21 : high ? 62 : 40, R1: low ? 66 : high ? 165 : 105, cell: 128,
  };
}

export interface VegView {
  update(cam: THREE.Camera, shadow: THREE.Vector4 | null, force?: boolean): void;
  /** Every item as one instanced mesh per kind, for a one-off shadow bake. A material of the caller's reads position, uv, aCol, iA and iB. */
  bakeCasters(mat?: THREE.Material): THREE.Group;
  endBake(g: THREE.Group): void;
  bakeImpostors(): void;
  /** The same in steps. */
  impostors(): Bake<void>;
  dispose(): void;
}

function toFloat(src: THREE.BufferGeometry, node: THREE.Object3D, stems = false) {
  const n = src.attributes.position.count, p = src.attributes.position, m = src.attributes.normal, u = src.attributes.uv, c = src.attributes.color, v = new THREE.Vector3();
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Float32Array(n * 2), col = new Uint8Array(n * 4);
  node.updateWorldMatrix(true, false);
  const nm = new THREE.Matrix3().getNormalMatrix(node.matrixWorld);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(node.matrixWorld).toArray(pos, i * 3);
    v.fromBufferAttribute(m, i).applyMatrix3(nm).normalize(); nor[i * 4] = v.x * 127; nor[i * 4 + 1] = v.y * 127; nor[i * 4 + 2] = v.z * 127;
    uv[i * 2] = u.getX(i); uv[i * 2 + 1] = u.getY(i);
    for (let k = 0; k < 4; k++) col[i * 4 + k] = Math.round(c.getComponent(i, k) * 255);
    if (stems) { const l = Math.round(col[i * 4] / 51); if (l === 2 || l === 3) { uv[i * 2] *= 8; uv[i * 2 + 1] = (uv[i * 2 + 1] - 0.25) * 8; } }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 4, true));
  g.setIndex(src.index); g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

const VERT_PARS = /* glsl */ `
attribute vec4 iA; attribute vec4 iB; attribute vec4 aCol;
uniform float uTime;
varying vec3 vUvl; varying vec4 vCol; varying vec2 vFade;
vec3 kaalWind( vec3 p, vec3 root, float flex, float leaf, float s ) {
  float ph = root.x * 0.071 + root.z * 0.093;
  float gust = 0.55 + 0.45 * sin( uTime * 0.37 + ph * 2.0 ) * sin( uTime * 0.23 + ph );
  float sway = ( sin( uTime * 1.15 + ph * 6.0 + p.y * 0.12 ) * 0.6 + 0.55 ) * gust;
  float fl = leaf * sin( uTime * 4.3 + dot( p, vec3( 2.1, 1.3, 1.7 ) ) + ph * 9.0 ) * ( 0.35 + gust );
  return vec3( 0.42, -0.07, 0.17 ) * ( flex * sway * 0.62 * s ) + vec3( 0.05, 0.05, -0.04 ) * fl * flex;
}
vec3 kaalYaw( vec3 v, vec2 sc ) { return vec3( v.x * sc.y + v.z * sc.x, v.y, - v.x * sc.x + v.z * sc.y ); }
`;
/** Leaves are cut by alpha; the threshold loosens with distance so far crowns do not thin out. */
const FRAG_PARS = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray tVeg;
varying vec3 vUvl; varying vec4 vCol; varying vec2 vFade;
${IGN}
vec4 kaalVeg() {
  vec4 t = texture( tVeg, vUvl );
  if ( vCol.a > 0.12 ) { vec2 q = fwidth( vUvl.xy ) * 1024.0; float mip = max( 0.0, 0.5 * log2( max( dot( q, q ), 1e-4 ) ) ); if ( t.a * ( 1.0 + mip * 0.28 ) < 0.45 ) discard; }
  if ( vFade.x != 1.0 ) { float n = kaalIgn( gl_FragCoord.xy ); if ( vFade.x > 0.0 ? n > vFade.x : n <= 1.0 + vFade.x ) discard; }
  return t;
}
`;

export function createVegetation(c: EnvCtx, arr: THREE.DataArrayTexture, spec: VegSpec = islandSpec(c)): VegView {
  const { q, scene, renderer } = c, { names: NAMES, shade: GROUND_SHADE, cell: CELL_PX, city } = spec, muv = (p: string) => maskUv(p, c.half), tag = city ? '-city' : '', low = q.name === 'low', high = q.name === 'high';
  const src = gltf(spec.file).scene, geo: Record<string, [THREE.BufferGeometry, THREE.BufferGeometry]> = {};
  const nodes = new Map<string, THREE.Mesh>(); src.updateMatrixWorld(true); src.traverse((o) => { if ((o as THREE.Mesh).isMesh) nodes.set(o.name, o as THREE.Mesh); });
  for (const n of NAMES) geo[n] = [0, 1].map((l) => { const m = nodes.get(`${n}_${l}`)!; return toFloat(m.geometry, m, city); }) as [THREE.BufferGeometry, THREE.BufferGeometry];

  // ---------------------------------------------------------------- items
  const list = spec.items;
  const N = list.length, F = 10, it = new Float32Array(N * F), kind = new Uint8Array(N); // x y z s | sin cos tint rad | midY tall
  const radius = NAMES.map((n) => { const b = geo[n][0].boundingBox!; return Math.max(Math.hypot(Math.max(-b.min.x, b.max.x), Math.max(-b.min.z, b.max.z)), 0.1); }), top = NAMES.map((n) => geo[n][0].boundingBox!.max.y);
  const count = new Array(NAMES.length).fill(0);
  list.forEach(({ n, v }, i) => {
    const k = NAMES.indexOf(n), o = i * F, h = Math.abs(Math.sin(v.x * 12.9898 + v.z * 78.233) * 43758.5453) % 1;
    kind[i] = k; count[k]++;
    it[o] = v.x; it[o + 1] = v.y; it[o + 2] = v.z; it[o + 3] = v.s; it[o + 4] = Math.sin(v.rot); it[o + 5] = Math.cos(v.rot); it[o + 6] = Math.min(1, Math.max(0, h * 0.7 + noise2(v.x * 0.02, v.z * 0.02, 78) * 0.5 - 0.05));
    it[o + 7] = Math.hypot(radius[k], top[k] * 0.5) * v.s; it[o + 8] = top[k] * 0.5 * v.s; it[o + 9] = top[k] * v.s;
  });

  // ---------------------------------------------------------------- materials
  const uShade = (on: boolean) => ({ value: on ? 1 : 0 });
  const material = (shade: boolean) => {
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tVeg: { value: arr }, uTime: c.time, tMask: c.mask, uShade: uShade(shade) });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT_PARS}\nuniform sampler2D tMask; uniform float uShade; varying vec2 vGround; varying float vNear; varying vec3 vWn; varying vec3 vWpos;`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = kaalYaw( normal.xyz, iB.xy );')
        .replace('#include <begin_vertex>', `
float kLeaf = aCol.a;
vec3 transformed = kaalYaw( position * iA.w, iB.xy ); transformed += kaalWind( transformed, iA.xyz, aCol.b, step( 0.12, kLeaf ), iA.w ); transformed += iA.xyz;
vUvl = vec3( uv, floor( aCol.r * 5.0 + 0.5 ) ); vCol = vec4( ${city ? 'iA.w > 1.4 ? 0.48 : iB.z' : 'iB.z'}, aCol.g, position.y * iA.w, kLeaf ); vFade = vec2( iB.w, 0.0 ); vWn = objectNormal; vWpos = transformed;
vGround = vec2( 1.0 );
if ( uShade > 0.5 ) { vec2 g = iA.xz + KAAL_SUNXZ * ( 1.5 * iA.w + 0.5 ); vGround = texture2D( tMask, ${muv('g')} ).rg; vGround.y = mix( 1.0, vGround.y, 0.6 ); }
vNear = distance( transformed, cameraPosition );`)
        .replace('#include <common>', `#include <common>\n#define KAAL_SUNXZ vec2( ${SUN_DIR.x.toFixed(4)}, ${SUN_DIR.z.toFixed(4)} )`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_PARS}\nvarying vec2 vGround; varying float vNear; varying vec3 vWn; varying vec3 vWpos;`)
        .replace('#include <map_fragment>', `
if ( vNear < 1.7 && vCol.a > 0.12 && kaalIgn( gl_FragCoord.xy + 3.7 ) > ( vNear - 0.55 ) * 0.87 ) discard; // leaves never fill the lens
vec4 t = kaalVeg();
vec3 kA = t.rgb;
if ( vCol.a > 0.015 ) { // foliage: each tree and each spray has its own green
  float hue = vCol.x; kA *= ${city ? 'mix( vec3( 0.72, 0.84, 0.88 ), vec3( 1.04, 0.98, 0.84 ), hue )' : 'mix( vec3( 0.80, 0.90, 0.92 ), vec3( 1.17, 1.06, 0.82 ), hue )'} * mix( 0.86, 1.16, vCol.a );${city ? `
  float petal = smoothstep( 1.05, 1.5, t.r / max( t.g, 0.01 ) ); kA = mix( mix( kA, vec3( dot( kA, vec3( 0.35, 0.5, 0.15 ) ) ) * vec3( 1.10, 1.02, 0.80 ), 0.20 ), t.rgb * 1.7, petal ); // winter dust, but not on flowers` : ''}
} else if ( ${city ? 'false' : 'vUvl.z > 3.5'} ) { // rock: moss and grime on top, shore salt low down
  float up = smoothstep( 0.45, 0.95, vWn.y + ( t.g - 0.3 ) * 0.6 ); kA = mix( kA, vec3( 0.115, 0.128, 0.05 ) * ( 0.6 + t.g * 1.4 ), up * ( 0.35 + 0.5 * vCol.x ) );
}${city ? `
else if ( vUvl.z > 1.5 && vUvl.z < 2.5 && fract( vCol.x * 17.0 ) > 0.45 ) { // whitewashed foot with an ochre ring
  float h = vCol.z + ( t.g - 0.3 ) * 0.22, w = smoothstep( 1.30, 1.24, h ), rr = w * smoothstep( 1.06, 1.12, h ); w *= smoothstep( 0.02, 0.35, h ) * 0.85;
  kA = mix( kA, mix( vec3( 0.52, 0.48, 0.41 ), vec3( 0.30, 0.075, 0.035 ), rr ) * ( 0.55 + t.g * 1.5 ), w );
}` : ''}
diffuseColor.rgb = kA;`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;')
        .replace('#include <lights_fragment_begin>', `
IncidentLight directLight; vec3 kSunC = vec3( 0.0 ), kL = vec3( 0.0, 1.0, 0.0 ); float kSh = 1.0;
vec3 iblIrradiance = vec3( 0.0 );
#if NUM_DIR_LIGHTS > 0
  kSunC = directionalLights[ 0 ].color; kL = directionalLights[ 0 ].direction;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    if ( receiveShadow ) { DirectionalLightShadow d = directionalLightShadows[ 0 ]; kSh = getShadow( directionalShadowMap[ 0 ], d.shadowMapSize, d.shadowIntensity, d.shadowBias, d.shadowRadius, vDirectionalShadowCoord[ 0 ] ); }
  #endif
#endif
if ( vCol.a > 0.015 ) kSh = mix( 1.0, kSh, 0.45 ); // crowns are already shaded by their own form
kSh *= mix( 1.0, vGround.x, 0.85 );
float kNL = dot( normal, kL ), kAO = vCol.y;
vec3 V = normalize( vViewPosition );
if ( vCol.a > 0.12 ) {
  float wrap = clamp( kNL * 0.68 + 0.32, 0.0, 1.0 ); wrap *= wrap;
  float back = pow( clamp( dot( - V, kL ) * 0.5 + 0.5, 0.0, 1.0 ), 5.0 ); // low sun glowing through the leaves
  reflectedLight.directDiffuse += kSunC * RECIPROCAL_PI * diffuseColor.rgb * ( wrap * 1.12 * mix( 0.55, 1.0, kAO ) + back * vec3( 1.25, 1.15, 0.45 ) * 0.75 * kAO * kAO ) * kSh;
} else reflectedLight.directDiffuse += kSunC * RECIPROCAL_PI * diffuseColor.rgb * max( kNL, 0.0 ) * kSh * mix( 0.55, 1.0, kAO );
#if NUM_HEMI_LIGHTS > 0
  reflectedLight.indirectDiffuse += getHemisphereLightIrradiance( hemisphereLights[ 0 ], normal ) * RECIPROCAL_PI * diffuseColor.rgb * kAO * vGround.y;
#endif
#if NUM_POINT_LIGHTS > 0
  { IncidentLight pl; getPointLightInfo( pointLights[ 0 ], - vViewPosition, pl ); reflectedLight.directDiffuse += pl.color * RECIPROCAL_PI * diffuseColor.rgb * clamp( dot( normal, pl.direction ) * 0.7 + 0.3, 0.0, 1.0 ); }
#endif`)
        .replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '');
    };
    m.customProgramCacheKey = () => 'kaal-veg' + tag;
    return m;
  };
  const matTall = material(false), matLow = material(true);
  const depthMat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  depthMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tVeg: { value: arr }, uTime: c.time });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT_PARS}`).replace('#include <begin_vertex>', `
vec3 transformed = kaalYaw( position * iA.w, iB.xy ); transformed += kaalWind( transformed, iA.xyz, aCol.b, step( 0.12, aCol.a ), iA.w ); transformed += iA.xyz;
vUvl = vec3( uv, floor( aCol.r * 5.0 + 0.5 ) ); vCol = vec4( iB.z, aCol.g, 0.0, aCol.a ); vFade = vec2( 1.0, 0.0 );`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_PARS}`).replace('#include <map_fragment>', 'kaalVeg();');
  };
  depthMat.customProgramCacheKey = () => 'kaal-veg-depth';

  // ---------------------------------------------------------------- instanced meshes
  const group = new THREE.Group(); group.name = 'vegetation'; scene.add(group);
  interface Bin { mesh: THREE.Mesh; ig: THREE.InstancedBufferGeometry; ib: THREE.InstancedInterleavedBuffer; a: Float32Array; n: number; range: { start: number; count: number } }
  const instanced = (g: THREE.BufferGeometry, cap: number, mat: THREE.Material): Bin => {
    const ig = new THREE.InstancedBufferGeometry(); ig.setIndex(g.index); for (const k in g.attributes) ig.setAttribute(k, g.attributes[k]);
    const a = new Float32Array(Math.max(1, cap) * 8), ib = new THREE.InstancedInterleavedBuffer(a, 8); ib.setUsage(THREE.DynamicDrawUsage);
    ig.setAttribute('iA', new THREE.InterleavedBufferAttribute(ib, 4, 0)); ig.setAttribute('iB', new THREE.InterleavedBufferAttribute(ib, 4, 4)); ig.instanceCount = 0;
    const mesh = new THREE.Mesh(ig, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.visible = false;
    return { mesh, ig, ib, a, n: 0, range: { start: 0, count: 0 } };
  };
  const flush = (b: Bin) => {
    b.ig.instanceCount = b.n; b.mesh.visible = b.n > 0;
    if (b.n) { b.range.count = b.n * 8; b.ib.updateRanges.length = 0; b.ib.updateRanges.push(b.range); b.ib.needsUpdate = true; }
  };
  const lod: [Bin, Bin][] = NAMES.map((n, k) => [0, 1].map((l) => { const b = instanced(geo[n][l], count[k], GROUND_SHADE[n] || spec.flat[n] ? matLow : matTall); b.mesh.name = `${n}_${l}`; b.mesh.receiveShadow = high && !spec.flat[n]; b.mesh.renderOrder = 1; group.add(b.mesh); return b; }) as [Bin, Bin]);
  // shadow stand-ins live on layer 1: only the sun's shadow camera sees that layer
  const caster: (Bin | null)[] = NAMES.map((n, k) => { if (!q.shadows || spec.noCast[n]) return null; const b = instanced(geo[n][1], count[k], matTall); b.mesh.castShadow = true; b.mesh.customDepthMaterial = depthMat; b.mesh.layers.set(1); group.add(b.mesh); return b; });

  // ---------------------------------------------------------------- impostors
  const atlas = new THREE.WebGLRenderTarget(COLS * CELL_PX, ROWS * CELL_PX, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
  const half = NAMES.map((_, k) => Math.max(radius[k], top[k] * 0.5) * 1.06);
  const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  const impMat = new THREE.MeshLambertMaterial();
  impMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tAtlas: { value: atlas.texture }, tMask: c.mask });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 iA; attribute vec4 iB; varying vec2 vU; varying vec2 vQ; varying vec4 vB; varying vec3 vR; varying vec3 vUu; varying vec3 vF; varying vec2 vGround; uniform sampler2D tMask;`)
      .replace('#include <begin_vertex>', `
// iA: root xyz, half size. iB: cell + scaled mid height packed, shade flag, tint, fade
float cell = floor( iB.x ); vec3 mid = iA.xyz + vec3( 0.0, iB.y, 0.0 );
vec3 toC = cameraPosition - mid; float el = clamp( toC.y / length( toC ), 0.0, 0.95 ); float hi = step( 0.36, el );
vec3 R = normalize( vec3( toC.z, 0.0, - toC.x ) ); vec3 Uu = hi > 0.5 ? normalize( cross( normalize( toC ), R ) ) : vec3( 0.0, 1.0, 0.0 );
vec3 transformed = mid + ( R * position.x + Uu * position.y ) * iA.w;
vec2 cc = vec2( mod( cell, ${COLS}.0 ), floor( cell / ${COLS}.0 ) + hi * 2.0 );
vU = ( cc + position.xy * 0.485 + 0.5 ) / vec2( ${COLS}.0, ${ROWS}.0 ); vQ = position.xy; vB = iB; vR = R; vUu = Uu; vF = normalize( toC );
vec2 g = iA.xz; vGround = iB.x - cell > 0.25 ? mix( vec2( 1.0 ), texture2D( tMask, ${muv('g')} ).rg, vec2( 0.55, 0.5 ) ) : vec2( 1.0 );`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${IGN}\nuniform sampler2D tAtlas; varying vec2 vU; varying vec2 vQ; varying vec4 vB; varying vec3 vR; varying vec3 vUu; varying vec3 vF; varying vec2 vGround;`)
      .replace('#include <map_fragment>', `
vec4 t = texture2D( tAtlas, vU ); vec2 q = fwidth( vU ) * vec2( ${COLS * CELL_PX}.0, ${ROWS * CELL_PX}.0 ); float mip = max( 0.0, 0.5 * log2( max( dot( q, q ), 1e-4 ) ) );
if ( t.a * ( 1.0 + mip * 0.3 ) < 0.42 ) discard;
if ( vB.w != 1.0 ) { float n = kaalIgn( gl_FragCoord.xy ); if ( vB.w > 0.0 ? n > vB.w : n <= 1.0 + vB.w ) discard; }
diffuseColor.rgb = t.rgb / max( t.a, 0.25 ) * ${city ? 'mix( vec3( 0.72, 0.84, 0.88 ), vec3( 1.04, 0.98, 0.84 ), vB.z )' : 'mix( vec3( 0.80, 0.90, 0.92 ), vec3( 1.17, 1.06, 0.82 ), vB.z )'};${city ? '\ndiffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.35, 0.5, 0.15 ) ) ) * vec3( 1.10, 1.02, 0.80 ), 0.20 );' : ''}`)
      .replace('#include <normal_fragment_begin>', 'vec3 kWn = normalize( vR * vQ.x + vUu * vQ.y * 0.8 + vec3( 0.0, 0.25, 0.0 ) + vF * 0.75 ); vec3 normal = normalize( ( viewMatrix * vec4( kWn, 0.0 ) ).xyz ); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_begin>', `
IncidentLight directLight; vec3 iblIrradiance = vec3( 0.0 );
#if NUM_DIR_LIGHTS > 0
{ vec3 L = directionalLights[ 0 ].direction, V = normalize( vViewPosition ); float w = clamp( dot( normal, L ) * 0.68 + 0.32, 0.0, 1.0 ); w *= w; float back = pow( clamp( dot( - V, L ) * 0.5 + 0.5, 0.0, 1.0 ), 5.0 );
reflectedLight.directDiffuse += directionalLights[ 0 ].color * RECIPROCAL_PI * diffuseColor.rgb * ( w * 0.95 + back * vec3( 1.25, 1.15, 0.45 ) * 0.35 ) * vGround.x; }
#endif
#if NUM_HEMI_LIGHTS > 0
reflectedLight.indirectDiffuse += getHemisphereLightIrradiance( hemisphereLights[ 0 ], normal ) * RECIPROCAL_PI * diffuseColor.rgb * 0.62 * vGround.y;
#endif`)
      .replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '');
  };
  impMat.customProgramCacheKey = () => 'kaal-imp' + tag + CELL_PX;
  const imp = instanced(quad, N, impMat); imp.mesh.name = 'impostors'; imp.mesh.renderOrder = 1; group.add(imp.mesh);

  function* impostors(): Bake<void> {
    const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false, uniforms: { tVeg: { value: arr } },
      vertexShader: 'attribute vec4 aCol; varying vec3 vUvl; varying vec4 vCol; varying vec3 vN; void main(){ vUvl = vec3(uv, floor(aCol.r*5.0+0.5)); vCol = aCol; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `precision highp sampler2DArray; uniform sampler2DArray tVeg; varying vec3 vUvl; varying vec4 vCol; varying vec3 vN; void main(){ vec4 t = texture(tVeg, vUvl); if (vCol.a > 0.12 && t.a < 0.4) discard; float ao = vCol.g; if (vCol.a > 0.12) t.rgb *= mix(0.86, 1.16, vCol.a); if (${city ? 'false' : 'vUvl.z > 3.5'}) t.rgb = mix(t.rgb, vec3(0.115,0.128,0.05), smoothstep(0.4,0.95,vN.y)*0.5); gl_FragColor = vec4(t.rgb * mix(0.5, 1.06, ao), 1.0); }` });
    const one = new THREE.Mesh(geo[NAMES[0]][0], mat); yield [[one, cam, atlas]];
    const st = { rt: renderer.getRenderTarget(), col: renderer.getClearColor(new THREE.Color()), al: renderer.getClearAlpha(), ac: renderer.autoClear, sh: renderer.shadowMap.enabled };
    renderer.shadowMap.enabled = false; renderer.autoClear = false; renderer.setClearColor(new THREE.Color(0.0, 0.0, 0.0), 0); renderer.setRenderTarget(atlas); renderer.clear();
    NAMES.forEach((n, k) => {
      const m = new THREE.Mesh(geo[n][0], mat); s.add(m);
      for (const up of [0, 1]) {
        const h = half[k], el = up ? 0.85 : 0.1, y = top[k] * 0.5; cam.left = -h; cam.right = h; cam.top = h; cam.bottom = -h; cam.position.set(0, y + Math.sin(el) * 40, Math.cos(el) * 40); cam.lookAt(0, y, 0); cam.updateProjectionMatrix();
        const inset = CELL_PX * 0.015; atlas.viewport.set((k % COLS) * CELL_PX + inset, (Math.floor(k / COLS) + up * 2) * CELL_PX + inset, CELL_PX - inset * 2, CELL_PX - inset * 2);
        renderer.setRenderTarget(atlas); renderer.render(s, cam);
      }
      s.remove(m);
    });
    atlas.viewport.set(0, 0, atlas.width, atlas.height);
    renderer.setRenderTarget(st.rt); renderer.setClearColor(st.col, st.al); renderer.autoClear = st.ac; renderer.shadowMap.enabled = st.sh; mat.dispose();
  }

  // ---------------------------------------------------------------- culling
  const { R0, R1 } = spec, BAND = high ? 5 : low ? 1.2 : 2.5;
  const reach = NAMES.map((n) => spec.reach[n] ?? 1e9), k0 = NAMES.map((n) => spec.k0[n] ?? 1), k1 = NAMES.map((n) => spec.k1[n] ?? 1), flat = NAMES.map((n) => !!spec.flat[n]);
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), last = new THREE.Matrix4(), lastS = new THREE.Vector4(1e9, 0, 0, 0), cp = new THREE.Vector3();
  const single = NAMES.map((n) => !!spec.single[n]);
  const sunX = SUN_DIR.x / SUN_DIR.y, sunZ = SUN_DIR.z / SUN_DIR.y;
  let first = true;
  const put = (b: Bin, o: number, fade: number) => { const a = b.a, w = b.n++ * 8; a[w] = it[o]; a[w + 1] = it[o + 1]; a[w + 2] = it[o + 2]; a[w + 3] = it[o + 3]; a[w + 4] = it[o + 4]; a[w + 5] = it[o + 5]; a[w + 6] = it[o + 6]; a[w + 7] = fade; };
  const putImp = (k: number, o: number, fade: number) => { const a = imp.a, w = imp.n++ * 8; a[w] = it[o]; a[w + 1] = it[o + 1]; a[w + 2] = it[o + 2]; a[w + 3] = half[k] * it[o + 3]; a[w + 4] = k + (GROUND_SHADE[NAMES[k]] ? 0.5 : 0); a[w + 5] = it[o + 8]; a[w + 6] = it[o + 6]; a[w + 7] = fade; };

  return {
    update(cam, sh, force = false) {
      pm.multiplyMatrices((cam as THREE.PerspectiveCamera).projectionMatrix, cam.matrixWorldInverse);
      let diff = 0; for (let i = 0; i < 16; i++) diff += Math.abs(pm.elements[i] - last.elements[i]) * (i > 11 ? 0.06 : 1);
      const view = first || force || diff > 0.035;
      if (view) {
        first = false; last.copy(pm); fr.setFromProjectionMatrix(pm); cp.setFromMatrixPosition(cam.matrixWorld);
        for (const l of lod) { l[0].n = 0; l[1].n = 0; } imp.n = 0;
        const P = fr.planes, far = q.viewDist;
        for (let i = 0; i < N; i++) {
          const o = i * F, k = kind[i], x = it[o], y = it[o + 1] + it[o + 8], z = it[o + 2], dx = x - cp.x, dy = y - cp.y, dz = z - cp.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), rad = it[o + 7] + 0.4 + d * 0.03;
          if (d - rad > far || d > reach[k]) continue;
          let vis = true; for (let p = 0; p < 5; p++) { const pl = P[p]; if (pl.normal.x * x + pl.normal.y * y + pl.normal.z * z + pl.constant < -rad) { vis = false; break; } }
          if (!vis) continue;
          const a = R0 * k0[k], b = R1 * k1[k], s = Math.max(1, it[o + 7] * 0.12 + 0.3), D = d / s, edge = d > reach[k] - 14 ? Math.max(0.02, (reach[k] - d) / 14) : 1;
          if (single[k]) { if (D < b - BAND || flat[k]) put(lod[k][0], o, edge); else if (D < b) { const f = (b - D) / BAND; put(lod[k][0], o, Math.max(0.01, f)); putImp(k, o, f - 1 || -0.001); } else putImp(k, o, edge); }
          else if (D < a - BAND) put(lod[k][0], o, 1);
          else if (D < a) { const f = (a - D) / BAND; put(lod[k][0], o, Math.max(0.01, f)); put(lod[k][1], o, f - 1 || -0.001); }
          else if (flat[k]) put(lod[k][1], o, edge);
          else if (D < b - BAND) put(lod[k][1], o, edge);
          else if (D < b) { const f = (b - D) / BAND; put(lod[k][1], o, Math.max(0.01, f)); putImp(k, o, f - 1 || -0.001); }
          else putImp(k, o, edge);
        }
        for (const l of lod) { flush(l[0]); flush(l[1]); } flush(imp);
      }
      if (sh && (force || Math.abs(sh.x - lastS.x) + Math.abs(sh.y - lastS.y) + Math.abs(sh.z - lastS.z) > 1.5)) {
        lastS.copy(sh);
        for (const b of caster) if (b) b.n = 0;
        for (let i = 0; i < N; i++) {
          const b = caster[kind[i]]; if (!b) continue;
          // does the shadow on the ground reach the box? walk the shadow segment from root to tip
          const o = i * F, h = it[o + 9] * 0.5, x = it[o] - sunX * h * 0.9 - sh.x, z = it[o + 2] - sunZ * h * 0.9 - sh.z, r = sh.w + it[o + 7] + h * 1.9;
          if (x * x + z * z < r * r) put(b, o, 1);
        }
        for (const b of caster) if (b) flush(b);
      }
    },
    bakeCasters(mat) {
      const g = new THREE.Group();
      const bins = NAMES.map((n, k) => { const b = instanced(geo[n][low || mat ? 1 : 0], count[k], mat ?? new THREE.MeshBasicMaterial()); b.mesh.castShadow = true; b.mesh.customDepthMaterial = depthMat; g.add(b.mesh); return b; });
      for (let i = 0; i < N; i++) if (!flat[kind[i]]) put(bins[kind[i]], i * F, 1);
      // drawn by the caller's camera as well, but with colour writes off it only costs the vertices once
      for (const b of bins) flush(b);
      return g;
    },
    endBake(g) { // model attributes are shared with the live meshes: detach them so dispose() leaves their buffers alone
      g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; for (const k of ['position', 'normal', 'uv', 'aCol']) m.geometry.deleteAttribute(k); m.geometry.index = null; m.geometry.dispose(); (m.material as THREE.Material).dispose(); });
    },
    bakeImpostors: () => bakeNow(impostors()), impostors,
    dispose() {
      scene.remove(group); for (const l of lod) { l[0].ig.dispose(); l[1].ig.dispose(); } for (const b of caster) b?.ig.dispose(); imp.ig.dispose(); atlas.dispose(); matTall.dispose(); matLow.dispose(); depthMat.dispose(); impMat.dispose();
    },
  };
}
