/**
 * The ground: two flat sheets, land at 1.35 m and carriageway at 1.2 m. The land sheet is cut open along the kerb line of the distance
 * field, and the carriageway sheet paints the sloping kerb face into the opening by following the view ray, so kerbs are exact at any
 * distance and cost no triangles. Medians, tree pits and road paint are small merged meshes on top.
 */
import * as THREE from 'three';
import { MEDIAN } from '../../../shared/map/dhaka/trees';
import { KERB, STREET_Y } from '../../../shared/map/dhaka/frame';
import type { City } from '../../../shared/map/dhaka/city';
import { SUN_DIR } from '../look';
import { maskUv, sunLoop, type EnvCtx } from '../env/shared';
import { GRID_GLSL, HALF, type Grids } from './env-grids';
import { markGeometry } from './env-marks';

const LAND = STREET_Y + KERB, EXT = 420;
type Part = 'land' | 'road' | 'marks' | 'median';

export const HEAD = (c: EnvCtx) => /* glsl */ `
precision highp sampler2DArray;
${c.q.name === 'low' ? '' : '#define KAAL_FINE'}
${c.q.name === 'high' ? '#define KAAL_HIGH' : ''}
uniform sampler2DArray tMat; uniform sampler2D tWear, tMask; uniform vec4 uSunBox; uniform float uTime;
varying vec3 vWp;
const vec3 kSun = vec3( ${SUN_DIR.toArray().map((v) => v.toFixed(5)).join()} );
${GRID_GLSL}
// derivatives are taken once, outside every branch
vec2 gDx, gDy;
vec4 mat( float layer, vec2 p, float k ) { return textureGrad( tMat, vec3( p * k, layer ), gDx * k, gDy * k ); }
vec4 matR( float layer, vec2 p, vec2 t, float k ) { vec2 q = vec2( dot( p, t ), dot( p, vec2( - t.y, t.x ) ) ); return textureGrad( tMat, vec3( q * k, layer ), vec2( dot( gDx, t ), dot( gDx, vec2( - t.y, t.x ) ) ) * k, vec2( dot( gDy, t ), dot( gDy, vec2( - t.y, t.x ) ) ) * k ); }
float kWid( vec2 t ) { return ( abs( dot( gDx, t ) ) + abs( dot( gDy, t ) ) ) / 0.75; }
float kLum( vec3 c ) { return dot( c, vec3( 0.3, 0.55, 0.15 ) ); }
/** Kerb paint: blocks of three quarters of a metre, yellow and black along the avenues, red and white round the business quarter. */
vec3 kerbPaint( float along, float w, float district, float n ) {
  float s = along / 0.75, i = floor( s ), f = s - i, e = mix( mod( i, 2.0 ), 0.5, smoothstep( 0.25, 0.9, w ) );
  vec3 a = district > 0.45 ? vec3( 0.600, 0.390, 0.050 ) : vec3( 0.330, 0.060, 0.040 ), b = district > 0.45 ? vec3( 0.035, 0.034, 0.034 ) : vec3( 0.560, 0.530, 0.470 );
  vec3 stone = vec3( 0.300, 0.275, 0.235 ) * ( 0.75 + 0.5 * n );
  vec3 c = mix( a, b, e ); c = mix( c, stone, smoothstep( 0.44, 0.80, n + fract( i * 0.618 ) * 0.22 ) * 0.85 );
  return c * mix( 1.0, 0.45, smoothstep( 0.035, 0.012, min( f, 1.0 - f ) ) * step( w, 0.25 ) );
}
`;

