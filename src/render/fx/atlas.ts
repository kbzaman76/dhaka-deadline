/** Tile rectangles of public/tex/fx-atlas.webp, drawn by tools/build-fx.mjs. */
import * as THREE from 'three';
import { texture } from '../../assets';

export const FX_ATLAS = 'tex/fx-atlas.webp';
export interface Tile { u: number; v: number; s: number }
const T = (x: number, y: number, n = 128): Tile => ({ u: x / 1024, v: 1 - (y + n) / 1024, s: n / 1024 });
export const SMOKE = [T(0, 0, 256), T(256, 0, 256), T(512, 0, 256), T(768, 0, 256)];
export const FIRE = [T(0, 256, 256), T(256, 256, 256)];
export const SCORCH = T(512, 256, 256), SPAT = T(768, 256, 256);
export const DIGIT = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => T((i % 8) * 128, 512 + (i >> 3) * 128)).concat(T(256, 640)); // 10 = ':'
export const GLOW = T(384, 640), STAR = T(512, 640), FLAME = T(640, 640), STREAK = T(768, 640), DROP = T(896, 640);
export const HOLE_STONE = T(0, 768), HOLE_METAL = T(128, 768), HOLE_WOOD = T(256, 768), HOLE_DIRT = T(384, 768);
export const CLODS = T(0, 896), SHEET = T(128, 896), POP = T(256, 896), GLINT = T(384, 896);
export const SHOCK = T(512, 768, 256), RIPPLE = T(768, 768, 256);

let tex: THREE.Texture | null = null;
export function atlas(): THREE.Texture {
  if (tex) return tex;
  try { tex = texture(FX_ATLAS); } catch { tex = new THREE.TextureLoader().load('/' + FX_ATLAS); }
  tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 2; tex.needsUpdate = true;
  return tex;
}
