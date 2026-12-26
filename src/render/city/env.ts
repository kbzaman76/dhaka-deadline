/** The city's stage: ground with roads and footpaths, lakes, parks and trees, sky, sun, haze. The parts are in env-*.ts, the light in ../look.ts. */
import * as THREE from 'three';
import type { EnvironmentApi, GameMap, V3 } from '../../contracts';
import type { Quality } from '../../quality';
import { applyLook, ENV_INTENSITY, HEMI_GROUND, HEMI_INTENSITY, HEMI_SKY, SUN_COLOR, SUN_DIR, SUN_INTENSITY } from '../look';
import { buildVegArray, fillVegArray, unstack, type EnvCtx } from '../env/shared';
import { createSky, skyLight } from '../env/sky';
import { createVegetation } from '../env/vegetation';
import { bakeNow, bakeWarm, type Bake } from '../warm';
import { bakeCityMask } from './env-bake';
import { createGrids, HALF, MAT_FILES } from './env-grids';
import { createGround } from './env-ground';
import { createSkyline } from './env-skyline';
import { CITY_VEG_FILES, CITY_VEG_MODEL, citySpec } from './env-trees';
import { createTufts, TUFT_FILE } from './env-tufts';
import { createCityWater } from './env-water';

export const CITY_ENV_ASSETS: string[] = [CITY_VEG_MODEL, ...CITY_VEG_FILES, ...MAT_FILES, 'tex/city-wear.webp', 'tex/env-clouds.webp', TUFT_FILE];
/** Those of them that go straight into layers of an array, unflipped. */
export const CITY_BITMAPS: string[] = [...CITY_VEG_FILES, ...MAT_FILES];

/** The light of the sky needs nothing but the clouds: it is made while the city is still on its way. */
export interface EarlySky { clouds: THREE.DataTexture; light: Promise<THREE.WebGLRenderTarget> }
export function startSky(scene: THREE.Scene, renderer: THREE.WebGLRenderer): EarlySky {
  const clouds = unstack('tex/env-clouds.webp', 3); scene.environmentIntensity = ENV_INTENSITY;
  return { clouds, light: bakeWarm(renderer, skyLight(renderer, clouds, { value: 0 }, (t) => { scene.environment = t; })) };
}

