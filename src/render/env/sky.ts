/** Sky dome, drifting clouds, sun, far river bank, ships and birds. Colours are authored in display space, like the haze. */
import * as THREE from 'three';
import { CITY, FOG_COLOR, HAZE_GLSL, SUN_DIR } from '../look';
import { bakeNow, reflections, type Bake } from '../warm';
import type { EnvCtx } from './shared';

const srgb3 = (c: THREE.Color) => { const o = c.getRGB({ r: 0, g: 0, b: 0 } as THREE.RGB, THREE.SRGBColorSpace); return `vec3(${o.r.toFixed(4)},${o.g.toFixed(4)},${o.b.toFixed(4)})`; };
export const BASE_HAZE = srgb3(FOG_COLOR);

/** vec3 kaalSky(dir): clear gradient, no sun and no clouds. The water reflects this. */
export const SKY_GLSL = /* glsl */ `
${HAZE_GLSL}
vec3 kaalSky( vec3 d ) {
  float t = clamp( d.y, 0.0, 1.0 ), s = max( dot( d, KAAL_SUN ), 0.0 );
  vec3 up = ${CITY ? 'mix( vec3( 0.690, 0.755, 0.775 ), vec3( 0.375, 0.520, 0.650 ), smoothstep( 0.06, 0.92, t ) )' : 'mix( vec3( 0.610, 0.735, 0.760 ), vec3( 0.275, 0.440, 0.565 ), smoothstep( 0.04, 0.90, t ) )'};
  up = mix( up, vec3( 0.965, 0.835, 0.640 ), pow( s, 5.0 ) * 0.62 * ( 1.0 - t * 0.6 ) );
  float k = 1.0 - t; k = 1.0 - k * k * k${CITY ? '' : ' * k * k'};
  vec3 c = mix( kaalHaze( ${BASE_HAZE}, d ), up, k );
  return mix( c, ${CITY ? 'vec3( 0.860, 0.810, 0.750 )' : 'vec3( 0.935, 0.800, 0.700 )'}, exp( - pow( ( t - 0.10 ) * 9.0, 2.0 ) ) * 0.30 * step( 0.0, d.y ) ); // peach belt
}
`;

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vec3 v = vec3( ( position.x + projectionMatrix[ 2 ][ 0 ] ) / projectionMatrix[ 0 ][ 0 ], ( position.y + projectionMatrix[ 2 ][ 1 ] ) / projectionMatrix[ 1 ][ 1 ], - 1.0 );
  vDir = v * mat3( viewMatrix );
  gl_Position = vec4( position.xy, 1.0, 1.0 );
}`;
const FRAG = /* glsl */ `
uniform sampler2D tClouds; uniform float uTime; varying vec3 vDir;
${SKY_GLSL}
void main() {
  vec3 d = normalize( vDir ); vec3 c = kaalSky( d );
  float s = max( dot( d, KAAL_SUN ), 0.0 ), veil = 1.0;
  if ( d.y > 0.012 ) {
    vec2 p = d.xz / ( d.y + 0.16 ); float drift = uTime * 0.0011, fade = smoothstep( 0.02, 0.17, d.y );
    vec3 a = texture2D( tClouds, p * 0.125 + vec2( drift, drift * 0.6 ) + 0.13 ).rgb;
    #ifndef KAAL_LOW
      vec3 b = texture2D( tClouds, p.yx * 0.31 + vec2( - drift * 1.7, 0.41 ) ).rgb;
      float cu = a.r - ( 1.0 - b.r ) * 0.16;
      float ci = texture2D( tClouds, p * vec2( 0.05, 0.13 ) + vec2( drift * 0.4, 0.2 ) ).g;
    #else
      float cu = a.r; float ci = a.g * 0.6;
    #endif
    float dens = smoothstep( ${CITY ? '0.22, 0.95' : '0.06, 0.62'}, cu ) * fade${CITY ? ' * 0.55' : ''};
    vec3 lit = mix( vec3( 1.0, 0.945, 0.855 ), vec3( 1.0, 0.875, 0.660 ), pow( s, 3.0 ) ), sh = mix( vec3( 0.640, 0.680, 0.725 ), vec3( 0.800, 0.690, 0.600 ), s * s );
    vec3 cc = mix( sh, lit, clamp( a.b * 1.1 + ( 1.0 - dens ) * 0.22 + pow( s, 12.0 ) * 0.5, 0.0, 1.0 ) );
    c = mix( c, mix( lit, c, 0.25 ), ci * fade * 0.42 );
    c = mix( c, cc, dens * 0.88 ); veil = 1.0 - dens * 0.8;
  }
  ${CITY ? `
  // the city goes on: ranks of flat roofs and a few towers, almost lost in the dust
  if ( d.y < 0.20 && d.y > - 0.015 ) {
    float az = atan( d.z, d.x ) / 6.2831853, e = fwidth( d.y ) + 0.0006;
    for ( int i = 0; i < 2; i ++ ) {
      float fi = float( i ), n = 150.0 + fi * 117.0, u = az * n + fi * 0.37, id = mod( floor( u ), n ), f = fract( u ), h1 = fract( sin( id * 12.9898 + fi * 4.1 ) * 43758.5453 ), h2 = fract( h1 * 57.31 );
      float wd = 0.62 + 0.38 * h2, top = ( 0.030 + 0.040 * h1 * h1 + 0.075 * step( 0.93, h2 ) * h1 ) * ( 1.0 - fi * 0.32 ), low = 0.024 - 0.006 * fi;
      float roof = f < wd ? top : low; roof += step( abs( f - wd * 0.6 ), 0.09 ) * 0.006 * step( 0.4, h1 );
      c = mix( c, mix( c, vec3( 0.560, 0.560, 0.555 ), ( 0.22 + 0.12 * fi ) * ( 1.0 - 0.55 * smoothstep( 12.0, 60.0, cameraPosition.y ) ) ), smoothstep( roof + e, roof - e, d.y ) * smoothstep( 0.0, 0.075, d.y ) );
    }
  }` : `  // far bank of the river mouth: two ranks of trees in the haze, open sea to the south-west
  float az = atan( d.z, d.x ), land = smoothstep( - 0.35, 0.25, dot( normalize( d.xz ), vec2( 0.42, - 0.91 ) ) );
  if ( land > 0.0 && d.y < 0.05 ) {
    float n1 = texture2D( tClouds, vec2( az * 1.9, 0.31 ) ).r, n2 = texture2D( tClouds, vec2( az * 7.0, 0.77 ) ).b;
    float h1 = land * ( 0.0075 + 0.0085 * n1 + 0.0035 * n2 ), h2 = land * ( 0.0035 + 0.0050 * texture2D( tClouds, vec2( az * 3.1 + 0.4, 0.62 ) ).r + 0.0028 * n2 );
    float e = fwidth( d.y ) + 0.0004, g = smoothstep( -0.035, -0.001, d.y ) * smoothstep( 0.0, 0.5, land );
    c = mix( c, mix( c, vec3( 0.500, 0.600, 0.610 ), 0.55 ), smoothstep( h1 + e, h1 - e, d.y ) * g );
    c = mix( c, mix( c, vec3( 0.345, 0.450, 0.435 ), 0.55 ), smoothstep( h2 + e, h2 - e, d.y ) * g );
  }`}
  c += vec3( 1.0, 0.80, 0.50 ) * ( pow( s, 420.0 ) * 0.55 + pow( s, 48.0 ) * 0.16 ) * ( 0.35 + 0.65 * veil );
  c = mix( c, vec3( 1.0, 0.975, 0.90 ), smoothstep( 0.99952, 0.99978, s ) * veil );
  #ifdef KAAL_ENV
    c = pow( c, vec3( 2.2 ) ) * 1.5 + vec3( 1.0, 0.74, 0.44 ) * pow( s, 90.0 ) * 14.0;
  #endif
  gl_FragColor = vec4( c, 1.0 );
}`;

/** The sky as a light: what everything reflects. early() gets a stand-in of the same kind at once, and the finished one. */
export function* skyLight(renderer: THREE.WebGLRenderer, clouds: THREE.Texture, time: { value: number }, early?: (t: THREE.Texture) => void): Bake<THREE.WebGLRenderTarget> {
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const em = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { tClouds: { value: clouds }, uTime: time }, defines: { KAAL_ENV: '1', KAAL_LOW: '1' }, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const s = new THREE.Scene(), m = new THREE.Mesh(tri, em); m.frustumCulled = false; s.add(m); const env = yield* reflections(renderer, s, 0.02, 0.1, 10, early); em.dispose(); tri.dispose(); return env;
}
export interface SkyView { group: THREE.Group; envMap(): THREE.Texture; update(cam: THREE.Vector3): void; dispose(): void }

export function createSky(c: EnvCtx, clouds: THREE.Texture): SkyView {
  const group = new THREE.Group(); group.name = 'sky';
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mk = (defs: Record<string, string>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { tClouds: { value: clouds }, uTime: c.time }, defines: defs, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const mat = mk(c.q.name === 'low' ? { KAAL_LOW: '1' } : {}), dome = new THREE.Mesh(tri, mat);
  dome.frustumCulled = false; dome.renderOrder = 10; group.add(dome); // after opaque things: only visible sky pixels are shaded

  const parts: { dispose(): void }[] = [];
  if (!CITY) { // ---- ships: hulls, deck houses and masts merged, standing on the horizon
  const P: number[] = [], S: number[] = [];
  const box = (az: number, off: number, x: number, y: number, w: number, h: number, tone: number) => { for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { P.push(x + a * w, y + b * h, 0); S.push(az, off, tone); } };
  const poly = (az: number, off: number, pts: number[][], tone: number) => { for (let i = 1; i < pts.length - 1; i++) for (const k of [0, i, i + 1]) { P.push(pts[k][0], pts[k][1], 0); S.push(az, off, tone); } };
  for (const [az, sc, dir] of [[2.02, 1, 1], [1.12, 0.62, -1], [3.62, 0.78, 1], [2.62, 0.4, -1]] as const) {
    const X = (v: number) => v * sc * dir, B = (x: number, y: number, w: number, h: number, t: number) => box(az, 0, dir > 0 ? X(x) : X(x + w), y * sc, w * sc, h * sc, t);
    poly(az, 0, [[X(-23), 0], [X(22), 0], [X(26.5), 5.2 * sc], [X(-24.5), 4.6 * sc]], 0);
    B(-21.5, 4.6, 6.5, 6.8, 1); B(-20.5, 11.4, 4.4, 1.9, 0.6); B(-18.8, 13, 1.7, 3.6, 0.2); B(-9, 4.7, 9, 1.7, 0.45); B(2, 4.8, 9, 1.7, 0.45); B(-3.4, 4.7, 0.5, 8.6, 0.2); B(9.4, 4.8, 0.5, 8.2, 0.2); B(20.4, 5, 0.5, 4.4, 0.2);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('aShip', new THREE.Float32BufferAttribute(S, 3));
  const sm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthWrite: false, toneMapped: false, uniforms: { uTime: c.time }, vertexShader: /* glsl */ `attribute vec3 aShip; uniform float uTime; varying float vT; varying vec3 vD;
