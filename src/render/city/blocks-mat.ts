/** Shaders of the closed buildings: facades laid out by bay and floor, and the instanced parts that stick out of them. */
import * as THREE from 'three';
import type { Quality } from '../../quality';
import { SUN_DIR } from '../look';
import { HM, LAND_Y, surf } from './blocks-plan';
import { MAT, gnd } from './blocks-tiles';

export type Uni = Record<string, { value: unknown }>;
const f = (n: number) => (Number.isInteger(n) ? n + '.0' : String(+n.toFixed(5)));
const SUN = `vec3( ${f(SUN_DIR.x)}, ${f(SUN_DIR.y)}, ${f(SUN_DIR.z)} )`;
/** Metres covered by one repeat of each surface layer. */
const REPEAT: Record<(typeof MAT)[number], number> = { grime: 11, roof: 5.5, mosaic: 2.4, facing: 2.4, plaster: 4.5, concrete: 4, brick: 2, tin: 2.4 };
export const SURF_M = MAT.map((m) => REPEAT[m]);

/** Sun hidden by far buildings, for everything beyond the shadow map; sky seen from the spot. */
const LIGHT_PARS = /* glsl */ `
  uniform sampler2D uSunH; uniform float uShadowR;
  float kSunAt( vec3 wp, vec3 nw, float d ) {
    float h = texture2D( uSunH, ( wp.xz + nw.xz * 0.9 + vec2( ${f((HM.w - 1) / 2 + 0.5)}, ${f((HM.h - 1) / 2 + 0.5)} ) ) / vec2( ${f(HM.w)}, ${f(HM.h)} ) ).r * 127.5, y = wp.y - ${f(LAND_Y)} - h;
    float lit = smoothstep( -0.5, 0.9, y );
    #ifdef USE_SHADOWMAP
      return mix( smoothstep( -5.0, -2.0, y ), lit, smoothstep( uShadowR * 0.62, uShadowR * 0.9, d ) );
    #else
      return lit;
    #endif
  }`;
const shadowStep = (q: Quality) => /* glsl */ `
  #ifdef USE_SHADOWMAP
  { float kSkim = dot( kNw, ${SUN} ); worldPosition.xyz += kNw * ${q.shadows ? f(((q.shadowRange * 2) / q.shadowMap) * 1.6) : '0.0'} * ( 1.0 - smoothstep( 0.15, 0.75, kSkim ) ); }
  #endif
  #include <shadowmap_vertex>`;
/** Vertices are already in world space: skip the matrix the batching code reads from a texture. */
const flatBatch = (s: string) => s.replace('#include <batching_vertex>', '#ifdef USE_BATCHING\n mat4 batchingMatrix = mat4( 1.0 );\n#endif');