/** early: the caller has the light baked, step by step, by calling bake(). */
export function createCityEnvironment(scene: THREE.Scene, renderer: THREE.WebGLRenderer, map: GameMap, q: Quality, early?: EarlySky): EnvironmentApi {
  applyLook(renderer, scene, q.viewDist);
  const city = map.city!, high = q.name === 'high', low = q.name === 'low', T: Record<string, number> = {}; let t0 = performance.now();
  const lap = (n: string) => { const t = performance.now(); T[n] = Math.round(t - t0); t0 = t; };
  const c: EnvCtx = {
    scene, renderer, map, q, time: { value: 0 }, mask: { value: null }, sunBox: { value: new THREE.Vector4(0, 0, 0, 1e-3) }, half: HALF,
    aniso: Math.min(renderer.capabilities.getMaxAnisotropy(), high ? 8 : low ? 2 : 4),
  };
  // ---- lights
  const sun = new THREE.DirectionalLight(SUN_COLOR, SUN_INTENSITY), hemi = new THREE.HemisphereLight(HEMI_SKY, HEMI_GROUND, HEMI_INTENSITY);
  sun.name = 'sun'; sun.position.copy(SUN_DIR).multiplyScalar(150);
  const R = q.shadowRange, texel = q.shadows ? (R * 2) / q.shadowMap : 1;
  renderer.shadowMap.enabled = q.shadows;
  if (q.shadows) {
    renderer.shadowMap.type = THREE.PCFShadowMap;
    sun.castShadow = true; sun.shadow.mapSize.set(q.shadowMap, q.shadowMap); sun.shadow.radius = high ? 2.2 : 1.5; sun.shadow.bias = -0.0005; sun.shadow.normalBias = texel * 0.9;
    const s = sun.shadow.camera; s.left = s.bottom = -R; s.right = s.top = R; s.near = 5; s.far = 330; s.layers.enable(1); // layer 1: tree stand-ins that only cast
  }
  scene.add(sun, sun.target, hemi); lap('light');

  // ---- parts
  const clouds = early?.clouds ?? unstack('tex/env-clouds.webp', 3), arr = buildVegArray(renderer, Math.min(c.aniso, 4), CITY_VEG_FILES); lap('leaves');
  const grids = createGrids(renderer, city, c.aniso); lap('grids');
  const ground = createGround(c, grids, city); scene.add(ground.group); lap('ground');
  const water = createCityWater(c, grids, city); scene.add(water.group); lap('water');
  const line = createSkyline(c, grids, city); scene.add(line.group); lap('skyline');
  const veg = createVegetation(c, arr, citySpec(city, q)), sky = createSky(c, clouds), tufts = createTufts(c, grids, city); lap('trees');
  let mask: THREE.WebGLRenderTarget | null = null;
  function* shades(): Bake<void> {
    const m = yield* bakeCityMask(renderer, city, veg, arr, high ? 4096 : low ? 2560 : 2048); mask?.dispose(); mask = m; m.texture.anisotropy = Math.min(c.aniso, 4); c.mask.value = m.texture;
  }
  const bake = () => { bakeNow(shades()); veg.bakeImpostors(); scene.environment = sky.envMap(); scene.environmentIntensity = ENV_INTENSITY; };
  if (!early) bake(); lap('bake');
  (globalThis as Record<string, unknown>).__env = T;
  // baked targets live only on the GPU: redo them when a phone hands the context back
  let lost = false; const onBack = () => { lost = true; };
  renderer.domElement.addEventListener('webglcontextrestored', onBack);

  // ---- shadow box: snapped to whole texels in light space so edges never crawl
  const bx = new THREE.Vector3(0, 1, 0).cross(SUN_DIR).normalize(), by = new THREE.Vector3().crossVectors(SUN_DIR, bx), fwd = new THREE.Vector3(), at = new THREE.Vector3(), cp = new THREE.Vector3();
  let first = true;
  return {
    async bake() { await Promise.all([bakeWarm(renderer, shades()), bakeWarm(renderer, veg.impostors()), early?.light]); },
    update(dt: number, focus: V3, camera: THREE.Camera) {
      if (lost) { lost = false; fillVegArray(renderer, arr, CITY_VEG_FILES); grids.refill(); bake(); first = true; }
      c.time.value += dt;
      camera.updateMatrixWorld(); cp.setFromMatrixPosition(camera.matrixWorld);
      if (q.shadows) {
        fwd.setFromMatrixColumn(camera.matrixWorld, 2).negate(); fwd.y = 0; if (fwd.lengthSq() > 1e-4) fwd.normalize();
        at.set(focus.x, focus.y, focus.z).addScaledVector(fwd, R * 0.62); at.y = map.terrain.height(at.x, at.z);
        const u = Math.round(at.dot(bx) / texel) * texel, v = Math.round(at.dot(by) / texel) * texel, w = at.dot(SUN_DIR);
        at.set(0, 0, 0).addScaledVector(bx, u).addScaledVector(by, v).addScaledVector(SUN_DIR, w);
        sun.target.position.copy(at); sun.position.copy(at).addScaledVector(SUN_DIR, 165); sun.target.updateMatrixWorld();
        c.sunBox.value.set(at.x, at.y, at.z, R);
      }
      veg.update(camera, q.shadows ? c.sunBox.value : null, first); tufts?.update(camera); line.update(cp);
      first = false;
    },
    dispose() {
      renderer.domElement.removeEventListener('webglcontextrestored', onBack);
      tufts?.dispose(); line.dispose(); water.dispose(); ground.dispose(); sky.dispose(); veg.dispose(); scene.remove(ground.group, water.group, line.group, sun, sun.target, hemi);
      mask?.dispose(); arr.dispose(); grids.dispose(); clouds.dispose(); void early?.light.then((t) => t.dispose()); sun.dispose(); hemi.dispose(); scene.environment = null; scene.fog = null;
    },
  };
}