const LAND_FRAG = /* glsl */ `
vec2 P = vWp.xz; gDx = dFdx( P ); gDy = dFdy( P );
vec4 A = sdf( P ); if ( A.x < 0.12 || ( A.z < 0.4 && A.x >= 0.5 ) ) discard;
float kDst = distance( vWp, cameraPosition );
vec2 B = sdf2( P ); vec4 D = kDist( P ); vec3 kMask = vec3( texture2D( tMask, ${maskUv('P', HALF)} ).rg, 1.0 );
vec3 W = textureGrad( tWear, P * 0.0417, gDx * 0.0417, gDy * 0.0417 ).rgb;
float n = W.b, m = textureLod( tWear, P.yx * 0.0131 + 0.3, 2.0 ).b, far = smoothstep( 25.0, 130.0, kDst );
float road = A.x, foot = A.y, walk = B.x, green = A.w, island = step( 0.5, B.y );
vec3 kC; float kDust = 0.0, kFlat = 0.0;
float edge = ( n - 0.5 ) * 0.9;
if ( foot < 0.0 && island < 0.5 ) {
  // ---- raised footpath: kerb stone, paving, a line of yellow guiding tiles, edging against the plots
  vec2 T = kDir( P );
  #ifdef KAAL_FINE
    float wide = 0.34;
  #else
    float wide = 0.30;
  #endif
  if ( road < wide ) kC = kerbPaint( dot( P, T ), kWid( T ), D.r, n );
  else {
    bool uni = D.r > 0.5;
    vec4 t = uni ? matR( 3.0, P, T, 0.3125 ) : matR( 2.0, P, T, 0.2083 );
    kC = t.rgb;
    float bare = smoothstep( 0.60, 0.70, n + ( 0.5 - t.a ) * 0.22 ); // slabs lost over a stretch: sand and rubble
    kC = mix( kC, mat( 5.0, P, 0.27 ).rgb * 1.05, bare );
    float gl = abs( road - 1.36 );
    if ( gl < 0.15 && m > 0.40 && bare < 0.5 ) { vec2 q = vec2( dot( P, T ), road ) * vec2( 6.6, 6.6 ); float bump = smoothstep( 0.36, 0.2, abs( fract( q.y + 0.18 ) - 0.5 ) ) * ( 1.0 - far ); kC = mix( vec3( 0.500, 0.330, 0.070 ), vec3( 0.640, 0.450, 0.120 ), bump ) * ( 0.62 + 0.5 * n ); }
    kC = mix( kC, vec3( 0.290, 0.262, 0.215 ), smoothstep( -0.16, -0.12, foot ) * 0.8 );
    kDust = 0.30 + 0.35 * smoothstep( 0.5, 0.75, m );
  }
} else if ( walk < 0.0 ) {
  // ---- park walks: brick with a soldier edge; paved squares in concrete
  vec4 t = D.r > 0.4 ? mat( 4.0, P, 0.25 ) : mat( 1.0, P, 0.1667 );
  float bare = smoothstep( 0.62, 0.72, n + ( 0.5 - t.a ) * 0.3 );
  kC = mix( t.rgb, mat( 5.0, P, 0.27 ).rgb, bare );
  kC = mix( kC, vec3( 0.215, 0.090, 0.058 ) * ( 0.7 + 0.6 * n ), smoothstep( -0.24, -0.20, walk ) * step( 0.4, D.r ) );
  kDust = 0.35;
} else {
  // ---- lawns and yards
  float lawn = smoothstep( 0.35, - 0.35, green + edge ) * ( 1.0 - island ) + island;
  float near = min( road, walk ); // people cut corners: earth along every edge
  vec4 G = mat( 6.0, P, 0.2778 ), E = mat( 5.0, P, 0.25 );
  float dry = clamp( D.b + ( m - 0.5 ) * 0.7, 0.0, 1.0 );
  float trod = island > 0.5 ? 0.0 : clamp( smoothstep( 1.9, 0.1, near + edge * 1.6 ) * 0.9 + smoothstep( 0.52, 0.80, m * 0.55 + dry * 0.55 ) * 0.95, 0.0, 1.0 );
  vec3 grass = G.rgb * mix( vec3( 0.88, 0.95, 0.98 ), vec3( 1.40, 1.12, 0.92 ), dry ) * ( 0.80 + 0.45 * n );
  grass = mix( grass, vec3( 0.150, 0.150, 0.043 ) * mix( vec3( 0.88, 0.95, 1.0 ), vec3( 1.38, 1.12, 0.92 ), dry ) * ( 0.75 + 0.5 * n ), far * 0.6 );
  vec3 earth = mix( mix( E.rgb, vec3( dot( E.rgb, vec3( 0.36, 0.52, 0.12 ) ) ) * vec3( 1.13, 0.98, 0.79 ), 0.55 ), vec3( 0.300, 0.240, 0.168 ), far * 0.5 ) * mix( vec3( 1.0 ), vec3( 1.08, 1.02, 0.92 ), m ) * ( 0.86 + 0.28 * n );
  float wG = lawn * ( 1.0 - trod ); wG = smoothstep( 0.32, 0.68, wG + ( G.a - E.a ) * 0.40 * ( 1.0 - abs( 2.0 * wG - 1.0 ) ) );
  kC = mix( earth, grass, wG );
  float slab = ( 1.0 - lawn ) * smoothstep( 0.46, 0.54, D.g + ( n - 0.5 ) * 0.34 );
  if ( slab > 0.01 ) { vec4 t = mat( 1.0, P, 0.1667 ); float w = smoothstep( 0.35, 0.65, slab + ( t.a - E.a ) * 0.3 ); kC = mix( kC, mix( t.rgb, vec3( 0.340, 0.315, 0.270 ), far * 0.4 ) * ( 0.80 + 0.30 * m ), w ); kDust = 0.45 * w; }
  // weeds and litter of dry leaves where nobody walks
  #ifdef KAAL_FINE
    float weed = ( 1.0 - lawn ) * smoothstep( 0.60, 0.74, m + ( G.a - 0.5 ) * 0.3 ) * smoothstep( 0.4, 1.6, near ) * D.r; kC = mix( kC, grass * 0.95, weed * 0.8 );
  #endif
  if ( road < 0.30 && foot < 0.5 ) { vec2 T = kDir( P ); kC = kerbPaint( dot( P, T ), kWid( T ), D.r, n ); }
  else if ( road < 0.26 ) kC = vec3( 0.300, 0.275, 0.235 ) * ( 0.7 + 0.5 * n ); // plain edge stone of lanes and drives
}
kC = mix( kC, vec3( 0.400, 0.322, 0.225 ) * ( 0.45 + kLum( kC ) * 1.6 ), kDust * ( 0.45 + 0.4 * D.a ) );
kC *= 0.90 + 0.2 * m;
diffuseColor.rgb = kC;
float vSunEdge = smoothstep( 0.80, 1.0, length( vWp - uSunBox.xyz ) / uSunBox.w );
vec3 kN = vec3( 0.0, 1.0, 0.0 );`;

