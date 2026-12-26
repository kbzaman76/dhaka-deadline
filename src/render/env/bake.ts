/**
 * One-off bake of the static light on the ground: sun shadows of hills, trees and buildings (R) and contact occlusion (G).
 * It gives low quality real shadows for one texture fetch, and mid/high shadows beyond the live shadow box.
 */
import * as THREE from 'three';
import { MAP_HALF } from '../../../shared/constants';
import type { GameMap } from '../../../shared/map';
import { SUN_DIR } from '../look';
import type { VegView } from './vegetation';

const SIZE = MAP_HALF * 2;

function partCasters(map: GameMap): THREE.InstancedMesh[] {
  const prism = new THREE.BufferGeometry();
  { // gable roof, ridge along X
    const a = [-1, -1, -1], b = [1, -1, -1], c = [1, -1, 1], d = [-1, -1, 1], e = [-1, 1, 0], f = [1, 1, 0];
    prism.setAttribute('position', new THREE.Float32BufferAttribute([a, e, f, a, f, b, c, f, e, c, e, d, a, d, e, b, f, c, a, b, c, a, c, d].flat(), 3));
  }
  const ramp = new THREE.BufferGeometry();
  { // top rises from -Z to +Z
    const a = [-1, -1, -1], b = [1, -1, -1], c = [1, -1, 1], d = [-1, -1, 1], e = [1, 1, 1], f = [-1, 1, 1];
    ramp.setAttribute('position', new THREE.Float32BufferAttribute([a, f, e, a, e, b, d, c, e, d, e, f, a, d, f, b, e, c, a, b, c, a, c, d].flat(), 3));
  }
  const geo: Record<string, THREE.BufferGeometry> = { box: new THREE.BoxGeometry(2, 2, 2), ramp, prism, cyl: new THREE.CylinderGeometry(1, 1, 2, 10), cone: new THREE.ConeGeometry(1, 2, 10) };
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), o = new THREE.Object3D(), out: THREE.InstancedMesh[] = [];
  for (const t in geo) {
    const list = map.parts.filter((p) => p.t === t && p.mat !== 'glass' && (p.tint ?? 1) >= 0);
    if (!list.length) { geo[t].dispose(); continue; }
    const m = new THREE.InstancedMesh(geo[t], mat, list.length);
    list.forEach((p, i) => {
      o.position.set(p.x, p.y, p.z); o.rotation.set(p.tx ?? 0, p.rot, p.tz ?? 0, 'YXZ');
      o.scale.set(p.hx, p.hy, p.t === 'cyl' || p.t === 'cone' ? p.hx : p.hz); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    });
    m.castShadow = true; m.frustumCulled = false; out.push(m);
  }
  return out;
}

