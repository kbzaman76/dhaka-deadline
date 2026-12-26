/** Bits shared by the environment parts: uniforms, texture preparation, shader snippets. */
import * as THREE from 'three';
import type { GameMap } from '../../../shared/map';
import { MAP_HALF } from '../../../shared/constants';
import { texture } from '../../assets';
import { taken } from '../../prep/box';
import { uploadOnce } from '../free';
import { unstackPixels, type Img } from '../pixels';
import type { Quality } from '../../quality';

export const VEG_LAYERS = 5;
export interface EnvCtx {
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  map: GameMap;
  q: Quality;
  /** Seconds, shared by every animated shader. */
  time: { value: number };
  /** Baked ground light: R sun visibility, G ambient occlusion. Covers the whole map, see half. */
  mask: { value: THREE.Texture | null };
  /** Shadow camera centre (xz) and half size, for blending live shadows into the baked ones. */
  sunBox: { value: THREE.Vector4 };
  aniso: number;
  /** Half sizes of the area the mask covers. Left out: the island's square. */
  half?: { x: number; z: number };
}

/** Split a picture of `ch` grey tiles stacked vertically into the channels of one RGBA texture. */
export function unstack(name: string, ch: number): THREE.DataTexture {
  const out = taken(name, () => unstackPixels(texture(name).image as Img, ch)), n = Math.sqrt(out.length / 4);
  return uploadOnce(tile(new THREE.DataTexture(out, n, n, THREE.RGBAFormat, THREE.UnsignedByteType)));
}
export function tile<T extends THREE.Texture>(t: T, aniso = 1, srgb = false): T {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.flipY = false;
  t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
/** Bark, leaves, fronds and rock in one texture array, so a whole tree is a single draw. */
const VEG_FILES = [0, 1, 2, 3, 4].map((i) => `tex/env-veg${i}.webp`);
export function buildVegArray(renderer: THREE.WebGLRenderer, aniso: number, files = VEG_FILES, S = 1024): THREE.DataArrayTexture {
  const a = new THREE.DataArrayTexture(null, S, S, files.length);
  a.format = THREE.RGBAFormat; a.type = THREE.UnsignedByteType; a.colorSpace = THREE.SRGBColorSpace;
  a.source.dataReady = false;
  tile(a, aniso, true);
  fillVegArray(renderer, a, files);
  return a;
}
export function fillVegArray(renderer: THREE.WebGLRenderer, a: THREE.DataArrayTexture, files = VEG_FILES) {
  a.generateMipmaps = true;
  renderer.initTexture(a);
  const at = new THREE.Vector3();
  for (let i = 0; i < files.length; i++) {
    const s = texture(files[i]);
    s.flipY = false;
    a.generateMipmaps = i === files.length - 1;
    renderer.copyTextureToTexture(s, a, null, at.set(0, 0, i));
  }
}

/** GLSL: mask coordinates of a world xz expression. */
export const maskUv = (p: string, h: { x: number; z: number } = { x: MAP_HALF, z: MAP_HALF }) => `( ( ${p} ) + vec2( ${h.x.toFixed(1)}, ${h.z.toFixed(1)} ) ) / vec2( ${(h.x * 2).toFixed(1)}, ${(h.z * 2).toFixed(1)} )`;

/** Interleaved gradient noise for dithered fades. */
export const IGN = /* glsl */ `
float kaalIgn( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
`;

/** three's light loop with the sun's live shadow blended into the baked ground mask at the edge of the shadow box. */
export function sunLoop(mask: string): string {
  const src = THREE.ShaderChunk.lights_fragment_begin;
  const call = /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/;
  if (!call.test(src)) throw new Error('three light chunk changed: sunLoop');
  const live = src.match(call)![0].replace('directLight.color *=', 'kaalLive =');
  // unshadowed program: multiply by the mask right after the light is read
  return src
    .replace(call, `float kaalLive = 1.0; ${live} directLight.color *= mix( kaalLive, ${mask}, vSunEdge );`)
    .replace(/getDirectionalLightInfo\( directionalLight, directLight \);/, `getDirectionalLightInfo( directionalLight, directLight );
		#if ! defined( USE_SHADOWMAP ) || NUM_DIR_LIGHT_SHADOWS == 0
		directLight.color *= ${mask};
		#endif`);
}