const ROAD_FRAG = /* glsl */ `
vec2 P = vWp.xz; gDx = dFdx( P ); gDy = dFdy( P );
vec3 V = cameraPosition - vWp; float kDst = length( V ); V /= kDst;
vec4 A = sdf( P ); float a = A.x, face = 0.0, hgt = 0.0; vec2 T = kDir( P ); if ( A.z < 0.4 && a >= 0.5 ) discard; // open water
vec3 kN = vec3( 0.0, 1.0, 0.0 );
if ( a > 0.0 ) { // through the opening in the land sheet: climb the view ray to the sloping kerb face
  vec2 st = V.xz * min( ${KERB.toFixed(3)} / max( V.y, 0.004 ), 4.0 ); float b = sdf( P + st ).x, t = clamp( a / max( a - b + 0.12, 1e-3 ), 0.0, 1.0 );
  #ifdef KAAL_FINE
    { float c = sdf( P + st * t ).x - 0.12 * t; if ( c > 0.0 ) t += ( 1.0 - t ) * clamp( c / max( c - b + 0.12, 1e-3 ), 0.0, 1.0 ); else t *= clamp( a / max( a - c, 1e-3 ), 0.0, 1.0 ); }
  #endif
  P += st * t; hgt = t; face = 1.0;
  vec2 nn = vec2( - T.y, T.x ); nn *= sign( dot( nn, V.xz ) + 1e-4 ); kN = normalize( vec3( nn.x * 0.78, 0.62, nn.y * 0.78 ) );
}
vec4 D = kDist( P ); vec3 kMask = vec3( texture2D( tMask, ${maskUv('P', HALF)} ).rg, 1.0 );
vec2 Q = vec2( dot( P, T ), dot( P, vec2( - T.y, T.x ) ) ), qx = vec2( dot( gDx, T ), dot( gDx, vec2( - T.y, T.x ) ) ), qy = vec2( dot( gDy, T ), dot( gDy, vec2( - T.y, T.x ) ) );
vec3 W = textureGrad( tWear, Q * 0.0417, qx * 0.0417, qy * 0.0417 ).rgb;
float n = W.b, m = textureLod( tWear, P.yx * 0.0131 + 0.3, 2.0 ).b, far = smoothstep( 20.0, 120.0, kDst );
float mainR = smoothstep( -1.95, -2.05, A.y ); vec3 kC; float kGloss = 0.0;
if ( face > 0.5 ) {
  kC = A.y < 0.6 ? kerbPaint( dot( P, T ), kWid( T ), D.r, n ) : vec3( 0.270, 0.245, 0.205 ) * ( 0.7 + 0.5 * n );
  kC *= mix( 0.42, 1.0, smoothstep( 0.0, 0.42, hgt ) ); // dirt line at the foot
} else {
  // ---- worn tarmac: bleached by dust, polished in the wheel tracks, patched and cut open again
  vec3 t = mat( 0.0, P, 0.25 ).rgb, c2 = t * vec3( 1.26, 1.17, 1.03 );
  c2 = mix( c2, vec3( 0.168, 0.162, 0.152 ), far * 0.5 );
  c2 *= 0.78 + 0.44 * m;
  float tint = W.r - 0.5; c2 *= 1.0 + ( tint > 0.1 ? tint * 0.6 : tint < - 0.1 ? tint * 0.95 : 0.0 ); // old light patches, new black ones
  #ifdef KAAL_FINE
    c2 = mix( c2, vec3( 0.030, 0.029, 0.030 ), W.g * 0.62 ); // bitumen in the cracks
  #endif
  float lat = - a, tr = abs( fract( lat / 1.62 + 0.06 ) - 0.5 );
  c2 *= 1.0 - 0.13 * smoothstep( 0.16, 0.36, tr ) * smoothstep( 0.7, 1.6, lat ) * mainR; // rubber and oil
  c2 *= 1.0 - 0.35 * smoothstep( 0.66, 0.80, n ) * smoothstep( 0.45, 0.7, m ); // spills
  // lanes: concrete slabs, brick or broken tarmac under dust
  if ( mainR < 0.99 ) {
    vec4 s = matR( 1.0, P, T, 0.1667 ); vec3 lane = s.rgb * vec3( 0.98, 0.95, 0.88 ) * ( 0.72 + 0.4 * m );
    float br = smoothstep( 0.52, 0.60, m + ( D.r - 0.5 ) * 0.25 ); lane = mix( lane, c2 * vec3( 1.12, 1.05, 0.94 ), br );
    kC = mix( lane, c2, mainR );
  } else kC = c2;
  // dust and leaves blown into the gutter
  float gut = smoothstep( - 1.05, - 0.05, a + ( n - 0.5 ) * 0.8 ), dust = clamp( gut * 0.75 + ( 1.0 - mainR ) * 0.25 + smoothstep( 0.55, 0.8, m ) * 0.16, 0.0, 0.85 );
  kC = mix( kC, vec3( 0.335, 0.272, 0.192 ) * ( 0.55 + kLum( kC ) * 2.6 ), dust );
  #ifdef KAAL_FINE
    if ( gut > 0.05 && D.r > 0.4 && kDst < 45.0 ) { vec2 lp = P * 9.0, li = floor( lp ), lf = fract( lp ) - 0.5; float h = fract( sin( dot( li, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); vec2 o = vec2( h - 0.5, fract( h * 57.0 ) - 0.5 ) * 0.5; float an = h * 40.0; lf = mat2( cos( an ), sin( an ), - sin( an ), cos( an ) ) * ( lf - o ); kC = mix( kC, mix( vec3( 0.21, 0.115, 0.045 ), vec3( 0.34, 0.24, 0.085 ), fract( h * 91.0 ) ), step( length( lf * vec2( 1.0, 2.3 ) ), 0.27 ) * step( h, gut * gut * 0.22 ) * smoothstep( 45.0, 25.0, kDst ) ); }
  #endif
  kC *= mix( 0.62, 1.0, smoothstep( 0.0, - 0.10, a ) ); // joint against the kerb
  kGloss = ( 1.0 - dust ) * ( 0.55 + 0.45 * mainR ) * ( 0.6 + 0.8 * t.g );
}
diffuseColor.rgb = kC;
float vSunEdge = smoothstep( 0.80, 1.0, length( vWp - uSunBox.xyz ) / uSunBox.w );`;

