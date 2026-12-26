/** Beyond the edge the city goes on: ranks of plain buildings in the haze, a boundary wall, and tin hoardings across the road ends. */
import * as THREE from 'three';
import { mulberry32 } from '../../../shared/math';
import type { City } from '../../../shared/map/dhaka/city';
import { KERB, MAP_HX, MAP_HZ, STREET_Y } from '../../../shared/map/dhaka/frame';
import type { EnvCtx } from '../env/shared';
import type { Grids } from './env-grids';

const LAND = STREET_Y + KERB;
export interface SkylineView { group: THREE.Group; update(cam: THREE.Vector3): void; dispose(): void }

export function createSkyline(c: EnvCtx, g: Grids, city: City): SkylineView {
  const group = new THREE.Group(), r = mulberry32(808), G = city.ground, unit = new THREE.BoxGeometry(2, 1, 2).translate(0, 0.5, 0), idx = Array.from(unit.index!.array).filter((_, i) => i < 18 || i >= 24); // no underside
  const cl = (v: number, m: number) => Math.max(-m, Math.min(m, v)), roadAt = (x: number, z: number) => G.sd(G.road, cl(x, MAP_HX), cl(z, MAP_HZ)), waterAt = (x: number, z: number) => G.sd(G.water, cl(x, MAP_HX), cl(z, MAP_HZ));
  const bins = new Map<string, { d: number[]; x: number; z: number; n: number }>();
  const put = (x: number, z: number, hx: number, h: number, hz: number, y: number, seed: number, kind: number) => { const k = `${Math.floor((x + 1400) / 380)},${Math.floor((z + 1400) / 380)}`; let b = bins.get(k); if (!b) bins.set(k, (b = { d: [], x: 0, z: 0, n: 0 })); b.d.push(x, y, z, seed, hx, h, hz, kind); b.x += x; b.z += z; b.n++; };
  for (const [side, len] of [[0, MAP_HX], [1, MAP_HX], [2, MAP_HZ], [3, MAP_HZ]] as const) for (const [d0, d1, h0, h1, gap] of [[3.4, 9, 4, 8, 0.10], [20, 40, 4, 10, 0.2], [55, 95, 5, 15, 0.35]] as const) {
    for (let t = -len - (side < 2 ? 0 : 0); t < len; ) {
      const w = 5 + r() * 5.5, dp = 5 + r() * 4, off = d0 + r() * (d1 - d0) * 0.5 + dp, a = t + w; t += w * 2 + (r() < 0.6 ? 0.3 : 1 + r() * 4); if (r() < gap) continue;
      const x = side === 0 || side === 1 ? a : side === 2 ? -MAP_HX - off : MAP_HX + off, z = side === 0 ? -MAP_HZ - off : side === 1 ? MAP_HZ + off : a, hx = side < 2 ? w : dp, hz = side < 2 ? dp : w; let ok = true;
      for (let s = -w; s <= w && ok; s += 1.5) if (roadAt(side < 2 ? a + s : x, side < 2 ? z : a + s) < 1.6 || waterAt(side < 2 ? a + s : x, side < 2 ? z : a + s) < 0.5) ok = false;
      if (!ok) continue;
      const lv = Math.round(h0 + Math.pow(r(), 1.8) * (h1 - h0)), h = lv * 3.2 + 0.9, seed = r(); put(x, z, hx, h, hz, LAND, seed, 0);
      if (r() < 0.75) put(x + (r() - 0.5) * hx, z + (r() - 0.5) * hz, 1.5 + r(), 2.6, 1.5 + r() * 0.8, LAND + h, seed, 1);
      if (r() < 0.6) put(x + (r() - 0.5) * hx * 1.3, z + (r() - 0.5) * hz * 1.3, 0.8, 1.6, 0.8, LAND + h, r(), 2);
    }
  }
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tWear: g.uniforms.tWear });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iP; attribute vec4 iH; varying vec3 vL; varying vec3 vNw; varying vec4 vI; varying vec3 vS;')
      .replace('#include <begin_vertex>', 'vec3 transformed = position * vec3( iH.x, iH.y, iH.z ) + iP.xyz; vL = position * iH.xyz; vNw = normal; vI = vec4( iP.w, iH.w, iH.y, 0.0 ); vS = iH.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tWear; varying vec3 vL; varying vec3 vNw; varying vec4 vI; varying vec3 vS;\nfloat kh( float x ) { return fract( sin( x * 91.7 ) * 43758.5453 ); }')
      .replace('#include <map_fragment>', /* glsl */ `
float seed = vI.x, u = abs( vNw.x ) > 0.5 ? vL.z + vS.z : vL.x + vS.x, wide = ( abs( vNw.x ) > 0.5 ? vS.z : vS.x ) * 2.0; vec3 kC;
float pk = floor( seed * 7.0 ); vec3 plaster = pk < 1.0 ? vec3( 0.560, 0.500, 0.390 ) : pk < 2.0 ? vec3( 0.520, 0.360, 0.290 ) : pk < 3.0 ? vec3( 0.600, 0.580, 0.530 ) : pk < 4.0 ? vec3( 0.380, 0.370, 0.350 ) : pk < 5.0 ? vec3( 0.560, 0.430, 0.210 ) : pk < 6.0 ? vec3( 0.330, 0.400, 0.350 ) : vec3( 0.330, 0.140, 0.095 );
vec3 W = texture2D( tWear, vec2( u * 0.05 + seed * 9.0, vL.y * 0.016 ) ).rgb;
if ( vI.y > 1.5 ) kC = seed < 0.6 ? vec3( 0.030 ) : vec3( 0.300, 0.290, 0.270 );
else if ( vI.y > 0.5 || vNw.y > 0.5 ) kC = mix( plaster, vec3( 0.270, 0.255, 0.225 ), 0.75 ) * ( 0.7 + 0.5 * W.b );
else {
  kC = plaster * ( 0.70 + 0.45 * W.b ); kC *= 1.0 - 0.35 * smoothstep( 0.55, 0.80, W.b ) * smoothstep( 0.0, 1.0, fract( vL.y / 3.2 ) );
  float bays = max( 2.0, floor( wide / 2.7 ) ), bx = u / wide * bays, f = floor( vL.y / 3.2 ), y = fract( vL.y / 3.2 ) * 3.2, x = ( fract( bx ) - 0.5 ) * wide / bays, h = kh( floor( bx ) * 7.1 + f * 3.3 + seed * 50.0 ), aa = fwidth( vL.y ) + fwidth( u ) + 0.01;
  float inn = step( f, vI.z / 3.2 - 1.2 ), ww = 0.55 + 0.25 * kh( floor( bx ) + seed * 9.0 ); bool shop = f < 0.5;
  if ( shop ) { ww = wide / bays * 0.44; float win = smoothstep( ww + aa, ww - aa, abs( x ) ) * smoothstep( 2.65 + aa, 2.65 - aa, y ); float rib = 0.75 + 0.25 * step( 0.5, fract( y * 7.0 ) ); vec3 sh = h < 0.35 ? vec3( 0.10, 0.17, 0.25 ) : h < 0.7 ? vec3( 0.28, 0.27, 0.25 ) : vec3( 0.045, 0.040, 0.035 ); kC = mix( kC, sh * mix( rib, 0.87, smoothstep( 0.05, 0.3, aa ) ), win ); }
  else {
    float win = smoothstep( ww + aa, ww - aa, abs( x ) ) * smoothstep( 0.9 - aa, 0.9 + aa, y ) * smoothstep( 2.25 + aa, 2.25 - aa, y ) * inn;
    vec3 gl = h < 0.55 ? vec3( 0.040, 0.048, 0.052 ) : h < 0.8 ? vec3( 0.110, 0.125, 0.125 ) : vec3( 0.200, 0.155, 0.100 ); gl = mix( gl, vec3( 0.25 ), 0.5 * step( abs( x ), 0.03 ) );
    kC = mix( kC, gl, win ); kC *= 1.0 - 0.45 * smoothstep( 0.20, 0.0, y ) - 0.25 * smoothstep( 2.25, 2.4, y ) * smoothstep( 2.6, 2.4, y ) * step( abs( x ), ww + 0.2 );
    if ( kh( seed * 3.0 + floor( bx ) ) > 0.62 && inn > 0.5 ) { float b = step( y, 1.05 ); kC = mix( kC, plaster * 0.86, b ); kC *= 1.0 - 0.55 * step( 2.75, y ); }
  }
}
diffuseColor.rgb = kC;`);
  };
  mat.customProgramCacheKey = () => 'dhaka-skyline';
  const chunks: { m: THREE.Mesh; x: number; z: number }[] = [];
  for (const b of bins.values()) {
    const ig = new THREE.InstancedBufferGeometry(); ig.setIndex(idx); ig.setAttribute('position', unit.attributes.position); ig.setAttribute('normal', unit.attributes.normal);
    const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(b.d), 8); ig.setAttribute('iP', new THREE.InterleavedBufferAttribute(ib, 4, 0)); ig.setAttribute('iH', new THREE.InterleavedBufferAttribute(ib, 4, 4)); ig.instanceCount = b.d.length / 8;
    const x = b.x / b.n, z = b.z / b.n; ig.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, 20, z), 290); const m = new THREE.Mesh(ig, mat); m.matrixAutoUpdate = false; m.renderOrder = 1; m.name = 'skyline'; group.add(m); chunks.push({ m, x, z });
  }

  // ---- the line itself: wall on land, corrugated hoarding across every road
  const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [], E = 0.9;
  const face = (ax: number, az: number, bx: number, bz: number, h: number, nx: number, nz: number, kind: number, y0: number) => { const b = P.length / 3, l = Math.hypot(bx - ax, bz - az); P.push(ax, y0, az, bx, y0, bz, bx, y0 + h, bz, ax, y0 + h, az); for (let i = 0; i < 4; i++) N.push(nx, 0, nz); U.push(0, 0, kind, h, l, 0, kind, h, l, h, kind, h, 0, h, kind, h); I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  for (const [ax, az, dx, dz, len] of [[-MAP_HX - E, -MAP_HZ - E, 1, 0, 2 * (MAP_HX + E)], [MAP_HX + E, MAP_HZ + E, -1, 0, 2 * (MAP_HX + E)], [MAP_HX + E, -MAP_HZ - E, 0, 1, 2 * (MAP_HZ + E)], [-MAP_HX - E, MAP_HZ + E, 0, -1, 2 * (MAP_HZ + E)]] as const) {
    const nx = -dz, nz = dx; let t0 = 0, on = roadAt(ax, az) < 0.3; // inward normal
    for (let t = 0.5; t <= len + 0.01; t += 0.5) { const e = t < len && roadAt(ax + dx * t, az + dz * t) < 0.3; if (e === on && t < len) continue; const x0 = ax + dx * t0, z0 = az + dz * t0, x1 = ax + dx * t, z1 = az + dz * t; if (on) face(x0, z0, x1, z1, 3.1, nx, nz, 1, STREET_Y); else face(x0, z0, x1, z1, 2.3, nx, nz, 0, LAND - 0.1); t0 = t; on = e; }
  }
  const wall = new THREE.BufferGeometry(); wall.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); wall.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); wall.setAttribute('aU', new THREE.Float32BufferAttribute(U, 4)); wall.setIndex(I);
  const wm = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  wm.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tWear: g.uniforms.tWear, tMat: g.uniforms.tMat });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aU; varying vec4 vU; varying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvU = aU; vWp = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray tMat; uniform sampler2D tWear; varying vec4 vU; varying vec3 vWp;')
      .replace('#include <map_fragment>', /* glsl */ `
vec3 W = texture2D( tWear, vU.xy * vec2( 0.07, 0.10 ) ).rgb, kC; float aa = fwidth( vU.x ) + fwidth( vU.y );
if ( vU.z > 0.5 ) { // corrugated sheets in faded blue and green, a red and white rail along the foot
  float sh = floor( vU.x / 0.9 ), h = fract( sin( sh * 91.7 ) * 43758.5453 ), rib = sin( vU.x * 41.0 ) * smoothstep( 0.12, 0.02, aa ); kC = h < 0.6 ? vec3( 0.085, 0.165, 0.250 ) : h < 0.85 ? vec3( 0.095, 0.200, 0.150 ) : vec3( 0.300, 0.290, 0.270 );
  kC *= 0.82 + 0.22 * rib; kC *= 1.0 - 0.5 * smoothstep( 0.03 + aa, 0.0, abs( fract( vU.x / 0.9 ) - 0.02 ) * 0.9 ); kC = mix( kC, vec3( 0.200, 0.085, 0.040 ), smoothstep( 0.58, 0.78, W.b ) * 0.8 );
  float r = smoothstep( 0.62 - aa, 0.62, vU.y ) * smoothstep( 0.98 + aa, 0.98, vU.y ); kC = mix( kC, mix( vec3( 0.480, 0.055, 0.040 ), vec3( 0.620, 0.600, 0.550 ), mix( step( 0.5, fract( ( vU.x + vU.y ) / 0.9 ) ), 0.5, smoothstep( 0.2, 0.7, aa ) ) ), r );
} else { // plastered boundary wall with a coping, damp at the foot
  kC = texture( tMat, vec3( vU.xy * 0.2, 1.0 ) ).rgb * vec3( 1.25, 1.16, 0.98 ); vec3 b = texture( tMat, vec3( vU.xy * 0.42, 3.0 ) ).rgb; kC = mix( kC, b, smoothstep( 0.60, 0.68, W.b ) ); kC *= mix( 0.55, 1.0, smoothstep( 0.0, 0.7, vU.y + ( W.b - 0.5 ) * 0.8 ) ); kC = mix( kC, vec3( 0.290, 0.265, 0.225 ), smoothstep( 2.10 - aa, 2.10, vU.y ) );
  kC *= 1.0 - 0.4 * smoothstep( 0.16 + aa, 0.12, abs( fract( vU.x / 3.4 ) - 0.5 ) * 3.4 ) * step( vU.y, 2.1 ) * step( aa, 0.3 );
}
diffuseColor.rgb = kC;`);
  };
  wm.customProgramCacheKey = () => 'dhaka-edge';
  const edge = new THREE.Mesh(wall, wm); edge.matrixAutoUpdate = false; edge.frustumCulled = false; edge.renderOrder = 1; edge.name = 'edge'; group.add(edge);
  return {
    group,
    update(cam) { const d = c.q.viewDist + 200; for (const k of chunks) k.m.visible = Math.hypot(k.x - cam.x, k.z - cam.z) < d; edge.visible = Math.max(Math.abs(cam.x) - MAP_HX, Math.abs(cam.z) - MAP_HZ) > -c.q.viewDist; },
    dispose() { for (const k of chunks) k.m.geometry.dispose(); unit.dispose(); wall.dispose(); mat.dispose(); wm.dispose(); },
  };
}
