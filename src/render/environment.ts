/** The island's stage: ground, water, sky, sun, vegetation, grass. See env/*.ts for the parts and look.ts for the light. */
import * as THREE from 'three';
import type { EnvironmentApi, GameMap, Quality, V3 } from '../contracts';
import { applyLook, ENV_INTENSITY, HEMI_GROUND, HEMI_INTENSITY, HEMI_SKY, SUN_COLOR, SUN_DIR, SUN_INTENSITY } from './look';
import { bakeGroundMask } from './env/bake';
import { createGrass } from './env/grass';
import { buildVegArray, fillVegArray, unstack, type EnvCtx } from './env/shared';
import { createSky } from './env/sky';
import { createTerrain } from './env/terrain';
import { createVegetation } from './env/vegetation';
import { createWater } from './env/water';

export const ENV_ASSETS: string[] = [
  'models/nature.glb', 'tex/env-grass.webp', 'tex/env-dirt.webp', 'tex/env-detail.webp', 'tex/env-water.webp', 'tex/env-clouds.webp', 'tex/env-tuft.webp',
  'tex/env-veg0.webp', 'tex/env-veg1.webp', 'tex/env-veg2.webp', 'tex/env-veg3.webp', 'tex/env-veg4.webp',
];

export function createEnvironment(scene: THREE.Scene, renderer: THREE.WebGLRenderer, map: GameMap, q: Quality): EnvironmentApi {
  applyLook(renderer, scene, q.viewDist);
  const c: EnvCtx = {
    scene, renderer, map, q, time: { value: 0 }, mask: { value: null }, sunBox: { value: new THREE.Vector4(0, 0, 0, 1e-3) },
    aniso: Math.min(renderer.capabilities.getMaxAnisotropy(), q.name === 'high' ? 8 : q.name === 'mid' ? 3 : 1),
  };
  // ---- lights
  const sun = new THREE.DirectionalLight(SUN_COLOR, SUN_INTENSITY), hemi = new THREE.HemisphereLight(HEMI_SKY, HEMI_GROUND, HEMI_INTENSITY);
  sun.name = 'sun'; sun.position.copy(SUN_DIR).multiplyScalar(150);
  const R = q.shadowRange, texel = q.shadows ? (R * 2) / q.shadowMap : 1;
  renderer.shadowMap.enabled = q.shadows;
  if (q.shadows) {
    renderer.shadowMap.type = THREE.PCFShadowMap;
    sun.castShadow = true; sun.shadow.mapSize.set(q.shadowMap, q.shadowMap); sun.shadow.radius = q.name === 'high' ? 2.2 : 1.5; sun.shadow.bias = -0.0005; sun.shadow.normalBias = texel * 0.9;
    const s = sun.shadow.camera; s.left = s.bottom = -R; s.right = s.top = R; s.near = 5; s.far = 330; s.layers.enable(1); // layer 1: vegetation stand-ins that only cast
  }
  scene.add(sun, sun.target, hemi);

  // ---- parts
  const detail = unstack('tex/env-detail.webp', 3), waterTex = unstack('tex/env-water.webp', 3), cloudTex = unstack('tex/env-clouds.webp', 3);
  detail.anisotropy = c.aniso;
  const arr = buildVegArray(renderer, Math.min(c.aniso, 4));
  const terrain = createTerrain(c, detail); scene.add(terrain.group);
  const veg = createVegetation(c, arr), sky = createSky(c, cloudTex), water = createWater(c, waterTex), grass = createGrass(c);
  let mask: THREE.WebGLRenderTarget | null = null;
  const bake = () => {
    mask?.dispose();
    mask = bakeGroundMask(renderer, map, terrain.full, veg, q.name === 'high' ? 2048 : 1024); mask.texture.anisotropy = Math.min(c.aniso, 2);
    c.mask.value = mask.texture;
    veg.bakeImpostors();
    scene.environment = sky.envMap(); scene.environmentIntensity = ENV_INTENSITY;
  };
  bake();
  // baked targets live only on the GPU: redo them when a phone hands the context back
  let lost = false;
  const onBack = () => { lost = true; };
  renderer.domElement.addEventListener('webglcontextrestored', onBack);

  // ---- shadow box: snapped to whole texels in light space so edges never crawl
  const bx = new THREE.Vector3(0, 1, 0).cross(SUN_DIR).normalize(), by = new THREE.Vector3().crossVectors(SUN_DIR, bx), fwd = new THREE.Vector3(), at = new THREE.Vector3(), cp = new THREE.Vector3();
  let first = true;
  return {
    update(dt: number, focus: V3, camera: THREE.Camera) {
      if (lost) { lost = false; fillVegArray(renderer, arr); bake(); first = true; }
      c.time.value += dt;
      camera.updateMatrixWorld(); cp.setFromMatrixPosition(camera.matrixWorld);
      if (q.shadows) {
        fwd.setFromMatrixColumn(camera.matrixWorld, 2).negate(); fwd.y = 0; if (fwd.lengthSq() > 1e-4) fwd.normalize();
        at.copy(focus).addScaledVector(fwd, R * 0.62); at.y = map.terrain.height(at.x, at.z);
        const u = Math.round(at.dot(bx) / texel) * texel, v = Math.round(at.dot(by) / texel) * texel, w = at.dot(SUN_DIR);
        at.set(0, 0, 0).addScaledVector(bx, u).addScaledVector(by, v).addScaledVector(SUN_DIR, w);
        sun.target.position.copy(at); sun.position.copy(at).addScaledVector(SUN_DIR, 165); sun.target.updateMatrixWorld();
        c.sunBox.value.set(at.x, at.y, at.z, R);
      }
      veg.update(camera, q.shadows ? c.sunBox.value : null, first);
      grass?.update(camera); water.update(cp);
      first = false;
    },
    dispose() {
      renderer.domElement.removeEventListener('webglcontextrestored', onBack);
      grass?.dispose(); water.dispose(); sky.dispose(); veg.dispose(); scene.remove(terrain.group, sun, sun.target, hemi); terrain.dispose();
      mask?.dispose(); arr.dispose(); detail.dispose(); waterTex.dispose(); cloudTex.dispose(); sun.dispose(); hemi.dispose(); scene.environment = null; scene.fog = null;
    },
  };
}
