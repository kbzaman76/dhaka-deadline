/**
 * Tufts around the camera. The world is cut into 4 m cells; each cell is planted once (deterministic) and kept in a ring of
 * slots, then the visible cells are copied into a single instance buffer. One draw call, coloured by the ground below.
 */
import * as THREE from 'three';
import { clamp, noise2, smoothstep, TAU } from '../../../shared/math';
import { areaById } from '../../../shared/map/terrain';
import type { Collider } from '../../../shared/colliders';
import { texture } from '../../assets';
import { SUN_DIR } from '../look';
import { grassTint, GRASS_AVG, roadAt } from './terrain';
import { IGN, maskUv, type EnvCtx } from './shared';

export interface GrassView { update(cam: THREE.Camera): void; dispose(): void }
const CS = 4, FL = 8;

export function createGrass(c: EnvCtx): GrassView | null {
  const { q, map } = c;
  if (q.grass <= 0) return null;
  const R = q.grassRange, per = Math.round(24 + 42 * q.grass), W = Math.ceil((R * 2) / CS) + 3, T = map.terrain, high = q.name === 'high';
  const slots = new Float32Array(W * W * per * FL), num = new Uint16Array(W * W), key = new Int32Array(W * W).fill(-1), cap = Math.ceil(per * W * W * 0.6);

  // three crossed cards, slightly fanned, 2 triangles each
  const P: number[] = [], U: number[] = [], I: number[] = [];
  for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI + 0.2, x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5, ox = -z * 0.22, oz = x * 0.22, b = P.length / 3; P.push(-x, 0, -z, x, 0, z, x + ox, 1, z + oz, -x + ox, 1, -z + oz); U.push(0, 1, 1, 1, 1, 0, 0, 0); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(P.length / 3).fill([0, 1, 0]).flat(), 3)); g.setIndex(I);
  const data = new Float32Array(cap * FL), ib = new THREE.InstancedInterleavedBuffer(data, FL); ib.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iA', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(ib, 4, 4)); g.instanceCount = 0;

  const tex = texture('tex/env-tuft.webp'); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 2; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true;
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tTuft: { value: tex }, tMask: c.mask, uTime: c.time, uR: { value: R } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 iA; attribute vec4 iB; uniform float uTime, uR; uniform sampler2D tMask; varying vec2 vU; varying vec3 vC; varying vec3 vL; varying float vK;`)
      .replace('#include <begin_vertex>', `
float cell = floor( iB.w * 0.1 ), a = iB.w - cell * 10.0, d = distance( iA.xyz, cameraPosition ), grow = smoothstep( uR, uR * 0.72, d );
float sc = sin( a ), cc = cos( a ), hh = iA.w * grow; vec3 p = vec3( position.x * cc + position.z * sc, 0.0, - position.x * sc + position.z * cc ) * ( 0.36 + iA.w * 1.15 ) * mix( 1.0, 1.35, smoothstep( uR * 0.35, uR * 0.6, d ) );
float ph = iA.x * 0.31 + iA.z * 0.23; vec2 w = vec2( 0.9, 0.36 ) * ( sin( uTime * 1.5 + ph ) * 0.5 + 0.6 + 0.35 * sin( uTime * 3.7 + ph * 5.0 ) ) * ( 0.55 + 0.45 * sin( uTime * 0.33 + ph * 0.2 ) );
vec3 transformed = iA.xyz + p; transformed.y += position.y * hh - 0.03; transformed.xz += w * position.y * hh * 0.24;
// step aside for the lens and for the player's feet
vU = vec2( ( uv.x + cell ) * 0.25, uv.y ); vC = iB.rgb; vK = position.y; vL = texture2D( tMask, ${maskUv('iA.xz')} ).rgb;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${IGN}\nuniform sampler2D tTuft; varying vec2 vU; varying vec3 vC; varying vec3 vL; varying float vK;`)
      .replace('#include <map_fragment>', `