/** Paint on the road and earth round the street trees. vMk: metres along, metres across, kind, seed. */
const MARK_FRAG = /* glsl */ `
vec2 P = vWp.xz; gDx = dFdx( P ); gDy = dFdy( P );
vec3 kMask = vec3( texture2D( tMask, ${maskUv('P', HALF)} ).rg, 1.0 ); float vSunEdge = smoothstep( 0.80, 1.0, length( vWp - uSunBox.xyz ) / uSunBox.w );
vec3 W = texture2D( tWear, P * 0.173 ).rgb; float n = W.b, m = textureLod( tWear, P.yx * 0.0131 + 0.3, 2.0 ).b, kA = 0.0; vec3 kC = vec3( 0.60, 0.575, 0.51 ), kN = vec3( 0.0, 1.0, 0.0 );
vec2 fw = fwidth( vMk.xy ) + 1e-4;
if ( vMk.z < 0.5 ) kA = 1.0; // dash, stop line
else if ( vMk.z < 1.5 ) { float s = vMk.x * 1.0, f = abs( fract( s ) - 0.5 ), w = fwidth( s ); kA = mix( smoothstep( 0.25 + w * 0.5, 0.25 - w * 0.5, f ), 0.5, smoothstep( 0.4, 1.0, w ) ); } // zebra
else if ( vMk.z < 2.5 ) { // manhole
  float r = length( vMk.xy ); kC = vec3( 0.085, 0.080, 0.076 ) * ( 0.7 + 0.6 * step( 0.5, fract( vMk.x * 5.0 ) ) * step( 0.5, fract( vMk.y * 5.0 ) ) ); kC = mix( kC, vec3( 0.24, 0.225, 0.20 ), smoothstep( 0.74, 0.80, r ) ); kA = smoothstep( 1.0, 0.94, r );
} else { // tree pit: brick frame, bare soil, fallen leaves
  float e = max( abs( vMk.x ), abs( vMk.y ) ); vec4 s = texture( tMat, vec3( P * 0.3, 5.0 ) ); kC = s.rgb * 0.72; kC = mix( kC, vec3( 0.200, 0.085, 0.055 ) * ( 0.6 + 0.8 * n ), step( 0.80, e ) ); kA = 1.0;
}
if ( vMk.z < 1.5 ) { kA *= smoothstep( 0.78, 0.46, n * 0.75 + m * 0.30 ) * ( 0.62 + 0.38 * smoothstep( 0.60, 0.35, W.g + n * 0.5 ) ); kC *= 0.80 + 0.25 * m; }
diffuseColor = vec4( kC, kA );`;