void main(){ float a = aShip.x + uTime * 0.00035 * ( aShip.x > 2.3 ? 1.0 : -1.0 ); vec3 f = vec3( cos( a ), 0.0, sin( a ) ), r = vec3( - f.z, 0.0, f.x );
vD = f * 620.0 + r * position.x + vec3( 0.0, position.y - 2.4, 0.0 ); vT = aShip.z; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * vD, 1.0 ); p.z = p.w; gl_Position = p; }`,
  fragmentShader: /* glsl */ `varying float vT; varying vec3 vD; ${HAZE_GLSL}
void main(){ vec3 h = kaalHaze( ${BASE_HAZE}, normalize( vD ) ); gl_FragColor = vec4( mix( h, mix( vec3( 0.36, 0.31, 0.31 ), vec3( 0.86, 0.80, 0.72 ), vT ), 0.42 ), 1.0 ); }` });
  const ships = new THREE.Mesh(sg, sm); ships.frustumCulled = false; ships.renderOrder = 11; group.add(ships); parts.push(sg, sm);
  }

  // ---- birds going home
  const n = 13, bp: number[] = [], bi: number[] = [];
  for (let i = 0; i < n; i++) for (const [x, z] of [[0, -0.32], [-1, 0.12], [0, 0.2], [0, -0.32], [0, 0.2], [1, 0.12]]) { bp.push(x, 0, z); bi.push(i, i < 8 ? 0 : 1); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('aB', new THREE.Float32BufferAttribute(bi, 2));
  const bm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false, uniforms: { uTime: c.time }, vertexShader: /* glsl */ `attribute vec2 aB; uniform float uTime; varying vec3 vD;