vec4 t = texture2D( tTuft, vU ); vec2 q = fwidth( vU ) * vec2( 2048.0, 512.0 ); float mip = max( 0.0, 0.5 * log2( max( dot( q, q ), 1e-4 ) ) );
if ( t.a * ( 1.0 + mip * 0.32 ) < 0.42 ) discard;
diffuseColor.rgb = vC * t.rgb * mix( 5.2, 2.55, vK );`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_begin>', `
IncidentLight directLight; vec3 iblIrradiance = vec3( 0.0 );
#if NUM_DIR_LIGHTS > 0
{ float sh = vL.r;
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  if ( receiveShadow ) { DirectionalLightShadow d = directionalLightShadows[ 0 ]; sh = min( mix( 1.0, sh, 0.35 ), getShadow( directionalShadowMap[ 0 ], d.shadowMapSize, d.shadowIntensity, d.shadowBias, d.shadowRadius, vDirectionalShadowCoord[ 0 ] ) ); }
#endif
vec3 V = normalize( vViewPosition ), L = directionalLights[ 0 ].direction; float back = pow( clamp( dot( - V, L ) * 0.5 + 0.5, 0.0, 1.0 ), 6.0 );
reflectedLight.directDiffuse += directionalLights[ 0 ].color * RECIPROCAL_PI * diffuseColor.rgb * ( max( dot( normal, L ), 0.0 ) + back * vK * 0.42 ) * sh * mix( 0.75, 1.0, vL.g ); }
#endif
#if NUM_HEMI_LIGHTS > 0
reflectedLight.indirectDiffuse += getHemisphereLightIrradiance( hemisphereLights[ 0 ], normal ) * RECIPROCAL_PI * diffuseColor.rgb * vL.g * mix( 0.9, 1.08, vK );
#endif`)
      .replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '');
  };
  m.customProgramCacheKey = () => 'kaal-grass';
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = high; mesh.name = 'grass'; mesh.renderOrder = 3; c.scene.add(mesh);

  // ---------------------------------------------------------------- planting
  const beel = areaById('beel'), nrm = { x: 0, y: 0, z: 0 }, tint = [0, 0, 0];
  let px = 0, pz = 0, py = 0, hit = false;
  const probe = (k: Collider) => { if (k.y + k.hy < py + 0.05 || k.y - k.hy > py + 1.4) return; const dx = px - k.x, dz = pz - k.z; if (k.t === 'cyl') { if (dx * dx + dz * dz < (k.hx + 0.1) ** 2) hit = true; return; } const co = Math.cos(k.rot), si = Math.sin(k.rot); if (Math.abs(dx * co - dz * si) < k.hx + 0.12 && Math.abs(dx * si + dz * co) < k.hz + 0.12) hit = true; };
  let sd = 1; const rnd = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; };
  const plant = (slot: number, cx: number, cz: number) => {
    let n = 0, o = slot * per * FL; sd = (Math.imul(cx + 517, 73856093) ^ Math.imul(cz + 911, 19349663)) >>> 0; rnd(); rnd();
    const x0 = cx * CS, z0 = cz * CS, mid = T.height(x0 + 2, z0 + 2);
    if (mid > 0.6 && Math.abs(x0) < 198 && Math.abs(z0) < 198) {
      const road = T.roadDist(x0 + 2, z0 + 2) < 9, lakeD = Math.hypot(x0 - beel.x, z0 - beel.z);
      for (let i = 0; i < per; i++) {
        const x = x0 + rnd() * CS, z = z0 + rnd() * CS, r1 = rnd(), r2 = rnd(), r3 = rnd(), h = T.height(x, z), clump = noise2(x * 0.42, z * 0.42, 81), wild = noise2(x * 0.07, z * 0.07, 82);
        let dens = 0.7 + clump * 0.6 - smoothstep(0.1, 0.55, T.padAt(x, z)) * 1.4; let low = 1; const lim = lakeD < 60 ? 0.6 : 2.35 + wild * 0.9;
        if (h < lim) dens -= (lim - h) * 2.2;
        if (road) { const rd = roadAt(x, z); if (rd.d < 3.3 + clump * 0.9) { if (Math.abs(rd.lat) < 0.38 && rd.d < 0.5 && T.padAt(x, z) < 0.2 && r1 < 0.6 && clump > 0.4) low = 0.42; else continue; } }
        if (r1 > dens) continue;
        T.normal(x, z, nrm); if (nrm.y < 0.8) continue;
        px = x; pz = z; py = h; hit = false; map.col.near(x, z, 0.1, probe); if (hit) continue;
        grassTint(x, z, h, tint); const v = 0.84 + r2 * 0.3;
        slots[o] = x; slots[o + 1] = h; slots[o + 2] = z; slots[o + 3] = clamp(0.13 + clump * 0.18 + wild * 0.12 + r3 * 0.08, 0.14, 0.52) * low;
        slots[o + 4] = GRASS_AVG[0] * tint[0] * v; slots[o + 5] = GRASS_AVG[1] * tint[1] * v; slots[o + 6] = GRASS_AVG[2] * tint[2] * v;
        const dry = tint[0] / tint[1]; slots[o + 7] = (r2 < 0.07 && wild > 0.5 ? 2 : r2 < 0.2 + (dry > 1.15 ? 0.25 : 0) ? 1 : dry > 1.22 && r3 < 0.6 ? 3 : 0) * 10 + r3 * TAU;
        o += FL; n++;
      }
    }
    num[slot] = n;
  };

  // ---------------------------------------------------------------- visible set
  const pm = new THREE.Matrix4(), last = new THREE.Matrix4(), fr = new THREE.Frustum(), cp = new THREE.Vector3(), range = { start: 0, count: 0 };
  let warm = true;
  return {
    update(cam) {
      cp.setFromMatrixPosition(cam.matrixWorld);
      if (cp.y - T.height(cp.x, cp.z) > R) { mesh.visible = false; return; }
      const ci = Math.floor(cp.x / CS), cj = Math.floor(cp.z / CS), H = (W - 1) >> 1;
      let made = 0;
      for (let j = cj - H; j <= cj + H; j++) for (let i = ci - H; i <= ci + H; i++) {
        const slot = (((j % W) + W) % W) * W + (((i % W) + W) % W), id = (j + 512) * 1024 + i + 512;
        if (key[slot] === id) continue;
        if (made >= 14 && !warm) { if (num[slot]) num[slot] = 0; key[slot] = -1; continue; }
        plant(slot, i, j); key[slot] = id; made++;
      }
      warm = false;
      pm.multiplyMatrices((cam as THREE.PerspectiveCamera).projectionMatrix, cam.matrixWorldInverse);
      let diff = made ? 1 : 0; for (let i = 0; i < 16; i++) diff += Math.abs(pm.elements[i] - last.elements[i]) * (i > 11 ? 0.12 : 1);
      if (diff < 0.03) return;
      last.copy(pm); fr.setFromProjectionMatrix(pm);
      let w = 0; const P5 = fr.planes;
      for (let j = cj - H; j <= cj + H; j++) for (let i = ci - H; i <= ci + H; i++) {
        const slot = (((j % W) + W) % W) * W + (((i % W) + W) % W); let n = num[slot]; if (!n) continue;
        const o0 = slot * per * FL, x = (i + 0.5) * CS, z = (j + 0.5) * CS, y = slots[o0 + 1], dx = x - cp.x, dz = z - cp.z, d = Math.hypot(dx, dz);
        if (d > R + 3) continue;
        let vis = true; for (let p = 0; p < 4; p++) { const pl = P5[p]; if (pl.normal.x * x + pl.normal.y * y + pl.normal.z * z + pl.constant < -(3.6 + d * 0.04)) { vis = false; break; } }
        if (!vis) continue;
        if (d > R * 0.42) n = Math.ceil(n * (d > R * 0.7 ? 0.42 : 0.62));
        const len = Math.min(n, cap - w) * FL; for (let k = 0, a = w * FL; k < len; k++) data[a + k] = slots[o0 + k];
        w += len / FL; if (w >= cap) { j = 1e9; break; }
      }
      g.instanceCount = w; mesh.visible = w > 0;
      if (w) { range.count = w * FL; ib.updateRanges.length = 0; ib.updateRanges.push(range); ib.needsUpdate = true; }
    },
    dispose() { c.scene.remove(mesh); g.dispose(); m.dispose(); },
  };
}
export const GRASS_SUN = SUN_DIR;
