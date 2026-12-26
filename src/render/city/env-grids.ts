/** The ground plan as textures: distance fields, district character, street directions. Everything on the ground is drawn from these. */
import * as THREE from 'three';
import type { City } from '../../../shared/map/dhaka/city';
import { MAP_HX, MAP_HZ } from '../../../shared/map/dhaka/frame';
import { GRID } from '../../../shared/map/dhaka/ground';
import { texture } from '../../assets';
import { taken } from '../../prep/box';
import { uploadOnce } from '../free';
import { CH, CW, DH, DW, gridData } from './env-grids-data';
import { unstack } from '../env/shared';

/** Layers of the surface array, all 512 px: colour, alpha = height. */
export const MAT_FILES = ['city-asphalt', 'city-concrete', 'city-paver', 'city-unipave', 'city-brick', 'env-dirt', 'env-grass'].map((n) => `tex/${n}.webp`);
export const HALF = { x: MAP_HX, z: MAP_HZ };

/** GLSL: sdf(P) = road, foot, water, green in metres; sdf2(P) = walk (metres), traffic island 0..1; kDist(P) = district; kDir(P) = unit street direction. */
export const GRID_GLSL = /* glsl */ `
uniform sampler2D tA, tB, tC, tDir;
vec2 kGuv( vec2 p ) { return ( p + vec2( ${MAP_HX}.5, ${MAP_HZ}.5 ) ) / vec2( ${GRID.w}.0, ${GRID.h}.0 ); }
vec4 sdf( vec2 p ) { return textureLod( tA, kGuv( p ), 0.0 ) * 25.5 - 12.8; }
vec2 sdf2( vec2 p ) { vec2 t = textureLod( tB, kGuv( p ), 0.0 ).rg; return vec2( t.x * 25.5 - 12.8, t.y ); }
vec4 kDist( vec2 p ) { return textureLod( tC, ( p + vec2( ${MAP_HX}.0, ${MAP_HZ}.0 ) ) / vec2( ${MAP_HX * 2}.0, ${MAP_HZ * 2}.0 ), 0.0 ); }
vec2 kDir( vec2 p ) { float a = textureLod( tDir, ( p + vec2( ${MAP_HX}.0, ${MAP_HZ}.0 ) ) / 4.0 / vec2( ${DW}.0, ${DH}.0 ), 0.0 ).r * 3.14159265; return vec2( cos( a ), sin( a ) ); }
`;

export interface Grids { uniforms: Record<string, { value: unknown }>; mat: THREE.DataArrayTexture; wear: THREE.DataTexture; refill(): void; dispose(): void }

export function createGrids(renderer: THREE.WebGLRenderer, city: City, aniso: number): Grids {
  const data = (d: Uint8Array, w: number, h: number, f: THREE.PixelFormat, near = false) => { const t = new THREE.DataTexture(d, w, h, f, THREE.UnsignedByteType); t.minFilter = t.magFilter = near ? THREE.NearestFilter : THREE.LinearFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; return uploadOnce(t); };
  const { a, b, c, dir } = taken('grids', () => gridData(city));
  const tA = data(a, GRID.w, GRID.h, THREE.RGBAFormat), tB = data(b, GRID.w, GRID.h, THREE.RGFormat), tC = data(c, CW, CH, THREE.RGBAFormat), tDir = data(dir, DW, DH, THREE.RedFormat, true);

  const S = 512, mat = new THREE.DataArrayTexture(null, S, S, MAT_FILES.length);
  mat.format = THREE.RGBAFormat; mat.type = THREE.UnsignedByteType; mat.colorSpace = THREE.SRGBColorSpace; mat.source.dataReady = false;
  mat.wrapS = mat.wrapT = THREE.RepeatWrapping; mat.minFilter = THREE.LinearMipmapLinearFilter; mat.magFilter = THREE.LinearFilter; mat.generateMipmaps = true; mat.anisotropy = aniso; mat.needsUpdate = true;
  const at = new THREE.Vector3();
  const refill = () => {
    mat.generateMipmaps = true; renderer.initTexture(mat);
    MAT_FILES.forEach((f, i) => { const s = texture(f); s.flipY = false; mat.generateMipmaps = i === MAT_FILES.length - 1; renderer.copyTextureToTexture(s, mat, null, at.set(0, 0, i)); });
  };
  refill();
  const wear = unstack('tex/city-wear.webp', 3); wear.anisotropy = Math.min(aniso, 2);
  return { uniforms: { tA: { value: tA }, tB: { value: tB }, tC: { value: tC }, tDir: { value: tDir }, tMat: { value: mat }, tWear: { value: wear } }, mat, wear, refill, dispose() { for (const t of [tA, tB, tC, tDir, mat, wear]) t.dispose(); } };
}