void main(){ float i = aB.x, k = mod( i, 8.0 ), a = uTime * ( 0.035 + aB.y * 0.02 ) + aB.y * 2.4; float side = mod( k, 2.0 ) * 2.0 - 1.0, row = ceil( k * 0.5 );
float R = 105.0 - aB.y * 45.0; vec3 c = vec3( cos( a ) * R, 46.0 + aB.y * 14.0 + sin( a * 3.0 ) * 4.0, sin( a ) * R - 20.0 ), f = vec3( - sin( a ), 0.0, cos( a ) ), r = vec3( cos( a ), 0.0, sin( a ) );
c += - f * row * 2.6 + r * side * row * 2.1 + vec3( 0.0, sin( i * 7.3 ) * 0.7, 0.0 );
float fl = sin( uTime * ( 7.0 + mod( i, 3.0 ) ) + i * 2.0 ) * smoothstep( -0.6, 0.4, sin( uTime * 0.7 + i ) ) * 0.55 + 0.12;
vec3 p = c + r * position.x * 0.85 * cos( fl ) + vec3( 0.0, abs( position.x ) * sin( fl ) * 0.85, 0.0 ) - f * position.z;
vD = p - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }`,
  fragmentShader: /* glsl */ `varying vec3 vD; ${HAZE_GLSL}
void main(){ float d = length( vD ); gl_FragColor = vec4( mix( vec3( 0.16, 0.17, 0.19 ), kaalHaze( ${BASE_HAZE}, vD / d ), clamp( d / 420.0, 0.0, 0.8 ) ), 1.0 ); }` });
  const birds = new THREE.Mesh(bg, bm); birds.frustumCulled = false; birds.name = 'birds'; group.add(birds);
  c.scene.add(group);

  let env: THREE.WebGLRenderTarget | null = null;
  return {
    group,
    envMap() {
      env?.dispose();
      env = bakeNow(skyLight(c.renderer, clouds, c.time));
      return env.texture;
    },
    update() { /* everything moves in the shaders */ },
    dispose() { c.scene.remove(group); tri.dispose(); mat.dispose(); for (const p of parts) p.dispose(); bg.dispose(); bm.dispose(); env?.dispose(); },
  };
}
export const SUN = SUN_DIR;