const MEDIAN_FRAG = /* glsl */ `
vec2 P = vWp.xz; gDx = dFdx( P ); gDy = dFdy( P ); vec4 D = kDist( P );
vec3 kMask = vec3( texture2D( tMask, ${maskUv('P', HALF)} ).rg, 1.0 ); float vSunEdge = smoothstep( 0.80, 1.0, length( vWp - uSunBox.xyz ) / uSunBox.w );
float kw = fwidth( vMk.x ) / 0.75; vec3 W = texture2D( tWear, P * 0.11 + vMk.y * 0.3 ).rgb, kN = normalize( vNw ), kC;
if ( kN.y > 0.5 ) { kC = texture( tMat, vec3( P * 0.4, 5.0 ) ).rgb * 0.7; kC = mix( kC, kerbPaint( vMk.x, kw, D.r, W.b ), step( 0.60, abs( vMk.y ) ) ); }
else { kC = kerbPaint( vMk.x, kw, D.r, W.b ) * mix( 0.5, 1.0, smoothstep( 0.0, 0.10, vMk.y ) ); }
diffuseColor.rgb = kC;`;

function material(c: EnvCtx, g: Grids, part: Part): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial(), mesh = part === 'marks' || part === 'median';
  if (part === 'marks') { m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -4; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, g.uniforms, { tMask: c.mask, uSunBox: c.sunBox, uTime: c.time });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;${mesh ? ' attribute vec4 aMk; varying vec4 vMk; varying vec3 vNw;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvWp = position;${mesh ? ' vMk = aMk; vNw = normal;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD(c)}${mesh ? 'varying vec4 vMk; varying vec3 vNw;' : ''}`)
      .replace('#include <map_fragment>', part === 'land' ? LAND_FRAG : part === 'road' ? ROAD_FRAG : part === 'marks' ? MARK_FRAG : MEDIAN_FRAG)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( ( viewMatrix * vec4( kN, 0.0 ) ).xyz ); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_begin>', sunLoop('kMask.r')).replace('#include <lights_fragment_maps>', '')
      .replace('#include <aomap_fragment>', `
