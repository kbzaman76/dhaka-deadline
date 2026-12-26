/** Texture arrays of the closed buildings, cut from the sheets that tools/build-facades.ts paints. */
import * as THREE from 'three';
import { texture } from '../../assets';
import type { Quality } from '../../quality';
import { PICK_ROWS, pickTable } from './blocks-plan';
import { taken } from '../../prep/box';
import { uploadOnce } from '../free';
import { sheetPixels, sheetSizes, type Img, type SheetName } from '../pixels';
import { GND, MAT, UP } from './blocks-tiles';

export const TEX_FILES = ['up', 'gnd', 'mat'].flatMap((n) => [`tex/city-${n}.webp`, `tex/city-${n}-m.webp`]);

function make(d: Uint8Array, n: number, layers: number, aniso: number, wrap: THREE.Wrapping) {
  const t = new THREE.DataArrayTexture(d, n, n, layers); t.wrapS = t.wrapT = wrap; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return uploadOnce(t);
}
const sheet = (name: SheetName, n: number) => taken(`sheet ${name}`, () => sheetPixels(name, [`tex/city-${name}.webp`, `tex/city-${name}-m.webp`].map((f) => texture(f).image as Img), n));
export interface BlockTex { mat: THREE.DataArrayTexture; up: THREE.DataArrayTexture; gnd: THREE.DataArrayTexture; pick: THREE.DataTexture; bytes: number; dispose(): void }
export function blockTextures(q: Quality): BlockTex {
  const [nm, nu, ng] = sheetSizes(q.name), aniso = q.name === 'high' ? 8 : q.name === 'mid' ? 4 : 1;
  const mat = make(sheet('mat', nm), nm, MAT.length, aniso, THREE.RepeatWrapping), up = make(sheet('up', nu), nu, UP.length, aniso, THREE.ClampToEdgeWrapping), gnd = make(sheet('gnd', ng), ng, GND.length, aniso, THREE.ClampToEdgeWrapping);
  const pick = new THREE.DataTexture(pickTable(), 32, PICK_ROWS); pick.needsUpdate = true;
  const bytes = ((nm * nm * MAT.length + nu * nu * UP.length + ng * ng * GND.length) * 4 * 4) / 3;
  return { mat, up, gnd, pick, bytes, dispose() { for (const t of [mat, up, gnd, pick]) t.dispose(); } };
}
