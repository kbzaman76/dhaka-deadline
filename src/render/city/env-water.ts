/** Ponds and lakes: real banks cut to the ground's own height function, and still green-brown water under the trees. */
import * as THREE from 'three';
import type { City } from '../../../shared/map/dhaka/city';
import { KERB, MAP_HX, MAP_HZ, STREET_Y } from '../../../shared/map/dhaka/frame';
import type { Pt } from '../../../shared/map/dhaka/plan';
import { maskUv, sunLoop, type EnvCtx } from '../env/shared';
import { BASE_HAZE, SKY_GLSL } from '../env/sky';
import { FOG_POWER } from '../look';
import { HALF, type Grids } from './env-grids';
import { geometry, HEAD } from './env-ground';

export interface WaterView { group: THREE.Group; dispose(): void }
/** Distance outside the water's edge of each row of the bank. */
const ROWS = [0.5, 0.3, 0.12, -0.08, -0.28, -0.68, -1.25, -2.8], LAND = STREET_Y + KERB;
/** Ponds with built edges and steps; the rest have earth banks. */
const BUILT = /Hall|Academy|Suhrawardy|Police|Mandir/i;

export function createCityWater(c: EnvCtx, g: Grids, city: City): WaterView {
  const group = new THREE.Group(), G = city.ground, n = { x: 0, y: 0, z: 0 }, cells = new Map<string, { P: number[]; N: number[]; M: number[]; I: number[] }>(), wp: number[] = [], wk: number[] = [], done = new Set<string>();
  city.plan.water.forEach((w, wi) => {
    const p: Pt[] = w.p, id = p.map((q) => q.map(Math.round).join()).sort().join(); if (done.has(id)) return; done.add(id);
    let A = 0, X = 0, Z = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; A += a[0] * b[1] - b[0] * a[1]; X += a[0] / p.length; Z += a[1] / p.length; }
    if (Math.abs(X) > MAP_HX + 20 || Math.abs(Z) > MAP_HZ + 20) return;
    const hard = BUILT.test(w.n) || (!w.n && (wi * 7) % 3 === 0) ? 1 : 0, sg = A > 0 ? 1 : -1, ck = `${Math.floor(X / 350)},${Math.floor(Z / 350)}`; let o = cells.get(ck); if (!o) cells.set(ck, (o = { P: [], N: [], M: [], I: [] }));
    const nr = (i: number): Pt => { const a = p[(i + p.length) % p.length], b = p[(i + 1 + p.length) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [((b[1] - a[1]) / l) * sg, (-(b[0] - a[0]) / l) * sg]; };
    const ring: { x: number; z: number; nx: number; nz: number; u: number }[] = []; let u = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(l / 3)), [n0x, n0z] = nr(i - 1), [n1x, n1z] = nr(i); if (l < 0.2) continue;
      let mx = n0x + n1x, mz = n0z + n1z; const q = Math.max(0.5, (mx * mx + mz * mz) / 2); mx /= q; mz /= q; // mitre
      ring.push({ x: a[0], z: a[1], nx: mx, nz: mz, u }); for (let s = 1; s < k; s++) ring.push({ x: a[0] + ((b[0] - a[0]) * s) / k, z: a[1] + ((b[1] - a[1]) * s) / k, nx: n1x, nz: n1z, u: u + (l * s) / k }); u += l;
    }
    const b0 = o.P.length / 3, m = ring.length, R = ROWS.length;
    for (let i = 0; i <= m; i++) { const q = ring[i % m]; for (const d of ROWS) { const x = q.x + q.nx * d, z = q.z + q.nz * d, y = Math.min(G.height(x, z), LAND - 0.004); G.normal(x, z, n); o.P.push(x, y, z); o.N.push(n.x, n.y, n.z); o.M.push(i === m ? u : q.u, d, hard, 0); } }
    for (let i = 0; i < m; i++) for (let r = 0; r < R - 1; r++) { const a = b0 + i * R + r, b = a + R; if (sg > 0) o.I.push(a, a + 1, b, b, a + 1, b + 1); else o.I.push(a, b, a + 1, b, b + 1, a + 1); }
    for (const f of THREE.ShapeUtils.triangulateShape(p.map((q) => new THREE.Vector2(q[0], q[1])), [])) { const [a, b, e] = f.map((i) => p[i]), up = (b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0]) < 0; for (const q of up ? [a, b, e] : [a, e, b]) { wp.push(q[0], 0, q[1]); wk.push(hard); } }
  });
  // ---- banks
  const bank = new THREE.MeshLambertMaterial();
  bank.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, g.uniforms, { tMask: c.mask, uSunBox: c.sunBox, uTime: c.time });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; attribute vec4 aMk; varying vec4 vMk; varying vec3 vNw;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp = position; vMk = aMk; vNw = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD(c)}varying vec4 vMk; varying vec3 vNw;`).replace('#include <map_fragment>', /* glsl */ `
