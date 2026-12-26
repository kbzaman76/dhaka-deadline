/** Small lit stage for looking at one module at a time. */
import * as THREE from 'three';
import { QUALITY, type QualityName } from '../src/quality';

export const params = new URLSearchParams(location.search);
export const num = (k: string, d: number) => (params.has(k) ? +params.get(k)! : d);

export function harness(opts: { sky?: number; far?: number; lights?: boolean } = {}) {
  const q = QUALITY[(params.get('q') as QualityName) ?? 'high'];
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = q.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  document.body.style.margin = '0';
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(opts.sky ?? 0x9fb8c4);
  const camera = new THREE.PerspectiveCamera(num('fov', 50), innerWidth / innerHeight, 0.05, opts.far ?? 900);
  // ?cam=x,y,z&at=x,y,z
  const v = (k: string, d: string) => (params.get(k) ?? d).split(',').map(Number) as [number, number, number];
  camera.position.set(...v('cam', '3,2,4'));
  camera.lookAt(new THREE.Vector3(...v('at', '0,1,0')));
  if (opts.lights !== false) {
    scene.add(new THREE.HemisphereLight(0xcfe4f2, 0x7a6a4c, 1.3));
    const s = new THREE.DirectionalLight(0xffe2b8, 3);
    s.position.set(6, 9, 5); s.castShadow = true; s.shadow.mapSize.set(2048, 2048);
    scene.add(s);
  }
  const loop = (fn: (dt: number, t: number) => void) => {
    let last = performance.now(), t = 0, frames = 0, acc = 0;
    renderer.setAnimationLoop(() => {
      const n = performance.now(), dt = Math.min(0.05, (n - last) / 1000);
      last = n; t += dt; frames++; acc += dt;
      fn(dt, t);
      renderer.render(scene, camera);
      if (acc > 0.5) {
        (globalThis as Record<string, unknown>).__stats = { fps: Math.round(frames / acc), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures };
        frames = 0; acc = 0;
      }
    });
  };
  return { THREE, q, renderer, scene, camera, loop };
}
