/** Sun and sky uniforms from look.ts, so smoke, dust and decals sit in the same light and haze as the world. */
import * as THREE from 'three';
import { HEMI_GROUND, HEMI_INTENSITY, HEMI_SKY, SUN_COLOR, SUN_DIR, SUN_INTENSITY } from '../look';

const rad = (c: THREE.Color, k: number) => ({ value: c.clone().multiplyScalar(k / Math.PI) });
export const LIGHT = { uSun: { value: SUN_DIR.clone() }, uSunCol: rad(SUN_COLOR, SUN_INTENSITY), uSky: rad(HEMI_SKY, HEMI_INTENSITY * 1.15), uGnd: rad(HEMI_GROUND, HEMI_INTENSITY * 1.15) };
export type LightUniforms = typeof LIGHT;