vec2 P = vWp.xz; gDx = dFdx( P ); gDy = dFdy( P ); vec4 D = kDist( P );
vec3 kMask = vec3( texture2D( tMask, ${maskUv('P', HALF)} ).rg, 1.0 ); float vSunEdge = smoothstep( 0.80, 1.0, length( vWp - uSunBox.xyz ) / uSunBox.w );
vec2 S = vec2( vMk.x, vWp.y * 1.3 ); vec3 W = texture2D( tWear, P * 0.0417 ).rgb, kN = normalize( vNw ), kC; float n = W.b, y = vWp.y + ( n - 0.5 ) * 0.10;
if ( vMk.z > 0.5 ) { // steps of brick and cement down to the water
  float f = fract( vWp.y / 0.27 ), w = fwidth( vWp.y / 0.27 ), rise = smoothstep( 0.0, 0.08 + w, f ) * smoothstep( 0.62 + w, 0.55, f );
  vec3 t = texture( tMat, vec3( S * 0.25, 1.0 ) ).rgb, b = texture( tMat, vec3( S * 0.5, 4.0 ) ).rgb; kC = mix( t * 0.95, b * 0.85, rise * step( 0.45, D.r ) ); kC *= mix( 0.55, 1.05, mix( 1.0 - rise, 0.6, smoothstep( 0.4, 1.0, w ) ) );
  if ( vMk.y > 0.02 ) kC = t * 1.02; kC = mix( kC, vec3( 0.045, 0.060, 0.022 ), smoothstep( 0.42, 0.10, y ) * 0.85 );
} else {
  vec4 E = texture( tMat, vec3( S * 0.25, 5.0 ) ), L = texture( tMat, vec3( P * 0.2778, 6.0 ) ); float gr = smoothstep( 0.30, 0.70, smoothstep( 0.35, 1.05, y ) + ( n - 0.5 ) * 1.1 + ( L.a - E.a ) * 0.4 );
  kC = mix( E.rgb * 0.80, L.rgb * 1.05, gr ); kC = mix( kC, vec3( 0.085, 0.068, 0.040 ) * ( 0.7 + 0.6 * n ), smoothstep( 0.45, 0.05, y ) );
}
diffuseColor.rgb = kC;`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( ( viewMatrix * vec4( kN, 0.0 ) ).xyz ); vec3 nonPerturbedNormal = normal;').replace('#include <lights_fragment_begin>', sunLoop('kMask.r')).replace('#include <lights_fragment_maps>', '').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= kMask.g * 1.22;');
  };
  bank.customProgramCacheKey = () => 'dhaka-bank-' + c.q.name;
  for (const o of cells.values()) { const geo = geometry(o.P, o.N, o.M, o.I); geo.computeBoundingSphere(); const m = new THREE.Mesh(geo, bank); m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = 2; m.name = 'bank'; group.add(m); }

  // ---- water
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute('aHard', new THREE.Float32BufferAttribute(wk, 1));
  const low = c.q.name === 'low', wm = new THREE.ShaderMaterial({
    toneMapped: false, fog: true, defines: low ? { KAAL_LOW: '1' } : {}, side: THREE.DoubleSide, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...g.uniforms, tMask: c.mask, uTime: c.time },
    vertexShader: 'attribute float aHard; varying vec3 vWp; varying float vH; void main(){ vWp = position; vH = aHard; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: /* glsl */ `