// ------------------------------------------------------------------ walls and roofs
export function wallMaterial(q: Quality, uni: Uni): THREE.Material {
  const m = new THREE.MeshLambertMaterial(), low = q.name === 'low';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = flatBatch(s.vertexShader)
      .replace('#include <common>', `#include <common>
        attribute vec2 aUv; attribute vec3 aW; attribute vec4 aSt; attribute vec4 aMo; attribute vec4 aTi; attribute vec4 aAc;
        varying vec2 vP; varying vec3 vW; varying vec4 vSt; varying vec4 vMo; varying vec4 vTi; varying vec4 vAc; varying vec3 vWp; varying vec3 vNw;`)
      .replace('#include <shadowmap_vertex>', shadowStep(q).replaceAll('kNw', 'normal'))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vP = aUv; vW = aW; vSt = aSt * 255.0; vMo = vec4( aMo.xyz * 255.0, aMo.w ); vTi = vec4( pow( aTi.rgb, vec3( 2.2 ) ), aTi.a ); vAc = vec4( pow( aAc.rgb, vec3( 2.2 ) ), aAc.a ); vWp = position; vNw = normal;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        precision highp sampler2DArray;
        uniform sampler2DArray uMat; uniform sampler2DArray uUp; uniform sampler2DArray uGnd; uniform sampler2D uPick; uniform vec2 uRail;
        varying vec2 vP; varying vec3 vW; varying vec4 vSt; varying vec4 vMo; varying vec4 vTi; varying vec4 vAc; varying vec3 vWp; varying vec3 vNw;
        ${LIGHT_PARS}
        const float kScale[ 8 ] = float[ 8 ]( ${SURF_M.map(f).join(', ')} );
        float kGloss = 0.0, kOpen = 1.0, kPane = 0.0; vec3 kRoom = vec3( 0.0 );
        uint kh( uint a, uint b, uint s ) { uint h = a * 374761393u + b * 668265263u + s * 1274126177u; h = ( h ^ ( h >> 13 ) ) * 1274126177u; return h ^ ( h >> 16 ); }
        float kr( uint h ) { return float( h & 1023u ) / 1023.0; }
        vec3 kSky( vec3 r, float s ) {
          float w = max( dot( normalize( vec3( r.x, 0.1, r.z ) ), normalize( vec3( ${f(SUN_DIR.x)}, 0.1, ${f(SUN_DIR.z)} ) ) ), 0.0 );
          vec3 c = mix( mix( vec3( 0.46, 0.55, 0.58 ), vec3( 1.0, 0.74, 0.46 ), w * w * 0.8 ), vec3( 0.15, 0.29, 0.50 ), smoothstep( 0.02, 0.7, r.y ) );
          ${low ? 'float b = 0.14;' : 'float az = atan( r.z, r.x ) * 6.0 + s * 9.0, b = 0.05 + 0.24 * fract( sin( floor( az ) * 12.9898 ) * 43758.5453 );'}
          return mix( c, vec3( 0.15, 0.135, 0.115 ) * ( 0.8 + 0.6 * w ), smoothstep( 0.012, -0.012, r.y - b ) * 0.85 );
        }`)
      .replace('#include <map_fragment>', /* glsl */ `
        float kDist = length( vViewPosition ); vec2 p = vP; int ml = int( vMo.x + 0.5 ), fl = int( vMo.z + 0.5 );
        vec2 gx = dFdx( p ), gy = dFdy( p ); vec3 paint = vTi.rgb; float seedf = floor( vW.z + 0.5 ); uint seed = uint( seedf );
        if ( ( fl & 1 ) != 0 ) { // roof: screed, a parapet strip and the shade it throws
          vec4 t = textureGrad( uMat, vec3( ( p + seedf ) / 5.5, ${f(surf('roof'))} ), gx / 5.5, gy / 5.5 );
          float e = min( min( p.x, vW.x - p.x ), min( p.y, vW.y - p.y ) );
          diffuseColor.rgb = t.rgb * paint * mix( 1.0, 0.62, smoothstep( 0.55, 0.12, e ) ); if ( e < 0.13 ) diffuseColor.rgb = vAc.rgb * 0.8;
        } else {
          float lvl = floor( vSt.w + 0.5 ), bays = floor( vSt.z + 0.5 ), bw = vW.x / bays, cx = clamp( floor( p.x / bw ), 0.0, bays - 1.0 ), cy = max( floor( p.y / 3.2 ), 0.0 );
          float lx = p.x - ( cx + 0.5 ) * bw, ly = p.y - cy * 3.2, sm = kScale[ ml ]; int trim = int( vMo.y + 0.5 );
          bool body = cy < lvl && ( fl & 2 ) == 0; vec4 ft = vec4( 1.0 );
          uint ucx = uint( cx ), ucy = uint( cy ), sl = kh( seed, uint( ( fl & 4 ) != 0 ? min( cx, bays - 1.0 - cx ) : cx ), 7u ) & 7u;
          if ( ( fl & 8 ) != 0 && ( abs( lx ) > bw * 0.5 - 0.15 || ly < 0.3 || cy >= lvl ) ) { ml = ${surf('concrete')}; sm = kScale[ ml ]; paint = vec3( 0.40, 0.375, 0.33 ); }
          else if ( ( ( trim & 1 ) != 0 && ( ly < 0.3 || cy >= lvl ) ) || ( ( trim & 2 ) != 0 && ( sl == 1u || sl == 4u ) && cy > 0.0 && body ) ) paint = vAc.rgb;
          vec4 sf = textureGrad( uMat, vec3( ( p + vec2( seedf * 0.37, 0.0 ) ) * vec2( 1.0, -1.0 ) / sm, float( ml ) ), gx / sm, gy / sm );
          vec3 wall = sf.rgb * mix( vec3( 1.0 ), paint, sf.a );
          bool worn = ( fl & 64 ) != 0; float top = max( vW.y - p.y, 0.0 ), foot = max( p.y, 0.0 ), sill = body && cy > 0.5 && vSt.x > 0.5 ? 1.0 : 0.0;
          ${low ? 'wall *= 1.0 - vTi.a * 0.16; if ( worn )' : ''}
          { // rain and mould start somewhere: at the parapet, at the ends of window sills, under floor slabs; damp climbs from the street
            vec4 g = textureGrad( uMat, vec3( ( p.x + seedf * 1.7 ) / 9.0, - ( p.y + seedf * 0.61 ) / 13.0, ${f(surf('grime'))} ), gx / 9.0, gy / 9.0 ); g.rgb = sqrt( g.rgb );
            ${low ? '' : /* glsl */ `
            float end = 1.0 - smoothstep( 0.05, 0.30, abs( abs( lx ) - 0.92 ) ), run = kr( kh( seed + ucy * 19u, ucx * 2u + ( lx > 0.0 ? 1u : 0u ), 23u ) );
            float src = 0.42 * exp( - top * 0.55 ) + sill * end * smoothstep( 0.92, 0.80, ly ) * exp( ( ly - 0.9 ) * 1.1 ) * 0.75 * smoothstep( 0.45, 0.9, run ) + 0.16 * exp( - ( 3.2 - ly ) * 2.2 ) + 0.035;
            float d = vTi.a * ( src * ( 0.25 + 0.75 * g.r ) + g.g * ( 0.09 + 0.30 * exp( - top * 0.22 ) ) ) + g.b * 0.42 * exp( - foot * 1.3 );
            wall = mix( wall, wall * vec3( 0.32, 0.305, 0.27 ), clamp( d, 0.0, 0.6 ) );`}
            if ( worn ) { // plaster has fallen off: most at the damp foot, at window corners and below the parapet
              float th = 0.97 - 0.36 * exp( - foot * 0.42 ) - 0.10 * exp( - top * 0.8 ) - sill * 0.20 * exp( - length( vec2( abs( lx ) - 1.05, ly - 0.72 ) ) * 2.4 ), e = g.a - th;
              if ( e > - 0.02 ) {
                vec3 br = textureGrad( uMat, vec3( ( p + vec2( seedf * 0.13, 0.0 ) ) * vec2( 0.5, - 0.5 ), ${f(surf('brick'))} ), gx * 0.5, gy * 0.5 ).rgb * 0.82;
                wall = mix( wall * ( 1.0 - 0.4 * smoothstep( -0.02, 0.0, e ) ), mix( vec3( 0.29, 0.262, 0.222 ), br, smoothstep( 0.015, 0.075, e ) ), smoothstep( 0.0, 0.006, e ) );
              }
            }
          }
          if ( body ) {
            uint var = kh( seed + ucy * 131u, ucx, 3u ) & 3u, h = kh( seed + ucy * 57u, ucx, 11u ); bool gnd = cy < 0.5;
            vec4 pk = texelFetch( uPick, ivec2( int( sl * 4u + var ), int( ( gnd ? vSt.y : vSt.x ) + 0.5 ) ), 0 ) * 255.0; int bits = int( pk.a + 0.5 );
            if ( ( bits & 8 ) == 0 ) {
              bool fill = ( bits & 1 ) != 0; float layer = floor( pk.r + 0.5 ), mir = ( h & 1024u ) != 0u && ( ! gnd || layer == ${f(gnd('gbill'))} ) ? -1.0 : 1.0, kx = fill ? bw : 3.2; vec2 uv = vec2( mir * lx / kx + 0.5, 1.0 - ly / 3.2 );
              vec2 ga = vec2( gx.x / kx, gx.y / 3.2 ), gb = vec2( gy.x / kx, gy.y / 3.2 );
              if ( abs( lx ) < kx * 0.5 ) { if ( gnd ) ft = textureGrad( uGnd, vec3( uv, layer ), ga, gb ); else ft = textureGrad( uUp, vec3( uv, layer ), ga, gb ); }
              float solid = 1.0 - ft.a; vec3 own = max( ft.rgb - max( ft.a - 0.08, 0.0 ) * 0.95, 0.0 ) / max( solid, 0.06 ); ft.rgb = min( ft.rgb / max( ft.a, 0.3 ), 1.0 ); // take the filtered edge between wall and window apart again
              float mx = max( own.r, max( own.g, own.b ) ), hole = solid * smoothstep( 0.011, 0.004, mx );
              kGloss = pk.b / 255.0 * solid * ( 1.0 - hole ) * smoothstep( 0.30, 0.10, mx - own.b * 0.25 ); kPane = kr( h );
              own *= 0.82 + 0.36 * kr( h >> 3 );
              if ( gnd && layer < 2.5 ) own *= mix( vec3( 1.0 ), vec3( 0.62 ) + 0.75 * vec3( kr( h ), kr( h >> 7 ), kr( h >> 13 ) ), solid * 0.6 ); // every shutter has its own faded paint
              if ( pk.b > 90.0 && kr( h >> 5 ) < 0.08 ) kRoom += vec3( 0.42, 0.34, 0.22 ) * solid * mx;
              int rt = int( pk.g + 0.5 );
              if ( hole > 0.02 && rt > 0 ) { // look into the room behind: one box, one picture
                vec3 vd = normalize( vWp - cameraPosition ), d = vec3( dot( vd, vec3( vNw.z, 0.0, - vNw.x ) ), vd.y, max( - dot( vd, vNw ), 1e-3 ) ); float D = float( bits >> 4 ) * 0.25, hw = bw * 0.5 - 0.1;
                float tz = D / d.z, tx = ( ( d.x > 0.0 ? hw : - hw ) - lx ) / ( abs( d.x ) < 1e-4 ? 1e-4 : d.x ), ty = ( ( d.y > 0.0 ? 2.95 : 0.06 ) - ly ) / ( abs( d.y ) < 1e-4 ? 1e-4 : d.y ), t = min( tz, min( tx, ty ) );
                vec3 hp = vec3( lx, ly, 0.0 ) + d * t; bool lit = ( bits & 4 ) != 0; float rl = float( rt - 1 ); vec3 rc; float sh = 1.0;
                vec2 ru = vec2( hp.x * mir / 3.2 + 0.5, 1.0 - hp.y / 3.2 ); if ( t < tz && t == tx ) { ru.x = 0.06 + hp.z / 3.2; sh = 0.72; }
                if ( t == ty && t < tz ) { rc = d.y > 0.0 ? vec3( 0.42, 0.40, 0.35 ) : vec3( 0.20, 0.165, 0.13 ); sh = 0.8; } else rc = textureGrad( uUp, vec3( ru, rl ), ga * 1.2, gb * 1.2 ).rgb;
                if ( lit ) { float w = kr( h >> 9 ); kRoom += rc * sh * hole * mix( vec3( 0.95, 0.80, 0.56 ), vec3( 0.72, 0.86, 0.95 ), step( 0.6, w ) ) * ( 0.42 + 0.34 * w ) * mix( 0.75, 1.1, hp.z / D ); own = mix( own, rc * 0.25, hole ); }
                else { own = mix( own, rc * paint * sh * mix( 0.72, 0.38, clamp( hp.z / ( D + 0.3 ), 0.0, 1.0 ) ), hole ); kOpen = mix( 1.0, 0.75, hole ); }
              }
              wall = mix( own, wall * ft.rgb, ft.a );
              if ( ( bits & 2 ) != 0 ) { // a balcony: far away its rail is only painted on
                float k = smoothstep( uRail.x, uRail.y, kDist ); int rk = ( fl >> 4 ) & 3; float in_ = step( abs( lx ), bw * 0.5 - 0.12 ), rail = in_ * step( ly, rk == 2 ? 2.8 : 1.02 );
                wall = mix( wall, rk == 1 ? sf.rgb * vTi.rgb : vec3( 0.105, 0.085, 0.07 ), rail * k * ( rk == 1 ? 0.96 : rk == 2 ? 0.42 : 0.55 ) );
                wall *= 1.0 - 0.45 * k * in_ * smoothstep( 2.3, 3.0, ly ); wall = mix( wall, sf.rgb * vTi.rgb * 0.95, k * in_ * step( ly, 0.13 ) );
              }
            }
          } else if ( cy >= lvl ) { wall *= ly < 0.07 ? 0.62 : ly > 0.8 ? 1.12 : 1.0; }
          diffuseColor.rgb = wall;
        }`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;')
      .replace('#include <aomap_fragment>', /* glsl */ `
        { float kS = kSunAt( vWp, vNw, kDist ), kA = ( fl & 1 ) != 0 ? 1.0 : mix( vAc.a, vMo.w, clamp( pow( max( vP.y, 0.0 ) / vW.y, 1.35 ), 0.0, 1.0 ) );
          reflectedLight.directDiffuse *= kS * kOpen; reflectedLight.indirectDiffuse *= ( 0.30 + 0.78 * kA ); totalEmissiveRadiance += kRoom;
          if ( kGloss > 0.01 ) {
            vec3 vd = normalize( vWp - cameraPosition ), nn = normalize( vNw + vec3( kPane - 0.5, fract( kPane * 7.3 ) - 0.5, fract( kPane * 3.7 ) - 0.5 ) * 0.035 ), r = reflect( vd, nn ); float c = 1.0 - max( - dot( vd, nn ), 0.0 ); c *= c;
            float fr = kGloss * ( 0.17 + 0.75 * c * c * c );
            reflectedLight.directDiffuse *= 1.0 - fr; reflectedLight.indirectDiffuse *= 1.0 - fr;
            totalEmissiveRadiance += kSky( r, kPane * 0.2 ) * fr * ( 0.35 + 0.65 * kA ) ${low ? '' : `+ vec3( 6.0, 3.9, 2.1 ) * pow( max( dot( r, ${SUN} ), 0.0 ), 420.0 ) * kGloss * kS`};
          }
        }`);
  };
  m.customProgramCacheKey = () => 'city-wall-' + q.name; return m;
}

// ------------------------------------------------------------------ instanced parts
/**
 * Every part is a box of which only the three faces toward the camera are drawn (toward the shade in the shadow pass): 6 triangles.
 * iA: foot centre on the wall + slope or offset; iB: size + yaw; iC: colour + sky; iD: tile, mode, range / 2 m, bits.
 * Parts grow out of the wall between 98% and 80% of their range, those with a picture also from small to full size, pipes and slabs from a hairline, so nothing pops.
 * Behind a wall part (inside a projecting floor, round a corner) its back is drawn instead of its front: plain sheet metal on a sign, never mirrored letters.
 * Modes: 0 surface in metres, 1 picture on the front, 2 sign on the front, 3 sign on both sides, 4 plain colour. Bits: 1 stands free, 2 glows, 4 stretched picture (cut-outs), 8 on a wall: stands iA.w away from it; on a roof: small, not drawn for somebody deep below.
 */
const partVertex = (kind: 'box' | 'cut' | 'tank', depth: boolean) => { const cam = depth ? 'uCam' : 'cameraPosition'; return /* glsl */ `
  float kC = cos( iB.w ), kSn = sin( iB.w ), kRange = floor( iD.z * 255.0 + 0.5 ) * 2.0; int kBits = int( iD.w * 255.0 + 0.5 ); bool kFree = ( kBits & 1 ) != 0;
  float kDown = iA.y - ${cam}.y, kG = 1.0; if ( kFree ) { if ( ( kBits & 8 ) != 0 ) kG = 1.0 - smoothstep( 4.5, 6.0, kDown ); else kRange *= 1.0 - 0.5 * smoothstep( 2.0, 6.0, kDown ); }
  kG *= 1.0 - smoothstep( kRange * 0.8, kRange * 0.98, distance( ${cam}, iA.xyz ) );
  ${depth ? `vec3 kD = - ${SUN} * 1000.0;` : 'vec3 kD = cameraPosition - iA.xyz;'}
  vec3 kL = vec3( kD.x * kC - kD.z * kSn, kD.y, kD.x * kSn + kD.z * kC ), kN, kQ;
  ${kind === 'tank' ? /* glsl */ `
    float kAz = atan( kL.x, kL.z ) + position.x * 1.5708; vec3 kDir = vec3( sin( kAz ), 0.0, cos( kAz ) );
    if ( position.z < 0.5 ) { kN = kDir; kQ = vec3( kDir.x * iB.x * 0.5, position.y * iB.y * 0.88, kDir.z * iB.x * 0.5 ); }
    else { kAz = position.x * 6.2832; float rr = position.y; kQ = vec3( sin( kAz ) * rr * iB.x * 0.5, iB.y * ( 1.0 - 0.12 * rr ), cos( kAz ) * rr * iB.x * 0.5 ); kN = normalize( vec3( sin( kAz ) * 0.3, 1.0, cos( kAz ) * 0.3 ) ); }
    kQ *= kG;` : /* glsl */ `
    float kMx = kL.x >= 0.0 ? 1.0 : -1.0, kMz = ! kFree || kL.z >= 0.0 ? 1.0 : -1.0, kUp = kL.y > iB.y * 0.5 ? 1.0 : 0.0;
    vec3 kP = position; kN = normal; if ( normal.x > 0.5 ) { kP.x *= kMx; kN.x = kMx; } if ( normal.y > 0.5 ) { kP.y = kUp; kN.y = kUp * 2.0 - 1.0; }
    float kO = ! kFree && ( kBits & 8 ) != 0 ? iA.w : 0.0; bool kBk = normal.z > 0.5 && ! kFree && kL.z < kO; ${depth ? 'if ( kBk ) kP.z = 0.0;' : kind === 'box' ? 'if ( kBk ) { kP.z = 0.0; kN.z = -1.0; }' : ''}
    kQ = vec3( kP.x * iB.x, kP.y * iB.y, kFree ? ( kP.z - 0.5 ) * iB.z * kMz : kP.z * iB.z ); kN.z *= kMz;
    ${kind === 'cut' ? 'if ( ! kFree ) kQ.z = kQ.z * kG + iA.w * kG; else kQ *= kG;' : 'float kM = iD.y * 255.0; if ( kFree ) kQ.y *= kG; else { if ( ( kBits & 8 ) == 0 ) kQ.y -= iA.w * kP.z; kQ.z = ( kQ.z + kO ) * kG; float kH = smoothstep( 0.0, 0.5, kG ); if ( kM > 0.5 && kM < 3.5 ) kQ.xy *= kH; else if ( ( kBits & 8 ) == 0 ) { if ( iB.x < iB.y ) kQ.x *= kH; else kQ.y *= kH; } } if ( kG <= 0.0 ) kQ = vec3( 0.0 );'}`}
  vec3 kW = iA.xyz + vec3( kQ.x * kC + kQ.z * kSn, kQ.y, - kQ.x * kSn + kQ.z * kC ), kNw = vec3( kN.x * kC + kN.z * kSn, kN.y, - kN.x * kSn + kN.z * kC );`; };
const partUv = (kind: 'box' | 'cut' | 'tank') => kind === 'tank' ? 'vT = vec4( position.x, position.y, 0.0, 4.0 + position.z ); vPic = 1.0;' : /* glsl */ `
  { float mode = floor( iD.y * 255.0 + 0.5 ), tl = floor( iD.x * 255.0 + 0.5 ); vec2 m = normal.x > 0.5 ? vec2( kQ.z * - kMx, kQ.y ) : normal.y > 0.5 ? vec2( kQ.x, kQ.z ) : vec2( kQ.x * kMz, kQ.y ), u = normal.x > 0.5 ? vec2( kMx > 0.0 ? 1.0 - position.z : position.z, position.y ) : vec2( position.x * kMz + 0.5, position.y );
    vPic = normal.z > 0.5 ? 1.0 : 0.0;
    ${kind === 'cut' ? `vT = vec4( ( kBits & 4 ) != 0 ? u.x : m.x / 3.2 + 0.5 * iB.x / 3.2, 1.0 - u.y, tl, mode ); if ( normal.x > 0.5 && ( kBits & 4 ) == 0 ) vT.x = position.z * iB.z / 3.2; vPic = 1.0;` : `
    if ( mode < 0.5 ) vT = vec4( ( m + iA.xz * 0.7 ) / uSc[ int( tl ) ], tl, mode );
    else if ( mode < 1.5 ) vT = vec4( u.x, 1.0 - u.y, tl, mode );
    else { vec4 r = texelFetch( uRects, ivec2( int( tl ), 0 ), 0 ); vT = vec4( r.x + r.z * u.x, r.y + r.w * ( 1.0 - u.y ), tl, mode ); if ( mode > 2.5 ) vPic = normal.x > 0.5 ? 1.0 : 0.0; }
    if ( kBk && mode < 2.5 ) vPic = 0.2;`} }`;
const PART_ATTR = 'attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; attribute vec4 iD;';

export function partMaterial(q: Quality, uni: Uni, kind: 'box' | 'cut' | 'tank'): THREE.Material {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); if (kind === 'cut') m.alphaTest = 0.5;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        ${PART_ATTR} uniform float uSc[ 8 ]; uniform highp sampler2D uRects; varying vec4 vT; varying vec4 vC; varying float vPic; varying float vGlow; varying vec3 vWp; varying vec3 vNw;`)
      .replace('#include <uv_vertex>', partVertex(kind, false) + partUv(kind) + '\n vC = vec4( pow( iC.rgb, vec3( 2.2 ) ), iC.a ); vGlow = ( kBits & 2 ) != 0 ? 1.0 : 0.0; vWp = kW; vNw = kNw;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = kNw;').replace('#include <begin_vertex>', 'vec3 transformed = kW;')
      .replace('#include <shadowmap_vertex>', shadowStep(q));
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        precision highp sampler2DArray;
        uniform sampler2DArray uMat; uniform sampler2DArray uUp; uniform sampler2D uSign; varying vec4 vT; varying vec4 vC; varying float vPic; varying float vGlow; varying vec3 vWp; varying vec3 vNw;
        ${LIGHT_PARS}`)
      .replace('#include <map_fragment>', kind === 'cut' ? /* glsl */ `
        { vec2 gx = dFdx( vT.xy ), gy = dFdy( vT.xy ); vec4 t = textureGrad( uUp, vec3( fract( vT.x ), vT.y, vT.z ), gx, gy );
          float lod = 0.5 * log2( max( dot( gx, gx ), dot( gy, gy ) ) * ${f((q.name === 'high' ? 384 : q.name === 'mid' ? 256 : 128) ** 2)} + 1e-6 ); diffuseColor = vec4( t.rgb * vC.rgb, t.a * ( 1.0 + max( lod, 0.0 ) * 0.45 ) ); }` : kind === 'tank' ? /* glsl */ `
        diffuseColor.rgb = vC.rgb * ( vT.w > 4.5 ? 1.1 : 0.82 + 0.26 * smoothstep( 0.3, 0.5, abs( fract( vT.y * 5.0 ) - 0.5 ) ) );` : /* glsl */ `
        { vec2 gx = dFdx( vT.xy ), gy = dFdy( vT.xy ); float md = floor( vT.w + 0.5 ); vec3 c = vC.rgb;
          if ( md < 0.5 ) { vec4 t = textureGrad( uMat, vec3( vT.xy, floor( vT.z + 0.5 ) ), gx, gy ); c = t.rgb * mix( vec3( 1.0 ), c, t.a ); }
          else if ( md < 1.5 ) { if ( vPic > 0.5 ) c *= textureGrad( uUp, vec3( vT.xy, floor( vT.z + 0.5 ) ), gx, gy ).rgb; }
          else if ( md < 3.5 ) c = vPic > 0.5 ? pow( textureGrad( uSign, vT.xy, gx, gy ).rgb, vec3( 2.2 ) ) * c : vPic > 0.1 ? vec3( 0.25, 0.25, 0.24 ) : vec3( 0.12, 0.115, 0.105 );
          diffuseColor.rgb = c; if ( vGlow > 0.5 && vPic > 0.5 ) totalEmissiveRadiance += c * 0.42; }`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;')
      .replace('#include <aomap_fragment>', 'reflectedLight.directDiffuse *= kSunAt( vWp, vNw, length( vViewPosition ) ); reflectedLight.indirectDiffuse *= 0.30 + 0.78 * vC.a;');
  };
  m.customProgramCacheKey = () => `city-part-${kind}-${q.name}`; return m;
}
export function partDepth(uni: Uni, kind: 'box' | 'cut' | 'tank'): THREE.Material {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PART_ATTR} uniform vec3 uCam; varying vec3 vCut;`)
      .replace('#include <uv_vertex>', partVertex(kind, true) + (kind === 'cut' ? '\n vCut = vec3( normal.x > 0.5 ? position.z * iB.z / 3.2 : ( kBits & 4 ) != 0 ? position.x + 0.5 : ( position.x + 0.5 ) * iB.x / 3.2, 1.0 - position.y, floor( iD.x * 255.0 + 0.5 ) );' : '\n vCut = vec3( 0.0 );'))
      .replace('#include <begin_vertex>', 'vec3 transformed = kW;');
    if (kind === 'cut') s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uUp; varying vec3 vCut;').replace('#include <map_fragment>', 'if ( texture( uUp, vec3( fract( vCut.x ), vCut.yz ) ).a < 0.5 ) discard;');
  };
  m.customProgramCacheKey = () => `city-part-depth-${kind}`; return m;
}
export const wallDepth = () => { const m = new THREE.MeshDepthMaterial(); m.onBeforeCompile = (s) => { s.vertexShader = flatBatch(s.vertexShader); }; m.customProgramCacheKey = () => 'city-wall-depth'; return m; };
