/** Sea and lake: one camera-following sheet at y = 0, tinted by real depth, with foam that knows where the shore is. */
import * as THREE from 'three';
import { MAP_HALF } from '../../../shared/constants';
import { areaById, CELL, GRID_N } from '../../../shared/map/terrain';
import { SKY_GLSL, BASE_HAZE } from './sky';
import type { EnvCtx } from './shared';

export interface WaterView { update(cam: THREE.Vector3): void; dispose(): void }

export function heightTexture(h: Float32Array): THREE.DataTexture {
  const px = new Uint16Array(GRID_N * GRID_N);
  for (let i = 0; i < px.length; i++) px[i] = THREE.DataUtils.toHalfFloat(h[i]);
  const t = new THREE.DataTexture(px, GRID_N, GRID_N, THREE.RedFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export function createWater(c: EnvCtx, tN: THREE.Texture): WaterView {
  const low = c.q.water === 'flat', high = c.q.name === 'high', tH = heightTexture(c.map.terrain.h), beel = areaById('beel'), S = c.q.viewDist * 1.05;
  const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, fog: true,
    defines: { ...(low ? { KAAL_LOW: '1' } : {}), ...(high ? { KAAL_HIGH: '1' } : {}) },
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), tH: { value: tH }, tN: { value: tN }, tMask: c.mask, uTime: c.time },
    vertexShader: /* glsl */ `varying vec3 vWp;
void main() { vWp = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( vWp, 1.0 ); }`,
    fragmentShader: /* glsl */ `
uniform sampler2D tH, tN, tMask; uniform float uTime, fogNear, fogFar; varying vec3 vWp;
${SKY_GLSL}
void main() {
  vec2 P = vWp.xz; vec3 V = cameraPosition - vWp; float dist = length( V ); V /= dist;
  float h = texture2D( tH, ( ( P + ${MAP_HALF.toFixed(1)} ) / ${CELL.toFixed(1)} + 0.5 ) / ${GRID_N.toFixed(1)} ).r, depth = - h;
  if ( depth < -0.12 ) discard;
  float lake = smoothstep( 66.0, 50.0, distance( P, vec2( ${beel.x.toFixed(1)}, ${beel.z.toFixed(1)} ) ) ), t = uTime;
  vec3 a = texture2D( tN, P * 0.061 + t * vec2( 0.0105, 0.0070 ) ).rgb;
  #ifdef KAAL_LOW
    vec2 n = ( a.rg - 0.5 ) * 0.8; float web = a.b;
  #else
    vec3 b = texture2D( tN, P.yx * 0.153 + t * vec2( - 0.018, 0.0125 ) ).rgb; vec2 n = ( a.rg - 0.5 ) * 0.42 + ( b.rg - 0.5 ) * 0.62; float web = a.b * 0.45 + b.b * 0.65;
    #ifdef KAAL_HIGH
      vec3 e = texture2D( tN, P * 0.31 + t * vec2( 0.031, - 0.024 ) ).rgb; n += ( e.rg - 0.5 ) * 0.42 * smoothstep( 70.0, 10.0, dist );
    #endif
  #endif
  float swell = sin( dot( P, vec2( 0.11, 0.05 ) ) + t * 0.55 + a.b * 2.0 );
  float amp = mix( 1.0, 0.42, lake ) * mix( 1.0, 0.45, smoothstep( 25.0, 220.0, dist ) );
  vec3 N = normalize( vec3( n.x * amp, 1.0, n.y * amp ) );
  float nv = max( dot( N, V ), 0.0 ), F = 0.03 + 0.97 * pow( 1.0 - nv, 5.0 ); F = min( F + 0.10 * lake * ( 1.0 - nv ), 0.80 );
  vec3 R = reflect( - V, N ); R.y = abs( R.y ) + 0.015; R = normalize( R );
  // body colour by depth, display space
  vec3 sea = mix( vec3( 0.555, 0.640, 0.510 ), vec3( 0.235, 0.475, 0.460 ), smoothstep( 0.05, 1.7, depth ) ); sea = mix( sea, vec3( 0.110, 0.325, 0.345 ), smoothstep( 1.2, 6.2, depth ) );
  vec3 pond = mix( vec3( 0.330, 0.410, 0.260 ), vec3( 0.135, 0.275, 0.195 ), smoothstep( 0.05, 0.75, depth ) );
  vec3 body = mix( sea, pond, lake ) * ( 0.93 + 0.07 * swell );
  float toSun = max( dot( normalize( vec3( - V.x, 0.0, - V.z ) ), normalize( vec3( KAAL_SUN.x, 0.0, KAAL_SUN.z ) ) ), 0.0 );
  body += vec3( 0.10, 0.075, 0.02 ) * toSun * toSun + vec3( 0.03, 0.07, 0.05 ) * clamp( n.x * 1.4 + 0.2, 0.0, 1.0 ) * ( 1.0 - lake * 0.6 );
  vec3 col = mix( body, kaalSky( R ), F );
  // sun road
  float sr = max( dot( R, KAAL_SUN ), 0.0 );
  #ifdef KAAL_LOW
    col += vec3( 1.0, 0.80, 0.50 ) * ( pow( sr, 60.0 ) * 0.55 );
  #else
    col += vec3( 1.0, 0.80, 0.50 ) * ( pow( sr, 24.0 ) * 0.16 + pow( sr, 160.0 ) * 0.55 + pow( sr, 900.0 ) * 1.5 );
  #endif
  // foam: a lace edge that breathes with the swash, and lines rolling in over the shallows
  float lap = 0.075 + 0.055 * sin( t * 0.62 + a.b * 5.0 + dot( P, vec2( 0.06, 0.09 ) ) );
  float edge = smoothstep( lap + 0.11, lap - 0.03, depth ) * smoothstep( 0.36, 0.66, web + 0.02 + 0.13 * smoothstep( 0.07, 0.0, depth ) );
  float roll = fract( depth * 0.72 + t * 0.075 + ( a.b - 0.5 ) * 0.30 ), line = smoothstep( 0.80, 0.93, roll ) * smoothstep( 1.0, 0.95, roll );
  float foam = max( edge, line * smoothstep( 1.75, 0.25, depth ) * smoothstep( 0.42, 0.72, web ) * 0.8 * ( 1.0 - lake ) ) * mix( 1.0, 0.3, lake );
  col = mix( col, vec3( 0.985, 0.955, 0.895 ), foam * 0.86 );
  float alpha = max( smoothstep( -0.02, 0.10, depth ) * mix( 0.42, 0.985, smoothstep( 0.05, mix( 2.1, 0.8, lake ), depth ) ), foam );
  alpha = max( alpha, F * smoothstep( 0.0, 0.12, depth ) );
  float f = pow( clamp( ( dist - fogNear ) / ( fogFar - fogNear ), 0.0, 1.0 ), 2.3 );
  col = mix( col, kaalHaze( ${BASE_HAZE}, - V ), f );
  gl_FragColor = vec4( col, max( alpha, f ) );
}`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.scale.set(S, 1, S); mesh.frustumCulled = false; mesh.name = 'water'; mesh.renderOrder = -1; // first of the transparent things, so effects draw over it
  c.scene.add(mesh);
  return {
    update(cam) { mesh.position.x = cam.x; mesh.position.z = cam.z; },
    dispose() { c.scene.remove(mesh); g.dispose(); m.dispose(); tH.dispose(); },
  };
}
