/**
 * Short grass on the lawns round the camera (mid and high). One instance is a 6 m square of tufts; the vertex shader asks the distance
 * fields whether a tuft stands on lawn, and lets it vanish on walks, earth and paving. The processor only picks the visible squares.
 */
import * as THREE from 'three';
import { mulberry32 } from '../../../shared/math';
import type { City } from '../../../shared/map/dhaka/city';
import { KERB, MAP_HX, MAP_HZ, STREET_Y } from '../../../shared/map/dhaka/frame';
import { texture } from '../../assets';
import { IGN, maskUv, type EnvCtx } from '../env/shared';
import { GRID_GLSL, HALF, type Grids } from './env-grids';

export const TUFT_FILE = 'tex/env-tuft.webp';
export interface TuftView { update(cam: THREE.Camera): void; dispose(): void }
const CS = 6;

export function createTufts(c: EnvCtx, g: Grids, city: City): TuftView | null {
  if (c.q.grass <= 0) return null;
  const high = c.q.name === 'high', R = high ? 44 : 27, per = high ? 110 : 44, G = city.ground, NX = Math.ceil((MAP_HX * 2) / CS), NZ = Math.ceil((MAP_HZ * 2) / CS), lawn = new Uint8Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { let ok = 0; for (const u of [0.5, 3, 5.5]) for (const v of [0.5, 3, 5.5]) { const x = i * CS - MAP_HX + u, z = j * CS - MAP_HZ + v; if (G.sd(G.green, x, z) < 0 && G.sd(G.water, x, z) > 0.4 && G.sd(G.road, x, z) > 0.4) ok = 1; } lawn[j * NX + i] = ok; }
  // a square of tufts: three crossed cards each on high, two on mid
  const P: number[] = [], U: number[] = [], T: number[] = [], I: number[] = [], r = mulberry32(12), cards = high ? 3 : 2;
  for (let t = 0; t < per; t++) {
    const x = r() * CS, z = r() * CS, h = 0.07 + r() * r() * 0.15, w = 0.16 + h * 0.9, k = r() < 0.75 ? 0 : r() < 0.8 ? 1 : 3, a0 = r() * 3.14, s = r();
    for (let q = 0; q < cards; q++) { const a = a0 + (q / cards) * Math.PI, dx = Math.cos(a) * w * 0.5, dz = Math.sin(a) * w * 0.5, b = P.length / 3; for (const [e, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(dx * e, y * h, dz * e); U.push((k + (e + 1) / 2) * 0.25, 1 - y); T.push(x, z, s, y); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  }
  const cap = 260, geo = new THREE.InstancedBufferGeometry(), data = new Float32Array(cap * 3), ib = new THREE.InstancedBufferAttribute(data, 3); ib.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); geo.setAttribute('aT', new THREE.Float32BufferAttribute(T, 4)); geo.setAttribute('iC', ib); geo.setIndex(I); geo.instanceCount = 0;
  const tex = texture(TUFT_FILE); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 2; tex.needsUpdate = true;
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, g.uniforms, { tTuft: { value: tex }, tMask: c.mask, uTime: c.time });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aT; attribute vec3 iC; uniform float uTime; uniform sampler2D tMask, tWear; varying vec2 vU; varying vec3 vC; varying vec3 vL;\n${GRID_GLSL}`)
      .replace('#include <begin_vertex>', /* glsl */ `
vec2 o = aT.xy - ${(CS / 2).toFixed(1)}; o = iC.z < 0.5 ? o : iC.z < 1.5 ? vec2( - o.y, o.x ) : iC.z < 2.5 ? - o : vec2( o.y, - o.x );
vec2 P = iC.xy + ${(CS / 2).toFixed(1)} + o; vec4 A = sdf( P ); vec2 B = sdf2( P ); vec4 D = kDist( P );
// the same bare patches the ground shader paints
float n = textureLod( tWear, P * 0.0417, 0.0 ).b, m = textureLod( tWear, P.yx * 0.0131 + 0.3, 2.0 ).b, dry = clamp( D.b + ( m - 0.5 ) * 0.7, 0.0, 1.0 ), near = min( A.x, B.x );
float trod = clamp( smoothstep( 1.9, 0.1, near + ( n - 0.5 ) * 1.44 ) * 0.9 + smoothstep( 0.52, 0.80, m * 0.55 + dry * 0.55 ) * 0.95, 0.0, 1.0 );
float d = distance( vec3( P.x, ${(STREET_Y + KERB).toFixed(3)}, P.y ), cameraPosition ), ok = step( A.w, -0.3 ) * step( 0.5, A.z ) * step( 0.35, A.x ) * step( 0.2, B.x ) * step( trod, 0.30 + aT.z * 0.45 );
ok *= smoothstep( ${R.toFixed(1)}, ${(R * 0.72).toFixed(1)}, d );
float ph = P.x * 0.31 + P.y * 0.23; vec2 w = vec2( 0.9, 0.36 ) * ( sin( uTime * 1.5 + ph ) * 0.5 + 0.6 + 0.35 * sin( uTime * 3.7 + ph * 5.0 ) );
vec3 transformed = vec3( P.x, ${(STREET_Y + KERB - 0.012).toFixed(3)}, P.y ) + position * ok; transformed.xz += w * position.y * 0.16 * ok;
vU = uv; vL = vec3( texture2D( tMask, ${maskUv('P', HALF)} ).rg, aT.w );
vC = vec3( 0.098, 0.122, 0.036 ) * mix( vec3( 0.88, 0.95, 1.0 ), vec3( 1.38, 1.12, 0.92 ), dry ) * ( 0.75 + 0.5 * n ) * ( 0.85 + 0.3 * aT.z );`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${IGN}\nuniform sampler2D tTuft; varying vec2 vU; varying vec3 vC; varying vec3 vL;`)
      .replace('#include <map_fragment>', `
vec4 t = texture2D( tTuft, vU ); vec2 q = fwidth( vU ) * vec2( 2048.0, 512.0 ); float mip = max( 0.0, 0.5 * log2( max( dot( q, q ), 1e-4 ) ) ); if ( t.a * ( 1.0 + mip * 0.32 ) < 0.42 ) discard;
diffuseColor.rgb = vC * t.rgb * mix( 4.4, 2.5, vL.z );`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_begin>', `
IncidentLight directLight; vec3 iblIrradiance = vec3( 0.0 );
#if NUM_DIR_LIGHTS > 0
{ float sh = vL.r;
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  if ( receiveShadow ) { DirectionalLightShadow d = directionalLightShadows[ 0 ]; sh = min( mix( 1.0, sh, 0.35 ), getShadow( directionalShadowMap[ 0 ], d.shadowMapSize, d.shadowIntensity, d.shadowBias, d.shadowRadius, vDirectionalShadowCoord[ 0 ] ) ); }
#endif
vec3 V = normalize( vViewPosition ), L = directionalLights[ 0 ].direction; float back = pow( clamp( dot( - V, L ) * 0.5 + 0.5, 0.0, 1.0 ), 6.0 );
reflectedLight.directDiffuse += directionalLights[ 0 ].color * RECIPROCAL_PI * diffuseColor.rgb * ( max( dot( normal, L ), 0.0 ) + back * vL.z * 0.35 ) * sh * mix( 0.75, 1.0, vL.g ); }
#endif
#if NUM_HEMI_LIGHTS > 0
reflectedLight.indirectDiffuse += getHemisphereLightIrradiance( hemisphereLights[ 0 ], normal ) * RECIPROCAL_PI * diffuseColor.rgb * vL.g * 1.22;
#endif`)
      .replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '');
  };
  mat.customProgramCacheKey = () => 'dhaka-tufts-' + c.q.name;
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.receiveShadow = true; mesh.renderOrder = 3.5; mesh.name = 'tufts'; c.scene.add(mesh);
  const pm = new THREE.Matrix4(), last = new THREE.Matrix4(), fr = new THREE.Frustum(), cp = new THREE.Vector3(), H = Math.ceil(R / CS) + 1;
  return {
    update(cam) {
      pm.multiplyMatrices((cam as THREE.PerspectiveCamera).projectionMatrix, cam.matrixWorldInverse); let diff = 0; for (let i = 0; i < 16; i++) diff += Math.abs(pm.elements[i] - last.elements[i]) * (i > 11 ? 0.1 : 1);
      if (diff < 0.03) return;
      last.copy(pm); cp.setFromMatrixPosition(cam.matrixWorld); let n = 0;
      if (cp.y < R) {
        fr.setFromProjectionMatrix(pm); const ci = Math.floor((cp.x + MAP_HX) / CS), cj = Math.floor((cp.z + MAP_HZ) / CS), P5 = fr.planes;
        for (let j = Math.max(0, cj - H); j <= Math.min(NZ - 1, cj + H); j++) for (let i = Math.max(0, ci - H); i <= Math.min(NX - 1, ci + H); i++) {
          if (!lawn[j * NX + i]) continue; const x = i * CS - MAP_HX + CS / 2, z = j * CS - MAP_HZ + CS / 2, dx = x - cp.x, dz = z - cp.z; if (dx * dx + dz * dz > (R + 2) * (R + 2)) continue;
          let vis = true; for (let p = 0; p < 4; p++) { const pl = P5[p]; if (pl.normal.x * x + pl.normal.y * 1.4 + pl.normal.z * z + pl.constant < -4.4) { vis = false; break; } }
          if (!vis || n >= cap) continue; data[n * 3] = x - CS / 2; data[n * 3 + 1] = z - CS / 2; data[n * 3 + 2] = (i * 7 + j * 13 + ((i * j) & 3)) & 3; n++;
        }
      }
      geo.instanceCount = n; mesh.visible = n > 0; if (n) ib.needsUpdate = true;
    },
    dispose() { c.scene.remove(mesh); geo.dispose(); mat.dispose(); },
  };
}
