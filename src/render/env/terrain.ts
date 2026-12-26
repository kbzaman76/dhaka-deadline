/** Island ground: exact physics grid, chunked, one splat material. */
import * as THREE from 'three';
import { MAP_HALF } from '../../../shared/constants';
import { clamp, fbm, noise2, smoothstep } from '../../../shared/math';
import { AREAS, areaById, CELL, GRID_N, ROADS } from '../../../shared/map/terrain';
import { texture } from '../../assets';
import { maskUv, sunLoop, tile, type EnvCtx } from './shared';

/** Average linear colour of the grass texture, so tufts can match the ground under them. */
export const GRASS_AVG: [number, number, number] = [0.146, 0.152, 0.037];

/** Macro tint of the ground (linear multiplier on the grass texture). Shared with the tufts. */
export function grassTint(x: number, z: number, h: number, out: Float32Array | number[], o = 0) {
  const dry = smoothstep(0.34, 0.7, fbm(x * 0.014 + 3, z * 0.014 + 8, 3, 90)), lush = smoothstep(0.45, 0.75, noise2(x * 0.033 + 20, z * 0.033, 91)), v = 0.88 + noise2(x * 0.11, z * 0.11, 92) * 0.26;
  out[o] = (0.74 + dry * 0.44 - lush * 0.16) * v;
  out[o + 1] = (0.80 + dry * 0.24 - lush * 0.02) * v;
  out[o + 2] = (0.92 + dry * 0.22 + lush * 0.1) * v;
}
/** Signed offset from the nearest road centre line (left/right) and the plain distance. */
const roadHit = { lat: 9, d: 9 };
export function roadAt(x: number, z: number) {
  let bd = 81, lat = 9;
  for (const l of ROADS) for (let s = 0; s < l.length - 1; s++) {
    const ax = l[s][0], az = l[s][1], ex = l[s + 1][0] - ax, ez = l[s + 1][1] - az, L2 = ex * ex + ez * ez, q = clamp(((x - ax) * ex + (z - az) * ez) / L2, 0, 1), dx = x - ax - ex * q, dz = z - az - ez * q, d = dx * dx + dz * dz;
    if (d < bd) { bd = d; lat = ((x - ax) * ez - (z - az) * ex) / Math.sqrt(L2); }
  }
  roadHit.d = Math.sqrt(bd); roadHit.lat = clamp(lat, -9, 9);
  return roadHit;
}

export interface TerrainView { group: THREE.Group; full: THREE.BufferGeometry; dispose(): void }