uniform sampler2D tA, tWear, tMask; uniform float uTime, fogNear, fogFar; varying vec3 vWp; varying float vH;
${SKY_GLSL}
void main() {
  vec2 P = vWp.xz; vec3 V = cameraPosition - vWp; float dist = length( V ); V /= dist;
  float w = - ( textureLod( tA, ( P + vec2( ${MAP_HX}.5, ${MAP_HZ}.5 ) ) / vec2( ${MAP_HX * 2 + 1}.0, ${MAP_HZ * 2 + 1}.0 ), 0.0 ).b * 25.5 - 12.8 ), t = uTime;
  vec3 a = texture2D( tWear, P * 0.11 + t * vec2( 0.006, 0.004 ) ).rgb; vec2 e = vec2( 0.012, 0.0 );
  // breath of wind: tiny ripples from the slope of a noise map
  vec2 q = P * 0.075 + t * vec2( 0.010, - 0.007 ); float n0 = texture2D( tWear, q ).b; vec2 nn = vec2( texture2D( tWear, q + e.xy ).b - n0, texture2D( tWear, q + e.yx ).b - n0 );
  #ifndef KAAL_LOW
    vec2 q2 = P.yx * 0.23 - t * vec2( 0.017, 0.012 ); float n1 = texture2D( tWear, q2 ).b; nn += 0.7 * vec2( texture2D( tWear, q2 + e.xy ).b - n1, texture2D( tWear, q2 + e.yx ).b - n1 );
  #endif
  vec3 N = normalize( vec3( nn.x * 0.42, 1.0, nn.y * 0.42 ) ); float nv = max( dot( N, V ), 0.0 ), F = 0.04 + 0.86 * pow( 1.0 - nv, 4.0 );
  vec3 R = reflect( - V, N ); R.y = abs( R.y ) + 0.01; R = normalize( R );
  // the far bank and its trees stand in the mirror
  float az = atan( R.z, R.x ), line = 0.20 + 0.20 * texture2D( tWear, vec2( az * 0.9 + P.x * 0.002, P.y * 0.002 ) ).b + 0.06 * texture2D( tWear, vec2( az * 5.0, 0.3 ) ).b;
  vec3 sky = kaalSky( R ), wood = mix( vec3( 0.170, 0.215, 0.115 ), vec3( 0.300, 0.330, 0.215 ), a.b ); sky = mix( sky, wood, smoothstep( line + 0.05, line - 0.05, R.y ) * 0.82 );
  vec3 body = mix( vec3( 0.350, 0.345, 0.205 ), vec3( 0.205, 0.260, 0.150 ), smoothstep( 0.8, 4.5, w ) ) * ( 0.92 + 0.16 * a.b ); vec2 mk = texture2D( tMask, ${maskUv('P', HALF)} ).rg; body *= 0.72 + 0.34 * mk.r;
  vec3 c = mix( body, sky, F );
  // duckweed and dust gather along the bank
  float weed = smoothstep( 0.60, 0.70, texture2D( tWear, P * 0.031 ).b * 0.75 + texture2D( tWear, P * 0.29 ).b * 0.25 + smoothstep( 3.2, 0.7, w ) * 0.16 - 0.04 * vH ); c = mix( c, mix( vec3( 0.300, 0.400, 0.125 ), vec3( 0.430, 0.480, 0.210 ), a.b ) * ( 0.62 + 0.42 * mk.r ), weed * 0.85 );
  c = mix( c, vec3( 0.400, 0.385, 0.290 ) * ( 0.7 + 0.3 * mk.r ), smoothstep( 1.05, 0.78, w ) * 0.5 );
  c += vec3( 1.0, 0.86, 0.62 ) * pow( max( dot( R, KAAL_SUN ), 0.0 ), 220.0 ) * 0.9 * mk.r * ( 1.0 - weed );
  float f = pow( clamp( ( dist - fogNear ) / ( fogFar - fogNear ), 0.0, 1.0 ), ${FOG_POWER.toFixed(2)} );
  gl_FragColor = vec4( mix( c, kaalHaze( ${BASE_HAZE}, - V ), f ), 1.0 );
}` });
  const water = new THREE.Mesh(wg, wm); water.matrixAutoUpdate = false; water.renderOrder = 5; water.name = 'water'; group.add(water); wg.computeBoundingSphere();
  return { group, dispose() { group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); bank.dispose(); wm.dispose(); } };
}
