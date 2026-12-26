/**
 * "Last light over the delta": the one place that defines sun, sky fill, haze and exposure.
 * Importing this module also replaces three's fog chunks, so every fogged material (terrain, buildings, characters, effects)
 * melts into the same directional haze: golden toward the sun, cool blue-green away from it, matching the sky dome exactly.
 */
import * as THREE from 'three';
import { MAP_NAME } from '../../shared/map';
import { SUN } from './sun';

/** Dhaka on a clear winter afternoon, about four: whiter sun, dust in the air instead of sea mist. */
export const CITY = MAP_NAME === 'city';
const rgb = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);

/** Unit vector pointing toward the sun. Island: about 24 degrees up in the west-south-west. Dhaka, half past three in December: 31 degrees up, 55 west of south; a lower sun would leave every street in the shade. */
export const SUN_DIR = new THREE.Vector3(SUN.x, SUN.y, SUN.z);
export const SUN_COLOR = CITY ? new THREE.Color(1.0, 0.79, 0.55) : new THREE.Color(1.0, 0.72, 0.43);
export const SUN_INTENSITY = CITY ? 6.4 : 6.0;
/** Shadow side: cool sky from above, warm earth bounce from below. */
export const HEMI_SKY = CITY ? new THREE.Color(0.60, 0.67, 0.72) : new THREE.Color(0.50, 0.66, 0.77);
export const HEMI_GROUND = CITY ? new THREE.Color(0.48, 0.41, 0.31) : new THREE.Color(0.46, 0.37, 0.24);
export const HEMI_INTENSITY = CITY ? 2.05 : 2.1;
/** Haze away from the sun (display colour), and the glow it turns into toward the sun. */
export const FOG_COLOR = CITY ? rgb(0.772, 0.768, 0.738) : rgb(0.755, 0.782, 0.755);
export const FOG_GLOW = CITY ? rgb(0.965, 0.850, 0.665) : rgb(0.985, 0.815, 0.575);
/** Below the horizon the haze takes on open water, or dusty streets. */
export const FOG_DEEP = CITY ? rgb(0.690, 0.672, 0.630) : rgb(0.475, 0.61, 0.635);
/** Fog runs from FOG_NEAR to the view distance along (d/far)^FOG_POWER: thin at fighting range, closed at the clip edge. */
export const FOG_NEAR = 14;
export const FOG_POWER = CITY ? 1.75 : 2.3;
export const FOG_FAR_K = 0.97;
export const EXPOSURE = 1.02;
export const ENV_INTENSITY = 0.42;

const srgb = (c: THREE.Color) => { const o = { r: 0, g: 0, b: 0 }; c.getRGB(o as THREE.RGB, THREE.SRGBColorSpace); return `vec3(${o.r.toFixed(4)},${o.g.toFixed(4)},${o.b.toFixed(4)})`; };
const v3 = (v: THREE.Vector3) => `vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;

/** vec3 kaalHaze(vec3 base, vec3 dir): display-space colour of fully fogged air in a world direction. */
export const HAZE_GLSL = /* glsl */ `
#ifndef KAAL_HAZE
#define KAAL_HAZE
const vec3 KAAL_SUN = ${v3(SUN_DIR)};
vec3 kaalHaze( vec3 base, vec3 d ) {
  float s = clamp( dot( d, normalize( vec3( KAAL_SUN.x, 0.10, KAAL_SUN.z ) ) ) * 0.5 + 0.5, 0.0, 1.0 );
  float g = s * s * s; g *= g;
  vec3 c = mix( base, ${srgb(FOG_GLOW)}, g * 0.92 + s * s * 0.10 );
  return mix( c, ${srgb(FOG_DEEP)}, smoothstep( 0.0, -0.42, d.y ) * ( 0.8 - 0.35 * g ) );
}
#endif
`;

const C = THREE.ShaderChunk as Record<string, string>;
C.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying vec3 vFogRay;
#endif
`;
C.fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vFogRay = ( mvPosition.xyz ) * mat3( viewMatrix );
#endif
`;
C.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying vec3 vFogRay;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
  ${HAZE_GLSL}
  float kaalFog( float d ) {
    #ifdef FOG_EXP2
      return 1.0 - exp( - fogDensity * fogDensity * d * d );
    #else
      return pow( clamp( ( d - fogNear ) / ( fogFar - fogNear ), 0.0, 1.0 ), ${FOG_POWER.toFixed(2)} );
    #endif
  }
#endif
`;
C.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  float vFogDepth = length( vFogRay );
  float fogFactor = kaalFog( vFogDepth );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, kaalHaze( fogColor, vFogRay / max( vFogDepth, 1e-3 ) ), fogFactor );
#endif
`;

/** Tone mapping, exposure, fog. `viewDist` is Quality.viewDist (camera far). Lights are added by createEnvironment. */
export function applyLook(renderer: THREE.WebGLRenderer, scene: THREE.Scene, viewDist = 320) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene.fog = new THREE.Fog(FOG_COLOR, FOG_NEAR, viewDist * FOG_FAR_K);
  scene.background = FOG_COLOR.clone();
}

/** The standard light rig, for previews that do not build the whole environment (character viewer, icons). */
export function createLights(): { sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight } {
  const sun = new THREE.DirectionalLight(SUN_COLOR, SUN_INTENSITY);
  sun.position.copy(SUN_DIR).multiplyScalar(100);
  return { sun, hemi: new THREE.HemisphereLight(HEMI_SKY, HEMI_GROUND, HEMI_INTENSITY) };
}