export function createTerrain(c: EnvCtx, detail: THREE.Texture): TerrainView {
  const T = c.map.terrain, N = GRID_N, V = N * N, low = c.q.name === 'low';
  const pos = new Float32Array(V * 3), nor = new Int8Array(V * 4), splat = new Uint8Array(V * 4), tint = new Uint8Array(V * 4), road = new Float32Array(V * 2), tc = [0, 0, 0];
  const beel = areaById('beel'), bhata = areaById('bhata'), yard = areaById('shipyard'), jele = areaById('jele'), radar = areaById('radar'), tea = areaById('tea');
  const n = { x: 0, y: 0, z: 0 };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = i * CELL - MAP_HALF, z = j * CELL - MAP_HALF, h = T.h[k];
    pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
    const l = T.h[k - (i > 0 ? 1 : 0)], r = T.h[k + (i < N - 1 ? 1 : 0)], u = T.h[k - (j > 0 ? N : 0)], d = T.h[k + (j < N - 1 ? N : 0)], L = Math.hypot(l - r, 2 * CELL, u - d);
    n.x = (l - r) / L; n.y = (2 * CELL) / L; n.z = (u - d) / L;
    nor[k * 4] = n.x * 127; nor[k * 4 + 1] = n.y * 127; nor[k * 4 + 2] = n.z * 127;
    if (T.road[k] < 11) { const q = roadAt(x, z); road[k * 2] = q.lat; road[k * 2 + 1] = q.d; } else { road[k * 2] = 9; road[k * 2 + 1] = 9; }
    if (h < -4.5) { splat[k * 4 + 1] = 255; tint[k * 4] = tint[k * 4 + 1] = tint[k * 4 + 2] = 128; continue; }

    const nz = noise2(x * 0.12, z * 0.12, 95), f = fbm(x * 0.05, z * 0.05, 3, 96), lake = smoothstep(62, 48, Math.hypot(x - beel.x, z - beel.z));
    const area = (a: { x: number; z: number; r: number }, k0 = 1.45, k1 = 0.95) => smoothstep(a.r * k0, a.r * k1, Math.hypot(x - a.x, z - a.z) + (f - 0.5) * 16);
    const aBrick = area(bhata), aOil = area(yard), aFish = area(jele, 1.3, 0.8), aHill = area(radar, 1.2, 0.9), aTea = area(tea, 1.25, 0.9);
    const up = 1.6 * smoothstep(0.97, 0.88, n.y), coast = smoothstep(3.9 + up, 2.6 + up, h) * (1 - lake); // banks behind the beach are sand too
    let sand = smoothstep(2.5 + up, 1.4 + up, h + (nz - 0.5) * 0.9) * (1 - lake);
    sand = Math.max(sand, aFish * 0.62, aOil * 0.7);
    let rock = smoothstep(0.845, 0.72, n.y + (nz - 0.5) * 0.09) * smoothstep(-0.5, 1.2, h) * (1 - coast * 0.75);
    const pad = T.pad[k];
    let dirt = pad * smoothstep(0.1, 0.55, 0.42 + f * 0.75 - aHill * 0.42 - aTea * 0.3);
    dirt = Math.max(dirt, smoothstep(0.64, 0.8, f + smoothstep(0.96, 0.86, n.y) * 0.16) * 0.85, lake * smoothstep(0.95, 0.35, h + (nz - 0.5) * 0.5), smoothstep(0.9, 0.8, n.y) * 0.75 * (1 - rock) * (1 - coast));
    dirt *= 1 - 0.9 * smoothstep(2.3, 1.5, h + (nz - 0.5) * 0.8) * (1 - lake) * (1 - aOil * 0.85); // beaches win over trodden earth
    rock *= 1 - pad;
    splat[k * 4] = dirt * 255; splat[k * 4 + 1] = sand * 255; splat[k * 4 + 2] = rock * 255; splat[k * 4 + 3] = lake * 255;

    grassTint(x, z, h, tc);
    const other = smoothstep(0.05, 0.6, Math.max(dirt, sand)), oil = aOil * (0.42 + 0.58 * smoothstep(0.4, 0.62, noise2(x * 0.085 + 5, z * 0.085, 97)));
    // place colour rides on the soil weight, so grass between the patches stays green
    const mix3 = (t: number, a: number, b: number, e: number) => { t *= other; tc[0] += (a - tc[0]) * t; tc[1] += (b - tc[1]) * t; tc[2] += (e - tc[2]) * t; };
    mix3(1, 1.0 + (f - 0.5) * 0.24, 1.0 + (f - 0.5) * 0.2, 1.0 + (f - 0.5) * 0.12);
    mix3(aBrick * (0.72 + f * 0.4), 0.98 + (nz - 0.5) * 0.3, 0.60, 0.63);
    mix3(aFish * 0.9, 0.90, 0.76, 0.64); // village sand, walked on all day
    mix3(oil, 0.40, 0.375, 0.39);
    tint[k * 4] = clamp(tc[0] * 0.5, 0, 1) * 255; tint[k * 4 + 1] = clamp(tc[1] * 0.5, 0, 1) * 255; tint[k * 4 + 2] = clamp(tc[2] * 0.5, 0, 1) * 255; tint[k * 4 + 3] = 255;
  }

  const attrs: [string, THREE.BufferAttribute][] = [
    ['position', new THREE.BufferAttribute(pos, 3)], ['normal', new THREE.BufferAttribute(nor, 4, true)], ['aSplat', new THREE.BufferAttribute(splat, 4, true)],
    ['aTint', new THREE.BufferAttribute(tint, 4, true)], ['aRoad', new THREE.BufferAttribute(road, 2)],
  ];
  const cells = (i0: number, j0: number, i1: number, j1: number, out: number[], box?: THREE.Box3) => {
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const a = j * N + i, b = a + 1, cc = a + N, d = cc + 1, m = Math.max(T.h[a], T.h[b], T.h[cc], T.h[d]);
      if (m < -5.2) continue; // the sea is opaque long before this
      out.push(a, d, b, a, cc, d);
      if (box) { box.min.min(tmp.set(i * CELL - MAP_HALF, Math.min(T.h[a], T.h[b], T.h[cc], T.h[d]), j * CELL - MAP_HALF)); box.max.max(tmp.set((i + 1) * CELL - MAP_HALF, m, (j + 1) * CELL - MAP_HALF)); }
    }
  };
  const tmp = new THREE.Vector3(), group = new THREE.Group(), mat = terrainMaterial(c, detail), geos: THREE.BufferGeometry[] = [];
  const K = low ? 4 : c.q.name === 'mid' ? 5 : 8, S = (N - 1) / K;
  for (let cj = 0; cj < K; cj++) for (let ci = 0; ci < K; ci++) {
    const idx: number[] = [], box = new THREE.Box3();
    cells(ci * S, cj * S, (ci + 1) * S, (cj + 1) * S, idx, box);
    if (!idx.length) continue;
    const g = new THREE.BufferGeometry();
    for (const [k, a] of attrs) g.setAttribute(k, a);
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
    g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'terrain'; m.renderOrder = 2; // after buildings and trees: most ground is hidden behind something near
    group.add(m); geos.push(g);
  }
  const all: number[] = [];
  cells(0, 0, N - 1, N - 1, all);
  const full = new THREE.BufferGeometry();
  full.setAttribute('position', attrs[0][1]); full.setAttribute('normal', attrs[1][1]); full.setIndex(new THREE.BufferAttribute(new Uint16Array(all), 1));
  return { group, full, dispose() { for (const g of geos) g.dispose(); full.dispose(); mat.dispose(); } };
}