/** Soft dark skirts on the ground around everything that stands on it. */
function occluders(map: GameMap): THREE.Mesh {
  const quads: number[] = []; // cx cz hx hz rot soft strength
  const T = map.terrain;
  for (const p of map.parts) {
    if (p.t === 'prism' || p.t === 'cone' || (p.tint ?? 1) < 0) continue;
    const gap = p.y - p.hy - T.height(p.x, p.z), hy = p.hy * 2;
    if (gap > 3.2 || hy < 0.35 || Math.min(p.hx, p.t === 'cyl' ? p.hx : p.hz) < 0.06) continue;
    const up = Math.max(0, gap), soft = Math.min(2.6, 0.5 + hy * 0.4) + up * 0.4;
    quads.push(p.x, p.z, p.hx, p.t === 'cyl' ? p.hx : p.hz, p.rot, soft, 0.62 * Math.min(1, hy / 1.6) * (1 - up / 3.6));
  }
  const R: Record<string, [number, number, number]> = { palm: [0.1, 1.5, 0.5], betel: [0.05, 0.9, 0.45], mango: [0.9, 3.8, 0.55], banyan: [2.2, 6.8, 0.68], bamboo: [0.7, 2.6, 0.66], teaTree: [0.42, 0.75, 0.7], bush: [0.35, 1.25, 0.66], rockS: [0.5, 0.8, 0.6], rockL: [0.7, 1.05, 0.66] };
  for (const v of map.veg) { const q = R[v.k]; quads.push(v.x, v.z, q[0] * v.s, q[0] * v.s, 0, q[1] * v.s, q[2]); }
  const n = quads.length / 7, g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(quads), 7);
  g.setAttribute('iBox', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('iSoft', new THREE.InterleavedBufferAttribute(ib, 3, 4));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendEquation: THREE.AddEquation,
    vertexShader: `attribute vec4 iBox; attribute vec3 iSoft; varying vec2 vP; varying vec2 vH; varying vec2 vS;
void main(){ vec2 h = iBox.zw + iSoft.y; vP = position.xz * h; vH = iBox.zw; vS = iSoft.yz; float c = cos(iSoft.x), s = sin(iSoft.x);
gl_Position = projectionMatrix * viewMatrix * vec4( iBox.x + vP.x * c + vP.y * s, 60.0, iBox.y - vP.x * s + vP.y * c, 1.0 ); }`,
    fragmentShader: `varying vec2 vP; varying vec2 vH; varying vec2 vS;
void main(){ vec2 q = abs(vP) - vH; float d = length(max(q, 0.0)) / vS.x; float a = vS.y * pow(clamp(1.0 - d, 0.0, 1.0), 1.7); gl_FragColor = vec4(1.0, 1.0 - a, 1.0, 1.0); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5;
  return mesh;
}

export function bakeGroundMask(renderer: THREE.WebGLRenderer, map: GameMap, ground: THREE.BufferGeometry, veg: VegView, size: number): THREE.WebGLRenderTarget {
  const gl = renderer.capabilities, big = Math.min(gl.maxTextureSize, size * 2), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-MAP_HALF, MAP_HALF, MAP_HALF, -MAP_HALF, 1, 400);
  cam.position.set(0, 200, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.position.copy(SUN_DIR).multiplyScalar(320); sun.castShadow = true;
  const sc = sun.shadow.camera; sc.left = -212; sc.right = 212; sc.top = 108; sc.bottom = -108; sc.near = 40; sc.far = 640;
  sun.shadow.mapSize.set(Math.min(gl.maxTextureSize, 4096), Math.min(gl.maxTextureSize, 2048)); sun.shadow.radius = 1.6; sun.shadow.bias = -0.0009; sun.shadow.normalBias = 0.12;
  const recv = new THREE.Mesh(ground, new THREE.ShadowMaterial({ color: 0x00ffff, opacity: 1, fog: false, toneMapped: false })); // visibility ends up in R, G stays free for occlusion
  recv.receiveShadow = true; recv.castShadow = true; recv.frustumCulled = false;
  const casters = partCasters(map), blobs = occluders(map), trees = veg.bakeCasters();
  scene.add(sun, sun.target, recv, blobs, ...casters, trees);

  const st = { rt: renderer.getRenderTarget(), en: renderer.shadowMap.enabled, au: renderer.shadowMap.autoUpdate, ac: renderer.autoClear, col: renderer.getClearColor(new THREE.Color()), al: renderer.getClearAlpha(), type: renderer.shadowMap.type };
  const hi = new THREE.WebGLRenderTarget(big, big, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const out = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.autoClear = true;
  renderer.setClearColor(0xffffff, 1);
  // casters must not show from above, only throw shadows
  for (const m of [...casters, trees]) m.traverse((o) => { const mm = (o as THREE.Mesh).material as THREE.Material | undefined; if (mm) { mm.colorWrite = false; mm.depthWrite = false; } });
  renderer.setRenderTarget(hi); renderer.render(scene, cam);
  // soften to the final size
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: hi.texture }, px: { value: 1 / size } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    // texture row 0 must be z = -200: the camera looks down with -Z up, so flip
    fragmentShader: `uniform sampler2D t; uniform float px; varying vec2 v; void main(){ vec2 u = vec2(v.x, 1.0 - v.y); vec4 s = texture2D(t, u) * 0.34; for(int i=0;i<4;i++){ vec2 o = vec2(i<2?-1.:1., (i==0||i==2)?-1.:1.) * px * 0.62; s += texture2D(t, u+o) * 0.165; } gl_FragColor = s; }` }));
  quad.frustumCulled = false;
  const qs = new THREE.Scene(); qs.add(quad);
  renderer.setRenderTarget(out); renderer.render(qs, cam);
  renderer.setRenderTarget(st.rt); renderer.shadowMap.enabled = st.en; renderer.shadowMap.autoUpdate = st.au; renderer.shadowMap.type = st.type; renderer.autoClear = st.ac; renderer.setClearColor(st.col, st.al);

  hi.dispose(); sun.shadow.map?.dispose(); sun.dispose(); (recv.material as THREE.Material).dispose(); quad.geometry.dispose(); (quad.material as THREE.Material).dispose(); blobs.geometry.dispose(); (blobs.material as THREE.Material).dispose();
  for (const m of casters) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.dispose(); }
  veg.endBake(trees);
  out.texture.wrapS = out.texture.wrapT = THREE.ClampToEdgeWrapping;
  return out;
}
export const MASK_WORLD = SIZE;