float kAO = kMask.g; reflectedLight.indirectDiffuse *= kAO * 1.22; reflectedLight.directDiffuse *= mix( 1.0, kAO, 0.35 );
${part === 'road' ? `{ // the low sun skates along polished tarmac
  vec3 H = normalize( V + kSun ); float gl = pow( max( dot( H, kN ), 0.0 ), 26.0 ) * 0.30 * kGloss + pow( 1.0 - max( V.y, 0.0 ), 6.0 ) * 0.035 * ( 1.0 - face );
  reflectedLight.directDiffuse += vec3( 1.0, 0.82, 0.60 ) * gl * ( 0.22 + 0.78 * kMask.r );
}` : ''}`);
  };
  m.customProgramCacheKey = () => `dhaka-${part}-${c.q.name}`;
  return m;
}

/** Kerbed strips between opposite carriageways. */
function medianGeometry(city: City): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], M: number[] = [], I: number[] = [], h = MEDIAN.h, w = MEDIAN.w;
  for (const v of city.veg) {
    if (v.k !== 'median') continue;
    const c = Math.cos(v.rot), s = Math.sin(v.rot), L = v.s, at = (x: number, y: number, z: number) => P.push(v.x + x * c + z * s, v.y + y, v.z - x * s + z * c), nn = (x: number, y: number, z: number) => N.push(x * c + z * s, y, -x * s + z * c), off = (v.x * 0.7 + v.z) % 1.5;
    const quad = (a: number[][], n: number[], uv: number[][]) => { const b = P.length / 3; a.forEach((q, i) => { at(q[0], q[1], q[2]); nn(n[0], n[1], n[2]); M.push(uv[i][0] + off, uv[i][1], 0, 0); }); I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    for (const e of [1, -1]) quad([[-L * e, -0.02, w * e], [L * e, -0.02, w * e], [L * e, h, w * e], [-L * e, h, w * e]], [0, 0, e], [[-L * e, 0], [L * e, 0], [L * e, h], [-L * e, h]]);
    for (const e of [1, -1]) quad([[L * e, -0.02, w * e], [L * e, -0.02, -w * e], [L * e, h, -w * e], [L * e, h, w * e]], [e, 0, 0], [[-w, 0], [w, 0], [w, h], [-w, h]]);
    quad([[-L, h, w], [L, h, w], [L, h, -w], [-L, h, -w]], [0, 1, 0], [[-L, 1], [L, 1], [L, -1], [-L, -1]]);
  }
  return geometry(P, N, M, I);
}
export function geometry(P: number[], N: number[], M: number[], I: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aMk', new THREE.Float32BufferAttribute(M, 4)); g.setIndex(I);
  return g;
}

export interface GroundView { group: THREE.Group; dispose(): void }
export function createGround(c: EnvCtx, g: Grids, city: City): GroundView {
  const group = new THREE.Group(); group.name = 'ground';
  const sheet = (y: number) => { const X = HALF.x + EXT, Z = HALF.z + EXT, q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-X, y, -Z, -X, y, Z, X, y, Z, X, y, -Z], 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); return q; };
  const add = (geo: THREE.BufferGeometry, part: Part, order: number) => { const m = new THREE.Mesh(geo, material(c, g, part)); m.receiveShadow = true; m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = order; m.name = part; group.add(m); return m; };
  add(sheet(LAND), 'land', 3); add(sheet(STREET_Y), 'road', 4); add(medianGeometry(city), 'median', 2); add(markGeometry(city), 'marks', -5);
  return { group, dispose() { group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); } };
}