function terrainMaterial(c: EnvCtx, detail: THREE.Texture) {
  const m = new THREE.MeshLambertMaterial(), low = c.q.name === 'low', high = c.q.name === 'high';
  const grass = tile(texture('tex/env-grass.webp'), c.aniso, true), dirt = tile(texture('tex/env-dirt.webp'), c.aniso, true);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tGrass: { value: grass }, tDirt: { value: dirt }, tDetail: { value: detail }, tMask: c.mask, uSunBox: c.sunBox, uTime: c.time });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aSplat; attribute vec4 aTint; attribute vec2 aRoad;
varying vec4 vSplat; varying vec3 vTint; varying vec2 vRoad; varying vec3 vWp; varying float vSunEdge; varying vec3 vNw;
uniform vec4 uSunBox;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
vSplat = aSplat; vTint = aTint.rgb * 2.0; vRoad = aRoad; vWp = position; vNw = normal.xyz;
vec3 kr = position - uSunBox.xyz; vSunEdge = smoothstep( 0.80, 1.0, length( kr ) / uSunBox.w );`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
${low ? '' : '#define KAAL_FINE'}
${high ? '#define KAAL_HIGH' : ''}
uniform sampler2D tGrass, tDirt, tDetail, tMask; uniform float uTime;
varying vec4 vSplat; varying vec3 vTint; varying vec2 vRoad; varying vec3 vWp; varying float vSunEdge; varying vec3 vNw;
float kaalEdge( float w, float a, float b ) { return smoothstep( 0.34, 0.66, w + ( a - b ) * 0.42 * ( 1.0 - abs( 2.0 * w - 1.0 ) ) ); }`)
      .replace('#include <map_fragment>', `
vec2 P = vWp.xz;
vec4 kMask = texture2D( tMask, ${maskUv('P')} );
vec4 kG = texture2D( tGrass, P * 0.2778 );
vec4 kD = texture2D( tDirt, P * 0.25 );
vec4 kS = texture2D( tDetail, P * 0.1667 );
float kN = kS.b, kFar = smoothstep( 18.0, 110.0, length( vWp - cameraPosition ) );
#ifdef KAAL_FINE
  // a second, larger and turned copy hides the repeat and gives clumps their own value
  vec3 kG2 = texture2D( tGrass, vec2( P.y * 0.071 + P.x * 0.013, -P.x * 0.071 + P.y * 0.013 ) ).rgb;
  float kN2 = texture2D( tDetail, P * 0.0213 + 0.37 ).b;
#else
  vec3 kG2 = kG.rgb; float kN2 = kN;
#endif
vec3 kGrass = kG.rgb * ( 0.46 + 1.95 * kG2.g ) * mix( vec3( 1.0 ), vec3( 1.16, 1.03, 0.84 ), smoothstep( 0.4, 0.75, kN2 ) );
kGrass = mix( kGrass, vec3( ${GRASS_AVG.map((v) => v.toFixed(3)).join(',')} ) * ( 0.8 + 0.4 * kN2 ), kFar * 0.55 );
// ---- soil, with the road pressed into it
float kEdge = vRoad.y + ( kN - 0.5 ) * 1.7 + ( kG.a - 0.5 ) * 0.7;
float kRoad = 1.0 - smoothstep( 1.95, 3.0, kEdge );
float kLat = abs( vRoad.x ) + ( kN2 - 0.5 ) * 0.35;
float kTr = abs( kLat - 0.88 ), kRut = kRoad * smoothstep( 0.46, 0.26, kTr );
float kCrown = kRoad * smoothstep( 0.52, 0.08, kLat ) * smoothstep( 0.42, 0.62, kN + ( kG.a - 0.5 ) * 0.5 );
float wD = max( vSplat.x, kRoad * ( 1.0 - kCrown * 0.8 ) ), wS = vSplat.y * ( 1.0 - kRoad * 0.85 ), wR = vSplat.z;
vec3 kDirt = kD.rgb;
kDirt = mix( kDirt, vec3( 0.420, 0.292, 0.168 ) * ( 0.82 + 0.36 * kN ), kRoad * 0.45 );
kDirt = mix( kDirt, vec3( 0.400, 0.285, 0.168 ) * ( 0.70 + 1.4 * kD.g ), kRut * 0.6 );
kDirt *= 1.0 - 0.20 * kRoad * smoothstep( 0.16, 0.0, abs( kTr - 0.42 ) ) * ( 0.5 + kN ); // raised lips beside the ruts
kDirt = mix( kDirt, vec3( 0.300, 0.205, 0.117 ), kFar * 0.6 ) * mix( 0.84, 1.16, kN2 );
// ---- sand: dry, damp, under water
float kH = vWp.y, kWet = smoothstep( 0.62, 0.14, kH + ( kN2 - 0.5 ) * 0.5 );
vec3 kSand = mix( vec3( 0.30, 0.215, 0.125 ), vec3( 0.62, 0.485, 0.320 ), kS.r * 0.98 );
#ifdef KAAL_FINE
  vec2 kCliff = abs( vNw.x ) > abs( vNw.z ) ? vec2( P.y, - vWp.y * 1.25 ) : vec2( P.x, - vWp.y * 1.25 ); // wall projection, or the cliffs smear
  float kRk = mix( texture2D( tDetail, kCliff * 0.1667 ).g, kS.g, smoothstep( 0.80, 0.92, vNw.y ) );
  float kBand = 0.84 + 0.32 * texture2D( tDetail, vec2( kN2 * 0.35 + ( P.x + P.y ) * 0.004, vWp.y * 0.13 ) ).b; // bedding, irregular
#else
  float kRk = kS.g, kBand = 1.0;
#endif
vec3 kRock = mix( vec3( 0.120, 0.074, 0.042 ), vec3( 0.455, 0.300, 0.175 ), kRk * 1.05 ) * kBand;
kRock = mix( kRock, kGrass * 0.9, smoothstep( 0.62, 0.86, vNw.y + ( kN - 0.5 ) * 0.35 ) * 0.6 );
vec3 kC = kGrass;
kC = mix( kC, kSand, kaalEdge( wS, 0.35 + kS.r * 0.4, kG.a ) );
kC = mix( kC, kDirt, kaalEdge( wD, kD.a, kG.a ) );
kC = mix( kC, kRock, kaalEdge( wR, kRk, kG.a ) );
kC *= vTint;
float kShore = kWet * max( wS, vSplat.w );
kC = mix( kC, vec3( 0.150, 0.120, 0.072 ) * ( 0.7 + 0.6 * kN ), kWet * vSplat.w * 0.75 ); // pond mud
kC *= mix( vec3( 1.0 ), vec3( 0.50, 0.47, 0.45 ), max( kShore, smoothstep( 0.2, -0.3, kH ) ) );
diffuseColor.rgb = kC;`)
      .replace('#include <lights_fragment_begin>', sunLoop('kMask.r'))
      .replace('#include <aomap_fragment>', `
float kAO = kMask.g; reflectedLight.indirectDiffuse *= kAO; reflectedLight.directDiffuse *= mix( 1.0, kAO, 0.35 );
#ifdef KAAL_FINE
  { // damp sand and mud mirror the low sun
    vec3 V = normalize( cameraPosition - vWp ), Hh = normalize( V + KAAL_SUN );
    float gl = pow( max( Hh.y, 0.0 ), 90.0 ) * 0.9 + 0.10 * pow( 1.0 - max( V.y, 0.0 ), 5.0 );
    reflectedLight.directDiffuse += vec3( 1.0, 0.76, 0.48 ) * gl * kShore * ( 0.35 + 0.65 * kMask.r ) * step( -0.05, kH ) * ( 0.6 + 0.8 * kN );
  }
#endif`);
  };
  m.customProgramCacheKey = () => 'kaal-terrain-' + c.q.name;
  return m;
}
export { AREAS };
